import { useState, useMemo } from 'react'
import { Command } from 'cmdk'
import { useDraggable } from '@dnd-kit/core'
import { useStore } from '../store/useStore'
import { STATIC_CHARTS } from '../api/chartConfig'

const CATS = [
  { key: 'all', label: 'All' },
  { key: 'popular', label: 'Popular' },
  { key: 'time', label: 'Time' },
  { key: 'part', label: 'Part-of' },
  { key: 'comparison', label: 'Compare' },
  { key: 'distribution', label: 'Dist.' },
  { key: 'flow', label: 'Flow' },
  { key: 'geo', label: 'Geo' },
  { key: 'other', label: 'Other' },
]

function DraggableItem({ chart }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `panel-${chart.id ?? chart.slice_name}`,
    data: { chart },
  })

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '6px 8px', borderRadius: 8,
        border: '1px solid rgba(0,0,0,0.07)',
        background: isDragging ? '#eeede8' : '#fff',
        cursor: 'grab', userSelect: 'none',
        opacity: isDragging ? 0.4 : 1,
        transition: 'background 0.12s, opacity 0.12s',
      }}
      onMouseEnter={(e) => { if (!isDragging) e.currentTarget.style.background = '#eeede8' }}
      onMouseLeave={(e) => { if (!isDragging) e.currentTarget.style.background = '#fff' }}
    >
      <div style={{
        width: 28, height: 28, borderRadius: 6,
        background: chart.color || '#EEEDFE',
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}>
        <i className={`ti ${chart.icon || 'ti-chart-bar'}`} style={{ color: chart.ic || '#3C3489', fontSize: 13 }} aria-hidden="true" />
      </div>
      <div style={{ overflow: 'hidden' }}>
        <div style={{ fontSize: 12, color: '#18170f', lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {chart.slice_name || chart.label}
        </div>
        <div style={{ fontSize: 10, color: '#a5a49c' }}>{chart.cat || chart.viz_type || ''}</div>
      </div>
    </div>
  )
}

export default function ChartPanel() {
  const apiCharts    = useStore((s) => s.apiCharts)
  const isConnected  = useStore((s) => s.isConnected)
  const [cat, setCat] = useState('all')
  const [search, setSearch] = useState('')

  const charts = useMemo(() => {
    const source = isConnected && apiCharts.length > 0 ? apiCharts : STATIC_CHARTS
    return source.filter((c) => {
      const name = (c.slice_name || c.label || '').toLowerCase()
      const matchCat  = cat === 'all' || c.cat === cat
      const matchSearch = !search || name.includes(search.toLowerCase()) || (c.viz_type || '').includes(search.toLowerCase())
      return matchCat && matchSearch
    })
  }, [apiCharts, isConnected, cat, search])

  return (
    <aside style={{
      width: 230, minWidth: 230,
      background: '#fff',
      borderRight: '1px solid rgba(0,0,0,0.09)',
      display: 'flex', flexDirection: 'column',
      overflow: 'hidden', height: '100vh',
    }}>
      {/* Header */}
      <div style={{ padding: '10px 10px 8px', borderBottom: '1px solid rgba(0,0,0,0.08)', flexShrink: 0 }}>
        {/* Source badge */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: '#6a6960', letterSpacing: '0.04em', textTransform: 'uppercase' }}>Charts</span>
          <span style={{
            display: 'flex', alignItems: 'center', gap: 4,
            fontSize: 10, padding: '2px 7px', borderRadius: 99,
            ...(isConnected
              ? { background: '#E1F5EE', color: '#085041' }
              : { background: '#eeede8', color: '#a5a49c' }),
          }}>
            <span style={{ width: 5, height: 5, borderRadius: '50%', background: isConnected ? '#1D9E75' : '#a5a49c' }} />
            {isConnected ? `API · ${apiCharts.length}` : `Demo · ${STATIC_CHARTS.length}`}
          </span>
        </div>

        {/* cmdk search */}
        <Command shouldFilter={false}>
          <Command.Input
            value={search}
            onValueChange={setSearch}
            placeholder="Search charts…"
          />
        </Command>

        {/* Category tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginTop: 8 }}>
          {CATS.map((c) => (
            <button
              key={c.key}
              onClick={() => setCat(c.key)}
              style={{
                padding: '3px 7px', fontSize: 10, borderRadius: 99,
                border: '1px solid rgba(0,0,0,0.1)', cursor: 'pointer',
                fontFamily: 'DM Sans, sans-serif',
                background: cat === c.key ? '#f4f3f0' : 'none',
                color: cat === c.key ? '#18170f' : '#6a6960',
                borderColor: cat === c.key ? 'rgba(0,0,0,0.2)' : 'rgba(0,0,0,0.1)',
                fontWeight: cat === c.key ? 500 : 400,
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {charts.length === 0 ? (
          <div style={{ fontSize: 12, color: '#a5a49c', textAlign: 'center', marginTop: 24 }}>
            No charts found
          </div>
        ) : (
          charts.map((chart) => (
            <DraggableItem key={chart.id ?? chart.slice_name} chart={chart} />
          ))
        )}
      </div>

      {/* Footer hint */}
      <div style={{ padding: '8px 10px', borderTop: '1px solid rgba(0,0,0,0.07)', flexShrink: 0 }}>
        <p style={{ fontSize: 10, color: '#c0bfb9', textAlign: 'center' }}>
          Drag charts onto the canvas
        </p>
      </div>
    </aside>
  )
}
