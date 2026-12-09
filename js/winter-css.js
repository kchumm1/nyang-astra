// 겨울 테마 CSS (2026-11-25, 형: 누구는 성운 누구는 겨울 → 밝은 메뉴는 서리 흰빛 → 전투에도 눈).
// 규칙은 전부 html.tw 아래 — 성운을 고른 화면은 한 줄도 안 바뀜 (tests/winter-theme.test.cjs 가 확인).
// 오팔 메뉴 CSS(ui-opal.js·opal-rune-sigil.js·opal-divine.js) 뒤에 읽혀 같은 세기면 이쪽이 이기고, 원래 규칙이 !important 면 이쪽도 !important.
// 설계: docs/superpowers/specs/2026-11-25-winter-theme-design.md, 계획: docs/superpowers/plans/2026-11-25-winter-theme.md
(function (root) {
  var TH = typeof module !== 'undefined' && module.exports ? require('./theme.js').theme : root.CW.theme, NEB_ART = TH.NEB_ART;
  // 서리·눈이 없는 실내 배경: 무한의 탑 방·던전 원정(앞머리) + 실내 하늘 지역(js/theme.js INDOOR)
  var INDOOR_SEL = ['[data-backdrop^="bg-tower-"]', '[data-backdrop^="expedition-"]'].concat(TH.INDOOR.map(function (b) { return '[data-backdrop="' + b + '"]'; })).join(',');
  // 겨울 유리 색: 성운의 보라 반투명(rgba(40,24,96)·rgba(26,16,70)·#2a2160 …) → 얼음빛 남색
  var TOP = 'rgba(16,40,92,', BOT = 'rgba(8,24,62,', BASE = '#16305e';
  var HUDBG = 'radial-gradient(70% 110% at 12% 10%,rgba(170,230,255,.24),transparent 55%),radial-gradient(70% 120% at 92% 90%,rgba(110,170,255,.28),transparent 55%),' +
    'linear-gradient(180deg,rgba(26,64,140,.58),rgba(10,28,72,.8)),var(--nb-mn-neb-fill) 30% 72%/420px auto';
  var HUD = ['.nh-pl::after', '.nh-cur::after', '.nh-head::after', '.nh-no::after', '.nh-map::after', '.nh-power::after'].map(function (s) { return 'html.tw #hud.nh ' + s; }).join(',');
  var CSS = [
    // 성운 그림 18장 → 겨울판 (tools/make-winter-art.py, 같은 크기·같은 투명 모양)
    'html.tw{' + Object.keys(NEB_ART).map(function (n) { return '--nb-' + n + ':url(art/w-' + n + '.webp)'; }).join(';') + '}',

    // ---- 어두운 창: 얼음빛 남색 유리, 흰 글씨 그대로 ----
    // 아래 탭 줄 (index.html #tabs·.tabneb, 가로 화면 기둥 포함): 성운처럼 탭 줄 자체는 진한 한 겹(rgba(22,13,56,.92) → 남색), 그림은 .tabneb 판
    // — 그림을 받기 전에도 전투 화면이 비쳐 보이지 않게 (전체 검사 2026-11-25)
    'html.tw #tabs{background:rgba(12,28,64,.92)}',
    'html.tw #tabs{box-shadow:0 -1px 0 rgba(255,255,255,.4),0 -8px 22px rgba(10,30,80,.35)}',
    'html.tw #tabs>.tabneb{background:linear-gradient(180deg,' + TOP + '.22),' + BOT + '.45)),var(--nb-mn-neb-fill) 0 72%/100% auto}',
    '@media (orientation:landscape) and (min-aspect-ratio:6/5){html.tw #tabs{background:rgba(12,28,64,.92)!important}' +
      'html.tw #tabs>.tabneb{background:linear-gradient(270deg,' + TOP + '.22),' + BOT + '.45)),var(--nb-mn-neb-fill) 50% 0/auto 100%}}',
    // 위쪽 HUD 칸·보스 칸
    HUD + '{background:' + HUDBG + ';background-color:' + BASE + '}',
    'html.tw #hud.nh #bossbox{background:' + HUDBG + ';background-color:' + BASE + ';box-shadow:inset 0 0 0 1.5px var(--gd),0 4px 8px rgba(8,22,60,.45)}',
    // 뽑기·던전·더보기, 스테이지 선택, 가이드, 전직 축하, 필드 요약
    'html.tw #sheet.cream.neb{background:linear-gradient(180deg,rgba(14,36,84,.36),rgba(8,22,58,.6)),var(--nb-mn-neb-fill) 50% 40%/cover;background-color:' + BASE + ';box-shadow:0 -6px 22px rgba(6,18,48,.45),inset 0 1.5px 0 rgba(255,255,255,.2)}',
    'html.tw #sheet.cream.stg{background:linear-gradient(180deg,rgba(14,36,84,.18),rgba(8,22,58,.3)),var(--nb-ui-stage-bg) 50% 0/cover;background-color:' + BASE + '}',
    'html.tw #modalCard.guide-card{background:linear-gradient(180deg,rgba(18,44,100,.48),rgba(8,24,60,.72)),var(--nb-mn-neb-fill) 50% 35%/cover;background-color:' + BASE + ';box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.3),inset 0 1.5px 0 rgba(255,255,255,.35),0 18px 48px rgba(6,16,44,.6)}',
    'html.tw #tierfx .tf-bg{background:radial-gradient(circle at 50% 38%,color-mix(in srgb,var(--tc) 30%,transparent),transparent 55%),linear-gradient(180deg,rgba(10,26,62,.93),rgba(6,14,36,.96)),var(--nb-mn-neb-fill) 50% 40%/cover}',
    'html.tw #fieldSummary{background:linear-gradient(125deg,#1d3a66ed,#132a52ef),var(--nb-mn-neb-fill) center/cover;box-shadow:0 4px 16px #0a1a3488}',
    // 뽑기·더보기 안쪽: 분홍·라일락 강조 → 얼음 하늘색·민트
    'html.tw #sheet.cream.neb #panel h3::before{background:linear-gradient(#cdeeff,#9cc8ff)}',
    'html.tw #sheet.cream.neb .gchest::before{background:radial-gradient(closest-side,rgba(230,246,255,.75),rgba(150,200,255,.3) 60%,transparent)}',
    'html.tw #sheet.cream.neb #panel .gacha-head.ghd.gh2 .lvl{background:radial-gradient(circle at 35% 28%,rgba(255,255,255,.95),rgba(215,235,255,.8) 60%,rgba(175,210,250,.75))}',
    'html.tw #sheet.cream.neb #panel .pulls .pull.huge{background:linear-gradient(110deg,rgba(170,225,255,.3),rgba(150,190,255,.28) 45%,rgba(150,235,230,.28));box-shadow:inset 0 0 0 1.5px rgba(210,235,255,.75),0 4px 14px -6px rgba(140,190,255,.7)}',
    'html.tw #sheet.cream.neb #panel :is(.dung,.tjob,.prod,.pack,.notice,.row,.guide-summary){background:linear-gradient(180deg,rgba(255,255,255,.13),rgba(255,255,255,.05)),rgba(8,24,60,.42)}',
    'html.tw #sheet.cream.neb #panel .tjob.st-now{background:linear-gradient(115deg,rgba(170,225,255,.3),rgba(150,190,255,.26) 55%,rgba(150,235,230,.24)),rgba(8,24,60,.38);box-shadow:inset 0 0 0 2px rgba(210,235,255,.8),0 0 0 3px rgba(170,210,245,.25),0 6px 14px -6px rgba(60,110,190,.6)}',
    // 룬·신성력 무대 (2026-12-09 형: 테두리 빼고 배경으로 똑같이 채우기 — 성운 말고 겨울 테마만): 유리 테두리(ru-/si-winrim)를 숨기고
    // 눈 배경을 창+테두리 모양 둘 다로 잘라 테두리 자리까지 채움
    'html.tw #sheet.opal#sheet.opal .ruv-rim,html.tw #sheet.opal#sheet.opal .sgv-rim{display:none}',
    'html.tw #sheet.opal#sheet.opal .ruv-neb{-webkit-mask:url(art/ru-win.webp) 0 0/100% 100% no-repeat,url(art/ru-winrim.webp) 0 0/100% 100% no-repeat;mask:url(art/ru-win.webp) 0 0/100% 100% no-repeat,url(art/ru-winrim.webp) 0 0/100% 100% no-repeat}',
    'html.tw #sheet.opal#sheet.opal .sgv-neb{-webkit-mask:url(art/si-win.webp) 0 0/100% 100% no-repeat,url(art/si-winrim.webp) 0 0/100% 100% no-repeat;mask:url(art/si-win.webp) 0 0/100% 100% no-repeat,url(art/si-winrim.webp) 0 0/100% 100% no-repeat}',

    // 전투 화면 버튼 (형 2026-11-25 "여기는 그대로인데?"): 오른쪽 바로가기(이벤트·펫·미션·도감·가방·우편함·공지·방치), 목표 줄·버프, 아래 스킬 칸 4개 — 금테는 그대로
    'html.tw #app #quick button{background:radial-gradient(ellipse at 32% 8%,rgba(230,245,255,.26),transparent 55%) padding-box,linear-gradient(155deg,#3d6aa8df,#24477fe3 55%,#16305eea) padding-box,' +
      'linear-gradient(145deg,#fff1cb 2%,#cf9b59 24%,#775033 47%,#f5d49b 72%,#886144 96%) border-box;box-shadow:inset 0 1px 1px #f2fbff45,inset 0 -2px 2px #0b1a3a75,0 2px 3px #0f1f3a66}',
    'html.tw #quest,html.tw #buffs span{background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,0) 45%),linear-gradient(180deg,rgba(30,74,150,.62),rgba(12,32,84,.74));box-shadow:inset 0 0 0 1.5px rgba(220,184,108,.85),0 0 0 1px rgba(8,22,60,.3),0 3px 8px rgba(8,22,60,.35)}',
    'html.tw #slots .sk,html.tw #slots .sk.empty{background:radial-gradient(circle at 50% 30%,rgba(120,180,240,.42),rgba(14,40,100,.55) 75%)!important;box-shadow:0 0 0 1.5px rgba(220,184,108,.9),inset 0 1px 0 rgba(255,255,255,.35),0 3px 8px rgba(8,22,60,.35)!important}',
    'html.tw #slots .sk b{background:linear-gradient(180deg,#2f5fa8,#14306a)!important}',
    'html.tw #hud.nh #retry{background:linear-gradient(180deg,rgba(255,255,255,.18),rgba(255,255,255,0) 50%),radial-gradient(80% 120% at 20% 10%,rgba(170,230,255,.4),transparent 60%),linear-gradient(180deg,#2f63b8,#14316e);box-shadow:inset 0 0 0 1.5px #f0d48c,0 0 0 1px rgba(8,22,60,.35),0 3px 8px rgba(8,22,60,.4)}',   // 보스 도전
    'html.tw #hud.nh #retry::after{box-shadow:inset 0 0 0 1.5px #fff0bf,0 0 16px rgba(150,210,255,.75)}',
    'html.tw #pre button:not([aria-pressed=true]){background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,0) 45%),linear-gradient(180deg,rgba(30,74,150,.62),rgba(12,32,84,.74))}',   // 고른 프리셋은 금색 그대로
    // 보스전 물약 단추(boss-fight.js .bpot)도 스킬 칸·프리셋처럼 겨울 남색 유리 (켠 자동은 금색 그대로)
    'html.tw .bpot-b{background:radial-gradient(circle at 50% 62%,rgba(255,120,170,.4),rgba(255,120,170,0) 58%),linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,0) 42%),linear-gradient(180deg,rgba(36,84,168,.82),rgba(12,32,88,.9))}',
    'html.tw .bpot-n{background:linear-gradient(180deg,#2f5fa8,#14306a)}',
    'html.tw .bpot-auto:not(.on){background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,0) 45%),linear-gradient(180deg,rgba(30,74,150,.7),rgba(12,32,84,.82))}',
    'html.tw #tabs button[data-tab="dungeon"]:not([aria-selected=true])::after{background:radial-gradient(circle,rgba(220,240,255,.95),rgba(160,210,255,.5) 40%,transparent 70%)}',   // 던전 탭 빛

    // 스킬 탭(ui-opal.js 「달빛 정원」 밤 유리, 자두빛 #242030) → 겨울 밤 남색 (형 "여기도 이상하게": 위 스킬 칸 판·고른 버튼까지)
    'html.tw #sheet.opal#sheet.opal .skpin{background:#17233c!important}',
    'html.tw #sheet.opal#sheet.opal .skpin::after{background:linear-gradient(#17233c,rgba(23,35,60,0))!important}',
    'html.tw #sheet.opal#sheet.opal .skbox{background:linear-gradient(180deg,rgba(44,72,120,.55),rgba(26,44,80,.55))!important;box-shadow:inset 0 0 0 1px rgba(200,225,255,.2),inset 0 1px 0 rgba(255,255,255,.12),0 4px 12px rgba(4,12,30,.4)!important}',
    'html.tw #sheet.opal#sheet.opal .skbox::after{background:radial-gradient(50% 50% at 50% 50%,rgba(180,220,255,.35),rgba(180,220,255,0) 70%)!important}',
    'html.tw #sheet.opal#sheet.opal .skc3{background:radial-gradient(circle at 34% 26%,rgba(255,255,255,.26),rgba(255,255,255,.05) 34%,rgba(255,255,255,0) 52%),radial-gradient(circle at 50% 58%,rgba(22,36,64,.2),rgba(14,24,46,.7) 72%)!important}',
    'html.tw #sheet.opal#sheet.opal .skx3{background:linear-gradient(180deg,#4f6f9c,#34507a)!important}',
    'html.tw #sheet.opal#sheet.opal .sksec::after{background:linear-gradient(90deg,rgba(200,230,255,.28),rgba(200,230,255,0))!important}',
    'html.tw #sheet.opal#sheet.opal :is(.skfoot .pb.on,.skchip.on),html.tw #sheet.opal#sheet.opal #dock .skdk-btns .up{background:linear-gradient(180deg,#a8d8f2,#6fa3d6)!important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.4),0 0 10px rgba(130,190,255,.5)!important}',
    'html.tw #sheet.opal.sktab{background:radial-gradient(90% 30% at 70% 8%,rgba(120,190,240,.2),rgba(120,190,240,0) 70%),radial-gradient(80% 30% at 0% 60%,rgba(90,150,220,.12),rgba(90,150,220,0) 70%),linear-gradient(180deg,#17233c 0%,#152036 45%,#1b2a46 100%)!important;box-shadow:0 -10px 26px rgba(4,12,30,.5),inset 0 0 0 1px rgba(200,225,255,.14)!important}',
    'html.tw #sheet.opal.sktab #dock,html.tw #sheet.opal.sktab #dock .dockbox{background:#1b2a46}',
    'html.tw #sheet.opal.sktab #sheetClose{box-shadow:inset 0 0 0 1px rgba(200,225,255,.3)!important}',

    // ---- 밝은 진주빛 메뉴(훈련·장비·코스튬 …): 형이 고른 서리 흰빛 — 연보라·분홍만 얼음 하늘색, 진한 글씨 그대로 ----
    'html.tw #sheet.opal{--opal-bg:#f2f7fc;--opal-rose:#e4f1fb;--opal-lilac:#d4e5f5;--opal-line:#d0dcea}',
    'html.tw #sheet.opal:not(.sktab){background:none,radial-gradient(60% 40% at 50% 45%,#eaf4fc,transparent 80%),linear-gradient(180deg,#d9e7f3 0%,#e2edf7 40%,#e6f0f9 100%)!important;background-color:#e6eff8!important}',
    // 성장 화면: ui-opal.js 의 #sheet.opal:has(#panel .row.grow) 가 (:has 안 #panel 때문에) 위 규칙보다 세서 연보라 바탕이 남았음 → 같은 모양으로 덮음
    'html.tw #sheet.opal:has(#panel .row.grow){background:var(--nb-gp-neb) 50% 0/100% auto no-repeat,linear-gradient(180deg,#e2edf7,#e6f0f9)!important}',

    // ---- 메뉴 눈 (js/theme.js mountSnow → <i class="wsn"><i class="wsn-f"></i><i class="wsn-n"></i></i>) ----
    // 눈 타일 판 두 겹(tools/make-snow-tiles.py)을 판째로 아래로 미끄러뜨림: transform 만 바뀌어 다시 칠하지 않음, 누르기는 그대로 통과
    'html.tw .wsn{display:block;position:absolute;inset:0;overflow:hidden;pointer-events:none;border-radius:inherit;z-index:-1}',
    'html.tw .wsn>i{position:absolute;left:0;right:0;bottom:0;will-change:transform;animation-timing-function:linear;animation-iteration-count:infinite}',
    'html.tw .wsn-f{top:-256px;background:url(art/snow-far.webp) 0 0/256px 256px repeat;opacity:.75;animation-name:wsnFar;animation-duration:16s}',
    'html.tw .wsn-n{top:-512px;background:url(art/snow-near.webp) 37px 0/512px 512px repeat;opacity:.9;animation-name:wsnNear;animation-duration:12s}',
    '@keyframes wsnFar{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,256px,0)}}',
    '@keyframes wsnNear{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,512px,0)}}',
    'html.tw.cw-calm .wsn>i{animation-play-state:paused}',
    '@media (prefers-reduced-motion:reduce){html.tw .wsn-f{animation-duration:40s}html.tw .wsn-n{animation-duration:30s}}',
    // 메뉴 창: 닫혀 있으면 눈도 쉼. 어두운 창은 창 바탕 위·글씨와 칸 아래(z-index:-1, #sheet 가 쌓임 맥락)
    'html.tw #sheet:not(.on)>.wsn{display:none}',
    // 밝은 진주빛 메뉴: 흰 바탕에서는 흰 눈이 안 보이고 전시 창 그림이 눈을 가리므로, 위쪽 띠에서만 내용 위로 옅게 내리고 아래로 사라지게
    'html.tw #sheet.opal:not(.sktab)>.wsn{z-index:3;bottom:auto;height:var(--wsn-band,300px);opacity:.85;-webkit-mask:linear-gradient(#000 60%,transparent);mask:linear-gradient(#000 60%,transparent)}',
    // 아래 탭 줄: 성운 판(.tabneb, z-index 0) 위, 탭 버튼(z-index 2) 아래
    'html.tw #tabs>.wsn{z-index:1}',

    // ---- 미션 창(일일·업적은 보라 → 겨울 남색, 주간 붉은 판은 그대로)·펫 화면 카드·공지 제목 칸 (형 "부족한 점은 또 뭐가 있을까?" 때 찾음) ----
    'html.tw #goalpage .gpcol:not(.week):not(.ach){--row:rgba(30,60,110,.62);--rowb:rgba(170,215,250,.22);--fill:#9fd2f2;--tab:#7fb4e4;--tabb:#c4e4fa;' +
      'background:radial-gradient(70% 40% at 50% 26%,rgba(110,180,240,.32),rgba(110,180,240,0) 70%),linear-gradient(180deg,#17294a 0,#142440 60%,#111f38 100%)}',
    'html.tw #goalpage .gpcol.ach{--row:rgba(30,56,100,.62);background:radial-gradient(70% 40% at 50% 26%,rgba(240,190,90,.22),rgba(240,190,90,0) 70%),linear-gradient(180deg,#17294a 0,#142440 60%,#111f38 100%)}',
    'html.tw #petpage .ppstage{background:rgba(14,40,90,.3)}',
    'html.tw #petpage .ppeff div,html.tw #petpage .ppskill,html.tw #petpage .ppegg{background:rgba(14,40,90,.42)}',
    'html.tw #noticebox .nzhead{background:linear-gradient(100deg,#d4ecff 0%,#dfe8ff 55%,#b8e4ff 100%)}',
    // 설정 › 테마 그림 카드: 겨울에선 고른 쪽 테두리·알약을 얼음빛으로
    'html.tw #sheet#sheet #panel .thpick .thc.on::after{box-shadow:inset 0 0 0 2.5px #bfe9ff,inset 0 0 16px rgba(170,225,255,.4)}',
    'html.tw #sheet#sheet #panel .thpick .thon{background:linear-gradient(180deg,#ffffff,#c6ecff);color:#0e2e5a}',

    // ---- 전투 바닥 서리 (형 "바닥 서리 효과", tools/make-frost-frame.py): 지역 그림 위·캐릭터 아래, 움직이지 않음, 실내는 없음 ----
    'html.tw .stagebg>.wfrost{display:block;position:absolute;inset:0;background:url(art/frost-frame.webp) 50% 50%/100% 100% no-repeat;pointer-events:none}',
    '@media (orientation:landscape) and (min-aspect-ratio:6/5){html.tw .stagebg>.wfrost{background-image:url(art/frost-frame-land.webp)}}',
    'html.tw .stagebg:is(' + INDOOR_SEL + ')>.wfrost{display:none}',
    // ---- 아래 탭 줄 윗변에 얹은 눈 더미 (형이 그려 준 그림 art/snow-cap.webp, 세 덩이) ----
    // 탭 줄은 옆으로 흐르는 성운 판 때문에 넘치는 것을 자름 → 세로 화면 겨울에서만 위쪽 12px 만 보이게 열어 눈 더미가 윗변 위로 살짝 올라옴
    // 형 실제 아이폰 (2026-11-25 "눈쌓인거 스킬에 살짝 가려서"): 스킬 칸과 탭 줄 사이 틈이 10px(390×844 실측)이라 위로는 8px 까지만,
    // 눈 더미는 조금 납작하게(가로 104~116px·세로 13~14px) 해서 탭 줄 윗변에 얹힘
    'html.tw #tabs{overflow:visible;clip-path:inset(-12px 0 0 0)}',
    'html.tw #tabs>.wcap{display:block;position:absolute;left:0;right:0;top:-8px;height:15px;z-index:3;pointer-events:none;' +
      'background:url(art/snow-cap.webp) 3% 100%/104px 13px no-repeat,url(art/snow-cap.webp) 50% 100%/116px 14px no-repeat,url(art/snow-cap.webp) 97% 100%/104px 13px no-repeat}',
    // 가로 화면은 탭 줄이 오른쪽 세로 기둥이라 눈 더미 없음, 자르기도 원래대로
    '@media (orientation:landscape) and (min-aspect-ratio:6/5){html.tw #tabs{overflow:hidden;clip-path:none}html.tw #tabs>.wcap{display:none}}',

    // ---- 펫 화면(어두운 남색 덮개)·펫도감(서리 흰빛 덮개) ----
    'html.tw #petpage .ppcol{background:linear-gradient(180deg,rgba(8,24,60,.18) 0,rgba(10,28,68,.42) 300px,rgba(10,28,68,.5) 100%),var(--nb-bg-galaxy) center top/cover no-repeat,' + BASE + ';box-shadow:0 0 30px rgba(4,12,30,.5)}',
    'html.tw #petdex{background:#dce8f4}',

    // ---- 업데이트·로그인 화면 달밤 마을 (index.html #cwUpdate, 2026-12-08 형: 성운 빼고 눈만, 폰·PC 둘 다) ----
    // 보랏빛 남색 하늘·언덕 → 눈 오는 겨울밤 얼음빛 남색, 지붕마다 눈(.gb-roofsnow), 하늘에 눈 판(.gb-snowfall), 반딧불은 숨김.
    // 고양이·달·노란 창문·금빛 버튼은 그대로. 움직이는 건 눈 판(transform)뿐이라 SVG 를 다시 그리지 않음
    'html.tw #cwUpdate{background:#0c1a33}',
    'html.tw #cwUpdate #gbSky stop:nth-child(1){stop-color:#0a1830}',
    'html.tw #cwUpdate #gbSky stop:nth-child(2){stop-color:#112a4e}',
    'html.tw #cwUpdate #gbSky stop:nth-child(3){stop-color:#1f4676}',
    'html.tw #cwUpdate #gbSky stop:nth-child(4){stop-color:#3a6a9c}',
    'html.tw #cwUpdate .gb-hill{fill:#4f7299}',
    'html.tw #cwUpdate .gb-town{fill:#15294a}',
    'html.tw #cwUpdate .gb-roofsnow{display:inline}',
    'html.tw #cwUpdate .gb-front{fill:#8fb0d2}',
    'html.tw #cwUpdate .gb-floor{fill:#0c1a33}',
    'html.tw #cwUpdate .gb-w .s{fill:#0d1c36}',
    'html.tw #cwUpdate .gb-w .b{stroke:#15294a}',
    'html.tw #cwUpdate .gb-cloud path{fill:#3e6390}',
    'html.tw #cwUpdate .gb-smk{background:#7d9cc0}',
    'html.tw #cwUpdate .gb-ff{display:none}',
    'html.tw #cwUpdate .gb-star path{fill:#e6f4ff}',
    'html.tw #cwUpdate .gb-wisp>i{background:#d6ecff}',
    'html.tw #cwUpdate .gb-shadow{opacity:.6}',
    'html.tw #cwUpdate .gb-ridge,html.tw #cwUpdate .gb-shadow{display:none}',
    'html.tw #cwUpdate .gb-fx .gb-fsnow{display:block}',
    'html.tw #cwUpdate .gb-snp{margin-top:-7px}',   // 눈이 쌓인 만큼 냥이를 올려 발이 눈에 반쯤만 묻히게
    'html.tw #cwUpdate .gb-mveil{background:radial-gradient(circle at 62% 38%,#7c9cc6,#4d6f9c 70%,#2f4d7a)}',
    'html.tw #cwUpdate:not(.is-ready) .gb-sb{fill:#b4cde4}',
    'html.tw #cwUpdate.is-ready .gb-sb{stroke:rgba(16,40,80,.7)}',
    'html.tw #cwUpdate .gb-steps li:not(.ok):not(.on) span{color:#93aecb}',
    'html.tw #cwUpdate .gb-steps .o{stroke:#45658e}',
    'html.tw #cwUpdate .gb-steps .d{fill:#233e66}',
    'html.tw #cwUpdate :is(.gb-amt,.gb-tip){color:#9fb7d0}',
    'html.tw #cwUpdate .gb-tip{border-top-color:#1f3a60}',
    'html.tw #cwUpdate .gb-ver{color:#7690b0}',
    // 눈 판: 마을 그림 위(z-index 1)·그림 칸(.gb-scene) 안에서만 내림 — 아래 글자 칸에는 안 내림
    'html.tw #cwUpdate>.gb-scene>.wsn{z-index:1;border-radius:0}',
    // 방치 화면(js/idle-ui.js 「냥법사자리」 밤하늘): 검은 우주 → 눈 오는 겨울밤 남색, 눈 판은 별자리·글자 아래
    'html.tw #idlebox{background:linear-gradient(#06111f,#0c2140)}',
    'html.tw #idlebox>.wsn{opacity:.55}',
    // 밝은 메뉴 위쪽 눈 띠 (2026-12-08 형: "배경이 덜안찬 부분들은 꽉꽉" → "장비 최대레벨 위쪽을 전부다 꽉" → "전부다 찾아보고"): 그림이 전시 칸
    // 하나에만 깔려 옆(장비·유물 글자 칸, PC 넓은 창 양옆)이 비었음 → js/winter-tint.js 가 위쪽 덩어리 높이를 #panel 의 --wband 로 재고,
    // 그 높이만큼 창 폭 전체에 하얀 눈 풍경(art/w-snow-pano.webp)을 깔고 아래 60px 에서 판 색에 녹임. 내용과 같이 스크롤(local). 폰·PC 같음.
    // 네모 전시 그림(코스튬·장비·유물·삼신기 받침·승급)은 띠와 겹쳐 경계가 보이므로 숨기고 띠가 대신, 돔 창(룬·신성력·삼신기·마나서클·연금술)은 띠 위에 그대로
    // 폰: 양옆에 눈 쌓인 전나무가 있는 그림(W1, 3:2) — 가로로 긴 띠를 폰 폭에 맞추면 가운데 하얀 계곡만 보여 「안 보임」(형 2026-12-08)
    // PC: 넓은 창이라 가로로 긴 눈 풍경(w-snow-pano, 2.4:1). #sheet 가 이름 줄까지, #panel 이 같은 그림을 같은 자리로 이어 그려 스크롤하면 내용과 같이 감
    'html.tw #app #sheet.opal:not(.sktab)[style*="--wband"]{background:var(--nb-mn-neb-fill) 50% 0/max(100%,calc((var(--whead) + var(--wband)) * 1.5)) auto no-repeat,linear-gradient(180deg,#e2edf7,#e6eff8)!important}',
    'html.tw #app #sheet.opal:not(.sktab)[style*="--wband"] #panel{background:linear-gradient(180deg,rgba(230,239,248,0) 0,rgba(230,239,248,0) calc(var(--wband) - 60px),#e6eff8 var(--wband)) 0 0/100% 100% no-repeat local,var(--nb-mn-neb-fill) 50% calc(-1 * var(--whead))/max(100%,calc((var(--whead) + var(--wband)) * 1.5)) auto no-repeat local!important}',
    'html.tw.pc #app #sheet.opal:not(.sktab)[style*="--wband"]{background:url(art/w-snow-pano.webp) 50% 0/max(100%,calc((var(--whead) + var(--wband)) * 2.4)) auto no-repeat,linear-gradient(180deg,#e2edf7,#e6eff8)!important}',
    'html.tw.pc #app #sheet.opal:not(.sktab)[style*="--wband"] #panel{background:linear-gradient(180deg,rgba(230,239,248,0) 0,rgba(230,239,248,0) calc(var(--wband) - 60px),#e6eff8 var(--wband)) 0 0/100% 100% no-repeat local,url(art/w-snow-pano.webp) 50% calc(-1 * var(--whead))/max(100%,calc((var(--whead) + var(--wband)) * 2.4)) auto no-repeat local!important}',
    'html.tw #app #sheet.opal #panel :is(.cstage,.gstage,.rstage,.dvstands)>.ns-neb{background:none!important}',
    'html.tw #app #sheet.opal#sheet.opal #panel .rkv-neb::before{background:none}',
    // 마나서클은 성운 창 대신 꽉 찬 배경(2026-12-09 형 「그냥 배경으로 깔자」) — 겨울은 위 눈 띠가 그 배경이라 같은 그림을 한 번 더 깔면 전나무가 두 겹으로 보임
    'html.tw #app #sheet.opal#sheet.opal #panel .mcv-neb{visibility:hidden}',
    // 특성 판 (2026-12-09 형: 「특성에다가 이런 배경(마나서클 눈 숲) 좀 넣어줘, 너무 무난하다」): 옅은 눈밭(W3)에 흰 막까지 덮여 밋밋했음 →
    // 마나서클과 같은 눈 덮인 전나무 숲(W1)을 막 없이 판 위쪽에 깔고(폰 폭이면 가운데·양옆 숲이 보이게 820px 너비, 빈 하늘 70px은 잘라 숲이 첫 줄부터), 그림 아래쪽 눈밭에서
    // 판 색(#e6eff8)으로 녹임 — 그 아래 크리티컬 줄은 눈밭색 그대로. 판이 길어 그림을 판 높이에 맞추면(cover) 가운데 계곡만 크게 보여 위쪽에만
    'html.tw #app #sheet.opal#sheet.opal .ttree.tnw{background:linear-gradient(180deg,rgba(230,239,248,.12) 0,rgba(230,239,248,0) 90px,rgba(230,239,248,0) min(70%,400px),#e6eff8 min(100%,520px)) 0 0/100% 100% no-repeat,var(--nb-mn-neb-fill) 50% -70px/max(100%,820px) auto no-repeat,#e6eff8!important;animation:none!important}',
    // 숲 위에서도 줄 사이 선이 보이게 조금 더 하얗게
    'html.tw #app #sheet.opal#sheet.opal .ttree.tnw .tlink>i{background:linear-gradient(90deg,transparent,rgba(255,255,255,.85))}html.tw #app #sheet.opal#sheet.opal .ttree.tnw .tlink>i:last-child{background:linear-gradient(90deg,rgba(255,255,255,.85),transparent)}',
    // 가로 화면(폰 가로·PC): 오른쪽 글자 판 바탕도 같은 겨울 남색으로
    '@media (orientation:landscape) and (min-aspect-ratio:6/5){html.tw #cwUpdate .gb-panel{background:linear-gradient(90deg,rgba(12,26,51,0),#0c1a33 28px)}}',
    'html.tw #petdex .pdcol{background:linear-gradient(180deg,rgba(226,238,250,.58) 0,rgba(226,238,250,.7) 120px,rgba(220,232,246,.94) 250px,#dce8f4 420px),var(--nb-bg-galaxy) center top/100% auto no-repeat,#dce8f4;box-shadow:0 0 30px rgba(30,60,100,.25)}'
  ].join('\n');
  if (typeof module !== 'undefined' && module.exports) { module.exports = { WINTER_CSS: CSS }; return; }
  var doc = root.document, st = doc.createElement('style'); st.id = 'cw-winter'; st.textContent = CSS;
  (doc.head || doc.documentElement).appendChild(st);
})(this);
