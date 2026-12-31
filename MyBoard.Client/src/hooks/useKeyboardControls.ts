// src/hooks/useKeyboardControls.ts
import { useEffect, useState } from 'react'
import { loadControlsConfig, matchesBinding } from '../services/controlsService'
import type { ControlsConfig } from '../services/controlsService'
import { useSelectionStore } from '../stores/selectionStore'

interface UseKeyboardControlsArgs {
  quickMenuOpen: boolean
  setQuickMenuOpen: React.Dispatch<React.SetStateAction<boolean>>
  setQuickMenuPos: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>
  mousePosRef: React.RefObject<{ x: number; y: number }>
  pressedKeysRef: React.RefObject<Set<string>>
  setDebugMode: React.Dispatch<React.SetStateAction<boolean>>
  onCreateCard: () => void
  onCreateFrame: () => void
  onDuplicateCard: () => void
  onDeleteCard: () => void
  onDropLandmark: () => void
  onTogglePin: () => void
}

/**
 * Loads controls.config.json and wires the global keyboard listener: WASD/QE
 * held-key tracking for the camera loop (useCamera), the quick access menu,
 * its action keys, and the debug hitbox toggle. Knows nothing about cards or
 * frames directly - callers supply the create/duplicate/delete callbacks.
 *
 * The four callbacks must be referentially stable across renders (the
 * caller is expected to pass stable wrappers, e.g. via a "latest ref"
 * indirection) - otherwise this effect's window listeners would be torn
 * down and re-added on every card/frame mutation, which was the original
 * bug in the pre-split WhiteboardCanvas.tsx.
 */
export function useKeyboardControls({
  quickMenuOpen, setQuickMenuOpen, setQuickMenuPos,
  mousePosRef, pressedKeysRef, setDebugMode,
  onCreateCard, onCreateFrame, onDuplicateCard, onDeleteCard,
  onDropLandmark, onTogglePin,
}: UseKeyboardControlsArgs) {
  const [controls, setControls] = useState<ControlsConfig | null>(null)
  const [controlsLoading, setControlsLoading] = useState(true)

  // #region load-controls
  // Loads user-editable keybindings from public/controls.config.json
  useEffect(() => {
    async function loadControls() {
      try {
        const config = await loadControlsConfig()
        setControls(config)
      } catch (err) {
        console.error('Failed to load controls config:', err)
      } finally {
        setControlsLoading(false)
      }
    }

    loadControls()
  }, [])
  // #endregion load-controls

  // #region keyboard-controls
  // Global keyboard handler driving WASD pan and Q/E zoom tracking, the
  // quick access menu, menu action keys, and the debug hitbox toggle. All
  // bindings are read from controls.config.json rather than hardcoded.
  useEffect(() => {
    if (!controls) return

    // Held continuously and read each frame by useCamera's movement loop,
    // rather than acted on directly here
    const heldCameraKeys = [
      controls.camera.panUp,
      controls.camera.panLeft,
      controls.camera.panDown,
      controls.camera.panRight,
      controls.camera.zoomOut,
      controls.camera.zoomIn,
    ]

    const handleKeyDown = (e: KeyboardEvent) => {
      if (useSelectionStore.getState().renamingFrameId) return
      if (useSelectionStore.getState().renamingCardId) return
      // Same guard while a dropped Landmark is being named.
      if (useSelectionStore.getState().renamingLandmarkId) return
      // Same guard for text-editor mode - WASD/space should type as literals,
      // not steer the camera or open the quick menu. The editor's own Escape
      // handler (in TextBoxView) fires before this listener does.
      if (useSelectionStore.getState().editingBlockId) return

      const key = e.key === ' ' ? 'space' : e.key.toLowerCase()

      // Track held pan/zoom keys for the animation loop, and close the menu on movement
      if (heldCameraKeys.includes(key)) {
        pressedKeysRef.current.add(key)
        if (quickMenuOpen) setQuickMenuOpen(false)
        return
      }

      if (matchesBinding(e, controls.debug.toggleHitboxes)) {
        e.preventDefault()
        setDebugMode(prev => !prev)
        return
      }

      // Navigation actions fire globally, not just while the quick menu is
      // open - same category as the debug toggle above.
      if (matchesBinding(e, controls.navigation.dropLandmark)) {
        e.preventDefault()
        onDropLandmark()
        return
      }

      if (matchesBinding(e, controls.navigation.togglePin)) {
        e.preventDefault()
        onTogglePin()
        return
      }

      if (matchesBinding(e, controls.menu.openQuickAccess)) {
        e.preventDefault()
        setQuickMenuPos(mousePosRef.current)
        setQuickMenuOpen(prev => !prev)
        return
      }

      // Menu action keys only fire while the menu is open
      if (quickMenuOpen) {
        if (matchesBinding(e, controls.menu.createCard)) {
          onCreateCard()
          return
        }
        if (matchesBinding(e, controls.menu.createFrame)) {
          onCreateFrame()
          return
        }
        if (matchesBinding(e, controls.menu.duplicateCard)) {
          onDuplicateCard()
          return
        }
        if (matchesBinding(e, controls.menu.deleteCard)) {
          onDeleteCard()
          return
        }
      }

      // Escape always closes the menu - a universal convention, not config bound
      if (e.key === 'Escape') {
        setQuickMenuOpen(false)
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key === ' ' ? 'space' : e.key.toLowerCase()
      if (heldCameraKeys.includes(key)) {
        pressedKeysRef.current.delete(key)
      }
    }

    // A key released while another window has focus never sends keyup.
    const handleBlur = () => pressedKeysRef.current.clear()

    window.addEventListener('blur', handleBlur)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [controls, quickMenuOpen, onCreateCard, onCreateFrame, onDuplicateCard, onDeleteCard, onDropLandmark, onTogglePin])
  // #endregion keyboard-controls

  return { controls, controlsLoading }
}
