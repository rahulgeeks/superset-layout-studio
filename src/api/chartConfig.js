// chartConfig.js
// Two modes:
//   1. buildLiveEChartsOption(liveData)  — uses real rows from Superset API
//   2. getDemoOption(draw) / getDemoHTML(draw) — static fallback for demo mode

const C = ['#2563eb','#1D9E75','#D85A30','#BA7517','#D4537E','#639922']
const DL = ['Jan','Feb','Mar','Apr','May','Jun']
const DV = [44,62,38,78,55,70]
const GRID_BASE = {
  animation:false,
  grid:{top:10,right:10,bottom:28,left:42,containLabel:true},
  xAxis:{type:'category',data:DL,axisLabel:{fontSize:9},axisLine:{lineStyle:{color:'#c0bfb9'}}},
  yAxis:{type:'value',axisLabel:{fontSize:9},splitLine:{lineStyle:{color:'#eeede8'}}},
}

// ── 1. Live data → ECharts option ─────────────────────────────────────────────

export function buildLiveEChartsOption(liveData) {
  if (!liveData?.rows?.length) return null
  const { rows, columns, viz_type, form_data: fd = {} } = liveData

  // Resolve dimension col (x-axis / category)
  const dimCol =
    fd.x_axis ||
    fd.granularity_sqla ||
    (Array.isArray(fd.groupby) && fd.groupby[0]) ||
    (Array.isArray(fd.columns) && fd.columns[0]) ||
    columns[0]

  // Resolve metric col (y-axis / value)
  const rawMetric = Array.isArray(fd.metrics) ? fd.metrics[0] : fd.metric ?? fd.metrics
  const metricCol =
    (typeof rawMetric === 'string' ? rawMetric : rawMetric?.label ?? rawMetric?.column?.column_name) ??
    columns[1] ?? columns[0]

  const labels = rows.map((r) => {
    const v = r[dimCol]; return v == null ? '' : String(v)
  })
  const vals = rows.map((r) => {
    const v = r[metricCol]; return v == null ? 0 : Number(v)
  })

  const xAxis = { type:'category', data:labels, axisLabel:{fontSize:9,rotate:labels.length>10?30:0}, axisLine:{lineStyle:{color:'#c0bfb9'}} }
  const yAxis = { type:'value', axisLabel:{fontSize:9}, splitLine:{lineStyle:{color:'#eeede8'}} }
  const grid  = { top:10, right:10, bottom:32, left:42, containLabel:true }
  const tip   = { trigger:'axis', textStyle:{fontSize:11} }

  const draw = mapDraw(viz_type)

  switch (draw) {
    case 'bar':
      return { animation:false, grid, xAxis, yAxis, tooltip:tip,
        series:[{type:'bar', data:vals, itemStyle:{color:(p)=>C[p.dataIndex%C.length], borderRadius:[3,3,0,0]}, barMaxWidth:40}] }

    case 'line':
      return { animation:false, grid, xAxis, yAxis, tooltip:tip,
        series:[{type:'line', data:vals, smooth:true, lineStyle:{color:C[0],width:2}, itemStyle:{color:C[0]}, symbolSize:5}] }

    case 'area':
      return { animation:false, grid, xAxis, yAxis, tooltip:tip,
        series:[{type:'line', data:vals, smooth:true, areaStyle:{color:'rgba(37,99,235,0.12)'}, lineStyle:{color:C[0],width:2}, itemStyle:{color:C[0]}, symbolSize:4}] }

    case 'pie':
    case 'donut': {
      const pieRows = rows.map((r,i) => ({ name:String(r[dimCol]??`Item ${i+1}`), value:Number(r[metricCol]??0) }))
      return { animation:false, tooltip:{trigger:'item',textStyle:{fontSize:11}},
        series:[{ type:'pie', radius: draw==='donut'?['42%','68%']:['0%','65%'], center:['50%','50%'],
          data:pieRows, itemStyle:{color:(p)=>C[p.dataIndex%C.length]}, label:{show:pieRows.length<=8,fontSize:9} }] }
    }

    case 'scatter': {
      const mx = typeof (Array.isArray(fd.metrics)?fd.metrics[0]:null)==='string'
        ? (Array.isArray(fd.metrics)?fd.metrics[0]:null) : null
      const my = typeof (Array.isArray(fd.metrics)?fd.metrics[1]:null)==='string'
        ? (Array.isArray(fd.metrics)?fd.metrics[1]:null) : null
      const pts = rows.map((r) => [Number(r[mx??columns[1]]??0), Number(r[my??columns[2]]??0)])
      return { animation:false, grid, tooltip:{trigger:'item',textStyle:{fontSize:11}},
        xAxis:{type:'value',axisLabel:{fontSize:9},splitLine:{lineStyle:{color:'#eeede8'}}},
        yAxis:{type:'value',axisLabel:{fontSize:9},splitLine:{lineStyle:{color:'#eeede8'}}},
        series:[{type:'scatter', data:pts, itemStyle:{color:C[0],opacity:0.65}, symbolSize:8}] }
    }

    default:
      // Generic bar fallback with real data
      if (vals.length) return { animation:false, grid, xAxis, yAxis, tooltip:tip,
        series:[{type:'bar', data:vals, itemStyle:{color:(p)=>C[p.dataIndex%C.length], borderRadius:[3,3,0,0]}, barMaxWidth:40}] }
      return null
  }
}

