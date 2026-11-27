// src/services/controlsService.ts

/**
 * Loads the user-editable controls configuration from the public folder.
 * This file lives outside the database so it can be hand-edited locally
 * without touching persisted board data. A future settings UI can write
 * to this file directly instead of the user editing it by hand.
 */

export interface ControlsConfig {
  camera: {
    panUp: string
    panLeft: string
    panDown: string
    panRight: string
    zoomOut: string
    zoomIn: string
  }
  selection: {
    focusEdit: string
    resize: string
  }
  menu: {
    openQuickAccess: string
    createCard: string
    createFrame: string
    duplicateCard: string
    deleteCard: string
  }
  debug: {
    toggleHitboxes: string
  }
  navigation: {
    dropLandmark: string
    togglePin: string
  }
  textEditor: {
    enterEdit: string
    exitEdit: string
    bold: string
    italic: string
    underline: string
  }
}

// #region loadControlsConfig
export async function loadControlsConfig(): Promise<ControlsConfig> {
  const response = await fetch('/controls.config.json')
  if (!response.ok) throw new Error('Failed to load controls config')
  return response.json()
}
// #endregion loadControlsConfig

// #region matchesBinding
/**
 * Checks whether a keyboard event matches a binding string from the config.
 * Supports modifier combos written as "shift+d". The space bar is written
 * as "space" in config but reported as a literal space character by the
 * browser, so it is normalized here.
 */
export function matchesBinding(e: KeyboardEvent, binding: string): boolean {
  const parts = binding.toLowerCase().split('+')
  const key = parts[parts.length - 1]
  const needsShift = parts.includes('shift')
  const needsCtrl = parts.includes('ctrl')
  const needsAlt = parts.includes('alt')

  const eventKey = e.key === ' ' ? 'space' : e.key.toLowerCase()

  return (
    eventKey === key &&
    e.shiftKey === needsShift &&
    e.ctrlKey === needsCtrl &&
    e.altKey === needsAlt
  )
}
// #endregion matchesBinding