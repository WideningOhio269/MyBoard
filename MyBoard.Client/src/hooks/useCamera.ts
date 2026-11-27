// src/hooks/useCamera.ts
import { useEffect, useRef, useState } from 'react'
import type { ControlsConfig } from '../services/controlsService'

const MIN_SCALE = 0.1
const MAX_SCALE = 5
const WHEEL_ZOOM_SPEED = 1.08 // faster than keyboard zoom - scroll is a single deliberate gesture, not a held key

// Mouse-drag pan momentum: `friction` (0-1, user-tunable) maps to a per-frame
// velocity retention factor. friction=1 -> retention=0 (stops dead at
// mouse-up, today's original behavior); friction=0 -> retention=MAX_RETENTION
// (long coast). Velocity below MOMENTUM_EPSILON snaps to zero so the coast
// always actually ends instead of drifting forever at an imperceptible speed.
const MAX_RETENTION = 0.98
const MOMENTUM_EPSILON = 0.05
// How much a new velocity sample influences the tracked drag velocity vs. the
// previous sample - smooths out single choppy pointer-move events.
const VELOCITY_SMOOTHING = 0.5

/**
 * Owns the Konva stage viewport: measured container size, pan/zoom state,
 * the WASD/QE camera-movement animation loop, and mouse-drag pan momentum.
 * `controls` may be null while keybindings are still loading - the movement
 * loop simply idles until it arrives.
 *
 * `pressedKeysRef` and `mousePosRef` are owned by the caller (shared with
 * useKeyboardControls) rather than created here, so the two hooks can be
 * composed in either order without a circular dependency.
 */
