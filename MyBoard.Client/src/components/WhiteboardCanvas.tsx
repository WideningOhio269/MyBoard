// src/components/WhiteboardCanvas.tsx
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Stage, Layer, Transformer } from 'react-konva'
import type { Card } from '../services/api/cardService'
import { FRAME_MIN_WIDTH, FRAME_MIN_HEIGHT } from '../services/frameGeometry'
import { CARD_MIN_WIDTH, CARD_MIN_HEIGHT } from '../services/canvasConstants'
import { useSelectionStore } from '../stores/selectionStore'
import { useWhiteboardData } from '../hooks/useWhiteboardData'
import { useKeyboardControls } from '../hooks/useKeyboardControls'
import { useCamera } from '../hooks/useCamera'
import { useCameraSettings } from '../hooks/useCameraSettings'
import { useCanvasAppearance } from '../hooks/useCanvasAppearance'
import { useCardActions } from '../hooks/useCardActions'
import { useFrameActions } from '../hooks/useFrameActions'
import { useLandmarkActions } from '../hooks/useLandmarkActions'
import { useContentBlocks } from '../hooks/useContentBlocks'
import { useResizeCascade } from '../hooks/useResizeCascade'
import { hasFailedSaves, subscribeToSaves } from '../services/textSaveQueue'
import { Z_PINNED_HUD } from '../services/canvasConstants'
import { BreadcrumbBar } from './BreadcrumbBar'
import { CanvasGrid } from './CanvasGrid'
import { CardLayer } from './CardLayer'
import { LandmarkLayer } from './LandmarkLayer'
import { QuickAccessMenu } from './QuickAccessMenu'
import { CardRenameInput } from './CardRenameInput'
import { FrameRenameInput } from './FrameRenameInput'
import { LandmarkRenameInput } from './LandmarkRenameInput'
import { PinnedCardsHud } from './PinnedCardsHud'
import { DebugSettingsPanel } from './DebugSettingsPanel'
import { TextBoxOverlay, type TextBoxOverlayHandle } from './TextBoxOverlay'

/**
 * WhiteboardCanvas is the root canvas component. It composes the
 * data-loading, keyboard-control, camera, card-action, and frame-action
 * hooks; owns the refs and state that are genuinely cross-cutting (the
 * Transformer, its node maps, quick-menu state, and drag suppression); and
 * renders the Konva stage plus its HTML overlays.
 */
