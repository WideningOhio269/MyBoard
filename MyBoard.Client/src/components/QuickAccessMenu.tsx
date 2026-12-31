// src/components/QuickAccessMenu.tsx
import type { CSSProperties } from 'react'
import type { ControlsConfig } from '../services/controlsService'
import { useSelectionStore } from '../stores/selectionStore'
import { Z_QUICK_MENU } from '../services/canvasConstants'

const menuItemStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '6px 8px',
  borderRadius: '4px',
}

const menuKeyStyle: CSSProperties = {
  fontSize: '10px',
  color: 'var(--color-text-dim)',
  border: '1px solid var(--color-border)',
  borderRadius: '3px',
  padding: '1px 5px',
  marginLeft: '12px',
}

interface QuickAccessMenuProps {
  pos: { x: number; y: number }
  controls: ControlsConfig
  onCreateCard: () => void
  onCreateFrame: () => void
  onDuplicateCard: () => void
  onDeleteCard: () => void
  onDropLandmark: () => void
  onTogglePin: () => void
}

/**
 * The quick-access popup opened near the cursor with the configured key.
 * Purely presentational - open/close state and position live in the parent
 * (WhiteboardCanvas), since the global keyboard listener needs to read and
 * close that state too.
 */
export function QuickAccessMenu({
  pos, controls, onCreateCard, onCreateFrame, onDuplicateCard, onDeleteCard, onDropLandmark, onTogglePin,
}: QuickAccessMenuProps) {
  const activeCardId = useSelectionStore(s => s.focusedCardId ?? s.selectedCardId)
  const hasActiveFrame = useSelectionStore(s => (s.selectedFrameId ?? s.focusedFrameId) !== null)

  return (
    <div style={{
      position: 'absolute',
      left: pos.x,
      top: pos.y,
      backgroundColor: 'var(--color-surface)',
      border: '1px solid var(--color-border)',
      borderRadius: '6px',
      padding: '6px',
      boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
      zIndex: Z_QUICK_MENU,
      minWidth: '170px',
      fontSize: '12px',
      color: 'var(--color-text)',
      userSelect: 'none',
    }}>
      <div style={{ padding: '4px 8px', color: 'var(--color-text-dim)', fontSize: '10px', letterSpacing: '1px' }}>
        QUICK ACCESS
      </div>
      <div style={{ ...menuItemStyle, cursor: 'pointer' }} onClick={onCreateCard}>
        Create Card
        <span style={menuKeyStyle}>{controls.menu.createCard.toUpperCase()}</span>
      </div>
      <div
        style={{ ...menuItemStyle, opacity: activeCardId ? 1 : 0.4, cursor: activeCardId ? 'pointer' : 'default' }}
        onClick={activeCardId ? onCreateFrame : undefined}
      >
        Create Frame
        <span style={menuKeyStyle}>{controls.menu.createFrame.toUpperCase()}</span>
      </div>
      <div
        style={{ ...menuItemStyle, opacity: activeCardId ? 1 : 0.4, cursor: activeCardId ? 'pointer' : 'default' }}
        onClick={activeCardId ? onDuplicateCard : undefined}
      >
        Duplicate Card
        <span style={menuKeyStyle}>{controls.menu.duplicateCard.toUpperCase()}</span>
      </div>
      <div
        style={{ ...menuItemStyle, opacity: activeCardId ? 1 : 0.4, cursor: activeCardId ? 'pointer' : 'default' }}
        onClick={activeCardId ? onDeleteCard : undefined}
      >
        {hasActiveFrame ? 'Delete Frame' : 'Delete Card'}
        <span style={menuKeyStyle}>{controls.menu.deleteCard.toUpperCase()}</span>
      </div>
      <div style={{ ...menuItemStyle, cursor: 'pointer' }} onClick={onDropLandmark}>
        Drop Landmark
        <span style={menuKeyStyle}>{controls.navigation.dropLandmark.toUpperCase()}</span>
      </div>
      <div
        style={{ ...menuItemStyle, opacity: activeCardId ? 1 : 0.4, cursor: activeCardId ? 'pointer' : 'default' }}
        onClick={activeCardId ? onTogglePin : undefined}
      >
        Toggle Pin
        <span style={menuKeyStyle}>{controls.navigation.togglePin.toUpperCase()}</span>
      </div>
    </div>
  )
}
