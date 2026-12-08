import { absent, esc, number, panel, empty, table, won } from './ui.mjs'
import { reduceMotion } from './motion.mjs'

let nextId=0
const charts=new Map()
const mounted=new Map()
const palette=['var(--accent)','var(--blue)','var(--chart-third)']
export function lineChart(title, description, labels, series, options={}) {
  if (!labels.length) return panel(title,empty('해당 기간에 표시할 데이터가 없습니다.'))
  const id='chart-'+ ++nextId
  const rows=options.detail ?? labels.map((label,i)=>[label,...series.map(row=>won(row.values[i]))])
  charts.set(id,{labels,series,options,rows})
  const legend=series.map((row,i)=>`<span><i class="${row.dashed?'dashed':''}" style="--key:${palette[i]}"></i>${esc(row.name)}</span>`).join('')
  const markers=[options.shade!=null?'<span class="point-key">손익분기점</span>':'',options.mark!=null?'<span class="line-key">현재 매출</span>':'',options.target!=null?'<span class="line-key mx-goal-marker">목표 매출</span>':''].join('')
  return `<section class="panel chart-panel"><div class="chart-head"><div><h2>${title}</h2><p class="muted">${description}</p></div><div class="legend">${legend}</div></div><div class="chart"><canvas id="${id}" tabindex="0" role="img" aria-describedby="${id}-hint" aria-label="${esc(title)}"></canvas><span id="${id}-hint" class="sr-only">좌우 방향키로 데이터 포인트를 확인하거나 아래에서 전체 표를 펼쳐 보세요.</span><div class="chart-tooltip" role="status" hidden></div></div>${markers?`<div class="legend marker-legend">${markers}</div>`:''}<details class="chart-inspect"><summary>그래프 데이터 보기</summary>${table([options.keyLabel ?? '구간',...series.map(row=>row.name)],rows)}</details></section>`
}

