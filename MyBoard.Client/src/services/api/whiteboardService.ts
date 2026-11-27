// src/services/api/whiteboardService.ts

/**
 * All API calls related to Whiteboards.
 * Components never call fetch directly - they go through this service.
 * The base URL is read from the Vite environment config, never hardcoded.
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL

export interface Whiteboard {
  id: string
  name: string
  createdAt: string
  updatedAt: string
}

/**
 * Fetches all Whiteboards from the database.
 * Returns an empty array if none exist yet.
 */
export async function getWhiteboards(): Promise<Whiteboard[]> {
  const response = await fetch(`${BASE_URL}/api/whiteboards`)
  if (!response.ok) throw new Error('Failed to fetch whiteboards')
  return response.json()
}

/**
 * Creates a new Whiteboard with the given name.
 * The backend enforces the two-Whiteboard maximum.
 */
export async function createWhiteboard(name: string): Promise<Whiteboard> {
  const response = await fetch(`${BASE_URL}/api/whiteboards`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!response.ok) throw new Error('Failed to create whiteboard')
  return response.json()
}