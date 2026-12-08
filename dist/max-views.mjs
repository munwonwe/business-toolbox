import { recordedMetrics } from './business-model.mjs'
import { asDate, dayNow, dayShift, weekStart, shopMax, salesSummary, netSales, targetGap, monthPerformance, expandShop, normalizeMaterial, stockPosition, usageProjection, priceCase, amortize, sensitivity, riskGrid, units, sources, fieldsByKind } from './max-model.mjs'
import { UNIT, change, sum, ratio, ceil, operating, productCost, channelCost, ingredientCost, reportRecord, shiftMonth, daysInMonth, vat, investment } from './engine.mjs'
import { lineChart } from './charts.mjs'
import { calcContext, monthLabel } from './core-views.mjs'
import { esc, icon, head, panel, cards, table, html, note, link, button, empty, fields, field, formula, bars, won, pct, number, unit, meter } from './ui.mjs'

export const names={sales:'일별 매출',materials:'원재료',recipes:'레시피 재료',stock:'재고 품목',moves:'재고 이동',shifts:'근무 기록',loans:'대출',adjustments:'추가 비용',cashEvents:'입출금 일정',tasks:'운영 업무'}
const labels={
  saleDate:'결제일',channel:'판매채널',grossSettlement:'결제액',feeSettlement:'수수료',discountSettlement:'할인 부담',adsSettlement:'광고비',otherSettlement:'기타 공제',returning:'재방문 고객 수',band:'근무 시간대',amount:'예정 금액',actualDate:'실제 입출금일',actualAmount:'실제 입출금액',date:'날짜',status:'영업 구분',source:'입력 기준',gross:'할인 전 총매출',cash:'현금 매출',card:'카드 매출',delivery:'배달 매출',other:'기타 매출',refund:'할인·환불',spend:'당일 지출',orders:'주문 수',customers:'방문 고객 수',ticket:'객단가 직접 입력',hours:'영업·근무 시간',morning:'오전 매출',afternoon:'오후 매출',evening:'저녁 매출',memo:'메모',name:'이름',supplier:'공급처',price:'매입가·원가',qty:'구매·이동 수량',unit:'단위',loss:'손실률 (%)',product:'상품',material:'연결 원재료',used:'레시피 사용량',kind:'구분',initial:'초기 재고',minimum:'최소 재고',expiry:'유통기한',item:'재고 품목',worker:'직원',wage:'적용 시급',extra:'추가 지급액',principal:'대출 원금',rate:'연이율 (%)',months:'대출기간 (개월)',grace:'거치기간 (개월)',method:'상환 방식',preMonth:'중도상환 월차',prepay:'중도상환 원금',fee:'중도상환 수수료',variation:'비교 금리 변화 (%p)',type:'비용 구분',value:'월 금액',note:'설명'
}
const moneyKeys=new Set('gross cash card delivery other refund spend ticket morning afternoon evening price wage extra principal prepay fee value amount actualAmount grossSettlement feeSettlement discountSettlement adsSettlement otherSettlement'.split(' '))
const col=(key,text,value,attrs='')=>`<label class="mx-control"><span>${esc(text)}</span><input data-mx="${esc(key)}" value="${esc(value??'')}" ${attrs}></label>`
const select=(key,text,value,choices)=>{
  return `<label class="mx-control"><span>${esc(text)}</span><select data-mx="${esc(key)}">${choices.map(c=>Array.isArray(c)?c:[c,c]).map(([id,name])=>`<option value="${esc(id)}"${id===value?' selected':''}>${esc(name)}</option>`).join('')}</select></label>`
}
const num=(key,label,value,min=0,max=1e13)=>col(key,label,value,`type="number" inputmode="decimal" min="${min}" max="${max}" step="any"`)
const edit=(kind,id)=>html(`<div class="actions">${button('수정','mx-edit:'+kind+':'+id,'edit')}${button('삭제','mx-delete:'+kind+':'+id,'','danger')}</div>`)
const monthBounds=m=>[m+'-01',m+'-'+String(daysInMonth(m)).padStart(2,'0')]
const sorted=(rows,key='date')=>[...rows].sort((a,b)=>b[key].localeCompare(a[key]))
const dateValue=(raw,fallback)=>asDate(raw)?raw:fallback
const monthValue=(raw,fallback)=>/^\d{4}-(0[1-9]|1[0-2])$/.test(raw??'')?raw:fallback
const monthField=(key,label,value)=>col(key,label,value,'type="month"')
const validNumber=(n,fallback)=>n==null||n===''||!Number.isFinite(Number(n))?fallback:Number(n)
const listings=(rows,h,f,none)=>table(h,rows.map(f),{none})
const selected=(v,list)=>list.includes(v)?v:list[0]
const mark=(a,b)=>a==null?'미기록':a>=b?'목표 달성':a<0?'적자':'목표 미달'
const toolbar=(title,...controls)=>`<div class="mx-toolbar"><b>${esc(title)}</b><div>${controls.join('')}</div></div>`

export function editor(shop,kind,row={}){
  const max=shopMax(shop), reference={product:shop.products,worker:shop.staff,material:max.materials,item:max.stock}
  const settlementKeys=['saleDate','channel','grossSettlement','feeSettlement','discountSettlement','adsSettlement','otherSettlement']
  const controls=Object.entries(fieldsByKind[kind]).map(([key,n])=>{
    const value=row[key]??(key==='date'?dayNow():n.choices?.[0]??(kind==='loans'&&key==='months'?12:kind==='materials'&&key==='qty'?1:''))
    if(reference[key]){
      const options=reference[key].filter(entry=>entry.id)
      return `<div class="field"><label for="field-${key}">${esc(labels[key])}</label><div class="control"><select id="field-${key}" data-field="${key}" data-type="select"${n.required?' aria-required="true"':''}><option value="">선택${n.required?'':' 안 함'}</option>${options.map(entry=>`<option value="${esc(entry.id)}" ${entry.id===value?'selected':''}>${esc(entry.name)}</option>`).join('')}</select></div></div>`
    }
    const caption=kind==='cashEvents'&&key==='date'?'예정일':kind==='loans'&&key==='date'?'첫 상환 예정일':kind==='shifts'&&key==='hours'?'유급 근무 시간':kind==='moves'&&key==='price'?'이동 당시 단가':labels[key]
    return field(key,caption,value===''?null:value,n.type==='number'?{min:n.min,max:n.max,integer:n.step===1,unit:moneyKeys.has(key)?'원':undefined}:n.type==='select'?{type:'select',choices:n.choices}:n.type==='date'?{type:'date',required:n.required}:{type:key==='memo'?'textarea':'text',required:n.required,wide:key==='memo'})
  })
  if(kind!=='cashEvents')return fields(...controls)
  const normal=[], detail=[]
  Object.keys(fieldsByKind[kind]).forEach((key,i)=>(settlementKeys.includes(key)?detail:normal).push(controls[i]))
  return fields(...normal)+`<details><summary>카드·배달 정산 세부 입력</summary>${note('예정액을 비우면 카드·배달의 결제액에서 공제 합계를 뺀 값으로 채웁니다. 결제액과 공제액이 바뀌면 예정액을 다시 비우세요.')}${fields(...detail)}</details>`
}

