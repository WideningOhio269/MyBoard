// src/services/preview/types.ts
import type { ReactNode } from 'react'
import type { ContentBlock } from '../api/contentBlockService'

export interface PreviewCtx {
  // The width (px) the preview is being rendered at - substituted for the
  // real Card's width so textScaling's parentScale math scales content down
  // (or up) to fit the preview instead of the real Card.
  previewWidth: number
}

export type PreviewRenderer = (block: ContentBlock, ctx: PreviewCtx) => ReactNode
