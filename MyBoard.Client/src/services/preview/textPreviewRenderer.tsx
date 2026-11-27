// src/services/preview/textPreviewRenderer.tsx
import type { PreviewRenderer } from './types'
import { parseTextContent } from '../api/contentBlockService'
import { worldToScreen, scaledLength, computeFontSize } from '../textScaling'
import { TEXT_CONTENT_COLOR } from '../canvasTheme'

// #region prosemirror-walk

// Flattens a TipTap/ProseMirror doc into plain-text lines. Keeps list
// structure (what you actually read in a to-do list) and drops inline marks
// like bold/highlight, which are near-invisible at preview scale.
function docToLines(doc: any, depth = 0): string[] {
  if (!doc || !Array.isArray(doc.content)) return []
  const lines: string[] = []

  for (const node of doc.content) {
    switch (node.type) {
      case 'paragraph':
      case 'heading':
        lines.push(nodeText(node))
        break
      case 'bulletList':
      case 'orderedList':
        for (const item of node.content ?? []) {
          if (item.type === 'listItem') {
            const itemLines = docToLines(item, depth + 1)
            lines.push(...itemLines.map((line, i) => (i === 0 ? `${'  '.repeat(depth)}• ${line}` : line)))
          }
        }
        break
      default:
        lines.push(...docToLines(node, depth))
    }
  }
  return lines
}

function nodeText(node: any): string {
  if (!Array.isArray(node.content)) return ''
  return node.content.map((child: any) => child.text ?? '').join('')
}

// #endregion prosemirror-walk

// #region textPreviewRenderer

// The only renderer registered in this phase - text is the only content type
// that exists. Reuses textScaling's math (parentWidth = previewWidth,
// stageScale = 1) so box positions can't drift from the real Card's layout,
// but never TextBoxView/TipTap: a read-only glance has no business spinning
// up a live editor per box.
export const textPreviewRenderer: PreviewRenderer = (block, ctx) => {
  const content = parseTextContent(block)

  return (
    <>
      {content.textBoxes.map(box => {
        const left = Math.round(worldToScreen(box.x, 0, ctx.previewWidth, 0, 1))
        const top = Math.round(worldToScreen(box.y, 0, ctx.previewWidth, 0, 1))
        const width = Math.round(scaledLength(box.w, ctx.previewWidth, 1))
        const fontSize = Math.max(4, computeFontSize(ctx.previewWidth, 1))
        const lines = docToLines(box.doc)

        return (
          <div
            key={box.id}
            style={{
              position: 'absolute',
              left, top, width,
              fontSize,
              lineHeight: 1.3,
              color: TEXT_CONTENT_COLOR,
              whiteSpace: 'pre-wrap',
              overflow: 'hidden',
              fontFamily: 'Segoe UI, system-ui, sans-serif',
            }}
          >
            {lines.map((line, i) => <div key={i}>{line}</div>)}
          </div>
        )
      })}
    </>
  )
}

// #endregion textPreviewRenderer