function drawChart(canvas, spec) {
  const {labels, series, options, rows}=spec
  const fractions=options.xFractions ?? labels.map((_,i)=>labels.length===1?.5:i/(labels.length-1))
  const current=options.mark
  const crossing=options.shade
  const goal=options.target
  const tip=canvas.parentElement.querySelector('.chart-tooltip')
  const ctx=canvas.getContext('2d')
  const all=series.flatMap(row=>row.values.filter(value=>!absent(value)))
  const hi=Math.max(0,...all),lo=Math.min(0,...all)
  const stepRaw=Math.max((hi-lo)/4,1)
  const power=10**Math.floor(Math.log10(stepRaw))
  const step=([1,2,2.5,5,10].find(n=>n*power>=stepRaw) ?? 10)*power
  const upper=Math.max(step,Math.ceil(hi/step)*step),lower=Math.floor(lo/step)*step
  let active=-1, frame=0, geometry
  const available=labels.map((_,i)=>i).filter(i=>series.some(row=>!absent(row.values[i])))
  function draw() {
    frame=0
    const w=canvas.clientWidth,h=canvas.clientHeight
    if (!w || !h || !ctx) return
    const dpr=Math.min(window.devicePixelRatio || 1,2)
    if (canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)) {
      canvas.width=Math.round(w*dpr)
      canvas.height=Math.round(h*dpr)
    }
    ctx.setTransform(dpr,0,0,dpr,0,0)
    ctx.clearRect(0,0,w,h)
    const css=getComputedStyle(canvas)
    const color=property=>css.getPropertyValue(property).trim()
    const colors=['--accent','--blue','--negative'].map(color)
    const muted=color('--muted'), border=color('--line'), surface=color('--panel')
    const top=18,bottom=h-27,right=w-16
    ctx.font='11px system-ui,sans-serif'
    const axis=v=>Math.abs(v)>=1e10?(v/10000).toExponential(1):number(v/10000,2)
    const left=Math.min(84,Math.max(40,Math.ceil(ctx.measureText(axis(lower)).width)+11,Math.ceil(ctx.measureText(axis(upper)).width)+11))
    const x=i=>left+(right-left)*fractions[i]
    const y=v=>bottom-(bottom-top)*(v-lower)/(upper-lower)
    geometry={x,left,right}
    if(crossing!=null) {
      const crossX=x(crossing)
      ctx.fillStyle=color('--chart-loss')
      ctx.fillRect(left,top,crossX-left,bottom-top)
      ctx.fillStyle=color('--chart-profit')
      ctx.fillRect(crossX,top,right-crossX,bottom-top)
    }
    ctx.textAlign='right'
    for(let value=lower;value<=upper+step/100;value+=step) {
      const py=y(value)
      ctx.fillStyle=muted
      ctx.fillText(axis(value),left-8,py+4)
      ctx.strokeStyle=border
      ctx.lineWidth=1
      ctx.beginPath()
      ctx.moveTo(left,py)
      ctx.lineTo(right,py)
      ctx.stroke()
    }
    let lastX=-Infinity
    labels.forEach((label,i)=>{
      if(!label) return
      const px=x(i)
      if(px-lastX<42 && i!==labels.length-1) return
      ctx.textAlign=fractions[i] < .04 ? 'left' : fractions[i]>.96 ? 'right' : 'center'
      ctx.fillStyle=muted
      ctx.fillText(label,px,h-7,60)
      lastX=px
    })
    series.forEach((row,i)=>{
      const stroke=colors[i]
      const segments=[]
      let gap=true
      row.values.forEach((value,j)=>{
        if(absent(value)){gap=true;return}
        if(gap) segments.push([])
        segments.at(-1).push([x(j),y(value),j])
        gap=false
      })
      for(const points of segments) {
        if (i===0 && points.length>1) {
          const tint=ctx.createLinearGradient(0,top,0,bottom)
          tint.addColorStop(0,color('--chart-area'))
          tint.addColorStop(1,'transparent')
          ctx.beginPath()
          ctx.moveTo(points[0][0],bottom)
          for(const point of points) ctx.lineTo(point[0],point[1])
          ctx.lineTo(points.at(-1)[0],bottom)
          ctx.closePath()
          ctx.fillStyle=tint
          ctx.fill()
        }
        ctx.beginPath()
        ctx.moveTo(points[0][0],points[0][1])
        for(const point of points.slice(1)) ctx.lineTo(point[0],point[1])
        ctx.lineJoin='round'
        ctx.lineCap='round'
        ctx.lineWidth=row.dashed?2:2.7
        ctx.strokeStyle=stroke
        ctx.setLineDash(row.dashed?[5,5]:[])
        ctx.stroke()
        ctx.setLineDash([])
        for(const [px,py,j] of points) {
          if(row.hidePoints && j!==active && j!==crossing && j!==current && j!==goal) continue
          point(px,py,stroke,j===crossing||j===active?5:3.2,surface)
        }
      }
    })
    function point(px,py,fill,r,ring) {
      ctx.beginPath()
      ctx.arc(px,py,r,0,Math.PI*2)
      ctx.fillStyle=fill
      ctx.strokeStyle=ring
      ctx.lineWidth=2
      ctx.fill()
      ctx.stroke()
    }
    for(const [i,stroke,dash] of [[current,muted,[4,4]],[crossing,colors[0],[]],[goal,colors[1],[6,4]],[active<0?null:active,muted,[2,3]]]) {
      if(i==null || i<0) continue
      const px=x(i)
      ctx.beginPath()
      ctx.moveTo(px,top)
      ctx.lineTo(px,bottom)
      ctx.strokeStyle=stroke
      ctx.lineWidth=1
      ctx.setLineDash(dash)
      ctx.stroke()
      ctx.setLineDash([])
    }
    if(crossing!=null && !absent(series[0].values[crossing])) {
      const v=series[0].values[crossing]
      point(x(crossing),y(v),colors[0],5.5,surface)
    }
    if(active>=0) tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x(active)-tip.offsetWidth/2))+'px'
  }
  function requestDraw() { if(!frame) frame=requestAnimationFrame(draw) }
  function setActive(index) {
    if (index===active) return
    active=index
    tip.hidden=index<0
    if(index>=0) {
      const suffix=[index===crossing?'손익분기점':'',index===current?'현재 매출':'',index===goal?'목표 매출':''].filter(Boolean).join(' · ')
      tip.innerHTML=`<strong>${esc(rows[index][0])}${suffix?' · '+suffix:''}</strong>`+series.map((row,i)=>`<div><span>${esc(row.name)}</span><b>${esc(rows[index][i+1])}</b></div>`).join('')
    }
    requestDraw()
  }
  function pointer(event) {
    if (!available.length || !geometry) return
    const x=event.clientX-canvas.getBoundingClientRect().left
    const nearest=available.reduce((best,i)=>Math.abs(geometry.x(i)-x)<Math.abs(geometry.x(best)-x)?i:best)
    setActive(nearest)
  }
  function leave(event) { if(event.pointerType!=='touch') setActive(-1) }
  function keyboard(event) {
    if(event.key==='Escape') {setActive(-1);return}
    const delta=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0
    if(!delta||!available.length) return
    event.preventDefault()
    const p=active<0?(delta>0?0:available.length-1):Math.max(0,Math.min(available.length-1,available.indexOf(active)+delta))
    setActive(available[p])
  }
  const clear=()=>setActive(-1)
  const ro=new ResizeObserver(requestDraw)
  ro.observe(canvas)
  canvas.addEventListener('pointermove',pointer)
  canvas.addEventListener('pointerdown',pointer)
  canvas.addEventListener('pointerleave',leave)
  canvas.addEventListener('keydown',keyboard)
  canvas.addEventListener('blur',clear)
  draw()
  if (!reduceMotion()) canvas.animate([{opacity:.58},{opacity:1}],{duration:190,easing:'ease-out'})
  return {redraw:requestDraw, dispose(){
    ro.disconnect()
    cancelAnimationFrame(frame)
    canvas.removeEventListener('pointermove',pointer)
    canvas.removeEventListener('pointerdown',pointer)
    canvas.removeEventListener('pointerleave',leave)
    canvas.removeEventListener('keydown',keyboard)
    canvas.removeEventListener('blur',clear)
  }}
}
export function mountCharts(recolor=false) {
  for(const [canvas,controller] of mounted) {
    if (!canvas.isConnected) {
      controller.dispose()
      mounted.delete(canvas)
      charts.delete(canvas.id)
    } else if(recolor) controller.redraw()
  }
  for(const canvas of document.querySelectorAll('.chart canvas')) {
    if (!mounted.has(canvas) && charts.has(canvas.id)) mounted.set(canvas,drawChart(canvas,charts.get(canvas.id)))
  }
}
