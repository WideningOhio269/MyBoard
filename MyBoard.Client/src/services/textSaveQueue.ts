// src/services/textSaveQueue.ts

/**
 * Every text edit is saved through this queue, so an edit is only forgotten
 * once the backend has confirmed it. Saves are debounced, never overlap for
 * the same block (an older request can't land after a newer one), retry after
 * a failure, and are pushed out immediately when the page is closing.
 */

import { updateBlock } from './api/contentBlockService'
import type { TextContent } from './api/contentBlockService'

// #region constants
const SAVE_DEBOUNCE_MS = 500
const RETRY_DELAY_MS = 3000
// Browsers refuse "keepalive" requests (the kind that survive a page close) above this size.
const KEEPALIVE_MAX_BYTES = 60_000
// #endregion constants

// #region state
const pending = new Map<string, TextContent>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const inFlight = new Map<string, Promise<void>>()
const failed = new Set<string>()
const listeners = new Set<() => void>()

const notify = () => listeners.forEach(listener => listener())

function schedule(blockId: string, delayMs: number) {
  clearTimeout(timers.get(blockId))
  timers.set(blockId, setTimeout(() => { void flushSave(blockId) }, delayMs))
}
// #endregion state

// #region api
export function queueSave(blockId: string, content: TextContent) {
  pending.set(blockId, content)
  schedule(blockId, SAVE_DEBOUNCE_MS)
}

// Saves a block's latest content now instead of waiting for the debounce.
export function flushSave(blockId: string): Promise<void> {
  clearTimeout(timers.get(blockId))
  timers.delete(blockId)

  const running = inFlight.get(blockId)
  if (running) return running.then(() => (failed.has(blockId) ? undefined : flushSave(blockId)))

  const content = pending.get(blockId)
  if (!content) return Promise.resolve()

  const request = updateBlock(blockId, JSON.stringify(content))
    .then(() => {
      // A newer edit may have arrived while this one was on the wire.
      if (pending.get(blockId) === content) pending.delete(blockId)
      failed.delete(blockId)
    })
    .catch(err => {
      console.error('Failed to save text content:', err)
      // Discarded blocks (their Card was deleted) are no longer pending.
      if (!pending.has(blockId)) return
      failed.add(blockId)
      schedule(blockId, RETRY_DELAY_MS)
    })
    .finally(() => {
      inFlight.delete(blockId)
      notify()
    })

  inFlight.set(blockId, request)
  return request
}

// For blocks whose Card or Frame has been deleted: there is nothing left to save to.
export function discardSave(blockId: string) {
  clearTimeout(timers.get(blockId))
  timers.delete(blockId)
  pending.delete(blockId)
  if (failed.delete(blockId)) notify()
}

// Pushes every waiting edit to the backend, e.g. before the server copies a Card.
export const flushAllSaves = () => Promise.all([...pending.keys()].map(flushSave))

export const hasFailedSaves = () => failed.size > 0

export function subscribeToSaves(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
// #endregion api

// #region page-close
window.addEventListener('beforeunload', (event) => {
  let atRisk = failed.size > 0
  for (const [blockId, content] of pending) {
    const json = JSON.stringify(content)
    if (new Blob([json]).size > KEEPALIVE_MAX_BYTES) atRisk = true
    else updateBlock(blockId, json, { keepalive: true }).catch(() => {})
  }
  // Only interrupt the close when an edit might really be lost.
  if (atRisk) event.preventDefault()
})
// #endregion page-close
