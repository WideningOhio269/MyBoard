// src/services/api/landmarkService.ts

const BASE_URL = import.meta.env.VITE_API_BASE_URL

export interface Landmark {
  id: string
  whiteboardId: string
  name: string
  positionX: number
  positionY: number
}

// #region getLandmarks
export async function getLandmarks(whiteboardId: string): Promise<Landmark[]> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/landmarks`)
  if (!response.ok) throw new Error('Failed to fetch landmarks')
  return response.json()
}
// #endregion getLandmarks

// #region createLandmark
export async function createLandmark(
  whiteboardId: string,
  name: string,
  positionX: number,
  positionY: number
): Promise<Landmark> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/landmarks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, positionX, positionY }),
  })
  if (!response.ok) throw new Error('Failed to create landmark')
  return response.json()
}
// #endregion createLandmark

// #region updateLandmarkName
export async function updateLandmarkName(whiteboardId: string, landmarkId: string, name: string): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/landmarks/${landmarkId}/name`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!response.ok) throw new Error('Failed to update landmark name')
}
// #endregion updateLandmarkName

// #region updateLandmarkPosition
export async function updateLandmarkPosition(whiteboardId: string, landmarkId: string, positionX: number, positionY: number): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/landmarks/${landmarkId}/position`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ positionX, positionY }),
  })
  if (!response.ok) throw new Error('Failed to update landmark position')
}
// #endregion updateLandmarkPosition

// #region deleteLandmark
export async function deleteLandmark(whiteboardId: string, landmarkId: string): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/whiteboards/${whiteboardId}/landmarks/${landmarkId}`, {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error('Failed to delete landmark')
}
// #endregion deleteLandmark
