// src/components/PinnedCardWindow.tsx
import { useEffect, type PointerEvent as ReactPointerEvent } from 'react'
import type { Card } from '../services/api/cardService'
import type { Frame } from '../services/api/frameService'
import type { ContentBlock, TextContent } from '../services/api/contentBlockService'
import { DESIGN_WIDTH } from '../services/textScaling'
import { Z_PINNED_HUD } from '../services/canvasConstants'
import { CARD_FILL, CARD_BORDER_IDLE, CARD_LABEL_TEXT, FOCUS_COLOR } from '../services/canvasTheme'
import {
  PINNED_WINDOW_TITLE_HEIGHT, clampWidth, clampPosition, windowHeight,
  type PinnedWindowLayout,
} from '../services/pinnedWindowLayout'
import { useSelectionStore } from '../stores/selectionStore'
import { TextBoxView } from './TextBoxView'
import type { TextBoxOverlayHandle } from './TextBoxOverlay'

type BlockEntry = { block: ContentBlock; content: TextContent }

interface PinnedCardWindowProps {
  card: Card
  frames: Frame[]
  blocks: Map<string, BlockEntry>
  layout: PinnedWindowLayout
  container: { width: number; height: number }
  isFront: boolean
  textBoxOverlayRef: React.RefObject<TextBoxOverlayHandle | null>
  onLayoutChange: (layout: PinnedWindowLayout) => void
  onFocus: () => void
  onJumpToCard: () => void
  onUnpin: () => void
}

const STAGE_ORIGIN = { x: 0, y: 0 }

const titleButtonStyle = {
  width: 18,
  height: 18,
  border: 'none',
  borderRadius: 3,
  background: 'transparent',
  color: CARD_LABEL_TEXT,
  cursor: 'pointer',
  fontSize: 12,
  lineHeight: 1,
  padding: 0,
} as const

/**
 * A floating, always-on-top window showing a live view of one pinned Card.
 * Its content is the Card's own text boxes (and its Frames') scaled to the
 * window's width, exactly the way resizing the real Card scales them - so
 * resizing the window never touches the Card's stored size. Edits go through
 * the same blocks state as the canvas, so both views stay in sync.
 */
