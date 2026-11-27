// src/components/TextFormattingBubble.tsx
import type { CSSProperties } from 'react'
import type { Editor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import {
  POPUP_BG, POPUP_BORDER, TEXT_CONTENT_COLOR, ACTIVE_BUTTON_BG, ACTIVE_BUTTON_TEXT, FOCUS_COLOR, DIM_TEXT,
} from '../services/canvasTheme'

// #region palette
// Muted highlight colors chosen to stay readable on the dark canvas background.
// Also usable on a light card in the future - the alpha keeps text legible.
export const HIGHLIGHT_COLORS = [
  { name: 'Yellow', value: 'rgba(251, 191, 36, 0.35)' },
  { name: 'Green', value: 'rgba(52, 211, 153, 0.35)' },
  { name: 'Blue', value: 'rgba(96, 165, 250, 0.35)' },
  { name: 'Pink', value: 'rgba(244, 114, 182, 0.35)' },
] as const
// #endregion palette

// #region styles
const barStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 4,
  padding: 4,
  backgroundColor: POPUP_BG,
  border: `1px solid ${POPUP_BORDER}`,
  borderRadius: 6,
  boxShadow: '0 6px 20px rgba(0,0,0,0.55)',
  fontFamily: 'Segoe UI, system-ui, sans-serif',
  fontSize: 12,
  color: TEXT_CONTENT_COLOR,
  userSelect: 'none',
}

const buttonStyle = (active: boolean): CSSProperties => ({
  width: 28,
  height: 26,
  border: 'none',
  borderRadius: 4,
  backgroundColor: active ? ACTIVE_BUTTON_BG : 'transparent',
  color: active ? ACTIVE_BUTTON_TEXT : TEXT_CONTENT_COLOR,
  fontWeight: 700,
  fontSize: 13,
  fontFamily: 'inherit',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
})

const dividerStyle: CSSProperties = {
  width: 1,
  height: 18,
  backgroundColor: POPUP_BORDER,
  margin: '0 4px',
}

const swatchStyle = (color: string, active: boolean): CSSProperties => ({
  width: 20,
  height: 20,
  borderRadius: 4,
  backgroundColor: color,
  border: active ? `2px solid ${FOCUS_COLOR}` : `1px solid ${POPUP_BORDER}`,
  cursor: 'pointer',
})

const clearPillStyle: CSSProperties = {
  height: 20,
  padding: '0 8px',
  borderRadius: 4,
  border: `1px solid ${POPUP_BORDER}`,
  backgroundColor: 'transparent',
  color: DIM_TEXT,
  fontSize: 11,
  fontFamily: 'inherit',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
}
// #endregion styles

// #region TextFormattingBubble
interface Props {
  editor: Editor | null
}

export function TextFormattingBubble({ editor }: Props) {
  if (!editor) return null

  const activeHighlight = (() => {
    for (const c of HIGHLIGHT_COLORS) {
      if (editor.isActive('highlight', { color: c.value })) return c.value
    }
    return null
  })()

  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: 'top', offset: 6 }}
      shouldShow={({ editor: ed, from, to }) =>
        ed.isEditable && from !== to && !ed.state.selection.empty
      }
    >
      <div
        style={barStyle}
        // Prevent the mousedown from blurring the editor (which would collapse
        // the selection before our command runs).
        onMouseDown={(e) => e.preventDefault()}
      >
        <button
          type="button"
          style={buttonStyle(editor.isActive('bold'))}
          onClick={() => editor.chain().focus().toggleBold().run()}
          aria-label="Bold"
          title="Bold  Ctrl+B"
        >B</button>

        <button
          type="button"
          style={{ ...buttonStyle(editor.isActive('italic')), fontStyle: 'italic' }}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          aria-label="Italic"
          title="Italic  Ctrl+I"
        >I</button>

        <button
          type="button"
          style={{ ...buttonStyle(editor.isActive('underline')), textDecoration: 'underline' }}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          aria-label="Underline"
          title="Underline  Ctrl+U"
        >U</button>

        <div style={dividerStyle} />

        {HIGHLIGHT_COLORS.map(c => (
          <div
            key={c.value}
            style={swatchStyle(c.value, activeHighlight === c.value)}
            role="button"
            title={`Highlight ${c.name}`}
            onClick={() => editor.chain().focus().toggleHighlight({ color: c.value }).run()}
          />
        ))}

        <button
          type="button"
          style={clearPillStyle}
          onClick={() => editor.chain().focus().unsetHighlight().run()}
          title="Remove highlight"
        >Clear</button>
      </div>
    </BubbleMenu>
  )
}
// #endregion TextFormattingBubble
