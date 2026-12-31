// src/hooks/useLandmarkActions.ts
import { useState } from 'react'
import { createLandmark, deleteLandmark, updateLandmarkName, updateLandmarkPosition } from '../services/api/landmarkService'
import type { Landmark } from '../services/api/landmarkService'
import type { Whiteboard } from '../services/api/whiteboardService'
import { screenToWorld } from '../services/coordinates'
import { LANDMARK_DRAG_REENABLE_DELAY_MS } from '../services/canvasConstants'
import { useSelectionStore } from '../stores/selectionStore'

interface UseLandmarkActionsArgs {
  whiteboard: Whiteboard | null
  setLandmarks: React.Dispatch<React.SetStateAction<Landmark[]>>
  stagePos: { x: number; y: number }
  scale: number
  mousePosRef: React.RefObject<{ x: number; y: number }>
  isDraggingItemRef: React.MutableRefObject<boolean>
}

const DEFAULT_LANDMARK_NAME = 'Landmark'

/**
 * Landmark CRUD, drag, and drop-at-cursor logic. renamingLandmarkId lives in
 * the selection store (mirroring renamingFrameId) so useKeyboardControls can
 * guard WASD/space input against it while a Landmark is being named, exactly
 * like Frame rename. Persistence follows useCardActions' optimistic-update-
 * then-fire-and-forget pattern.
 */
export function useLandmarkActions({
  whiteboard, setLandmarks, stagePos, scale, mousePosRef, isDraggingItemRef,
}: UseLandmarkActionsArgs) {
  const renamingLandmarkId = useSelectionStore(s => s.renamingLandmarkId)
  const { setRenamingLandmarkId } = useSelectionStore()
  const [renameValue, setRenameValue] = useState('')

  // #region drop-landmark
  const handleDropLandmark = async () => {
    if (!whiteboard) return
    const worldX = screenToWorld(mousePosRef.current.x, stagePos.x, scale)
    const worldY = screenToWorld(mousePosRef.current.y, stagePos.y, scale)

    try {
      const newLandmark = await createLandmark(whiteboard.id, DEFAULT_LANDMARK_NAME, worldX, worldY)
      setLandmarks(prev => [...prev, newLandmark])
      setRenamingLandmarkId(newLandmark.id)
      setRenameValue(newLandmark.name)
    } catch (err) {
      console.error('Failed to drop landmark:', err)
    }
  }
  // #endregion drop-landmark

  // #region rename-landmark
  const handleLandmarkDblClick = (landmark: Landmark) => {
    setRenamingLandmarkId(landmark.id)
    setRenameValue(landmark.name)
  }

  const handleRenameCommit = async () => {
    if (!whiteboard || !renamingLandmarkId) return
    const landmarkId = renamingLandmarkId
    const trimmed = renameValue.trim()
    setRenamingLandmarkId(null)

    if (!trimmed) return

    setLandmarks(prev => prev.map(l => l.id === landmarkId ? { ...l, name: trimmed } : l))

    try {
      await updateLandmarkName(whiteboard.id, landmarkId, trimmed)
    } catch (err) {
      console.error('Failed to rename landmark:', err)
    }
  }

  const handleRenameCancel = () => setRenamingLandmarkId(null)
  // #endregion rename-landmark

  // #region delete-landmark
  const handleLandmarkDelete = async (landmark: Landmark) => {
    if (!whiteboard) return
    if (!window.confirm(`Delete the Landmark "${landmark.name}"? This cannot be undone.`)) return

    try {
      await deleteLandmark(whiteboard.id, landmark.id)
      setLandmarks(prev => prev.filter(l => l.id !== landmark.id))
    } catch (err) {
      console.error('Failed to delete landmark:', err)
    }
  }
  // #endregion delete-landmark

  // #region drag-landmark
  const handleLandmarkDragStart = (e: any) => {
    isDraggingItemRef.current = true
    e.target.getStage()?.draggable(false)
  }

  const handleLandmarkDragEnd = async (landmark: Landmark, e: any) => {
    if (!whiteboard) return
    const newX = e.target.x()
    const newY = e.target.y()

    setLandmarks(prev => prev.map(l => l.id === landmark.id ? { ...l, positionX: newX, positionY: newY } : l))

    setTimeout(() => {
      isDraggingItemRef.current = false
      e.target.getStage()?.draggable(true)
    }, LANDMARK_DRAG_REENABLE_DELAY_MS)

    try {
      await updateLandmarkPosition(whiteboard.id, landmark.id, newX, newY)
    } catch (err) {
      console.error('Failed to save landmark position:', err)
    }
  }
  // #endregion drag-landmark

  return {
    renamingLandmarkId, renameValue, setRenameValue,
    handleDropLandmark,
    handleLandmarkDblClick,
    handleLandmarkDelete,
    handleRenameCommit,
    handleRenameCancel,
    handleLandmarkDragStart,
    handleLandmarkDragEnd,
  }
}
