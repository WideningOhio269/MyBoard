// src/hooks/useCardActions.ts
import { useState } from 'react'
import { createCard, duplicateCard, updateCardPosition, updateCardPin, updateCardName, deleteCard } from '../services/api/cardService'
import type { Card } from '../services/api/cardService'
import type { Whiteboard } from '../services/api/whiteboardService'
import { getFrames } from '../services/api/frameService'
import type { Frame } from '../services/api/frameService'
import { flushAllSaves, hasFailedSaves } from '../services/textSaveQueue'
import { DESIGN_WIDTH } from '../services/textScaling'
import { screenToWorld } from '../services/coordinates'
import { CARD_DUPLICATE_OFFSET, CARD_DRAG_REENABLE_DELAY_MS } from '../services/canvasConstants'
import { useSelectionStore, type RenameSurface } from '../stores/selectionStore'
import type { TextBoxOverlayHandle } from '../components/TextBoxOverlay'

interface UseCardActionsArgs {
  whiteboard: Whiteboard | null
  cards: Card[]
  setCards: React.Dispatch<React.SetStateAction<Card[]>>
  setFrames: React.Dispatch<React.SetStateAction<Record<string, Frame[]>>>
  stagePos: { x: number; y: number }
  scale: number
  mousePosRef: React.RefObject<{ x: number; y: number }>
  isDraggingItemRef: React.MutableRefObject<boolean>
  textBoxOverlayRef: React.RefObject<TextBoxOverlayHandle | null>
}

/**
 * Card CRUD, drag, and coordinate-conversion logic. Deliberately has no
 * knowledge of Frames - the one place cards and frames genuinely interact
 * (a card resize re-clamping its child frames) lives in useResizeCascade,
 * so this hook's boundary stays clean.
 */
