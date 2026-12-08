import { link, button, icon, esc, won } from './ui.mjs'
import { industries, hints } from './state.mjs'

export function welcome(shop,view){
 const sample=shop.demo
 const industry=industries.includes(view.homeIndustry)?view.homeIndustry:'카페·디저트'
 return `<header class="landing-top"><a class="landing-brand" href="#welcome"><img src="./mark.svg" width="40" height="40" alt=""><span><b>사장님 계산기</b><small>Business Toolbox</small></span></a>
  <div class="actions">${button(view.theme==='dark'?'라이트 모드':'다크 모드','theme',view.theme==='dark'?'sun':'moon','subtle')}${link('대시보드','home','home')}</div></header>
 <section class="landing-hero">
  <svg class="aurora-lines" viewBox="0 0 960 590" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="aurora-stroke"><stop stop-color="#b8ffe2" stop-opacity="0"/><stop offset=".58" stop-color="#f0fff5" stop-opacity=".42"/><stop offset="1" stop-color="#ceffeb" stop-opacity="0"/></linearGradient></defs><g fill="none" stroke="url(#aurora-stroke)">${Array.from({length:18},(_,i)=>`<path d="M-20 ${620-i*13} C200 ${260+i*9} 387 ${93+i*12} 540 ${180+i*11} S750 ${460-i*4} 990 ${90+i*17}"/>`).join('')}</g></svg>
  <div class="landing-copy"><p class="eyebrow">Business Toolbox v2.0</p><h1>우리 가게의 숫자를<br> 이해하는 가장 쉬운 방법.</h1><p class="landing-summary">매출, 원가, 인건비부터 창업 시뮬레이션까지. 복잡한 계산은 줄이고 중요한 경영 판단에 집중하세요.</p>
   <div class="actions">${button('내 가게 시작하기','new','plus','primary')}${sample?link('샘플 가게 체험','home','shop','landing-secondary'):button('샘플 가게 체험','demo','shop','landing-secondary')}</div>
   ${link('계산기 바로 사용하기','break','target','landing-text-link')}
  </div>
  <div class="landing-preview" aria-label="샘플 대시보드 예상 이익 100만 원, 하루 최소 320,513원">
    <div class="mock-top">${icon('shop')}<span>샘플 카페<strong>경영 대시보드</strong></span><span class="mock-tag">가상 예시</span></div>
    <div class="mock-metric"><span>이번 달 예상 영업이익</span><strong>1,000,000원</strong><span>흑자 · 영업이익률 10%</span></div>
    <div class="mock-bottom"><div><span>월 손익분기점</span><b>8,333,334원</b></div><div><span>하루 최소 필요 매출</span><b>320,513원</b></div></div>
    <svg class="mock-chart" viewBox="0 0 340 83" aria-hidden="true"><defs><linearGradient id="mock-area" x2="0" y2="1"><stop stop-color="#35a57e" stop-opacity=".25"/><stop offset="1" stop-color="#35a57e" stop-opacity="0"/></linearGradient></defs><path d="M0 80H340M0 45H340M0 10H340" stroke="#d9eae1" fill="none"/><path d="M0 59 67 39 134 43 201 24 270 17 340 11V83H0Z" fill="url(#mock-area)"/><path d="M0 59 67 39 134 43 201 24 270 17 340 11" fill="none" stroke="#176b52" stroke-width="2.5" stroke-linejoin="round"/><circle cx="340" cy="11" r="3.4" fill="#176b52"/></svg>
  </div>
 </section>
 <section class="landing-section"><div><h2>가게 운영의 세 가지 질문</h2><p>기록한 숫자를 다음 결정에 써 보세요.</p></div>
 <div class="landing-features">
 ${[['지금 얼마를 남기고 있나요?','매출·지출을 기록하고 일자별 실적과 손익을 확인하세요.','sales','calendar','오늘의 장사'],['어떤 상품이 이익을 만드나요?','재료를 한 번 등록하고 여러 레시피의 원가와 판매 기여도를 비교하세요.','materials','cube','원재료 · 레시피'],['가격이 달라지면 어떻게 되나요?','판매량과 가격 조합을 히트맵으로 비교해 보세요.','sensitivity','slider','민감도 분석']].map(([title,desc,route,i,cta])=>`<article><span>${icon(i)}</span><h3>${title}</h3><p>${desc}</p>${link(cta,route,i,'subtle')}</article>`).join('')}
 </div></section>
 <section class="landing-section land-industry"><div><h2>업종에 맞게 시작하세요</h2><label class="mx-control"><span>예시 업종</span><select data-mx="homeIndustry">${industries.slice(0,-1).map(v=>`<option ${v===industry?'selected':''}>${esc(v)}</option>`).join('')}</select></label></div><div><h3>${esc(industry)}에서 먼저 기록할 항목</h3><p>${esc(hints[industries.indexOf(industry)])}</p><ol><li>가게와 업종을 선택해요.</li><li>월 매출과 비용부터 입력해요.</li><li>일별 기록을 쌓고 목표와 비교해요.</li></ol></div></section>
 <section class="landing-section landing-faq"><h2>자주 묻는 질문</h2><details><summary>입력한 매출은 어디에 저장되나요?</summary><p>지금 사용 중인 브라우저에 저장돼요. 기기나 주소를 바꿀 때는 JSON으로 백업하고 복원할 수 있어요.</p></details><details><summary>기존 가게 데이터는 어떻게 불러오나요?</summary><p>같은 주소·브라우저에서는 대시보드로 바로 이동해요. 다른 기기에서는 가져오기 · 백업에서 이전 JSON을 복원하세요.</p></details><details><summary>이번 버전에는 무엇이 추가됐나요?</summary><p>v2.0에는 일별 매출, 공용 원재료와 재고, 가격·민감도 분석, 대출 상환표, 기간별 보고서와 CSV 가져오기가 추가됐어요.</p></details></section>`
}
