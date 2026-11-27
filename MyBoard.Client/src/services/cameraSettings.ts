// src/services/cameraSettings.ts

// #region types
export interface CameraSettings {
  panSpeed: number
  zoomSpeed: number
  friction: number
  // How softly text follows a Card/Frame being dragged: 0 = locked to the
  // shape, 1 = very loose. The trail is always clamped inside its parent.
  textTrail: number
}
// #endregion types

// #region defaults
// panSpeed/zoomSpeed match the values useCamera.ts hardcoded before this
// setting existed, so the default feel is unchanged out of the box.
export const DEFAULT_CAMERA_SETTINGS: CameraSettings = {
  panSpeed: 8,
  zoomSpeed: 1.02,
  friction: 0.6,
  textTrail: 0.5,
}

const STORAGE_KEY = 'myboard.cameraSettings.v1'
// #endregion defaults

// #region persistence
// Tolerant of missing/corrupt localStorage data - falls back to defaults
// rather than throwing, same spirit as contentBlockService's parseTextContent.
export function loadCameraSettings(): CameraSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_CAMERA_SETTINGS }
    const parsed = JSON.parse(raw)
    return {
      panSpeed: typeof parsed.panSpeed === 'number' ? parsed.panSpeed : DEFAULT_CAMERA_SETTINGS.panSpeed,
      zoomSpeed: typeof parsed.zoomSpeed === 'number' ? parsed.zoomSpeed : DEFAULT_CAMERA_SETTINGS.zoomSpeed,
      friction: typeof parsed.friction === 'number' ? parsed.friction : DEFAULT_CAMERA_SETTINGS.friction,
      textTrail: typeof parsed.textTrail === 'number' ? parsed.textTrail : DEFAULT_CAMERA_SETTINGS.textTrail,
    }
  } catch {
    return { ...DEFAULT_CAMERA_SETTINGS }
  }
}

export function saveCameraSettings(settings: CameraSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // localStorage can throw in private-browsing/quota-exceeded cases - the
    // setting just won't persist across reloads, which is a harmless failure
    // for a personal-touch preference like this.
  }
}
// #endregion persistence