export function useCardActions({
  whiteboard, cards, setCards, setFrames, stagePos, scale, mousePosRef, isDraggingItemRef, textBoxOverlayRef,
}: UseCardActionsArgs) {
  const { selectCardForResize, clearSelection, setRenamingCardId } = useSelectionStore()
  const [renameValue, setRenameValue] = useState('')

  // #region quick-menu-actions
  const handleCreateFromMenu = async () => {
    if (!whiteboard) return
    const canvasX = screenToWorld(mousePosRef.current.x, stagePos.x, scale)
    const canvasY = screenToWorld(mousePosRef.current.y, stagePos.y, scale)

    try {
      const newCard = await createCard(whiteboard.id, canvasX, canvasY)
      setCards(prev => [...prev, newCard])
    } catch (err) {
      console.error('Failed to create card:', err)
    }
  }

  const handleDuplicateFromMenu = async () => {
    const activeCardId = useSelectionStore.getState().focusedCardId ?? useSelectionStore.getState().selectedCardId
    if (!whiteboard || !activeCardId) return
    const source = cards.find(c => c.id === activeCardId)
    if (!source) return

    try {
      // The backend copies what it has stored, so unsaved typing goes first.
      await flushAllSaves()
      if (hasFailedSaves()) throw new Error('Text is not saved yet; not duplicating a stale copy')
      const newCard = await duplicateCard(
        whiteboard.id, source.id,
        source.positionX + CARD_DUPLICATE_OFFSET,
        source.positionY + CARD_DUPLICATE_OFFSET
      )
      const newFrames = await getFrames(newCard.id)
      setFrames(prev => ({ ...prev, [newCard.id]: newFrames }))
      setCards(prev => [...prev, newCard])
      selectCardForResize(newCard.id)
    } catch (err) {
      console.error('Failed to duplicate card:', err)
    }
  }

  const handleDeleteFromMenu = async () => {
    const activeCardId = useSelectionStore.getState().focusedCardId ?? useSelectionStore.getState().selectedCardId
    if (!whiteboard || !activeCardId) return
    if (!window.confirm('Delete this Card and everything in it? This cannot be undone.')) return

    try {
      await deleteCard(whiteboard.id, activeCardId)
      setCards(prev => prev.filter(c => c.id !== activeCardId))
      setFrames(({ [activeCardId]: _removed, ...rest }) => rest)
      clearSelection()
    } catch (err) {
      console.error('Failed to delete card:', err)
    }
  }

  const handleSetPin = async (cardId: string, pinned: boolean) => {
    if (!whiteboard) return
    setCards(prev => prev.map(c => c.id === cardId ? { ...c, isGlobalPin: pinned } : c))

    try {
      await updateCardPin(whiteboard.id, cardId, pinned)
    } catch (err) {
      console.error('Failed to update card pin state:', err)
    }
  }

  const handleTogglePinFromMenu = async () => {
    const activeCardId = useSelectionStore.getState().focusedCardId ?? useSelectionStore.getState().selectedCardId
    if (!activeCardId) return
    const card = cards.find(c => c.id === activeCardId)
    if (!card) return
    await handleSetPin(activeCardId, !card.isGlobalPin)
  }
  // #endregion quick-menu-actions

  // #region handle-card-rename
  const handleStartCardRename = (card: Card, surface: RenameSurface) => {
    setRenameValue(card.name)
    setRenamingCardId(card.id, surface)
  }

  // Unlike a Frame, a Card may be left blank: that returns it to its default label.
  const handleCardRenameCommit = async () => {
    const cardId = useSelectionStore.getState().renamingCardId
    const card = cards.find(c => c.id === cardId)
    setRenamingCardId(null)
    if (!whiteboard || !card) return

    const name = renameValue.trim()
    if (name === card.name) return
    setCards(prev => prev.map(c => c.id === card.id ? { ...c, name } : c))

    try {
      await updateCardName(whiteboard.id, card.id, name)
    } catch (err) {
      console.error('Failed to rename card:', err)
    }
  }
  // #endregion handle-card-rename

  // #region handle-double-click
  const handleStageDoubleClick = async (e: any) => {
    if (e.target !== e.target.getStage()) return
    if (!whiteboard) return
    // Text can hang below its Card; double-clicking it edits it.
    if (textBoxOverlayRef.current?.editBoxAt(e.evt.clientX, e.evt.clientY)) return

    const stage = e.target.getStage()
    const pointer = stage.getPointerPosition()
    const canvasX = screenToWorld(pointer.x, stagePos.x, scale)
    const canvasY = screenToWorld(pointer.y, stagePos.y, scale)

    try {
      const newCard = await createCard(whiteboard.id, canvasX, canvasY)
      setCards(prev => [...prev, newCard])
    } catch (err) {
      console.error('Failed to create card:', err)
    }
  }

  // Convert a Konva pointer event to card-local coords in DESIGN_WIDTH pixels.
  // The overlay stores/expects box.x, box.y at DESIGN_WIDTH so text scales with
  // the card - see services/textScaling.ts.
  const cardLocalDesignCoords = (card: Card, e: any) => {
    const stage = e.target.getStage()
    const pointer = stage.getPointerPosition()
    const cardLocalX = screenToWorld(pointer.x, stagePos.x, scale) - card.positionX
    const cardLocalY = screenToWorld(pointer.y, stagePos.y, scale) - card.positionY
    const cardScale = card.width / DESIGN_WIDTH
    return { cardLocalX, cardLocalY, designX: cardLocalX / cardScale, designY: cardLocalY / cardScale }
  }
  // #endregion handle-double-click

  // #region handle-card-drag
  const handleCardDragStart = (e: any) => {
    isDraggingItemRef.current = true
    e.target.getStage()?.draggable(false)
  }

  // Reported on every onDragMove so TextBoxOverlay can track the card's live
  // position instead of the stale one in state - see handleCardDragEnd.
  const handleCardDragMove = (card: Card, e: any) => {
    textBoxOverlayRef.current?.setLiveOffset(card.id, e.target.x(), e.target.y())
  }

  const handleCardDragEnd = async (card: Card, e: any) => {
    const newX = e.target.x()
    const newY = e.target.y()

    setCards(prev => prev.map(c =>
      c.id === card.id ? { ...c, positionX: newX, positionY: newY } : c
    ))
    textBoxOverlayRef.current?.clearLiveOffset(card.id)

    setTimeout(() => {
      isDraggingItemRef.current = false
      e.target.getStage()?.draggable(true)
    }, CARD_DRAG_REENABLE_DELAY_MS)

    try {
      await updateCardPosition(whiteboard!.id, card.id, newX, newY)
    } catch (err) {
      console.error('Failed to save card position:', err)
    }
  }
  // #endregion handle-card-drag

  return {
    handleCreateFromMenu,
    handleDuplicateFromMenu,
    handleDeleteFromMenu,
    handleTogglePinFromMenu,
    renameValue, setRenameValue,
    handleStartCardRename,
    handleCardRenameCommit,
    handleSetPin,
    handleStageDoubleClick,
    cardLocalDesignCoords,
    handleCardDragStart,
    handleCardDragMove,
    handleCardDragEnd,
  }
}