function calendar(days,month){
  const [start,end]=monthBounds(month)
  const offset=(asDate(start).getUTCDay()+6)%7, found=new Map(days.map(row=>[row.date,row]))
  const top=Math.max(1,...days.map(row=>netSales(row)??0))
  return `<div class="mx-calendar" aria-label="매출 달력">${['월','화','수','목','금','토','일'].map(label=>`<span class="mx-weekday">${label}</span>`).join('')}${'<span></span>'.repeat(offset)}${Array.from({length:Number(end.slice(-2))},(_,i)=>{
    const date=dayShift(start,i),row=found.get(date),value=row?netSales(row):null
    return `<button type="button" data-action="${row?'mx-edit:sales:'+row.id:'mx-date:'+date}" class="mx-day ${row?.status==='휴무'?'closed':''}" style="--intensity:${Math.round((value??0)/top*68)}%" aria-label="${date} ${row?(value==null?'휴무':won(value)):'미기록'}"><b>${i+1}</b><small>${row?(value==null?'휴무':number(value/10000,1)+'만'):'·'}</small></button>`
  }).join('')}</div>`
}
export function salesPage(shop,view){
  const max=shopMax(shop), today=dayNow(), ref=dateValue(view.salesDate,today), month=monthValue(view.salesMonth,ref.slice(0,7))
  const [start,end]=monthBounds(month)
  const cutoff=ref.slice(0,7)===month?ref:end
  const daily=max.sales.find(row=>row.date===ref)
  const current=salesSummary(max.sales,start,cutoff)
  const prior=shiftMonth(month,-1)
  const priorMonth=salesSummary(max.sales,prior+'-01',prior+'-'+String(Math.min(Number(cutoff.slice(-2)),daysInMonth(prior))).padStart(2,'0'))
  const week=weekStart(ref), prev=salesSummary(max.sales,dayShift(week,-7),dayShift(ref,-7))
  const wk=salesSummary(max.sales,week,ref)
  const months=salesSummary(max.sales,start,end)
  const plan=calcContext(expandShop(shop))
  const remaining=Math.max(0,(plan.p.days??0)-current.days)
  const gap=targetGap(plan.target,current.total,remaining)
  const dayGoal=ratio(plan.target,plan.p.days)
  const revenue=daily?netSales(daily):null
  const highest=[...current.sales].sort((a,b)=>netSales(b)-netSales(a))
  const predicted=current.days&&plan.p.days!=null?current.total+current.total/current.days*remaining:null
  const labelsWeek=Array.from({length:7},(_,i)=>dayShift(week,i))
  const dayOf=(i)=>current.sales.filter(r=>(asDate(r.date).getUTCDay()+6)%7===i)
  const customerValues=labelsWeek.map(date=>max.sales.find(r=>r.date===date&&r.status==='영업')?.customers??null)
  const dayTime=['morning','afternoon','evening'].map((key,i)=>[['오전','오후','저녁'][i],current.sales.some(r=>r[key]!=null)?sum(current.sales.map(r=>r[key])):null])
  const textQuery=(view.salesSearch??'').toLowerCase()
  const resultRows=sorted(months.covered).filter(r=>(r.date+' '+r.memo+' '+r.status).toLowerCase().includes(textQuery))
  return head('오늘의 장사','영업일·휴무·미기록을 구분하고 매출과 목표 대비 실적을 확인하세요.',button('매출 기록','mx-date:'+ref,'plus','primary'))
    +toolbar('분석 기간',col('salesDate','기준일',ref,'type="date"'),monthField('salesMonth','기록 표시 월',month))
    +`<div class="mx-lead-cards">${cards([['선택일 실제 순매출',won(revenue),daily?.status==='휴무'?'휴무':daily?ref:'미기록','wallet'],['일 목표 매출',won(dayGoal,true),pct(ratio(revenue,dayGoal)),'target'],['이번 주 누적',won(wk.total),'전주 같은 요일 구간 '+pct(change(wk.total,prev.total)),'chart'],['선택 월 누적',won(current.total),'전월 같은 날짜 구간 '+pct(change(current.total,priorMonth.total)),'calendar']])}</div>`
    +`<div class="columns">${panel('월간 매출 달력',calendar(months.covered,month)+note('칸을 선택하면 기록을 추가하거나 수정할 수 있어요. 색상 농도는 해당 월의 매출 규모를 나타냅니다.'))}${panel('목표까지 남은 매출',cards([['남은 목표',won(gap.gap,true)],['하루 평균 필요 매출',won(gap.daily,true)],['남은 예정 영업일',unit(plan.p.days==null?null:remaining,'일')],['월말 예상 매출',won(predicted),'기록된 영업일 평균으로 추정'],['평균 객단가',won(current.ticket),'주문 수가 기록된 영업일 기준'],['재방문 고객 비중',pct(current.returningRate),'방문·재방문 수가 모두 기록된 날 기준'],['기록한 영업·휴무',current.days+'일 · '+current.closed+'일'],['최고 매출일',won(highest[0]?netSales(highest[0]):null),highest[0]?.date],['최저 매출일',won(highest.length?netSales(highest.at(-1)):null),highest.at(-1)?.date]]))}</div>`
    +lineChart('주간 순매출','실제 기록 · 단위 만 원',labelsWeek.map(d=>d.slice(5)),[{name:'순매출',values:labelsWeek.map(d=>{const item=max.sales.find(r=>r.date===d);return item?netSales(item):null})}])
    +`<div class="columns equal">${panel('요일별 평균',table(['요일','평균 순매출','기록 영업일'],['월','화','수','목','금','토','일'].map((label,i)=>{const rows=dayOf(i);return [label,won(ratio(sum(rows.map(netSales)),rows.length)),unit(rows.length,'일')]})))}${panel('시간대 매출',dayTime.some(([,value])=>value!=null)?bars(dayTime.filter(([,value])=>value!=null)):empty('시간대 매출을 기록하면 비교할 수 있어요.'))}</div>`
    +(customerValues.some(n=>n!=null)?panel('주간 방문 고객',table(['날짜','방문 고객'],labelsWeek.map((d,i)=>[d,unit(customerValues[i],'명')]))):'')
    +panel('일별 기록',toolbar('검색',col('salesSearch','날짜·메모',view.salesSearch??'','type="search"'))+listings(resultRows,['날짜','영업','순매출','지출','주문·방문','객단가','메모','관리'],r=>[r.date,r.status,won(netSales(r)),won(r.spend),`${r.orders??'—'} · ${r.customers??'—'}`,won(r.ticket??ratio(netSales(r),r.orders)),r.memo,edit('sales',r.id)],'이 달의 일별 기록이 없습니다.'),link('경영 보고서','reports','document'))
}
export function materialPage(shop){
  const max=shopMax(shop)
  const expanded=expandShop(shop)
  const products=expanded.products.filter(p=>p.price!=null&&p.volume!=null).map(p=>[p,productCost(p)]).filter(([,r])=>r)
  const cutVolume=ratio(sum(products.map(([p])=>p.volume)),products.length)
  const cutMargin=ratio(sum(products.map(([,r])=>r.contribution)),products.length)
  const matrix=products.map(([p,r])=>[p.name,unit(p.volume,'개'),won(r.contribution),won(r.totalContribution),`${p.volume>=cutVolume?'판매 상위':'판매 하위'} · ${r.contribution>=cutMargin?'공헌 상위':'공헌 하위'}`])
  return head('원재료 · 레시피','같은 재료를 쓰는 메뉴의 예상 원가를 한 곳에서 관리하세요.',button('원재료 추가','mx-edit:materials','plus','primary')+button('레시피 연결','mx-edit:recipes','plus'))
    +panel('원재료 마스터',listings(max.materials,['재료','공급처','구매 규격','사용 가능 단가','예상 사용량','가격 이력','관리'],r=>{
      const used=usageProjection(shop).get(r.id)
      return [r.name,r.supplier,`${number(r.qty)} ${r.unit} · ${won(r.price)}`,`${number(r.price/r.qty/(1-(r.loss??0)/100))}원/${r.unit}`,used==null?'—':`${number(used)} ${r.unit}/월`,html(`<details><summary>이력 ${r.history.length}건</summary>${esc(r.history.slice().reverse().map(e=>e.date+' '+won(e.price)).join(' · '))}</details>`),edit('materials',r.id)]
    },'원재료를 등록하면 여러 메뉴에 연결할 수 있어요.'))
    +panel('상품별 레시피',note('여기서 연결한 재료는 상품 화면에서 직접 입력한 기존 배합 원가에 추가됩니다. 같은 재료 비용은 한 곳에만 입력하세요.')+listings(max.recipes,['상품','재료','사용량','개당 원가','관리'],r=>{
      const material=max.materials.find(x=>x.id===r.material)
      return [shop.products.find(p=>p.id===r.product)?.name??'상품 없음',material?.name??'재료 없음',`${number(r.used)} ${r.unit}`,won(material?ingredientCost(normalizeMaterial(material,r)):null),edit('recipes',r.id)]
    },'아직 연결된 레시피 재료가 없어요.'),link('상품 관리','products','cube'))
    +panel('메뉴 엔지니어링 매트릭스',note(cutVolume==null?'판매량과 판매가가 기록된 상품을 평가해요.':`등록 상품 평균 판매량 ${number(cutVolume)}개 및 개당 공헌이익 ${won(cutMargin)}을 경계로 나눴어요.`)+table(['상품','월 판매량','개당 공헌이익','월 공헌이익','분류'],matrix))
}
export function stockPage(shop,view){
  const max=shopMax(shop), month=monthValue(view.stockMonth,dayNow().slice(0,7)), now=dayNow()
  const moves=max.moves.filter(r=>r.date.startsWith(month))
  const cost=m=>m.price
  const value=items=>items.some(m=>cost(m)!=null)?sum(items.filter(m=>cost(m)!=null).map(m=>cost(m)*m.qty)):null
  const usage=usageProjection(shop)
  const purchase=moves.filter(r=>r.kind==='입고'), waste=moves.filter(r=>r.kind==='폐기')
  return head('재고 · 폐기','입출고 기록으로 실제 재고를 계산하고 부족·유통기한을 확인하세요.',button('품목 추가','mx-edit:stock','plus','primary')+button('거래 기록','mx-edit:moves','plus'))
    +toolbar('거래 집계',monthField('stockMonth','기준 월',month))
    +cards([['월 입고 금액',purchase.length?won(value(purchase)):'미기록','단가가 등록된 거래'],['월 폐기 비용',waste.length?won(value(waste)):'미기록','단가가 등록된 거래'],['재고 평가액',max.stock.length?won(sum(max.stock.map(s=>(stockPosition(s,max.moves)??0)*(s.price??0)))):'미기록','현재 등록 단가 기준']])
    +panel('재고 현황',listings(max.stock,['품목','수량','금액','상태','월 예상 사용량','최근 30일 소진 예상','구매 필요량','관리'],s=>{
      const pos=stockPosition(s,max.moves), material=max.materials.find(m=>m.id===s.material)
      const plan=usage.get(s.material)
      const demand=plan==null?null:plan*UNIT[material.unit][1]/UNIT[s.unit][1]
      const recent=max.moves.filter(m=>m.item===s.id&&['사용','출고'].includes(m.kind)&&m.date<=now&&m.date>=dayShift(now,-29))
      const average=recent.length?sum(recent.map(r=>r.qty))/30:null
      return [s.name,pos==null?'미기록':`${number(pos)} ${s.unit}`,pos==null||s.price==null?'—':won(pos*s.price),[pos!=null&&pos<(s.minimum??0)?'재고 부족':'',s.expiry?(s.expiry<now?'유통기한 경과':s.expiry<=dayShift(now,7)?'7일 내 만료':''):''].filter(Boolean).join(' · ')||'—',demand==null?'—':`${number(demand)} ${s.unit}`,unit(ratio(pos,average),'일'),pos==null?'—':`${number(Math.max(0,(s.minimum??0)+(demand??0)-pos))} ${s.unit}`,edit('stock',s.id)]
    },'품목을 등록하고 거래를 기록하세요.')+note('레시피 사용량은 예상치입니다. 실제 재고는 초기 수량과 거래만으로 계산합니다.'))
    +panel('재고 이동 기록',listings(sorted(moves),['일자','품목','공급처','구분','수량','당시 단가','관리'],r=>{
      const item=max.stock.find(s=>s.id===r.item)
      return [r.date,item?.name??'—',item?.supplier??'',r.kind,number(r.qty),won(r.price),edit('moves',r.id)]
    },'이 달에 기록한 거래가 없어요.'),link('CSV 도구','data','download'))
}
export function workforcePage(shop,view){
  const max=shopMax(shop), month=monthValue(view.workMonth,dayNow().slice(0,7))
  const shifts=max.shifts.filter(r=>r.date.startsWith(month)), hours=sum(shifts.map(r=>r.hours)), expense=sum(shifts.map(r=>r.hours*r.wage+(r.extra??0)))
  const revenue=monthPerformance(shop,month)?.revenue
  const margin=shop.profile.month===month?calcContext(expandShop(shop)).result?.margin:null
  const salesByDay=new Map(max.sales.filter(row=>row.date.startsWith(month)&&row.status==='영업').map(row=>[row.date,row]))
  const productivity=[['오전','morning'],['오후','afternoon'],['저녁','evening']].map(([label,key])=>{
    const matched=shifts.filter(r=>r.band===label&&salesByDay.get(r.date)?.[key]!=null)
    const days=[...new Set(matched.map(r=>r.date))]
    const sales=sum(days.map(day=>salesByDay.get(day)[key]))
    const labor=sum(matched.map(r=>r.hours*r.wage+(r.extra??0)))
    return [label,unit(days.length,'일'),won(days.length?sales:null),won(days.length?labor:null),won(ratio(sales,sum(matched.map(r=>r.hours)))),won(margin==null?null:ratio(sales*margin,sum(matched.map(r=>r.hours)))),pct(ratio(labor,sales))]
  })
  return head('직원 근무 기록','시급과 유급 시간을 기록해 월 인력 비용과 생산성을 비교하세요.',button('근무 추가','mx-edit:shifts','plus','primary')+link('고용 비용 계산','labor','people'))
    +toolbar('집계',monthField('workMonth','기준 월',month))
    +cards([['유급 근무시간',unit(shifts.length?hours:null,'시간')],['기록 급여 합계',won(shifts.length?expense:null)],['근무 시간당 매출',won(ratio(revenue,hours))],['매출 대비 기록 급여',pct(ratio(shifts.length?expense:null,revenue))]])
    +panel('시간대별 생산성',table(['시간대','비교일','기록 매출','기록 급여','유급 시간당 매출','시간당 예상 공헌','매출 대비 급여'],productivity)+note('같은 날짜·시간대에 매출과 근무를 모두 기록한 날만 비교합니다. 시간당 예상 공헌은 분석 월의 계획 공헌이익률을 매출에 적용합니다. 근무가 여러 시간대에 걸치면 나눠 입력하세요.'))
    +panel('근무 일정 및 비용',note('직원별 적용 시급과 추가 지급액을 직접 가져옵니다. 급여 계산기의 기존 고정 인건비에는 자동 가산하지 않습니다.')+listings(sorted(shifts),['날짜','직원','시간대','유급 시간','시급','기록 급여','메모','관리'],r=>[r.date,shop.staff.find(w=>w.id===r.worker)?.name??'—',r.band,unit(r.hours,'시간'),won(r.wage),won(r.hours*r.wage+(r.extra??0)),r.memo,edit('shifts',r.id)],'가게에 등록된 직원의 근무를 기록하세요.'))
}

