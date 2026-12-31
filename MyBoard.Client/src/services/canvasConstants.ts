// src/services/canvasConstants.ts
// Canvas geometry constants that were previously duplicated across
// WhiteboardCanvas.tsx and its render JSX. Keep this the one frontend
// source of truth for these numbers (the backend's CardsController default
// dimensions are a separate, deliberately independent concern).

export const CARD_MIN_WIDTH = 120
export const CARD_MIN_HEIGHT = 80

// Strip along a Card's top edge that shows its name; clicking it renames a selected Card.
export const CARD_TITLE_BAR_HEIGHT = 30
export const CARD_TITLE_INSET = 12

export const COLLAPSED_FRAME_WIDTH = 110
export const COLLAPSED_FRAME_HEIGHT = 26

export const FRAME_TITLE_BAR_HEIGHT = 22

export const DEFAULT_FRAME_WIDTH = 120
export const DEFAULT_FRAME_HEIGHT = 80
export const DEFAULT_FRAME_OFFSET = 10
// New Frames start below the Card's name instead of covering it.
export const DEFAULT_FRAME_OFFSET_Y = CARD_TITLE_BAR_HEIGHT

export const CARD_DUPLICATE_OFFSET = 24

// Delay before re-enabling Stage dragging after a Card/Frame drag ends - long
// enough that the drag's mouseup doesn't also register as a Stage click and
// clear the current selection.
export const CARD_DRAG_REENABLE_DELAY_MS = 50
export const FRAME_DRAG_REENABLE_DELAY_MS = 50
export const LANDMARK_DRAG_REENABLE_DELAY_MS = 50

// z-index layering for HTML overlays stacked above the Konva canvas
export const Z_QUICK_MENU = 35
export const Z_RENAME_INPUT = 20
export const Z_TEXT_BOX_IDLE = 15
export const Z_TEXT_BOX_EDITING = 30
// Pinned Cards are "always on top" by design - this must stay above every
// other overlay, including the text-editing layer.
export const Z_PINNED_HUD = 40
