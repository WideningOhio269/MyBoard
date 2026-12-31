// src/components/CardLayer.tsx
import { Group, Rect, Text } from 'react-konva'
import { getCardLabel, type Card } from '../services/api/cardService'
import type { Frame } from '../services/api/frameService'
import { useSelectionStore } from '../stores/selectionStore'
import { FrameGroup } from './FrameGroup'
import {
  CARD_FILL, CARD_BORDER_IDLE, FOCUS_COLOR, SELECTED_COLOR, CARD_LABEL_TEXT, DEBUG_COLOR, DEBUG_FILL,
} from '../services/canvasTheme'
import { CARD_TITLE_BAR_HEIGHT, CARD_TITLE_INSET } from '../services/canvasConstants'

interface CardLayerProps {
  cards: Card[]
  frames: Record<string, Frame[]>
  debugMode: boolean
  cardRefs: React.MutableRefObject<{ [key: string]: any }>
  frameRefs: React.MutableRefObject<{ [key: string]: any }>
  onCardTitleClick: (card: Card) => void
  onCardDblClick: (card: Card, e: any) => void
  onCardDragStart: (e: any) => void
  onCardDragMove: (card: Card, e: any) => void
  onCardDragEnd: (card: Card, e: any) => void
  onCardResizeEnd: (card: Card, node: any) => void
  onFrameDblClick: (card: Card, frame: Frame, e: any) => void
  onFrameDragStart: (e: any) => void
  onFrameDragMove: (card: Card, frame: Frame, e: any) => void
  onFrameDragEnd: (card: Card, frame: Frame, e: any) => void
  onFrameResizeEnd: (card: Card, frame: Frame, node: any) => void
  onFrameCollapseToggle: (card: Card, frame: Frame, collapsed: boolean) => void
}

/**
 * Renders every Card and its nested Frames. One Group per card: body,
 * label, a clipped child-Frame layer (each frame delegated to FrameGroup),
 * and an optional debug overlay.
 */
export function CardLayer({
  cards, frames, debugMode, cardRefs, frameRefs,
  onCardTitleClick, onCardDblClick, onCardDragStart, onCardDragMove, onCardDragEnd, onCardResizeEnd,
  onFrameDblClick, onFrameDragStart, onFrameDragMove, onFrameDragEnd, onFrameResizeEnd, onFrameCollapseToggle,
}: CardLayerProps) {
  const focusedCardId = useSelectionStore(s => s.focusedCardId)
  const selectedCardId = useSelectionStore(s => s.selectedCardId)
  const activeCardId = useSelectionStore(s => s.focusedCardId ?? s.selectedCardId)
  const editingParentId = useSelectionStore(s => s.editingParentId)
  const { focusCard, selectCardForResize } = useSelectionStore()

  return (
    <>
      {cards.map(card => (
        <Group
          key={card.id}
          ref={(node) => { if (node) cardRefs.current[card.id] = node }}
          x={card.positionX}
          y={card.positionY}
          width={card.width}
          height={card.height}
          opacity={focusedCardId && focusedCardId !== card.id ? 0.35 : 1}
          draggable={editingParentId !== card.id}
          onClick={(e) => {
            // Konva also reports right-clicks here. On some systems that comes
            // after onContextMenu and would undo the selection it just made.
            if (e.evt.button !== 0) return
            // A Card selected for resize is renamed by clicking its title;
            // anywhere else on it switches to focus, as before.
            const pointerY = e.currentTarget.getRelativePointerPosition()?.y ?? Infinity
            if (selectedCardId === card.id && pointerY < CARD_TITLE_BAR_HEIGHT) {
              onCardTitleClick(card)
            } else {
              focusCard(card.id)
            }
          }}
          onDblClick={(e) => onCardDblClick(card, e)}
          onContextMenu={(e) => {
            e.evt.preventDefault()
            selectCardForResize(card.id)
          }}
          onDragStart={onCardDragStart}
          onDragMove={(e) => onCardDragMove(card, e)}
          onDragEnd={(e) => onCardDragEnd(card, e)}
          onTransformEnd={() => onCardResizeEnd(card, cardRefs.current[card.id])}
          onMouseEnter={() => { document.body.style.cursor = 'grab' }}
          onMouseLeave={() => { document.body.style.cursor = 'default' }}
        >
          <Rect
            width={card.width}
            height={card.height}
            fill={CARD_FILL}
            stroke={
              focusedCardId === card.id ? FOCUS_COLOR :
              selectedCardId === card.id ? SELECTED_COLOR :
              CARD_BORDER_IDLE
            }
            strokeWidth={activeCardId === card.id ? 1.5 : 1}
            cornerRadius={6}
            shadowColor="black"
            shadowBlur={10}
            shadowOpacity={0.4}
            shadowOffsetY={4}
          />
          <Text
            text={getCardLabel(card, cards)}
            x={CARD_TITLE_INSET}
            y={CARD_TITLE_INSET}
            width={card.width - CARD_TITLE_INSET * 2}
            wrap="none"
            ellipsis
            fontSize={12}
            fill={CARD_LABEL_TEXT}
            fontFamily="Segoe UI, system-ui, sans-serif"
          />

          {/* Frames rendered inside a clipped group so they stay within Card bounds */}
          <Group clipX={0} clipY={0} clipWidth={card.width} clipHeight={card.height}>
            {(frames[card.id] || []).map(frame => (
              <FrameGroup
                key={frame.id}
                card={card}
                frame={frame}
                debugMode={debugMode}
                frameRefs={frameRefs}
                onDblClick={onFrameDblClick}
                onDragStart={onFrameDragStart}
                onDragMove={onFrameDragMove}
                onDragEnd={onFrameDragEnd}
                onResizeEnd={onFrameResizeEnd}
                onCollapseToggle={onFrameCollapseToggle}
              />
            ))}
          </Group>

          {debugMode && (
            <>
              <Rect
                width={card.width}
                height={card.height}
                stroke={DEBUG_COLOR}
                strokeWidth={1.5}
                fill={DEBUG_FILL}
                dash={[4, 4]}
                listening={false}
              />
              <Text
                text={`x: ${Math.round(card.positionX)}  y: ${Math.round(card.positionY)}\nw: ${Math.round(card.width)}  h: ${Math.round(card.height)}`}
                x={6}
                y={card.height - 34}
                fontSize={10}
                fill={DEBUG_COLOR}
                fontFamily="monospace"
                listening={false}
              />
              {[
                { x: 0, y: 0 },
                { x: card.width - 6, y: 0 },
                { x: 0, y: card.height - 6 },
                { x: card.width - 6, y: card.height - 6 },
              ].map((corner, i) => (
                <Rect
                  key={i}
                  x={corner.x}
                  y={corner.y}
                  width={6}
                  height={6}
                  fill={DEBUG_COLOR}
                  listening={false}
                />
              ))}
            </>
          )}
        </Group>
      ))}
    </>
  )
}