export const analysisModes=['가격 × 판매량','매출 × 변동비율','임대료 × 매출','판매가격 × 재료비','고정비 × 변동비율']
export const analysisValues=[-20,-10,0,10,20]
const selectedAt=(v,n)=>Math.min(n-1,Math.max(0,Number.isInteger(Number(v))?Number(v):2))
export function sensitivityPage(shop,view){
  const ctx=calcContext(expandShop(shop)), r=ctx.result
  const mode=selected(view.hmKind,analysisModes)
  const ticket=validNumber(view.hmPrice,ctx.p.ticket??0), revenue=r?.revenue??0
  const volume=validNumber(view.hmVolume,ticket>0?revenue/ticket:0)
  const fixed=validNumber(view.hmFixed,r?.fixed??0), vr=validNumber(view.hmRate,(r?.rate??0)*100)/100
  const cost=validNumber(view.hmUnit,ticket*vr)
  const base={price:ticket,volume,revenue:validNumber(view.hmRevenue,revenue),fixed,rate:vr,unit:cost,rent:Math.min(fixed,ctx.p.rentBudget??0)}
  const indexX=selectedAt(view.hmX,5), indexY=selectedAt(view.hmY,5)
  const results=analysisValues.map(y=>analysisValues.map(x=>sensitivity(base,mode,1+x/100,1+y/100)))
  const cell=results[indexY][indexX]
  const matrix=table([mode.split(' × ')[1]+' / '+mode.split(' × ')[0],...analysisValues.map(x=>(x>0?'+':'')+x+'%')],results.map((row,i)=>[(analysisValues[i]>0?'+':'')+analysisValues[i]+'%',...row.map((p,j)=>{
    const status=cellStatus(p.profit,ctx.desired)
    return html(`<button type="button" data-action="mx-cell:${j}:${i}" aria-pressed="${i===indexY&&j===indexX}" class="mx-cell ${status[1]} ${i===2&&j===2?'baseline':''}"><b>${won(p.profit)}</b><small>${i===2&&j===2?'기준 · ':''}${status[0]}</small></button>`)
  })]),{responsive:false})
  const risk=riskGrid([base.revenue*.8,base.revenue*1.2],[vr*.8,vr*1.2],[fixed*.8,fixed*1.2])
  return head('민감도 분석','가격, 판매량과 비용의 조합이 이익에 미치는 영향을 살펴보세요.',link('시나리오 관리','simulation','slider'))
   +panel('분석 변수',`<div class="mx-inputs">${select('hmKind','비교할 두 변수',mode,analysisModes)}${num('hmPrice','기준 판매가',ticket)}${num('hmVolume','기준 판매량',volume)}${num('hmUnit','개당 변동비',cost)}${num('hmRevenue','기준 매출',base.revenue)}${num('hmFixed','기준 고정비',fixed)}${num('hmRate','기준 변동비율 (%)',vr*100,0,1000)}</div>`)
   +`<div class="mx-recalc">`+panel('예상 영업이익 히트맵',note('행·열의 백분율은 각 기준값에 대한 상대 변화예요. 가운데 0% × 0%가 현재 입력 위치입니다.')+matrix)
   +panel('선택한 조건',cards([['예상 영업이익',won(cell.profit),cellStatus(cell.profit,ctx.desired)[0]],['예상 매출',won(cell.revenue)],['총비용',won(cell.total)],['손익분기점',won(cell.breakeven,true)]]))
   +panel('가정별 위험 범위',note('매출·변동비율·고정비를 각 기준의 80~120%에서 9등분한 729개 가상 조합입니다. 실제 사업의 실패 확률을 뜻하지 않아요.')+cards([['최저 이익',won(risk.low)],['중앙값',won(risk.median)],['최고 이익',won(risk.high)],['적자 조합 비율',pct(risk.loss/risk.iterations),risk.loss+' / '+risk.iterations+'개 조합']]))+'</div>'
}
function cellStatus(profit,target){
  return profit<0?['적자','loss']:Math.abs(profit)<.01?['손익 균형','even']:target!=null&&profit>=target?['목표 달성','hit']:['흑자','gain']
}
export function pricingPage(shop,view){
  const projected=expandShop(shop)
  const options=projected.products.map((p,i)=>[String(i),p.name])
  const index=view.ppProduct??''
  const product=index===''?null:projected.products[Number(index)]
  const costResult=product?productCost(product):null
  const price=validNumber(view.ppPrice,product?.price??4500), next=validNumber(view.ppNext,5000), volume=validNumber(view.ppVolume,product?.volume??3000)
  const fee=validNumber(view.ppFee,product?.feeRate??0), actualCost=costResult?costResult.variable-(product.price??0)*(product.feeRate??0)/100:1500
  const params={price,next,cost:validNumber(view.ppCost,actualCost),volume,demand:validNumber(view.ppDemand,volume),fixed:validNumber(view.ppFixed,0),fee,discount:validNumber(view.ppDiscount,0),coupon:validNumber(view.ppCoupon,0),ship:validNumber(view.ppShip,0),bundle:validNumber(view.ppBundle,1)}
  const result=priceCase(params), margin=validNumber(view.ppMargin,25)/100
  const denominator=(1-params.discount/100)*(1-fee/100-margin)
  const targetPrice=denominator>0?((params.cost*params.bundle+params.ship)+params.coupon*(1-fee/100-margin))/denominator:null
  return head('가격 · 할인 분석','가격과 주문 수를 독립적으로 바꿔 기존 이익을 유지할 수 있는지 비교하세요.')
    +panel('판매 조건',`<div class="mx-inputs">${select('ppProduct','등록 상품',index,[['','직접 입력'],...options])}${num('ppPrice','기존 판매가',price)}${num('ppVolume','기존 판매량',volume)}${num('ppNext','행사 전 변경 가격',next)}${num('ppDemand','변경 후 예상 주문 수',params.demand)}${num('ppCost','상품 1개당 비용',params.cost)}${num('ppBundle','주문당 제공 개수 (1+1은 2)',params.bundle,1,100000)}${num('ppDiscount','할인율 (%)',params.discount,0,100)}${num('ppCoupon','쿠폰 부담액',params.coupon)}${num('ppShip','주문당 배송비 지원',params.ship)}${num('ppFee','순결제액 기준 수수료 (%)',fee,0,100)}${num('ppFixed','행사 고정비',params.fixed)}${num('ppMargin','목표 공헌이익률 (%)',margin*100,0,100)}</div>`)
    +note(index===''?'초기 값은 가상 입력 예시예요.':'선택한 상품의 현재 예상 정보를 빈 검토 항목에 사용합니다.')
    +`<div class="mx-recalc">`+cards([['행사 순결제액',won(result.net)],['변경 전 개당 공헌이익',won(result.old)],['변경 후 주문당 공헌이익',won(result.contribution)],['기존 공헌이익 유지 판매량',unit(result.minimum,'건')],['허용 판매량 감소율',pct(result.drop),'음수면 판매량 증가가 필요'],['행사 고정비 회수 주문',unit(result.breakEven,'건')],['예상 행사 이익',won(result.profit)],['목표 마진 달성 판매가',won(targetPrice,true)]])+'</div>'
    +formula('기존 공헌이익 유지 판매량은 이전 총공헌이익을 변경 후 건당 공헌이익으로 나누어 올림합니다. 행사 고정비 회수 주문은 별도입니다.','수수료는 할인·쿠폰을 적용한 순결제액을 기준으로 합니다. 1+1, 세트, 묶음은 주문당 제공 개수와 개당 가변비로 반영됩니다.')
}
export function loansPage(shop,view){
  const loans=shopMax(shop).loans
  const loan=loans.find(r=>r.id===view.loanPick)??loans[0]
  const schedule=loan?amortize(loan):[]
  const changed=loan?amortize(loan,{variation:loan.variation??0}):[]
  const noEarly=loan?amortize(loan,{prepay:false}):[]
  const interest=rows=>sum(rows.map(r=>r.interest))
  const month=monthValue(view.loanMonth,dayNow().slice(0,7))
  const debt=new Map()
  for(const item of loans)for(const row of amortize(item)){
    const key=shiftMonth(item.date.slice(0,7),row.month-1)
    debt.set(key,(debt.get(key)??0)+row.payment)
  }
  return head('대출 · 자금 관리','상환 방식, 거치와 중도상환 조건에 따른 월 자금 흐름을 비교하세요.',button('대출 추가','mx-edit:loans','plus','primary'))
    +panel('등록 대출',listings(loans,['대출명','상환 방식','대출원금','연이율','상환기간','관리'],r=>[r.name,r.method,won(r.principal),unit(r.rate??0,'%'),unit(r.months,'개월'),edit('loans',r.id)],'대출을 추가하면 월 상환표가 표시돼요.'))
    +toolbar('계산 조건',select('loanPick','상환표 대출',loan?.id,loans.map(r=>[r.id,r.name])),monthField('loanMonth','금융 부담 기준 월',month))
    +cards([['선택 월 전체 상환액',won(debt.get(month)),'대출 원금·이자·중도상환·수수료 포함'],['선택 대출 총 이자',won(loan?interest(schedule):null)],['중도상환에 따른 이자 차이',won(loan?interest(noEarly)-interest(schedule):null),'수수료 차감 전'],['변경 금리 총 이자',won(loan?interest(changed):null),loan?unit(loan.variation??0,'%p'):'']])
    +panel('예상 월 상환표',table(['월','이자','예정 원금','중도상환','수수료','상환 합계','남은 원금'],schedule.map(row=>[shiftMonth(loan.date.slice(0,7),row.month-1),won(row.interest),won(row.principal),won(row.early),won(row.fee),won(row.payment),won(row.balance)]),{none:'등록된 대출이 없습니다.'}))
    +formula('연이율을 12개월로 나눈 고정 월 금리를 사용합니다. 거치 중에는 이자만 납부하고 중도상환 후 남은 기간을 기준으로 재계산합니다.','금리 비교는 첫 회차부터 변경된 금리가 적용되는 가정이에요. 실제 금융기관의 일수 계산, 원 단위 처리 및 수수료에 따라 달라질 수 있습니다.','대출 원금 상환과 중도상환액은 영업비용에 자동 합산하지 않습니다.')
}
export function costsPage(shop){
  const r=operating(expandShop(shop)), max=shopMax(shop)
  const categories=max.adjustments.map(row=>[row.name,row.value??0])
  const fixed=shop.costs.filter(c=>c.active&&c.kind==='고정비').map(c=>[c.name,vat(c.amount??0,c.vat??0)])
  return head('비용 구조','고정비와 변동비를 확인하고 별도 운영비 검토안을 준비하세요.',button('검토 비용 추가','mx-edit:adjustments','plus','primary')+link('실제 운영 비용 설정','break'))
   +cards([['총고정비',won(r?.fixed)],['총변동비',won(r?.variable)],['월 운영비 합계',won(r?.total)],['검토안 비용',won(sum(max.adjustments.map(row=>row.value))) ,'실제 비용에 자동 합산하지 않음']])
   +`<div class="columns equal">${panel('고정비 구성',bars(fixed))}${panel('별도 비용 검토안',bars(categories))}</div>`
   +panel('운영비 상세',listings(max.adjustments,['항목','구분','월 금액','설명','관리'],r=>[r.name,r.type,won(r.value),r.note,edit('adjustments',r.id)],'공과금, 임대·관리비와 광고비를 항목별로 비교할 수 있어요.'))
}
export function utilitiesPage(shop,view){
  const type=selected(view.utilKind,['부가세 포함·제외','세전·세후 수익','카드·배달 수수료','광고 손익','임대료·공과금','감가상각','장비 구매·임대','노무 비용 직접 계산'])
  const rows={
    '부가세 포함·제외':[['과세 공급대가','직접 적용 세율 (%)','공제 가능 매입세액','면세·비과세 매출'],[110000,10,0,0],([a,b,c,d])=>[['공급가액',vat(a,b)],['매출 세액',a-vat(a,b)],['직접 입력 기준 예상 세액',a-vat(a,b)-c],['합계 매출액',a+d]]],
    '세전·세후 수익':[['세전 이익','직접 입력 소득 관련 세금','기타 공제'],[0,0,0],([a,b,c])=>[['세후 이익',a-b-c],['차감액 합계',b+c]]],
    '카드·배달 수수료':[['수수료 적용 주문액','직접 입력 수수료율 (%)','추가 건당 비용','주문 수'],[0,0,0,1],([a,b,c,d])=>[['주문당 수수료',a*b/100+c],['월 총 수수료',(a*b/100+c)*d],['수수료 차감 후 주문액',a-a*b/100-c]]],
    '광고 손익':[['추가 매출','공헌이익률 (%)','광고비'],[0,0,0],([a,b,c])=>[['광고비 차감 뒤 추가 이익',a*b/100-c],['광고비 회수 필요 매출',ratio(c,b/100)]]],
    '임대료·공과금':[['임대료','전기','수도','가스·관리'],[0,0,0,0],v=>[['월 운영비',sum(v)],['연환산 비용',sum(v)*12]]],
    '감가상각':[['구매가','예상 잔존가액','사용기간 (개월)'],[0,0,36],([a,b,c])=>[['월 정액 상각비',b<=a?ratio(a-b,c):null],['연환산 상각비',b<=a&&c>0?(a-b)/c*12:null]]],
    '장비 구매·임대':[['구매가','월 구매 유지비','월 임대료','비교월 수'],[0,0,0,12],([a,b,c,d])=>[['구매 기간 비용',a+b*d],['임대 기간 비용',c*d],['임대 대비 구매 차액',a+(b-c)*d],['동일 비용 도달 개월',ratio(a,c-b),'개월']]],
    '노무 비용 직접 계산':[['기본급','직접 확인한 주휴·가산수당','사업주 사회보험 부담액','퇴직급여 예상 부담액'],[0,0,0,0],v=>[['월 인건비 합계',sum(v)],['연환산 인건비',sum(v)*12]]],
  }
  const [labels,defaults,calc]=rows[type]
  const values=labels.map((_,i)=>validNumber(view['u'+i],defaults[i]))
  return head('세금 · 노무 · 운영 도구','직접 확인한 금액과 요율을 넣어 비용을 비교하세요.')
   +panel('계산 조건',select('utilKind','계산 종류',type,Object.keys(rows))+`<div class="mx-inputs">${labels.map((label,i)=>num('u'+i,label,values[i])).join('')}</div>`)
   +`<div class="mx-recalc">`+panel('계산 결과',cards(calc(values).map(([name,value,suffix])=>[name,suffix?unit(value,suffix):won(value)])))+'</div>'
   +note('법정 적용 요율·공제·자격을 자동 판정하지 않습니다. 부가세 화면의 기본값은 산술 예시이며, 간이·면세·혼합 조건은 실제 해당 금액과 과세분을 구분해 입력하세요.')
   +panel('공식 기준 안내',`<p class="small">안내 페이지 확인일 2026-11-26</p><div class="actions"><a class="btn" href="https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7806" target="_blank" rel="noopener noreferrer">국세청 부가가치세 안내</a><a class="btn" href="https://www.moel.go.kr/mainpop2.do" target="_blank" rel="noopener noreferrer">고용노동부 주휴수당 안내</a></div>`)
}

