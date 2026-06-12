import { useState } from 'react'
import { saveAs } from 'file-saver'
import { buildExportPayload } from '../api/superset'
import { useStore, GRID } from '../store/useStore'

export default function ExportModal({ onClose }) {
  const cards      = useStore((s) => s.cards)
  const connection = useStore((s) => s.connection)
  const addToast   = useStore((s) => s.addToast)
  const [tab, setTab] = useState('table')

  const payload = buildExportPayload(cards, GRID, connection)
  const json    = JSON.stringify(payload, null, 2)

  const copy     = () => { navigator.clipboard.writeText(json); addToast('Copied to clipboard!','success') }
  const download = () => {
    saveAs(new Blob([json],{type:'application/json'}), `dashboard-export-${Date.now()}.json`)
    addToast('Dashboard JSON downloaded','success')
  }

  const canvasW = payload.canvas_width
  const canvasH = payload.canvas_height
  const liveCount = cards.filter(c=>c.liveData).length

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e)=>e.stopPropagation()}
        style={{width:780,maxWidth:'96vw',maxHeight:'90vh',display:'flex',flexDirection:'column'}}>

        {/* Header */}
        <div className="modal-header">
          <span style={{display:'flex',alignItems:'center',gap:8,fontSize:14,fontWeight:600}}>
            <i className="ti ti-package-export" style={{fontSize:17,color:'#2563eb'}} />
            Export Dashboard
          </span>
          <button className="btn btn-icon" onClick={onClose}><i className="ti ti-x" style={{fontSize:15}} /></button>
        </div>

        {/* Stats banner */}
        <div style={{padding:'10px 20px',background:'linear-gradient(135deg,#eff6ff,#f0fdf4)',borderBottom:'1px solid var(--border)',display:'flex',gap:20,flexWrap:'wrap',alignItems:'center'}}>
          {[
            ['ti-layout-dashboard', `${cards.length} chart${cards.length!==1?'s':''}`, '#185FA5'],
            ['ti-ruler-2',          `${canvasW} × ${canvasH} px canvas`, '#3B6D11'],
            ['ti-grid-dots',        `${GRID}px grid`, '#6a6960'],
            ['ti-database',         `${liveCount} with live data`, liveCount?'#0F6E56':'#a5a49c'],
            ['ti-file-code',        `${json.length.toLocaleString()} chars`, '#6a6960'],
          ].map(([icon,text,color])=>(
            <span key={text} style={{display:'flex',alignItems:'center',gap:5,fontSize:11,color,fontWeight:500}}>
              <i className={`ti ${icon}`} style={{fontSize:13}} />{text}
            </span>
          ))}
        </div>

        {/* Info note */}
        <div style={{padding:'8px 20px',background:'#fffbeb',borderBottom:'1px solid #fde68a',display:'flex',alignItems:'center',gap:7}}>
          <i className="ti ti-info-circle" style={{fontSize:13,color:'#92400e',flexShrink:0}} />
          <span style={{fontSize:11,color:'#78350f',lineHeight:1.5}}>
            This JSON contains the complete dashboard layout — chart IDs, pixel positions, sizes, grid coordinates, datasource info, and form_data — enough for another system to reconstruct the exact same canvas.
          </span>
        </div>

        {/* Tabs */}
        <div style={{display:'flex',borderBottom:'1px solid var(--border)',background:'#fff',flexShrink:0}}>
          {[['table','ti-table-column','Layout Table'],['json','ti-braces','Full JSON Payload']].map(([id,icon,label])=>(
            <button key={id} onClick={()=>setTab(id)} style={{
              padding:'9px 18px',border:'none',
              borderBottom:`2px solid ${tab===id?'#2563eb':'transparent'}`,
              background:'none',fontSize:12,fontWeight:tab===id?600:400,
              color:tab===id?'#2563eb':'#6a6960',cursor:'pointer',
              display:'flex',alignItems:'center',gap:5,fontFamily:'DM Sans,sans-serif',
            }}>
              <i className={`ti ${icon}`} style={{fontSize:13}} />{label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={{flex:1,overflowY:'auto',minHeight:0}}>
          {tab === 'table' ? (
            <table style={{width:'100%',borderCollapse:'collapse',fontSize:11}}>
              <thead>
                <tr style={{background:'#f4f3f0',position:'sticky',top:0,zIndex:1}}>
                  {['#','Name','Viz Type','Chart ID','Datasource','x (px)','y (px)','w (px)','h (px)','col','row','col_span','row_span','Live Rows'].map(h=>(
                    <th key={h} style={{padding:'6px 8px',border:'1px solid rgba(0,0,0,.08)',color:'#6a6960',fontWeight:500,textAlign:'left',whiteSpace:'nowrap'}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {payload.charts.map((c,i)=>(
                  <tr key={c.card_id} style={{background:i%2?'#fafaf8':'#fff'}}>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',color:'#a5a49c'}}>{i+1}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',fontWeight:500,maxWidth:160,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{c.slice_name}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',fontFamily:'monospace',fontSize:10,color:'#6a6960'}}>{c.viz_type}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',color:'#6a6960'}}>{c.chart_id??'—'}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',color:'#6a6960',maxWidth:120,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{c.datasource_name??'—'}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',fontFamily:'monospace',fontSize:10,background:'rgba(251,191,36,0.07)'}}>{c.layout.x}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',fontFamily:'monospace',fontSize:10,background:'rgba(251,191,36,0.07)'}}>{c.layout.y}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',fontFamily:'monospace',fontSize:10,background:'rgba(251,191,36,0.07)',fontWeight:600}}>{c.layout.w}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',fontFamily:'monospace',fontSize:10,background:'rgba(251,191,36,0.07)',fontWeight:600}}>{c.layout.h}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',fontFamily:'monospace',fontSize:10,background:'rgba(37,99,235,0.05)'}}>{c.grid.col}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',fontFamily:'monospace',fontSize:10,background:'rgba(37,99,235,0.05)'}}>{c.grid.row}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',fontFamily:'monospace',fontSize:10,background:'rgba(29,158,117,0.06)',fontWeight:600}}>{c.grid.col_span}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',fontFamily:'monospace',fontSize:10,background:'rgba(29,158,117,0.06)',fontWeight:600}}>{c.grid.row_span}</td>
                    <td style={{padding:'5px 8px',border:'1px solid rgba(0,0,0,.06)',color:c.live_data_snapshot?'#0F6E56':'#a5a49c',fontWeight:c.live_data_snapshot?600:400}}>
                      {c.live_data_snapshot?.rowcount??'—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <pre style={{margin:0,padding:16,fontSize:11,fontFamily:'Courier New,monospace',color:'#1e293b',background:'#f8fafc',lineHeight:1.7,whiteSpace:'pre-wrap',wordBreak:'break-word'}}>
              {json}
            </pre>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer" style={{gap:8}}>
          <span style={{flex:1,fontSize:11,color:'#a5a49c'}}>{json.length.toLocaleString()} chars · {cards.length} charts</span>
          <button className="btn" onClick={onClose}>Close</button>
          <button className="btn" onClick={copy}>
            <i className="ti ti-copy" /> Copy JSON
          </button>
          <button className="btn btn-primary" onClick={download} style={{fontWeight:600}}>
            <i className="ti ti-download" /> Download dashboard.json
          </button>
        </div>
      </div>
    </div>
  )
}
