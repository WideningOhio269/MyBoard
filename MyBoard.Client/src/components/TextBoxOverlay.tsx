// src/components/TextBoxOverlay.tsx
import React, { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useCallback } from 'react'
import {
  createBlockOnCard, createBlockOnFrame,
  emptyTextContent,
} from '../services/api/contentBlockService'
import type { ContentBlock, TextContent } from '../services/api/contentBlockService'
import type { Card } from '../services/api/cardService'
import type { Frame } from '../services/api/frameService'
import { useSelectionStore } from '../stores/selectionStore'
import { parentScale } from '../services/textScaling'
import { queueSave, flushSave } from '../services/textSaveQueue'
import { TextBoxView } from './TextBoxView'

// #region public types

export interface TextBoxOverlayHandle {
  // Called by WhiteboardCanvas on double-click. Creates (or extends) the parent's
  // text ContentBlock with a new box at (x, y) in parent-local card-design-width
  // coordinates, and enters edit mode on it.
  // surfaceId says which rendering gets the live editor ('world' by default,
  // or a pinned window's id) - see selectionStore.editingSurfaceId.
  createTextBoxOnCard: (card: Card, localX: number, localY: number, surfaceId?: string) => Promise<void>
  createTextBoxOnFrame: (card: Card, frame: Frame, frameLocalX: number, frameLocalY: number, surfaceId?: string) => Promise<void>
  // The edit callbacks, exposed so pinned windows save through the exact same
  // path (debounced PUT, empty-box cleanup) as the canvas overlay.
  changeDoc: (blockId: string, boxId: string, doc: unknown) => void
  endEdit: (blockId: string, boxId: string, isEmpty: boolean) => void
  // Konva drags a Card/Frame node natively without touching React state, so
  // card.positionX/Y (and therefore the text overlay's position) would only
  // catch up once at drag end. Callers report the live node position here on
  // every onDragMove; the overlay then eases the parent's text toward it
  // (clamped inside the parent) by writing DOM transforms directly, with no
  // React render in the way. clearLiveOffset marks the drag as released - the
  // text keeps easing until it settles on the committed position.
  setLiveOffset: (parentId: string, worldX: number, worldY: number) => void
  // Starts editing the canvas text box under a screen point, if the given Card
  // (or any Card) has one there. Returns whether it did.
  editBoxAt: (clientX: number, clientY: number, cardId?: string) => boolean
  clearLiveOffset: (parentId: string) => void
}