// Build live table HTML from real rows
export function buildLiveTableHTML(liveData) {
  if (!liveData?.rows?.length) return null
  const { rows, columns } = liveData
  const cols = columns.slice(0, 7)
  const disp = rows.slice(0, 30)
  return `<div style="width:100%;height:100%;overflow:auto">
    <table style="font-size:10px;width:100%;border-collapse:collapse;white-space:nowrap">
      <thead><tr style="background:#eeede8;position:sticky;top:0;z-index:1">
        ${cols.map(c=>`<th style="padding:4px 7px;border:1px solid rgba(0,0,0,.08);color:#6a6960;text-align:left;font-weight:500">${c}</th>`).join('')}
      </tr></thead>
      <tbody>${disp.map((r,i)=>`<tr style="background:${i%2?'#fafaf8':'#fff'}">
        ${cols.map(c=>`<td style="padding:3px 7px;border:1px solid rgba(0,0,0,.06);max-width:180px;overflow:hidden;text-overflow:ellipsis">${r[c]??''}</td>`).join('')}
      </tr>`).join('')}</tbody>
    </table>
  </div>`
}

// Build live big-number KPI from real data
export function buildLiveBigNumberHTML(liveData) {
  if (!liveData?.rows?.length) return null
  const { rows, columns, form_data: fd = {}, slice_name } = liveData
  const rawM = Array.isArray(fd.metrics) ? fd.metrics[0] : fd.metric
  const mKey = typeof rawM === 'string' ? rawM : rawM?.label ?? rawM?.column?.column_name ?? columns[0]
  const val  = rows[0]?.[mKey]
  const fmt  = val == null ? '—'
    : typeof val === 'number'
      ? val >= 1e9 ? `${(val/1e9).toFixed(2)}B`
      : val >= 1e6 ? `${(val/1e6).toFixed(1)}M`
      : val >= 1e3 ? `${(val/1e3).toFixed(1)}K`
      : val.toLocaleString()
    : String(val)
  return `<div style="text-align:center;padding:12px 8px">
    <div style="font-size:clamp(24px,5cqw,42px);font-weight:600;color:#18170f;line-height:1.1">${fmt}</div>
    <div style="font-size:11px;color:#6a6960;margin-top:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${slice_name??mKey}</div>
  </div>`
}

// ── 2. Demo / static fallbacks ─────────────────────────────────────────────────

