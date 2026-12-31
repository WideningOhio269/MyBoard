// src/hooks/useResizeCascade.ts
import { updateCardPosition, updateCardSize } from '../services/api/cardService'
import type { Card } from '../services/api/cardService'
import { updateFramePosition, updateFrameSize } from '../services/api/frameService'
import type { Frame } from '../services/api/frameService'
import type { Whiteboard } from '../services/api/whiteboardService'
import { clampFrameToCard } from '../services/frameGeometry'
import { CARD_MIN_WIDTH, CARD_MIN_HEIGHT, COLLAPSED_FRAME_WIDTH, COLLAPSED_FRAME_HEIGHT } from '../services/canvasConstants'

interface UseResizeCascadeArgs {
  whiteboard: Whiteboard | null
  frames: Record<string, Frame[]>
  setFrames: React.Dispatch<React.SetStateAction<Record<string, Frame[]>>>
  setCards: React.Dispatch<React.SetStateAction<Card[]>>
}

/**
 * Resizing a Card is the one place Card and Frame state genuinely cross: a
 * card's child frames must be re-clamped into its new bounds and persisted.
 * Kept as its own hook rather than folded into useCardActions or
 * useFrameActions, so neither hook needs to know about the other's state.
 */
export function useResizeCascade({ whiteboard, frames, setFrames, setCards }: UseResizeCascadeArgs) {
  const handleCardResizeEnd = async (card: Card, node: any) => {
    if (!node) return

    const newWidth = Math.max(CARD_MIN_WIDTH, node.width() * node.scaleX())
    const newHeight = Math.max(CARD_MIN_HEIGHT, node.height() * node.scaleY())

    node.scaleX(1)
    node.scaleY(1)

    // Dragging a top or left handle moves the Card as well as resizing it.
    const newX = node.x()
    const newY = node.y()

    setCards(prev => prev.map(c =>
      c.id === card.id ? { ...c, positionX: newX, positionY: newY, width: newWidth, height: newHeight } : c
    ))

    // Pull any child frames back inside the card's new bounds. Frames never
    // proportionally scale with the card - they keep their size unless it no
    // longer fits. Collapsed frames are clamped against their small pill
    // footprint, and their real (stored) width/height is never touched, so the
    // size they'll return to on expand survives untouched.
    const cardBounds = { width: newWidth, height: newHeight }
    const changedFrames: { id: string; positionX: number; positionY: number; width: number; height: number; sizeChanged: boolean }[] = []

    for (const f of (frames[card.id] || [])) {
      const displayBounds = f.isCollapsed
        ? { positionX: f.positionX, positionY: f.positionY, width: COLLAPSED_FRAME_WIDTH, height: COLLAPSED_FRAME_HEIGHT }
        : f
      const clamped = clampFrameToCard(displayBounds, cardBounds)
      const positionChanged = clamped.positionX !== f.positionX || clamped.positionY !== f.positionY
      const sizeChanged = !f.isCollapsed && (clamped.width !== f.width || clamped.height !== f.height)
      if (positionChanged || sizeChanged) {
        changedFrames.push({
          id: f.id,
          positionX: clamped.positionX,
          positionY: clamped.positionY,
          width: f.isCollapsed ? f.width : clamped.width,
          height: f.isCollapsed ? f.height : clamped.height,
          sizeChanged,
        })
      }
    }

    if (changedFrames.length > 0) {
      setFrames(prev => ({
        ...prev,
        [card.id]: (prev[card.id] || []).map(f => {
          const match = changedFrames.find(c => c.id === f.id)
          return match ? { ...f, positionX: match.positionX, positionY: match.positionY, width: match.width, height: match.height } : f
        }),
      }))
    }

    try {
      await updateCardSize(whiteboard!.id, card.id, newWidth, newHeight)
      await updateCardPosition(whiteboard!.id, card.id, newX, newY)
      for (const f of changedFrames) {
        await updateFramePosition(card.id, f.id, f.positionX, f.positionY)
        if (f.sizeChanged) {
          await updateFrameSize(card.id, f.id, f.width, f.height)
        }
      }
    } catch (err) {
      console.error('Failed to save card size:', err)
    }
  }

  return { handleCardResizeEnd }
}
