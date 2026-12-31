// src/components/TextBoxView.tsx
import { useEffect, useMemo, useRef } from 'react'
import type { CSSProperties } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import Placeholder from '@tiptap/extension-placeholder'
// Note: Underline is already included in StarterKit v3 - do not re-import it.
import type { TextBox } from '../services/api/contentBlockService'
import {
  BASE_FONT_SIZE, parentScale, worldToScreen,
} from '../services/textScaling'
import { TEXT_CONTENT_COLOR, FOCUS_COLOR, FOCUS_COLOR_RGB } from '../services/canvasTheme'
import { Z_TEXT_BOX_IDLE, Z_TEXT_BOX_EDITING } from '../services/canvasConstants'
import { TextFormattingBubble } from './TextFormattingBubble'

// #region props
interface Props {
  blockId: string
  box: TextBox
  // Optional ids stamped on the DOM node so the overlay can find a drag
  // group's boxes and move them imperatively (see TextBoxOverlay drag trail).
  parentId?: string
  cardId?: string
  parentWorldX: number
  parentWorldY: number
  parentWidth: number
  stagePos: { x: number; y: number }
  stageScale: number
  isEditing: boolean
  // Canvas boxes let the pointer through while idle, so zooming, dragging and
  // right-clicking reach the Card underneath; double-click is hit-tested by
  // TextBoxOverlay.editBoxAt instead.
  passThrough?: boolean
  onStartEdit: (blockId: string, boxId: string) => void
  onEndEdit: (blockId: string, boxId: string, isEmpty: boolean) => void
  onDocChange: (blockId: string, boxId: string, doc: unknown) => void
}
// #endregion props

