// src/components/LandmarkLayer.tsx
import { Group, Circle, Text } from 'react-konva'
import type { Landmark } from '../services/api/landmarkService'
import { LANDMARK_FILL, LANDMARK_BORDER, LANDMARK_LABEL_TEXT } from '../services/canvasTheme'

// #region constants

// Marker size in screen pixels - stays constant at every zoom level because
// the inner Group's own scale is set to the inverse of the Stage's scale,
// cancelling out the Stage's scaleX/scaleY. This is what makes a Landmark
// behave like a pin on a map (always legible) rather than a Card (shrinks
// with the world around it).
const MARKER_RADIUS = 7
const LABEL_OFFSET_Y = 14
const LABEL_WIDTH = 80

// #endregion constants

interface LandmarkLayerProps {
  landmarks: Landmark[]
  stageScale: number
  onDragStart: (e: any) => void
  onDragEnd: (landmark: Landmark, e: any) => void
  onDblClick: (landmark: Landmark) => void
  onDelete: (landmark: Landmark) => void
}

/**
 * Renders every Landmark as a counter-scaled marker. The outer Group sits at
 * the Landmark's real world position (Konva's Stage transform places it
 * correctly, same as Cards); the inner Group's scale is the inverse of the
 * Stage's current scale, so the marker's on-screen size never changes as the
 * user zooms - the "lava tower" that stays put and stays visible while Cards
 * around it grow and shrink.
 */
export function LandmarkLayer({ landmarks, stageScale, onDragStart, onDragEnd, onDblClick, onDelete }: LandmarkLayerProps) {
  const inverseScale = 1 / stageScale

  return (
    <>
      {landmarks.map(landmark => (
        <Group
          key={landmark.id}
          x={landmark.positionX}
          y={landmark.positionY}
          draggable
          onDragStart={onDragStart}
          onDragEnd={(e) => onDragEnd(landmark, e)}
          onDblClick={() => onDblClick(landmark)}
          onContextMenu={(e) => {
            e.evt.preventDefault()
            e.cancelBubble = true
            onDelete(landmark)
          }}
          onMouseEnter={() => { document.body.style.cursor = 'pointer' }}
          onMouseLeave={() => { document.body.style.cursor = 'default' }}
        >
          <Group scaleX={inverseScale} scaleY={inverseScale}>
            <Circle
              radius={MARKER_RADIUS}
              fill={LANDMARK_FILL}
              stroke={LANDMARK_BORDER}
              strokeWidth={1.5}
              shadowColor="black"
              shadowBlur={6}
              shadowOpacity={0.4}
            />
            <Text
              text={landmark.name}
              x={-LABEL_WIDTH / 2}
              y={LABEL_OFFSET_Y}
              width={LABEL_WIDTH}
              align="center"
              fontSize={11}
              fill={LANDMARK_LABEL_TEXT}
              fontFamily="Segoe UI, system-ui, sans-serif"
            />
          </Group>
        </Group>
      ))}
    </>
  )
}
