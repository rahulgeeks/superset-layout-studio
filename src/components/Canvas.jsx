import { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { useHotkeys } from 'react-hotkeys-hook'
import { useStore, GRID } from '../store/useStore'
import DroppedChart from './DroppedChart'

export default function Canvas({ onExport }) {
  const cards          = useStore((s) => s.cards)
  const selectedCardId = useStore((s) => s.selectedCardId)
  const removeCard     = useStore((s) => s.removeCard)
  const clearCanvas    = useStore((s) => s.clearCanvas)
  const undo           = useStore((s) => s.undo)
  const selectCard     = useStore((s) => s.selectCard)
  const addToast       = useStore((s) => s.addToast)

  const [showGrid, setShowGrid] = useState(true)

  const { setNodeRef, isOver } = useDroppable({ id: 'canvas' })

  useHotkeys('delete,backspace', () => {
    if (selectedCardId) { removeCard(selectedCardId); addToast('Card removed', 'info') }
  }, { preventDefault: true })
  useHotkeys('ctrl+z,meta+z', () => { undo(); addToast('Undo', 'info') }, { preventDefault: true })
  useHotkeys('ctrl+e,meta+e', () => { if (cards.length) onExport?.() }, { preventDefault: true })
  useHotkeys('ctrl+g,meta+g', () => setShowGrid(v => !v), { preventDefault: true })
  useHotkeys('escape', () => selectCard(null))

  return (
    <div style={{ flex: 1, position: 'relative', overflow: 'hidden', height: '100vh' }}>

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        onClick={() => selectCard(null)}
        style={{
          position: 'absolute', inset: 0,
          backgroundImage: showGrid
            ? `linear-gradient(rgba(0,0,0,0.055) 1px, transparent 1px),
               linear-gradient(90deg, rgba(0,0,0,0.055) 1px, transparent 1px)`
            : 'none',
          backgroundSize: `${GRID}px ${GRID}px`,
          backgroundColor: isOver ? '#edf0f8' : '#f4f3f0',
          transition: 'background-color 0.15s',
          overflow: 'auto',
        }}
      >
        {cards.length === 0 && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, pointerEvents: 'none' }}>
            <div style={{ width: 56, height: 56, borderRadius: 14, background: 'rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <i className="ti ti-layout-dashboard" style={{ fontSize: 28, color: '#c0bfb9' }} />
            </div>
            <p style={{ fontSize: 13, color: '#c0bfb9', fontWeight: 500 }}>Drag charts from the panel onto the canvas</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              {[['Del', 'remove selected'], ['Ctrl+Z', 'undo'], ['Ctrl+E', 'export dashboard'], ['Ctrl+G', 'toggle grid']].map(([k, v]) => (
                <span key={k} style={{ fontSize: 10, color: '#d0cfc9', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <kbd style={{ fontSize: 9, padding: '1px 5px', background: 'rgba(0,0,0,0.06)', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 3 }}>{k}</kbd>{v}
                </span>
              ))}
            </div>
          </div>
        )}
        {cards.map((card) => <DroppedChart key={card.id} card={card} />)}
      </div>

      {/* Bottom toolbar — grid / clear / undo only */}
      <div style={{ position: 'absolute', bottom: 14, right: 14, display: 'flex', gap: 6, zIndex: 20 }}>
        <button
          className="btn btn-sm"
          onClick={() => setShowGrid(v => !v)}
          style={{ background: showGrid ? '#E6F1FB' : undefined, color: showGrid ? '#185FA5' : undefined, borderColor: showGrid ? '#B5D4F4' : undefined }}
          title="Toggle grid (Ctrl+G)"
        >
          <i className="ti ti-grid-dots" /> {showGrid ? 'Grid On' : 'Grid Off'}
        </button>
        {cards.length > 0 && (
          <button className="btn btn-sm" onClick={() => { clearCanvas(); addToast('Canvas cleared', 'info') }}>
            <i className="ti ti-trash" /> Clear
          </button>
        )}
        <button className="btn btn-sm" onClick={() => { undo(); addToast('Undo', 'info') }} title="Ctrl+Z">
          <i className="ti ti-arrow-back-up" /> Undo
        </button>
      </div>

      {/* Status bar */}
      {cards.length > 0 && (
        <div style={{ position: 'absolute', bottom: 14, left: 14, fontSize: 10, color: '#a5a49c', background: '#fff', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 99, padding: '3px 10px', zIndex: 20, display: 'flex', gap: 8 }}>
          <span>{cards.length} chart{cards.length !== 1 ? 's' : ''}</span>
          <span style={{ color: '#d0cfc9' }}>·</span>
          <span>grid {GRID}px</span>
          <span style={{ color: '#d0cfc9' }}>·</span>
          <span>drag edges to resize</span>
        </div>
      )}
    </div>
  )
}
