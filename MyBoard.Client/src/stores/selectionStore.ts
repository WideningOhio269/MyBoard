// src/stores/selectionStore.ts
import { create } from 'zustand'

// #region types
// Where a rename input is showing: over the item itself, or in the navigation bar.
export type RenameSurface = 'canvas' | 'breadcrumb'

interface SelectionState {
  focusedCardId: string | null
  selectedCardId: string | null
  focusedFrameId: string | null
  selectedFrameId: string | null
  renamingCardId: string | null
  renamingFrameId: string | null
  renamingSurface: RenameSurface
  renamingLandmarkId: string | null

  // Editing = a specific text box inside a ContentBlock is receiving keystrokes.
  // Set together via setEditing / cleared via clearEditing. The keyboard handler
  // early-returns when editingBlockId is non-null so WASD/space go to the editor.
  // editingParentId is the Card or Frame that owns the block - used to disable
  // that shape's `draggable` while typing so the parent can't be dragged out
  // from under the caret mid-keystroke.
  editingBlockId: string | null
  editingBoxId: string | null
  editingParentId: string | null
  // Which rendering of the box is being edited: 'world' for the canvas overlay,
  // or a pinned window's id. The same box can be on screen in both at once, so
  // block + box ids alone can't say which editor should be live.
  editingSurfaceId: string | null

  setFocusedCardId: (id: string | null) => void
  setSelectedCardId: (id: string | null) => void
  setFocusedFrameId: (id: string | null) => void
  setSelectedFrameId: (id: string | null) => void
  setRenamingCardId: (id: string | null, surface?: RenameSurface) => void
  setRenamingFrameId: (id: string | null, surface?: RenameSurface) => void
  setRenamingLandmarkId: (id: string | null) => void

  focusCard: (cardId: string) => void
  selectCardForResize: (cardId: string) => void
  focusFrame: (cardId: string, frameId: string) => void
  selectFrameForResize: (cardId: string, frameId: string) => void
  clearSelection: () => void

  setEditing: (parentId: string, blockId: string, boxId: string, surfaceId?: string) => void
  clearEditing: () => void
}
// #endregion types

// #region store
export const useSelectionStore = create<SelectionState>((set) => ({
  focusedCardId: null,
  selectedCardId: null,
  focusedFrameId: null,
  selectedFrameId: null,
  renamingCardId: null,
  renamingFrameId: null,
  renamingSurface: 'canvas',
  renamingLandmarkId: null,
  editingBlockId: null,
  editingBoxId: null,
  editingParentId: null,
  editingSurfaceId: null,

  setFocusedCardId: (id) => set({ focusedCardId: id }),
  setSelectedCardId: (id) => set({ selectedCardId: id }),
  setFocusedFrameId: (id) => set({ focusedFrameId: id }),
  setSelectedFrameId: (id) => set({ selectedFrameId: id }),
  setRenamingCardId: (id, surface = 'canvas') => set({ renamingCardId: id, renamingSurface: surface }),
  setRenamingFrameId: (id, surface = 'canvas') => set({ renamingFrameId: id, renamingSurface: surface }),
  setRenamingLandmarkId: (id) => set({ renamingLandmarkId: id }),

  // Card left-click: focus this card, clear everything else
  focusCard: (cardId) => set({
    focusedCardId: cardId,
    selectedCardId: null,
    focusedFrameId: null,
    selectedFrameId: null,
    renamingCardId: null,
    renamingFrameId: null,
  }),

  // Card right-click: select for resize, clear focus and frame-resize selection
  selectCardForResize: (cardId) => set({
    selectedCardId: cardId,
    focusedCardId: null,
    focusedFrameId: null,
    selectedFrameId: null,
  }),

  // Frame click: focus the frame and its parent card, clear resize selections
  focusFrame: (cardId, frameId) => set({
    focusedFrameId: frameId,
    focusedCardId: cardId,
    selectedCardId: null,
    selectedFrameId: null,
  }),

  // Frame right-click: select for resize, clear frame focus and card resize selection
  selectFrameForResize: (cardId, frameId) => set({
    selectedFrameId: frameId,
    focusedCardId: cardId,
    focusedFrameId: null,
    selectedCardId: null,
  }),

  // Stage click on empty canvas: deselect everything
  clearSelection: () => set({
    focusedCardId: null,
    selectedCardId: null,
    focusedFrameId: null,
    selectedFrameId: null,
    renamingCardId: null,
    renamingFrameId: null,
    renamingLandmarkId: null,
  }),

  setEditing: (parentId, blockId, boxId, surfaceId = 'world') => set({
    editingParentId: parentId,
    editingBlockId: blockId,
    editingBoxId: boxId,
    editingSurfaceId: surfaceId,
  }),

  clearEditing: () => set({
    editingParentId: null,
    editingBlockId: null,
    editingBoxId: null,
    editingSurfaceId: null,
  }),
}))
// #endregion store