const kinds=['일일','주간','월간','분기','연간','상품','비용','인건비','판매채널','재고','창업','시나리오']
export function reportSpec(shop,view){
  const max=shopMax(shop), type=selected(view.reportKind,kinds), day=dateValue(view.reportDate,dayNow())
  const month=day.slice(0,7), quarter=Math.floor((Number(month.slice(-2))-1)/3)*3+1
  const months=type==='연간'?Array.from({length:12},(_,i)=>day.slice(0,4)+'-'+String(i+1).padStart(2,'0')):type==='분기'?Array.from({length:3},(_,i)=>day.slice(0,4)+'-'+String(quarter+i).padStart(2,'0')):[month]
  const expanded=expandShop(shop), ctx=calcContext(expanded)
  const actual=months.map(m=>monthPerformance(shop,m)).filter(Boolean)
  let headers,rows,period=months.length===1?month:months[0]+' ~ '+months.at(-1), basis='현재 등록 조건 · 예상'
  if(['일일','주간'].includes(type)){
    const from=type==='주간'?weekStart(day):day, until=type==='주간'?dayShift(from,6):day
    period=from===until?from:from+' ~ '+until
    basis='실제 일별 입력'
    headers=['날짜','영업 구분','순매출','당일 지출','주문 수','방문 고객','기록 메모']
    rows=sorted(salesSummary(max.sales,from,until).covered).map(r=>[r.date,r.status,netSales(r),r.spend,r.orders,r.customers,r.memo])
  } else if(['월간','분기','연간'].includes(type)){
    basis='월별 선택 원천 · 실제 입력 범위'
    headers=['월','원천','순매출','영업이익','영업일','현금흐름']
    rows=months.map(m=>{
      const row=actual.find(item=>item.month===m)
      return [m,row?.basis??'미기록',row?.revenue??null,row&&!row.unrecorded?reportRecord(row).profit:null,row?.days??null,row?.cash??null]
    })
  } else if(type==='상품'){
    headers=['상품','판매가','개당 변동원가','개당 공헌이익','월 판매 수량','월 공헌이익']
    rows=expanded.products.map(p=>{const r=productCost(p);return [p.name,p.price,r?.variable,r?.contribution,p.volume,r?.totalContribution]})
  } else if(type==='비용'){
    headers=['항목','현재 운영액','기준']
    rows=[['월 고정비',ctx.result?.fixed,'선택한 공통 운영 기준'],['월 변동비',ctx.result?.variable,'선택한 공통 운영 기준'],...max.adjustments.map(r=>[r.name,r.value,'별도 검토 비용 · 미합산'])]
  } else if(type==='인건비'){
    headers=['날짜','직원','시간대','유급 시간','기록 인건비']
    rows=sorted(max.shifts.filter(s=>s.date.startsWith(month))).map(s=>[s.date,shop.staff.find(w=>w.id===s.worker)?.name??'—',s.hours,s.hours*s.wage+(s.extra??0)])
    basis='실제 근무 기록 · 직접 입력 시급'
  } else if(type==='판매채널'){
    headers=['채널','예상 주문당 공헌이익','월 매출','월 이익']
    rows=shop.channels.map(c=>{const r=channelCost(c);return [c.name,r?.contribution,r?.revenue,r?.profit]})
  } else if(type==='재고'){
    headers=['날짜','품목','유형','수량','당시 단가']
    rows=sorted(max.moves.filter(m=>m.date.startsWith(month))).map(m=>[m.date,max.stock.find(s=>s.id===m.item)?.name??'—',m.kind,m.qty,m.price])
    basis='입력한 재고 거래'
  } else if(type==='창업'){
    const r=investment(shop.start,ctx.result,ctx.profit)
    headers=['항목','값','단위']
    rows=[['총 창업 자금',r.needed,'원'],['회수 대상 투자비',r.recoverable,'원'],['월 회수 가능 현금',r.monthly,'원'],['단순 회수 기간',r.months,'개월']]
  } else {
    headers=['시나리오','예상 매출','예상 비용','예상 영업이익','안전마진율 (%)']
    rows=scenarioRows(expanded).map(([name,r])=>[name,r?.revenue,r?.total,r?.profit,r?.safetyRate==null?null:r.safetyRate*100])
    basis='입력 변화율에 따른 가상 결과'
  }
  return {type,day,period,basis,headers,rows}
}
export function reportsPage(shop,view){
  const spec=reportSpec(shop,view), month=spec.day.slice(0,7)
  return head('경영 보고서','실적, 운영 항목과 시나리오를 기간별로 확인하고 보관하세요.',button('인쇄 · PDF','mx-report:print','document','primary')+button('CSV','mx-report:csv','download')+button('XLSX','mx-report:xlsx','download'))
    +toolbar('보고서 조건',select('reportKind','종류',spec.type,kinds),col('reportDate','기준 날짜',spec.day,'type="date"'),select('reportSource',month+' 월 실적 원천',shopMax(shop).periods[month]??sources[0],sources))
    +note('월별 실적 원천은 해당 월의 직접 입력과 일별 합산 중 하나를 사용합니다. 일별 합산에는 영업이익·현금흐름을 임의로 계산하지 않습니다.')
    +`<section class="panel mx-report"><div class="section-head"><h2>${spec.type} 경영 보고서</h2><span class="pill">${esc(spec.basis)}</span></div><p class="muted">${esc(shop.name)} · ${esc(spec.period)} · 금액은 원 단위${shop.demo?' · 가상 예시':''}</p>${reportTable(spec)}</section>`
}
export const reportTable=spec=>table(spec.headers,spec.rows.map(r=>r.map(v=>v==null?'—':typeof v==='number'?number(v):v)))
export const importChoices=[['sales','일별 매출'],['records','월별 실적'],['products','상품'],['materials','원재료'],['stock','재고 품목'],['cashEvents','입출금 일정']]
export const importColumns={
 cashEvents:['date','kind','name','amount','actualDate','actualAmount','saleDate','channel','grossSettlement','feeSettlement','discountSettlement','adsSettlement','otherSettlement','memo'],
 sales:['date','status','source','gross','cash','card','delivery','other','refund','spend','orders','customers','returning','ticket','hours','morning','afternoon','evening','memo'],
 records:['month','revenue','days','cogs','variable','fixed','labor','rent','tax','cash','memo'],
 products:['name','category','price','direct','pack','payment','selling','other','feeRate','volume'],
 materials:['name','supplier','price','qty','unit','loss','memo'],
 stock:['name','kind','unit','initial','minimum','price','expiry','supplier']
}
const fieldAliases={month:['월','실적 월'],revenue:['순매출','매출'],cogs:['매출원가'],variable:['기타 변동비'],fixed:['기타 고정비'],labor:['인건비'],rent:['임대료'],tax:['세금'],cash:['현금흐름','현금 매출'],days:['영업일'],name:['품목','상품명','원재료명','이름']}
export const suggestMapping=(kind,headers)=>Object.fromEntries(importColumns[kind].map(key=>[key,headers.findIndex(h=>[key,...(fieldAliases[key]??[]),labels[key]].includes(h.trim()))]))
export function dataPage(shop,view){
  const type=importChoices.some(([key])=>key===view.importKind)?view.importKind:'sales'
  const incoming=view.incoming
  return head('가져오기 · 백업','CSV는 적용 전에 열을 연결하고 중복·오류를 확인하세요.',link('기존 백업 설정','settings','settings'))
    +panel('CSV 가져오기',toolbar('대상 선택',select('importKind','데이터 종류',type,importChoices))+note('UTF-8 CSV를 지원합니다. 템플릿의 첫 행을 기준으로 작성하거나, 불러온 파일의 열을 아래에서 직접 연결하세요.')+`<div class="actions">${button('CSV 선택','mx-file:csv','plus','primary')}${button('CSV 템플릿','mx-template:'+type,'download')}${button('현재 목록 CSV','mx-export:'+type,'download')}</div>`)
    +(incoming?panel('가져오기 미리보기',note(incoming.filename+' · '+(incoming.rows.length-1)+'행')+`<div class="mx-inputs">${importColumns[type].map(key=>select('map-'+key,labels[key]??key,String(incoming.mapping[key]??-1),[['-1','건너뛰기'],...incoming.rows[0].map((h,i)=>[String(i),h])])).join('')}${select('importDuplicates','중복 처리',view.importDuplicates??'건너뛰기',['건너뛰기','기존 행 교체'])}</div>`+table(incoming.rows[0],incoming.rows.slice(1,6))+button('검증 후 가져오기','mx-apply','check','primary')):'')
    +panel('JSON 백업',note('가게 백업에는 이 가게의 상품, 기록과 연결 데이터가 들어갑니다. 병합하면 새 ID로 복사되어 같은 이름의 가게를 덮어쓰지 않습니다.')+`<div class="actions">${button('전체 백업','json','download')}${button('전체 복원','import','save')}${button('현재 가게 백업','mx-shop-backup','download')}${button('가게 백업 병합','mx-file:shop','plus', 'primary')}</div>`)
}
export function dashboardExtras(shop,view){
 const max=shopMax(shop), today=dayNow()
 const actual=monthPerformance(shop,shop.profile.month)
 const daily=max.sales.find(r=>r.date===today)
 const currentDay=daily?netSales(daily):null
 const basis=actual?.basis??'선택 월 미기록'
 const products=expandShop(shop).products.map(p=>[p.name,productCost(p)?.totalContribution]).filter(([,v])=>v!=null).sort((a,b)=>b[1]-a[1]).slice(0,4)
 const period=shop.profile.month
 const prev=monthPerformance(shop,shiftMonth(period,-1))
 const signal=change(actual?.revenue,prev?.revenue)
 const r=calcContext(expandShop(shop))
 const actualMetrics=recordedMetrics(shop,today)
 const widgets={
  today:panel('실제 장사 기록',cards([['오늘 순매출',won(currentDay),daily?.status==='휴무'?'휴무':daily?today:'미기록'],['이번 주 순매출',won(actualMetrics.week),'월요일부터 오늘까지'],['이번 달 순매출',won(actualMetrics.month),'일별 기록 누적'],['선택 월 실제 매출',won(actual?.revenue),basis],['선택 월 실제 영업이익',won(actualMetrics.profit),basis],['선택 월 기록 세후 이익',won(actualMetrics.afterTax),'기록 영업이익 − 기록 세금'],['선택 월 목표 매출 달성',pct(ratio(actual?.revenue,r.target)),won(r.target)],['선택 월 실제 손익분기점 달성',pct(ratio(actual?.revenue,r.result?.breakeven)),won(r.result?.breakeven)]])+link('일별 기록 보기','sales','calendar')),
  products:panel('상품별 월 공헌이익',bars(products)+link('원재료와 메뉴 분석','materials','cube')),
  insights:panel('운영 인사이트',note(signal!=null&&prev.basis===actual.basis?`선택 월 매출은 같은 원천 기준 전월 대비 ${pct(signal)} 변했어요.`:'같은 원천의 비교 월이 있으면 매출 변화를 표시합니다.')+note(r.result?.safety==null?'안전마진을 확인하려면 운영 조건을 입력하세요.':r.result.safety>=0?`계획 매출은 손익분기점보다 ${won(r.result.safety)} 높아요.`:`계획 매출은 손익분기점까지 ${won(-r.result.safety)} 더 필요해요.`)+link('경영 개선 분석','improve','spark')+link('현금흐름 전망','cashflow','wallet'))
 }
 const order=max.widgets.length?max.widgets:['today','products','insights']
 return `<section class="mx-workspace-intro">`+toolbar('경영 기록',monthField('dashMonth','분석 월',period),button('카드 편집','mx-widgets','settings'))+`<div class="mx-dashboard-extra">${order.filter(k=>widgets[k]).map(k=>widgets[k]).join('')}</div></section>`
}
export function scenarioRows(shop){
 return [['현재 상태',operating(shop)],...shop.scenarios.map(s=>[s.name,resultForScenario(shop,s)])]
}
import { scenarioResult } from './engine.mjs'
function resultForScenario(shop,s){ return scenarioResult(shop,operating(shop),s) }

