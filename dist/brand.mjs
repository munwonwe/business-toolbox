import { link, button, icon, esc, won } from './ui.mjs'
import { industries, hints } from './state.mjs'

const drawings={
  calendar:'M32 23v26l13-8 16 10 19-18 15 6M32 57h64M77 30l4 3 3-4',
  cube:'M64 22l24 11v21L64 66 40 54V33Zm0 44V44M40 33l24 11 24-11m-36-5 24 11v12',
  target:'M34 57h60m-47-4 17-28 17 28m-30-14h26m-13-14v32',
  wallet:'M29 33h67v24H29z m0-9h54v5m-14 14h21m-5-5 5 5-5 5',
  stock:'M32 36 52 25l20 11v19L52 65 32 55Zm0 0 20 11 20-11m-20 11v18m23-18h22m-22 7h18m-18 7h12',
  people:'M32 30h65v32H32Zm0 11h65M45 50h9m7 0h12m7 0h8m-40 6h14m13 0h10',
  guide:'M35 24h46l12 12v26H35Zm46 0v13h12M45 39h25m-25 9h33m-33 8h18',
  slider:'M38 52l17-15 16 8 20-19M84 26h7v7M38 57h54',
}
function illustration(kind){
  return `<svg class="feature-illustration" viewBox="0 0 128 82" aria-hidden="true">
    <path class="illustration-grid" d="M14 66 64 46l50 20-50 13ZM26 62l50 14m-37-19 50 14M93 57 43 73m62-11L55 76" fill="none"/>
    <path class="illustration-frame" d="M26 20q0-5 5-5h66q5 0 5 5v40q0 5-5 5H31q-5 0-5-5Z"/>
    <path class="illustration-detail" d="${drawings[kind]}" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle class="illustration-beacon" cx="107" cy="19" r="3"/>
  </svg>`
}

