// src/hooks/useCameraSettings.ts
import { useState } from 'react'
import { loadCameraSettings, saveCameraSettings } from '../services/cameraSettings'

/**
 * User-tunable camera feel (WASD pan speed, Q/E zoom speed, mouse-drag pan
 * friction), persisted to localStorage since this is a single-browser,
 * no-auth personal preference with no reason to touch the backend.
 */
export function useCameraSettings() {
  const [settings, setSettings] = useState(() => loadCameraSettings())

  const setPanSpeed = (panSpeed: number) => {
    setSettings(prev => {
      const next = { ...prev, panSpeed }
      saveCameraSettings(next)
      return next
    })
  }

  const setZoomSpeed = (zoomSpeed: number) => {
    setSettings(prev => {
      const next = { ...prev, zoomSpeed }
      saveCameraSettings(next)
      return next
    })
  }

  const setFriction = (friction: number) => {
    setSettings(prev => {
      const next = { ...prev, friction }
      saveCameraSettings(next)
      return next
    })
  }

  const setTextTrail = (textTrail: number) => {
    setSettings(prev => {
      const next = { ...prev, textTrail }
      saveCameraSettings(next)
      return next
    })
  }

  return {
    panSpeed: settings.panSpeed,
    zoomSpeed: settings.zoomSpeed,
    friction: settings.friction,
    textTrail: settings.textTrail,
    setPanSpeed,
    setZoomSpeed,
    setFriction,
    setTextTrail,
  }
}
