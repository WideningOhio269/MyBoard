// src/services/frameGeometry.ts

// #region clampFrameToCard
export interface FrameBounds {
  positionX: number
  positionY: number
  width: number
  height: number
}

export interface CardBounds {
  width: number
  height: number
}

export const FRAME_MIN_WIDTH = 80
export const FRAME_MIN_HEIGHT = 60

// Keeps a Frame's position/size inside its parent Card's bounds without
// proportionally scaling it - the frame keeps its size unless it no longer fits.
export function clampFrameToCard(frame: FrameBounds, card: CardBounds): FrameBounds {
  const width = Math.max(FRAME_MIN_WIDTH, Math.min(frame.width, card.width))
  const height = Math.max(FRAME_MIN_HEIGHT, Math.min(frame.height, card.height))
  const positionX = Math.max(0, Math.min(frame.positionX, card.width - width))
  const positionY = Math.max(0, Math.min(frame.positionY, card.height - height))
  return { positionX, positionY, width, height }
}
// #endregion clampFrameToCard
