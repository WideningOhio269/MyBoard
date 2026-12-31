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

// Shared across mounts: StrictMode runs effects twice in dev, and two
// simultaneous "none exist, create one" passes would use up both Whiteboards.
let activeBoardRequest: Promise<Whiteboard> | null = null

function loadActiveBoard(): Promise<Whiteboard> {
  activeBoardRequest ??= getWhiteboards()
    .then(boards => boards.length > 0
      ? boards.find(b => b.name.trim() !== '') ?? boards[0]
      : createWhiteboard(DEFAULT_WHITEBOARD_NAME))
    .catch(err => {
      activeBoardRequest = null
      throw err
    })
  return activeBoardRequest
}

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
        const activeBoard = await loadActiveBoard()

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
      } catch {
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