export function getDemoOption(draw) {
  switch (draw) {
    case 'bar':
      return { ...GRID_BASE, tooltip:{trigger:'axis'}, series:[{type:'bar', data:DV, itemStyle:{color:(p)=>C[p.dataIndex%C.length],borderRadius:[3,3,0,0]},barMaxWidth:32}] }
    case 'line':
      return { ...GRID_BASE, tooltip:{trigger:'axis'}, series:[{type:'line', data:DV, smooth:true, lineStyle:{color:C[0],width:2}, itemStyle:{color:C[0]}, symbolSize:4}] }
    case 'area':
      return { ...GRID_BASE, tooltip:{trigger:'axis'}, series:[{type:'line', data:DV, smooth:true, areaStyle:{color:'rgba(37,99,235,0.12)'}, lineStyle:{color:C[0],width:2}, itemStyle:{color:C[0]}, symbolSize:3}] }
    case 'pie':
      return { animation:false, tooltip:{trigger:'item'}, series:[{type:'pie', radius:['0%','65%'], center:['50%','50%'], data:[{value:32,name:'Alpha'},{value:26,name:'Beta'},{value:24,name:'Gamma'},{value:18,name:'Delta'}], itemStyle:{color:(p)=>C[p.dataIndex]}, label:{show:false}}] }
    case 'donut':
      return { animation:false, tooltip:{trigger:'item'}, series:[{type:'pie', radius:['45%','68%'], center:['50%','50%'], data:[{value:32,name:'Alpha'},{value:26,name:'Beta'},{value:24,name:'Gamma'},{value:18,name:'Delta'}], itemStyle:{color:(p)=>C[p.dataIndex]}, label:{show:false}}] }
    case 'scatter':
      return { animation:false, grid:{top:10,right:10,bottom:28,left:42}, tooltip:{trigger:'item'},
        xAxis:{type:'value',axisLabel:{fontSize:9},splitLine:{lineStyle:{color:'#eeede8'}}},
        yAxis:{type:'value',axisLabel:{fontSize:9},splitLine:{lineStyle:{color:'#eeede8'}}},
        series:[{type:'scatter', data:Array.from({length:20},()=>[+(Math.random()*100).toFixed(1),+(Math.random()*100).toFixed(1)]), itemStyle:{color:C[0],opacity:0.6}, symbolSize:7}] }
    case 'bubble':
      return { animation:false, grid:{top:10,right:10,bottom:28,left:42}, tooltip:{trigger:'item'},
        xAxis:{type:'value',axisLabel:{fontSize:9},splitLine:{lineStyle:{color:'#eeede8'}}},
        yAxis:{type:'value',axisLabel:{fontSize:9},splitLine:{lineStyle:{color:'#eeede8'}}},
        series:[{type:'scatter', data:Array.from({length:12},()=>[+(Math.random()*100).toFixed(1),+(Math.random()*100).toFixed(1),+(Math.random()*60+10).toFixed(1)]), itemStyle:{color:(p)=>C[p.dataIndex%C.length],opacity:0.55}, symbolSize:(d)=>Math.sqrt(d[2])*2.5}] }
    case 'radar':
      return { animation:false, radar:{indicator:['Speed','Power','Range','Accuracy','Brake'].map(n=>({name:n,max:100})), radius:'60%',center:['50%','55%'], axisName:{fontSize:9}, splitLine:{lineStyle:{color:'#eeede8'}}},
        series:[{type:'radar', data:[{value:[72,60,88,55,80], areaStyle:{color:'rgba(37,99,235,0.12)'}, lineStyle:{color:C[0],width:2}, itemStyle:{color:C[0]}}]}] }
    case 'mixed':
      return { ...GRID_BASE, tooltip:{trigger:'axis'}, series:[
        {type:'bar', data:DV, itemStyle:{color:'rgba(37,99,235,0.45)',borderRadius:[3,3,0,0]}, barMaxWidth:28},
        {type:'line', data:[48,52,42,58,54,68], smooth:true, lineStyle:{color:C[2],width:2}, itemStyle:{color:C[2]}, symbolSize:4}] }
    case 'boxplot': {
      const bd = Array.from({length:4},()=>{const s=Array.from({length:20},()=>Math.random()*80+10).sort((a,b)=>a-b);return[s[4],s[9],s[9],s[14],s[19]].map(v=>+v.toFixed(1))})
      return { animation:false, grid:{top:10,right:10,bottom:28,left:42}, tooltip:{trigger:'axis'},
        xAxis:{type:'category',data:['A','B','C','D'],axisLabel:{fontSize:9}},
        yAxis:{type:'value',axisLabel:{fontSize:9},splitLine:{lineStyle:{color:'#eeede8'}}},
        series:[{type:'boxplot', data:bd, itemStyle:{color:(p)=>C[p.dataIndex%C.length]+'55', borderColor:(p)=>C[p.dataIndex%C.length]}}] }
    }
    case 'heatmap': {
      const hd=[]; for(let i=0;i<7;i++) for(let j=0;j<6;j++) hd.push([i,j,+(Math.random()).toFixed(2)])
      return { animation:false, grid:{top:10,right:10,bottom:30,left:36},
        xAxis:{type:'category',data:DL,axisLabel:{fontSize:9}},
        yAxis:{type:'category',data:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],axisLabel:{fontSize:9}},
        visualMap:{min:0,max:1,show:false,inRange:{color:['#E6F1FB','#2563eb']}},
        series:[{type:'heatmap', data:hd, itemStyle:{borderRadius:2,borderColor:'#f4f3f0',borderWidth:2}}] }
    }
    case 'waterfall': {
      const wv=[60,-20,30,-10,50]; let b=0; const bases=wv.map(v=>{const x=b;b+=v;return x})
      return { ...GRID_BASE, xAxis:{...GRID_BASE.xAxis,data:['Q1','Q2','Q3','Q4','Q5']}, tooltip:{trigger:'axis'},
        series:[
          {type:'bar',stack:'w',data:bases,itemStyle:{color:'transparent'},barMaxWidth:30},
          {type:'bar',stack:'w',data:wv,itemStyle:{color:(p)=>p.data>=0?C[1]:C[2],borderRadius:[3,3,0,0]},barMaxWidth:30}] }
    }
    default: return null
  }
}