export function useCamera(
  controls: ControlsConfig | null,
  pressedKeysRef: React.RefObject<Set<string>>,
  mousePosRef: React.RefObject<{ x: number; y: number }>,
  panSpeed: number,
  zoomSpeed: number,
  friction: number,
  // True while a Card/Frame (rather than the Stage background) is being
  // dragged - Stage drag events still fire in that window (its draggable
  // prop is briefly re-enabled ~50ms after the item drag ends) and must be
  // ignored so a card/frame drag never also pans the camera.
  isDraggingItemRef: React.RefObject<boolean>
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<ResizeObserver | null>(null)
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 })
  const [stagePos, setStagePosState] = useState({ x: 0, y: 0 })
  const [scale, setScaleState] = useState(1)

  const stageRef = useRef<any>(null)

  // #region live-camera
  // The camera's true position right now, updated synchronously on every
  // change. React state (stagePos/scale) only catches up at the next commit,
  // and Konva only redraws on its own next frame - so the HTML text overlay,
  // which lays out from React state, would otherwise drift a frame or more
  // away from the canvas. The overlay reads this ref and onMovedRef instead.
  const liveRef = useRef({ x: 0, y: 0, scale: 1 })
  const onMovedRef = useRef<(() => void) | null>(null)

  // Same signature as a React state setter, so every existing call site (WASD
  // loop, wheel, drag, momentum coast, flyTo) goes through it unchanged.
  const setStagePos = (update: React.SetStateAction<{ x: number; y: number }>) => {
    const next = typeof update === 'function' ? update({ x: liveRef.current.x, y: liveRef.current.y }) : update
    liveRef.current.x = next.x
    liveRef.current.y = next.y
    setStagePosState(next)

    // Keep the canvas in lockstep: when the move didn't come from Konva's own
    // stage drag, move the node and draw now rather than at the next commit
    // plus the next animation frame.
    const stage = stageRef.current
    if (stage && (stage.x() !== next.x || stage.y() !== next.y)) {
      stage.position({ x: next.x, y: next.y })
      stage.draw()
    }
    onMovedRef.current?.()
  }

  const setScale = (update: React.SetStateAction<number>) => {
    const next = typeof update === 'function' ? update(liveRef.current.scale) : update
    liveRef.current.scale = next
    setScaleState(next)
    stageRef.current?.scale({ x: next, y: next })
  }
  // #endregion live-camera

  // Momentum state for mouse-drag panning - see handleStageDragMove/End below.
  const dragVelocityRef = useRef({ x: 0, y: 0 })
  const lastDragSampleRef = useRef({ x: 0, y: 0 })
  const momentumFrameIdRef = useRef<number | null>(null)

  const cancelMomentum = () => {
    if (momentumFrameIdRef.current !== null) {
      cancelAnimationFrame(momentumFrameIdRef.current)
      momentumFrameIdRef.current = null
    }
  }

  // Animated camera travel to a world point (see flyTo below) - a third rAF
  // loop alongside the WASD movement loop and the mouse-drag momentum coast.
  const flyFrameIdRef = useRef<number | null>(null)

  const cancelFlight = () => {
    if (flyFrameIdRef.current !== null) {
      cancelAnimationFrame(flyFrameIdRef.current)
      flyFrameIdRef.current = null
    }
  }

  // Mirrors `dimensions` state for the camera loop below, so the zoom-to-center
  // math always reads the latest viewport size without restarting the loop's effect
  const dimensionsRef = useRef({ width: 0, height: 0 })
  useEffect(() => {
    dimensionsRef.current = dimensions
  }, [dimensions])

  // Measure container via callback ref — fires when the element mounts,
  // regardless of loading state, with no useEffect dependency issues
  const setContainerRef = (node: HTMLDivElement | null) => {
    containerRef.current = node

    if (observerRef.current) {
      observerRef.current.disconnect()
      observerRef.current = null
    }

    if (node) {
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0]
        if (entry) {
          setDimensions({
            width: entry.contentRect.width,
            height: entry.contentRect.height,
          })
        }
      })
      observer.observe(node)
      observerRef.current = observer
    }
  }

  // #region camera-movement-loop
  // Continuously pans and zooms the camera while WASD/QE keys are held,
  // using requestAnimationFrame for smooth movement rather than discrete jumps
  useEffect(() => {
    if (!controls) return

    let frameId: number

    const step = () => {
      const keys = pressedKeysRef.current
      const stage = stageRef.current

      // Keyboard input always wins over a leftover mouse-drag coast or an
      // in-progress flyTo animation.
      if (keys.size > 0) {
        cancelMomentum()
        cancelFlight()
      }

      let dx = 0
      let dy = 0
      if (keys.has(controls.camera.panUp)) dy += panSpeed
      if (keys.has(controls.camera.panDown)) dy -= panSpeed
      if (keys.has(controls.camera.panLeft)) dx += panSpeed
      if (keys.has(controls.camera.panRight)) dx -= panSpeed

      let zoomDelta = 0
      if (keys.has(controls.camera.zoomOut)) zoomDelta -= 1
      if (keys.has(controls.camera.zoomIn)) zoomDelta += 1

      if (zoomDelta !== 0 && stage) {
        // Zoom toward the viewport center, using the same anchor math as the
        // scroll-wheel zoom (handleWheel) but with the center in place of the
        // pointer position. Any simultaneous pan delta is folded in here too,
        // since only one setStagePos call can win per frame.
        const oldScale = stage.scaleX()
        const factor = zoomDelta > 0 ? zoomSpeed : 1 / zoomSpeed
        const newScale = Math.min(Math.max(oldScale * factor, MIN_SCALE), MAX_SCALE)

        const { width, height } = dimensionsRef.current
        const center = { x: width / 2, y: height / 2 }
        const oldPos = { x: stage.x() + dx, y: stage.y() + dy }
        const centerPointTo = {
          x: (center.x - oldPos.x) / oldScale,
          y: (center.y - oldPos.y) / oldScale,
        }

        setScale(newScale)
        setStagePos({
          x: center.x - centerPointTo.x * newScale,
          y: center.y - centerPointTo.y * newScale,
        })
      } else if (dx !== 0 || dy !== 0) {
        setStagePos(prev => ({ x: prev.x + dx, y: prev.y + dy }))
      }

      frameId = requestAnimationFrame(step)
    }

    frameId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frameId)
  }, [controls, panSpeed, zoomSpeed])
  // #endregion camera-movement-loop

  // #region handle-wheel
  const handleWheel = (e: any) => {
    e.evt.preventDefault()
    const stage = e.target.getStage()
    const oldScale = stage.scaleX()
    const pointer = stage.getPointerPosition()
    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    }
    const newScale = e.evt.deltaY < 0 ? oldScale * WHEEL_ZOOM_SPEED : oldScale / WHEEL_ZOOM_SPEED
    const clampedScale = Math.min(Math.max(newScale, MIN_SCALE), MAX_SCALE)
    setScale(clampedScale)
    setStagePos({
      x: pointer.x - mousePointTo.x * clampedScale,
      y: pointer.y - mousePointTo.y * clampedScale,
    })
  }
  // #endregion handle-wheel

  // #region stage-drag-momentum
  // Konva drags the Stage node natively (for performance), so these still
  // need to call setStagePos on every move themselves - see the WhiteboardCanvas
  // text-overlay fix this mirrors. handleStageDragEnd additionally kicks off a
  // momentum coast using the velocity tracked across the drag.
  const handleStageDragStart = (e: any) => {
    if (isDraggingItemRef.current) return
    cancelMomentum()
    cancelFlight()
    // Seed the sample at the drag's actual start position - otherwise the
    // first onDragMove would diff against the stale {0,0} default and
    // produce a huge bogus velocity spike.
    lastDragSampleRef.current = { x: e.target.x(), y: e.target.y() }
    dragVelocityRef.current = { x: 0, y: 0 }
  }

  const handleStageDragMove = (e: any) => {
    if (isDraggingItemRef.current) return
    const pos = { x: e.target.x(), y: e.target.y() }
    const raw = { x: pos.x - lastDragSampleRef.current.x, y: pos.y - lastDragSampleRef.current.y }
    dragVelocityRef.current = {
      x: dragVelocityRef.current.x * (1 - VELOCITY_SMOOTHING) + raw.x * VELOCITY_SMOOTHING,
      y: dragVelocityRef.current.y * (1 - VELOCITY_SMOOTHING) + raw.y * VELOCITY_SMOOTHING,
    }
    lastDragSampleRef.current = pos
    setStagePos(pos)
  }

  const handleStageDragEnd = (e: any) => {
    if (isDraggingItemRef.current) return
    const pos = { x: e.target.x(), y: e.target.y() }
    setStagePos(pos)

    const retention = (1 - friction) * MAX_RETENTION
    let vx = dragVelocityRef.current.x
    let vy = dragVelocityRef.current.y

    if (Math.abs(vx) < MOMENTUM_EPSILON && Math.abs(vy) < MOMENTUM_EPSILON) return

    const coast = () => {
      // Real React state update every frame (not direct node mutation) - this
      // is what keeps the HTML text overlay tracking smoothly during the
      // coast, exactly as it already does during WASD panning.
      setStagePos(prev => ({ x: prev.x + vx, y: prev.y + vy }))
      vx *= retention
      vy *= retention
      if (Math.abs(vx) < MOMENTUM_EPSILON && Math.abs(vy) < MOMENTUM_EPSILON) {
        momentumFrameIdRef.current = null
        return
      }
      momentumFrameIdRef.current = requestAnimationFrame(coast)
    }
    momentumFrameIdRef.current = requestAnimationFrame(coast)
  }
  // #endregion stage-drag-momentum

  // #region fly-to
  // Animated travel to a world point - the Pin "click to travel" gesture.
  // Deliberately not an instant snap: watching the world move is what teaches
  // the user where things are relative to where they started.
  const flyTo = (worldX: number, worldY: number, durationMs: number = 600) => {
    cancelMomentum()
    cancelFlight()

    const stage = stageRef.current
    if (!stage) return

    const currentScale = stage.scaleX()
    const startPos = { x: stage.x(), y: stage.y() }
    const { width, height } = dimensionsRef.current
    // Travel preserves the current zoom - it pans and centers only.
    const endPos = {
      x: width / 2 - worldX * currentScale,
      y: height / 2 - worldY * currentScale,
    }

    const startTime = performance.now()

    const step = (now: number) => {
      // Held WASD/QE keys pre-empt the flight, same as step()'s own guard
      // above - deliberate camera input always wins over an animation.
      if (pressedKeysRef.current.size > 0) {
        flyFrameIdRef.current = null
        return
      }

      const elapsed = now - startTime
      const t = Math.min(elapsed / durationMs, 1)
      // Ease-in-out cubic
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

      // Real React state update every frame (not direct node mutation) - see
      // the comment on stage-drag-momentum above. TextBoxOverlay and
      // FrameRenameInput read stagePos from React state, not the Konva node,
      // so skipping this would desync every HTML overlay mid-flight.
      setStagePos({
        x: startPos.x + (endPos.x - startPos.x) * eased,
        y: startPos.y + (endPos.y - startPos.y) * eased,
      })

      if (t < 1) {
        flyFrameIdRef.current = requestAnimationFrame(step)
      } else {
        flyFrameIdRef.current = null
      }
    }

    flyFrameIdRef.current = requestAnimationFrame(step)
  }
  // #endregion fly-to

  return {
    dimensions,
    stagePos, setStagePos,
    scale, setScale,
    setContainerRef,
    stageRef,
    handleWheel,
    handleStageDragStart,
    handleStageDragMove,
    handleStageDragEnd,
    flyTo,
    liveRef,
    onMovedRef,
  }
}
