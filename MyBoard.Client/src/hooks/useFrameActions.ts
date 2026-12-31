// src/hooks/useFrameActions.ts
import { useState } from 'react'
import {
  createFrame, deleteFrame, updateFramePosition, updateFrameSize, updateFrameName, updateFrameCollapsed,
} from '../services/api/frameService'
import type { Frame } from '../services/api/frameService'
import type { Card } from '../services/api/cardService'
import { clampFrameToCard } from '../services/frameGeometry'
import { DESIGN_WIDTH } from '../services/textScaling'
import {
  FRAME_TITLE_BAR_HEIGHT, DEFAULT_FRAME_WIDTH, DEFAULT_FRAME_HEIGHT, DEFAULT_FRAME_OFFSET, DEFAULT_FRAME_OFFSET_Y,
  FRAME_DRAG_REENABLE_DELAY_MS,
} from '../services/canvasConstants'
import { useSelectionStore, type RenameSurface } from '../stores/selectionStore'
import type { TextBoxOverlayHandle } from '../components/TextBoxOverlay'

interface UseFrameActionsArgs {
  cards: Card[]
  frames: Record<string, Frame[]>
  setFrames: React.Dispatch<React.SetStateAction<Record<string, Frame[]>>>
  cardLocalDesignCoords: (card: Card, e: any) => { cardLocalX: number; cardLocalY: number; designX: number; designY: number }
  textBoxOverlayRef: React.RefObject<TextBoxOverlayHandle | null>
  isDraggingItemRef: React.MutableRefObject<boolean>
}

/**
 * Frame CRUD, drag, resize, collapse, and rename logic. Takes `cards` only
 * to look up a frame's parent for API calls and coordinate math - it never
 * mutates card state (see useResizeCascade for the one place cards and
 * frames genuinely interact).
 */
