import { memo, useState, useEffect, useCallback, useRef } from 'react'
import { useDraggable } from '@dnd-kit/core'
import ReactECharts from 'echarts-for-react'
import { useStore } from '../store/useStore'
import { fetchChartLiveData } from '../api/superset'
import {
  buildLiveEChartsOption,
  buildLiveTableHTML,
  buildLiveBigNumberHTML,
  getDemoOption,
  getDemoHTML,
} from '../api/chartConfig'

// ─────────────────────────────────────────────────────────────────────────────
// Custom resize hook — pure pointer events, no library needed
// handles: 'e' | 'w' | 's' | 'n' | 'se' | 'sw' | 'ne' | 'nw'
// ─────────────────────────────────────────────────────────────────────────────
function useResize({ cardId, x, y, w, h, onResizeStart, onResizeEnd }) {
  const resizeCard  = useStore((s) => s.resizeCard)
  const moveCard    = useStore((s) => s.moveCard)
  const stateRef    = useRef(null)

  const startResize = useCallback((e, handle) => {
    // Block dnd-kit and any bubbling
    e.stopPropagation()
    e.preventDefault()

    onResizeStart?.()

    stateRef.current = {
      handle,
      startX:  e.clientX,
      startY:  e.clientY,
      origW:   w,
      origH:   h,
      origX:   x,
      origY:   y,
    }

    const SNAP = 20
    const snap = (v) => Math.round(v / SNAP) * SNAP
    const MIN_W = 160, MIN_H = 120

    const onMove = (ev) => {
      const s = stateRef.current
      if (!s) return
      const dx = ev.clientX - s.startX
      const dy = ev.clientY - s.startY

      let nw = s.origW, nh = s.origH, nx = s.origX, ny = s.origY

      if (handle.includes('e'))  nw = Math.max(MIN_W, snap(s.origW + dx))
      if (handle.includes('s'))  nh = Math.max(MIN_H, snap(s.origH + dy))
      if (handle.includes('w')) {
        const raw = Math.min(s.origX + s.origW - MIN_W, snap(s.origX + dx))
        nx = Math.max(0, raw)
        nw = s.origX + s.origW - nx
      }
      if (handle.includes('n')) {
        const raw = Math.min(s.origY + s.origH - MIN_H, snap(s.origY + dy))
        ny = Math.max(0, raw)
        nh = s.origY + s.origH - ny
      }

      resizeCard(cardId, nw, nh)
      if (handle.includes('w') || handle.includes('n')) {
        moveCard(cardId, nx, ny)
      }
    }

    const onUp = () => {
      stateRef.current = null
      onResizeEnd?.()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup',   onUp)
  }, [cardId, x, y, w, h, resizeCard, moveCard, onResizeStart, onResizeEnd])

  return startResize
}

// ─────────────────────────────────────────────────────────────────────────────
// Resize handles rendered around the card
// ─────────────────────────────────────────────────────────────────────────────
function ResizeHandles({ cardId, x, y, w, h, onResizeStart, onResizeEnd }) {
  const startResize = useResize({ cardId, x, y, w, h, onResizeStart, onResizeEnd })

  // Each handle: [name, style, cursor]
  const handles = [
    // Edges
    ['n',  { top:-4,    left:'50%', transform:'translateX(-50%)', width:40,  height:8,  cursor:'n-resize'  }],
    ['s',  { bottom:-4, left:'50%', transform:'translateX(-50%)', width:40,  height:8,  cursor:'s-resize'  }],
    ['e',  { right:-4,  top:'50%',  transform:'translateY(-50%)', width:8,   height:40, cursor:'e-resize'  }],
    ['w',  { left:-4,   top:'50%',  transform:'translateY(-50%)', width:8,   height:40, cursor:'w-resize'  }],
    // Corners
    ['nw', { top:-5,    left:-5,    width:14, height:14, cursor:'nw-resize', borderRadius:'50%' }],
    ['ne', { top:-5,    right:-5,   width:14, height:14, cursor:'ne-resize', borderRadius:'50%' }],
    ['sw', { bottom:-5, left:-5,    width:14, height:14, cursor:'sw-resize', borderRadius:'50%' }],
    ['se', { bottom:-5, right:-5,   width:14, height:14, cursor:'se-resize', borderRadius:'50%' }],
  ]

  return (
    <>
      {handles.map(([name, style]) => {
        const isCorner = name.length === 2
        return (
          <div
            key={name}
            className="rh"
            data-no-dnd="true"
            style={{
              position: 'absolute',
              zIndex: 30,
              ...style,
              background: isCorner ? '#2563eb' : 'rgba(37,99,235,0.3)',
              border: isCorner ? '2px solid #fff' : '1.5px solid rgba(37,99,235,0.6)',
              borderRadius: isCorner ? '50%' : 4,
              boxShadow: isCorner ? '0 1px 5px rgba(37,99,235,0.45)' : undefined,
              opacity: 0,
              transition: 'opacity 0.15s',
              touchAction: 'none',
            }}
            onPointerDown={(e) => startResize(e, name)}
          />
        )
      })}
    </>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Chart preview
// ─────────────────────────────────────────────────────────────────────────────
function ChartPreview({ card }) {
  const { chart, liveData, loading, error } = card

  if (loading) return (
    <div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:8}}>
      <i className="ti ti-loader-2" style={{fontSize:22,color:'#c0bfb9',animation:'spin 1s linear infinite',display:'inline-block'}} />
      <span style={{fontSize:11,color:'#c0bfb9'}}>Loading data…</span>
    </div>
  )

  if (error) return (
    <div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:6,padding:12}}>
      <i className="ti ti-alert-circle" style={{fontSize:22,color:'#D85A30'}} />
      <span style={{fontSize:10,color:'#D85A30',textAlign:'center',lineHeight:1.5}}>{error}</span>
    </div>
  )

  if (liveData) {
    const draw = chart.draw
    if (draw === 'table' || draw === 'pivottable') {
      const html = buildLiveTableHTML(liveData)
      if (html) return <div style={{width:'100%',height:'100%'}} dangerouslySetInnerHTML={{__html:html}} />
    }
    if (draw === 'bignumber' || draw === 'bigtrend') {
      const html = buildLiveBigNumberHTML(liveData)
      if (html) return <div style={{width:'100%',height:'100%',display:'flex',alignItems:'center',justifyContent:'center'}} dangerouslySetInnerHTML={{__html:html}} />
    }
    const opt = buildLiveEChartsOption(liveData)
    if (opt) return <ReactECharts option={opt} style={{width:'100%',height:'100%'}} opts={{renderer:'canvas'}} notMerge />
  }

  const demoOpt  = getDemoOption(chart.draw)
  const demoHTML = getDemoHTML(chart.draw)
  if (demoOpt)  return <ReactECharts option={demoOpt} style={{width:'100%',height:'100%'}} opts={{renderer:'canvas'}} notMerge />
  if (demoHTML) return <div style={{width:'100%',height:'100%',display:'flex',alignItems:'center',justifyContent:'center',padding:8}} dangerouslySetInnerHTML={{__html:demoHTML}} />

  return (
    <div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:6}}>
      <i className={`ti ${chart.icon||'ti-chart-bar'}`} style={{fontSize:28,color:'#c0bfb9'}} />
      <span style={{fontSize:11,color:'#c0bfb9'}}>{chart.viz_type||chart.draw}</span>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Card
