// src/components/BreadcrumbBar.tsx
import type { CSSProperties } from 'react'
import { useState } from 'react'
import { useSelectionStore } from '../stores/selectionStore'
import { getCardLabel, type Card } from '../services/api/cardService'
import type { Frame } from '../services/api/frameService'

// #region types
interface BreadcrumbBarProps {
  whiteboardName: string
  cards: Card[]
  frames: Record<string, Frame[]>
  debugMode: boolean
  cardRename: BreadcrumbRename<Card>
  frameRename: BreadcrumbRename<Frame>
}

// The Card and Frame action hooks own the rename text and saving; this bar
// only shows an input for them.
interface BreadcrumbRename<T> {
  value: string
  setValue: (value: string) => void
  onStart: (item: T) => void
  onCommit: () => void
  onCancel: () => void
}

interface BreadcrumbSegment {
  label: string
  onClick: (() => void) | null
  title?: string
  // Present while this segment is being renamed
  rename?: Pick<BreadcrumbRename<unknown>, 'value' | 'setValue' | 'onCommit' | 'onCancel'>
}
// #endregion types

// #region styles
const barStyle: CSSProperties = {
  height: 'var(--breadcrumb-height)',
  backgroundColor: 'var(--color-surface)',
  borderBottom: '1px solid var(--color-border)',
  display: 'flex',
  alignItems: 'center',
  padding: '0 16px',
  fontSize: '13px',
  color: 'var(--color-text-dim)',
  userSelect: 'none',
  flexShrink: 0,
}

// Set by the Vite mode (.env.development / .env.stable); empty on the main board.
const BOARD_LABEL = import.meta.env.VITE_BOARD_LABEL

const boardLabelStyle: CSSProperties = {
  marginRight: '12px',
  fontSize: '11px',
  fontWeight: 700,
  color: '#1a1a2e',
  backgroundColor: '#ffb703',
  borderRadius: '3px',
  padding: '2px 8px',
  letterSpacing: '1px',
}

const renameInputStyle: CSSProperties = {
  width: '180px',
  font: 'inherit',
  color: 'var(--color-text)',
  backgroundColor: 'var(--color-bg)',
  border: '1px solid var(--color-border)',
  borderRadius: '3px',
  padding: '1px 4px',
  outline: 'none',
}

const debugBadgeStyle: CSSProperties = {
  marginLeft: '12px',
  fontSize: '10px',
  color: '#e94560',
  border: '1px solid #e94560',
  borderRadius: '3px',
  padding: '1px 6px',
  letterSpacing: '1px',
}
// #endregion styles

// #region chevron
function Chevron() {
  return (
    <svg
      width="8"
      height="12"
      viewBox="0 0 8 12"
      style={{ margin: '0 8px', flexShrink: 0 }}
    >
      <path
        d="M1.5 1L6.5 6L1.5 11"
        stroke="var(--color-text-dim)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}
// #endregion chevron

// #region segment
function SegmentLabel({ segment }: { segment: BreadcrumbSegment }) {
  const [hovered, setHovered] = useState(false)
  const isClickable = segment.onClick !== null

  if (segment.rename) {
    const { value, setValue, onCommit, onCancel } = segment.rename
    return (
      <input
        autoFocus
        aria-label="Rename"
        placeholder={segment.label}
        value={value}
        style={renameInputStyle}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onCommit()
          if (e.key === 'Escape') onCancel()
          e.stopPropagation()
        }}
        onBlur={onCommit}
      />
    )
  }

  const style: CSSProperties = {
    color: isClickable
      ? (hovered ? 'var(--color-text)' : 'var(--color-text-dim)')
      : 'var(--color-text)',
    cursor: isClickable ? 'pointer' : 'default',
    transition: 'color 0.15s ease',
  }

  return (
    <span
      style={style}
      title={segment.title}
      onClick={segment.onClick ?? undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {segment.label}
    </span>
  )
}
// #endregion segment

// #region component
export function BreadcrumbBar({ whiteboardName, cards, frames, debugMode, cardRename, frameRename }: BreadcrumbBarProps) {
  const focusedCardId = useSelectionStore(s => s.focusedCardId)
  const selectedCardId = useSelectionStore(s => s.selectedCardId)
  const focusedFrameId = useSelectionStore(s => s.focusedFrameId)
  const selectedFrameId = useSelectionStore(s => s.selectedFrameId)
  const renamingCardId = useSelectionStore(s => s.renamingCardId)
  const renamingFrameId = useSelectionStore(s => s.renamingFrameId)
  const renamingHere = useSelectionStore(s => s.renamingSurface === 'breadcrumb')
  const focusCard = useSelectionStore(s => s.focusCard)
  const clearSelection = useSelectionStore(s => s.clearSelection)

  const activeCardId = focusedCardId ?? selectedCardId

  const segments: BreadcrumbSegment[] = []

  // Segment 1: Whiteboard name — always present
  segments.push({
    label: whiteboardName,
    onClick: activeCardId ? clearSelection : null,
  })

  // Segment 2: Card — present when a card is active
  if (activeCardId) {
    const card = cards.find(c => c.id === activeCardId)
    const activeFrameId = selectedFrameId ?? focusedFrameId
    const frame = frames[activeCardId]?.find(f => f.id === activeFrameId)

    segments.push({
      label: card ? getCardLabel(card, cards) : 'Card',
      title: 'Click to rename',
      // With a Frame active this also steps back out to the Card
      onClick: card ? () => {
        if (frame) focusCard(card.id)
        cardRename.onStart(card)
      } : null,
      rename: renamingHere && renamingCardId === activeCardId ? cardRename : undefined,
    })

    // Segment 3: Frame — present when a frame is active within the active card
    if (frame) {
      segments.push({
        label: frame.name,
        title: 'Click to rename',
        onClick: () => frameRename.onStart(frame),
        rename: renamingHere && renamingFrameId === frame.id ? frameRename : undefined,
      })
    }
  }

  return (
    <div style={barStyle}>
      {BOARD_LABEL && <span style={boardLabelStyle}>{BOARD_LABEL}</span>}
      {segments.map((segment, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'center' }}>
          {i > 0 && <Chevron />}
          <SegmentLabel segment={segment} />
        </span>
      ))}
      {debugMode && (
        <span style={debugBadgeStyle}>DEBUG</span>
      )}
    </div>
  )
}
// #endregion component
