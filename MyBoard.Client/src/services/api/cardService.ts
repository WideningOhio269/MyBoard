// src/services/api/cardService.ts

/**
 * All API calls related to Cards.
 * Components never call fetch directly - they go through this service.
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL

export interface Card {
  id: string
  whiteboardId: string
  positionX: number
  positionY: number
  width: number
  height: number
  isGlobalPin: boolean
  isLocalPin: boolean
  createdAt: string
  updatedAt: string
}

// #region getCards
export async function getCards(whiteboardId: string): Promise<Card[]> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/cards`)
  if (!response.ok) throw new Error('Failed to fetch cards')
  return response.json()
}
// #endregion getCards

// #region createCard
/**
 * Creates a new Card at the given canvas position.
 * Width and height are optional - the backend defaults to 200x150 if
 * omitted. Duplicate passes the source Card's size explicitly.
 */
export async function createCard(
  whiteboardId: string,
  positionX: number,
  positionY: number,
  width?: number,
  height?: number
): Promise<Card> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/cards`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ positionX, positionY, width, height }),
  })
  if (!response.ok) throw new Error('Failed to create card')
  return response.json()
}
// #endregion createCard

// #region duplicateCard
// Copies a Card with its Frames and content to the given position.
export async function duplicateCard(whiteboardId: string, cardId: string, positionX: number, positionY: number): Promise<Card> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/cards/${cardId}/duplicate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ positionX, positionY }),
  })
  if (!response.ok) throw new Error('Failed to duplicate card')
  return response.json()
}
// #endregion duplicateCard

// #region updateCardPosition
export async function updateCardPosition(whiteboardId: string, cardId: string, positionX: number, positionY: number): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/cards/${cardId}/position`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ positionX, positionY }),
  })
  if (!response.ok) throw new Error('Failed to update card position')
}
// #endregion updateCardPosition

// #region updateCardSize
export async function updateCardSize(whiteboardId: string, cardId: string, width: number, height: number): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/cards/${cardId}/size`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ width, height }),
  })
  if (!response.ok) throw new Error('Failed to update card size')
}
// #endregion updateCardSize

// #region updateCardPin
export async function updateCardPin(whiteboardId: string, cardId: string, isGlobalPin: boolean): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/cards/${cardId}/pin`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isGlobalPin }),
  })
  if (!response.ok) throw new Error('Failed to update card pin state')
}
// #endregion updateCardPin

// #region deleteCard
export async function deleteCard(whiteboardId: string, cardId: string): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/cards/${cardId}`, {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error('Failed to delete card')
}
// #endregion deleteCard