export const directory={
 tasks:'급여 임대 세금 발주 운영 업무 일정 체크리스트',cashflow:'7일 30일 60일 90일 현금흐름 정산 입금 준비금',improve:'원가 절감 광고 가격 매출 개선 분석',guides:'세무 노무 정책자금 지원 상권 공식 기관',welcome:'서비스 소개와 샘플 체험',home:'가게 핵심 지표와 예상 영업이익',sales:'일별 기록 · 매출 달력 · 오늘 목표',records:'기존 직접 입력 월 실적과 연간 비교',break:'월·주·일 손익분기점',goal:'목표 이익과 필요한 판매량',monthly:'월 매출 · 세후 이익 · 실제 현금',costs:'고정비 구조와 비용 검토안',products:'상품 가격·원가·공헌이익',materials:'원재료 가격 변경과 레시피 연결',stock:'재고 거래 · 폐기 · 부족',labor:'직원별 급여와 고용 시뮬레이션',workforce:'유급 근무시간과 기록 인건비',channels:'배달과 매장 판매 정산 비교',pricing:'가격 인상·쿠폰·1+1 손익',simulation:'가게 조건별 시나리오',sensitivity:'판매가 × 판매량 · 위험 범위',diagnosis:'가게 수치에 근거한 운영 진단',investment:'창업 자금과 투자금 회수',loans:'세 가지 대출 상환 방식',utilities:'직접 입력 세금·노무·수수료',reports:'일·주·월·분기·연간 보고서',data:'CSV 미리보기·열 매핑·백업',settings:'복수 사업장과 환경 설정'
}

