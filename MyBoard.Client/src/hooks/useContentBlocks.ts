// src/hooks/useContentBlocks.ts
import { useEffect, useRef, useState } from 'react'
import { getBlocksByCard, getBlocksByFrame, parseTextContent } from '../services/api/contentBlockService'
import type { ContentBlock, TextContent } from '../services/api/contentBlockService'
import type { Card } from '../services/api/cardService'
import type { Frame } from '../services/api/frameService'
import { discardSave } from '../services/textSaveQueue'

const TEXT_TYPE = 'text'

type Blocks = Map<string, { block: ContentBlock; content: TextContent }>

/**
 * Loads the `text` ContentBlock for every Card and Frame on the board, keyed
 * by parent id (Card or Frame guid - they don't collide). Lifted out of
 * TextBoxOverlay so the canvas overlay and pinned windows share one copy.
 *
 * Each parent is loaded once, when it first appears. After that the copy held
 * here is the newest one (it includes edits still waiting to be saved), so it
 * is never overwritten by a later fetch.
 */
export function useContentBlocks(cards: Card[], frames: Record<string, Frame[]>) {
  const [blocks, setBlocks] = useState<Blocks>(new Map())
  const requestedRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const cardIds = new Set(cards.map(c => c.id))
    const frameIds = new Set(cards.flatMap(c => (frames[c.id] || []).map(f => f.id)))
    const present = (id: string) => cardIds.has(id) || frameIds.has(id)

    // Forget parents that have been deleted, including any unsaved edits to them.
    for (const id of requestedRef.current) {
      if (!present(id)) requestedRef.current.delete(id)
    }
    setBlocks(prev => {
      const gone = [...prev].filter(([id]) => !present(id))
      if (gone.length === 0) return prev
      const next = new Map(prev)
      for (const [id, entry] of gone) {
        discardSave(entry.block.id)
        next.delete(id)
      }
      return next
    })

    const load = async (parentId: string, fetchBlocks: (id: string) => Promise<ContentBlock[]>) => {
      if (requestedRef.current.has(parentId)) return
      requestedRef.current.add(parentId)
      try {
        const textBlock = (await fetchBlocks(parentId)).find(b => b.contentTypeKey === TEXT_TYPE)
        if (!textBlock) return
        setBlocks(prev => prev.has(parentId)
          ? prev
          : new Map(prev).set(parentId, { block: textBlock, content: parseTextContent(textBlock) }))
      } catch (err) {
        // Only this parent is affected; it is retried on the next board change.
        requestedRef.current.delete(parentId)
        console.error('Failed to load content blocks:', err)
      }
    }

    for (const id of cardIds) void load(id, getBlocksByCard)
    for (const id of frameIds) void load(id, getBlocksByFrame)
  }, [cards, frames])

  return { blocks, setBlocks }
}
