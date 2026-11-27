// src/services/canvasTheme.ts
// Central source of truth for canvas colors. Konva shapes take raw color
// strings, not CSS variables, so these live here instead of in CSS - keep
// this the only file with canvas/text-overlay hex literals.

export const CARD_FILL = '#1e1e3a'
export const CARD_BORDER_IDLE = '#2a2a4a'
export const CARD_LABEL_TEXT = '#8888aa'

export const FRAME_FILL = '#252548'
export const FRAME_BORDER_IDLE = '#3a3a6a'
export const FRAME_NAME_DIM = '#7777aa'
export const FRAME_NAME_FOCUSED = '#c8c8e8'

// Shared between Cards and Frames
export const FOCUS_COLOR = '#4fc3f7'
export const FOCUS_COLOR_RGB = '79, 195, 247' // same value as FOCUS_COLOR, as r,g,b for rgba() blends
export const SELECTED_COLOR = '#e94560'
export const DEBUG_COLOR = '#e94560' // same value as SELECTED_COLOR - kept as its own name since the meaning (debug overlay) is unrelated to selection
export const DEBUG_FILL = 'rgba(233, 69, 96, 0.08)'

// Landmarks (LandmarkLayer.tsx, LandmarkRenameInput.tsx) - a warm accent,
// deliberately distinct from the cool Card/Frame blues so a marker reads as
// a different kind of thing on the canvas, not another container.
export const LANDMARK_FILL = '#f2a154'
export const LANDMARK_BORDER = '#c97b2e'
export const LANDMARK_LABEL_TEXT = '#f2d9b8'

// Text box overlay (TextBoxView.tsx, TextFormattingBubble.tsx)
export const TEXT_CONTENT_COLOR = '#e0e0e0'
export const POPUP_BG = '#16213e'
export const POPUP_BORDER = CARD_BORDER_IDLE // same value (#2a2a4a), reused for the formatting bubble's border/divider
export const ACTIVE_BUTTON_BG = FOCUS_COLOR
export const ACTIVE_BUTTON_TEXT = '#0f3460'
export const DIM_TEXT = CARD_LABEL_TEXT // same value (#8888aa), reused for the "Clear" pill text
