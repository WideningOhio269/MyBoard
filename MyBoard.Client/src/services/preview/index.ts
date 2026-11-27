// src/services/preview/index.ts
import type { PreviewRenderer } from './types'
import { textPreviewRenderer } from './textPreviewRenderer'

export type { PreviewCtx, PreviewRenderer } from './types'

// #region previewRenderers
// Renderer seam keyed by ContentBlock.contentTypeKey. Registering a new key
// here - a richer text renderer, a drawing preview, a community plugin type -
// costs a lookup entry, not a rewrite of PinnedCardsHud. A key with no
// registered renderer is silently skipped, so an unsupported block just
// doesn't show up in the preview rather than breaking it.
export const previewRenderers: Record<string, PreviewRenderer> = {
  text: textPreviewRenderer,
}
// #endregion previewRenderers
