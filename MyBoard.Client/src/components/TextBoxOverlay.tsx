// src/components/TextBoxOverlay.tsx
import React, { forwardRef, useImperativeHandle, useRef, useState, useCallback } from 'react'
import {
  createBlockOnCard, createBlockOnFrame, updateBlock,
  emptyTextContent,
} from '../services/api/contentBlockService'
import type { ContentBlock, TextContent } from '../services/api/contentBlockService'
import type { Card } from '../services/api/cardService'
import type { Frame } from '../services/api/frameService'
import { useSelectionStore } from '../stores/selectionStore'
import { TextBoxView } from './TextBoxView'

// #region public types

export interface TextBoxOverlayHandle {
  // Called by WhiteboardCanvas on double-click. Creates (or extends) the parent's
  // text ContentBlock with a new box at (x, y) in parent-local card-design-width
  // coordinates, and enters edit mode on it.
  createTextBoxOnCard: (card: Card, localX: number, localY: number) => Promise<void>
  createTextBoxOnFrame: (card: Card, frame: Frame, frameLocalX: number, frameLocalY: number) => Promise<void>
  // Konva drags a Card/Frame node natively without touching React state, so
  // card.positionX/Y (and therefore the text overlay's position) would only
  // catch up once at drag end - producing a visible snap. Callers report the
  // live node position here on every onDragMove so the overlay can track it
  // in real time, then clear it once the real position lands in state.
  setLiveOffset: (parentId: string, worldX: number, worldY: number) => void
  clearLiveOffset: (parentId: string) => void
}

interface Props {
  cards: Card[]
  frames: Record<string, Frame[]>
  stagePos: { x: number; y: number }
  stageScale: number
  // Lifted into WhiteboardCanvas (via useContentBlocks) so PinnedCardsHud can
  // read the same fetched state instead of issuing a second, parallel set of
  // requests - see hooks/useContentBlocks.ts.
  blocks: Map<string, { block: ContentBlock; content: TextContent }>
  setBlocks: React.Dispatch<React.SetStateAction<Map<string, { block: ContentBlock; content: TextContent }>>>
}

// #endregion public types

// #region constants

const TEXT_TYPE = 'text'
const DEFAULT_BOX_W = 180
const DEFAULT_BOX_H = 60
const SAVE_DEBOUNCE_MS = 500

// #endregion constants

// #region helpers

function newId(): string {
  // crypto.randomUUID is available in modern browsers and preferred over Math.random
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return 'tb-' + Math.random().toString(36).slice(2, 12)
}

// #endregion helpers

// #region TextBoxOverlay

