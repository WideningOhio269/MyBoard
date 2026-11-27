// src/services/pinnedWindowLayout.ts

/**
 * Where each pinned Card's floating window sits and how wide it is. This is
 * per-browser UI state, so it lives in localStorage rather than the database.
 * Window height is never stored: it is derived from the Card's aspect ratio so
 * the content always scales like the real Card does.
 */

export interface PinnedWindowLayout {
  x: number
  y: number
  width: number
}

export const PINNED_WINDOW_TITLE_HEIGHT = 22
export const PINNED_WINDOW_MIN_WIDTH = 140
export const PINNED_WINDOW_MAX_WIDTH = 800
export const PINNED_WINDOW_DEFAULT_WIDTH = 220
const PINNED_WINDOW_MARGIN = 12
// How much of a window must stay inside the canvas so it can always be grabbed.
const PINNED_WINDOW_MIN_VISIBLE = 60

const STORAGE_KEY = 'myboard.pinnedWindows.v1'

// #region storage
export function loadPinnedWindowLayouts(): Record<string, PinnedWindowLayout> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function savePinnedWindowLayouts(layouts: Record<string, PinnedWindowLayout>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layouts))
  } catch {
    // Storage full or blocked - the layout simply won't persist this session.
  }
}
// #endregion storage

// #region geometry
export function clampWidth(width: number): number {
  return Math.min(Math.max(width, PINNED_WINDOW_MIN_WIDTH), PINNED_WINDOW_MAX_WIDTH)
}

// Outer window height for a given width: title bar plus the Card's own aspect ratio.
export function windowHeight(width: number, card: { width: number; height: number }): number {
  return PINNED_WINDOW_TITLE_HEIGHT + (card.height * width) / card.width
}

// Keeps a window grabbable inside the canvas even after the pane shrinks.
export function clampPosition(
  x: number, y: number, width: number,
  container: { width: number; height: number }
): { x: number; y: number } {
  return {
    x: Math.min(Math.max(x, PINNED_WINDOW_MIN_VISIBLE - width), Math.max(0, container.width - PINNED_WINDOW_MIN_VISIBLE)),
    y: Math.min(Math.max(y, 0), Math.max(0, container.height - PINNED_WINDOW_TITLE_HEIGHT)),
  }
}

// First-time placement: stacked up from the bottom-right corner, in pin order.
export function defaultLayout(
  index: number,
  card: { width: number; height: number },
  container: { width: number; height: number }
): PinnedWindowLayout {
  const width = PINNED_WINDOW_DEFAULT_WIDTH
  const height = windowHeight(width, card)
  return {
    width,
    x: container.width - width - PINNED_WINDOW_MARGIN,
    y: container.height - (height + PINNED_WINDOW_MARGIN) * (index + 1),
  }
}
// #endregion geometry
