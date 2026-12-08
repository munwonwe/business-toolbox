import { startBrandIntro } from './brand-transition.mjs'
import { cashflowPage, improvePage, guidesPage, tasksPage, healthPanel, dashboardOutlook } from './business-views.mjs'
import { welcome } from './brand.mjs'
import { salesPage, materialPage, stockPage, workforcePage, sensitivityPage, pricingPage, loansPage, costsPage, utilitiesPage, reportsPage, dataPage, startupExtras, channelExtras, dashboardExtras, reportSpec, reportTable, editor, names, importColumns, suggestMapping, directory } from './max-views.mjs'
import { blankMax, shopMax, expandShop, normalize, csvRows, dayNow, asDate } from './max-model.mjs'
import { mountCharts } from './charts.mjs'
import { captureMotion, playMotion, enterPage, reduceMotion } from './motion.mjs'
import { startState, saveState, validateBackup, fresh, newShop, example, industries, purposes, csv } from './state.mjs'
import { parseNumeric, ratio, daysInMonth, reportRecord } from './engine.mjs'
import { icon, esc, button, link, head, panel, fields, field, note, table, won, pct, empty, number, formula } from './ui.mjs'
import { dashboard, breakPage, breakResult, monthlyPage, monthlyResult, goalPage, goalResult, recordsPage, calcContext, bound, money, signed, choice, text, monthLabel } from './core-views.mjs'
import {
  productsPage, productsResult, laborPage, laborResult, channelsPage, channelsResult, simulationPage, simulationResult,
  investmentPage, investmentResult, diagnosisPage,
} from './tools-views.mjs'

