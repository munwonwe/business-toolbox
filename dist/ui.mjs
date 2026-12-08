import { ceil, sum } from './engine.mjs'
const paths = {
 shop:'M3 9l2-5h14l2 5M4 10v10h16V10M9 20v-6h6v6M3 9c0 4 5 4 5 0 0 4 4 4 4 0 0 4 4 4 4 0 0 4 5 4 5 0',
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 chart:'M3 3v17h18M6 15l5-5 3 3 6-7',
 wallet:'M4 5h14a2 2 0 0 1 2 2v12H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM20 10h-5a2.5 2.5 0 0 0 0 5h5m-5-2.5h.1',
 target:'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5m-5 0 8-8m-4 0h4v4',
 cube:'M12 3 3 8v9l9 5 9-5V8l-9-5ZM3 8l9 5 9-5m-9 5v9m-4-17 9 5v4',
 people:'M15 21v-3a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v3m13-7h1a4 4 0 0 1 4 4v3M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6m8 0a3 3 0 0 0 0-6',
 truck:'M2 5h12v12H2z m12 4h4l4 4v4h-8m-8 3a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
 slider:'M5 3v5m0 4v9m7-18v10m0 4v4m7-18v2m0 4v12M3 8h4v4H3z m7 5h4v-4h-4z m7-12h4v4h-4z',
 invest:'M3 20h18M6 17v-5m6 5V8m6 9V4',
 spark:'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z',
 calendar:'M4 5h16v16H4z M4 10h16m-5-7v4M9 3v4m-2 7h3m4 0h3m-10 4h3',
 status:'M3 12h4l3-6 4 12 3-6h4',
 close:'M6 6l12 12M18 6 6 18',
 settings:'M10 3h4l1 3 3 1 2-1 2 3-2 2v2l2 2-2 3-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-3 2-2v-2L2 9l2-3 2 1 3-1 1-3Zm2 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
 menu:'M4 6h16M4 12h16M4 18h16',
 panel:'M3 4h18v16H3z M9 4v16',
 moon:'M21 14a9 9 0 1 1-11-11 8 8 0 0 0 11 11Z',
 sun:'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-14v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v5m0-8h.01',
 check:'m5 12 4 4L19 6',
 plus:'M12 5v14M5 12h14',
 chevron:'m6 9 6 6 6-6',
 edit:'m4 16 12-12 4 4L8 20H4Zm10-10 4 4',
 download:'M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4',
 document:'M5 3h10l4 4v14H5z m9 0v5h5M8 12h8m-8 4h8',
 percent:'m5 19 14-14M7 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
 clock:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2',
 save:'M4 3h14l3 3v15H3V3h1Zm3 0v6h9V3M7 21v-7h10v7',
}
export const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] ?? paths.info}"/></svg>`
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const absent = value => value == null || !Number.isFinite(value)
export const number = (value, max = 2) => absent(value) ? '계산 불가' : new Intl.NumberFormat('ko-KR',{maximumFractionDigits:max}).format(value)
export const won = (value, minimum = false) => absent(value) ? '계산 불가' : `${number(minimum ? ceil(value) : value,0)}원`
export const pct = value => absent(value) ? '계산 불가' : `${number(value * 100)}%`
export const unit = (value, label) => absent(value) ? '계산 불가' : number(value) + label
export const positive = value => value > 0 ? 'pos' : value < 0 ? 'neg' : ''
export const withSign = value => value > 0 ? '+' + won(value) : won(value)
export const button = (label, action, pict = '', style = '') => `<button type="button" class="btn ${style}" data-action="${action}">${pict ? icon(pict) : ''}${esc(label)}</button>`
export const link = (label, route, pict = '', style = '') => `<a class="btn ${style}" href="#${route}">${pict ? icon(pict) : ''}${esc(label)}</a>`
export const panel = (title, body, end = '') => `<section class="panel"><div class="section-head"><h2>${title}</h2>${end}</div>${body}</section>`
export const metric = (label, value, sub = '', pict = '', cls = '') => `<article class="metric"><div class="metric-label">${pict ? `<span class="metric-icon">${icon(pict)}</span>` : ''}<span>${esc(label)}</span></div><strong class="${cls}">${esc(value)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</article>`
export const cards = entries => `<div class="cards">${entries.map(entry=>metric(...entry)).join('')}</div>`
export const note = (text, warning = false) => `<p class="notice${warning ? ' warning' : ''}">${esc(text)}</p>`
export const empty = text => `<p class="empty">${esc(text)}</p>`
export const formula = (...lines) => `<details class="formula"><summary>계산 원리와 적용 기준</summary>${lines.map(line=>`<p>${esc(line)}</p>`).join('')}</details>`
export const meter = (val, label = '') => `<div class="meter"${label ? ` role="progressbar" aria-label="${esc(label)}" aria-valuenow="${Math.max(0,Math.min(100,Math.round(val||0)))}" aria-valuetext="${val==null ? '계산 불가' : pct(val/100)}"` : ' aria-hidden="true"'}><span style="width:${Math.max(0,Math.min(100,val || 0))}%"></span></div>`
export const head = (title, text, actions = '') => `<div class="lead"><div><h1>${esc(title)}</h1><p>${esc(text)}</p></div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>`
export const fields = (...items) => `<div class="fields">${items.join('')}</div>`
export const listItem = (title, caption, body, open = false) => `<details class="stack-item"${open?' open':''}><summary>${esc(title)} <span class="item-summary">${esc(caption)}</span></summary>${body}</details>`
export function field(path, label, value, opt={}) {
  const { type='number', choices, unit: suffix, hint, min, max, integer, required, wide, refresh, minYear='1900-01', maxYear='9999-12' } = opt
  const id = 'field-' + path.replaceAll('.','-') + (type==='range'?'-range':'')
  const error = id+'-error'
  const data = `data-field="${esc(path)}" data-type="${type}"${min == null ? '' : ` data-min="${min}"`}${max == null ? '' : ` data-max="${max}"`}${integer ? ' data-int' : ''}${required ? ' aria-required="true"' : ''}${refresh ? ' data-refresh' : ''}`
  const attrs = `id="${id}" ${data} aria-describedby="${error}${hint ? ' '+id+'-hint' : ''}"`
  let input
  if (choices) input = `<select ${attrs}>${choices.map(choice=>`<option${choice===value?' selected':''}>${esc(choice)}</option>`).join('')}</select>`
  else if (type==='textarea') input = `<textarea ${attrs} maxlength="500">${esc(value)}</textarea>`
  else if (type==='range') input = `<input type="range" ${attrs} min="${min}" max="${max}" step="1" value="${value}">`
  else input = `<input ${attrs} type="${['month','date'].includes(type) ? type : 'text'}"${type==='month'?` min="${minYear}" max="${maxYear}"`:''}${type==='number'?' inputmode="'+(integer ? 'numeric':'decimal')+'" maxlength="25" placeholder="—"': type==='text'?' maxlength="80"':''} autocomplete="off" value="${esc(type==='number' && value!=null ? number(value,10) : value)}">`
  return `<div class="field${wide?' wide':''}"><label for="${id}">${esc(label)}</label><div class="control">${input}${suffix ? `<span>${esc(suffix)}</span>` : ''}</div>${hint ? `<small id="${id}-hint">${esc(hint)}</small>` : ''}<small id="${error}" role="alert"></small></div>`
}
export function table(headers, rows, opts={}) {
  if (!rows.length) return empty(opts.none ?? '아직 등록된 데이터가 없습니다.')
  const cell = (value, i) => {
    const isHtml = value && typeof value === 'object'
    return `<td data-label="${esc(headers[i])}" class="${i && !isHtml ? 'num' : ''}">${isHtml ? value.html : esc(value)}</td>`
  }
  return `<div class="tablebox ${opts.responsive===false ? '' : 'responsive-table'}"><table><thead><tr>${headers.map((h,i)=>`<th scope="col" class="${i?'num':''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell).join('')}</tr>`).join('')}</tbody></table></div>`
}
export const html = value => ({html:value})
const colors = ['var(--accent)','var(--donut-second)','var(--blue)','var(--warn)','var(--chart-third)']
export function donut(items) {
  const total=sum(items.map(([,value])=>value))
  if (!total) return empty('표시할 운영비가 없습니다.')
  let start=0
  const segments=items.map(([,value],i)=>{
    const end=start + value/total*100
    const segment=`${colors[i]} ${start}% ${end}%`
    start=end
    return segment
  })
  return `<div class="donut-box"><div class="donut" style="--donut-fill:conic-gradient(${segments.join(',')})" aria-hidden="true"><div><small>월 총비용</small><b>${number(total/10000,1)}만 원</b></div></div><div class="donut-keys">${items.map(([name,value],i)=>`<div class="donut-key" style="--key:${colors[i]}"><i></i><span>${esc(name)}</span><b>${pct(value/total)} <small class="muted">· ${won(value)}</small></b></div>`).join('')}</div></div>`
}
export function bars(items) {
  if (!items.length) return empty('비교할 데이터가 없습니다.')
  const bound=Math.max(1,...items.map(([,value])=>Math.abs(value)))
  return `<div class="bars">${items.map(([label,value])=>`<div class="bar-row${value<0 ? ' bar-negative' : ''}"><span>${esc(label)}</span>${meter(Math.abs(value)/bound*100)}<b class="${positive(value)}">${won(value)}</b></div>`).join('')}</div>`
}
