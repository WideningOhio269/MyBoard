// src/hooks/useCanvasAppearance.ts
import { useState } from 'react'
import {
  loadCanvasAppearance,
  saveCanvasAppearance,
  resolveCanvasColors,
} from '../services/canvasAppearance'

/**
 * User-tunable canvas appearance (background lightness), persisted to
 * localStorage since this is a single-browser, no-auth personal preference
 * with no reason to touch the backend - same approach as useCameraSettings.
 *
 * Returns the resolved colors alongside the raw slider value so consumers can
 * paint directly without knowing how the blend is calculated.
 */
export function useCanvasAppearance() {
  const [settings, setSettings] = useState(() => loadCanvasAppearance())

  const setBackgroundLightness = (backgroundLightness: number) => {
    setSettings(prev => {
      const next = { ...prev, backgroundLightness }
      saveCanvasAppearance(next)
      return next
    })
  }

  const colors = resolveCanvasColors(settings.backgroundLightness)

  return {
    backgroundLightness: settings.backgroundLightness,
    setBackgroundLightness,
    background: colors.background,
    dotColor: colors.dotColor,
  }
}