export function welcome(shop,view){
 const sample=shop.demo
 const industry=industries.includes(view.homeIndustry)?view.homeIndustry:'카페·디저트'
 return `<header class="landing-top"><a class="landing-brand" href="#welcome"><img data-brand-target src="./dist/pig.svg" width="42" height="38" alt=""><span><b>사장님 계산기</b><small>Business Toolbox</small></span></a>
  <div class="actions">${button(view.theme==='dark'?'라이트 모드':'다크 모드','theme',view.theme==='dark'?'sun':'moon','subtle')}${link('대시보드','home','home')}</div></header>
 <section class="landing-hero">
  <svg class="aurora-lines" viewBox="0 0 960 590" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="aurora-stroke"><stop stop-color="var(--accent)" stop-opacity="0"/><stop offset=".58" stop-color="var(--accent)" stop-opacity=".25"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs><g fill="none" stroke="url(#aurora-stroke)">${Array.from({length:18},(_,i)=>`<path d="M-20 ${620-i*13} C200 ${260+i*9} 387 ${93+i*12} 540 ${180+i*11} S750 ${460-i*4} 990 ${90+i*17}"/>`).join('')}</g></svg>
  <div class="landing-copy"><p class="eyebrow">Business Toolbox v3.1</p><h1>오늘의 장사를<br> 내일의 전략으로.</h1><p class="landing-summary">매출과 비용을 기록하고, 가격을 바꾸면 이익이 얼마나 달라지는지 확인하세요. 입출금 일정으로 앞으로 필요한 운영자금도 살펴보세요.</p>
   <div class="actions">${button('내 가게 시작하기','new','plus','primary')}${sample?link('샘플 가게 체험','home','shop','landing-secondary'):button('샘플 가게 체험','demo','shop','landing-secondary')}</div>
   ${link('계산기 바로 사용하기','break','target','landing-text-link')}
  </div>
  <div class="landing-hero-visual">
    <img class="hero-chef" src="./dist/chef-pig.svg" alt="" width="400" height="430">
    <div class="landing-preview" data-tilt aria-label="샘플 대시보드 예상 이익 100만 원, 하루 최소 320,513원">
      <div class="mock-top">${icon('shop')}<span>샘플 카페<strong>경영 대시보드</strong></span><span class="mock-tag">가상 예시</span></div>
      <div class="mock-metric"><span>이번 달 예상 영업이익</span><strong>1,000,000원</strong><span>흑자 · 영업이익률 10%</span></div>
      <div class="mock-bottom"><div><span>월 손익분기점</span><b>8,333,334원</b></div><div><span>하루 최소 필요 매출</span><b>320,513원</b></div></div>
      <svg class="mock-chart" viewBox="0 0 340 83" aria-hidden="true"><defs><linearGradient id="mock-area" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".25"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs><path d="M0 80H340M0 45H340M0 10H340" stroke="var(--line)" fill="none"/><path d="M0 59 67 39 134 43 201 24 270 17 340 11V83H0Z" fill="url(#mock-area)"/><path d="M0 59 67 39 134 43 201 24 270 17 340 11" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/><circle cx="340" cy="11" r="3.4" fill="var(--accent)"/></svg>
    </div>
  </div>
 </section>
 <section class="landing-section"><div><h2>가게 운영에서 확인할 질문</h2><p>기록한 숫자를 다음 결정에 써 보세요.</p></div>
 <div class="landing-features">
 ${[['지금 얼마를 남기고 있나요?','매출·지출을 기록하고 일자별 실적과 손익을 확인하세요.','sales','calendar','오늘의 장사'],['어떤 상품이 이익을 만드나요?','재료를 한 번 등록하고 여러 레시피의 원가와 판매 기여도를 비교하세요.','materials','cube','원재료 · 레시피'],['가격이 달라지면 어떻게 되나요?','판매량과 가격 조합을 히트맵으로 비교해 보세요.','sensitivity','slider','민감도 분석'],['최소 얼마를 팔아야 하나요?','매출과 고정비로 손익분기점을 계산하세요.','break','target','손익분기점'],['현금은 언제 부족해지나요?','카드·배달 입금과 납부 일정을 함께 보세요.','cashflow','wallet','현금흐름'],['언제 다시 발주해야 하나요?','재고 수량과 폐기 손실을 확인하세요.','stock','stock','재고 · 폐기'],['근무시간이 어떻게 쓰이나요?','시간대별 매출과 기록 급여를 비교하세요.','workforce','people','근무 기록'],['신고와 지원 사업은 어디서 보나요?','세무·노무·정책자금 공식 안내를 찾으세요.','guides','guide','정보센터']].map(([title,desc,route,i,cta])=>`<article data-tilt>${illustration(i)}<h3>${title}</h3><p>${desc}</p>${link(cta,route,i,'subtle')}</article>`).join('')}
 </div></section>
 <section class="landing-section land-industry"><div><h2>업종에 맞게 시작하세요</h2><label class="mx-control"><span>예시 업종</span><select data-mx="homeIndustry">${industries.slice(0,-1).map(v=>`<option ${v===industry?'selected':''}>${esc(v)}</option>`).join('')}</select></label></div><div><h3>${esc(industry)}에서 먼저 기록할 항목</h3><p>${esc(hints[industries.indexOf(industry)])}</p><ol><li>가게와 업종을 선택해요.</li><li>월 매출과 비용부터 입력해요.</li><li>일별 기록을 쌓고 목표와 비교해요.</li></ol><div class="actions">${link('매출 기록','sales','calendar')}${link('업종별 운영 분석',industry.includes('배달')||industry==='온라인 쇼핑몰'?'channels':industries.indexOf(industry)<9?'materials':'workforce','chart')}</div></div></section>
 <section class="landing-section landing-faq"><h2>자주 묻는 질문</h2><details><summary>입력한 매출은 어디에 저장되나요?</summary><p>지금 사용 중인 브라우저에 저장돼요. 기기나 주소를 바꿀 때는 JSON으로 백업하고 복원할 수 있어요.</p></details><details><summary>기존 가게 데이터는 어떻게 불러오나요?</summary><p>같은 주소·브라우저에서는 대시보드로 바로 이동해요. 다른 기기에서는 가져오기 · 백업에서 이전 JSON을 복원하세요.</p></details><details><summary>이번 버전에는 무엇이 추가됐나요?</summary><p>v3.1에서는 현금흐름과 정산을 7·30·60·90일 단위로 전망하고, 가격·광고·비용 절감 효과를 비교할 수 있어요.</p></details></section>`
}