// #region TextBoxView
export function TextBoxView({
  blockId, box, parentId, cardId,
  parentWorldX, parentWorldY, parentWidth,
  stagePos, stageScale,
  isEditing, passThrough,
  onStartEdit, onEndEdit, onDocChange,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)

  const editor = useEditor({
    extensions: [
      StarterKit,
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({
        placeholder: 'Type here…',
        showOnlyWhenEditable: true,
        showOnlyCurrent: true,
      }),
    ],
    content: (box.doc as any) ?? { type: 'doc', content: [{ type: 'paragraph' }] },
    editable: false,
    // Emit doc changes upward - the overlay debounces and PUTs.
    onUpdate: ({ editor }) => {
      onDocChange(blockId, box.id, editor.getJSON())
    },
  }, [])

  // The same box can be rendered twice (canvas overlay + a pinned window), each
  // with its own editor. Edits in one flow back through blocks state as a new
  // box.doc, so the other, idle editor must adopt it. The live editor is
  // skipped - it already holds the newest text and resetting it would move the caret.
  useEffect(() => {
    if (!editor || isEditing) return
    const next = (box.doc as any) ?? { type: 'doc', content: [{ type: 'paragraph' }] }
    if (JSON.stringify(editor.getJSON()) !== JSON.stringify(next)) {
      editor.commands.setContent(next, { emitUpdate: false })
    }
  }, [editor, isEditing, box.doc])

  // Toggle editability when isEditing flips. Autofocus at doc end on entry.
  useEffect(() => {
    if (!editor) return
    editor.setEditable(isEditing)
    if (isEditing) {
      // Focus at end so the user can start typing immediately. If they want to
      // move the cursor they can click - editable=true now lets that work.
      editor.commands.focus('end')
    }
  }, [editor, isEditing])

  // Click outside while editing exits edit mode.
  useEffect(() => {
    if (!isEditing) return
    const onDocMouseDown = (e: MouseEvent) => {
      if (!containerRef.current) return
      // A click INSIDE the editor's DOM should not exit.
      if (containerRef.current.contains(e.target as Node)) return
      // A click on the BubbleMenu popup (rendered in a portal outside our div)
      // should also not exit - check for its data-tippy-root ancestor.
      let node: HTMLElement | null = e.target as HTMLElement | null
      while (node) {
        if (node.getAttribute && node.getAttribute('data-tippy-root') !== null) return
        // TipTap v3 BubbleMenu appends a floating element; look for role button
        // inside a fixed-position container instead. Simple heuristic: if the
        // clicked element is a <button> sitting outside our container, treat as
        // menu interaction and don't exit.
        if (node.tagName === 'BUTTON') return
        node = node.parentElement
      }
      onEndEdit(blockId, box.id, editor?.isEmpty ?? true)
    }
    // mousedown fires before blur; capture-phase to run before Konva stops it.
    document.addEventListener('mousedown', onDocMouseDown, true)
    return () => document.removeEventListener('mousedown', onDocMouseDown, true)
  }, [isEditing, blockId, box.id, editor, onEndEdit])

  // Escape while editing exits.
  useEffect(() => {
    if (!isEditing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onEndEdit(blockId, box.id, editor?.isEmpty ?? true)
      }
    }
    // Capture phase so we run before the WhiteboardCanvas window listener.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [isEditing, blockId, box.id, editor, onEndEdit])

  const style: CSSProperties = useMemo(() => {
    // Round every geometric value to an integer pixel. Subpixel left/top/width
    // and fractional font-size make the browser rasterize the editor's text at
    // odd offsets and re-sample it during zoom/pan, which reads as blur. A one-
    // pixel snap costs nothing visually and keeps glyphs crisp during motion.
    const left = Math.round(worldToScreen(box.x, parentWorldX, parentWidth, stagePos.x, stageScale))
    const top = Math.round(worldToScreen(box.y, parentWorldY, parentWidth, stagePos.y, stageScale))
    // Cap width so the box never extends past the parent's right edge.
    // box.w is stored at DESIGN_WIDTH; convert to card-local pixels first,
    // then clamp to the available width from box.x, then scale to screen.
    const cardLocalMaxWidth = Math.max(20, parentWidth - box.x * parentScale(parentWidth))
    const cardLocalWidth = Math.min(box.w * parentScale(parentWidth), cardLocalMaxWidth)
    const width = Math.round(cardLocalWidth * stageScale)
    // height auto (grows with content); box.h is a hint but we don't clamp
    const fontSize = Math.round(BASE_FONT_SIZE * parentScale(parentWidth) * stageScale)
    return {
      position: 'absolute',
      left,
      top,
      width,
      fontSize,
      lineHeight: 1.3,
      fontFamily: 'Segoe UI, system-ui, sans-serif',
      color: TEXT_CONTENT_COLOR,
      padding: 4,
      boxSizing: 'border-box',
      borderRadius: 3,
      border: isEditing ? `2px solid ${FOCUS_COLOR}` : '2px solid transparent',
      backgroundColor: isEditing ? `rgba(${FOCUS_COLOR_RGB}, 0.06)` : 'transparent',
      pointerEvents: passThrough && !isEditing ? 'none' : 'auto',
      cursor: isEditing ? 'text' : 'default',
      zIndex: isEditing ? Z_TEXT_BOX_EDITING : Z_TEXT_BOX_IDLE,
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
      // Hint the compositor to keep text rasterized at native resolution rather
      // than sampling from a cached bitmap during rapid transform changes.
      textRendering: 'geometricPrecision',
      WebkitFontSmoothing: 'antialiased',
    }
  }, [box.x, box.y, box.w, parentWorldX, parentWorldY, parentWidth, stagePos.x, stagePos.y, stageScale, isEditing, passThrough])

  return (
    <div
      ref={containerRef}
      data-box-id={`${blockId}:${box.id}`}
      data-parent-id={parentId}
      data-card-id={cardId}
      style={style}
      onDoubleClick={(e) => {
        e.stopPropagation()
        if (!isEditing) onStartEdit(blockId, box.id)
      }}
      onMouseDown={(e) => {
        // Prevent Konva stage from starting a drag when we mousedown on a box
        e.stopPropagation()
      }}
    >
      <EditorContent editor={editor} />
      {isEditing && <TextFormattingBubble editor={editor} />}
    </div>
  )
}
// #endregion TextBoxView
