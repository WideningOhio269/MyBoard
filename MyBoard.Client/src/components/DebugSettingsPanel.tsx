// src/components/DebugSettingsPanel.tsx
import type { CSSProperties } from 'react'

const panelStyle: CSSProperties = {
  position: 'absolute',
  right: 12,
  top: 12,
  backgroundColor: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  borderRadius: '6px',
  padding: '10px 12px',
  boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
  minWidth: '220px',
  fontSize: '12px',
  color: 'var(--color-text)',
  userSelect: 'none',
}

const rowStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  marginTop: '10px',
}

const labelRowStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  color: 'var(--color-text-dim)',
}

const sectionHeaderStyle: CSSProperties = {
  color: 'var(--color-text-dim)',
  fontSize: '10px',
  letterSpacing: '1px',
}

// Separates the appearance section from the camera section above it
const sectionDividerStyle: CSSProperties = {
  ...sectionHeaderStyle,
  marginTop: '14px',
  paddingTop: '12px',
  borderTop: '1px solid var(--color-border)',
}

interface DebugSettingsPanelProps {
  panSpeed: number
  zoomSpeed: number
  friction: number
  textTrail: number
  backgroundLightness: number
  onPanSpeedChange: (value: number) => void
  onZoomSpeedChange: (value: number) => void
  onFrictionChange: (value: number) => void
  onTextTrailChange: (value: number) => void
  onBackgroundLightnessChange: (value: number) => void
}

/**
 * Camera-feel sliders (WASD pan speed, Q/E zoom speed, mouse-drag pan
 * friction) plus canvas appearance (background lightness), surfaced inside
 * the existing debug overlay (shift+b) rather than behind a dedicated
 * settings entry point - just a personal-touch addition, not a required
 * feature.
 */
export function DebugSettingsPanel({
  panSpeed, zoomSpeed, friction, textTrail, backgroundLightness,
  onPanSpeedChange, onZoomSpeedChange, onFrictionChange, onTextTrailChange, onBackgroundLightnessChange,
}: DebugSettingsPanelProps) {
  return (
    <div style={panelStyle}>
      <div style={sectionHeaderStyle}>
        CAMERA FEEL
      </div>

      <div style={rowStyle}>
        <div style={labelRowStyle}>
          <span>Pan Speed (WASD)</span>
          <span>{panSpeed.toFixed(1)}</span>
        </div>
        <input
          type="range"
          min={2}
          max={20}
          step={0.5}
          value={panSpeed}
          onChange={(e) => onPanSpeedChange(Number(e.target.value))}
        />
      </div>

      <div style={rowStyle}>
        <div style={labelRowStyle}>
          <span>Zoom Speed (Q/E)</span>
          <span>{zoomSpeed.toFixed(3)}</span>
        </div>
        <input
          type="range"
          min={1.005}
          max={1.05}
          step={0.001}
          value={zoomSpeed}
          onChange={(e) => onZoomSpeedChange(Number(e.target.value))}
        />
      </div>

      <div style={rowStyle}>
        <div style={labelRowStyle}>
          <span>Mouse Pan Friction</span>
          <span>{friction.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={friction}
          onChange={(e) => onFrictionChange(Number(e.target.value))}
        />
      </div>

      <div style={rowStyle}>
        <div style={labelRowStyle}>
          <span>Text Trail (card/frame drag)</span>
          <span>{textTrail.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={textTrail}
          onChange={(e) => onTextTrailChange(Number(e.target.value))}
        />
      </div>

      <div style={sectionDividerStyle}>
        CANVAS APPEARANCE
      </div>

      <div style={rowStyle}>
        <div style={labelRowStyle}>
          <span>Background Lightness</span>
          <span>{Math.round(backgroundLightness * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={backgroundLightness}
          onChange={(e) => onBackgroundLightnessChange(Number(e.target.value))}
        />
      </div>
    </div>
  )
}
