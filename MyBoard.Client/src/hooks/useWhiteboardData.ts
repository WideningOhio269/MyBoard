// src/hooks/useWhiteboardData.ts
import { useEffect, useState } from 'react'
import { getWhiteboards, createWhiteboard } from '../services/api/whiteboardService'
import type { Whiteboard } from '../services/api/whiteboardService'
import { getCards } from '../services/api/cardService'
import type { Card } from '../services/api/cardService'
import { getFrames } from '../services/api/frameService'
import type { Frame } from '../services/api/frameService'
import { getLandmarks } from '../services/api/landmarkService'
import type { Landmark } from '../services/api/landmarkService'

const DEFAULT_WHITEBOARD_NAME = 'My Whiteboard'

/**
 * Loads (or auto-creates) the active Whiteboard along with its Cards, their
 * Frames, and its Landmarks on mount. Exposes setCards/setFrames/setLandmarks
 * so the card/frame/landmark action hooks can apply local optimistic updates
 * after mutations.
 */
export function useWhiteboardData() {
  const [whiteboard, setWhiteboard] = useState<Whiteboard | null>(null)
  const [cards, setCards] = useState<Card[]>([])
  const [frames, setFrames] = useState<Record<string, Frame[]>>({})
  const [landmarks, setLandmarks] = useState<Landmark[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // #region load-whiteboard
  useEffect(() => {
    async function loadWhiteboard() {
      try {
        const boards = await getWhiteboards()
        let activeBoard: Whiteboard

        if (boards.length > 0) {
          activeBoard = boards.find(b => b.name.trim() !== '') ?? boards[0]
        } else {
          activeBoard = await createWhiteboard(DEFAULT_WHITEBOARD_NAME)
        }

        setWhiteboard(activeBoard)

        const existingCards = await getCards(activeBoard.id)
        setCards(existingCards)

        const allFrames: Record<string, Frame[]> = {}
        await Promise.all(existingCards.map(async (card) => {
          allFrames[card.id] = await getFrames(card.id)
        }))
        setFrames(allFrames)

        const existingLandmarks = await getLandmarks(activeBoard.id)
        setLandmarks(existingLandmarks)
      } catch (err) {
        setError('Could not connect to the MyBoard backend. Is the API running?')
      } finally {
        setLoading(false)
      }
    }

    loadWhiteboard()
  }, [])
  // #endregion load-whiteboard

  return { whiteboard, cards, setCards, frames, setFrames, landmarks, setLandmarks, loading, error }
}