const starting=startState()
let data=starting.data
let saveError=starting.error ?? ''
let protection=Boolean(starting.error)
let saveTimer
let notifyTimer
let dialogTask
let lastToastAt=0
let liveFrame=0
let dialogCloseTimer
let drawerTrigger
const closedGroups=new Set()
const invalid=new Map()
let previousWrite=null
let previousShopId=null
let undoCSV=null
const view={productSearch:'',productSort:'월 공헌이익'}
const getShop=()=>data.shops.find(item=>item.id===data.selected)
const route=()=>Object.hasOwn(screens,location.hash.slice(1)) ? location.hash.slice(1) : data.shops.some(shop=>!shop.demo) ? 'home' : 'welcome'
const page=document.getElementById('page')
const sidebar=document.getElementById('sidebar')
const top=document.getElementById('top')
const dialog=document.getElementById('dialog')
const toast=document.getElementById('toast')
const importFile=document.getElementById('import-file')
const extraFile=document.getElementById('max-file')
const shell=document.querySelector('.shell')
const bottomNav=document.getElementById('mobile-nav')
const bottomResult=document.getElementById('mobile-result')
const mobile=matchMedia('(max-width: 850px)')
const main=document.getElementById('main')
const quickNav=[['home','대시보드','home'],['sales','오늘 장사','calendar'],['break','손익분기점','target'],['cashflow','현금흐름','wallet']]
const compactResult={break:'손익분기점 결과',monthly:'손익과 현금 결과',goal:'목표 매출 결과',products:'상품별 수익 비교',labor:'등록 직원 비용',channels:'주문 수익과 월 정산',simulation:'월 영업이익 비교',investment:'필요 자금과 회수'}
const navGroups=[
  ['운영 현황',[['welcome','서비스 홈','shop'],['home','경영 대시보드','home'],['sales','오늘의 장사','calendar'],['records','월별 경영 실적','document'],['tasks','경영 일정','clock']]],
  ['손익과 목표',[['break','손익분기점','target'],['goal','목표 수익','invest'],['monthly','월 매출·수익','wallet'],['cashflow','현금흐름 · 정산','wallet'],['costs','비용 구조','chart']]],
  ['상품과 운영',[['products','상품 원가·마진','cube'],['materials','원재료 · 레시피','cube'],['stock','재고 · 폐기','slider'],['labor','인건비·직원 고용','people'],['workforce','직원 근무 기록','calendar'],['channels','배달·판매채널','truck'],['pricing','가격 · 할인 분석','percent']]],
  ['창업과 분석',[['simulation','경영 시뮬레이터','slider'],['sensitivity','민감도 분석','invest'],['diagnosis','종합 경영 진단','spark'],['improve','경영 개선 분석','chart'],['investment','창업비·투자금 회수','chart'],['loans','대출 · 자금 관리','wallet']]],
  ['보고서와 설정',[['utilities','세금 · 노무 도구','percent'],['guides','사장님 정보센터','info'],['reports','경영 보고서','document'],['data','가져오기 · 백업','download'],['settings','가게·데이터 관리','settings']]],
]
const allNav=navGroups.flatMap(([,rows])=>rows)
const basicNav=new Set(['welcome','home','sales','break','goal','products','reports','cashflow','tasks','guides','settings'])
const screens=Object.assign(Object.create(null),{
  welcome:shop=>welcome(shop,{...view,theme:data.theme}),home:shop=>dashboard(expandShop(shop),dashboardExtras(shop,view)+dashboardOutlook(shop)),
  cashflow:shop=>cashflowPage(shop,view),improve:shop=>improvePage(shop,view),guides:shop=>guidesPage(shop,view),tasks:shop=>tasksPage(shop,view),
  break:breakPage,monthly:monthlyPage,goal:goalPage,products:shop=>productsPage(shop,view),
  labor:laborPage,channels:shop=>channelsPage(shop)+channelExtras(shop,view),simulation:simulationPage,investment:shop=>investmentPage(shop)+startupExtras(shop,view,data.shops),diagnosis:shop=>diagnosisPage(expandShop(shop),healthPanel(shop)),records:recordsPage,settings:settingsPage,
  sales:shop=>salesPage(shop,view),materials:materialPage,stock:shop=>stockPage(shop,view),workforce:shop=>workforcePage(shop,view),
  sensitivity:shop=>sensitivityPage(shop,view),pricing:shop=>pricingPage(shop,view),loans:shop=>loansPage(shop,view),
  costs:costsPage,utilities:shop=>utilitiesPage(shop,view),reports:shop=>reportsPage(shop,view),data:shop=>dataPage(shop,view),
})
const results={break:breakResult,monthly:monthlyResult,goal:goalResult,products:shop=>productsResult(shop,view),labor:laborResult,channels:channelsResult,simulation:simulationResult,investment:investmentResult}
const listTitles={costs:'비용',products:'상품',staff:'직원',channels:'채널',scenarios:'시나리오'}
const labelFor = routeName=>navGroups.flatMap(group=>group[1]).find(([key])=>key===routeName)?.[1] ?? '경영 대시보드'
const iconButton=(pict,label,action,className='')=>`<button type="button" class="iconbtn ${className}" data-action="${action}" aria-label="${label}" title="${label}">${icon(pict)}</button>`
function tell(text, kind='info') {
  toast.innerHTML=`${icon(kind==='success'?'check':'info')}<span>${esc(text)}</span>`
  clearTimeout(notifyTimer)
  notifyTimer=setTimeout(()=>toast.replaceChildren(),3300)
}
function saveNow(announce=false) {
  clearTimeout(saveTimer)
  saveTimer=null
  const previous=saveError
  if(!protection) {
    try {
      saveState(data)
      saveError=''
    } catch {
      saveError='이 브라우저에 저장할 수 없습니다. JSON 백업으로 현재 작업을 보관하세요.'
    }
  }
  updateStatus(false)
  if(announce && saveError && saveError!==previous) tell(saveError)
  if(announce && !saveError && Date.now()-lastToastAt>11000) {
    lastToastAt=Date.now()
    tell('변경사항을 저장했어요.','success')
  }
  return !saveError
}
function persist(immediate=false) {
  if(immediate) return saveNow()
  clearTimeout(saveTimer)
  updateStatus(true)
  saveTimer=setTimeout(()=>saveNow(true),240)
}
function saveMessage(text) {
  if(!saveError) lastToastAt=Date.now()
  tell(saveError || text,saveError?'info':'success')
}
function updateStatus(pending) {
  const badge=document.querySelector('.save-state')
  if(!badge) return
  const label=saveError ? '저장 제한' : pending ? '저장 중' : '브라우저 저장'
  badge.classList.toggle('warn',Boolean(saveError))
  badge.innerHTML=`${icon(saveError?'info':pending?'save':'check')}<span>${label}</span>`
  badge.setAttribute('aria-label',saveError || label)
  badge.title=saveError || label
}
function chrome(shop,key) {
  document.documentElement.dataset.theme=data.theme
  document.body.classList.toggle('collapsed',data.collapsed)
  document.querySelector('meta[name=theme-color]').content=data.theme==='dark'?'#1B211F':'#F3F2EC'
  const navItems=rows=>rows.filter(([id])=>shopMax(shop).preset==='전체 메뉴'||basicNav.has(id)||id===key).map(([id,label,pict])=>`<a class="navitem" href="#${id}" aria-label="${label}" title="${label}" ${id===key?'aria-current="page"':''}>${icon(pict)}<span>${label}</span></a>`).join('')
  sidebar.innerHTML=`<div class="drawer-head"><a class="brand" href="#home" aria-label="사장님 계산기 홈"><img src="./dist/pig.svg" alt=""><div class="brand-copy"><strong>사장님 계산기</strong><small>Business Toolbox</small></div></a>${iconButton('close','전체 메뉴 닫기','drawer-close','drawer-close')}</div>
  <div class="shop-select"><span class="shopmark">${icon('shop')}</span><div class="shop-copy"><small>선택한 가게</small><strong>${esc(shop.name)}</strong></div><span class="chevron">${icon('chevron')}</span>
  <select id="shop-switch" aria-label="가게 선택">${data.shops.map(s=>`<option value="${esc(s.id)}"${s.id===shop.id?' selected':''}>${esc(s.name + (s.demo?' (가상)':''))}</option>`).join('')}</select></div>
  <div class="max-tools">${button('기능 검색','mx-search','slider')}${button('즐겨찾기','mx-favorites','spark')}</div>
  <nav aria-label="경영 도구">${navGroups.map(([section,rows])=>{
    if(!navItems(rows)) return ''
    const open=data.collapsed&&!mobile.matches || !closedGroups.has(section) || rows.some(([id])=>id===key)
    return `<details class="navgroup" data-section="${section}"${open?' open':''}><summary>${section}${icon('chevron')}</summary><div class="nav-links">${navItems(rows)}</div></details>`
  }).join('')}</nav>
  <div class="sidefoot"><button class="btn subtle" type="button" data-action="collapse" aria-label="${data.collapsed?'메뉴 펼치기':'사이드바 접기'}" title="${data.collapsed?'메뉴 펼치기':'사이드바 접기'}">${icon('panel')}<span>사이드바 접기</span></button></div>`
  top.innerHTML=`<div class="crumb">${iconButton('menu','전체 메뉴 열기','drawer','mobile-menu')}<span class="muted">Business Toolbox</span><span class="muted" aria-hidden="true">/</span><b>${labelFor(key)}</b></div>
    <div class="top-actions"><span class="top-period">${icon('calendar')}${monthLabel(shop.profile.month)}</span><span class="save-state" role="status"></span>${iconButton('slider','기능 검색','mx-search')}${iconButton('info','도움말','help')}${iconButton(data.theme==='dark'?'sun':'moon',data.theme==='dark'?'라이트 모드':'다크 모드','theme')}</div>`
  bottomNav.innerHTML=quickNav.map(([id,label,pict])=>`<a class="mobile-tab" href="#${id}" ${id===key?'aria-current="page"':''}>${icon(pict)}<span>${label}</span></a>`).join('')
    +`<button class="mobile-tab" type="button" data-action="drawer" aria-controls="sidebar" aria-expanded="false">${icon('menu')}<span>전체 메뉴</span></button>`
  document.querySelector('.mobile-menu').setAttribute('aria-controls','sidebar')
  syncDrawerState(document.body.classList.contains('menu-open'))
  updateStatus(false)
}
function getExpanded(root) {
  return [...root.querySelectorAll('details')].filter(element=>root!==page || !element.closest('[data-live]')).map(element=>element.open)
}
function setExpanded(root, states) {
  if(!states) return
  const details=[...root.querySelectorAll('details')].filter(element=>root!==page || !element.closest('[data-live]'))
  if(details.length===states.length) details.forEach((element,i)=>element.open=states[i])
}
function updateMobileResult(host) {
  bottomResult.hidden=!host
  if(!host) return
  const primary=host.querySelector('.result-callout') ?? host.querySelector('.metric')
  const label=primary?.querySelector(':scope > span, :scope > .metric-label')?.textContent.trim() ?? compactResult[host.dataset.live]
  const value=primary?.querySelector(':scope > b, :scope > strong')?.textContent.trim() ?? '결과 보기'
  bottomResult.innerHTML=`<span>${esc(label)}</span><span class="mobile-result-value"><b>${esc(value)}</b>${icon('chevron')}</span>`
}
function refreshLive(animate=true) {
  cancelAnimationFrame(liveFrame)
  liveFrame=0
  const shop=getShop()
  const host=page.querySelector('[data-live]')
  if(host) {
    const expanded=getExpanded(host)
    const previous=animate?captureMotion(host):null
    host.innerHTML=invalid.size?empty('입력 오류를 수정하면 계산 결과가 갱신됩니다.'):results[host.dataset.live](expandShop(shop))
    setExpanded(host,expanded)
    if(!host.querySelector('h2')) host.setAttribute('aria-label','계산 결과')
    else host.setAttribute('aria-label',compactResult[host.dataset.live])
    host.setAttribute('tabindex','-1')
    updateMobileResult(host)
    playMotion(host,previous)
  } else updateMobileResult(null)
  mountCharts()
}
function queueLive() {
  if(!liveFrame) liveFrame=requestAnimationFrame(()=>refreshLive())
}
function render(preserve=true, openLast=false, previous=preserve?captureMotion(page):null) {
  const shop=getShop()
  const key=route()
  const open=preserve?getExpanded(page):null
  const host=preserve?page.querySelector('[data-live]'):null
  const resultOpen=host?getExpanded(host):null
  const focused=preserve?document.activeElement?.id:null
  document.body.dataset.screen=key
  chrome(shop,key)
  page.innerHTML=screens[key](shop)
  setExpanded(page,open)
  refreshLive(false)
  const nextHost=page.querySelector('[data-live]')
  if(nextHost) setExpanded(nextHost,resultOpen)
  playMotion(page,previous)
  if(openLast) {
    const editors=[...page.querySelectorAll('.tool-layout > div:first-child .stack-item')].filter(x=>!x.parentElement.closest('.stack-item'))
    const entry=editors.at(-1)
    if(entry) {
      entry.open=true
      entry.querySelector('input[data-type=text]')?.focus({preventScroll:true})
    }
  }
  for(const [path,{value,message}] of invalid) {
    const input=[...page.querySelectorAll('[data-field]')].find(item=>item.dataset.field===path)
    if(input){input.value=value; renderError(input,message)}
  }
  if(focused&&!openLast) document.getElementById(focused)?.focus({preventScroll:true})
  document.title=labelFor(key)+' · 사장님 계산기'
}
function syncDrawerState(open) {
  const visible=mobile.matches && open
  shell.inert=visible
  bottomNav.inert=visible
  bottomResult.inert=visible
  sidebar.inert=mobile.matches&&!visible
  document.querySelectorAll('[data-action=drawer]').forEach(button=>button.setAttribute('aria-expanded',String(visible)))
}
function drawer(open, trigger=null) {
  const wasOpen=document.body.classList.contains('menu-open')
  const visible=mobile.matches&&open
  if(visible) drawerTrigger=trigger
  document.body.classList.toggle('menu-open',visible)
  syncDrawerState(visible)
  if(visible) sidebar.querySelector('.drawer-close')?.focus()
  else if(wasOpen && mobile.matches) (drawerTrigger?.isConnected?drawerTrigger:document.querySelector('.mobile-menu'))?.focus({preventScroll:true})
}
function navigate(key) {
  if(route()===key) render(false)
  else location.hash=key
}
function setValue(target,path,value) {
  const keys=path.split('.')
  const key=keys.pop()
  const parent=keys.reduce((obj,part)=>obj[part],target)
  parent[key]=value
}
function renderError(input,message) {
  if(message) input.setAttribute('aria-invalid','true')
  else input.removeAttribute('aria-invalid')
  const error=document.getElementById(input.id+'-error')
  if(error) error.textContent=message
}
function checkInput(input, scope) {
  const {type,min,max,int}=input.dataset
  const value=input.value
  if(type==='number' || type==='range') {
    const checked=parseNumeric(value,{min:min==null?0:Number(min),max:max==null?1e13:Number(max),integer:int!==undefined})
    if(checked.error) return checked
    if(checked.value==null && input.getAttribute('aria-required')==='true' && scope==='dialog') return {error:'필수 입력 항목입니다.'}
    return checked
  }
  if(type==='date' && value && !asDate(value)) return {error:'올바른 날짜를 입력해 주세요.'}
  if(type==='month' && !/^(19\d{2}|[2-9]\d{3})-(0[1-9]|1[0-2])$/.test(value)) return {error:'연도와 월을 선택해 주세요.'}
  if(type==='checkbox') return {value:input.checked}
  if(input.getAttribute('aria-required')==='true' && !value.trim()) return {error:'필수 입력 항목입니다.'}
  return {value}
}
function handle(input, complete) {
  const path=input.dataset.field
  if(!path) return
  const type=input.dataset.type
  if((type==='select'||type==='month'||type==='checkbox')&&!complete) return
  let checked=checkInput(input,'page')
  const s=getShop()
  if(!checked.error && path==='profile.month' && s.profile.days>daysInMonth(checked.value)) checked={error:'기존 영업일 수가 이 달의 날짜 수를 초과합니다. 영업일을 먼저 줄여 주세요.'}
  if(!checked.error && path==='profile.refund' && checked.value > s.profile.revenue && s.profile.revenue!=null) checked={error:'차감액은 총판매액 이하여야 합니다.'}
  if(!checked.error && path==='profile.revenue' && checked.value!=null && s.profile.refund>checked.value) checked={error:'총판매액은 할인·환불 차감액 이상이어야 합니다.'}
  if(checked.error) {
    invalid.set(path,{value:input.value,message:checked.error})
    renderError(input,checked.error)
    queueLive()
    return
  }
  invalid.delete(path)
  renderError(input,'')
  if(path.startsWith('view.')) setValue({view},path,checked.value)
  else {
    setValue(s,path,checked.value)
    persist()
  }
  if(type==='range') {
    const counterpart=[...page.querySelectorAll('[data-field]')].find(el=>el!==input&&el.dataset.field===path)
    if(counterpart) counterpart.value=number(checked.value,10)
  } else if(type==='number') {
    const slider=[...page.querySelectorAll('[data-type=range]')].find(el=>el.dataset.field===path)
    if(slider && checked.value!=null) slider.value=Math.min(slider.max,Math.max(slider.min,checked.value))
  }
  if(complete && type==='number' && checked.value!=null) input.value=number(checked.value,10)
  if(complete && path==='name') chrome(s,route())
  if(complete && path.endsWith('.name')) {
    const summary=input.closest('details')?.querySelector('summary')
    if(summary?.firstChild?.nodeType===Node.TEXT_NODE) summary.firstChild.textContent=checked.value+' '
  }
  if(complete && input.hasAttribute('data-refresh')) render()
  else queueLive()
}
function settingsPage(shop) {
  const id=(key,label,options={})=>field(key,label,shop[key],options)
  return head('가게 설정 및 데이터 관리','가게를 바꾸거나 기록을 파일로 보관할 수 있어요.',button('가게 추가','new','plus','primary'))
    +`<div class="columns equal">`
    +panel('선택한 가게',`<div class="section-head"><p>${shop.demo?'가상 예시 가게':'사용자 가게'}</p></div>`+fields(
      id('name','가게 이름',{...text,required:true}),id('industry','업종',choice(industries)),id('purpose','이용 목적',choice(purposes)),
      shop.industry==='직접 설정'?id('customIndustry','업종 이름',text):''
    )+`<div class="actions" style="margin-top:12px">${button('가게 복제','duplicate-shop')}${button('가게 삭제','delete-shop','','danger')}</div>`)
    +panel('저장과 백업',`<div class="actions">${button('메뉴 표시 설정','mx-preset','settings')+button(data.introEnabled===false?'인트로 켜기':'인트로 끄기','toggle-intro','shop')}${button('마지막 확장 변경 취소','mx-undo','clock')}${link('가져오기 · 백업','data','download')}</div>`+note(saveError || '가게와 기록은 현재 브라우저에 저장돼요. 인터넷 연결과 별개로 기기를 옮기거나 브라우저 데이터를 삭제하면 기록이 사라질 수 있어요.',Boolean(saveError))
      +`<div class="actions">${button('전체 JSON 백업','json','download')}${button('JSON 백업 복원','import','save')}${button('월별 기록 CSV','csv','download')}${button('월별 기록 XLSX','xlsx','download')}${button('보고서 인쇄·PDF','print','document')}</div>`
      + `<div style="margin-top:12px">${formula('JSON에는 전체 가게와 화면 설정이 담깁니다. 복원하면 현재 브라우저의 데이터가 백업본으로 교체됩니다.','CSV와 XLSX에는 선택한 가게의 월별 실적이 담깁니다. PDF는 브라우저 인쇄 화면에서 PDF로 저장을 선택하세요.')}</div>`)
    +`</div>`+panel('가상 예시 가게',note('테스트용 카페를 추가해 모든 계산 결과를 살펴볼 수 있어요. 실제 기록과 별도로 저장됩니다.')+button('가상 예시 추가','demo','spark'))
}
function modal(title,body,submit,action,style='primary') {
  clearTimeout(dialogCloseTimer)
  delete dialog.dataset.closing
  dialog.innerHTML=`<form id="dialog-form" novalidate><h2 id="dialog-title">${title}</h2>${body}<div id="dialog-error" class="warn small" role="alert"></div><div class="actions">${button(action?'취소':'닫기','close')}${action?`<button class="btn ${style}" type="submit">${submit}</button>`:''}</div></form>`
  dialogTask=action
  if(!dialog.open) dialog.showModal()
}
function closeDialog() {
  if(!dialog.open || dialog.hasAttribute('data-closing')) return
  if(reduceMotion()) return dialog.close()
  dialog.dataset.closing=''
  dialogCloseTimer=setTimeout(()=>{
    dialog.close()
    delete dialog.dataset.closing
  },135)
}
dialog.addEventListener('cancel',event=>{event.preventDefault();closeDialog()})
function confirm(title,text,submit,action,style='danger') {
  modal(title,`<p>${esc(text)}</p>`,submit,action,style)
}
function newDialog() {
  modal('가게 시작하기','<p>이름과 업종을 고르면 가게에 맞는 비용 항목을 안내해요.</p>'+fields(
    field('name','가게 이름','',{...text,wide:true,required:true}),
    field('purpose','이용 목적',purposes[0],choice(purposes,false)),
    field('industry','업종',industries[0],choice(industries,false)),
    `<div id="custom-industry" class="wide" hidden>${field('customIndustry','업종 이름','',text)}</div>`
  ),'가게 만들기',input=>{
    const shop=newShop(input.name.trim(),input.industry,input.purpose)
    shop.customIndustry=input.customIndustry.trim()
    data.shops.push(shop)
    useShop(shop.id)
    navigate(input.purpose==='창업 준비'?'investment':'break')
    saveMessage('새 가게를 저장했어요.')
  })
}
function help() {
  modal('계산기 도움말',`<p>손익분기점에서 월 매출·고정비·변동비를 입력하면 다른 계산 도구에서도 같은 값을 사용합니다.</p><dl class="defs">${[
    ['손익분기점','적자를 피하는 최소 매출'],['고정비','손님이 없어도 발생하는 비용'],['변동비','상품을 팔 때 함께 늘어나는 비용'],['공헌이익','매출에서 변동비를 빼고 고정비와 이익에 남는 돈'],['안전마진','매출이 얼마나 줄면 손익분기점에 도달하는지 보여주는 값'],['영업이익','매출에서 매장을 운영하는 비용을 뺀 이익'],['현금흐름','실제로 들어오고 나가는 돈의 흐름']
  ].map(([term,description])=>`<dt>${term}</dt><dd>${description}</dd>`).join('')}</dl><p>경영 판단용 추정치입니다. 세금과 법정 고용 부담은 본인에게 적용되는 금액을 직접 입력하세요.</p>`)
}
function recordDialog(month) {
  const shop=getShop()
  const item=month?shop.records.find(entry=>entry.month===month):{...fresh('records'),month:shop.recordsMonth || shop.profile.month}
  if(!item) return
  const emptyField=(key,label,options)=>field(key,label,item[key],options)
  const vals=[['cogs','매출원가'],['variable','기타 변동비'],['fixed','기타 고정비'],['labor','인건비'],['rent','임대료'],['tax','예상 또는 실제 세금']]
  modal(month?'월 실적 수정':'월 실적 추가',`<p>인건비와 임대료는 별도로 합산해요. 기타 고정비에 다시 넣지 마세요.</p>`+fields(
    emptyField('month','실적 월',{type:'month',required:true}),
    emptyField('revenue','할인·환불 차감 후 매출',{...money,required:true}),
    emptyField('days','실제 영업일 수',{unit:'일',max:31,integer:true}),
    ...vals.map(([key,label])=>emptyField(key,label,money)),
    emptyField('cash','월 실제 현금흐름',signed),
    emptyField('memo','특이사항 및 메모',{type:'textarea',wide:true})
  ),'실적 저장',entry=>{
    if(entry.days>daysInMonth(entry.month)) throw Error('영업일이 선택한 달의 날짜 수를 초과합니다.')
    if(shop.records.some(record=>record.month===entry.month&&record.month!==month)) throw Error('이미 이 달의 실적이 있습니다. 기존 실적을 수정해 주세요.')
    if(month) shop.records.splice(shop.records.indexOf(item),1,entry)
    else shop.records.push(entry)
    shop.recordsMonth=entry.month
    persist(true)
    render()
    saveMessage('월 실적을 저장했어요.')
  })
}
dialog.addEventListener('submit',event=>{
  event.preventDefault()
  if(!dialogTask || dialog.hasAttribute('data-closing')) return
  const inputs=[...dialog.querySelectorAll('[data-field]')]
  const payload={}
  for(const input of inputs) {
    const checked=checkInput(input,'dialog')
    renderError(input,checked.error??'')
    if(checked.error) {input.focus(); return}
    payload[input.dataset.field]=checked.value
  }
  try {
    dialogTask(payload)
    closeDialog()
  } catch(error) {
    dialog.querySelector('#dialog-error').textContent=error.message
  }
})
dialog.addEventListener('change',event=>{
  if(event.target.dataset.field==='industry') document.getElementById('custom-industry').hidden=event.target.value!=='직접 설정'
})
function useShop(id) {
  for(const key of Object.keys(view))if(key.startsWith('decision'))delete view[key]
  const previous=route()==='home'?captureMotion(page):null
  data.selected=id
  view.incoming=null
  invalid.clear()
  drawer(false)
  persist(true)
  render(false,false,previous)
}
function download(name,type,content) {
  const key=URL.createObjectURL(new Blob([content],{type}))
  const anchor=document.createElement('a')
  anchor.href=key
  anchor.download=name
  anchor.click()
  setTimeout(()=>URL.revokeObjectURL(key),1000)
}
function recordRows(shop) {
  const header=['월','순매출','영업일','매출원가','기타 변동비','기타 고정비','인건비','임대료','영업이익','세금','현금흐름','메모','데이터 종류']
  return [header,...[...shop.records].sort((a,b)=>b.month.localeCompare(a.month)).map(item=>[item.month,item.revenue,item.days,item.cogs,item.variable,item.fixed,item.labor,item.rent,reportRecord(item).profit,item.tax,item.cash,item.memo,shop.demo?'가상 예시':'입력 기록'])]
}
function printReport(shop) {
  if(invalid.size) return tell('입력 오류를 수정한 뒤 보고서를 인쇄해 주세요.')
  const {result:r,profit:q,p,target}=calcContext(expandShop(shop))
  document.getElementById('report').innerHTML=`<h1>경영 분석 보고서</h1><p>${esc(shop.name)} · ${monthLabel(p.month)} · ${shop.demo?'가상 예시':'사용자 입력'} · 원 단위</p>
    <section><h2>월 운영 분석</h2>${table(['항목','결과'],[['순매출',won(r?.revenue)],['월 고정비',won(r?.fixed)],['월 변동비',won(r?.variable)],['월 손익분기점',won(r?.breakeven,true)],['월 영업이익',won(r?.profit)],['영업이익률',pct(r?.profitRate)],['매출 안전마진율',pct(r?.safetyRate)],['목표 수익 달성 필요 매출',won(target,true)],['예상 세후이익',won(q.after)],['잔여 현금',won(q.residual)]])}</section>
    <section><h2>월별 기록</h2>${table(['월','순매출','영업이익','현금흐름'],[...shop.records].sort((a,b)=>b.month.localeCompare(a.month)).map(item=>[item.month,won(item.revenue),won(reportRecord(item).profit),won(item.cash)]))}</section>
    <p class="small">영업이익은 순매출에서 고정비와 변동비를 뺀 값입니다. 보고서는 입력한 데이터의 경영 분석용입니다.</p>`
  window.print()
}
function goMode(shop,mode) {
  if(mode==='상세'&&!shop.costs.length) {
    if(shop.profile.fixed!=null) shop.costs.push({...fresh('costs'),name:'간편 모드 고정비 합계',amount:shop.profile.fixed})
    if(shop.profile.rate!=null) shop.costs.push({...fresh('costs'),name:'간편 모드 변동비율',kind:'변동비',type:'매출 비율',rate:shop.profile.rate})
  }
  shop.profile.mode=mode
  invalid.clear()
  persist(true)
  render(false)
}
async function action(command, control) {
  const [action,key,index]=command.split(':')
  const shop=getShop()
  if(action.startsWith('mx-')) return maxAction(action,key,index,control)
  if(action==='drawer') return drawer(!document.body.classList.contains('menu-open'),control)
  if(action==='drawer-close') return drawer(false)
  if(action==='show-result') {
    const result=page.querySelector('[data-live]')
    if(result) {
      result.focus({preventScroll:true})
      result.scrollIntoView({behavior:reduceMotion()?'instant':'smooth',block:'start'})
    }
    return
  }
  if(action==='toggle-intro') {
    data.introEnabled=data.introEnabled===false
    const enabled=data.introEnabled
    persist(true)
    render()
    page.querySelector('[data-action=toggle-intro]')?.focus()
    tell(enabled?'다음 서비스 홈 방문에 인트로를 표시합니다.':'인트로를 껐습니다.')
    return
  }
  if(action==='theme') {
    data.theme=data.theme==='dark'?'light':'dark'
    persist(true)
    chrome(shop,route())
    if(route()==='welcome') render()
    mountCharts(true)
    document.querySelector(route()==='welcome'?'.landing-top [data-action=theme]':'#top [data-action=theme]')?.focus({preventScroll:true})
    return
  }
  if(action==='collapse') {
    data.collapsed=!data.collapsed
    persist(true)
    chrome(shop,route())
    document.querySelector('[data-action=collapse]')?.focus({preventScroll:true})
    return
  }
  if(action==='new') return newDialog()
  if(action==='help') return help()
  if(action==='close') return closeDialog()
  if(action==='mode') return goMode(shop,key)
  if(action==='record') return recordDialog(key)
  if(action==='record-del') return confirm('월 실적 삭제',`${key} 실적을 삭제할까요?`,'기록 삭제',()=>{
    shop.records=shop.records.filter(row=>row.month!==key)
    persist(true)
    render()
  })
  if(action==='json') return download('business-toolbox-backup.json','application/json;charset=utf-8',JSON.stringify(data,null,2))
  if(action==='csv') return download('business-toolbox-monthly.csv','text/csv;charset=utf-8',csv(recordRows(shop)))
  if(action==='xlsx') {
    try {
      const { xlsx }=await import('./xlsx.mjs')
      return download('business-toolbox-monthly.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',xlsx(recordRows(shop)))
    } catch {
      tell('XLSX 파일을 만들지 못했습니다. CSV로 기록을 내보낼 수 있습니다.')
    }
    return
  }
  if(action==='import') return importFile.click()
  if(action==='print') return printReport(shop)
  if(action==='demo'||action==='duplicate-shop') {
    const next=action==='demo'?example():structuredClone(shop)
    if(action==='demo'&&route()==='welcome'){const existing=data.shops.find(s=>s.demo);if(existing){useShop(existing.id);navigate('home');return}}
    if(action==='duplicate-shop') {
      next.id=crypto.randomUUID()
      next.name=(next.name+' 복사본').slice(0,80)
    }
    data.shops.push(next)
    useShop(next.id)
    if(action==='demo') navigate('home')
    saveMessage(action==='demo'?'가상 예시 가게를 추가했어요.':'가게와 기록을 복제했어요.')
    return
  }
  if(action==='delete-shop') return confirm('가게 삭제',`${shop.name}의 비용·상품·실적·시나리오를 삭제할까요?`,'가게 삭제',()=>{
    data.shops=data.shops.filter(entry=>entry.id!==shop.id)
    if(!data.shops.length) data.shops.push(newShop())
    useShop(data.shops[0].id)
    saveMessage('가게를 삭제했어요.')
  })
  if(action==='source') {
    shop.profile.source=key
    persist(true)
    refreshLive()
    saveMessage(`가게 손익에 ${key}을 적용했어요.`)
    return
  }
  if(action==='reset') return confirm('입력 초기화','이 도구의 입력값을 초기화할까요? 미리 보관하려면 가게 설정에서 JSON 백업을 만들 수 있어요.','초기화',()=>{
    const blank=newShop()
    if(key==='profile') {
      const toClear=['revenue','refund','fixed','rate','days','hours','ticket','visits','vatRate','revenueAdjustment','mode','source','laborSource']
      for(const field of toClear) shop.profile[field]=blank.profile[field]
      shop.costs=[]
    } else if(key==='goal') {
      for(const field of ['target','targetType','capacity','rentBudget']) shop.profile[field]=blank.profile[field]
    } else {
      shop[key]=blank[key]
      if(key==='cash') for(const field of ['depreciation','cogsBreakdown','owner','ownerType','ownerHourly','ownerHours']) shop.profile[field]=blank.profile[field]
    }
    invalid.clear()
    persist(true)
    render()
  })
  if(action==='add'||action==='copy') {
    const value=action==='add'?fresh(key):structuredClone(shop[key][Number(index)])
    if(action==='copy') {value.name=(value.name+' 복사본').slice(0,80);if(value.id)value.id=crypto.randomUUID()}
    shop[key].push(value)
    persist(true)
    render(true,true)
    return
  }
  if(action==='add-ingredient') {
    shop.products[Number(key)].ingredients.push(fresh('ingredients'))
    persist(true)
    render()
    const path=`products.${key}.ingredients.${shop.products[Number(key)].ingredients.length-1}.name`
    let group=[...page.querySelectorAll('[data-field]')].find(el=>el.dataset.field===path)?.closest('details')
    while(group) {group.open=true;group=group.parentElement.closest('details')}
    return
  }
  if(action==='del'||action==='del-ingredient') {
    const list=action==='del'?shop[key]:shop.products[Number(key)].ingredients
    const removed=list[Number(index)]
    if(key==='products'&&shopMax(shop).recipes.some(r=>r.product===removed.id))return tell('연결된 레시피 재료를 먼저 삭제하세요.')
    if(key==='staff'&&shopMax(shop).shifts.some(r=>r.worker===removed.id))return tell('연결된 근무 기록을 먼저 삭제하세요.')
    return confirm((listTitles[key]??'재료')+' 삭제',`${list[Number(index)].name} 항목을 삭제할까요?`,'항목 삭제',()=>{
      list.splice(Number(index),1)
      invalid.clear()
      persist(true)
      render()
    })
  }
}
importFile.addEventListener('change',async()=>{
  const picked=importFile.files[0]
  importFile.value=''
  if(!picked) return
  try {
    if(picked.size>10*1024*1024) throw Error('10MB 이하의 백업 파일을 선택해 주세요.')
    const checked=validateBackup(JSON.parse(await picked.text()))
    confirm('JSON 백업 복원',`백업에 있는 가게 ${checked.shops.length}개로 현재 데이터를 교체할까요?`,'백업 복원',()=>{
      saveState(checked)
      data=checked
      protection=false
      previousWrite=null
      invalid.clear()
      saveNow()
      render(false)
      saveMessage('백업을 복원했어요.')
    },'primary')
  } catch(error) {
    const reason=error instanceof SyntaxError?'올바른 JSON 파일을 선택해 주세요.':error.message
    modal('백업을 읽을 수 없어요',`<p>${esc(reason)}</p>`)
  }
})
document.addEventListener('click',event=>{
  const control=event.target.closest('[data-action]')
  if(control) action(control.dataset.action,control)
  const group=event.target.closest('.navgroup > summary')?.parentElement
  if(group) {
    if(group.open) closedGroups.add(group.dataset.section)
    else closedGroups.delete(group.dataset.section)
  }
  if(event.target.closest('#veil')) drawer(false)
  if(event.target.closest('a[href="#main"]')) {event.preventDefault();main.focus()}
  if(event.target.closest('#sidebar a[href^="#"]')) drawer(false)
})
page.addEventListener('input',event=>handle(event.target,false))
page.addEventListener('change',event=>handle(event.target,true))
sidebar.addEventListener('change',event=>{if(event.target.id==='shop-switch') useShop(event.target.value)})
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&document.body.classList.contains('menu-open')) drawer(false)
  if(event.key==='Tab'&&document.body.classList.contains('menu-open')) {
    const stops=[...sidebar.querySelectorAll('a,button,summary,select')].filter(item=>item.getClientRects().length && !item.closest('details:not([open]) > .nav-links'))
    if(event.shiftKey&&document.activeElement===stops[0]) {event.preventDefault();stops.at(-1)?.focus()}
    else if(!event.shiftKey&&document.activeElement===stops.at(-1)) {event.preventDefault();stops[0]?.focus()}
  }
})
mobile.addEventListener('change',()=>{
  drawer(false)
  chrome(getShop(),route())
})
function keyboardInset() {
  const viewport=window.visualViewport
  if(viewport?.scale!==1) return
  document.documentElement.style.setProperty('--keyboard-inset',Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)+'px')
}
window.visualViewport?.addEventListener('resize',keyboardInset)
window.visualViewport?.addEventListener('scroll',keyboardInset)
window.addEventListener('hashchange',()=>{
  invalid.clear()
  drawer(false)
  if(!['welcome','home'].includes(route())) {
    data.navigation??={recent:[],favorites:[]}
    data.navigation.recent=[route(),...data.navigation.recent.filter(key=>key!==route())].slice(0,8)
    persist(true)
  }
  render(false)
  window.scrollTo(0,0)
  main.focus({preventScroll:true})
  enterPage(page)
})
window.addEventListener('pagehide',()=>{if(saveTimer)saveNow()})
render(false)
if(route()==='welcome')startBrandIntro(data.introEnabled!==false)
enterPage(page)
if(!saveError) persist(true)

