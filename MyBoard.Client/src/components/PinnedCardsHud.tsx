// src/components/PinnedCardsHud.tsx
import type { CSSProperties } from 'react'
import type { Card } from '../services/api/cardService'
import type { ContentBlock, TextContent } from '../services/api/contentBlockService'
import { previewRenderers } from '../services/preview'
import { Z_PINNED_HUD } from '../services/canvasConstants'
import { CARD_FILL, CARD_BORDER_IDLE } from '../services/canvasTheme'

const PREVIEW_WIDTH = 160
const PREVIEW_GAP = 10
const PREVIEW_MARGIN = 12

const containerStyle: CSSProperties = {
  position: 'absolute',
  right: PREVIEW_MARGIN,
  bottom: PREVIEW_MARGIN,
  display: 'flex',
  flexDirection: 'column-reverse',
  gap: PREVIEW_GAP,
  zIndex: Z_PINNED_HUD,
}

interface PinnedCardsHudProps {
  cards: Card[]
  blocks: Map<string, { block: ContentBlock; content: TextContent }>
  onFlyTo: (worldX: number, worldY: number) => void
}

/**
 * Screen-space HUD of "always on top" pinned Cards - the PowerToys-style
 * Always-On-Top analogue, not a map marker (that's the Landmark's job).
 * Each preview is a read-only, low-fidelity render of the Card's content via
 * the renderer seam in services/preview, not a second live editor. Clicking
 * one flies the camera to the real Card at its current world position.
 */
export function PinnedCardsHud({ cards, blocks, onFlyTo }: PinnedCardsHudProps) {
  const pinned = cards.filter(c => c.isGlobalPin)
  if (pinned.length === 0) return null

  return (
    <div style={containerStyle}>
      {pinned.map(card => {
        // Preserves the real Card's aspect ratio - this is a scaled-down
        // Card, not a fixed-shape thumbnail.
        const previewHeight = card.height * PREVIEW_WIDTH / card.width
        const entry = blocks.get(card.id)

        return (
          <div
            key={card.id}
            onClick={() => onFlyTo(card.positionX + card.width / 2, card.positionY + card.height / 2)}
            style={{
              position: 'relative',
              width: PREVIEW_WIDTH,
              height: previewHeight,
              backgroundColor: CARD_FILL,
              border: `1px solid ${CARD_BORDER_IDLE}`,
              borderRadius: 6,
              overflow: 'hidden',
              cursor: 'pointer',
              boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
            }}
          >
            {entry && previewRenderers[entry.block.contentTypeKey]?.(entry.block, { previewWidth: PREVIEW_WIDTH })}
          </div>
        )
      })}
    </div>
  )
}
