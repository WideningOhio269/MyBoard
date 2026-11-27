// src/services/coordinates.ts

/**
 * The generic screen<->world conversion for the canvas's pan/zoom transform:
 *   screen = world * stageScale + stageOrigin
 *
 * This is the piece of math every coordinate helper on the canvas is built
 * from - textScaling.ts's worldToScreen delegates to the one here after
 * applying its own parent-design-width scaling, and every inline
 * `(pointer - stagePos) / scale` conversion for mouse-to-canvas coordinates
 * (Card creation, Landmark drop) should go through screenToWorld below
 * instead of being re-derived at each call site.
 */

// #region screenToWorld
export function screenToWorld(screenCoord: number, stageOrigin: number, stageScale: number): number {
  return (screenCoord - stageOrigin) / stageScale
}
// #endregion screenToWorld

// #region worldToScreen
export function worldToScreen(worldCoord: number, stageOrigin: number, stageScale: number): number {
  return worldCoord * stageScale + stageOrigin
}
// #endregion worldToScreen
