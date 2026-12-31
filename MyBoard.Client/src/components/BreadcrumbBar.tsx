// src/components/BreadcrumbBar.tsx
import type { CSSProperties } from 'react'
import { useState } from 'react'
import { useSelectionStore } from '../stores/selectionStore'
import type { Card } from '../services/api/cardService'
import type { Frame } from '../services/api/frameService'

// #region types
interface BreadcrumbBarProps {
  whiteboardName: string
  cards: Card[]
  frames: Record<string, Frame[]>
  debugMode: boolean
}

interface BreadcrumbSegment {
  label: string
  onClick: (() => void) | null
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
export function BreadcrumbBar({ whiteboardName, cards, frames, debugMode }: BreadcrumbBarProps) {
  const focusedCardId = useSelectionStore(s => s.focusedCardId)
  const selectedCardId = useSelectionStore(s => s.selectedCardId)
  const focusedFrameId = useSelectionStore(s => s.focusedFrameId)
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
    const cardIndex = cards.findIndex(c => c.id === activeCardId)
    const cardLabel = cardIndex >= 0 ? `Card ${cardIndex + 1}` : 'Card'

    const hasFrameFocused = focusedFrameId && frames[activeCardId]?.some(f => f.id === focusedFrameId)

    segments.push({
      label: cardLabel,
      onClick: hasFrameFocused ? () => focusCard(activeCardId) : null,
    })

    // Segment 3: Frame — present when a frame is focused within the active card
    if (hasFrameFocused) {
      const frameName = frames[activeCardId]?.find(f => f.id === focusedFrameId)?.name ?? 'Frame'
      segments.push({
        label: frameName,
        onClick: null,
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