// ─────────────────────────────────────────────────────────────────────────────
const DroppedChart = memo(function DroppedChart({ card }) {
  const removeCard      = useStore((s) => s.removeCard)
  const selectCard      = useStore((s) => s.selectCard)
  const pushHistory     = useStore((s) => s.pushHistory)
  const selectedCardId  = useStore((s) => s.selectedCardId)
  const connection      = useStore((s) => s.connection)
  const isConnected     = useStore((s) => s.isConnected)
  const setCardLiveData = useStore((s) => s.setCardLiveData)
  const setCardLoading  = useStore((s) => s.setCardLoading)
  const setCardError    = useStore((s) => s.setCardError)

  const isSelected   = selectedCardId === card.id
  const [isResizing, setIsResizing] = useState(false)
  const fetchedRef   = useRef(false)

  const isRealChart = isConnected && connection?.client && typeof card.chart.id === 'number'

  useEffect(() => {
    if (!isRealChart || card.liveData || card.loading) return
    if (fetchedRef.current) return
    fetchedRef.current = true

    let cancelled = false
    ;(async () => {
      setCardLoading(card.id, true)
      try {
        const data = await fetchChartLiveData(connection.client, card.chart.id)
        if (!cancelled) setCardLiveData(card.id, data)
      } catch (err) {
        if (!cancelled) setCardError(card.id, err.message ?? 'Failed to load')
      }
    })()
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id])

  const handleRefresh = useCallback(async () => {
    if (!isRealChart) return
    setCardLoading(card.id, true)
    try {
      const data = await fetchChartLiveData(connection.client, card.chart.id)
      setCardLiveData(card.id, data)
    } catch (err) {
      setCardError(card.id, err.message ?? 'Failed to refresh')
    }
  }, [card.id, card.chart.id, isRealChart, connection, setCardLiveData, setCardLoading, setCardError])

  const { attributes, listeners, setNodeRef, isDragging, transform } = useDraggable({
    id: card.id,
    data: { cardId: card.id },
    disabled: isResizing,
  })

  return (
    <div
      ref={setNodeRef}
      className="dropped-card"
      style={{
        position: 'absolute',
        left: card.x,
        top:  card.y,
        width:  card.w,
        height: card.h,
        transform: transform ? `translate(${transform.x}px,${transform.y}px)` : undefined,
        zIndex: isDragging ? 100 : isSelected ? 10 : 1,
        opacity: isDragging ? 0.82 : 1,
        transition: isDragging ? 'none' : 'box-shadow 0.15s',
      }}
      onClick={(e) => { e.stopPropagation(); selectCard(card.id) }}
    >
      {/* ── Resize handles — shown on card hover ── */}
      <ResizeHandles
        cardId={card.id}
        x={card.x} y={card.y} w={card.w} h={card.h}
        onResizeStart={() => { pushHistory(); setIsResizing(true) }}
        onResizeEnd={() => setIsResizing(false)}
      />

      {/* ── Card shell ── */}
      <div style={{
        width:'100%', height:'100%',
        background:'#fff',
        border: isSelected ? '2px solid #2563eb' : '1px solid rgba(0,0,0,0.1)',
        borderRadius: 12,
        display:'flex', flexDirection:'column',
        boxShadow: isSelected
          ? '0 0 0 3px rgba(37,99,235,0.12)'
          : '0 1px 6px rgba(0,0,0,0.07)',
        overflow: 'hidden',
        touchAction: 'none',
      }}>

        {/* Header / drag handle */}
        <div
          {...listeners}
          {...attributes}
          style={{
            display:'flex', alignItems:'center', justifyContent:'space-between',
            padding:'6px 8px',
            borderBottom:'1px solid rgba(0,0,0,0.07)',
            background:'#fafaf8',
            cursor: isDragging ? 'grabbing' : 'grab',
            flexShrink:0, userSelect:'none', touchAction:'none', minHeight:34,
          }}
        >
          <div style={{display:'flex',alignItems:'center',gap:5,overflow:'hidden',flex:1,minWidth:0}}>
            <div style={{width:18,height:18,borderRadius:4,background:card.chart.color||'#EEEDFE',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
              <i className={`ti ${card.chart.icon||'ti-chart-bar'}`} style={{color:card.chart.ic||'#3C3489',fontSize:10}} />
            </div>
            <span style={{fontSize:11,fontWeight:500,color:'#18170f',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
              {card.chart.slice_name}
            </span>
            {typeof card.chart.id === 'number' && (
              <span style={{fontSize:9,color:'#a5a49c',background:'#eeede8',padding:'1px 4px',borderRadius:3,flexShrink:0}}>#{card.chart.id}</span>
            )}
            {card.liveData && !card.loading && (
              <span style={{fontSize:9,color:'#0F6E56',background:'#E1F5EE',padding:'1px 5px',borderRadius:3,flexShrink:0,fontWeight:500}}>live</span>
            )}
            {card.loading && (
              <i className="ti ti-loader-2" style={{fontSize:11,color:'#2563eb',animation:'spin 1s linear infinite',display:'inline-block',flexShrink:0}} />
            )}
          </div>

          <div style={{display:'flex',alignItems:'center',gap:2,flexShrink:0,marginLeft:4}}>
            {isRealChart && (
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); handleRefresh() }}
                title="Refresh data"
                style={{width:20,height:20,border:'none',background:'none',borderRadius:4,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',color:'#a5a49c',fontSize:12}}
              >
                <i className="ti ti-refresh" />
              </button>
            )}
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); removeCard(card.id) }}
              title="Remove"
              style={{width:20,height:20,border:'none',background:'none',borderRadius:4,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',color:'#a5a49c',fontSize:12}}
            >
              <i className="ti ti-x" />
            </button>
          </div>
        </div>

        {/* Chart area */}
        <div style={{flex:1,overflow:'hidden',minHeight:0,position:'relative'}}>
          <ChartPreview card={card} />
        </div>

        {/* Footer */}
        {isSelected && (
          <div style={{padding:'2px 8px',borderTop:'1px solid rgba(0,0,0,0.06)',background:'#fafaf8',flexShrink:0,display:'flex',gap:10,alignItems:'center'}}>
            <span style={{fontSize:9,color:'#c0bfb9'}}>{card.w}×{card.h}px</span>
            <span style={{fontSize:9,color:'#c0bfb9'}}>col {Math.round(card.x/20)} · row {Math.round(card.y/20)}</span>
            <span style={{fontSize:9,color:'#c0bfb9'}}>{Math.round(card.w/20)}×{Math.round(card.h/20)} cells</span>
            {card.liveData && <span style={{fontSize:9,color:'#c0bfb9'}}>{card.liveData.rowcount} rows</span>}
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg) } }
        .dropped-card:hover .rh { opacity: 1 !important; }
        .dropped-card .rh:hover { opacity: 1 !important; filter: brightness(1.2); }
      `}</style>
    </div>
  )
})

export default DroppedChart
