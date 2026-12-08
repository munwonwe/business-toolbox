const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const onceKey='toolbox-v3-intro-seen'
let seen=false

export function startBrandIntro(){
  const intro=document.getElementById('brand-intro')
  const source=intro.querySelector('img')
  const target=document.querySelector('[data-brand-target]')
  if(!target||seen||reduced.matches||typeof intro.showModal!=='function'||!source.animate) return
  try { if(sessionStorage.getItem(onceKey))return } catch {}
  seen=true
  try { sessionStorage.setItem(onceKey,'1') } catch {}
  try { intro.showModal() } catch { return }
  intro.querySelector('button').focus({preventScroll:true})
  target.dataset.introTarget=''
  let animation
  const timer=setTimeout(transfer,1100)

  function finish(){
    clearTimeout(timer)
    animation?.cancel()
    delete target.dataset.introTarget
    intro.classList.remove('intro-transfer')
    if(intro.open)intro.close()
    reduced.removeEventListener('change',finish)
    window.removeEventListener('hashchange',finish)
  }
  function transfer(){
    if(!intro.open||reduced.matches||!target.isConnected)return finish()
    const start=source.getBoundingClientRect()
    const end=target.getBoundingClientRect()
    if(!end.width)return finish()
    const x=end.left+end.width/2-start.left-start.width/2
    const y=end.top+end.height/2-start.top-start.height/2
    intro.classList.add('intro-transfer')
    animation=source.animate([{transform:'none'},{transform:`translate(${x}px,${y}px) scale(${end.width/start.width})`}],
      {duration:790,easing:'cubic-bezier(.58,.06,.22,1)',fill:'forwards'})
    animation.finished.then(finish,finish)
  }
  intro.addEventListener('cancel',finish,{once:true})
  intro.querySelector('button').addEventListener('click',finish,{once:true})
  window.addEventListener('hashchange',finish,{once:true})
  reduced.addEventListener('change',finish,{once:true})
}

const fineMotion=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)')
let frame=0
let active
function resetTilt(){
  cancelAnimationFrame(frame)
  frame=0
  if(!active)return
  for(const name of ['tilt-x','tilt-y','light-x','light-y','art-x','art-y'])active.style.removeProperty('--'+name)
  active=null
}
document.addEventListener('pointermove',event=>{
  if(!fineMotion.matches||event.pointerType!=='mouse')return
  const card=event.target.closest('[data-tilt]')
  if(!card)return resetTilt()
  if(active!==card){resetTilt(); active=card}
  cancelAnimationFrame(frame)
  frame=requestAnimationFrame(()=>{
    const bounds=card.getBoundingClientRect()
    const x=(event.clientX-bounds.left)/bounds.width
    const y=(event.clientY-bounds.top)/bounds.height
    card.style.setProperty('--tilt-x',(0.5-y)*9+'deg')
    card.style.setProperty('--tilt-y',(x-0.5)*11+'deg')
    card.style.setProperty('--light-x',x*100+'%')
    card.style.setProperty('--light-y',y*100+'%')
    card.style.setProperty('--art-x',(x-0.5)*10+'px')
    card.style.setProperty('--art-y',(y-0.5)*8+'px')
  })
})
document.addEventListener('pointerout',event=>{
  if(active&&active.contains(event.target)&&!active.contains(event.relatedTarget))resetTilt()
})
fineMotion.addEventListener('change',resetTilt)
window.addEventListener('hashchange',resetTilt)