function applyMax(next, message){
  const valid=validateBackup(next)
  if(protection)throw Error('기존 저장 데이터를 읽지 못했습니다. 먼저 유효한 JSON을 복원해 주세요.')
  saveState(valid)
  clearTimeout(saveTimer)
  saveTimer=null
  previousWrite=data
  previousShopId=next.selected
  undoCSV=null
  data=valid
  saveError=''
  render()
  saveMessage(message)
}
function mutation(edit,message){
  const next=structuredClone(data)
  const shop=next.shops.find(s=>s.id===next.selected)
  shop.max??=blankMax()
  edit(shop,shop.max,next)
  applyMax(next,message)
}
function maxEditor(kind,id,date,defaults={}){
  const shop=structuredClone(getShop())
  if(!names[kind])return
  if(kind==='recipes')shop.products.forEach(p=>{p.id??=crypto.randomUUID()})
  if(kind==='shifts')shop.staff.forEach(p=>{p.id??=crypto.randomUUID()})
  const rows=shopMax(shop)[kind]
  const found=rows.find(row=>row.id===id)
  const original=found??{...defaults,...(date?{date}:{})}
  modal((found?'수정 · ':'추가 · ')+names[kind],editor(shop,kind,original),'저장',input=>{
    const record={id:found?.id??crypto.randomUUID(),...normalize(kind,input)}
    mutation((current,mx)=>{
      if(kind==='cashEvents'&&mx.cashEvents.some(row=>row.id!==found?.id&&row.date===record.date&&row.kind===record.kind&&row.name===record.name)
        &&(!found||found.date!==record.date||found.kind!==record.kind||found.name!==record.name))throw Error('같은 예정일·구분·이름의 입출금 일정이 있습니다.')
      if(kind==='recipes')current.products.forEach((p,i)=>{p.id??=shop.products[i].id})
      if(kind==='shifts')current.staff.forEach((p,i)=>{p.id??=shop.staff[i].id})
      if(kind==='materials'){
        record.history=[...(found?.history??[])]
        if(!found || found.price!==record.price)record.history.push({date:dayNow(),price:record.price})
      }
      if(kind==='moves'&&record.price==null)record.price=mx.stock.find(r=>r.id===record.item)?.price??null
      mx[kind]=found?mx[kind].map(row=>row.id===found.id?record:row):[...mx[kind],record]
    },names[kind]+' 저장 완료')
  })
}
function searchContent(query='',filter='all'){
  const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const state=data.navigation??{favorites:[],recent:[]}
  const rows=filter==='favorites'?[...state.favorites,...state.recent.filter(key=>!state.favorites.includes(key))].map(key=>allNav.find(row=>row[0]===key)).filter(Boolean):allNav
  const list=rows.filter(([key,label])=>terms.every(term=>(label+' '+directory[key]).toLowerCase().includes(term)))
  return list.length?list.map(([key,label,pict])=>{
    const favorite=state.favorites.includes(key)
    return `<div class="mx-nav-entry"><a href="#${key}" data-action="mx-search-go:${key}">${icon(pict)}<span><strong>${esc(label)}</strong><small>${esc(directory[key])}</small></span></a><button class="btn subtle" data-action="mx-favorite:${key}" aria-pressed="${favorite}" aria-label="${esc(label)} 즐겨찾기">${favorite?'★':'☆'}</button></div>`
  }).join(''):empty('일치하는 기능이 없어요.')
}
function features(filter='all'){
  modal(filter==='all'?'기능 검색':'즐겨찾기 · 최근 사용',`<label class="mx-control"><span>기능 이름 또는 검색어</span><input type="search" id="mx-search-input" autocomplete="off"></label><div id="mx-nav-results" class="mx-nav-results" data-filter="${filter}">${searchContent('',filter)}</div>`)
  document.getElementById('mx-search-input').focus()
}
function importRecords(payload){
  const kind=view.importKind??'sales'
  if(!payload||payload.kind!==kind)throw Error('파일을 먼저 선택해 주세요.')
  const next=structuredClone(data), shop=next.shops.find(x=>x.id===next.selected)
  const headers=payload.rows[0], rows=payload.rows.slice(1), seen=new Set(), errors=[]
  let changed=0, skipped=0
  shop.max??=blankMax()
  const output=kind==='records'||kind==='products'?shop[kind]:shop.max[kind]
  const unique=kind==='sales'?['date']:kind==='records'?['month']:kind==='cashEvents'?['date','kind','name']:['name']
  const identify=item=>JSON.stringify(unique.map(key=>item[key]))
  for(const [i,row] of rows.entries()){
    try {
      if(row.length!==headers.length)throw Error('열 수가 제목 행과 달라요.')
      const values=Object.fromEntries(importColumns[kind].map(key=>[key,row[payload.mapping[key]]?.trim()??'']))
      const identity=identify(values)
      if(unique.some(key=>!values[key]))throw Error(unique.join(', ')+' 연결 또는 값이 비어 있어요.')
      if(seen.has(identity))throw Error('파일 안에 중복된 식별 값이 있어요.')
      seen.add(identity)
      const matching=output.map((item,i)=>identify(item)===identity?i:-1).filter(i=>i>=0)
      if(kind==='cashEvents'&&matching.length>1)throw Error('기존 일정에 같은 예정일·구분·이름이 여러 건 있습니다. 기존 일정을 먼저 확인하세요.')
      const index=matching[0]??-1, old=output[index]
      let result
      if(kind==='records'||kind==='products'){
        result={...(old??fresh(kind))}
        for(const [key,raw] of Object.entries(values)){
          if(payload.mapping[key]<0)continue
          if(typeof result[key]==='string'){result[key]=raw;continue}
          const n=parseNumeric(raw,{min:key==='cash'?-1e13:0})
          if(n.error)throw Error(key+' 값이 올바르지 않습니다.')
          result[key]=n.value
        }
        if(kind==='records' && result.revenue==null)throw Error('월 매출 금액이 필요해요.')
      } else {
        const merged={...old,...Object.fromEntries(Object.entries(values).filter(([key])=>payload.mapping[key]>=0))}
        if(kind==='sales'){merged.status||='영업';merged.source||='총매출 직접 입력'}
        if(kind==='stock'){merged.kind||='원재료';merged.unit||='개'}
        if(kind==='materials') merged.unit||='g'
        result={id:old?.id??crypto.randomUUID(),...normalize(kind,merged)}
        if(kind==='materials')result.history=old&&old.price===result.price?old.history:[...(old?.history??[]),{date:dayNow(),price:result.price}]
      }
      if(index>=0&&view.importDuplicates!=='기존 행 교체'){skipped++;continue}
      if(index>=0)output[index]=result
      else output.push(result)
      changed++
    } catch(e){errors.push((i+2)+'행 · '+e.message)}
  }
  if(errors.length)throw Error(errors.slice(0,6).join(' / ')+(errors.length>6?` 외 ${errors.length-6}건`:''))
  return {next:validateBackup(next),changed,skipped}
}
async function fileExport(rows, kind, name){
  if(kind==='xlsx'){
    const {xlsx}=await import('./xlsx.mjs')
    return download(name+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',xlsx(rows))
  }
  return download(name+'.csv','text/csv;charset=utf-8',csv(rows))
}
async function maxAction(action,key,index,control){
  try {
    const shop=getShop(), max=shopMax(shop)
    if(action==='mx-plan'){
      const topics={cost:'비용 절감 가능 항목 확인',price:'판매가 변경 전 주문 변화 확인',ads:'광고비 회수 조건 점검'}
      if(!topics[key])return
      return maxEditor('tasks',null,dayNow(),{name:topics[key]})
    }
    if(action==='mx-task-toggle'){
      return mutation((_,mx)=>{
        const task=mx.tasks.find(item=>item.id===key)
        if(!task)throw Error('업무를 찾을 수 없습니다.')
        task.status=task.status==='완료'?'할 일':'완료'
      },'업무 상태를 저장했어요.')
    }
    if(action==='mx-cash-import'){
      view.importKind='cashEvents'
      view.incoming=null
      return navigate('data')
    }
    if(action==='mx-cash-plan'){
      const labels={opening:'오늘 잔액',taxReserve:'세금 준비금 목표',safety:'안전 운영자금 목표',monthlyBurn:'평균 월 순유출',variance:'입금 변동 폭 (%)'}
      return modal('현금 전망 가정', fields(...Object.entries(max.cashPlan).map(([id,value])=>field(id,labels[id],value,id==='variance'?{...money,unit:'%',max:100}:id==='opening'?signed:money))),
        '저장', input=>mutation((_,mx)=>{mx.cashPlan=input},'현금 전망 가정을 저장했어요.'))
    }
    if(action==='mx-edit')return maxEditor(key,index)
    if(action==='mx-date')return maxEditor('sales',max.sales.find(row=>row.date===key)?.id,key)
    if(action==='mx-delete') {
      const item=max[key]?.find(row=>row.id===index)
      if(!item)return
      return confirm(names[key]+' 삭제','이 기록을 삭제할까요?','기록 삭제',()=>mutation((_,mx)=>{
        if(key==='materials'&&(mx.recipes.some(r=>r.material===index)||mx.stock.some(r=>r.material===index)))throw Error('연결된 레시피와 재고 품목에서 연결을 먼저 해제해 주세요.')
        if(key==='stock'&&mx.moves.some(r=>r.item===index))throw Error('연결된 재고 이동 기록을 먼저 정리해 주세요.')
        mx[key]=mx[key].filter(row=>row.id!==index)
      },'기록을 삭제했어요.'))
    }
    if(action==='mx-search')return features()
    if(action==='mx-favorites')return features('favorites')
    if(action==='mx-search-go')return closeDialog()
    if(action==='mx-favorite'){
      data.navigation??={favorites:[],recent:[]}
      const favorites=data.navigation.favorites
      data.navigation.favorites=favorites.includes(key)?favorites.filter(v=>v!==key):[key,...favorites].slice(0,20)
      persist(true)
      control.setAttribute('aria-pressed',String(data.navigation.favorites.includes(key)))
      control.textContent=data.navigation.favorites.includes(key)?'★':'☆'
      return
    }
    if(action==='mx-preset')return modal('메뉴 표시 설정',fields(field('preset','메뉴 범위',max.preset,choice(['기본 메뉴','전체 메뉴'],false))),'적용',input=>mutation((_,m)=>{m.preset=input.preset},'메뉴 설정을 저장했어요.'))
    if(action==='mx-widgets'){
      const items=[['today','실제 장사 기록'],['products','상품별 공헌이익'],['insights','운영 인사이트'],['hide','표시 안 함']]
      const current=max.widgets.length?max.widgets:['today','products','insights']
      const options=items.map(([,v])=>v)
      return modal('대시보드 카드 편집',fields(...[0,1,2].map(i=>field('item'+i,(i+1)+'번째 카드',items.find(([id])=>id===current[i])?.[1]??options.at(-1),choice(options,false))))+note('같은 카드를 여러 위치에 고르면 처음 한 번만 표시됩니다.'),'저장',input=>mutation((_,m)=>{
        const values=[...new Set([input.item0,input.item1,input.item2].map(label=>items.find(([,v])=>v===label)?.[0]).filter(x=>x&&x!=='hide'))]
        m.widgets=values.length?values:['hide']
      },'대시보드 설정을 저장했어요.'))
    }
    if(action==='mx-undo'){
      if(!previousWrite||previousShopId!==shop.id)return tell('이 가게에서 되돌릴 확장 변경이 없어요.')
      return confirm('마지막 확장 변경 되돌리기','직전 확장 데이터 편집만 복원합니다. 이후 입력한 기존 계산기와 다른 가게 데이터는 유지됩니다.','되돌리기',()=>{
        const snapshot=previousWrite
        const next=structuredClone(data)
        const before=snapshot.shops.find(s=>s.id===next.selected)
        const index=next.shops.findIndex(s=>s.id===next.selected)
        if(!before)throw Error('이 가게에서 되돌릴 수 있는 변경이 없어요.')
        const current=next.shops[index]
        if(before.max)current.max=before.max
        else delete current.max
        if(undoCSV==='records'||undoCSV==='products')current[undoCSV]=before[undoCSV]
        applyMax(next,'이전 상태로 복원했어요.')
        previousWrite=null
      },'primary')
    }
    if(action==='mx-cell'){
      view.hmX=key;view.hmY=index
      render()
      page.querySelector(`[data-action="mx-cell:${key}:${index}"]`)?.focus({preventScroll:true})
      return
    }
    if(action==='mx-report'){
      const spec=reportSpec(shop,view)
      if(key==='print'){
        document.getElementById('report').innerHTML=`<h1>${esc(spec.type)} 경영 보고서</h1><p>${esc(shop.name)} · ${esc(spec.period)} · ${esc(spec.basis)}${shop.demo?' · 가상 예시':''}</p><p>금액은 원 단위이며 미기록은 —로 표시합니다.</p><section>${reportTable(spec)}</section>`
        window.print()
        return
      }
      return await fileExport([spec.headers,...spec.rows],key,'business-toolbox-report-'+spec.day)
    }
    if(action==='mx-file'){extraFile.dataset.kind=key;extraFile.accept=key==='csv'?'.csv,text/csv':'.json,application/json';extraFile.click();return}
    if(action==='mx-shop-backup')return download('business-toolbox-shop.json','application/json;charset=utf-8',JSON.stringify({...data,shops:[shop],selected:shop.id},null,2))
    if(action==='mx-template')return fileExport([importColumns[key]],'csv','business-toolbox-template-'+key)
    if(action==='mx-export'){
      const rows=key==='records'||key==='products'?shop[key]:max[key]
      return fileExport([importColumns[key],...rows.map(row=>importColumns[key].map(k=>row[k]))],'csv','business-toolbox-'+key)
    }
    if(action==='mx-apply'){
      const {next,changed,skipped}=importRecords(view.incoming)
      if(!changed)return tell('추가하거나 교체할 행이 없어요.')
      return confirm('가져오기 검증 완료',`${changed}행 적용 · ${skipped}행 건너뛰기. 선택한 가게에 적용할까요?`,'적용',()=>{
        applyMax(next,`${changed}행을 저장했어요.`)
        undoCSV=view.importKind??'sales'
        view.incoming=null
        render()
      },'primary')
    }
  } catch(error) {
    if(action==='mx-apply')return modal('CSV 검증 오류',`<p>${esc(error.message)}</p><p>파일 또는 열 매핑을 수정한 뒤 다시 확인하세요.</p>`)
    tell(error.message)
  }
}
extraFile.addEventListener('change',async()=>{
  const file=extraFile.files[0],kind=extraFile.dataset.kind
  extraFile.value=''
  if(!file)return
  try {
    if(file.size>10*1024*1024)throw Error('10MB 이하의 파일을 선택해 주세요.')
    if(kind==='csv'){
      const rows=csvRows(await file.text())
      const type=view.importKind??'sales'
      if(rows[0].some(h=>h.length>180))throw Error('CSV 열 제목은 180자 이하로 작성해 주세요.')
      view.incoming={kind:type,rows,filename:file.name,mapping:suggestMapping(type,rows[0])}
      render()
    } else {
      const inbound=validateBackup(JSON.parse(await file.text()))
      if(inbound.shops.length!==1)throw Error('현재 가게 백업으로 내려받은 단일 가게 JSON 파일을 사용하세요.')
      const next=structuredClone(data), imported=inbound.shops[0]
      imported.id=crypto.randomUUID()
      next.shops.push(imported)
      next.selected=imported.id
      confirm('가게 데이터를 병합할까요?',imported.name+'을 새 가게로 추가합니다. 기존 가게는 유지됩니다.','병합',()=>applyMax(next,'가게 백업을 추가했어요.'),'primary')
    }
  } catch(error) {modal('파일을 열 수 없어요',`<p>${esc(error.message)}</p>`)}
})
const liveMaxScreens=new Set(['pricing','sensitivity','utilities','improve'])
let maxFrame=0
page.addEventListener('input',event=>{
  const input=event.target
  const key=route()
  if(!liveMaxScreens.has(key)||input.type!=='number'||!input.dataset.mx||!input.checkValidity())return
  view[input.dataset.mx]=input.value
  if(maxFrame)return
  maxFrame=requestAnimationFrame(()=>{
    maxFrame=0
    if(route()!==key)return
    const template=document.createElement('template')
    template.innerHTML=screens[key](getShop())
    const current=[...page.querySelectorAll('.mx-recalc')]
    const next=[...template.content.querySelectorAll('.mx-recalc')]
    current.forEach((node,i)=>{
      if(!next[i])return
      const prior=captureMotion(node)
      node.replaceChildren(...next[i].childNodes)
      playMotion(node,prior)
    })
  })
})
page.addEventListener('change',event=>{
  const input=event.target,k=input.dataset.mx
  if(!k)return
  const val=input.value
  if(!input.checkValidity()){input.reportValidity();return}
  if(input.type==='number'&&liveMaxScreens.has(route()))return
  if(k.startsWith('map-')){if(view.incoming)view.incoming.mapping[k.slice(4)]=Number(val);return}
  if(k==='dashMonth'){
    const shop=getShop()
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(val)||shop.profile.days>daysInMonth(val)){
      input.value=shop.profile.month;tell('분석 월과 그 달의 영업일 수를 확인해 주세요.');return
    }
    shop.profile.month=val;persist(true)
  } else if(k==='reportSource'){
    try {mutation((_,mx)=>{mx.periods[(view.reportDate||dayNow()).slice(0,7)]=val},'이 월의 실적 원천을 저장했어요.')}
    catch(error){tell(error.message);render()}
    return
  } else {
    if(k==='decisionProduct'){
      for(const key of ['decisionPrice','decisionCost','decisionFee','decisionVolume','decisionNew'])delete view[key]
    }
    if(k==='utilKind')for(const key of ['u0','u1','u2','u3'])delete view[key]
    if(k==='importKind')view.incoming=null
    view[k]=val
  }
  render()
  const replacement=[...page.querySelectorAll('[data-mx]')].find(x=>x.dataset.mx===k)
  if(document.activeElement===document.body)replacement?.focus({preventScroll:true})
})
dialog.addEventListener('input',event=>{
  if(event.target.id!=='mx-search-input')return
  const host=document.getElementById('mx-nav-results')
  host.innerHTML=searchContent(event.target.value,host.dataset.filter)
})
document.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
    event.preventDefault()
    drawer(false)
    features()
  }
})