export function PinnedCardWindow({
  card, frames, blocks, layout, container, isFront, textBoxOverlayRef,
  onLayoutChange, onFocus, onJumpToCard, onUnpin,
}: PinnedCardWindowProps) {
  const surfaceId = `pin:${card.id}`
  const editingBlockId = useSelectionStore(s => s.editingBlockId)
  const editingBoxId = useSelectionStore(s => s.editingBoxId)
  const editingSurfaceId = useSelectionStore(s => s.editingSurfaceId)
  const setEditing = useSelectionStore(s => s.setEditing)

  // Closing the window (unpin) mid-edit must not leave the app stuck in edit
  // mode, which would keep every keyboard shortcut switched off.
  useEffect(() => () => {
    const { editingSurfaceId, clearEditing } = useSelectionStore.getState()
    if (editingSurfaceId === surfaceId) clearEditing()
  }, [surfaceId])

  // Window-pixels per Card-pixel. Every Card-local measurement is multiplied by this.
  const k = layout.width / card.width
  const contentHeight = card.height * k
  const pos = clampPosition(layout.x, layout.y, layout.width, container)

  // #region drag-and-resize
  const startDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const startX = e.clientX, startY = e.clientY
    const origin = pos
    const move = (ev: PointerEvent) => {
      const next = clampPosition(origin.x + ev.clientX - startX, origin.y + ev.clientY - startY, layout.width, container)
      onLayoutChange({ ...layout, ...next })
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
  }

  const startResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const startX = e.clientX
    const startWidth = layout.width
    const move = (ev: PointerEvent) => {
      onLayoutChange({ ...layout, ...pos, width: clampWidth(startWidth + ev.clientX - startX) })
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
  }
  // #endregion drag-and-resize

  // #region create-text-box
  // Double-click on empty window space adds a text box, hit-testing Frames
  // first like the canvas does so a click inside a Frame scopes to that Frame.
  const handleContentDblClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const cardX = (e.clientX - rect.left) / k
    const cardY = (e.clientY - rect.top) / k
    const hit = frames.find(f =>
      !f.isCollapsed &&
      cardX >= f.positionX && cardX <= f.positionX + f.width &&
      cardY >= f.positionY && cardY <= f.positionY + f.height
    )
    const overlay = textBoxOverlayRef.current
    if (!overlay) return
    if (hit) {
      const frameScale = hit.width / DESIGN_WIDTH
      overlay.createTextBoxOnFrame(card, hit, (cardX - hit.positionX) / frameScale, (cardY - hit.positionY) / frameScale, surfaceId)
    } else {
      overlay.createTextBoxOnCard(card, cardX / (card.width / DESIGN_WIDTH), cardY / (card.width / DESIGN_WIDTH), surfaceId)
    }
  }
  // #endregion create-text-box

  // One TextBoxView per stored box, in window space: the Card's own boxes sit
  // at the window origin, a Frame's boxes at the Frame's offset and width, both scaled by k.
  const renderBoxes = (entry: BlockEntry | undefined, originX: number, originY: number, parentWidth: number, parentId: string) => {
    if (!entry) return null
    return entry.content.textBoxes.map(box => (
      <TextBoxView
        key={`${surfaceId}:${box.id}`}
        blockId={entry.block.id}
        box={box}
        parentWorldX={originX}
        parentWorldY={originY}
        parentWidth={parentWidth}
        stagePos={STAGE_ORIGIN}
        stageScale={1}
        isEditing={editingBlockId === entry.block.id && editingBoxId === box.id && editingSurfaceId === surfaceId}
        onStartEdit={(bid, boxId) => setEditing(parentId, bid, boxId, surfaceId)}
        onEndEdit={(bid, boxId, isEmpty) => textBoxOverlayRef.current?.endEdit(bid, boxId, isEmpty)}
        onDocChange={(bid, boxId, doc) => textBoxOverlayRef.current?.changeDoc(bid, boxId, doc)}
      />
    ))
  }

  return (
    <div
      onPointerDown={onFocus}
      style={{
        position: 'absolute',
        left: pos.x,
        top: pos.y,
        width: layout.width,
        height: windowHeight(layout.width, card),
        zIndex: Z_PINNED_HUD + (isFront ? 1 : 0),
        pointerEvents: 'auto',
        backgroundColor: CARD_FILL,
        border: `1px solid ${isFront ? FOCUS_COLOR : CARD_BORDER_IDLE}`,
        borderRadius: 6,
        boxShadow: '0 6px 24px rgba(0,0,0,0.55)',
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      <div
        onPointerDown={startDrag}
        style={{
          height: PINNED_WINDOW_TITLE_HEIGHT,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 4px 0 8px',
          cursor: 'move',
          fontSize: 11,
          color: CARD_LABEL_TEXT,
          fontFamily: 'Segoe UI, system-ui, sans-serif',
          borderBottom: `1px solid ${CARD_BORDER_IDLE}`,
          touchAction: 'none',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{card.name || 'Pinned Card'}</span>
        <span style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
          <button style={titleButtonStyle} title="Jump to this Card" onClick={onJumpToCard}>⌖</button>
          <button style={titleButtonStyle} title="Unpin" onClick={onUnpin}>✕</button>
        </span>
      </div>

      <div
        onDoubleClick={handleContentDblClick}
        style={{ position: 'relative', width: layout.width, height: contentHeight, overflow: 'hidden' }}
      >
        {renderBoxes(blocks.get(card.id), 0, 0, layout.width, card.id)}
        {frames.filter(frame => !frame.isCollapsed).map(frame =>
          renderBoxes(blocks.get(frame.id), frame.positionX * k, frame.positionY * k, frame.width * k, frame.id)
        )}
      </div>

      <div
        onPointerDown={startResize}
        title="Resize"
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          width: 14,
          height: 14,
          cursor: 'nwse-resize',
          touchAction: 'none',
          background: `linear-gradient(135deg, transparent 50%, ${CARD_LABEL_TEXT} 50%)`,
          borderBottomRightRadius: 6,
          zIndex: 1000,
        }}
      />
    </div>
  )
}