export function WhiteboardCanvas() {
  const { whiteboard, cards, setCards, frames, setFrames, landmarks, setLandmarks, loading, error } = useWhiteboardData()

  const [debugMode, setDebugMode] = useState(false)
  const saveFailed = useSyncExternalStore(subscribeToSaves, hasFailedSaves)
  const [quickMenuOpen, setQuickMenuOpen] = useState(false)
  const [quickMenuPos, setQuickMenuPos] = useState({ x: 0, y: 0 })

  // Selection state lives in the Zustand store so BreadcrumbBar/CardLayer/
  // FrameGroup can all read it directly without prop drilling
  const selectedCardId = useSelectionStore(s => s.selectedCardId)
  const selectedFrameId = useSelectionStore(s => s.selectedFrameId)
  const renamingCardId = useSelectionStore(s => s.renamingCardId)
  const renamingOnCanvas = useSelectionStore(s => s.renamingSurface === 'canvas')
  const renamingFrameId = useSelectionStore(s => s.renamingFrameId)
  const { setRenamingCardId, setRenamingFrameId, clearSelection } = useSelectionStore()

  const cardRefs = useRef<{ [key: string]: any }>({})
  const frameRefs = useRef<{ [key: string]: any }>({})
  const transformerRef = useRef<any>(null)
  const textBoxOverlayRef = useRef<TextBoxOverlayHandle>(null)
  const isDraggingItemRef = useRef(false)
  const mousePosRef = useRef({ x: 0, y: 0 })
  const pressedKeysRef = useRef<Set<string>>(new Set())

  // Stable indirection so useKeyboardControls's listener effect never needs
  // to rebuild when the underlying card/frame action functions change
  // identity each render - menuActionsRef is kept in sync below, after those
  // hooks run. This is what fixes the original bug where WASD listeners were
  // torn down and re-added on every card creation.
  const menuActionsRef = useRef({
    createCard: () => {}, createFrame: () => {}, duplicateCard: () => {}, deleteCard: () => {},
    dropLandmark: () => {}, togglePin: () => {},
  })
  const onCreateCard = useCallback(() => menuActionsRef.current.createCard(), [])
  const onCreateFrame = useCallback(() => menuActionsRef.current.createFrame(), [])
  const onDuplicateCard = useCallback(() => menuActionsRef.current.duplicateCard(), [])
  const onDeleteCard = useCallback(() => menuActionsRef.current.deleteCard(), [])
  const onDropLandmark = useCallback(() => menuActionsRef.current.dropLandmark(), [])
  const onTogglePin = useCallback(() => menuActionsRef.current.togglePin(), [])

  const { controls, controlsLoading } = useKeyboardControls({
    quickMenuOpen, setQuickMenuOpen, setQuickMenuPos,
    mousePosRef, pressedKeysRef, setDebugMode,
    onCreateCard, onCreateFrame, onDuplicateCard, onDeleteCard,
    onDropLandmark, onTogglePin,
  })

  const cameraSettings = useCameraSettings()
  const canvasAppearance = useCanvasAppearance()
  const camera = useCamera(
    controls, pressedKeysRef,
    cameraSettings.panSpeed, cameraSettings.zoomSpeed, cameraSettings.friction,
    isDraggingItemRef
  )

  const cardActions = useCardActions({
    whiteboard, cards, setCards, setFrames,
    stagePos: camera.stagePos, scale: camera.scale,
    mousePosRef, isDraggingItemRef, textBoxOverlayRef,
  })

  const frameActions = useFrameActions({
    cards, frames, setFrames,
    cardLocalDesignCoords: cardActions.cardLocalDesignCoords,
    textBoxOverlayRef, isDraggingItemRef,
  })

  const landmarkActions = useLandmarkActions({
    whiteboard, setLandmarks,
    stagePos: camera.stagePos, scale: camera.scale,
    mousePosRef, isDraggingItemRef,
  })

  const contentBlocks = useContentBlocks(cards, frames)

  const { handleCardResizeEnd } = useResizeCascade({ whiteboard, frames, setFrames, setCards })

  // Delete acts on the innermost thing: a Frame if one is active, otherwise the Card.
  const handleDeleteActive = () => {
    if (!frameActions.handleDeleteActiveFrame()) cardActions.handleDeleteFromMenu()
  }

  menuActionsRef.current = {
    createCard: cardActions.handleCreateFromMenu,
    createFrame: frameActions.handleCreateFrameFromMenu,
    duplicateCard: cardActions.handleDuplicateFromMenu,
    deleteCard: handleDeleteActive,
    dropLandmark: landmarkActions.handleDropLandmark,
    togglePin: cardActions.handleTogglePinFromMenu,
  }

  // Card double-click - hit-test child Frames first so a click inside a Frame
  // creates a text box scoped to the Frame, not the Card. This is the one
  // handler that genuinely bridges card and frame coordinate math, so it
  // stays here rather than in either action hook.
  const handleCardDblClick = (card: Card, e: any) => {
    e.cancelBubble = true
    // Konva counts a right-click then a quick left-click as a double-click, so
    // selecting a Card and going straight for its title lands here too.
    if (useSelectionStore.getState().renamingCardId === card.id) return
    if (!textBoxOverlayRef.current) return
    if (textBoxOverlayRef.current.editBoxAt(e.evt.clientX, e.evt.clientY, card.id)) return
    const { cardLocalX, cardLocalY, designX, designY } = cardActions.cardLocalDesignCoords(card, e)

    const cardFrames = frames[card.id] || []
    const hit = cardFrames.find(f =>
      !f.isCollapsed &&
      cardLocalX >= f.positionX && cardLocalX <= f.positionX + f.width &&
      cardLocalY >= f.positionY && cardLocalY <= f.positionY + f.height
    )
    if (hit) {
      const { designX: fdx, designY: fdy } = frameActions.frameLocalDesignCoords(card, hit, e)
      textBoxOverlayRef.current.createTextBoxOnFrame(card, hit, fdx, fdy)
    } else {
      textBoxOverlayRef.current.createTextBoxOnCard(card, designX, designY)
    }
  }

  // #region transformer-sync
  useEffect(() => {
    if (!transformerRef.current) return

    if (selectedCardId && cardRefs.current[selectedCardId]) {
      transformerRef.current.nodes([cardRefs.current[selectedCardId]])
    } else if (selectedFrameId && frameRefs.current[selectedFrameId]) {
      transformerRef.current.nodes([frameRefs.current[selectedFrameId]])
    } else {
      transformerRef.current.nodes([])
    }
    transformerRef.current.getLayer()?.batchDraw()
  }, [selectedCardId, selectedFrameId])
  // #endregion transformer-sync

  if (loading || controlsLoading) {
    return (
      <div style={{
        width: '100vw', height: '100vh',
        backgroundColor: 'var(--color-bg)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--color-text-dim)', fontSize: '14px'
      }}>
        Loading...
      </div>
    )
  }

  if (error) {
    return (
      <div style={{
        width: '100vw', height: '100vh',
        backgroundColor: 'var(--color-bg)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--color-accent)', fontSize: '14px'
      }}>
        {error}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%' }}>

      <BreadcrumbBar
        whiteboardName={whiteboard?.name ?? 'Whiteboard'}
        cards={cards}
        frames={frames}
        debugMode={debugMode}
        cardRename={{
          value: cardActions.renameValue,
          setValue: cardActions.setRenameValue,
          onStart: (card) => cardActions.handleStartCardRename(card, 'breadcrumb'),
          onCommit: cardActions.handleCardRenameCommit,
          onCancel: () => setRenamingCardId(null),
        }}
        frameRename={{
          value: frameActions.renameValue,
          setValue: frameActions.setRenameValue,
          onStart: (frame) => frameActions.handleStartFrameRename(frame, 'breadcrumb'),
          onCommit: frameActions.handleFrameRenameCommit,
          onCancel: () => setRenamingFrameId(null),
        }}
      />

      {/* Canvas container. Its background comes from the appearance setting
           rather than --color-bg so the debug slider can blend it live;
           --color-bg still backs every other surface in the app. */}
      <div
        ref={camera.setContainerRef}
        style={{ flex: 1, overflow: 'hidden', backgroundColor: canvasAppearance.background, position: 'relative' }}
      >
        {camera.dimensions.width > 0 && controls && (
          <Stage
            ref={camera.stageRef}
            width={camera.dimensions.width}
            height={camera.dimensions.height}
            x={camera.stagePos.x}
            y={camera.stagePos.y}
            scaleX={camera.scale}
            scaleY={camera.scale}
            draggable
            onDragStart={camera.handleStageDragStart}
            onDragMove={camera.handleStageDragMove}
            onDragEnd={camera.handleStageDragEnd}
            onWheel={camera.handleWheel}
            onDblClick={cardActions.handleStageDoubleClick}
            onMouseMove={(e) => {
              const pos = e.target.getStage()?.getPointerPosition()
              if (pos) mousePosRef.current = pos
            }}
            onContextMenu={(e) => {
              e.evt.preventDefault()
            }}
            onClick={(e) => {
              if (e.target === e.target.getStage()) {
                clearSelection()
              }
            }}
          >
            {/* Grid layer - never interactive */}
            <Layer listening={false}>
              <CanvasGrid
                stagePos={camera.stagePos}
                scale={camera.scale}
                width={camera.dimensions.width}
                height={camera.dimensions.height}
                dotColor={canvasAppearance.dotColor}
              />
            </Layer>

            {/* Content layer - Cards and Transformer rendered here */}
            <Layer>
              <CardLayer
                cards={cards}
                frames={frames}
                debugMode={debugMode}
                cardRefs={cardRefs}
                frameRefs={frameRefs}
                onCardTitleClick={(card) => cardActions.handleStartCardRename(card, 'canvas')}
                onCardDblClick={handleCardDblClick}
                onCardDragStart={cardActions.handleCardDragStart}
                onCardDragMove={cardActions.handleCardDragMove}
                onCardDragEnd={cardActions.handleCardDragEnd}
                onCardResizeEnd={handleCardResizeEnd}
                onFrameDblClick={frameActions.handleFrameDblClick}
                onFrameDragStart={frameActions.handleFrameDragStart}
                onFrameDragMove={frameActions.handleFrameDragMove}
                onFrameDragEnd={frameActions.handleFrameDragEnd}
                onFrameResizeEnd={frameActions.handleFrameResizeEnd}
                onFrameCollapseToggle={frameActions.handleFrameCollapseToggle}
              />

              <Transformer
                ref={transformerRef}
                rotateEnabled={false}
                boundBoxFunc={(oldBox, newBox) => {
                  const minWidth = selectedFrameId ? FRAME_MIN_WIDTH : CARD_MIN_WIDTH
                  const minHeight = selectedFrameId ? FRAME_MIN_HEIGHT : CARD_MIN_HEIGHT
                  if (newBox.width < minWidth || newBox.height < minHeight) return oldBox
                  return newBox
                }}
              />

              {/* Landmarks render above Cards - always legible, per the "lava
                   tower" metaphor - counter-scaled so their on-screen size
                   never changes with zoom. */}
              <LandmarkLayer
                landmarks={landmarks}
                stageScale={camera.scale}
                onDragStart={landmarkActions.handleLandmarkDragStart}
                onDragEnd={landmarkActions.handleLandmarkDragEnd}
                onDblClick={landmarkActions.handleLandmarkDblClick}
                onDelete={landmarkActions.handleLandmarkDelete}
              />
            </Layer>
          </Stage>
        )}

        {/* Text-box HTML overlay - one TipTap editor per stored text box, positioned
             over the Konva canvas. Handles double-click-to-edit, auto-save, and the
             floating format bar. Ref exposes createTextBoxOn{Card,Frame} for the
             double-click handlers on Card and Frame Konva groups. */}
        <TextBoxOverlay
          ref={textBoxOverlayRef}
          cards={cards}
          frames={frames}
          stagePos={camera.stagePos}
          stageScale={camera.scale}
          textTrail={cameraSettings.textTrail}
          cameraLiveRef={camera.liveRef}
          cameraMovedRef={camera.onMovedRef}
          blocks={contentBlocks.blocks}
          setBlocks={contentBlocks.setBlocks}
        />

        {saveFailed && (
          <div role="alert" style={{
            position: 'absolute', top: 8, left: '50%', transform: 'translateX(-50%)', zIndex: Z_PINNED_HUD + 2,
            padding: '6px 12px', borderRadius: 6, fontSize: 12,
            background: 'var(--color-surface)', border: '1px solid var(--color-accent)', color: 'var(--color-text)',
          }}>
            Text not saved. Retrying - keep this page open.
          </div>
        )}

        {/* Inline rename input overlay for Cards */}
        {renamingCardId && renamingOnCanvas && (
          <CardRenameInput
            cards={cards}
            renamingCardId={renamingCardId}
            renameValue={cardActions.renameValue}
            setRenameValue={cardActions.setRenameValue}
            stagePos={camera.stagePos}
            scale={camera.scale}
            container={camera.dimensions}
            onCommit={cardActions.handleCardRenameCommit}
            onCancel={() => setRenamingCardId(null)}
          />
        )}

        {/* Inline rename input overlay for Frames */}
        {renamingFrameId && renamingOnCanvas && (
          <FrameRenameInput
            cards={cards}
            frames={frames}
            renamingFrameId={renamingFrameId}
            renameValue={frameActions.renameValue}
            setRenameValue={frameActions.setRenameValue}
            stagePos={camera.stagePos}
            scale={camera.scale}
            onCommit={frameActions.handleFrameRenameCommit}
            onCancel={() => setRenamingFrameId(null)}
          />
        )}

        {/* Inline rename input overlay for Landmarks - shown immediately
             after a drop, and again on double-click */}
        {landmarkActions.renamingLandmarkId && (
          <LandmarkRenameInput
            landmarks={landmarks}
            renamingLandmarkId={landmarkActions.renamingLandmarkId}
            renameValue={landmarkActions.renameValue}
            setRenameValue={landmarkActions.setRenameValue}
            stagePos={camera.stagePos}
            scale={camera.scale}
            onCommit={landmarkActions.handleRenameCommit}
            onCancel={landmarkActions.handleRenameCancel}
          />
        )}

        {/* Floating, editable windows for pinned Cards - screen-space, so they
             stay put while the camera moves. Jump flies the camera to the real Card. */}
        <PinnedCardsHud
          cards={cards}
          frames={frames}
          blocks={contentBlocks.blocks}
          container={camera.dimensions}
          textBoxOverlayRef={textBoxOverlayRef}
          onJumpToCard={(card) => camera.flyTo(card.positionX + card.width / 2, card.positionY + card.height / 2)}
          onUnpin={(cardId) => cardActions.handleSetPin(cardId, false)}
        />

        {/* Camera-feel and canvas-appearance sliders, piggybacking on the
             existing debug toggle (shift+b) rather than a dedicated settings
             entry point for now */}
        {debugMode && (
          <DebugSettingsPanel
            panSpeed={cameraSettings.panSpeed}
            zoomSpeed={cameraSettings.zoomSpeed}
            friction={cameraSettings.friction}
            textTrail={cameraSettings.textTrail}
            backgroundLightness={canvasAppearance.backgroundLightness}
            onPanSpeedChange={cameraSettings.setPanSpeed}
            onZoomSpeedChange={cameraSettings.setZoomSpeed}
            onFrictionChange={cameraSettings.setFriction}
            onTextTrailChange={cameraSettings.setTextTrail}
            onBackgroundLightnessChange={canvasAppearance.setBackgroundLightness}
          />
        )}

        {/* Quick access menu - opens with the configured key near the cursor */}
        {quickMenuOpen && controls && (
          <QuickAccessMenu
            pos={quickMenuPos}
            controls={controls}
            onCreateCard={cardActions.handleCreateFromMenu}
            onCreateFrame={frameActions.handleCreateFrameFromMenu}
            onDuplicateCard={cardActions.handleDuplicateFromMenu}
            onDeleteCard={handleDeleteActive}
            onDropLandmark={landmarkActions.handleDropLandmark}
            onTogglePin={cardActions.handleTogglePinFromMenu}
          />
        )}
      </div>
    </div>
  )
}
