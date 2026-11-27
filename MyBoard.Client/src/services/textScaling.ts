// src/services/textScaling.ts
import { worldToScreen as coordWorldToScreen } from './coordinates'

/**
 * Coordinate and font-size math for text boxes rendered as HTML overlays
 * on top of the Konva canvas.
 *
 * Text boxes are stored in card-local (or frame-local) pixels at the parent's
 * DESIGN_WIDTH. On screen, every stored dimension is multiplied by:
 *   (parent.currentWidth / DESIGN_WIDTH)  -> "parent scale"
 *   * stageScale                          -> canvas zoom
 *
 * The parent scale is what makes text grow with the card: enlarging a card via
 * the Transformer widens its currentWidth without touching stored text-box data.
 */

// #region constants

// The reference width every parent (Card or Frame) is measured against.
// Text boxes stored at this width render at their "natural" pixel size.
export const DESIGN_WIDTH = 300

// Base font size in pixels at DESIGN_WIDTH and stageScale = 1.
export const BASE_FONT_SIZE = 16

// #endregion constants

// #region parentScale
// The multiplier applied to every stored dimension for a given parent.
export function parentScale(parentWidth: number): number {
  return parentWidth / DESIGN_WIDTH
}
// #endregion parentScale

// #region worldToScreen
// Convert a card-local pixel (at design width) to a screen pixel.
// worldOffsetX/Y is the parent's top-left in world space (card.positionX +
// frame.positionX + ... etc, whichever ancestors apply).
export function worldToScreen(
  localPx: number,
  worldOffset: number,
  ownerWidth: number,
  stageOrigin: number,
  stageScale: number
): number {
  const scaled = localPx * parentScale(ownerWidth)
  return coordWorldToScreen(worldOffset + scaled, stageOrigin, stageScale)
}
// #endregion worldToScreen

// #region computeFontSize
// Effective font size in screen pixels for text rendered inside a parent.
export function computeFontSize(parentWidth: number, stageScale: number): number {
  return BASE_FONT_SIZE * parentScale(parentWidth) * stageScale
}
// #endregion computeFontSize

// #region scaledLength
// Convert a stored length (width or height) to a screen length.
export function scaledLength(localPx: number, parentWidth: number, stageScale: number): number {
  return localPx * parentScale(parentWidth) * stageScale
}
// #endregion scaledLength