interface Props {
  cards: Card[]
  frames: Record<string, Frame[]>
  stagePos: { x: number; y: number }
  stageScale: number
  // 0 = text locked to the dragged shape, 1 = very loose (see cameraSettings).
  textTrail: number
  // The camera's live position and its "I just moved" hook (from useCamera) -
  // what lets the text follow a pan in the same frame as the canvas.
  cameraLiveRef: React.RefObject<{ x: number; y: number; scale: number }>
  cameraMovedRef: React.MutableRefObject<(() => void) | null>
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

// Follow rate per 60fps frame at trail = 1 (the loosest setting). trail = 0
// gives a rate of 1, i.e. the text is locked to the shape.
const MIN_FOLLOW_RATE = 0.08
// Below this many world px of remaining lag, a released drag counts as settled.
const SETTLE_EPSILON = 0.05

// #endregion constants

// #region drag-trail types

// One in-flight Card/Frame drag. shown* is where the text currently is (in the
// dragged node's own coordinates), live* is where the Konva node is right now.
interface DragSession {
  id: string
  kind: 'card' | 'frame'
  liveX: number
  liveY: number
  shownX: number
  shownY: number
  released: boolean
}

// Per-box geometry, rebuilt every render, used to clamp the trail so a box
// never slides outside its parent. All values are world px, parent-local.
interface BoxGeometry {
  relX: number
  relY: number
  parentW: number
  parentH: number
}

// #endregion drag-trail types

// #region helpers

function newId(): string {
  // crypto.randomUUID is available in modern browsers and preferred over Math.random
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return 'tb-' + Math.random().toString(36).slice(2, 12)
}

// Hides the parts of a text box that sit under a Card drawn above its own.
// The text is HTML over the canvas, so the canvas can't cover it by itself.
// Rectangles are in the box's own screen pixels.
type Rect = { x0: number; y0: number; x1: number; y1: number }

function clipPathAround(width: number, covers: Rect[]): string {
  // Taller than any box, so text growing as you type is never cut off.
  let visible: Rect[] = [{ x0: -4, y0: -4, x1: width + 4, y1: 100_000 }]
  let clipped = false

  for (const c of covers) {
    visible = visible.flatMap(r => {
      if (c.x0 >= r.x1 || c.x1 <= r.x0 || c.y0 >= r.y1 || c.y1 <= r.y0) return [r]
      clipped = true
      const top = Math.max(r.y0, c.y0)
      const bottom = Math.min(r.y1, c.y1)
      return [
        { x0: r.x0, y0: r.y0, x1: r.x1, y1: c.y0 },
        { x0: r.x0, y0: c.y1, x1: r.x1, y1: r.y1 },
        { x0: r.x0, y0: top, x1: c.x0, y1: bottom },
        { x0: c.x1, y0: top, x1: r.x1, y1: bottom },
      ].filter(p => p.x1 > p.x0 && p.y1 > p.y0)
    })
  }

  if (!clipped) return ''
  const path = visible.map(r => `M${r.x0} ${r.y0}H${r.x1}V${r.y1}H${r.x0}Z`).join('')
  return `path("${path || 'M0 0Z'}")`
}

// #endregion helpers

// #region TextBoxOverlay

export const TextBoxOverlay = forwardRef<TextBoxOverlayHandle, Props>(function TextBoxOverlay(
  { cards, frames, stagePos, stageScale, textTrail, cameraLiveRef, cameraMovedRef, blocks, setBlocks }, ref
) {
  // #region drag-trail
  // Two things can displace a text box from where React last laid it out: its
  // own Card/Frame being dragged (dragRef), and the camera panning (panRef).
  // Both are handled the same way - the box is shifted by a DOM transform that
  // eases toward the live position, with the trail clamped inside the box's
  // parent, no React render involved. One shared loop runs while either is active.
  const rootRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragSession | null>(null)
  // Where the camera's text is currently shown, in stage coordinates.
  const panRef = useRef<{ shownX: number; shownY: number } | null>(null)
  const frameIdRef = useRef<number | null>(null)
  const geometryRef = useRef<Map<string, BoxGeometry>>(new Map())

  // Latest props for the animation loop, which outlives any single render.
  const latestRef = useRef({ cards, frames, stageScale, stagePos, textTrail })
  latestRef.current = { cards, frames, stageScale, stagePos, textTrail }
  // data-box-id of the box being edited on the canvas, which is never clipped.
  const editingKeyRef = useRef('')

  // The committed (React-state) position of the dragged node - what its text
  // boxes are currently laid out against.
  const committedPosition = (session: DragSession) => {
    if (session.kind === 'card') {
      const card = latestRef.current.cards.find(c => c.id === session.id)
      return card ? { x: card.positionX, y: card.positionY } : null
    }
    for (const list of Object.values(latestRef.current.frames)) {
      const frame = list.find(f => f.id === session.id)
      if (frame) return { x: frame.positionX, y: frame.positionY }
    }
    return null
  }

  // Positions every text box: displaced by how far its shape and/or the camera
  // has moved from the committed layout, minus the trail, with the trail
  // clamped to the slack between the box and its parent's edges. Runs every
  // animation frame and again after every React commit, so a commit never
  // shows a one-frame jump.
  const applyTransforms = useCallback(() => {
    const root = rootRef.current
    if (!root) return
    const session = dragRef.current
    const pan = panRef.current
    const { stageScale: scale, stagePos: committedPan } = latestRef.current
    const live = cameraLiveRef.current
    // During a zoom the live and committed scales briefly disagree; a plain
    // translation can't describe that, so the pan trail sits out until React catches up.
    const panActive = !!pan && Math.abs(live.scale - scale) < 1e-6
    const base = session ? committedPosition(session) : null

    const items = Array.from(root.querySelectorAll<HTMLElement>('[data-box-id]')).map(el => ({
      el,
      geometry: geometryRef.current.get(el.dataset.boxId ?? ''),
      width: el.offsetWidth / scale,
      left: el.offsetLeft,
      top: el.offsetTop,
      height: el.offsetHeight / scale,
    }))

    // Every Card's current on-screen rectangle, including a live drag or pan.
    const originX = panActive ? live.x : committedPan.x
    const originY = panActive ? live.y : committedPan.y
    const cardRects = latestRef.current.cards.map(card => {
      const dragged = session?.kind === 'card' && session.id === card.id
      const x0 = (dragged ? session.liveX : card.positionX) * scale + originX
      const y0 = (dragged ? session.liveY : card.positionY) * scale + originY
      return { id: card.id, x0, y0, x1: x0 + card.width * scale, y1: y0 + card.height * scale }
    })

    for (const { el, geometry, width, height, left, top } of items) {
      // shift = where the box should be vs. the committed layout; lag = how far
      // behind that it is currently allowed to trail. Both in screen px.
      let shiftX = 0, shiftY = 0, lagX = 0, lagY = 0

      if (panActive) {
        shiftX += live.x - committedPan.x
        shiftY += live.y - committedPan.y
        lagX += pan!.shownX - live.x
        lagY += pan!.shownY - live.y
      }

      const inDrag = !!session && !!base && (
        session.kind === 'card' ? el.dataset.cardId === session.id : el.dataset.parentId === session.id
      )
      if (inDrag) {
        shiftX += (session!.liveX - base!.x) * scale
        shiftY += (session!.liveY - base!.y) * scale
        lagX += (session!.shownX - session!.liveX) * scale
        lagY += (session!.shownY - session!.liveY) * scale
      }

      let transform = ''
      if (shiftX || shiftY || lagX || lagY) {
        if (geometry) {
          const loX = -geometry.relX * scale
          const hiX = (geometry.parentW - geometry.relX - width) * scale
          const loY = -geometry.relY * scale
          const hiY = (geometry.parentH - geometry.relY - height) * scale
          // A box already bigger than its parent has no slack: it just follows exactly.
          lagX = hiX < loX ? 0 : Math.min(Math.max(lagX, loX), hiX)
          lagY = hiY < loY ? 0 : Math.min(Math.max(lagY, loY), hiY)
        }
        transform = `translate(${shiftX + lagX}px, ${shiftY + lagY}px)`
      }
      if (el.style.transform !== transform) el.style.transform = transform

      const boxX = left + (transform ? shiftX + lagX : 0)
      const boxY = top + (transform ? shiftY + lagY : 0)
      const ownIndex = cardRects.findIndex(r => r.id === el.dataset.cardId)
      const clipPath = el.dataset.boxId === editingKeyRef.current ? '' : clipPathAround(
        el.offsetWidth,
        cardRects.slice(ownIndex + 1).map(r => ({ x0: r.x0 - boxX, y0: r.y0 - boxY, x1: r.x1 - boxX, y1: r.y1 - boxY }))
      )
      if (el.style.clipPath !== clipPath) el.style.clipPath = clipPath
    }
  }, [cameraLiveRef])

  const startLoop = useCallback(() => {
    if (frameIdRef.current !== null) return
    let last = performance.now()

    const step = (now: number) => {
      // Frame-rate independent ease: the follow rate is defined per 60fps frame.
      const rate = 1 - latestRef.current.textTrail * (1 - MIN_FOLLOW_RATE)
      const frames60 = Math.min(Math.max(now - last, 1), 50) / (1000 / 60)
      const alpha = 1 - Math.pow(1 - rate, frames60)
      last = now

      const session = dragRef.current
      const pan = panRef.current
      const live = cameraLiveRef.current
      const committedPan = latestRef.current.stagePos

      if (session) {
        session.shownX += (session.liveX - session.shownX) * alpha
        session.shownY += (session.liveY - session.shownY) * alpha
      }
      if (pan) {
        pan.shownX += (live.x - pan.shownX) * alpha
        pan.shownY += (live.y - pan.shownY) * alpha
      }
      applyTransforms()

      // A pan is done once the text has caught the camera AND React has
      // committed the camera's position (until then the transform is still
      // what holds the text in the right place).
      const dragDone = !session || (
        session.released &&
        Math.abs(session.liveX - session.shownX) < SETTLE_EPSILON &&
        Math.abs(session.liveY - session.shownY) < SETTLE_EPSILON
      )
      const panDone = !pan || (
        Math.abs(live.x - pan.shownX) < SETTLE_EPSILON && Math.abs(live.y - pan.shownY) < SETTLE_EPSILON &&
        Math.abs(live.x - committedPan.x) < SETTLE_EPSILON && Math.abs(live.y - committedPan.y) < SETTLE_EPSILON
      )
      if (dragDone) dragRef.current = null
      if (panDone) panRef.current = null

      if (!dragRef.current && !panRef.current) {
        applyTransforms() // clears every transform
        frameIdRef.current = null
        return
      }
      frameIdRef.current = requestAnimationFrame(step)
    }
    frameIdRef.current = requestAnimationFrame(step)
  }, [applyTransforms, cameraLiveRef])

  // The camera calls this the instant it moves (see useCamera live-camera), so
  // the text shifts in the same event/frame as the canvas redraw.
  useLayoutEffect(() => {
    cameraMovedRef.current = () => {
      if (!panRef.current) {
        const committed = latestRef.current.stagePos
        panRef.current = { shownX: committed.x, shownY: committed.y }
      }
      // Trail 0 means locked to the canvas, so don't wait for the first loop tick.
      if (latestRef.current.textTrail === 0) {
        panRef.current.shownX = cameraLiveRef.current.x
        panRef.current.shownY = cameraLiveRef.current.y
      }
      applyTransforms()
      startLoop()
    }
    return () => { cameraMovedRef.current = null }
  }, [cameraMovedRef, cameraLiveRef, applyTransforms, startLoop])

  useLayoutEffect(() => () => {
    if (frameIdRef.current !== null) cancelAnimationFrame(frameIdRef.current)
  }, [])
  // #endregion drag-trail

  const editingBlockId = useSelectionStore(s => s.editingBlockId)
  const editingBoxId = useSelectionStore(s => s.editingBoxId)
  const editingSurfaceId = useSelectionStore(s => s.editingSurfaceId)
  const setEditing = useSelectionStore(s => s.setEditing)
  const clearEditing = useSelectionStore(s => s.clearEditing)

  editingKeyRef.current = editingSurfaceId === 'world' ? `${editingBlockId}:${editingBoxId}` : ''

  useLayoutEffect(() => {
    applyTransforms()
  }, [cards, frames, blocks, stageScale, stagePos, editingBlockId, editingBoxId, editingSurfaceId, applyTransforms])

  // Update local content and schedule a save.
  const applyContent = useCallback((parentId: string, block: ContentBlock, next: TextContent) => {
    setBlocks(prev => {
      const map = new Map(prev)
      map.set(parentId, { block, content: next })
      return map
    })
    queueSave(block.id, next)
  }, [setBlocks])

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
      queueSave(blockId, nextContent)
      const map = new Map(prev)
      map.set(matchedParentId, { block: entry.block, content: nextContent })
      return map
    })
  }, [setBlocks])

  // Exit edit: if empty, remove that box from the block.
  const handleEndEdit = useCallback((blockId: string, boxId: string, isEmpty: boolean) => {
    clearEditing()
    // Leaving the editor saves right away rather than waiting out the debounce.
    if (!isEmpty) { void flushSave(blockId); return }
    setBlocks(prev => {
      let matchedParentId: string | null = null
      let entry: { block: ContentBlock; content: TextContent } | null = null
      for (const [pid, e] of prev) {
        if (e.block.id === blockId) { matchedParentId = pid; entry = e; break }
      }
      if (!matchedParentId || !entry) return prev
      const nextBoxes = entry.content.textBoxes.filter(b => b.id !== boxId)
      const nextContent: TextContent = { ...entry.content, textBoxes: nextBoxes }
      queueSave(blockId, nextContent)
      const map = new Map(prev)
      map.set(matchedParentId, { block: entry.block, content: nextContent })
      return map
    })
  }, [clearEditing, setBlocks])

  // Imperative API for WhiteboardCanvas.
  useImperativeHandle(ref, (): TextBoxOverlayHandle => ({
    changeDoc: handleDocChange,
    endEdit: handleEndEdit,
    editBoxAt(clientX, clientY, cardId) {
      const boxes = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[data-box-id]') ?? [])
      const hit = boxes.reverse().find(el => {
        if (cardId && el.dataset.cardId !== cardId) return false
        const r = el.getBoundingClientRect()
        return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom
      })
      if (!hit) return false
      const [blockId, boxId] = hit.dataset.boxId!.split(':')
      setEditing(hit.dataset.parentId!, blockId, boxId)
      return true
    },
    async createTextBoxOnCard(card, localX, localY, surfaceId) {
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
          setEditing(parentId, existing.block.id, newBox.id, surfaceId)
        } else {
          const nextContent: TextContent = { ...emptyTextContent(), textBoxes: [newBox] }
          const created = await createBlockOnCard(card.id, TEXT_TYPE, JSON.stringify(nextContent))
          setBlocks(prev => {
            const map = new Map(prev)
            map.set(parentId, { block: created, content: nextContent })
            return map
          })
          setEditing(parentId, created.id, newBox.id, surfaceId)
        }
      } catch (err) {
        console.error('Failed to create text box on card:', err)
      }
    },
    async createTextBoxOnFrame(_card, frame, frameLocalX, frameLocalY, surfaceId) {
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
          setEditing(parentId, existing.block.id, newBox.id, surfaceId)
        } else {
          const nextContent: TextContent = { ...emptyTextContent(), textBoxes: [newBox] }
          const created = await createBlockOnFrame(frame.id, TEXT_TYPE, JSON.stringify(nextContent))
          setBlocks(prev => {
            const map = new Map(prev)
            map.set(parentId, { block: created, content: nextContent })
            return map
          })
          setEditing(parentId, created.id, newBox.id, surfaceId)
        }
      } catch (err) {
        console.error('Failed to create text box on frame:', err)
      }
    },
    setLiveOffset(parentId, worldX, worldY) {
      let session = dragRef.current
      if (session && session.id !== parentId) {
        // A new drag started while the previous one was still settling.
        dragRef.current = null
        applyTransforms()
        session = null
      }
      if (!session) {
        const kind = latestRef.current.cards.some(c => c.id === parentId) ? 'card' : 'frame'
        const draft: DragSession = { id: parentId, kind, liveX: worldX, liveY: worldY, shownX: worldX, shownY: worldY, released: false }
        // The text starts exactly where it is laid out now: the committed position.
        const base = committedPosition(draft)
        if (base) { draft.shownX = base.x; draft.shownY = base.y }
        session = dragRef.current = draft
      }
      session.liveX = worldX
      session.liveY = worldY
      session.released = false
      startLoop()
    },
    clearLiveOffset(parentId) {
      const session = dragRef.current
      if (!session || session.id !== parentId) return
      session.released = true
      startLoop()
    },
  }), [blocks, applyContent, setEditing, handleDocChange, handleEndEdit, startLoop])

  // Render every text box across all cards + frames.
  const cardById = new Map<string, Card>(cards.map(c => [c.id, c]))
  const frameById = new Map<string, { frame: Frame; card: Card }>()
  for (const c of cards) {
    for (const f of (frames[c.id] || [])) {
      frameById.set(f.id, { frame: f, card: c })
    }
  }

  const rendered: React.ReactNode[] = []
  const geometry = new Map<string, BoxGeometry>()

  for (const [parentId, entry] of blocks) {
    const cardCtx = cardById.get(parentId)
    const frameCtx = frameById.get(parentId)
    if (!cardCtx && !frameCtx) continue
    // A collapsed Frame shows only its pill, so its text is hidden with it.
    if (frameCtx?.frame.isCollapsed) continue

    const parentWidth = cardCtx ? cardCtx.width : frameCtx!.frame.width
    const parentHeight = cardCtx ? cardCtx.height : frameCtx!.frame.height
    const ownerCardId = cardCtx ? cardCtx.id : frameCtx!.card.id

    // Always the committed position. While a Card/Frame is being dragged its
    // boxes are shifted by DOM transforms (see drag-trail above), not by
    // re-laying them out here.
    const cardWorld = cardCtx
      ? { x: cardCtx.positionX, y: cardCtx.positionY }
      : { x: frameCtx!.card.positionX, y: frameCtx!.card.positionY }
    const frameLocal = frameCtx
      ? { x: frameCtx.frame.positionX, y: frameCtx.frame.positionY }
      : { x: 0, y: 0 }
    const parentWorldX = cardWorld.x + frameLocal.x
    const parentWorldY = cardWorld.y + frameLocal.y

    for (const box of entry.content.textBoxes) {
      geometry.set(`${entry.block.id}:${box.id}`, {
        relX: box.x * parentScale(parentWidth),
        relY: box.y * parentScale(parentWidth),
        parentW: parentWidth,
        parentH: parentHeight,
      })
      rendered.push(
        <TextBoxView
          key={`${entry.block.id}:${box.id}`}
          passThrough
          blockId={entry.block.id}
          box={box}
          parentId={parentId}
          cardId={ownerCardId}
          parentWorldX={parentWorldX}
          parentWorldY={parentWorldY}
          parentWidth={parentWidth}
          stagePos={stagePos}
          stageScale={stageScale}
          isEditing={editingBlockId === entry.block.id && editingBoxId === box.id && editingSurfaceId === 'world'}
          onStartEdit={(bid, boxId) => setEditing(parentId, bid, boxId)}
          onEndEdit={handleEndEdit}
          onDocChange={handleDocChange}
        />
      )
    }
  }

  geometryRef.current = geometry

  // The wrapper is pointer-events: none so unrelated stage clicks pass through
  // to Konva. Each TextBoxView flips its own pointer-events to auto.
  return (
    <div
      ref={rootRef}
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
