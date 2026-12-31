// src/components/CardRenameInput.tsx
import { getCardLabel, type Card } from '../services/api/cardService'
import { CARD_FILL, FRAME_NAME_FOCUSED, FOCUS_COLOR } from '../services/canvasTheme'
import { CARD_TITLE_INSET, Z_RENAME_INPUT } from '../services/canvasConstants'

// #region constants
const INPUT_WIDTH = 180
const INPUT_HEIGHT = 30
const EDGE_MARGIN = 8
const NAME_FONT_SIZE = 12
// #endregion constants

// #region types
interface CardRenameInputProps {
  cards: Card[]
  renamingCardId: string
  renameValue: string
  setRenameValue: (value: string) => void
  stagePos: { x: number; y: number }
  scale: number
  container: { width: number; height: number }
  onCommit: () => void
  onCancel: () => void
}
// #endregion types

// #region component
/**
 * Inline text input overlaid on a Card's name while it's being renamed.
 * Kept inside the canvas, because focusing an input that hangs over the edge
 * would make the browser scroll the whole canvas container.
 */
export function CardRenameInput({
  cards, renamingCardId, renameValue, setRenameValue, stagePos, scale, container, onCommit, onCancel,
}: CardRenameInputProps) {
  const card = cards.find(c => c.id === renamingCardId)
  if (!card) return null

  const keepInside = (value: number, max: number) => Math.max(EDGE_MARGIN, Math.min(value, max - EDGE_MARGIN))
  const left = keepInside((card.positionX + CARD_TITLE_INSET) * scale + stagePos.x - 5, container.width - INPUT_WIDTH)
  const top = keepInside((card.positionY + CARD_TITLE_INSET) * scale + stagePos.y - 3, container.height - INPUT_HEIGHT)

  return (
    <input
      autoFocus
      aria-label="Card name"
      placeholder={getCardLabel(card, cards)}
      value={renameValue}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setRenameValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onCommit()
        if (e.key === 'Escape') onCancel()
        e.stopPropagation()
      }}
      onBlur={onCommit}
      style={{
        position: 'absolute',
        left,
        top,
        width: INPUT_WIDTH,
        boxSizing: 'border-box',
        // Stays readable when the canvas is zoomed far out
        fontSize: Math.max(NAME_FONT_SIZE, NAME_FONT_SIZE * scale),
        fontFamily: 'Segoe UI, system-ui, sans-serif',
        backgroundColor: CARD_FILL,
        color: FRAME_NAME_FOCUSED,
        border: `1px solid ${FOCUS_COLOR}`,
        borderRadius: 3,
        padding: '1px 4px',
        outline: 'none',
        zIndex: Z_RENAME_INPUT,
      }}
    />
  )
}
// #endregion component
