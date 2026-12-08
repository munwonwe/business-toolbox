import { number } from './ui.mjs'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export const reduceMotion = () => reduced.matches
const valueSelector = '.metric > strong, .result-callout > b, [data-animated]'
const numbers = /^([+−-]?)([\d,]+)(\.\d+)?(원|%|개월|건|일|시간|명|개)?$/
const labels = '.metric-label, .result-callout > span, .snapshot-label, .pace-label'

function values(root) {
  const counts = new Map()
  return [...root.querySelectorAll(valueSelector)].map(element => {
    const label = element.dataset.animated || element.parentElement.querySelector(labels)?.textContent.trim()
    const count = (counts.get(label) ?? 0) + 1
    counts.set(label,count)
    return [label + ':' + count,element]
  })
}

function parseLabel(text) {
  const matched = numbers.exec(text)
  if (!matched) return null
  const [,sign,integer,fraction='',unit=''] = matched
  return { value:Number((sign==='−'?'-':sign)+integer.replaceAll(',','')+fraction), precision:fraction ? fraction.length-1 : 0, unit, plus:sign==='+' }
}

function visibleMeter(element) {
  const span = element.firstElementChild
  const width = element.getBoundingClientRect().width
  return width ? span.getBoundingClientRect().width / width * 100 : Number.parseFloat(span.style.width)
}

export function captureMotion(root) {
  if (reduceMotion()) return null
  return {
    values:new Map(values(root).map(([key,el])=>[key,el.querySelector('.value-visual')?.textContent ?? el.textContent.trim()])),
    bars:[...root.querySelectorAll('.meter')].map(visibleMeter),
  }
}

export function playMotion(root, previous) {
  if (!previous || reduceMotion()) return
  const active = []
  for (const [key,element] of values(root)) {
    const exact = element.textContent.trim()
    const next = parseLabel(exact)
    const last = parseLabel(previous.values.get(key) ?? '')
    if (!last || !next || last.unit !== next.unit || last.value === next.value) continue
    const visual = document.createElement('span')
    visual.className = 'value-visual'
    visual.ariaHidden = 'true'
    visual.textContent = previous.values.get(key)
    const accessible = document.createElement('span')
    accessible.className = 'sr-only'
    accessible.textContent = exact
    element.replaceChildren(visual,accessible)
    active.push({ element,visual,last,next,exact })
  }
  for (const [i,element] of [...root.querySelectorAll('.meter')].entries()) {
    const span=element.firstElementChild
    const from=previous.bars[i]
    const to=Number.parseFloat(span.style.width)
    if (Number.isFinite(from) && Math.abs(from-to)>.5) span.animate([{width:from+'%'},{width:to+'%'}],{duration:230,easing:'cubic-bezier(.2,.7,.25,1)'})
  }
  if (!active.length) return
  const begin = performance.now()
  const step = now => {
    if (!active[0].element.isConnected) return
    const t = reduceMotion() ? 1 : Math.min(1,(now-begin)/220)
    const ease = 1-(1-t)**3
    for (const {element,visual,last,next,exact} of active) {
      if (t===1) {
        element.textContent=exact
        continue
      }
      const current=last.value+(next.value-last.value)*ease
      visual.textContent=(next.plus && current>0 ? '+' : '')+number(current,next.precision)+next.unit
    }
    if (t<1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

export function enterPage(page) {
  if (reduceMotion()) return
  page.getAnimations().forEach(animation=>animation.cancel())
  page.animate([{opacity:.52,transform:'translateY(7px) scale(.997)'},{opacity:1,transform:'none'}],{duration:210,easing:'cubic-bezier(.2,.8,.3,1)'})
}