export function useFrameActions({
  cards, frames, setFrames, cardLocalDesignCoords, textBoxOverlayRef, isDraggingItemRef,
}: UseFrameActionsArgs) {
  const renamingFrameId = useSelectionStore(s => s.renamingFrameId)
  const { setRenamingFrameId, setSelectedFrameId } = useSelectionStore()

  const [renameValue, setRenameValue] = useState('')

  const frameLocalDesignCoords = (card: Card, frame: Frame, e: any) => {
    const { cardLocalX, cardLocalY } = cardLocalDesignCoords(card, e)
    const frameLocalX = cardLocalX - frame.positionX
    const frameLocalY = cardLocalY - frame.positionY
    const frameScale = frame.width / DESIGN_WIDTH
    return { frameLocalX, frameLocalY, designX: frameLocalX / frameScale, designY: frameLocalY / frameScale }
  }

  const handleStartFrameRename = (frame: Frame, surface: RenameSurface) => {
    setRenameValue(frame.name)
    setRenamingFrameId(frame.id, surface)
  }

  // Frame double-click - a click on the top title-bar strip starts rename
  // (preserving the existing UX); anywhere else creates a text box in the frame.
  const handleFrameDblClick = (card: Card, frame: Frame, e: any) => {
    e.cancelBubble = true
    if (!textBoxOverlayRef.current) return
    if (textBoxOverlayRef.current.editBoxAt(e.evt.clientX, e.evt.clientY, card.id)) return
    const { frameLocalY, designX, designY } = frameLocalDesignCoords(card, frame, e)
    if (frameLocalY < FRAME_TITLE_BAR_HEIGHT) {
      handleStartFrameRename(frame, 'canvas')
      return
    }
    textBoxOverlayRef.current.createTextBoxOnFrame(card, frame, designX, designY)
  }

  // #region handle-frame-drag
  // Shared by both the collapsed-pill and expanded frame Groups in FrameGroup.tsx
  const handleFrameDragStart = (e: any) => {
    e.cancelBubble = true
    isDraggingItemRef.current = true
    e.target.getStage()?.draggable(false)
  }

  // Reported on every onDragMove (after clamping) so TextBoxOverlay can track
  // the frame's live position instead of the stale one in state - see
  // handleFrameDragEnd.
  const handleFrameDragMove = (_card: Card, frame: Frame, e: any) => {
    // Without this the event bubbles to the parent Card's onDragMove, which
    // would report this Frame's local coordinates as the Card's position.
    e.cancelBubble = true
    textBoxOverlayRef.current?.setLiveOffset(frame.id, e.target.x(), e.target.y())
  }

  const handleFrameDragEnd = async (card: Card, frame: Frame, e: any) => {
    e.cancelBubble = true
    const newX = e.target.x()
    const newY = e.target.y()

    setFrames(prev => ({
      ...prev,
      [card.id]: (prev[card.id] || []).map(f =>
        f.id === frame.id ? { ...f, positionX: newX, positionY: newY } : f
      ),
    }))
    textBoxOverlayRef.current?.clearLiveOffset(frame.id)

    setTimeout(() => {
      isDraggingItemRef.current = false
      e.target.getStage()?.draggable(true)
    }, FRAME_DRAG_REENABLE_DELAY_MS)

    try {
      await updateFramePosition(card.id, frame.id, newX, newY)
    } catch (err) {
      console.error('Failed to save frame position:', err)
    }
  }
  // #endregion handle-frame-drag

  // #region handle-frame-resize
  const handleFrameResizeEnd = async (card: Card, frame: Frame, node: any) => {
    if (!node) return

    const rawWidth = node.width() * node.scaleX()
    const rawHeight = node.height() * node.scaleY()
    node.scaleX(1)
    node.scaleY(1)

    const clamped = clampFrameToCard(
      { positionX: node.x(), positionY: node.y(), width: rawWidth, height: rawHeight },
      { width: card.width, height: card.height }
    )
    node.x(clamped.positionX)
    node.y(clamped.positionY)
    node.width(clamped.width)
    node.height(clamped.height)

    setFrames(prev => ({
      ...prev,
      [card.id]: (prev[card.id] || []).map(f =>
        f.id === frame.id ? { ...f, ...clamped } : f
      ),
    }))

    try {
      await updateFrameSize(card.id, frame.id, clamped.width, clamped.height)
      await updateFramePosition(card.id, frame.id, clamped.positionX, clamped.positionY)
    } catch (err) {
      console.error('Failed to save frame size:', err)
    }
  }
  // #endregion handle-frame-resize

  // #region handle-frame-collapse
  const handleFrameCollapseToggle = async (card: Card, frame: Frame, collapsed: boolean) => {
    let nextFrame: Frame = { ...frame, isCollapsed: collapsed }

    if (!collapsed) {
      // Re-expanding: the card may have shrunk while this frame was collapsed
      const clamped = clampFrameToCard(frame, { width: card.width, height: card.height })
      nextFrame = { ...nextFrame, ...clamped }
    }

    setFrames(prev => ({
      ...prev,
      [card.id]: (prev[card.id] || []).map(f => f.id === frame.id ? nextFrame : f),
    }))

    if (useSelectionStore.getState().selectedFrameId === frame.id) {
      setSelectedFrameId(null)
    }

    try {
      await updateFrameCollapsed(card.id, frame.id, collapsed)
      if (!collapsed && (
        nextFrame.width !== frame.width || nextFrame.height !== frame.height ||
        nextFrame.positionX !== frame.positionX || nextFrame.positionY !== frame.positionY
      )) {
        await updateFrameSize(card.id, frame.id, nextFrame.width, nextFrame.height)
        await updateFramePosition(card.id, frame.id, nextFrame.positionX, nextFrame.positionY)
      }
    } catch (err) {
      console.error('Failed to save frame collapsed state:', err)
    }
  }
  // #endregion handle-frame-collapse

  // #region handle-delete-frame
  // Deletes the focused or selected Frame. Returns false if there is none, so
  // the caller can fall back to deleting the Card.
  const handleDeleteActiveFrame = () => {
    const { focusedFrameId, selectedFrameId, clearSelection } = useSelectionStore.getState()
    const frameId = selectedFrameId ?? focusedFrameId
    const frame = Object.values(frames).flat().find(f => f.id === frameId)
    if (!frame) return false
    if (!window.confirm(`Delete the Frame "${frame.name}" and everything in it? This cannot be undone.`)) return true

    deleteFrame(frame.cardId, frame.id)
      .then(() => {
        setFrames(prev => ({ ...prev, [frame.cardId]: (prev[frame.cardId] || []).filter(f => f.id !== frame.id) }))
        clearSelection()
      })
      .catch(err => console.error('Failed to delete frame:', err))
    return true
  }
  // #endregion handle-delete-frame

  // #region handle-create-frame
  const handleCreateFrameFromMenu = async () => {
    const activeCardId = useSelectionStore.getState().focusedCardId ?? useSelectionStore.getState().selectedCardId
    if (!activeCardId) return
    try {
      const newFrame = await createFrame(
        activeCardId, 'Frame', DEFAULT_FRAME_WIDTH, DEFAULT_FRAME_HEIGHT, DEFAULT_FRAME_OFFSET, DEFAULT_FRAME_OFFSET_Y
      )
      setFrames(prev => ({
        ...prev,
        [activeCardId]: [...(prev[activeCardId] || []), newFrame],
      }))
    } catch (err) {
      console.error('Failed to create frame:', err)
    }
  }
  // #endregion handle-create-frame

  // #region handle-frame-rename
  const handleFrameRenameCommit = async () => {
    if (!renamingFrameId) return
    const frameId = renamingFrameId

    let cardId: string | undefined
    for (const card of cards) {
      if ((frames[card.id] || []).some(f => f.id === frameId)) {
        cardId = card.id
        break
      }
    }
    if (!cardId) return

    const trimmed = renameValue.trim()
    setRenamingFrameId(null)

    if (!trimmed) return

    setFrames(prev => ({
      ...prev,
      [cardId]: (prev[cardId] || []).map(f =>
        f.id === frameId ? { ...f, name: trimmed } : f
      ),
    }))

    try {
      await updateFrameName(cardId, frameId, trimmed)
    } catch (err) {
      console.error('Failed to rename frame:', err)
    }
  }
  // #endregion handle-frame-rename

  return {
    renameValue, setRenameValue,
    frameLocalDesignCoords,
    handleFrameDblClick,
    handleFrameDragStart,
    handleFrameDragMove,
    handleFrameDragEnd,
    handleFrameResizeEnd,
    handleFrameCollapseToggle,
    handleCreateFrameFromMenu,
    handleDeleteActiveFrame,
    handleStartFrameRename,
    handleFrameRenameCommit,
  }
}
