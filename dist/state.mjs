import { validateMax } from './max-model.mjs'
import { daysInMonth } from './engine.mjs'

export const industries = ['일반 음식점','카페·디저트','치킨·피자','배달 전문점','주점','베이커리','편의점','소매점','온라인 쇼핑몰','미용실·헤어샵','피부관리샵','네일샵','헬스장·운동시설','학원·교육업','기타 서비스업','직접 설정']
export const purposes = ['가게 운영','창업 준비','가상 가게 분석','계산기만 사용']
export const hints = [
  '식재료비, 포장비, 배달 수수료, 가스비', '원두, 우유, 컵, 디저트 원가', '닭고기·치즈·식용유, 포장비, 배달 수수료', '배달비, 중개 수수료, 포장비', '주류 매입비, 식재료비, 심야 인건비', '밀가루·버터, 포장·폐기 비용', '상품 매입, 재고 폐기, 인건비', '상품 매입, 임대료, 재고 손실', '상품 매입, 배송비, 광고비, 반품 비용', '염색제, 샴푸, 예약 건수와 직원 급여', '관리 서비스 단가, 소모품, 예약 건수, 직원 인건비', '젤·소모품, 시술 단가, 예약 건수', '회원권, 강사비, 장비 유지비', '수강료, 수강생 수, 강사 인건비', '서비스 단가, 소모품, 인력 비용', '사용자가 정한 항목'
]
export const monthNow = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit'}).format(new Date())
export const types = {
  costs: { name:'새 비용', active:true, kind:'고정비', category:'기타 변동비', type:'금액', amount:null, rate:null, vat:null },
  products: { name:'새 상품', category:'', price:null, direct:null, pack:null, payment:null, selling:null, other:null, feeRate:null, volume:null, desired:50, trialPrice:null, discount:10, increase:10, ingredients:[] },
  ingredients: { name:'새 재료', cost:null, qty:1, unit:'g', used:null, usedUnit:'g', loss:null },
  staff: { name:'새 직원', count:1, type:'월급', pay:null, hours:null, days:null, weekDays:null, paid:null, overtime:null, weeklyPay:null, insurance:null, retirement:null, other:null },
  channels: { name:'새 채널', type:'매장 방문', price:null, direct:null, pack:null, platform:null, payment:null, platformRate:null, paymentRate:null, shipping:null, discount:null, credit:null, ad:null, fixed:null, other:null, volume:null, feeVat:null, base:'정가', promo:'매출 차감' },
  scenarios: { name:'새 시나리오', volume:0, price:0, demand:0, material:0, fee:0, rent:0, staff:0, ad:0, fixed:0, days:null, hours:null, target:null, mix:0, stepAt:null, stepCost:null, useSchedule:'직접 주문량 적용' },
  records: { month:'', revenue:null, days:null, cogs:null, variable:null, fixed:null, labor:null, rent:null, tax:null, cash:null, memo:'' }
}
export const fresh = kind => structuredClone(types[kind])
export function newShop(name = '내 가게', industry = industries[0], purpose = purposes[0]) {
  return {
    id: crypto.randomUUID(), name, industry, purpose, customIndustry:'', demo:false, recordsMonth:'',
    profile:{ month:monthNow(), mode:'간편', source:'직접 입력', laborSource:'총고정비에 포함', revenue:null, refund:null, fixed:null, rate:null, days:null, hours:null, ticket:null, visits:null, vatRate:null, revenueAdjustment:null, depreciation:null, cogsBreakdown:null, owner:null, ownerType:'월 목표 보수', ownerHourly:null, ownerHours:null, target:null, targetType:'영업이익', capacity:null, rentBudget:null, planHire:null },
    cash:{ mode:'손익에서 추정', interest:null, nonOperating:null, tax:null, inflow:null, outflow:null, paidInterest:null, principal:null, capex:null, working:null, paidTax:null, vatFloat:null, vatPaid:null, draw:null },
    start:{ deposit:null, rights:null, interior:null, equipment:null, furniture:null, franchise:null, training:null, stock:null, marketing:null, license:null, reserve:null, other:null, equity:null, loan:null, annualRate:null, interest:null, principal:null, funding:null, recovery:null, includeDeposit:'제외', addback:null, reinvest:null, tax:null, reserveMonths:3 },
    costs:[], products:[], staff:[], channels:[], scenarios:[{...fresh('scenarios'),name:'보수적',volume:-10},{...fresh('scenarios'),name:'낙관적',volume:10}], records:[],
  }
}
export function example() {
  const shop = newShop('샘플 카페', industries[1], purposes[2])
  shop.demo = true
  Object.assign(shop.profile,{ month:'2026-11', revenue:10000000, fixed:5000000, rate:40, days:26, hours:10, ticket:10000, visits:38, target:3000000, owner:0, capacity:8, rentBudget:1500000, planHire:2000000 })
  shop.costs = [
    {...fresh('costs'),name:'월 임대료',amount:1500000},
    {...fresh('costs'),name:'직원 기본 인건비',amount:2800000},
    {...fresh('costs'),name:'관리비·통신·기타 고정비',amount:700000},
    {...fresh('costs'),name:'재료·포장 등 변동비',kind:'변동비',type:'매출 비율',rate:40},
  ]
  shop.products = [
    {...fresh('products'),name:'카페라테',category:'음료',price:4500,direct:750,pack:100,payment:90,volume:300},
    {...fresh('products'),name:'드립커피',category:'음료',price:4000,direct:630,pack:100,payment:80,volume:180},
    {...fresh('products'),name:'치즈케이크',category:'디저트',price:6500,direct:2200,pack:150,payment:130,volume:120},
  ]
  shop.staff = [{...fresh('staff'),name:'매장 직원',pay:2500000,insurance:200000,retirement:100000}]
  shop.channels = [
    {...fresh('channels'),name:'매장 방문',price:20000,direct:7000,payment:600,volume:150},
    {...fresh('channels'),name:'배달 주문',type:'배달 플랫폼',price:20000,direct:7000,pack:500,platform:2000,payment:600,shipping:2000,discount:1000,volume:100},
  ]
  Object.assign(shop.start, { deposit:10000000, interior:30000000, equipment:20000000, reserve:5000000, equity:65000000, recovery:3000000 })
  shop.records = [
    ['2026-06',6800000,2700000,25],['2026-07',8300000,3320000,26],['2026-08',7900000,3160000,25],['2026-09',9200000,3680000,26],['2026-10',9600000,3840000,26],['2026-11',10000000,4000000,26],
  ].map(([month,revenue,cogs,days])=>({...fresh('records'),month,revenue,cogs,days,fixed:700000,rent:1500000,labor:2800000}))
  return shop
}
const KEY = 'business-toolbox-v1'
const MONTH = /^(19\d{2}|[2-9]\d{3})-(0[1-9]|1[0-2])$/
function typed(value, fallback) {
  if (fallback === null || typeof fallback === 'number') {
    if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1e13)) throw Error('숫자 데이터가 올바르지 않습니다.')
  } else if (typeof value !== typeof fallback ||
      (typeof value === 'string' && value.length > 2000)) {
    throw Error('백업 파일의 데이터 형식이 올바르지 않습니다.')
  }
  return value
}
function shape(input, template) {
  if (typeof input !== 'object' || !input || Array.isArray(input)) throw Error('백업 파일의 데이터 형식이 올바르지 않습니다.')
  return Object.fromEntries(Object.entries(template).filter(([,fallback])=>!Array.isArray(fallback)).map(([key,fallback])=>[key,Object.hasOwn(input,key) ? typed(input[key],fallback) : fallback]))
}
const oneOf = (value, options) => { if (!options.includes(value)) throw Error('지원하지 않는 설정값이 있습니다.') }
const enums = {
  costs:{kind:['고정비','변동비'],type:['금액','매출 비율'],category:['상품·재료 원가','기타 변동비']},
  ingredients:{unit:['g','kg','ml','L','개','팩'],usedUnit:['g','kg','ml','L','개','팩']},
  staff:{type:['월급','시급']},
  channels:{type:['매장 방문','포장 주문','배달 플랫폼','자체 배달','온라인 판매','사용자 지정 채널'],base:['정가','할인 후 주문 매출'],promo:['매출 차감','판촉 비용']},
  scenarios:{useSchedule:['직접 주문량 적용','일정에 비례']},
  profile:{mode:['간편','상세'],source:['직접 입력','상품 합계','채널 합계'],laborSource:['총고정비에 포함','등록 직원 합산'],ownerType:['월 목표 보수','시급 × 근무시간'],targetType:['영업이익','대표자 보수 차감 후']},
  cash:{mode:['손익에서 추정','실제 입출금']},
  start:{includeDeposit:['제외','포함']},
}
const signedFields = {
  profile:['revenueAdjustment'], cash:['nonOperating','working','vatFloat','vatPaid'], start:['recovery'], records:['cash'],
  scenarios:['volume','price','demand','material','fee','rent','staff','ad','fixed'],
}
const bounds = {
  profile:{hours:[0,24],vatRate:[0,100],rate:[0,1000],ownerHours:[0,744],days:[0,31,true]},
  staff:{count:[1,1e6,true],hours:[0,24],days:[0,31,true],weekDays:[0,7,true],paid:[0,744]},
  ingredients:{loss:[0,99.99],qty:[0.000001,1e13]},
  channels:{platformRate:[0,100],paymentRate:[0,100],feeVat:[0,100],volume:[0,1e6,true]},
  costs:{rate:[0,1000],vat:[0,100]},
  products:{feeRate:[0,100],desired:[0,99.99],discount:[0,100],increase:[0,1000],volume:[0,1e6,true]},
  start:{annualRate:[0,100],reserveMonths:[0,120,true]},
  scenarios:{volume:[-100,1000],price:[-100,1000],demand:[-100,1000],material:[-100,1000],fee:[-100,1000],days:[0,31,true],hours:[0,24],mix:[0,100],stepAt:[0,1e6,true]},
  records:{days:[0,31,true]},
}
function validateFields(data, kind) {
  for (const [key,value] of Object.entries(data)) {
    if (enums[kind]?.[key]) oneOf(value,enums[kind][key])
    if (typeof value !== 'number') continue
    const [min,max,integer]=bounds[kind]?.[key] ?? [signedFields[kind]?.includes(key) ? -1e13 : 0,1e13,false]
    if (value<min || value>max || (integer && !Number.isInteger(value))) throw Error('입력 허용 범위를 벗어난 숫자가 있는 백업입니다.')
  }
}
function collection(input, kind) {
  if (!Array.isArray(input) || input.length > 500) throw Error('기록 목록을 읽을 수 없습니다.')
  return input.map(item=>{
    const output = shape(item, types[kind])
    if (kind === 'costs' && item.type === '매출 비율' && !Object.hasOwn(item,'rate')) {
      output.rate = output.amount
      output.amount = null
    }
    if (kind === 'products') output.ingredients = collection(item.ingredients, 'ingredients')
    validateFields(output,kind)
    if (kind === 'records' && (!MONTH.test(output.month) || output.days > daysInMonth(output.month))) throw Error('실적 기록의 월 또는 영업일이 올바르지 않습니다.')
    return output
  })
}
export function validateBackup(root) {
  if (!root || root.version !== 1) throw Error('Business Toolbox v1 백업 파일만 불러올 수 있습니다.')
  if (!Array.isArray(root.shops) || root.shops.length < 1 || root.shops.length > 100) throw Error('가게 목록을 읽을 수 없습니다.')
  const shops = root.shops.map(input=>{
    const blank = newShop()
    if (!input || typeof input !== 'object') throw Error('가게 정보가 올바르지 않습니다.')
    const shop = shape(input,{id:'',name:'',industry:industries[0],purpose:purposes[0],customIndustry:'',demo:false,recordsMonth:''})
    if (!/^[0-9a-f-]{36}$/i.test(shop.id) || !shop.name.trim()) throw Error('가게 식별 정보가 올바르지 않습니다.')
    oneOf(shop.industry,industries)
    oneOf(shop.purpose,purposes)
    if (shop.recordsMonth && !MONTH.test(shop.recordsMonth)) throw Error('실적 비교 월이 올바르지 않습니다.')
    for (const key of ['profile','cash','start']) shop[key] = shape(input[key],blank[key])
    for (const key of ['costs','products','staff','channels','scenarios','records']) shop[key] = collection(input[key],key)
    for (const key of ['products','staff']) {
      const used=new Set()
      shop[key].forEach((item,index)=>{
        const id=input[key][index]?.id
        if (id==null) return
        if (typeof id!=='string'||! /^[a-zA-Z0-9-]{1,64}$/.test(id)||used.has(id)) throw Error('상품 또는 직원 ID가 올바르지 않습니다.')
        used.add(id)
        item.id=id
      })
    }
    if (input.max!=null) {
      shop.max=validateMax(input.max)
      if (shop.max.recipes.some(row=>!shop.products.some(product=>product.id===row.product))||shop.max.shifts.some(row=>!shop.staff.some(worker=>worker.id===row.worker))) throw Error('레시피 또는 근무 기록 연결이 누락됐습니다.')
    }
    for (const key of ['profile','cash','start']) validateFields(shop[key],key)
    if (!MONTH.test(shop.profile.month) || shop.profile.days > daysInMonth(shop.profile.month)) throw Error('분석 월 또는 영업일이 올바르지 않습니다.')
    if (new Set(shop.records.map(item=>item.month)).size !== shop.records.length) throw Error('같은 월의 실적이 중복되어 있습니다.')
    return shop
  })
  if (new Set(shops.map(shop=>shop.id)).size !== shops.length) throw Error('중복 가게가 있는 백업입니다.')
  const output={ version:1, shops, selected:shops.some(shop=>shop.id===root.selected) ? root.selected : shops[0].id, theme:root.theme === 'dark' ? 'dark' : 'light', collapsed:root.collapsed === true }
  if (root.introEnabled === false) output.introEnabled=false
  if (root.navigation && typeof root.navigation==='object') {
    const paths=value=>Array.isArray(value)?[...new Set(value.filter(key=>typeof key==='string'&&/^[a-z-]{1,30}$/.test(key)))].slice(0,25):[]
    output.navigation={favorites:paths(root.navigation.favorites),recent:paths(root.navigation.recent)}
  }
  return output
}
export function startState() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return { data:validateBackup(JSON.parse(saved)) }
  } catch(error) {
    const shop = example()
    return { data:{version:1, shops:[shop],selected:shop.id,theme:'light',collapsed:false}, error:'저장된 데이터를 읽지 못했습니다. 덮어쓰기를 막기 위해 자동 저장을 중지했습니다.' }
  }
  const shop = example()
  return { data:{version:1,shops:[shop],selected:shop.id,theme:'light',collapsed:false} }
}
export function saveState(data) {
  localStorage.setItem(KEY, JSON.stringify(data))
}
export function csv(rows) {
  const cell = input => {
    const text = String(input ?? '')
    const safe = typeof input === 'string' && /^\s*[=+\-@\t\r]/.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }
  return '\ufeff' + rows.map(row=>row.map(cell).join(',')).join('\r\n')
}