export const TextBoxOverlay = forwardRef<TextBoxOverlayHandle, Props>(function TextBoxOverlay(
  { cards, frames, stagePos, stageScale, blocks, setBlocks }, ref
) {
  // Parent id -> live world position while that Card/Frame is being dragged.
  // Takes priority over the (stale-until-drag-end) position from props.
  const [liveOffsets, setLiveOffsets] = useState<Map<string, { x: number; y: number }>>(new Map())

  const editingBlockId = useSelectionStore(s => s.editingBlockId)
  const editingBoxId = useSelectionStore(s => s.editingBoxId)
  const setEditing = useSelectionStore(s => s.setEditing)
  const clearEditing = useSelectionStore(s => s.clearEditing)

  // Debounced saves per block. Latest content wins.
  const pendingSaves = useRef<Map<string, TextContent>>(new Map())
  const saveTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const scheduleSave = useCallback((blockId: string, content: TextContent) => {
    pendingSaves.current.set(blockId, content)
    const existing = saveTimers.current.get(blockId)
    if (existing) clearTimeout(existing)
    const timer = setTimeout(() => {
      const tc = pendingSaves.current.get(blockId)
      pendingSaves.current.delete(blockId)
      saveTimers.current.delete(blockId)
      if (!tc) return
      updateBlock(blockId, JSON.stringify(tc)).catch(err => {
        console.error('Failed to save text content:', err)
      })
    }, SAVE_DEBOUNCE_MS)
    saveTimers.current.set(blockId, timer)
  }, [])

  // Update local content and schedule a save.
  const applyContent = useCallback((parentId: string, block: ContentBlock, next: TextContent) => {
    setBlocks(prev => {
      const map = new Map(prev)
      map.set(parentId, { block, content: next })
      return map
    })
    scheduleSave(block.id, next)
  }, [scheduleSave])

  // Handle TipTap onUpdate: patch that box's doc, save.
  const handleDocChange = useCallback((blockId: string, boxId: string, doc: unknown) => {
    setBlocks(prev => {
      let matchedParentId: string | null = null
      let entry: { block: ContentBlock; content: TextContent } | null = null
      for (const [pid, e] of prev) {
        if (e.block.id === blockId) { matchedParentId = pid; entry = e; break }
      }
      if (!matchedParentId || !entry) return prev
      const nextBoxes = entry.content.textBoxes.map(b => b.id === boxId ? { ...b, doc } : b)
      const nextContent: TextContent = { ...entry.content, textBoxes: nextBoxes }
      scheduleSave(blockId, nextContent)
      const map = new Map(prev)
      map.set(matchedParentId, { block: entry.block, content: nextContent })
      return map
    })
  }, [scheduleSave])

  // Exit edit: if empty, remove that box from the block.
  const handleEndEdit = useCallback((blockId: string, boxId: string, isEmpty: boolean) => {
    clearEditing()
    if (!isEmpty) return
    setBlocks(prev => {
      let matchedParentId: string | null = null
      let entry: { block: ContentBlock; content: TextContent } | null = null
      for (const [pid, e] of prev) {
        if (e.block.id === blockId) { matchedParentId = pid; entry = e; break }
      }
      if (!matchedParentId || !entry) return prev
      const nextBoxes = entry.content.textBoxes.filter(b => b.id !== boxId)
      const nextContent: TextContent = { ...entry.content, textBoxes: nextBoxes }
      scheduleSave(blockId, nextContent)
      const map = new Map(prev)
      map.set(matchedParentId, { block: entry.block, content: nextContent })
      return map
    })
  }, [clearEditing, scheduleSave])

  // Imperative API for WhiteboardCanvas.
  useImperativeHandle(ref, (): TextBoxOverlayHandle => ({
    async createTextBoxOnCard(card, localX, localY) {
      const parentId = card.id
      const existing = blocks.get(parentId)
      const newBox = {
        id: newId(),
        x: Math.max(0, localX - DEFAULT_BOX_W / 2),
        y: Math.max(0, localY - 10),
        w: DEFAULT_BOX_W,
        h: DEFAULT_BOX_H,
        doc: { type: 'doc', content: [{ type: 'paragraph' }] },
      }
      try {
        if (existing) {
          const nextContent: TextContent = {
            ...existing.content,
            textBoxes: [...existing.content.textBoxes, newBox],
          }
          applyContent(parentId, existing.block, nextContent)
          setEditing(parentId, existing.block.id, newBox.id)
        } else {
          const nextContent: TextContent = { ...emptyTextContent(), textBoxes: [newBox] }
          const created = await createBlockOnCard(card.id, TEXT_TYPE, JSON.stringify(nextContent))
          setBlocks(prev => {
            const map = new Map(prev)
            map.set(parentId, { block: created, content: nextContent })
            return map
          })
          setEditing(parentId, created.id, newBox.id)
        }
      } catch (err) {
        console.error('Failed to create text box on card:', err)
      }
    },
    async createTextBoxOnFrame(_card, frame, frameLocalX, frameLocalY) {
      const parentId = frame.id
      const existing = blocks.get(parentId)
      const newBox = {
        id: newId(),
        x: Math.max(0, frameLocalX - DEFAULT_BOX_W / 2),
        y: Math.max(0, frameLocalY - 10),
        w: DEFAULT_BOX_W,
        h: DEFAULT_BOX_H,
        doc: { type: 'doc', content: [{ type: 'paragraph' }] },
      }
      try {
        if (existing) {
          const nextContent: TextContent = {
            ...existing.content,
            textBoxes: [...existing.content.textBoxes, newBox],
          }
          applyContent(parentId, existing.block, nextContent)
          setEditing(parentId, existing.block.id, newBox.id)
        } else {
          const nextContent: TextContent = { ...emptyTextContent(), textBoxes: [newBox] }
          const created = await createBlockOnFrame(frame.id, TEXT_TYPE, JSON.stringify(nextContent))
          setBlocks(prev => {
            const map = new Map(prev)
            map.set(parentId, { block: created, content: nextContent })
            return map
          })
          setEditing(parentId, created.id, newBox.id)
        }
      } catch (err) {
        console.error('Failed to create text box on frame:', err)
      }
    },
    setLiveOffset(parentId, worldX, worldY) {
      setLiveOffsets(prev => {
        const map = new Map(prev)
        map.set(parentId, { x: worldX, y: worldY })
        return map
      })
    },
    clearLiveOffset(parentId) {
      setLiveOffsets(prev => {
        if (!prev.has(parentId)) return prev
        const map = new Map(prev)
        map.delete(parentId)
        return map
      })
    },
  }), [blocks, applyContent, setEditing])

  // Render every text box across all cards + frames.
  const cardById = new Map<string, Card>(cards.map(c => [c.id, c]))
  const frameById = new Map<string, { frame: Frame; card: Card }>()
  for (const c of cards) {
    for (const f of (frames[c.id] || [])) {
      frameById.set(f.id, { frame: f, card: c })
    }
  }

  const rendered: React.ReactNode[] = []

  for (const [parentId, entry] of blocks) {
    const cardCtx = cardById.get(parentId)
    const frameCtx = frameById.get(parentId)
    if (!cardCtx && !frameCtx) continue

    const parentWidth = cardCtx ? cardCtx.width : frameCtx!.frame.width

    // Prefer the live drag position (set on every onDragMove) over the
    // props-derived one, which only updates once the drag commits to state.
    // A frame's world position is its card's position plus its own local
    // offset, so a card drag moves it too - each half is independently
    // overridden if that specific node is the one currently being dragged.
    const cardWorld = cardCtx
      ? (liveOffsets.get(cardCtx.id) ?? { x: cardCtx.positionX, y: cardCtx.positionY })
      : (liveOffsets.get(frameCtx!.card.id) ?? { x: frameCtx!.card.positionX, y: frameCtx!.card.positionY })
    const frameLocal = frameCtx
      ? (liveOffsets.get(frameCtx.frame.id) ?? { x: frameCtx.frame.positionX, y: frameCtx.frame.positionY })
      : { x: 0, y: 0 }
    const parentWorldX = cardWorld.x + frameLocal.x
    const parentWorldY = cardWorld.y + frameLocal.y

    for (const box of entry.content.textBoxes) {
      rendered.push(
        <TextBoxView
          key={box.id}
          blockId={entry.block.id}
          box={box}
          parentWorldX={parentWorldX}
          parentWorldY={parentWorldY}
          parentWidth={parentWidth}
          stagePos={stagePos}
          stageScale={stageScale}
          isEditing={editingBlockId === entry.block.id && editingBoxId === box.id}
          onStartEdit={(bid, boxId) => setEditing(parentId, bid, boxId)}
          onEndEdit={handleEndEdit}
          onDocChange={handleDocChange}
        />
      )
    }
  }

  // The wrapper is pointer-events: none so unrelated stage clicks pass through
  // to Konva. Each TextBoxView flips its own pointer-events to auto.
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      {rendered}
    </div>
  )
})

// #endregion TextBoxOverlay
