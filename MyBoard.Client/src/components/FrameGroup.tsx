// src/components/FrameGroup.tsx
import { Group, Rect, Text } from 'react-konva'
import type { Card } from '../services/api/cardService'
import type { Frame } from '../services/api/frameService'
import { useSelectionStore } from '../stores/selectionStore'
import {
  FRAME_FILL, FRAME_BORDER_IDLE, FOCUS_COLOR, SELECTED_COLOR, FRAME_NAME_DIM, FRAME_NAME_FOCUSED, DEBUG_COLOR,
} from '../services/canvasTheme'
import { COLLAPSED_FRAME_WIDTH, COLLAPSED_FRAME_HEIGHT } from '../services/canvasConstants'

interface FrameGroupProps {
  card: Card
  frame: Frame
  debugMode: boolean
  frameRefs: React.MutableRefObject<{ [key: string]: any }>
  onDblClick: (card: Card, frame: Frame, e: any) => void
  onDragStart: (e: any) => void
  onDragMove: (card: Card, frame: Frame, e: any) => void
  onDragEnd: (card: Card, frame: Frame, e: any) => void
  onResizeEnd: (card: Card, frame: Frame, node: any) => void
  onCollapseToggle: (card: Card, frame: Frame, collapsed: boolean) => void
}

/**
 * Renders one Frame inside its parent Card - either the collapsed pill or
 * the full expanded frame, chosen by frame.isCollapsed. Extracted out of
 * CardLayer so a single frame's markup is independently readable.
 */
export function FrameGroup({
  card, frame, debugMode, frameRefs,
  onDblClick, onDragStart, onDragMove, onDragEnd, onResizeEnd, onCollapseToggle,
}: FrameGroupProps) {
  const focusedFrameId = useSelectionStore(s => s.focusedFrameId)
  const selectedFrameId = useSelectionStore(s => s.selectedFrameId)
  const editingParentId = useSelectionStore(s => s.editingParentId)
  const { focusFrame, selectFrameForResize } = useSelectionStore()

  if (frame.isCollapsed) {
    return (
      <Group
        x={frame.positionX}
        y={frame.positionY}
        draggable
        onDragMove={(e) => {
          const node = e.target
          node.x(Math.max(0, Math.min(node.x(), card.width - COLLAPSED_FRAME_WIDTH)))
          node.y(Math.max(0, Math.min(node.y(), card.height - COLLAPSED_FRAME_HEIGHT)))
          onDragMove(card, frame, e)
        }}
        onClick={(e) => {
          e.cancelBubble = true
          onCollapseToggle(card, frame, false)
        }}
        onDragStart={onDragStart}
        onDragEnd={(e) => onDragEnd(card, frame, e)}
        onMouseEnter={() => { document.body.style.cursor = 'pointer' }}
        onMouseLeave={() => { document.body.style.cursor = 'default' }}
      >
        <Rect
          width={COLLAPSED_FRAME_WIDTH}
          height={COLLAPSED_FRAME_HEIGHT}
          fill={FRAME_FILL}
          stroke={FRAME_BORDER_IDLE}
          cornerRadius={6}
        />
        <Text
          text={frame.name}
          x={8}
          y={7}
          width={COLLAPSED_FRAME_WIDTH - 16}
          height={12}
          ellipsis
          fontSize={11}
          fill={FRAME_NAME_DIM}
          fontFamily="Segoe UI, system-ui, sans-serif"
          listening={false}
        />
      </Group>
    )
  }

  return (
    <Group
      ref={(node) => { if (node) frameRefs.current[frame.id] = node }}
      x={frame.positionX}
      y={frame.positionY}
      width={frame.width}
      height={frame.height}
      draggable={editingParentId !== frame.id}
      onDragMove={(e) => {
        const node = e.target
        node.x(Math.max(0, Math.min(node.x(), card.width - frame.width)))
        node.y(Math.max(0, Math.min(node.y(), card.height - frame.height)))
        onDragMove(card, frame, e)
      }}
      onClick={(e) => {
        e.cancelBubble = true
        focusFrame(card.id, frame.id)
      }}
      onDblClick={(e) => onDblClick(card, frame, e)}
      onContextMenu={(e) => {
        e.evt.preventDefault()
        e.cancelBubble = true
        selectFrameForResize(card.id, frame.id)
      }}
      onDragStart={onDragStart}
      onDragEnd={(e) => onDragEnd(card, frame, e)}
      onTransformEnd={() => onResizeEnd(card, frame, frameRefs.current[frame.id])}
      onMouseEnter={() => { document.body.style.cursor = 'grab' }}
      onMouseLeave={() => { document.body.style.cursor = 'default' }}
    >
      <Rect
        width={frame.width}
        height={frame.height}
        fill={FRAME_FILL}
        stroke={
          focusedFrameId === frame.id ? FOCUS_COLOR :
          selectedFrameId === frame.id ? SELECTED_COLOR :
          FRAME_BORDER_IDLE
        }
        strokeWidth={focusedFrameId === frame.id || selectedFrameId === frame.id ? 1.5 : 1}
        cornerRadius={4}
      />
      <Text
        text={frame.name}
        x={8}
        y={8}
        width={Math.max(0, frame.width - 28)}
        height={12}
        ellipsis
        fontSize={11}
        fill={focusedFrameId === frame.id ? FRAME_NAME_FOCUSED : FRAME_NAME_DIM}
        fontFamily="Segoe UI, system-ui, sans-serif"
        listening={false}
      />
      <Text
        text="–"
        x={frame.width - 20}
        y={5}
        fontSize={14}
        fill={focusedFrameId === frame.id ? FRAME_NAME_FOCUSED : FRAME_NAME_DIM}
        fontFamily="Segoe UI, system-ui, sans-serif"
        onClick={(e) => {
          e.cancelBubble = true
          onCollapseToggle(card, frame, true)
        }}
        onMouseEnter={() => { document.body.style.cursor = 'pointer' }}
        onMouseLeave={() => { document.body.style.cursor = 'grab' }}
      />
      {debugMode && (
        <Text
          text={`x: ${Math.round(frame.positionX)}  y: ${Math.round(frame.positionY)}\nw: ${Math.round(frame.width)}  h: ${Math.round(frame.height)}`}
          x={4}
          y={frame.height - 26}
          fontSize={9}
          fill={DEBUG_COLOR}
          fontFamily="monospace"
          listening={false}
        />
      )}
    </Group>
  )
}
