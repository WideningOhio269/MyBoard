// src/services/api/contentBlockService.ts

/**
 * All API calls related to ContentBlocks (currently text-only, but the endpoint
 * is generic and any future content type - drawing, images, community plugins -
 * uses the same routes with a different `contentTypeKey`).
 *
 * The backend treats `contentJson` as an opaque blob; the shape below (TextContent)
 * is defined and validated on the frontend only.
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL

// #region types

// The record as it comes back from the backend
export interface ContentBlock {
  id: string
  cardId: string | null
  frameId: string | null
  contentTypeKey: string
  contentJson: string
  sortOrder: number
  createdAt: string
  updatedAt: string
}

// The frontend-owned shape stored inside a `text` ContentBlock's contentJson.
// Card-local coordinates at DESIGN_WIDTH (see services/textScaling.ts).
export interface TextBox {
  id: string
  x: number
  y: number
  w: number
  h: number
  // Opaque ProseMirror/TipTap JSON. We don't type it - TipTap owns this.
  doc: unknown
}

export interface TextContent {
  version: 1
  textBoxes: TextBox[]
}

export function emptyTextContent(): TextContent {
  return { version: 1, textBoxes: [] }
}

// Parse a ContentBlock's contentJson into a TextContent. Tolerates missing or
// malformed data by returning an empty document rather than throwing.
export function parseTextContent(block: ContentBlock): TextContent {
  try {
    const parsed = JSON.parse(block.contentJson)
    if (parsed && Array.isArray(parsed.textBoxes)) {
      return parsed as TextContent
    }
  } catch {
    // fall through
  }
  return emptyTextContent()
}

// #endregion types

// #region getBlocksByCard
export async function getBlocksByCard(cardId: string): Promise<ContentBlock[]> {
  const response = await fetch(`${BASE_URL}/api/cards/${cardId}/content-blocks`)
  if (!response.ok) throw new Error('Failed to fetch content blocks for card')
  return response.json()
}
// #endregion getBlocksByCard

// #region getBlocksByFrame
export async function getBlocksByFrame(frameId: string): Promise<ContentBlock[]> {
  const response = await fetch(`${BASE_URL}/api/frames/${frameId}/content-blocks`)
  if (!response.ok) throw new Error('Failed to fetch content blocks for frame')
  return response.json()
}
// #endregion getBlocksByFrame

// #region createBlockOnCard
export async function createBlockOnCard(
  cardId: string,
  contentTypeKey: string,
  contentJson: string
): Promise<ContentBlock> {
  const response = await fetch(`${BASE_URL}/api/cards/${cardId}/content-blocks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contentTypeKey, contentJson }),
  })
  if (!response.ok) throw new Error('Failed to create content block on card')
  return response.json()
}
// #endregion createBlockOnCard

// #region createBlockOnFrame
export async function createBlockOnFrame(
  frameId: string,
  contentTypeKey: string,
  contentJson: string
): Promise<ContentBlock> {
  const response = await fetch(`${BASE_URL}/api/frames/${frameId}/content-blocks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contentTypeKey, contentJson }),
  })
  if (!response.ok) throw new Error('Failed to create content block on frame')
  return response.json()
}
// #endregion createBlockOnFrame

// #region updateBlock
export async function updateBlock(blockId: string, contentJson: string, options: { keepalive?: boolean } = {}): Promise<ContentBlock> {
  const response = await fetch(`${BASE_URL}/api/content-blocks/${blockId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contentJson }),
    keepalive: options.keepalive,
  })
  if (!response.ok) throw new Error('Failed to update content block')
  return response.json()
}
// #endregion updateBlock

// #region deleteBlock
export async function deleteBlock(blockId: string): Promise<void> {
  const response = await fetch(`${BASE_URL}/api/content-blocks/${blockId}`, {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error('Failed to delete content block')
}
// #endregion deleteBlock
