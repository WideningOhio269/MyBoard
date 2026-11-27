// src/services/api/frameService.ts

const BASE_URL = import.meta.env.VITE_API_BASE_URL

export interface Frame {
  id: string
  cardId: string
  name: string
  positionX: number
  positionY: number
  width: number
  height: number
  isCollapsed: boolean
  createdAt: string
  updatedAt: string
}

// #region getFrames
export async function getFrames(cardId: string): Promise<Frame[]> {
  const response = await fetch(`${BASE_URL}/api/cards/${cardId}/frames`)
  if (!response.ok) throw new Error('Failed to fetch frames')
  return response.json()
}
// #endregion getFrames

// #region createFrame
export async function createFrame(
  cardId: string,
  name: string,
  width: number,
  height: number,
  positionX: number = 0,
  positionY: number = 0
): Promise<Frame> {
  const response = await fetch(`${BASE_URL}/api/cards/${cardId}/frames`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, positionX, positionY, width, height }),
  })
  if (!response.ok) throw new Error('Failed to create frame')
  return response.json()
}
// #endregion createFrame

// #region updateFramePosition
export async function updateFramePosition(cardId: string, frameId: string, positionX: number, positionY: number): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/cards/${cardId}/frames/${frameId}/position`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ positionX, positionY }),
  })
  if (!response.ok) throw new Error('Failed to update frame position')
}
// #endregion updateFramePosition

// #region updateFrameSize
export async function updateFrameSize(cardId: string, frameId: string, width: number, height: number): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/cards/${cardId}/frames/${frameId}/size`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ width, height }),
  })
  if (!response.ok) throw new Error('Failed to update frame size')
}
// #endregion updateFrameSize

// #region updateFrameName
export async function updateFrameName(cardId: string, frameId: string, name: string): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/cards/${cardId}/frames/${frameId}/name`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!response.ok) throw new Error('Failed to update frame name')
}
// #endregion updateFrameName

// #region updateFrameCollapsed
export async function updateFrameCollapsed(cardId: string, frameId: string, isCollapsed: boolean): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/cards/${cardId}/frames/${frameId}/collapsed`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isCollapsed }),
  })
  if (!response.ok) throw new Error('Failed to update frame collapsed state')
}
// #endregion updateFrameCollapsed

// #region deleteFrame
export async function deleteFrame(cardId: string, frameId: string): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/cards/${cardId}/frames/${frameId}`, {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error('Failed to delete frame')
}
// #endregion deleteFrame
