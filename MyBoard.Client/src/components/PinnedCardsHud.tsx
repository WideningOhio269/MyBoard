// src/components/PinnedCardsHud.tsx
import { useEffect, useState } from 'react'
import type { Card } from '../services/api/cardService'
import type { Frame } from '../services/api/frameService'
import type { ContentBlock, TextContent } from '../services/api/contentBlockService'
import {
  loadPinnedWindowLayouts, savePinnedWindowLayouts, defaultLayout,
  type PinnedWindowLayout,
} from '../services/pinnedWindowLayout'
import { PinnedCardWindow } from './PinnedCardWindow'
import type { TextBoxOverlayHandle } from './TextBoxOverlay'

interface PinnedCardsHudProps {
  cards: Card[]
  frames: Record<string, Frame[]>
  blocks: Map<string, { block: ContentBlock; content: TextContent }>
  container: { width: number; height: number }
  textBoxOverlayRef: React.RefObject<TextBoxOverlayHandle | null>
  onJumpToCard: (card: Card) => void
  onUnpin: (cardId: string) => void
}

/**
 * Hosts one floating PinnedCardWindow per pinned Card - the "always on top"
 * analogue, kept in screen space so windows stay put while the camera moves.
 * Window positions/widths are remembered per browser in localStorage.
 */
export function PinnedCardsHud({
  cards, frames, blocks, container, textBoxOverlayRef, onJumpToCard, onUnpin,
}: PinnedCardsHudProps) {
  const [layouts, setLayouts] = useState<Record<string, PinnedWindowLayout>>(loadPinnedWindowLayouts)
  const [frontId, setFrontId] = useState<string | null>(null)

  useEffect(() => { savePinnedWindowLayouts(layouts) }, [layouts])

  const pinned = cards.filter(c => c.isGlobalPin)
  if (pinned.length === 0 || container.width === 0) return null

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
      {pinned.map((card, index) => (
        <PinnedCardWindow
          key={card.id}
          card={card}
          frames={frames[card.id] || []}
          blocks={blocks}
          layout={layouts[card.id] ?? defaultLayout(index, card, container)}
          container={container}
          isFront={frontId === card.id}
          textBoxOverlayRef={textBoxOverlayRef}
          onLayoutChange={(layout) => setLayouts(prev => ({ ...prev, [card.id]: layout }))}
          onFocus={() => setFrontId(card.id)}
          onJumpToCard={() => onJumpToCard(card)}
          onUnpin={() => onUnpin(card.id)}
        />
      ))}
    </div>
  )
}
