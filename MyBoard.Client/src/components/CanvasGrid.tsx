// src/components/CanvasGrid.tsx
import { memo } from 'react'
import { Shape } from 'react-konva'
import type Konva from 'konva'

// #region constants
const GRID_SIZE = 60          // world units between dots at 1x zoom
const DOT_RADIUS = 1.5        // on-screen dot radius in pixels, constant at any zoom
const MIN_SCREEN_SPACING = 24 // dots closer than this on screen trigger a coarser step
const TAU = Math.PI * 2
// #endregion constants

// #region types
interface CanvasGridProps {
  stagePos: { x: number; y: number }
  scale: number
  width: number
  height: number
  /** Blended with the canvas background so the grid stays visible at any lightness. */
  dotColor: string
}
// #endregion types

/**
 * Infinite dot grid for the whiteboard canvas.
 *
 * Draws every dot into a single Konva node rather than one node per dot.
 * Konva has already applied the Stage transform to the context by the time
 * sceneFunc runs, so dots are drawn in WORLD coordinates and the transform
 * positions them — this is what keeps them anchored to the canvas (a Card
 * always sits on the same dots) instead of drifting or snapping.
 */
// #region component
export const CanvasGrid = memo(function CanvasGrid({ stagePos, scale, width, height, dotColor }: CanvasGridProps) {
  return (
    <Shape
      listening={false}
      perfectDrawEnabled={false}
      sceneFunc={(ctx: Konva.Context) => {
        // Visible region converted from screen space into world space
        const left = -stagePos.x / scale
        const top = -stagePos.y / scale
        const right = (width - stagePos.x) / scale
        const bottom = (height - stagePos.y) / scale

        // Level of detail: a fixed world step would demand ~28,000 dots when
        // zoomed to 0.1x. Doubling until dots are far enough apart on screen
        // bounds the count and keeps visual density even at every zoom level.
        let step = GRID_SIZE
        while (step * scale < MIN_SCREEN_SPACING) step *= 2

        // Start at the first grid line at or before the visible edge so dots
        // stay on absolute world positions rather than viewport-relative ones
        const startX = Math.floor(left / step) * step
        const startY = Math.floor(top / step) * step

        const radius = DOT_RADIUS / scale // counteract zoom to hold apparent size

        // Accumulate every dot into one path and fill once. The moveTo before
        // each arc keeps Canvas from joining the arcs with straight lines.
        ctx.beginPath()
        for (let x = startX; x <= right; x += step) {
          for (let y = startY; y <= bottom; y += step) {
            ctx.moveTo(x + radius, y)
            ctx.arc(x, y, radius, 0, TAU, false)
          }
        }
        ctx.fillStyle = dotColor
        ctx.fill()
      }}
    />
  )
})
// #endregion component
