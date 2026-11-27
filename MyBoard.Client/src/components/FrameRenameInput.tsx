// src/components/FrameRenameInput.tsx
import type { Card } from '../services/api/cardService'
import type { Frame } from '../services/api/frameService'
import { FRAME_FILL, FRAME_NAME_FOCUSED, FOCUS_COLOR } from '../services/canvasTheme'
import { Z_RENAME_INPUT } from '../services/canvasConstants'

interface FrameRenameInputProps {
  cards: Card[]
  frames: Record<string, Frame[]>
  renamingFrameId: string
  renameValue: string
  setRenameValue: (value: string) => void
  stagePos: { x: number; y: number }
  scale: number
  onCommit: () => void
  onCancel: () => void
}

/**
 * Inline text input overlaid on a Frame's title bar while it's being
 * renamed. Positioned in screen space by converting the frame's canvas
 * coordinates through the current pan/zoom.
 */
export function FrameRenameInput({
  cards, frames, renamingFrameId, renameValue, setRenameValue, stagePos, scale, onCommit, onCancel,
}: FrameRenameInputProps) {
  let renameCard: Card | undefined
  let renameFrame: Frame | undefined
  for (const c of cards) {
    const f = (frames[c.id] || []).find(fr => fr.id === renamingFrameId)
    if (f) { renameCard = c; renameFrame = f; break }
  }
  if (!renameCard || !renameFrame) return null

  const inputX = (renameCard.positionX + renameFrame.positionX + 8) * scale + stagePos.x
  const inputY = (renameCard.positionY + renameFrame.positionY + 6) * scale + stagePos.y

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
        fontSize: 11 * scale,
        fontFamily: 'Segoe UI, system-ui, sans-serif',
        backgroundColor: FRAME_FILL,
        color: FRAME_NAME_FOCUSED,
        border: `1px solid ${FOCUS_COLOR}`,
        borderRadius: 3,
        padding: '1px 4px',
        outline: 'none',
        zIndex: Z_RENAME_INPUT,
        minWidth: 60,
      }}
    />
  )
}
