import { ceil, ratio, sum, UNIT, core, targetRevenue } from './engine.mjs'
export const units=Object.keys(UNIT)
export const sources=['직접 입력','일별 판매 합산']
export const keys=['sales','materials','recipes','stock','moves','shifts','loans','adjustments','cashEvents','tasks']
export const blankMax=()=>({schema:1,sales:[],materials:[],recipes:[],stock:[],moves:[],shifts:[],loans:[],adjustments:[],cashEvents:[],tasks:[],cashPlan:{opening:null,taxReserve:null,safety:null,monthlyBurn:null,variance:20},periods:{},widgets:[],preset:'전체 메뉴'})
export const shopMax=shop=>shop.max ?? blankMax()
export const dayNow=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
export const asDate=value=>{
  if(!/^(19\d{2}|[2-9]\d{3})-\d{2}-\d{2}$/.test(value))return null
  const d=new Date(value+'T00:00:00Z')
  return !Number.isNaN(+d) && d.toISOString().slice(0,10)===value ? d : null
}
export const dayShift=(day,delta)=>new Date(+asDate(day)+delta*86400000).toISOString().slice(0,10)
export const weekStart=day=>dayShift(day,-((asDate(day).getUTCDay()+6)%7))
const nr=(max=1e13,min=0,step='any')=>({type:'number',max,min,step})
const whole=max=>nr(max,0,1)
const text=(required=false)=>({type:'text',required})
const date=(required=false)=>({type:'date',required})
const pick=choices=>({type:'select',choices,required:true})
export const cashKinds=['카드 정산','배달 정산','기타 입금','임대료','급여','대출 원금','대출 이자','세금','기타 출금','원재료 매입','거래처 지급']
export const fieldsByKind={
  tasks:{name:text(true),date:date(true),kind:pick(['세금 신고 준비','재고 발주','계약 갱신','운영 체크리스트']),status:pick(['할 일','완료']),memo:text()},
  cashEvents:{name:text(true),date:date(true),kind:pick(cashKinds),amount:nr(),actualDate:date(),actualAmount:nr(),saleDate:date(),channel:text(),grossSettlement:nr(),feeSettlement:nr(),discountSettlement:nr(),adsSettlement:nr(),otherSettlement:nr(),memo:text()},
  sales:{date:date(true),status:pick(['영업','휴무']),source:pick(['총매출 직접 입력','채널 합산']),gross:nr(),cash:nr(),card:nr(),delivery:nr(),other:nr(),refund:nr(),spend:nr(),orders:whole(1e6),customers:whole(1e6),returning:whole(1e6),ticket:nr(),hours:nr(24),morning:nr(),afternoon:nr(),evening:nr(),memo:text()},
  materials:{name:text(true),supplier:text(),price:nr(),qty:nr(),unit:pick(units),loss:nr(99.99),memo:text()},
  recipes:{product:text(true),material:text(true),used:nr(),unit:pick(units),loss:nr(99.99)},
  stock:{name:text(true),kind:pick(['원재료','상품']),material:text(),unit:pick(units),initial:nr(),minimum:nr(),price:nr(),expiry:date(),supplier:text()},
  moves:{item:text(true),date:date(true),kind:pick(['입고','출고','사용','폐기','조정']),qty:nr(1e13,-1e13),price:nr(),memo:text()},
  shifts:{worker:text(true),date:date(true),hours:nr(24),band:{...pick(['미분류','오전','오후','저녁']),fallback:'미분류'},wage:nr(),extra:nr(),memo:text()},
  loans:{name:text(true),date:date(true),principal:nr(),rate:nr(100),months:whole(600),grace:whole(599),method:pick(['원리금균등','원금균등','만기일시']),preMonth:whole(600),prepay:nr(),fee:nr(),variation:nr(100,-100)},
  adjustments:{name:text(true),type:pick(['임대·관리','공과금','광고','감가상각','기타']),value:nr(),note:text()},
}
export function normalize(kind,input){
  const schema=fieldsByKind[kind]
  if(!schema||!input||typeof input!=='object')throw Error('지원되지 않는 입력 형식입니다.')
  const result={}
  for(const [key,spec] of Object.entries(schema)){
    const raw=input[key]??spec.fallback
    if(spec.type==='number'){
      if(raw==null||raw===''){result[key]=null;continue}
      const digits=String(raw).trim()
      if(typeof raw!=='number'&&!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(digits))throw Error(key+' 숫자 형식을 확인해 주세요.')
      const value=typeof raw==='number'?raw:Number(digits.replaceAll(',',''))
      if(!Number.isFinite(value)||value<spec.min||value>spec.max||(spec.step===1&&!Number.isInteger(value)))throw Error(key+' 숫자 범위를 확인해 주세요.')
      result[key]=value
      continue
    }
    const value=String(raw??'').trim()
    if(spec.required&&!value)throw Error(key+' 값을 입력해 주세요.')
    if(value.length>500||(spec.type==='select'&&!spec.choices.includes(value))||(spec.type==='date'&&value&&!asDate(value)))throw Error(key+' 항목의 형식이 올바르지 않습니다.')
    result[key]=value
  }
  if(kind==='cashEvents'){
    if(result.amount==null&&cashKinds.slice(0,2).includes(result.kind)&&result.grossSettlement!=null){
      result.amount=result.grossSettlement-sum([result.feeSettlement,result.discountSettlement,result.adsSettlement,result.otherSettlement])
      if(result.amount<0)throw Error('공제 합계가 결제액을 초과합니다. 차감액은 출금 일정으로 별도 기록하세요.')
    }
    if(result.amount==null||Boolean(result.actualDate)!==(result.actualAmount!=null))throw Error('예정 금액을 입력하세요. 실제 입출금일과 금액은 함께 입력해야 합니다.')
    if(result.saleDate&&result.saleDate>result.date)throw Error('결제일은 정산 예정일 이하여야 합니다.')
  }
  if(kind==='sales'){
    const gross=salesGross(result)
    if(result.status==='영업'&&(gross==null||(result.refund??0)>gross))throw Error('영업일의 매출과 할인·환불 금액을 확인해 주세요.')
    if(result.returning!=null&&(result.customers==null||result.returning>result.customers))throw Error('재방문 고객 수는 기록한 방문 고객 수 이하여야 합니다.')
    if(result.status==='휴무'&&[gross,result.orders,result.customers,result.returning,result.morning,result.afternoon,result.evening,result.hours,result.refund].some(x=>x>0))throw Error('휴무 기록은 매출·근무시간이 비어 있거나 0이어야 합니다.')
  }
  if(kind==='materials'&&(!(result.qty>0)||result.price==null))throw Error('구매 수량은 0보다 크고 매입가는 0 이상이어야 합니다.')
  if(kind==='recipes'&&!(result.used>0))throw Error('사용량은 0보다 커야 합니다.')
  if(kind==='moves'&&(result.qty==null||result.qty===0||(result.kind!=='조정'&&result.qty<0)))throw Error('재고 수량은 0보다 커야 합니다. 조정만 음수가 가능합니다.')
  if(kind==='shifts'&&(result.hours==null||result.wage==null))throw Error('유급 시간과 적용 시급을 입력해 주세요.')
  if(kind==='loans'&&(!(result.principal>0)||!(result.months>0)||result.grace>=result.months||result.preMonth>result.months||result.prepay>result.principal))throw Error('대출원금, 만기, 거치 및 중도상환 조건을 확인해 주세요.')
  return result
}
const validId=id=>typeof id==='string' && /^[a-zA-Z0-9-]{1,64}$/.test(id)
const logEntry=e=>{
  if(!asDate(e.date)||typeof e.price!=='number'||!Number.isFinite(e.price)||e.price<0||e.price>1e13)throw Error('가격 이력이 손상되었습니다.')
  return {date:e.date,price:e.price}
}
export function validateMax(raw){
  if(!raw||raw.schema!==1)throw Error('v2.0 확장 데이터 버전을 읽을 수 없습니다.')
  const result=blankMax()
  for(const kind of keys){
    const rows=raw[kind]??[]
    if(!Array.isArray(rows)||rows.length>4000)throw Error('등록 항목 범위를 초과했습니다.')
    const ids=new Set()
    result[kind]=rows.map(row=>{
      if(!validId(row?.id)||ids.has(row.id))throw Error('항목 ID가 없거나 중복되었습니다.')
      ids.add(row.id)
      const entry={id:row.id,...normalize(kind,row)}
      if(kind==='materials'){
        if(!Array.isArray(row.history??[])||(row.history?.length??0)>300)throw Error('가격 이력 범위를 초과했습니다.')
        entry.history=(row.history??[]).map(logEntry)
      }
      return entry
    })
  }
  if(new Set(result.sales.map(r=>r.date)).size!==result.sales.length)throw Error('같은 날짜가 두 번 등록되어 있습니다.')
  const materials=new Map(result.materials.map(r=>[r.id,r]))
  const stock=new Set(result.stock.map(r=>r.id))
  for(const recipe of result.recipes){
    const item=materials.get(recipe.material)
    if(!item||UNIT[item.unit][0]!==UNIT[recipe.unit][0])throw Error('레시피 원재료 또는 사용 단위가 맞지 않습니다.')
  }
  if(result.stock.some(row=>row.material&&(!materials.has(row.material)||UNIT[materials.get(row.material).unit][0]!==UNIT[row.unit][0]))||result.moves.some(row=>!stock.has(row.item)))throw Error('재고의 연결 항목이 누락되었거나 단위가 다릅니다.')
  for(const [month,source] of Object.entries(raw.periods??{})){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!sources.includes(source))throw Error('월별 원천 선택이 올바르지 않습니다.')
    result.periods[month]=source
  }
  result.widgets=Array.isArray(raw.widgets)?[...new Set(raw.widgets.filter(x=>['today','products','insights','hide'].includes(x)))]:[]
  for(const [key,fallback] of Object.entries(result.cashPlan)){
    const value=raw.cashPlan?.[key]??fallback
    if(value!=null&&(typeof value!=='number'||!Number.isFinite(value)||value<(key==='opening'?-1e13:0)||value>(key==='variance'?100:1e13)))throw Error('현금 전망 설정 범위를 확인해 주세요.')
    result.cashPlan[key]=value
  }
  result.preset=raw.preset==='기본 메뉴'?'기본 메뉴':'전체 메뉴'
  return result
}
export function salesGross(row){
  if(row.status==='휴무')return null
  if(row.source!=='채널 합산')return row.gross??null
  const parts=[row.cash,row.card,row.delivery,row.other]
  return parts.some(x=>x!=null)?sum(parts):null
}
export const netSales=row=>{
  const gross=salesGross(row)
  return gross==null?null:gross-(row.refund??0)
}
export function salesSummary(rows,start,end){
  const covered=rows.filter(row=>row.date>=start&&row.date<=end)
  const sales=covered.filter(row=>netSales(row)!=null)
  const total=sales.length?sum(sales.map(netSales)):null
  const orders=sales.some(row=>row.orders!=null)?sum(sales.map(row=>row.orders)):null
  const ticketRows=sales.filter(row=>row.orders>0)
  const returningRows=sales.filter(row=>row.returning!=null)
  return {covered,sales,total,orders,customers:sales.some(row=>row.customers!=null)?sum(sales.map(row=>row.customers)):null, 
    returningRate:ratio(sum(returningRows.map(r=>r.returning)),sum(returningRows.map(r=>r.customers))),
    ticket:ratio(sum(ticketRows.map(netSales)),sum(ticketRows.map(row=>row.orders))),days:sales.length,closed:covered.length-sales.length,spend:sum(covered.map(r=>r.spend))}
}
export function targetGap(goal,total,remaining){
  if(goal==null)return {gap:null,daily:null}
  const gap=Math.max(0,goal-(total??0))
  return {gap,daily:gap===0?0:ratio(gap,remaining)}
}
export function monthPerformance(shop, month){
  const max=shopMax(shop)
  const record=shop.records.find(row=>row.month===month)
  if(max.periods[month]!==sources[1])return record?{...record,basis:'직접 월간 기록'}:null
  const daily=salesSummary(max.sales,month+'-01',month+'-31')
  return {month,revenue:daily.total,days:daily.days,basis:'일별 판매 합산',coverage:daily.covered.length,unrecorded:true}
}
export const normalizeMaterial=(item,recipe)=>({name:item.name,cost:item.price,qty:item.qty,unit:item.unit,used:recipe.used,usedUnit:recipe.unit,loss:recipe.loss??item.loss})
export function expandShop(shop){
  const max=shopMax(shop)
  if(!max.recipes.length)return shop
  const materials=new Map(max.materials.map(row=>[row.id,row]))
  const extra=new Map()
  for(const recipe of max.recipes){
    const item=materials.get(recipe.material)
    if(!item)continue
    if(!extra.has(recipe.product))extra.set(recipe.product,[])
    extra.get(recipe.product).push(normalizeMaterial(item,recipe))
  }
  return {...shop,products:shop.products.map(product=>extra.has(product.id)?{...product,ingredients:[...product.ingredients,...extra.get(product.id)]}:product)}
}
export function stockPosition(item,moves){
  const relevant=moves.filter(row=>row.item===item.id)
  if(item.initial==null&&!relevant.length)return null
  return (item.initial??0)+sum(relevant.map(row=>['입고','조정'].includes(row.kind)?row.qty:-row.qty))
}
export function usageProjection(shop){
  const max=shopMax(shop)
  const output=new Map()
  for(const recipe of max.recipes){
    const material=max.materials.find(row=>row.id===recipe.material),product=shop.products.find(row=>row.id===recipe.product)
    if(!material||product?.volume==null)continue
    const used=recipe.used*UNIT[recipe.unit][1]/UNIT[material.unit][1]/(1-(recipe.loss??material.loss??0)/100)
    output.set(material.id,(output.get(material.id)??0)+used*product.volume)
  }
  return output
}
export function priceCase({price,next,cost,volume,demand=volume,fixed=0,fee=0,discount=0,coupon=0,ship=0,bundle=1}){
  const old=price*(1-fee/100)-cost
  const net=next*(1-discount/100)-coupon
  const contribution=net*(1-fee/100)-cost*bundle-ship
  const base=old*volume
  const minimum=contribution>0&&base>=0?ceil(base/contribution):null
  return {old,net,contribution,base,profit:contribution*demand-fixed,minimum,drop:contribution>0?1-old/contribution:null,breakEven:contribution>0?ceil(fixed/contribution):null}
}
export function amortize(loan,{variation=0,prepay=true}={}){
  const r=Math.max(0,(loan.rate??0)+variation)/1200
  let balance=loan.principal
  const lines=[]
  for(let month=1;month<=loan.months&&balance>0.000001;month++){
    const interest=balance*r
    const left=loan.months-month+1
    let principal=0
    if(month===loan.months)principal=balance
    else if(month>(loan.grace??0)){
      if(loan.method==='원금균등')principal=balance/left
      if(loan.method==='원리금균등')principal=r===0?balance/left:balance*r/-Math.expm1(-left*Math.log1p(r))-interest
    }
    principal=Math.min(balance,Math.max(0,principal))
    const early=prepay&&month===loan.preMonth?Math.min(balance-principal,loan.prepay??0):0
    const fee=early>0?loan.fee??0:0
    balance=Math.max(0,balance-principal-early)
    lines.push({month,interest,principal,early,fee,payment:interest+principal+early+fee,balance})
  }
  return lines
}
export function sensitivity(base, kind, x, y){
  if(kind==='가격 × 판매량')return core(base.price*x*base.volume*y,base.fixed,base.price*x>0?base.unit/(base.price*x):null,base.unit*base.volume*y)
  if(kind==='매출 × 변동비율')return core(base.revenue*x,base.fixed,Math.max(0,base.rate*y))
  if(kind==='임대료 × 매출')return core(base.revenue*y,Math.max(0,base.fixed-base.rent+base.rent*x),base.rate)
  if(kind==='판매가격 × 재료비')return core(base.price*x*base.volume,base.fixed,base.price*x>0?base.unit*y/(base.price*x):null,base.unit*base.volume*y)
  return core(base.revenue,base.fixed*x,Math.max(0,base.rate*y))
}
export function riskGrid(revenue, rate, fixed) {
  const outcomes=[]
  for(let i=0;i<9;i++)for(let j=0;j<9;j++)for(let k=0;k<9;k++){
    const point=(v,index)=>v[0]+(v[1]-v[0])*index/8
    outcomes.push(core(point(revenue,i),point(fixed,k),point(rate,j)).profit)
  }
  const sorted=outcomes.sort((a,b)=>a-b)
  return {low:sorted[0],median:sorted[364],high:sorted.at(-1),loss:sorted.filter(p=>p<0).length,iterations:sorted.length}
}

export function csvRows(contents){
  const input=contents.replace(/^\ufeff/,'')
  const rows=[]
  let fields=[],value='',quoted=false,closed=false
  const endField=()=>{fields.push(value);value='';closed=false}
  const endRow=()=>{endField();if(fields.some(v=>v!==''))rows.push(fields);fields=[]}
  for(let i=0;i<input.length;i++){
    const c=input[i]
    if(quoted){
      if(c==='"'&&input[i+1]==='"'){value+='"';i++}
      else if(c==='"'){quoted=false;closed=true}
      else value+=c
    } else if(c===','||c==='\r'||c==='\n'){
      if(c===',')endField()
      else {if(c==='\r'&&input[i+1]==='\n')i++;endRow()}
    } else if(c==='"'&&!value&&!closed)quoted=true
    else if(c==='"'||closed)throw Error('CSV 따옴표 형식을 확인해 주세요.')
    else value+=c
  }
  if(quoted)throw Error('CSV 따옴표가 닫히지 않았습니다.')
  endRow()
  if(rows.length<2)throw Error('제목 행과 데이터 행이 필요합니다.')
  if(rows.length>4001||rows.some(row=>row.length>80))throw Error('CSV는 최대 4,000행과 80열까지 지원합니다.')
  return rows
}
