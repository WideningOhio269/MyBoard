// src/components/LandmarkRenameInput.tsx
import type { Landmark } from '../services/api/landmarkService'
import { worldToScreen } from '../services/coordinates'
import { LANDMARK_FILL, LANDMARK_LABEL_TEXT, FOCUS_COLOR } from '../services/canvasTheme'
import { Z_RENAME_INPUT } from '../services/canvasConstants'

interface LandmarkRenameInputProps {
  landmarks: Landmark[]
  renamingLandmarkId: string
  renameValue: string
  setRenameValue: (value: string) => void
  stagePos: { x: number; y: number }
  scale: number
  onCommit: () => void
  onCancel: () => void
}

/**
 * Inline text input overlaid below a Landmark marker while it's being named.
 * Positioned via the generic world<->screen conversion (services/coordinates)
 * rather than textScaling's parent-design-width math - a Landmark's position
 * is a plain world coordinate with no owning Card/Frame to scale against.
 * Font size is intentionally fixed (not multiplied by scale, unlike
 * FrameRenameInput) to match the marker's own constant on-screen size.
 */
export function LandmarkRenameInput({
  landmarks, renamingLandmarkId, renameValue, setRenameValue, stagePos, scale, onCommit, onCancel,
}: LandmarkRenameInputProps) {
  const landmark = landmarks.find(l => l.id === renamingLandmarkId)
  if (!landmark) return null

  const inputX = worldToScreen(landmark.positionX, stagePos.x, scale) - 40
  const inputY = worldToScreen(landmark.positionY, stagePos.y, scale) + 12

  return (
    <input
      autoFocus
      value={renameValue}
      onChange={(e) => setRenameValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onCommit()
        if (e.key === 'Escape') onCancel()
        e.stopPropagation()
      }}
      onBlur={onCommit}
      style={{
        position: 'absolute',
        left: inputX,
        top: inputY,
        width: 80,
        fontSize: 11,
        fontFamily: 'Segoe UI, system-ui, sans-serif',
        backgroundColor: LANDMARK_FILL,
        color: LANDMARK_LABEL_TEXT,
        border: `1px solid ${FOCUS_COLOR}`,
        borderRadius: 3,
        padding: '1px 4px',
        outline: 'none',
        zIndex: Z_RENAME_INPUT,
        textAlign: 'center',
      }}
    />
  )
}
