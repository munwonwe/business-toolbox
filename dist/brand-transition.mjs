const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const holdUntil=4800
const dissolveTime=950

export function startBrandIntro(enabled=true){
  const intro=document.getElementById('brand-intro')
  if(!enabled||reduced.matches||typeof intro.showModal!=='function')return
  if(performance.getEntriesByType('navigation')[0]?.type==='back_forward')return
  const picture=intro.querySelector('img')
  const skip=intro.querySelector('button')
  const abort=new AbortController()
  const options={signal:abort.signal}
  let timer
  let fallback
  function finish(){
    clearTimeout(timer)
    clearTimeout(fallback)
    abort.abort()
    if(intro.open)intro.close()
    intro.classList.remove('intro-transfer')
  }
  function dissolve(){
    intro.classList.add('intro-transfer')
    fallback=setTimeout(finish,dissolveTime+50)
  }
  function open(){
    if(abort.signal.aborted||reduced.matches||document.body.dataset.screen!=='welcome'||!picture.naturalWidth)return
    try { intro.showModal() } catch { return }
    skip.focus({preventScroll:true})
    timer=setTimeout(dissolve,holdUntil)
  }

  skip.addEventListener('click',finish,options)
  intro.addEventListener('cancel',event=>{event.preventDefault();finish()},options)
  intro.addEventListener('animationend',event=>{
    if(event.target===intro&&event.animationName==='intro-dissolve')finish()
  },options)
  reduced.addEventListener('change',finish,options)
  window.addEventListener('hashchange',finish,options)
  window.addEventListener('pagehide',finish,options)
  if(picture.complete)open()
  else {
    const deadline=performance.now()+1000
    picture.addEventListener('load',()=>{
      if(performance.now()<=deadline)open()
      else finish()
    },{...options,once:true})
    picture.addEventListener('error',finish,{...options,once:true})
  }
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