export function getDemoHTML(draw) {
  switch (draw) {
    case 'bignumber': case 'bigtrend':
      return `<div style="text-align:center;padding:10px 0"><div style="font-size:36px;font-weight:600;color:#18170f;line-height:1.1">84.2K</div><div style="font-size:11px;color:#1D9E75;margin-top:7px">${draw==='bigtrend'?'▲ 12.4% vs last period':'Total Users'}</div></div>`
    case 'table':
      return `<table style="font-size:10px;width:100%;border-collapse:collapse"><thead><tr style="background:#eeede8">${['Name','Value','Δ'].map(h=>`<th style="padding:4px 6px;border:1px solid rgba(0,0,0,.08);color:#6a6960;text-align:left">${h}</th>`).join('')}</tr></thead><tbody>${['Alpha','Beta','Gamma','Delta'].map((n,i)=>`<tr style="background:${i%2?'#fafaf8':'#fff'}"><td style="padding:3px 6px;border:1px solid rgba(0,0,0,.06)">${n}</td><td style="padding:3px 6px;border:1px solid rgba(0,0,0,.06)">${(i+1)*124}</td><td style="padding:3px 6px;border:1px solid rgba(0,0,0,.06);color:${i%2?'#1D9E75':'#D85A30'}">${i%2?'+':'-'}${(i+1)*2}%</td></tr>`).join('')}</tbody></table>`
    case 'pivottable':
      return `<table style="font-size:10px;width:100%;border-collapse:collapse"><thead><tr style="background:#eeede8"><th style="padding:3px 6px;border:1px solid rgba(0,0,0,.08)"></th>${['Q1','Q2','Total'].map(h=>`<th style="padding:3px 6px;border:1px solid rgba(0,0,0,.08);color:#6a6960">${h}</th>`).join('')}</tr></thead><tbody>${['East','West','North'].map((r,i)=>`<tr><td style="padding:3px 6px;border:1px solid rgba(0,0,0,.08);font-weight:500;background:#eeede8">${r}</td><td style="padding:3px 6px;border:1px solid rgba(0,0,0,.06)">${220+i*40}</td><td style="padding:3px 6px;border:1px solid rgba(0,0,0,.06)">${310+i*30}</td><td style="padding:3px 6px;border:1px solid rgba(0,0,0,.06);font-weight:500">${530+i*70}</td></tr>`).join('')}</tbody></table>`
    case 'funnel': {
      const s=[{l:'Visitors',v:100,c:C[0]},{l:'Leads',v:75,c:C[1]},{l:'Qualified',v:48,c:C[3]},{l:'Closed',v:22,c:C[2]}]
      return `<div style="display:flex;flex-direction:column;gap:3px;align-items:center;width:100%;padding:4px 8px">${s.map(x=>`<div style="width:${x.v}%;background:${x.c};height:22px;border-radius:3px;opacity:.85;display:flex;align-items:center;justify-content:center"><span style="font-size:9px;color:#fff;font-weight:500">${x.l}</span></div>`).join('')}</div>`
    }
    case 'treemap': {
      const items=[{v:40,c:C[0]},{v:25,c:C[1]},{v:15,c:C[2]},{v:12,c:C[3]},{v:8,c:C[4]}]
      return `<div style="display:flex;flex-wrap:wrap;gap:2px;width:100%;height:100%;padding:4px">${items.map(it=>`<div style="flex:${it.v};min-width:20px;min-height:40px;background:${it.c};border-radius:3px;opacity:.8"></div>`).join('')}</div>`
    }
    case 'wordcloud': {
      const w=[['analytics',20],['data',18],['insight',16],['chart',14],['metric',13],['dashboard',12],['report',10],['trend',9],['KPI',9]]
      return `<div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;justify-content:center;padding:6px">${w.map(([t,s],i)=>`<span style="font-size:${s}px;color:${C[i%C.length]};font-weight:500">${t}</span>`).join('')}</div>`
    }
    case 'gauge': {
      const pct=72,r=34,cx=50,cy=50
      const rad=a=>(a-90)*Math.PI/180
      const arc=(s,e)=>{const x1=cx+r*Math.cos(rad(s)),y1=cy+r*Math.sin(rad(s)),x2=cx+r*Math.cos(rad(e)),y2=cy+r*Math.sin(rad(e));return`M${x1} ${y1} A${r} ${r} 0 ${e-s>180?1:0} 1 ${x2} ${y2}`}
      return `<svg viewBox="0 0 100 68" width="110" height="75"><path d="${arc(-150,150)}" fill="none" stroke="rgba(0,0,0,.1)" stroke-width="7" stroke-linecap="round"/><path d="${arc(-150,-150+300*(pct/100))}" fill="none" stroke="${C[0]}" stroke-width="7" stroke-linecap="round"/><text x="${cx}" y="${cy+5}" text-anchor="middle" font-size="13" font-weight="600" fill="#18170f">${pct}%</text></svg>`
    }
    case 'geomap': case 'mapbox': case 'deckscatter':
      return `<div style="width:100%;height:100%;background:#e8f0e0;border-radius:6px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:6px"><i class="ti ti-map-2" style="font-size:28px;color:#6a6960"></i><span style="font-size:10px;color:#6a6960">Map Preview</span></div>`
    case 'sankey':
      return `<svg viewBox="0 0 160 80" width="100%"><rect x="6" y="5" w="12" height="22" rx="2" fill="${C[0]}" opacity=".8"/><rect x="6" y="31" width="12" height="16" rx="2" fill="${C[1]}" opacity=".8"/><rect x="6" y="51" width="12" height="25" rx="2" fill="${C[2]}" opacity=".8"/><path d="M18 16 C60 16 60 24 96 24" fill="none" stroke="${C[0]}" stroke-width="11" opacity=".3"/><path d="M18 39 C60 39 60 36 96 36" fill="none" stroke="${C[1]}" stroke-width="8" opacity=".3"/><path d="M18 63 C60 63 60 58 96 58" fill="none" stroke="${C[2]}" stroke-width="14" opacity=".3"/><rect x="96" y="11" width="12" height="28" rx="2" fill="#EEEDFE" stroke="${C[4]}" stroke-width="1"/><rect x="96" y="43" width="12" height="28" rx="2" fill="#E1F5EE" stroke="#0F6E56" stroke-width="1"/></svg>`
    case 'chord':
      return `<svg viewBox="0 0 86 86" width="78" height="78"><circle cx="43" cy="43" r="32" fill="none" stroke="rgba(0,0,0,.1)" stroke-width="6"/><path d="M43 11 Q62 43 43 75" fill="none" stroke="${C[0]}" stroke-width="3.5" opacity=".6"/><path d="M43 11 Q12 60 70 60" fill="none" stroke="${C[1]}" stroke-width="2.5" opacity=".6"/><path d="M70 60 Q22 20 43 75" fill="none" stroke="${C[2]}" stroke-width="2.5" opacity=".6"/></svg>`
    case 'force': {
      const n=[[46,40],[16,18],[76,18],[16,62],[76,62],[46,10]]
      return `<svg viewBox="0 0 94 80" width="100%">${n.slice(1).map(p=>`<line x1="46" y1="40" x2="${p[0]}" y2="${p[1]}" stroke="rgba(0,0,0,.15)" stroke-width="1.5"/>`).join('')}${n.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="${i===0?8:5}" fill="${C[i%C.length]}" opacity=".85"/>`).join('')}</svg>`
    }
    case 'sunburst': case 'nightingale':
      return `<svg viewBox="0 0 86 86" width="78" height="78">${Array.from({length:6},(_,i)=>{const a1=i*(2*Math.PI/6)-Math.PI/2,a2=(i+1)*(2*Math.PI/6)-Math.PI/2,r=14+(i%3)*12,x1=43+r*Math.cos(a1),y1=43+r*Math.sin(a1),x2=43+r*Math.cos(a2),y2=43+r*Math.sin(a2);return`<path d="M43 43 L${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2} Z" fill="${C[i%C.length]}" opacity=".8" stroke="white" stroke-width="0.8"/>`}).join('')}</svg>`
    case 'calendar':
      return `<div style="display:grid;grid-template-columns:repeat(13,1fr);gap:2px;padding:4px">${Array.from({length:52},(_,i)=>`<div style="aspect-ratio:1;border-radius:1px;background:rgba(37,99,235,${(0.08+i/65).toFixed(2)})"></div>`).join('')}</div>`
    case 'horizon':
      return `<svg viewBox="0 0 155 52" width="100%">${[0,1,2].map(r=>{const pts=Array.from({length:20},(_,i)=>({x:i*8,y:8+((i+r*3)%7)*4}));return`<path d="M${pts.map(p=>`${p.x},${p.y}`).join(' L')} L152,${44-r*10} L0,${44-r*10} Z" fill="${C[r]}" opacity="${0.55-r*0.12}"/>`}).join('')}</svg>`
    case 'bullet':
      return `<svg viewBox="0 0 150 50" width="100%">${[0,1].map(i=>`<rect x="10" y="${8+i*22}" width="130" height="12" rx="2" fill="rgba(0,0,0,.07)"/><rect x="10" y="${8+i*22}" width="${75+i*28}" height="12" rx="2" fill="${C[i]}" opacity=".28"/><rect x="10" y="${10+i*22}" width="${50+i*20}" height="8" rx="1" fill="${C[i]}" opacity=".9"/><line x1="${10+95}" y1="${6+i*22}" x2="${10+95}" y2="${22+i*22}" stroke="rgba(0,0,0,.5)" stroke-width="2"/>`).join('')}</svg>`
    case 'parallel': {
      const ax=[18,56,94,132]; const ll=C.slice(0,4).map(c=>({c,pts:ax.map(x=>({x,y:10+Math.random()*52}))}))
      return `<svg viewBox="0 0 150 74" width="100%">${ax.map(x=>`<line x1="${x}" y1="6" x2="${x}" y2="68" stroke="rgba(0,0,0,.12)" stroke-width="1.5"/>`).join('')}${ll.map(l=>`<polyline points="${l.pts.map(p=>`${p.x},${p.y}`).join(' ')}" fill="none" stroke="${l.c}" stroke-width="2" opacity=".7"/>`).join('')}</svg>`
    }
    case 'eventflow':
      return `<div style="display:flex;align-items:center;gap:5px;padding:6px;flex-wrap:wrap">${[0,1,2,3].map(i=>`<div style="padding:3px 9px;background:${C[i]};color:#fff;border-radius:4px;font-size:9px">${['View','Click','Cart','Buy'][i]}</div>${i<3?'<span style="color:rgba(0,0,0,.3);font-size:14px">›</span>':''}`).join('')}</div>`
    case 'partition':
      return `<div style="display:flex;height:56px;gap:1px;width:100%;padding:4px">${[{f:40,c:C[0]},{f:30,c:C[1]},{f:30,c:C[2]}].map(x=>`<div style="flex:${x.f};background:${x.c};opacity:.8;border-radius:2px"></div>`).join('')}</div>`
    case 'violin':
      return `<svg viewBox="0 0 155 75" width="100%">${[0,1,2].map(i=>{const cx=24+i*52,h=26+i*8;return`<rect x="${cx-7}" y="${37-h/2}" width="14" height="${h}" rx="5" fill="${C[i]}" opacity=".7"/><line x1="${cx}" y1="${37-h/2-5}" x2="${cx}" y2="${37-h/2}" stroke="${C[i]}" stroke-width="1.5"/><line x1="${cx}" y1="${37+h/2}" x2="${cx}" y2="${37+h/2+5}" stroke="${C[i]}" stroke-width="1.5"/><line x1="${cx-9}" y1="37" x2="${cx+9}" y2="37" stroke="${C[i]}" stroke-width="2.5"/>`}).join('')}</svg>`
    default: return null
  }
}

function mapDraw(v) {
  const m={
    bar:'bar',dist_bar:'bar',horizontal_bar:'bar',line:'line',dual_line:'line',area:'area',
    pie:'pie',donut:'donut',big_number:'bignumber',big_number_total:'bignumber',
    table:'table',pivot_table:'pivottable',pivot_table_v2:'pivottable',
    scatter:'scatter',bubble:'bubble',heatmap:'heatmap',box_plot:'boxplot',histogram:'bar',
    treemap:'treemap',treemap_v2:'treemap',sunburst:'sunburst',sunburst_v2:'sunburst',
    funnel:'funnel',waterfall:'waterfall',radar:'radar',cal_heatmap:'calendar',
    horizon:'horizon',nightingale:'nightingale',sankey:'sankey',chord:'chord',
    force:'force',graph_chart:'force',directed_force:'force',partition:'partition',
    word_cloud:'wordcloud',gauge_chart:'gauge',bullet:'bullet',
    country_map:'geomap',world_map:'geomap',deck_geojson:'geomap',
    mapbox:'mapbox',deck_scatter:'deckscatter',mixed_timeseries:'mixed',
    echarts_timeseries_bar:'bar',echarts_timeseries_line:'line',echarts_timeseries_area:'area',
    echarts_timeseries_scatter:'scatter',echarts_timeseries_smooth:'line',
    echarts_timeseries_step:'line',echarts_area:'area',echarts_bar:'bar',echarts_pie:'pie',
    echarts_radar:'radar',echarts_funnel:'funnel',echarts_mixed_timeseries:'mixed',
    echarts_waterfall:'waterfall',echarts_bubble_chart:'bubble',echarts_box_plot:'boxplot',
    paired_ttest:'pairedbar',parallel_coordinates:'parallel',event_flow:'eventflow',violin:'violin',
  }
  return m[v]||'bar'
}

export const STATIC_CHARTS = [
  {id:'s-bar',       slice_name:'Bar Chart',               viz_type:'bar',                    cat:'popular',      icon:'ti-chart-bar',        color:'#E6F1FB',ic:'#185FA5',draw:'bar'},
  {id:'s-line',      slice_name:'Line Chart',              viz_type:'line',                   cat:'popular',      icon:'ti-chart-line',       color:'#EAF3DE',ic:'#3B6D11',draw:'line'},
  {id:'s-area',      slice_name:'Area Chart',              viz_type:'area',                   cat:'popular',      icon:'ti-chart-area',       color:'#EAF3DE',ic:'#3B6D11',draw:'area'},
  {id:'s-pie',       slice_name:'Pie Chart',               viz_type:'pie',                    cat:'popular',      icon:'ti-chart-pie',        color:'#FAEEDA',ic:'#854F0B',draw:'pie'},
  {id:'s-donut',     slice_name:'Donut Chart',             viz_type:'donut',                  cat:'popular',      icon:'ti-chart-donut',      color:'#FAEEDA',ic:'#854F0B',draw:'donut'},
  {id:'s-bignum',    slice_name:'Big Number',              viz_type:'big_number_total',       cat:'popular',      icon:'ti-123',              color:'#E6F1FB',ic:'#185FA5',draw:'bignumber'},
  {id:'s-bigtrend',  slice_name:'Big Number w/ Trendline', viz_type:'big_number',             cat:'popular',      icon:'ti-trending-up',      color:'#E6F1FB',ic:'#185FA5',draw:'bigtrend'},
  {id:'s-table',     slice_name:'Table',                   viz_type:'table',                  cat:'popular',      icon:'ti-table',            color:'#EEEDFE',ic:'#3C3489',draw:'table'},
  {id:'s-pivot',     slice_name:'Pivot Table',             viz_type:'pivot_table_v2',         cat:'popular',      icon:'ti-layout-grid',      color:'#EEEDFE',ic:'#3C3489',draw:'pivottable'},
  {id:'s-scatter',   slice_name:'Scatter Plot',            viz_type:'scatter',                cat:'popular',      icon:'ti-chart-dots',       color:'#FAECE7',ic:'#993C1D',draw:'scatter'},
  {id:'s-mixed',     slice_name:'Mixed Chart',             viz_type:'mixed_timeseries',       cat:'time',         icon:'ti-chart-bar',        color:'#E1F5EE',ic:'#0F6E56',draw:'mixed'},
  {id:'s-tsbar',     slice_name:'Time-series Bar',         viz_type:'echarts_timeseries_bar', cat:'time',         icon:'ti-chart-bar',        color:'#EAF3DE',ic:'#3B6D11',draw:'bar'},
  {id:'s-tsline',    slice_name:'Time-series Line',        viz_type:'echarts_timeseries_line',cat:'time',         icon:'ti-chart-line',       color:'#EAF3DE',ic:'#3B6D11',draw:'line'},
  {id:'s-tsarea',    slice_name:'Time-series Area',        viz_type:'echarts_area',           cat:'time',         icon:'ti-chart-area',       color:'#EAF3DE',ic:'#3B6D11',draw:'area'},
  {id:'s-calendar',  slice_name:'Calendar Heatmap',        viz_type:'cal_heatmap',            cat:'time',         icon:'ti-calendar',         color:'#EAF3DE',ic:'#3B6D11',draw:'calendar'},
  {id:'s-horizon',   slice_name:'Horizon Chart',           viz_type:'horizon',                cat:'time',         icon:'ti-chart-area',       color:'#FAEEDA',ic:'#854F0B',draw:'horizon'},
  {id:'s-funnel',    slice_name:'Funnel Chart',            viz_type:'echarts_funnel',         cat:'part',         icon:'ti-filter',           color:'#FAECE7',ic:'#993C1D',draw:'funnel'},
  {id:'s-treemap',   slice_name:'Treemap',                 viz_type:'treemap_v2',             cat:'part',         icon:'ti-layout',           color:'#EEEDFE',ic:'#3C3489',draw:'treemap'},
  {id:'s-sunburst',  slice_name:'Sunburst',                viz_type:'sunburst_v2',            cat:'part',         icon:'ti-circle',           color:'#FAEEDA',ic:'#854F0B',draw:'sunburst'},
  {id:'s-nightingale',slice_name:'Nightingale',            viz_type:'nightingale',            cat:'part',         icon:'ti-chart-radar',      color:'#FAEEDA',ic:'#854F0B',draw:'nightingale'},
  {id:'s-waterfall', slice_name:'Waterfall Chart',         viz_type:'echarts_waterfall',      cat:'comparison',   icon:'ti-chart-bar',        color:'#E6F1FB',ic:'#185FA5',draw:'waterfall'},
  {id:'s-radar',     slice_name:'Radar Chart',             viz_type:'echarts_radar',          cat:'comparison',   icon:'ti-chart-radar',      color:'#EEEDFE',ic:'#3C3489',draw:'radar'},
  {id:'s-bullet',    slice_name:'Bullet Chart',            viz_type:'bullet',                 cat:'comparison',   icon:'ti-cursor-text',      color:'#EAF3DE',ic:'#3B6D11',draw:'bullet'},
  {id:'s-heatmap',   slice_name:'Heatmap',                 viz_type:'heatmap',                cat:'distribution', icon:'ti-border-all',       color:'#FAECE7',ic:'#993C1D',draw:'heatmap'},
  {id:'s-boxplot',   slice_name:'Box Plot',                viz_type:'echarts_box_plot',       cat:'distribution', icon:'ti-chart-bar',        color:'#E6F1FB',ic:'#185FA5',draw:'boxplot'},
  {id:'s-bubble',    slice_name:'Bubble Chart',            viz_type:'echarts_bubble_chart',   cat:'distribution', icon:'ti-circles',          color:'#FAECE7',ic:'#993C1D',draw:'bubble'},
  {id:'s-parallel',  slice_name:'Parallel Coordinates',    viz_type:'parallel_coordinates',   cat:'distribution', icon:'ti-arrows-horizontal',color:'#EEEDFE',ic:'#3C3489',draw:'parallel'},
  {id:'s-sankey',    slice_name:'Sankey Diagram',          viz_type:'sankey',                 cat:'flow',         icon:'ti-arrows-split-2',   color:'#E1F5EE',ic:'#0F6E56',draw:'sankey'},
  {id:'s-chord',     slice_name:'Chord Diagram',           viz_type:'chord',                  cat:'flow',         icon:'ti-vector',           color:'#EEEDFE',ic:'#3C3489',draw:'chord'},
  {id:'s-force',     slice_name:'Force Graph',             viz_type:'graph_chart',            cat:'flow',         icon:'ti-topology-star',    color:'#EEEDFE',ic:'#3C3489',draw:'force'},
  {id:'s-eventflow', slice_name:'Event Flow',              viz_type:'event_flow',             cat:'flow',         icon:'ti-git-branch',       color:'#E1F5EE',ic:'#0F6E56',draw:'eventflow'},
  {id:'s-world',     slice_name:'World Map',               viz_type:'world_map',              cat:'geo',          icon:'ti-world',            color:'#E1F5EE',ic:'#0F6E56',draw:'geomap'},
  {id:'s-country',   slice_name:'Country Map',             viz_type:'country_map',            cat:'geo',          icon:'ti-map',              color:'#E1F5EE',ic:'#0F6E56',draw:'geomap'},
  {id:'s-mapbox',    slice_name:'Mapbox',                  viz_type:'mapbox',                 cat:'geo',          icon:'ti-map-pin',          color:'#E1F5EE',ic:'#0F6E56',draw:'mapbox'},
  {id:'s-gauge',     slice_name:'Gauge Chart',             viz_type:'gauge_chart',            cat:'other',        icon:'ti-gauge',            color:'#FAEEDA',ic:'#854F0B',draw:'gauge'},
  {id:'s-wordcloud', slice_name:'Word Cloud',              viz_type:'word_cloud',             cat:'other',        icon:'ti-message-language', color:'#EEEDFE',ic:'#3C3489',draw:'wordcloud'},
]
