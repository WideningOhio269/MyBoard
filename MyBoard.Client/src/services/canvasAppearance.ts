// src/services/canvasAppearance.ts

// #region types
export interface CanvasAppearanceSettings {
  /** 0 = the original dark navy canvas, 1 = near-white. Everything between is a blend. */
  backgroundLightness: number
}

export interface CanvasColors {
  background: string
  dotColor: string
}
// #endregion types

// #region defaults
// backgroundLightness defaults to 0, which resolves to exactly the colors the
// canvas used before this setting existed - the app looks unchanged out of the box.
export const DEFAULT_CANVAS_APPEARANCE: CanvasAppearanceSettings = {
  backgroundLightness: 0,
}

const STORAGE_KEY = 'myboard.canvasAppearance.v1'
// #endregion defaults

// #region color-anchors
// The background is a straight two-point blend.
const BACKGROUND_DARK = '#1a1a2e'   // matches --color-bg in App.css
const BACKGROUND_LIGHT = '#fafafa'

// The dot needs a three-stop curve, not a straight blend. On the dark canvas the
// dot is LIGHTER than the background; on the light canvas it must be DARKER. A
// straight blend between those two ends therefore passes through the background's
// own color partway along - measured at 50%, background #8a8a94 vs dot #8d8db9 -
// and the grid vanishes. The middle stop routes the dot around that crossover by
// staying dark and strongly saturated exactly where the background is neutral grey,
// so the dots hold contrast at every slider position while both ends stay exact.
const DOT_STOPS: ReadonlyArray<{ at: number; color: string }> = [
  { at: 0,   color: '#4a4a8a' },  // the grid dot color before this setting existed
  { at: 0.5, color: '#5a5ab4' },  // saturated indigo against a neutral grey background
  { at: 1,   color: '#6a6a9e' },  // deep indigo - stays high-contrast on near-white
]
// #endregion color-anchors

// #region color-math
function parseHex(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
}

function toHex(channel: number): string {
  return Math.round(channel).toString(16).padStart(2, '0')
}

/**
 * Blends two #rrggbb colors channel by channel. t is clamped to 0..1 so a bad
 * stored value can never produce an out-of-range color string.
 */
export function lerpHex(from: string, to: string, t: number): string {
  const amount = Math.min(1, Math.max(0, t))
  const [r1, g1, b1] = parseHex(from)
  const [r2, g2, b2] = parseHex(to)
  return `#${toHex(r1 + (r2 - r1) * amount)}${toHex(g1 + (g2 - g1) * amount)}${toHex(b1 + (b2 - b1) * amount)}`
}

/**
 * Walks the DOT_STOPS curve. Continuous across every stop, so dragging the
 * slider never produces a visible jump in the grid color.
 */
function resolveDotColor(t: number): string {
  const amount = Math.min(1, Math.max(0, t))
  for (let i = 0; i < DOT_STOPS.length - 1; i++) {
    const from = DOT_STOPS[i]
    const to = DOT_STOPS[i + 1]
    if (amount <= to.at) {
      const span = to.at - from.at
      return lerpHex(from.color, to.color, span === 0 ? 0 : (amount - from.at) / span)
    }
  }
  return DOT_STOPS[DOT_STOPS.length - 1].color
}

/**
 * Single source of truth for turning the slider value into real colors, so no
 * component ever does color math itself.
 */
export function resolveCanvasColors(backgroundLightness: number): CanvasColors {
  return {
    background: lerpHex(BACKGROUND_DARK, BACKGROUND_LIGHT, backgroundLightness),
    dotColor: resolveDotColor(backgroundLightness),
  }
}
// #endregion color-math

// #region persistence
// Tolerant of missing/corrupt localStorage data - falls back to defaults rather
// than throwing, same spirit as cameraSettings.loadCameraSettings.
export function loadCanvasAppearance(): CanvasAppearanceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_CANVAS_APPEARANCE }
    const parsed = JSON.parse(raw)
    return {
      backgroundLightness: typeof parsed.backgroundLightness === 'number'
        ? parsed.backgroundLightness
        : DEFAULT_CANVAS_APPEARANCE.backgroundLightness,
    }
  } catch {
    return { ...DEFAULT_CANVAS_APPEARANCE }
  }
}

export function saveCanvasAppearance(settings: CanvasAppearanceSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // localStorage can throw in private-browsing/quota-exceeded cases - the
    // setting just won't persist across reloads, a harmless failure here.
  }
}
// #endregion persistence
