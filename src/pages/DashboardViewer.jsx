import { useState, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import ReactECharts from 'echarts-for-react'
import {
  loginSuperset,
  createApiClient,
  fetchChartByQueryContext,
} from '../api/superset'
import {
  buildLiveEChartsOption,
  buildLiveTableHTML,
  buildLiveBigNumberHTML,
  getDemoOption,
  getDemoHTML,
} from '../api/chartConfig'

// ── Renders one chart from live data or falls back to demo ───────────────────
function ChartRenderer({ entry, liveData, loading, error }) {
  if (loading) return (
    <div style={center}>
      <i className="ti ti-loader-2" style={{ fontSize: 20, color: '#c0bfb9', animation: 'spin 1s linear infinite', display: 'inline-block' }} />
      <span style={{ fontSize: 11, color: '#c0bfb9', marginTop: 6 }}>Fetching data…</span>
    </div>
  )
  if (error) return (
    <div style={{ ...center, padding: 12 }}>
      <i className="ti ti-alert-circle" style={{ fontSize: 20, color: '#D85A30' }} />
      <span style={{ fontSize: 10, color: '#D85A30', textAlign: 'center', lineHeight: 1.5, marginTop: 6 }}>{error}</span>
    </div>
  )
  if (liveData) {
    const draw = entry.draw || entry.viz_type
    if (draw === 'table' || draw === 'pivottable') {
      const html = buildLiveTableHTML(liveData)
      if (html) return <div style={{ width: '100%', height: '100%', overflow: 'auto' }} dangerouslySetInnerHTML={{ __html: html }} />
    }
    if (draw === 'bignumber' || draw === 'bigtrend') {
      const html = buildLiveBigNumberHTML(liveData)
      if (html) return <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }} dangerouslySetInnerHTML={{ __html: html }} />
    }
    const opt = buildLiveEChartsOption(liveData)
    if (opt) return <ReactECharts option={opt} style={{ width: '100%', height: '100%' }} opts={{ renderer: 'canvas' }} notMerge />
  }
  // Demo fallback
  const demoOpt = getDemoOption(entry.draw || entry.viz_type)
  const demoHTML = getDemoHTML(entry.draw || entry.viz_type)
  if (demoOpt) return <ReactECharts option={demoOpt} style={{ width: '100%', height: '100%' }} opts={{ renderer: 'canvas' }} notMerge />
  if (demoHTML) return <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8 }} dangerouslySetInnerHTML={{ __html: demoHTML }} />
  return (
    <div style={center}>
      <i className={`ti ${entry.icon || 'ti-chart-bar'}`} style={{ fontSize: 28, color: '#c0bfb9' }} />
      <span style={{ fontSize: 11, color: '#c0bfb9', marginTop: 6 }}>{entry.viz_type}</span>
    </div>
  )
}
const center = { width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }

// ── Auth form ────────────────────────────────────────────────────────────────
function AuthForm({ suggestedUrl, onAuth, onSkip }) {
  const [url, setUrl]           = useState(suggestedUrl || '')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken]       = useState('')
  const [mode, setMode]         = useState('credentials')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  const submit = async () => {
    setError('')
    const base = url.trim().replace(/\/$/, '')
    if (!base) { setError('Superset URL is required'); return }
    setLoading(true)
    try {
      let tok = token.trim()
      if (mode === 'credentials') {
        if (!username || !password) { setError('Username and password required'); setLoading(false); return }
        tok = await loginSuperset(base, username, password)
      } else {
        if (!tok) { setError('Token is required'); setLoading(false); return }
      }
      onAuth(createApiClient(base, tok))
    } catch (e) { setError(e.message ?? 'Authentication failed') }
    finally { setLoading(false) }
  }

  const inp = { padding: '7px 10px', fontSize: 12, border: '1px solid rgba(0,0,0,0.15)', borderRadius: 7, fontFamily: 'DM Sans,sans-serif', outline: 'none', width: '100%', boxSizing: 'border-box' }

  return (
    <div style={{ background: '#fff', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 14, padding: 24, width: 380, boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <i className="ti ti-plug-connected" style={{ color: '#fff', fontSize: 16 }} />
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>Connect to Superset</div>
          <div style={{ fontSize: 10, color: '#a5a49c' }}>Needed to re-fetch live chart data</div>
        </div>
      </div>

      {/* Mode toggle */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
        {['credentials', 'token'].map(m => (
          <button key={m} onClick={() => setMode(m)} style={{
            flex: 1, padding: '5px 0', fontSize: 11, borderRadius: 6,
            border: '1px solid rgba(0,0,0,0.12)', cursor: 'pointer',
            background: mode === m ? '#2563eb' : 'none',
            color: mode === m ? '#fff' : '#6a6960',
            fontFamily: 'DM Sans,sans-serif', fontWeight: mode === m ? 500 : 400,
          }}>{m === 'credentials' ? 'Username / Password' : 'Bearer Token'}</button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://your-superset.example.com" style={inp} />
        {mode === 'credentials' ? (<>
          <input value={username} onChange={e => setUsername(e.target.value)} placeholder="Username" style={inp} />
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" style={inp} onKeyDown={e => e.key === 'Enter' && submit()} />
        </>) : (
          <textarea value={token} onChange={e => setToken(e.target.value)} placeholder="Paste JWT access token" rows={3}
            style={{ ...inp, fontFamily: 'monospace', fontSize: 11, resize: 'vertical' }} />
        )}
        {error && <div style={{ fontSize: 11, color: '#D85A30', background: '#FFF0EC', padding: '6px 10px', borderRadius: 6 }}>{error}</div>}
        <button onClick={submit} disabled={loading} style={{
          padding: '8px', fontSize: 12, fontWeight: 600, borderRadius: 7, border: 'none',
          background: '#2563eb', color: '#fff', cursor: loading ? 'wait' : 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          fontFamily: 'DM Sans,sans-serif',
        }}>
          {loading
            ? <><i className="ti ti-loader-2" style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }} /> Connecting…</>
            : <><i className="ti ti-plug-connected" /> Connect & Load Charts</>}
        </button>
        <button onClick={onSkip} style={{ background: 'none', border: 'none', fontSize: 11, color: '#a5a49c', cursor: 'pointer', textDecoration: 'underline', fontFamily: 'DM Sans,sans-serif' }}>
          Skip — view layout without live data
        </button>
      </div>
    </div>
  )
}

// ── Main DashboardViewer ─────────────────────────────────────────────────────
export default function DashboardViewer() {
  const [step, setStep]           = useState('input')    // input | auth | view
  const [jsonText, setJsonText]   = useState('')
  const [parseError, setParseError] = useState('')
  const [payload, setPayload]     = useState(null)
  const [chartData, setChartData] = useState({})         // { card_id → { liveData, loading, error } }
  const fileRef = useRef()

  // ── Step 1: parse the pasted/uploaded JSON ──
  const loadJson = () => {
    setParseError('')
    try {
      const p = JSON.parse(jsonText.trim())
      if (!p.charts || !Array.isArray(p.charts)) throw new Error('Missing "charts" array — is this a valid dashboard export?')
      if (!p.charts.length) throw new Error('No charts in this export')
      setPayload(p)
      // Seed chartData: if query_context is present we can re-fetch, else show demo
      const seed = {}
      p.charts.forEach(c => { seed[c.card_id] = { liveData: null, loading: false, error: null } })
      setChartData(seed)
      // If any chart has a query_context we need auth to re-fetch
      const needsApi = p.charts.some(c => c.query_context)
      setStep(needsApi ? 'auth' : 'view')
    } catch (e) { setParseError(e.message) }
  }

  const handleFile = e => {
    const f = e.target.files?.[0]; if (!f) return
    new Promise((res, rej) => { const r = new FileReader(); r.onload = ev => res(ev.target.result); r.onerror = rej; r.readAsText(f) })
      .then(text => { setJsonText(text); setParseError('') })
  }

  // ── Step 2: auth done → fire all queries in parallel ──
  const handleAuth = useCallback(async client => {
    // Mark all as loading
    setChartData(prev => {
      const next = { ...prev }
      payload.charts.forEach(c => { if (c.query_context) next[c.card_id] = { liveData: null, loading: true, error: null } })
      return next
    })
    setStep('view')

    await Promise.allSettled(payload.charts.map(async entry => {
      if (!entry.query_context) return   // no query_context = static/demo chart
      try {
        const raw = await fetchChartByQueryContext(client, entry.query_context)
        // Merge chart metadata into liveData so the renderer can pick viz_type, form_data etc.
        const liveData = {
          ...raw,
          chart_id:  entry.chart_id,
          slice_name: entry.slice_name,
          viz_type:  entry.viz_type,
          draw:      entry.draw,
          form_data: entry.form_data ?? {},
        }
        setChartData(prev => ({ ...prev, [entry.card_id]: { liveData, loading: false, error: null } }))
      } catch (err) {
        setChartData(prev => ({ ...prev, [entry.card_id]: { liveData: null, loading: false, error: err.message ?? 'Failed to load' } }))
      }
    }))
  }, [payload])

  const skipAuth = () => setStep('view')

  const reset = () => { setStep('input'); setPayload(null); setJsonText(''); setChartData({}); setParseError('') }

  // ── Derived counts ──
  const liveCount    = Object.values(chartData).filter(d => d.liveData).length
  const loadingCount = Object.values(chartData).filter(d => d.loading).length
  const errorCount   = Object.values(chartData).filter(d => d.error).length
  const totalCharts  = payload?.charts?.length ?? 0

  return (
    <div style={{ minHeight: '100vh', background: '#f4f3f0', fontFamily: 'DM Sans,sans-serif' }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} * { box-sizing: border-box; }`}</style>

      {/* ── Top bar ── */}
      <header style={{
        height: 48, background: '#fff', borderBottom: '1px solid rgba(0,0,0,0.09)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 16px', position: 'sticky', top: 0, zIndex: 50, gap: 12,
      }}>
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <div style={{ width: 26, height: 26, borderRadius: 7, background: '#18170f', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <i className="ti ti-eye" style={{ color: '#fff', fontSize: 13 }} />
          </div>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#18170f' }}>Dashboard Viewer</span>
          {payload && <span style={{ fontSize: 10, padding: '1px 7px', borderRadius: 99, background: '#EEEDFE', color: '#3C3489', fontWeight: 500 }}>{totalCharts} charts</span>}
        </div>

        {/* Status pills */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {loadingCount > 0 && (
            <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 99, background: '#FFF7E6', color: '#92400e', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 4 }}>
              <i className="ti ti-loader-2" style={{ animation: 'spin 1s linear infinite', display: 'inline-block', fontSize: 10 }} />
              {loadingCount} fetching…
            </span>
          )}
          {loadingCount === 0 && liveCount > 0 && (
            <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 99, background: '#E1F5EE', color: '#0F6E56', fontWeight: 500 }}>
              ✓ {liveCount}/{totalCharts} live
            </span>
          )}
          {errorCount > 0 && (
            <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 99, background: '#FFF0EC', color: '#D85A30', fontWeight: 500 }}>
              {errorCount} failed
            </span>
          )}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          {step === 'view' && (
            <button onClick={reset} style={btnStyle}>
              <i className="ti ti-upload" style={{ fontSize: 12 }} /> Load another
            </button>
          )}
          <Link to="/" style={{ ...btnStyle, textDecoration: 'none' }}>
            <i className="ti ti-pencil" style={{ fontSize: 12 }} /> Back to Builder
          </Link>
        </div>
      </header>

      {/* ── Step: JSON input ── */}
      {step === 'input' && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(100vh - 48px)', padding: 24, gap: 20 }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#18170f', marginBottom: 6 }}>Load Dashboard JSON</div>
            <div style={{ fontSize: 13, color: '#6a6960' }}>Paste or upload the JSON exported from the Canvas Builder</div>
          </div>

          <div style={{ width: '100%', maxWidth: 700, background: '#fff', border: '1px solid rgba(0,0,0,0.1)', borderRadius: 14, overflow: 'hidden', boxShadow: '0 2px 16px rgba(0,0,0,0.06)' }}>
            {/* Toolbar */}
            <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(0,0,0,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fafaf8' }}>
              <span style={{ fontSize: 11, fontWeight: 500, color: '#6a6960', display: 'flex', alignItems: 'center', gap: 6 }}>
                <i className="ti ti-file-code" style={{ fontSize: 13 }} /> dashboard-export.json
              </span>
              <button onClick={() => fileRef.current?.click()} style={{ ...btnStyle, fontSize: 11 }}>
                <i className="ti ti-upload" style={{ fontSize: 12 }} /> Upload .json file
              </button>
              <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleFile} style={{ display: 'none' }} />
            </div>

            {/* Textarea */}
            <textarea
              value={jsonText}
              onChange={e => { setJsonText(e.target.value); setParseError('') }}
              placeholder={'{\n  "version": "3.0",\n  "superset_url": "https://...",\n  "canvas_width": 1400,\n  "canvas_height": 900,\n  "charts": [\n    {\n      "card_id": "card-...",\n      "slice_name": "Revenue by Month",\n      "viz_type": "echarts_timeseries_bar",\n      "query_context": { ... },\n      "layout": { "x": 20, "y": 20, "w": 600, "h": 300 }\n    }\n  ]\n}'}
              rows={16}
              style={{
                width: '100%', padding: '14px 16px', fontSize: 11,
                fontFamily: 'Courier New, monospace', border: 'none', outline: 'none',
                resize: 'vertical', color: '#1e293b', background: '#fafaf8',
                lineHeight: 1.7,
              }}
            />

            {/* Error */}
            {parseError && (
              <div style={{ padding: '8px 14px', background: '#FFF0EC', borderTop: '1px solid #fecaca', fontSize: 11, color: '#D85A30', display: 'flex', alignItems: 'center', gap: 6 }}>
                <i className="ti ti-alert-circle" /> {parseError}
              </div>
            )}

            {/* Footer */}
            <div style={{ padding: '10px 14px', borderTop: '1px solid rgba(0,0,0,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff' }}>
              <span style={{ fontSize: 10, color: '#c0bfb9' }}>{jsonText.length ? `${jsonText.length.toLocaleString()} chars` : 'Paste JSON or upload a file'}</span>
              <button
                onClick={loadJson}
                disabled={!jsonText.trim()}
                style={{
                  padding: '7px 18px', fontSize: 12, fontWeight: 600, borderRadius: 7, border: 'none',
                  background: jsonText.trim() ? '#2563eb' : '#e5e7eb',
                  color: jsonText.trim() ? '#fff' : '#9ca3af',
                  cursor: jsonText.trim() ? 'pointer' : 'default',
                  display: 'flex', alignItems: 'center', gap: 6,
                  fontFamily: 'DM Sans,sans-serif',
                }}
              >
                <i className="ti ti-arrow-right" /> Load Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Step: Auth ── */}
      {step === 'auth' && payload && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(100vh - 48px)', padding: 24, gap: 16 }}>
          <div style={{ textAlign: 'center', maxWidth: 460 }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#18170f', marginBottom: 6 }}>Authenticate to Fetch Live Data</div>
            <div style={{ fontSize: 12, color: '#6a6960', lineHeight: 1.6 }}>
              This dashboard has <strong>{payload.charts.filter(c => c.query_context).length}</strong> charts with saved query contexts.
              Connect to <strong>{payload.superset_url || 'your Superset instance'}</strong> to re-run the same queries and get fresh data.
            </div>
          </div>
          <AuthForm suggestedUrl={payload.superset_url} onAuth={handleAuth} onSkip={skipAuth} />
          {/* Show what queries will be called */}
          <div style={{ width: '100%', maxWidth: 500, background: '#fff', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{ padding: '8px 12px', background: '#f4f3f0', borderBottom: '1px solid rgba(0,0,0,0.07)', fontSize: 11, fontWeight: 600, color: '#6a6960' }}>
              Queries that will be re-executed on connect
            </div>
            <div style={{ maxHeight: 200, overflowY: 'auto' }}>
              {payload.charts.map(c => (
                <div key={c.card_id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px', borderBottom: '1px solid rgba(0,0,0,0.05)', fontSize: 11 }}>
                  <div style={{ width: 16, height: 16, borderRadius: 4, background: c.color || '#EEEDFE', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <i className={`ti ${c.icon || 'ti-chart-bar'}`} style={{ color: c.ic || '#3C3489', fontSize: 9 }} />
                  </div>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#18170f' }}>{c.slice_name}</span>
                  {c.query_context
                    ? <span style={{ fontSize: 9, padding: '1px 5px', borderRadius: 3, background: '#E1F5EE', color: '#0F6E56', fontWeight: 500, flexShrink: 0 }}>POST /api/v1/chart/data</span>
                    : <span style={{ fontSize: 9, padding: '1px 5px', borderRadius: 3, background: '#eeede8', color: '#a5a49c', flexShrink: 0 }}>no query — demo</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Step: View — exact canvas layout ── */}
      {step === 'view' && payload && (
        <div style={{ padding: 24, overflowX: 'auto' }}>
          {/* Canvas shell — same pixel dimensions as builder */}
          <div style={{
            position: 'relative',
            width:  payload.canvas_width  || 1400,
            height: payload.canvas_height || 800,
            margin: '0 auto',
            backgroundImage: `
              linear-gradient(rgba(0,0,0,0.04) 1px, transparent 1px),
              linear-gradient(90deg, rgba(0,0,0,0.04) 1px, transparent 1px)`,
            backgroundSize: `${payload.grid_px || 20}px ${payload.grid_px || 20}px`,
            backgroundColor: '#f4f3f0',
            borderRadius: 12,
            boxShadow: '0 2px 20px rgba(0,0,0,0.07)',
            flexShrink: 0,
          }}>
            {payload.charts.map(entry => {
              const state = chartData[entry.card_id] ?? { liveData: null, loading: false, error: null }
              const { x, y, w, h } = entry.layout
              return (
                <div key={entry.card_id} style={{ position: 'absolute', left: x, top: y, width: w, height: h }}>
                  <div style={{
                    width: '100%', height: '100%',
                    background: '#fff',
                    border: '1px solid rgba(0,0,0,0.1)',
                    borderRadius: 12,
                    display: 'flex', flexDirection: 'column',
                    boxShadow: '0 1px 6px rgba(0,0,0,0.07)',
                    overflow: 'hidden',
                  }}>
                    {/* Card header */}
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: 6,
                      padding: '6px 10px', borderBottom: '1px solid rgba(0,0,0,0.07)',
                      background: '#fafaf8', flexShrink: 0, minHeight: 34,
                    }}>
                      <div style={{ width: 18, height: 18, borderRadius: 4, background: entry.color || '#EEEDFE', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <i className={`ti ${entry.icon || 'ti-chart-bar'}`} style={{ color: entry.ic || '#3C3489', fontSize: 10 }} />
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 500, color: '#18170f', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {entry.slice_name}
                      </span>
                      {typeof entry.chart_id === 'number' && (
                        <span style={{ fontSize: 9, color: '#a5a49c', background: '#eeede8', padding: '1px 4px', borderRadius: 3, flexShrink: 0 }}>#{entry.chart_id}</span>
                      )}
                      {state.loading && <i className="ti ti-loader-2" style={{ fontSize: 11, color: '#2563eb', animation: 'spin 1s linear infinite', display: 'inline-block', flexShrink: 0 }} />}
                      {state.liveData && !state.loading && <span style={{ fontSize: 9, color: '#0F6E56', background: '#E1F5EE', padding: '1px 5px', borderRadius: 3, flexShrink: 0, fontWeight: 500 }}>live</span>}
                      {state.error && <i className="ti ti-alert-circle" style={{ fontSize: 11, color: '#D85A30', flexShrink: 0 }} />}
                    </div>
                    {/* Chart area */}
                    <div style={{ flex: 1, overflow: 'hidden', minHeight: 0, position: 'relative' }}>
                      <ChartRenderer entry={entry} liveData={state.liveData} loading={state.loading} error={state.error} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Footer meta */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 16, flexWrap: 'wrap', marginTop: 16, fontSize: 11, color: '#a5a49c' }}>
            <span>Exported {new Date(payload.exported_at).toLocaleString()}</span>
            <span>·</span>
            <span>{payload.canvas_width} × {payload.canvas_height} px</span>
            <span>·</span>
            <span>{totalCharts} chart{totalCharts !== 1 ? 's' : ''}</span>
            {liveCount > 0 && <><span>·</span><span style={{ color: '#0F6E56' }}>{liveCount} live</span></>}
            {payload.superset_url && <><span>·</span><span>{payload.superset_url}</span></>}
          </div>
        </div>
      )}
    </div>
  )
}

const btnStyle = {
  display: 'flex', alignItems: 'center', gap: 5,
  padding: '5px 10px', fontSize: 11, borderRadius: 6,
  border: '1px solid rgba(0,0,0,0.12)', background: 'none',
  cursor: 'pointer', color: '#6a6960', fontFamily: 'DM Sans,sans-serif',
  fontWeight: 400, textDecoration: 'none',
}