export function startupExtras(shop,view,shops){
  const ctx=calcContext(expandShop(shop))
  const plan=investment(shop.start,ctx.result,ctx.profit)
  const targetMonths=Math.max(1,validNumber(view.startPeriod,24))
  const growth=validNumber(view.startGrowth,0)
  const adverse=validNumber(view.startAdverse,20)/100
  const pass=ctx.result?.margin
  const debtDelta=plan.monthly!=null&&ctx.result?ctx.result.profit-plan.monthly:null
  const needed=pass>0&&debtDelta!=null&&plan.recoverable>0?Math.max(0,(plan.recoverable/targetMonths+ctx.result.fixed+debtDelta)/pass):null
  const forecast=Array.from({length:12},(_,i)=>i+1)
  const scenario=factor=>forecast.map((_,i)=>{
    if(plan.monthly==null||!ctx.result)return null
    return (shop.start.reserve??0)+sum(forecast.slice(0,i+1).map(month=>plan.monthly+ctx.result.contribution*(factor*(1+growth/100)**(month-1)-1)))
  })
  return panel('창업 타당성 비교',`<div class="mx-inputs">${num('startPeriod','목표 투자 회수 기간 (개월)',targetMonths,1,600)}${num('startGrowth','월 초기 매출 성장률 (%)',growth,-100,40)}${num('startAdverse','보수·낙관 매출 간격 (%)',adverse*100,0,100)}</div>`+
    cards([['목표 기간 회수에 필요한 월 매출',won(needed,true),'현재 비용 구조·월 금융 지출 기준'],['운영 가능 기간',unit(plan.runway,'개월'),'현재 현금 적자가 일정할 때'],['필요 자기자본',won(Math.max(0,plan.needed-(shop.start.loan??0)-(shop.start.funding??0))),'대출 및 기타 조달 차감']]))
    +(plan.monthly==null||!ctx.result?'':lineChart('1년 예비자금 추정','가격·비용 구조 유지 가정 · 단위 만 원',forecast.map(m=>m+'개월'),[{name:'기준',values:scenario(1)},{name:'보수적',values:scenario(1-adverse),dashed:true},{name:'낙관적',values:scenario(1+adverse)}]))
    +panel('등록한 창업 후보 비교',table(['사업장','보증금','예비자금','필요 창업비','월 회수 가능 현금','단순 회수'],shops.filter(s=>s.demo===shop.demo).map(s=>{
      const now=calcContext(expandShop(s)), summary=investment(s.start,now.result,now.profit)
      return [s.name,won(s.start.deposit??0),won(s.start.reserve??0),won(summary.needed),won(summary.monthly),unit(summary.months,'개월')]
    }))+note('사업장별로 창업 조건을 저장해 비교할 수 있어요. 보수·낙관 자금 곡선은 기본 월 현금에 매출 변화에 따른 공헌이익 차이를 반영한 가정입니다.'))
}
export function channelExtras(shop,view){
  const data=shop.channels.map((c,i)=>({c,i,r:channelCost(c)})).filter(v=>v.r)
  if(!data.length)return ''
  const first=data.find(v=>String(v.i)===view.shiftFrom)??data[0]
  const second=data.find(v=>String(v.i)===view.shiftTo)??data.at(-1)
  const share=validNumber(view.shiftShare,20)
  const move=Math.round(first.r.count*share/100)
  const impact=(second.r.contribution-first.r.contribution)*move
  const allSales=sum(data.map(({r})=>r.revenue))
  const allContribution=sum(data.map(({r})=>r.totalContribution))
  const opts=data.map(({c,i})=>[String(i),c.name])
  return panel('채널별 구성과 주문 이동',table(['채널','월 매출 비중','공헌이익 기여도','수익'],data.map(({c,r})=>[c.name,pct(ratio(r.revenue,allSales)),pct(ratio(r.totalContribution,allContribution)),won(r.profit)]))+
    `<div class="mx-inputs">${select('shiftFrom','기존 채널',String(first.i),opts)}${select('shiftTo','이동할 채널',String(second.i),opts)}${num('shiftShare','기존 주문 이동률 (%)',share,0,100)}</div>`+
    cards([['이동하는 주문',unit(move,'건')],['월 공헌이익 변화',won(impact),'건당 비용과 채널 고정비 유지']])+note('반품·환불은 발생 기준에 따라 기존 채널의 할인·쿠폰 또는 기타 주문 비용에 반영하세요. 동일 항목은 한 번만 차감하세요.'))
}
