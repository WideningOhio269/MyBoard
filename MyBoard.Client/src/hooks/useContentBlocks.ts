// src/hooks/useContentBlocks.ts
import { useEffect, useState } from 'react'
import { getBlocksByCard, getBlocksByFrame, parseTextContent } from '../services/api/contentBlockService'
import type { ContentBlock, TextContent } from '../services/api/contentBlockService'
import type { Card } from '../services/api/cardService'
import type { Frame } from '../services/api/frameService'

const TEXT_TYPE = 'text'

/**
 * Loads the `text` ContentBlock for every Card and Frame currently on the
 * board, keyed by parent id (Card or Frame guid - they don't collide).
 * Lifted out of TextBoxOverlay so WhiteboardCanvas can pass the same fetched
 * state down to both TextBoxOverlay and PinnedCardsHud, instead of each
 * issuing its own parallel set of requests.
 */
export function useContentBlocks(cards: Card[], frames: Record<string, Frame[]>) {
  const [blocks, setBlocks] = useState<Map<string, { block: ContentBlock; content: TextContent }>>(new Map())

  // Load all `text` ContentBlocks for currently loaded cards + frames.
  // For MVP simplicity we fetch on every cards/frames identity change; the
  // network cost is small and the state is idempotent when nothing changed.
  useEffect(() => {
    let cancelled = false
    async function load() {
      const next = new Map<string, { block: ContentBlock; content: TextContent }>()
      try {
        await Promise.all(cards.map(async (card) => {
          const list = await getBlocksByCard(card.id)
          const textBlock = list.find(b => b.contentTypeKey === TEXT_TYPE)
          if (textBlock) next.set(card.id, { block: textBlock, content: parseTextContent(textBlock) })
        }))
        const frameList: Frame[] = []
        for (const arr of Object.values(frames)) frameList.push(...arr)
        await Promise.all(frameList.map(async (frame) => {
          const list = await getBlocksByFrame(frame.id)
          const textBlock = list.find(b => b.contentTypeKey === TEXT_TYPE)
          if (textBlock) next.set(frame.id, { block: textBlock, content: parseTextContent(textBlock) })
        }))
      } catch (err) {
        console.error('Failed to load content blocks:', err)
      }
      if (!cancelled) setBlocks(next)
    }
    load()
    return () => { cancelled = true }
  }, [cards, frames])

  return { blocks, setBlocks }
}
