// 이야기 · 가이드 퀘스트 화면 (2026-12-02, docs/superpowers/specs/2026-12-02-story-quest-design.md 6-8·6-10; 형 확인 시안
// js/story-proto.js를 옮김). Rules: js/story.js (CW.storyQuest · storyClaim · storyOnArea · storyLines · storyPages), words js/story-data.js.
//   퀘스트 줄  — 「목표」 자리(#quest). js/ui.js가 HUD를 그릴 때 CW.storyUI.line(state)를 부름. 받기 → 보상이 날아가고 글이 책장 넘기듯.
//   이야기     — push(beats): 줄 세워 하나씩. 장 카드·대화(갈피 꼭두각시 js/galpi.js·냥법사 얼굴·보스 그림)·페이지 되찾기.
//                전투 탭이고 창이 덮지 않고 방치모드가 아닐 때만 시작; 보여 주는 중 방치모드·메뉴로 가면 잠깐 숨김.
//   CW.storyBusy() — 페이지 되찾기·보스 뒤 대사가 남아 있으면 참: js/main.js가 전직 축하를 그 뒤로 미룸(효과는 즉시).
//   이야기 창  — 무지개 마법서: 1부(페이지 8칸·장 10개)·2부(나무·물·바람·태풍 칸, 친구꺼 없음·막 4개)·3부(막 5개), 다시 보기.
(function (root) {
  var CW = root.CW = root.CW || {};
  var doc = root.document; if (!doc) return;
  function art(n) { return (CW.ART_BASE || 'art/') + n + '.webp'; }
  // 형꺼 기본 냥이가 정찰대 냥법사면 얼굴도 그 냥이 4표정 (2026-12-09, art/cos31-talk-1..4, tools/comfyui/talk-restyle.py)
  // 형꺼 기본 냥이 얼굴 (2026-12-10, 형이 GPT로 그린 옛 얼굴과 같은 그림체 — art/cos31-talk-<표정>.webp). 받은 표정만 쓰고
  // 아직 없는 표정은 웃는 얼굴(1)로. 표정이 더 오면 WAND_TALK에 번호를 더함 (1 웃음·2 활짝 웃음·3 진지함·4 놀람)
  var WAND_TALK = [1, 2, 3, 4];   // (2026-12-10 형이 GPT로 네 표정 다 줌)
  function talkSrc(n) { n = +n || 1; return CW.baseWandOn && CW.baseWandOn() ? 'cos31-talk-' + (WAND_TALK.indexOf(n) >= 0 ? n : WAND_TALK[0]) : 'hero-talk-' + n; }
  function $(id) { return doc.getElementById(id); }
  function el(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
  var G = null;
  function S() { return G && G.state; }
  // the rules' numbers (gold a second…) are worked out at most every 2 s: CW.goalCtx runs CW.stats from scratch (폰 발열)
  var ctxV = null, ctxT = 0;
  function ctx(fresh) { var now = Date.now(); if (fresh || !ctxV || now - ctxT > 2000) { ctxV = CW.goalCtx ? CW.goalCtx() : {}; ctxT = now; } return ctxV; }
  function friend() { return !!CW.FRIEND; }
  function LN() { return CW.STORY.lines; }
  function changed() { if (CW.petChanged) CW.petChanged(); }   // the same 「something to save」 the 미션 page uses

  // ---------- 모양 ----------
  var CSS = [
    // the old 목표 label let touches through (pointer-events:none); the quest line is a button
    // (2026-12-02 형: 가운데가 쓸데없이 넓어 → 간격 맞춰) the line is as long as what it says, with the same gap between every
    // piece; on a narrow phone it stops before the 1·2·3 buttons and the words get cut (then the tag keeps only 「N장」)
    '#qrow #quest.sq{padding:0!important;background:none!important;box-shadow:none!important;overflow:visible;flex:0 1 auto;min-width:0;max-width:100%;pointer-events:auto}',
    '#quest.sq>b,#quest.sq>#questTxt{display:none}',
    // (2026-12-02 형: 글씨가 깨지는 것 같고 간격도 안 맞고 부자연스러워) — 숫자를 <i>로 써서 기울어져 그려졌고, 숫자와 막대가
    // 두 줄로 따로 놀았고, 글이 늘 3D 층(perspective·backface)이라 뭉개질 수 있었음 → 한 줄 가운데 맞춤, 13px, 진행은 줄 안을
    // 금빛으로 채우는 것으로, 3D는 넘어가는 0.6초 동안만
    '#quest.sq .sqline b,#quest.sq .sqline i{background:none;padding:0;border-radius:0;font:inherit;font-style:normal;color:inherit}',
    '.sqline{position:relative;pointer-events:auto;display:flex;align-items:center;gap:8px;height:32px;min-width:0;max-width:100%;padding:0 13px 0 3px;border-radius:999px;background:linear-gradient(180deg,rgba(32,33,74,.94),rgba(13,14,38,.94));box-shadow:0 0 0 1px rgba(226,190,116,.62),inset 0 1px 0 rgba(255,255,255,.07);font:400 13px/1 var(--display);letter-spacing:-.01em;color:#f7efdf;cursor:pointer;-webkit-tap-highlight-color:transparent;overflow:hidden}',
    '.sqline>*{position:relative}',
    // 진행: 줄 안쪽이 왼쪽부터 금빛으로 차오르고, 아래 가장자리에 가는 금 선
    // a faint glow that fades out at its front edge (no hard block across the words) and a crisp gold line along the bottom
    '.sqprog{position:absolute!important;left:0;top:0;bottom:0;width:0;background:linear-gradient(90deg,rgba(232,196,120,0) 0,rgba(232,196,120,.12) 60%,rgba(232,196,120,0) 100%);transition:width .55s cubic-bezier(.2,.8,.2,1);pointer-events:none}',
    '.sqprog::before{content:"";position:absolute;left:12px;right:0;bottom:2px;height:2px;border-radius:2px;background:linear-gradient(90deg,rgba(233,189,98,.3),#f0c46a)}',
    // the bright tip where the fill has reached
    '.sqprog::after{content:"";position:absolute;right:-3px;bottom:0;width:6px;height:6px;border-radius:50%;background:#fff3c6;box-shadow:0 0 6px 2px rgba(255,214,120,.85)}',
    '.sqprog[style*="width: 0%"]::after,.sqline.ready .sqprog::after{display:none}',
    '.sqico{flex:none;width:26px;height:26px;border-radius:50%;overflow:hidden;background:#1b1a42;box-shadow:0 0 0 1.4px #d9b36a,0 0 6px rgba(255,210,120,.25)}',
    '.sqico img{display:block;width:100%;height:100%;transform:scale(1.15) translateY(1px);pointer-events:none}',
    '.sqtag .nm{margin-left:.28em}.sqtag{flex:none;display:inline-flex;align-items:center;height:19px;padding:0 8px;border-radius:999px;font-size:11px;line-height:1;color:#f3d48a;box-shadow:inset 0 0 0 1px rgba(232,196,120,.65);background:rgba(232,196,120,.08)}',
    '.sqtxt{flex:0 1 auto;min-width:0}',
    '.sqtxt.turn{perspective:240px}',
    '.sqt{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:2px 0 1px;transform-origin:0 50%}',
    '.sqt.out{animation:sqturnout .22s ease-in forwards}.sqt.in{animation:sqturnin .42s cubic-bezier(.2,1.25,.35,1) both}',
    '.sqline.tight{gap:5px}.sqline.tight .sqtag{padding:0 6px}.sqline.tight .sqtag .nm{display:none}.sqline.tight .sqget{min-width:44px;padding:0 10px}',
    '.sqnum{flex:none;padding-top:1px;color:rgba(240,228,205,.7);font-variant-numeric:tabular-nums}',
    '#quest.sq .sqnum b{display:inline-block;color:#ffe08a}.sqnum b.tick{animation:sqtick .32s ease-out}.sqnum .sl{margin:0 1px;opacity:.7}',
    '.sqget{display:none;align-items:center;justify-content:center;flex:none;height:24px;min-width:52px;margin-right:-8px;padding:1px 13px 0;border:0;border-radius:999px;font:400 13px/1 var(--display);color:#3a2400;background:linear-gradient(180deg,#fff0bd,#f1b84a 70%,#d99a2b);box-shadow:inset 0 0 0 1px rgba(255,248,215,.9),0 1px 4px rgba(0,0,0,.35);-webkit-tap-highlight-color:transparent}',
    // 다 했을 때: 금테가 숨 쉬듯 빛나고 빛줄기가 지나감(배경 위치만 움직여 글씨는 또렷하게)
    '.sqline.ready{box-shadow:0 0 0 1.3px #f2cd78,0 0 12px rgba(255,205,110,.4);animation:sqglow 1.8s ease-in-out infinite}',
    '.sqline.ready .sqprog{background:linear-gradient(105deg,transparent 42%,rgba(255,242,205,.3) 50%,transparent 58%) no-repeat,linear-gradient(90deg,rgba(232,196,120,.06),rgba(232,196,120,.2));background-size:260% 100%,100% 100%;animation:sqsweep 2.6s .3s ease-in-out infinite}',
    '.sqline.ready .sqprog::before{display:none}',
    '.sqline.ready .sqnum{display:none}.sqline.ready .sqget{display:inline-flex;animation:sqpop .5s cubic-bezier(.2,1.7,.4,1) both,sqbtn 1.8s .5s ease-in-out infinite}',
    '.sqline.ready .sqico{animation:sqhop 1.8s ease-in-out infinite}',
    '.sqline.press{transform:scale(.97);transition:transform .08s}',
    '@keyframes sqsweep{0%{background-position:130% 0,0 0}55%,100%{background-position:-30% 0,0 0}}',
    // 대화창
    '.sqdlg{position:absolute;left:8px;right:8px;z-index:60;opacity:0;transform:translateY(22px) scale(.98);transition:opacity .26s ease,transform .42s cubic-bezier(.2,1.25,.3,1);-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}',
    '.sqdlg.on{opacity:1;transform:none}.sqdlg.bye{opacity:0;transform:translateY(16px);transition:opacity .2s ease-in,transform .25s ease-in}',
    '.sqbox{position:relative;min-height:96px;padding:20px 14px 28px 112px;border-radius:16px;background:linear-gradient(180deg,rgba(28,29,68,.88),rgba(11,11,32,.92));box-shadow:0 0 0 1px rgba(232,198,124,.75),0 0 0 4px rgba(8,8,26,.35),0 10px 24px rgba(0,0,0,.45);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}',
    '.sqbox::before{content:"";position:absolute;inset:4px;border-radius:12px;box-shadow:inset 0 0 0 1px rgba(232,198,124,.22);pointer-events:none}',
    '.sqbox::after{content:"";position:absolute;left:50%;top:-5px;width:9px;height:9px;transform:translateX(-50%) rotate(45deg);background:linear-gradient(135deg,#fff1c2,#d6a548);box-shadow:0 0 8px rgba(255,214,120,.8)}',
    '.sqname{position:absolute;left:106px;top:-12px;padding:2px 13px 3px;border-radius:999px;font:400 13px var(--display);color:#ffe7a8;background:linear-gradient(180deg,#302f6c,#17163a);box-shadow:0 0 0 1px #e2bd72,0 2px 6px rgba(0,0,0,.35);transition:opacity .2s}',
    '.sqsay{margin:0;min-height:42px;font:400 14.5px/1.5 var(--display);color:#fbf4e4;word-break:keep-all;overflow-wrap:anywhere}',
    '.sqnext{position:absolute;right:92px;bottom:8px;color:#f2cf7c;font-size:11px;opacity:0;transition:opacity .2s}.sqdlg.done .sqnext{opacity:1;animation:sqnext .9s ease-in-out infinite}',
    '.sqskip{position:absolute;right:4px;bottom:0;height:32px;padding:0 12px;border:0;background:none;color:#d9c9a6;font:400 12.5px var(--display);-webkit-tap-highlight-color:transparent}',
    '.sqpor{position:absolute;left:-6px;bottom:4px;width:122px;height:128px;pointer-events:none}',
    '.sqpor>div{position:absolute;inset:0;transition:opacity .25s ease,transform .4s cubic-bezier(.2,1.3,.3,1)}',
    '.sqpor>div.off{opacity:0;transform:translateY(14px) scale(.88)}',
    '.gpcv{display:block;width:100%;height:100%}.gpimg{width:100%;height:100%;object-fit:contain;animation:sqbob 2.8s ease-in-out infinite}',
    '.sqpor .ct img,.sqpor .bs img{position:absolute;left:4px;right:4px;bottom:0;width:calc(100% - 8px);transition:opacity .22s;transform-origin:50% 92%;animation:sqbreath 3.4s ease-in-out infinite}',
    '.sqpor .bs img{filter:drop-shadow(0 4px 6px rgba(0,0,0,.5))}.sqpor .bs.hit img{animation:sqshake .45s ease-out,sqbreath 3.4s .45s ease-in-out infinite}',
    // 장 카드
    '.sqcard{position:absolute;left:0;right:0;z-index:58;padding:14px 0 16px;text-align:center;pointer-events:none}',
    // a dark glass band behind it (the field is bright), fading out at both ends
    '.sqcard::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(14,13,40,.8) 16%,rgba(14,13,40,.86) 50%,rgba(14,13,40,.8) 84%,transparent);-webkit-mask:linear-gradient(180deg,transparent,#000 18%,#000 82%,transparent);mask:linear-gradient(180deg,transparent,#000 18%,#000 82%,transparent);z-index:-1;opacity:0;transform:scaleY(.4);animation:sqband .45s cubic-bezier(.2,.9,.3,1) forwards}',
    '@keyframes sqband{to{opacity:1;transform:none}}',
    '.sqcard .ln{display:block;width:236px;height:1.5px;margin:0 auto;background:linear-gradient(90deg,transparent,#f1cd7a 18%,#fff6d6 50%,#f1cd7a 82%,transparent);transform:scaleX(0);animation:sqline .75s .1s cubic-bezier(.2,.8,.2,1) forwards}',
    '.sqcard .st{display:block;width:18px;height:18px;margin:0 auto -9px;transform:scale(0) rotate(-90deg);animation:sqstar .6s .05s cubic-bezier(.2,1.6,.4,1) forwards;fill:#fff3c8;filter:drop-shadow(0 0 6px #ffd56a)}',
    '.sqcard h3{margin:8px 0 6px;font:400 31px/1.1 var(--display);color:#fff6dc;letter-spacing:.16em;text-indent:.16em;text-shadow:0 0 14px rgba(255,214,120,.7),0 2px 0 rgba(0,0,0,.45);opacity:0;animation:sqtitle .9s .3s cubic-bezier(.2,.8,.2,1) forwards}',
    '.sqcard p{margin:6px 0 0;font:400 14.5px var(--display);color:#f3dfae;letter-spacing:.12em;text-shadow:0 1px 3px rgba(0,0,0,.6);opacity:0;animation:sqfadeup .6s .8s forwards}',
    '.sqcard .ln.b{animation-delay:.25s}.sqcard.out{animation:sqcardout .55s ease-in forwards}',
    // 이야기 창
    // room above the panel for Galpi, who perches over its top-right corner
    '.sqwin{position:absolute;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top) + 46px) 10px calc(env(safe-area-inset-bottom) + 12px);background:rgba(6,6,20,.55);opacity:0;transition:opacity .25s;-webkit-tap-highlight-color:transparent}',
    '.sqwin.on{opacity:1}.sqwin.bye{opacity:0;transition:opacity .2s}',
    '.sqpanel{position:relative;width:100%;max-width:420px;max-height:100%;display:flex;flex-direction:column;padding:18px 14px 12px;border-radius:20px;background:linear-gradient(180deg,rgba(32,32,74,.96),rgba(14,14,38,.97));box-shadow:0 0 0 1.2px #e2bd72,0 0 0 5px rgba(8,8,26,.5),0 18px 40px rgba(0,0,0,.55);transform:translateY(16px) scale(.94);transition:transform .45s cubic-bezier(.2,1.25,.3,1)}',
    '.sqwin.on .sqpanel{transform:none}',
    '.sqpanel::before{content:"";position:absolute;inset:6px;border-radius:15px;box-shadow:inset 0 0 0 1px rgba(232,198,124,.25);pointer-events:none}',
    '.sqx{position:absolute;right:10px;top:10px;width:40px;height:40px;border:0;border-radius:50%;background:radial-gradient(circle,#2a2960,#15143a);box-shadow:0 0 0 1.3px #e2bd72;color:#f4dc9c;font:400 18px var(--display);-webkit-tap-highlight-color:transparent;z-index:2}',
    '.sqgp{position:absolute;right:44px;top:-34px;width:84px;height:84px;pointer-events:none;z-index:2}',
    '.sqpanel h2{margin:2px 0 2px;text-align:center;font:400 25px var(--display);color:#fff1cc;letter-spacing:.06em;text-shadow:0 0 12px rgba(255,214,120,.5)}',
    '.sqpanel h2::before,.sqpanel h2::after{content:"✦";font-size:14px;color:#f1cd7a;margin:0 10px;vertical-align:4px}',
    '.sqsub{margin:0 0 10px;text-align:center;font:400 13px var(--display);color:#e2cf9f}.sqsub b{color:#ffe08a;font-weight:400;margin-left:6px}',
    '.sqbook{position:relative;display:flex;justify-content:center;perspective:900px;margin:0 0 12px;padding:0 4px}',
    '.sqbook .pg{position:relative;flex:1 1 0;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px 10px;background:linear-gradient(180deg,#f7ead0,#ead6ae);box-shadow:inset 0 0 18px rgba(150,100,40,.25),0 6px 14px rgba(0,0,0,.4)}',
    '.sqbook .pg.l{border-radius:10px 2px 2px 10px;transform-origin:100% 50%;background:linear-gradient(90deg,#f3e3c2,#f7ead0 70%,#d9c091);animation:sqopenL .7s .1s cubic-bezier(.2,.9,.25,1) both}',
    '.sqbook .pg.r{border-radius:2px 10px 10px 2px;transform-origin:0 50%;background:linear-gradient(270deg,#f3e3c2,#f7ead0 70%,#d9c091);animation:sqopenR .7s .1s cubic-bezier(.2,.9,.25,1) both}',
    '.sqbook::before{content:"";position:absolute;left:0;right:0;top:-5px;bottom:-5px;border-radius:12px;background:linear-gradient(180deg,#3b2f6e,#231a48);box-shadow:0 0 0 1px #c9a15a;z-index:-1}',
    '.sqbook .rib{position:absolute;left:54%;bottom:-26px;width:14px;height:34px;background:linear-gradient(180deg,#f6c9e8,#c9b8ff,#bfe9ff);clip-path:polygon(0 0,100% 0,100% 100%,50% 78%,0 100%);transform-origin:50% 0;animation:sqrib 3s ease-in-out infinite}',
    '.sqslot{position:relative;aspect-ratio:1;border-radius:8px;display:grid;place-items:center;background:rgba(120,90,50,.16);box-shadow:inset 0 0 0 1px rgba(170,130,70,.35)}',
    '.sqslot img{width:96%;height:96%;object-fit:contain;filter:drop-shadow(0 0 6px rgba(255,200,110,.75));animation:sqglowimg 2.6s ease-in-out infinite}',
    '.sqslot.lock{background:rgba(92,70,44,.22);box-shadow:inset 0 0 0 1px rgba(170,130,70,.4),inset 0 0 12px rgba(80,55,25,.25)}',
    '.sqslot.lock svg{width:34%;height:34%;fill:none;stroke:#a9864f;stroke-width:2;stroke-linecap:round;opacity:.85}',
    '.sqslot.land img{animation:sqland .7s cubic-bezier(.2,1.5,.4,1) both,sqglowimg 2.6s .7s ease-in-out infinite}',
    '.sqch{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;margin:8px -4px 0;padding:2px 4px 4px}',
    '.sqrow{display:flex;align-items:center;gap:10px;height:46px;margin:0 0 7px;padding:0 6px 0 8px;border-radius:999px;background:rgba(22,22,56,.9);box-shadow:0 0 0 1px rgba(226,190,116,.45);font:400 15px var(--display);color:#f4ead2;opacity:0;transform:translateX(-14px);animation:sqrowin .4s cubic-bezier(.2,1.2,.3,1) forwards}',
    '.sqrow .th{flex:none;width:30px;height:30px;border-radius:50%;background-size:cover;background-position:50% 70%;box-shadow:0 0 0 1.3px #d9b36a}',
    '.sqrow .nm{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sqrow .ok{color:#9fe3a0;font-size:16px}.sqrow .now{padding:2px 9px;border-radius:999px;font-size:12px;color:#ffe08a;box-shadow:inset 0 0 0 1px #e2bd72;background:rgba(255,210,110,.1)}',
    '.sqrow.cur{box-shadow:0 0 0 1.3px #f2cd78,0 0 12px rgba(255,205,110,.35);background:linear-gradient(90deg,rgba(64,52,40,.6),rgba(22,22,56,.92))}',
    '.sqrow.lock{color:rgba(244,234,210,.38)}.sqrow.lock .th{filter:grayscale(.8) brightness(.55)}',
    '.sqrow button{flex:none;height:32px;padding:0 12px;border:0;border-radius:999px;font:400 12.5px var(--display);color:#f4dc9c;background:linear-gradient(180deg,#36356f,#1e1d48);box-shadow:0 0 0 1px #c9a45e;-webkit-tap-highlight-color:transparent}',
    '.sqrow.lock button{opacity:.35;pointer-events:none}',
    // 페이지 되찾기
    '.sqgot{position:absolute;inset:0;z-index:90;display:grid;place-items:center;pointer-events:none}',
    '.sqgot::before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 50% 44%,rgba(40,30,80,.35),rgba(6,6,20,.8));opacity:0;animation:sqfade .4s forwards}',
    '.sqgot .rays{position:absolute;left:50%;top:44%;width:420px;height:420px;margin:-210px 0 0 -210px;border-radius:50%;background:repeating-conic-gradient(from 0deg,rgba(255,226,150,.0) 0 9deg,rgba(255,226,150,.28) 11deg 13deg,rgba(255,226,150,0) 15deg 24deg);-webkit-mask:radial-gradient(closest-side,#000 20%,transparent 100%);mask:radial-gradient(closest-side,#000 20%,transparent 100%);opacity:0;animation:sqfade .5s .15s forwards,sqspin 14s linear infinite}',
    '.sqgot img{position:absolute;left:50%;top:44%;width:170px;height:170px;margin:-85px 0 0 -85px;filter:drop-shadow(0 0 18px rgba(255,210,120,.9));animation:sqpage 1.1s cubic-bezier(.2,1.2,.3,1) both}',
    '.sqgot p{position:absolute;left:0;right:0;top:calc(44% + 100px);margin:0;padding:8px 0;text-align:center;background:linear-gradient(90deg,transparent,rgba(14,13,40,.75) 20%,rgba(14,13,40,.75) 80%,transparent);font:400 21px var(--display);color:#fff3d0;text-shadow:0 0 12px rgba(255,214,120,.7),0 2px 0 rgba(0,0,0,.5);opacity:0;animation:sqfadeup .5s .7s forwards}',
    '.sqgot.out::before,.sqgot.out .rays,.sqgot.out p{animation:sqfadeout .35s forwards}',
    '.sqfly{position:absolute;z-index:91;width:26px;height:26px;margin:-13px 0 0 -13px;pointer-events:none;will-change:transform,opacity}',
    '.sqspark{position:absolute;z-index:91;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#fff3c2;box-shadow:0 0 6px 2px rgba(255,214,120,.8);pointer-events:none}',
    // 움직임
    '@keyframes sqbob{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-2.5px) rotate(2deg)}}',
    '@keyframes sqhop{0%,60%,100%{transform:translateY(0) rotate(0)}70%{transform:translateY(-5px) rotate(-6deg)}80%{transform:translateY(0) rotate(4deg)}90%{transform:translateY(-2px)}}',
    '@keyframes sqtick{0%{transform:scale(1.45);color:#fff}100%{transform:scale(1)}}',
    '@keyframes sqglow{0%,100%{box-shadow:0 0 0 1.3px #f2cd78,0 0 8px rgba(255,205,110,.3)}50%{box-shadow:0 0 0 1.5px #ffe3a0,0 0 16px rgba(255,205,110,.6)}}',
    '@keyframes sqshine{0%{transform:translateX(-110%)}55%,100%{transform:translateX(110%)}}',
    '@keyframes sqpop{0%{transform:scale(.2);opacity:0}100%{transform:scale(1);opacity:1}}',
    '@keyframes sqbtn{0%,100%{box-shadow:inset 0 0 0 1px rgba(255,248,215,.9),0 1px 4px rgba(0,0,0,.35)}50%{box-shadow:inset 0 0 0 1px #fff,0 0 10px rgba(255,214,120,.85)}}',
    '@keyframes sqturnout{0%{transform:rotateY(0);opacity:1}100%{transform:rotateY(-88deg);opacity:0}}',
    '@keyframes sqturnin{0%{transform:rotateY(80deg);opacity:0}100%{transform:rotateY(0);opacity:1}}',
    '@keyframes sqnext{0%,100%{transform:translateY(0)}50%{transform:translateY(3px)}}',
    '@keyframes sqbreath{0%,100%{transform:scale(1,1)}50%{transform:scale(1.012,1.022) translateY(-1px)}}',
    '@keyframes sqshake{0%{transform:translateX(0) scale(1.08)}20%{transform:translateX(-5px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}100%{transform:none}}',
    '@keyframes sqfade{to{opacity:1}}@keyframes sqfadeout{to{opacity:0}}@keyframes sqfadeup{0%{opacity:0;transform:translateY(8px)}100%{opacity:1;transform:none}}',
    '@keyframes sqline{to{transform:scaleX(1)}}@keyframes sqstar{to{transform:scale(1) rotate(0)}}',
    '@keyframes sqtitle{0%{opacity:0;letter-spacing:.42em;filter:blur(4px)}100%{opacity:1;letter-spacing:.16em;filter:blur(0)}}',
    '@keyframes sqcardout{to{opacity:0;transform:translateY(-14px)}}',
    '@keyframes sqopenL{0%{transform:rotateY(72deg);filter:brightness(.6)}100%{transform:rotateY(0);filter:none}}',
    '@keyframes sqopenR{0%{transform:rotateY(-72deg);filter:brightness(.6)}100%{transform:rotateY(0);filter:none}}',
    '@keyframes sqrib{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(5deg)}}',
    '@keyframes sqglowimg{0%,100%{filter:drop-shadow(0 0 4px rgba(255,200,110,.55))}50%{filter:drop-shadow(0 0 10px rgba(255,214,130,.95))}}',
    '@keyframes sqland{0%{transform:scale(2.2) rotate(-25deg);opacity:0}60%{opacity:1}100%{transform:scale(1) rotate(0);opacity:1}}',
    '@keyframes sqrowin{to{opacity:1;transform:none}}',
    '@keyframes sqspin{to{transform:rotate(360deg)}}',
    '@keyframes sqpage{0%{transform:scale(.15) rotate(-200deg);opacity:0}55%{transform:scale(1.12) rotate(8deg);opacity:1}75%{transform:scale(.96) rotate(-3deg)}100%{transform:scale(1) rotate(0)}}',
    // 상자 칸 · 끝 · 이야기 창 탭 · 2부 페이지(그림 오기 전: 빈 페이지에 색 빛)
    '.sqline.box .sqico{background:radial-gradient(circle at 50% 40%,#5a3f1c,#22160a)}.sqline.box .sqnum{display:none}',
    '.sqline.end{cursor:default}.sqline.end .sqnum{display:none}.sqline.end .sqprog{display:none}',
    '.sqtabs{display:flex;justify-content:center;gap:8px;margin:0 0 10px}',
    '.sqtabs button{height:34px;min-width:70px;padding:0 14px;border:0;border-radius:999px;font:400 13px var(--display);color:#e8d7ad;background:rgba(22,22,56,.9);box-shadow:0 0 0 1px rgba(226,190,116,.45);-webkit-tap-highlight-color:transparent}',
    '.sqtabs button.on{color:#3a2400;background:linear-gradient(180deg,#fff0bd,#e9b24a);box-shadow:none}',
    '.sqrow .pr{font-size:12px;color:#d9c79d}',
    '@media (prefers-reduced-motion:reduce){.sqline.ready .sqprog,.sqgot .rays{animation:none}}'
  ].join('\n');


  // ---------- 퀘스트 줄 ----------
  var line = null, lineKey = '', lineT = 0, lineQ = null, claiming = false;
  // the look goes in with the first line: js/ui.js draws the line before the game starts (behind the nickname window), and an
  // unstyled line showed the 128px Galpi face and the old 목표 label (2026-12-02)
  var cssOn = false;
  function addCss() { if (cssOn) return; var st = el('style'); st.textContent = CSS; doc.head.appendChild(st); cssOn = true; }
  function mountLine() {
    var host = $('quest'); if (!host) return false; if (line && line.isConnected) return true;
    addCss();
    host.classList.add('sq');
    line = el('div', 'sqline', '<span class="sqprog"></span><span class="sqico"><img src="' + art('galpi-face') + '" alt="" draggable="false"></span>' +
      '<span class="sqtag"></span><span class="sqtxt"><span class="sqt"></span></span>' +
      '<span class="sqnum"><b></b><span class="sl">/</span><span class="n"></span></span><button class="sqget" type="button">받기</button>');
    line.setAttribute('role', 'button'); line.setAttribute('aria-label', '퀘스트');
    host.appendChild(line);
    line.addEventListener('click', function () {
      if (claiming || !lineQ) return;
      if (lineQ.ready) claim(); else openBook();
    });
    lineKey = '';
    return true;
  }
  // called by js/ui.js on every HUD update; the rules are read at most every 0.3 s (CW.goalCtx works out the gold a second)
  function drawLine(state, force) {
    if (!state || !mountLine() || claiming) return;
    var now = Date.now(); if (!force && now - lineT < 300) return; lineT = now;
    var q = CW.storyQuest(state, ctx()); lineQ = q;
    var key = [q.ch, q.qi, q.kind, q.text, q.have, q.need, q.ready].join('|'); if (key === lineKey) return;
    var first = lineKey.split('|').slice(0, 3).join('|') !== [q.ch, q.qi, q.kind].join('|'); lineKey = key;
    line.classList.toggle('box', q.kind === 'box'); line.classList.toggle('end', q.kind === 'end');
    line.querySelector('.sqico img').src = art(q.kind === 'box' ? 'ms-box-d' : 'galpi-face');
    line.querySelector('.sqtag').innerHTML = q.tag.n + '장<span class="nm"></span>';
    line.querySelector('.sqtag .nm').textContent = q.tag.name;
    line.querySelector('.sqt').textContent = q.text;
    var b = line.querySelector('.sqnum b'), have = Math.min(q.have, q.need);
    if (b.textContent !== String(have)) { b.textContent = have; if (!first) { b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); } }
    line.querySelector('.sqnum .n').textContent = q.need;
    line.querySelector('.sqprog').style.width = (q.need ? have / q.need * 100 : 0) + '%';
    line.classList.toggle('ready', !!q.ready);
    if (first || line.querySelector('.sqt').dataset.t !== q.text) { line.querySelector('.sqt').dataset.t = q.text; fit(); }   // layout read only when the words change
  }
  // a narrow phone (갤럭시 360): when the quest would be cut (「몬스터 20마…」) the chapter tag keeps only 「3장」
  function fit() {
    if (!line) return;
    var t = line.querySelector('.sqt');
    line.classList.remove('tight');
    if (t.scrollWidth > t.clientWidth + 1) line.classList.add('tight');
  }
  var RW_IC = { gold: 'ms-rw-gold', mana: 'ms-rw-mana', runeStone: 'ms-rw-runeStone', food: 'ms-rw-food', eggs: 'mn-egg' };
  // 받기: 보상이 위 지갑으로 날아가고, 글은 책장 넘기듯 다음 퀘스트로 (3D는 넘기는 동안만)
  function claim() {
    var state = S(); if (!state) return;
    var wasBox = lineQ.kind === 'box', rw = CW.storyClaim(state, ctx(true)); if (!rw) return;
    claiming = true; changed();
    line.classList.add('press'); setTimeout(function () { line.classList.remove('press'); }, 110);
    var btn = line.querySelector('.sqget'), to = $('goldTxt');
    Object.keys(rw).forEach(function (k, i) { if (RW_IC[k]) setTimeout(function () { burst(btn, to, RW_IC[k], k === 'gold' ? 7 : 3); }, i * 120); });
    var t = line.querySelector('.sqt'), box = line.querySelector('.sqtxt');
    setTimeout(function () {
      line.classList.remove('ready');
      box.classList.add('turn'); t.classList.add('out');
      setTimeout(function () {
        t.classList.remove('out'); claiming = false; drawLine(state, true); void t.offsetWidth; t.classList.add('in');
        setTimeout(function () { t.classList.remove('in'); box.classList.remove('turn'); }, 450);
      }, 230);
    }, 260);
  }

  // little things flying from a to b in an arc (coins, sparkles)
  function burst(a, b, icon, n) {
    var app = $('app'); if (!app || !a) return;
    var ar = app.getBoundingClientRect(), r1 = a.getBoundingClientRect(), r2 = b ? b.getBoundingClientRect() : { left: ar.left + ar.width / 2, top: ar.top + 40, width: 0, height: 0 };
    var x0 = r1.left + r1.width / 2 - ar.left, y0 = r1.top + r1.height / 2 - ar.top, x1 = r2.left + r2.width / 2 - ar.left, y1 = r2.top + r2.height / 2 - ar.top;
    for (var i = 0; i < n; i++) (function (i) {
      var f = el('img', 'sqfly'); f.src = art(icon); f.alt = ''; f.draggable = false; app.appendChild(f);
      var ang = -Math.PI / 2 + (i - (n - 1) / 2) * 0.42, sp = 46 + Math.random() * 26, mx = x0 + Math.cos(ang) * sp, my = y0 + Math.sin(ang) * sp - 20;
      var anim = f.animate([
        { transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(.3)', opacity: 0 },
        { transform: 'translate(' + mx + 'px,' + my + 'px) scale(1.05)', opacity: 1, offset: 0.32 },
        { transform: 'translate(' + (mx + (x1 - mx) * 0.4) + 'px,' + (my - 30) + 'px) scale(.95)', opacity: 1, offset: 0.6 },
        { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(.55)', opacity: 0.2 }
      ], { duration: 820 + i * 45, delay: i * 35, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' });
      anim.onfinish = function () { f.remove(); if (i === n - 1 && b) { b.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' }); } };
    })(i);
  }
  function sparks(x, y, n, app) {
    for (var i = 0; i < n; i++) {
      var s = el('i', 'sqspark'); app.appendChild(s);
      var a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 90;
      s.animate([{ transform: 'translate(' + x + 'px,' + y + 'px) scale(1)', opacity: 1 }, { transform: 'translate(' + (x + Math.cos(a) * d) + 'px,' + (y + Math.sin(a) * d) + 'px) scale(.2)', opacity: 0 }],
        { duration: 600 + Math.random() * 500, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'forwards' }).onfinish = function () { this.effect.target.remove(); };
    }
  }

  // ---------- 대화창 ----------
  var dlg = null, talking = null;
  function nick() { var n = $('nick'); return (n && n.textContent) || '냥법사'; }
  function placeDlg() {
    var app = $('app'), row = $('qrow'); if (!app || !row || !dlg) return;
    var ar = app.getBoundingClientRect(), rr = row.getBoundingClientRect();
    dlg.style.bottom = Math.max(8, ar.bottom - rr.bottom) + 'px';
  }
  // lines: [mood or 'catN' or 'boss', text, (boss name, boss art)]
  function talk(lines) {
    return new Promise(function (done) {
      var app = $('app'); if (!app) { done(); return; }
      if (!dlg) {
        dlg = el('div', 'sqdlg', '<div class="sqbox"><span class="sqname"></span><p class="sqsay"></p><span class="sqnext">▼</span><button class="sqskip" type="button">건너뛰기 ▸</button></div>' +
          '<div class="sqpor"><div class="gp off"></div><div class="ct off"><img alt="" draggable="false"></div><div class="bs off"><img alt="" draggable="false"></div></div>');
        dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-label', '이야기');
      }
      var me = {}; talking = me; dlg.classList.remove('bye');
      app.appendChild(dlg); placeDlg();
      // a Galpi of this talk's own (2026-12-02: a fast 건너뛰기 cleared a shared one under the next talk → null.set)
      var gpHost = dlg.querySelector('.gp'), old = gpHost.querySelector('.gpcv,.gpimg'); if (old) old.remove();
      var gp = CW.galpi(gpHost, { pad: 0.02 });
      var i = -1, typing = null, closing = false;
      function who(L) { return L[0].indexOf('galpi') === 0 ? 'gp' : L[0].indexOf('cat') === 0 ? 'ct' : 'bs'; }
      function next() {
        if (typing) { typing.finish(); return; }
        i++;
        if (i >= lines.length) { close(); return; }
        var L = lines[i], w = who(L), por = dlg.querySelector('.sqpor');
        ['gp', 'ct', 'bs'].forEach(function (k) { por.querySelector('.' + k).classList.toggle('off', k !== w); });
        var name = dlg.querySelector('.sqname');
        name.textContent = w === 'gp' ? '갈피' : w === 'ct' ? nick() : L[2];
        if (w === 'gp') gp.set(L[0]);
        else if (w === 'ct') swapImg(por.querySelector('.ct img'), art(talkSrc(L[0].slice(3) || 1)));
        else { var bs = por.querySelector('.bs'); swapImg(bs.querySelector('img'), art(L[3])); bs.classList.remove('hit'); void bs.offsetWidth; bs.classList.add('hit'); }
        type(L[1]);
      }
      function type(text) {
        var p = dlg.querySelector('.sqsay'), k = 0, timer = 0;
        dlg.classList.remove('done'); p.textContent = '';
        typing = { finish: function () { clearTimeout(timer); p.textContent = text; typing = null; dlg.classList.add('done'); } };
        (function step() {
          if (!typing) return;
          k++; p.textContent = text.slice(0, k);
          if (k >= text.length) { typing.finish(); return; }
          var ch = text.charAt(k - 1);
          timer = setTimeout(step, /[.!?…,]/.test(ch) ? 150 : 30);
        })();
      }
      function close() {
        if (closing) return; closing = true;
        if (typing) typing.finish();
        dlg.classList.remove('on'); dlg.classList.add('bye');
        dlg.onclick = null;
        setTimeout(function () { gp.stop(); if (talking === me) { dlg.classList.remove('bye'); if (dlg.parentNode) dlg.parentNode.removeChild(dlg); talking = null; } done(); }, 260);
      }
      dlg.onclick = function (e) { if (e.target.closest('.sqskip')) { close(); return; } next(); };
      requestAnimationFrame(function () { dlg.classList.add('on'); next(); });
    });
  }
  function swapImg(im, src) {
    if (im.getAttribute('src') === src) return;
    im.style.opacity = '0';
    setTimeout(function () { im.src = src; im.onload = function () { im.style.opacity = '1'; }; if (im.complete) im.style.opacity = '1'; }, im.getAttribute('src') ? 120 : 0);
  }


  // ---------- 장 카드 ----------
  function cardText(d, r) {
    var R = CW.regionAt(d, r), name = R ? R.name : '';
    if (d === 0) return { h: (r + 1) + '장 · ' + name, p: LN().sub1[r] || '' };
    var D = CW.DATA.difficulties[d];
    return { h: (r + 1) + '장 · ' + name, p: (D ? D.name : '') + ' · ' + (LN().actName[d] || '') };
  }
  function card(t) {
    return new Promise(function (done) {
      var app = $('app'), hud = $('hud'); if (!app) { done(); return; }
      var k = el('div', 'sqcard', '<svg class="st" viewBox="-10 -10 20 20"><path d="M0-10 2-2 10 0 2 2 0 10-2 2-10 0-2-2Z"/></svg><i class="ln"></i>' +
        '<h3></h3><i class="ln b"></i><p></p>');
      k.querySelector('h3').textContent = t.h; k.querySelector('p').textContent = t.p;
      var ar = app.getBoundingClientRect(), hr = hud ? hud.getBoundingClientRect() : null;
      k.style.top = Math.round((hr ? hr.bottom - ar.top : 120) + 28) + 'px';
      app.appendChild(k);
      setTimeout(function () { k.classList.add('out'); setTimeout(function () { k.remove(); done(); }, 560); }, 2500);
    });
  }

  // ---------- 페이지 되찾기 ----------
  // 2부 페이지(나무·물·바람·태풍)도 GPT 그림 G7 (2026-12-02)
  function pageImg(id) { return art('sq-page-' + id); }
  function gotPage(id) {
    return new Promise(function (done) {
      var app = $('app'); if (!app || !id) { done(); return; }
      var g = el('div', 'sqgot', '<i class="rays"></i><img src="' + pageImg(id) + '" alt="" draggable="false"><p></p>');
      g.querySelector('p').textContent = (LN().pageName[id] || '') + ' 페이지를 되찾았어요!';
      app.appendChild(g);
      var ar = app.getBoundingClientRect();
      setTimeout(function () { sparks(ar.width / 2, ar.height * 0.44, 22, app); }, 560);
      setTimeout(function () {
        g.classList.add('out');
        var im = g.querySelector('img'), to = line && line.isConnected && line.querySelector('.sqico'), r1 = im.getBoundingClientRect();
        if (to) {
          var r2 = to.getBoundingClientRect(), dx = r2.left + r2.width / 2 - (r1.left + r1.width / 2), dy = r2.top + r2.height / 2 - (r1.top + r1.height / 2);
          im.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + dx * 0.35 + 'px,' + (dy * 0.2 - 40) + 'px) scale(.6) rotate(20deg)', opacity: 1, offset: 0.45 },
            { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.12) rotate(60deg)', opacity: 0.3 }], { duration: 700, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' })
            .onfinish = function () { g.remove(); to.animate([{ transform: 'scale(1.5)', boxShadow: '0 0 0 2px #fff3c2,0 0 18px #ffd56a' }, { transform: 'scale(1)' }], { duration: 450, easing: 'ease-out' }); done(); };
        } else setTimeout(function () { g.remove(); done(); }, 400);
      }, 2300);
    });
  }

  // ---------- 이야기 창 ----------
  var win = null, winGp = null, part = 1;
  var LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><path d="M12 14.5v2.2"/></svg>';
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function slot(p, cls) {
    if (!p.got) return '<div class="sqslot lock' + (cls || '') + '" aria-label="잠김">' + LOCK + '</div>';
    return '<div class="sqslot' + (cls || '') + '"><img src="' + pageImg(p.id) + '" alt="' + esc((LN().pageName[p.id] || '') + ' 페이지') + '" draggable="false"></div>';
  }
  function unlockedTo(state) { return Math.max(state.diffUnlocked || 0, state.diff || 0); }
  function bookHtml(state) {
    var P = CW.storyPages(state, friend()), F = CW.storyFront(state), top = unlockedTo(state), nD = CW.DATA.difficulties.length;
    var tabs = '<div class="sqtabs" role="tablist"><button type="button" data-part="1"' + (part === 1 ? ' class="on"' : '') + '>1부</button>' +
      (top >= 1 ? '<button type="button" data-part="2"' + (part === 2 ? ' class="on"' : '') + '>2부</button>' : '') +
      (top >= 5 && nD > 5 ? '<button type="button" data-part="3"' + (part === 3 ? ' class="on"' : '') + '>3부</button>' : '') + '</div>';
    var sub, bookH = '', rows = '';
    if (part === 1) {
      var done1 = 0;
      rows = CW.DATA.regions.map(function (R, r) {
        var beaten = CW.storyBestOf(state, 0) >= r * 31 + 30, cur = F.d === 0 && F.r === r && !beaten; if (beaten) done1++;
        var st = beaten ? 'done' : cur ? 'cur' : 'lock';
        return '<div class="sqrow ' + st + '" style="animation-delay:' + (0.25 + r * 0.05) + 's"><i class="th" style="background-image:url(' + art(R.bg) + ')"></i><span class="nm">' + (r + 1) + '장 ' + esc(R.name) + '</span>' +
          (st === 'done' ? '<span class="ok">✓</span>' : st === 'cur' ? '<span class="now">진행 중</span>' : '<span class="lk" aria-label="잠김">🔒</span>') + '<button type="button" data-re="0:' + r + '">▶ 다시 보기</button></div>';
      }).join('');
      sub = '1부 · 찢어진 마법서<b>' + done1 + '/10</b>';
      var p = P.p1;   // the pages read across the spread like the 시안 (G6): top row 1·2 | 3·4, bottom row 5·6 | 7·8
      bookH = '<div class="sqbook"><div class="pg l">' + [0, 1, 4, 5].map(function (i) { return slot(p[i]); }).join('') + '</div><div class="pg r">' + [2, 3, 6, 7].map(function (i) { return slot(p[i]); }).join('') + '</div><i class="rib"></i></div>';
    } else {
      var from = part === 2 ? 1 : 5, to = part === 2 ? Math.min(4, nD - 1) : nD - 1;
      sub = part === 2 ? '2부 · 흩어진 어둠' : '3부 · 하늘 위 세계';
      if (part === 2 && P.p2.length) bookH = '<div class="sqbook p2"><div class="pg l">' + slot(P.p2[0], ' p2') + slot(P.p2[1], ' p2') + '</div><div class="pg r">' + slot(P.p2[2], ' p2') + slot(P.p2[3], ' p2') + '</div><i class="rib"></i></div>';
      for (var d = from; d <= to; d++) {
        var b = CW.storyBestOf(state, d), cleared = 0; for (var r = 0; r < 10; r++) if (b >= r * 31 + 30) cleared++;
        var st2 = d > top ? 'lock' : cleared < 10 && d === F.d ? 'cur' : 'done', R0 = CW.regionAt(d, 0);
        rows += '<div class="sqrow ' + st2 + '" style="animation-delay:' + (0.25 + (d - from) * 0.05) + 's"><i class="th" style="background-image:url(' + art(LN().actBg[d] || (R0 && R0.bg) || 'bg-flower') + ')"></i><span class="nm">' + esc(CW.DATA.difficulties[d].name + ' · ' + (LN().actName[d] || '')) + '</span>' +
          (st2 === 'lock' ? '<span class="lk" aria-label="잠김">🔒</span>' : '<span class="pr">' + cleared + '/10</span>') + '<button type="button" data-re="a:' + d + '">▶ 다시 보기</button></div>';
      }
    }
    return '<div class="sqpanel" role="dialog" aria-label="무지개 마법서"><div class="sqgp"></div><button class="sqx" type="button" aria-label="닫기">✕</button>' +
      '<h2>무지개 마법서</h2>' + tabs + '<p class="sqsub">' + sub + '</p>' + bookH + '<div class="sqch">' + rows + '</div></div>';
  }
  function newGp() { winGp = CW.galpi && win ? CW.galpi(win.querySelector('.sqgp'), { pad: 0.02 }) : null; if (winGp) setTimeout(function () { if (winGp) winGp.set('galpi-e2'); }, 900); }
  function openBook() {
    var app = $('app'), state = S(); if (!app || win || !state) return;
    var fd = CW.storyFront(state).d; part = fd >= 5 ? 3 : fd >= 1 ? 2 : 1;
    win = el('div', 'sqwin', bookHtml(state));
    app.appendChild(win); newGp();
    requestAnimationFrame(function () { if (win) win.classList.add('on'); });
    win.addEventListener('click', function (e) {
      var t = e.target;
      if (t === win || t.closest('.sqx')) { closeBook(); return; }
      var pb = t.closest('[data-part]');
      if (pb) { part = +pb.getAttribute('data-part'); if (winGp) { winGp.stop(); winGp = null; } win.innerHTML = bookHtml(S()); newGp(); return; }
      var re = t.closest('[data-re]'); if (!re) return;
      var v = re.getAttribute('data-re').split(':');
      closeBook().then(function () {
        if (v[0] === 'a') { push([{ kind: 'act', d: +v[1], replay: true }]); return; }
        var r = +v[1], beaten = CW.storyBestOf(S(), 0) >= r * 31 + 30;
        push([{ kind: 'start', d: 0, r: r, replay: true }].concat(beaten ? [{ kind: 'boss', d: 0, r: r, replay: true }, { kind: 'after', d: 0, r: r, replay: true }] : []));
      });
    });
  }
  function closeBook(now) {
    return new Promise(function (done) {
      if (!win) { done(); return; }
      var w = win; win = null;
      if (winGp) { winGp.stop(); winGp = null; }
      if (now) { w.remove(); done(); return; }
      w.classList.add('bye'); setTimeout(function () { w.remove(); done(); }, 210);
    });
  }

  // ---------- 이야기 줄 세우기 ----------
  var queue = [], playing = null;
  function keep() { var s = S(); if (s) CW.storyQueueSave(s, queue); }
  function push(beats) { if (beats && beats.length) { CW.storyQueuePush(queue, beats); keep(); } }
  // the page and the 보스 뒤 대사 of a first boss win: told before the 전직 축하 (everything else waits for it)
  function late(b) { return !!b && (b.kind === 'page' || b.kind === 'after') && !b.replay; }
  // may a story start now: the battle tab, no window up (출석·공지·우편함… cover the quest line or the middle of the field),
  // not 방치모드, and our own story window closed
  function canShow(b) {
    if (!late(b) && CW.storyHold && CW.storyHold()) return false;
    var m = $('modal'), bt = doc.querySelector('#tabs [data-tab="battle"]'), qe = $('quest'), st = $('stage');
    if (win || (m && !m.hidden) || doc.documentElement.classList.contains('idling')) return false;
    if (bt && bt.getAttribute('aria-selected') !== 'true') return false;
    if (!qe || !st) return false;
    var r = qe.getBoundingClientRect(), a = doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    var b = doc.elementFromPoint(root.innerWidth / 2, root.innerHeight * 0.45);
    return !!a && qe.contains(a) && !!b && st.contains(b);
  }
  // a game window over the field (공지 #noticebox, 우편함, 출석… are not #modal): the middle of the screen is not the field
  function covered() {
    var st = $('stage'), b = doc.elementFromPoint(root.innerWidth / 2, root.innerHeight * 0.45);
    return !!st && !!b && !st.contains(b) && !b.closest('.sqdlg,.sqcard,.sqgot');
  }
  // while one is on screen: hide it for 방치모드, a menu tab or a game window, show it again after
  function hold() {
    var m = $('modal'), bt = doc.querySelector('#tabs [data-tab="battle"]');
    return doc.documentElement.classList.contains('idling') || (m && !m.hidden) || !!doc.getElementById('tierfx') || (bt && bt.getAttribute('aria-selected') !== 'true') || covered();
  }
  function play(b) {
    var lines = CW.storyLines(b, friend());
    if (b.kind === 'page') return gotPage(b.page);
    if (b.kind === 'start') return card(cardText(b.d, b.r)).then(function () { return talk(lines); });
    if (b.kind === 'act') { var D = CW.DATA.difficulties[b.d]; return card({ h: D ? D.name : '', p: LN().actName[b.d] || '' }).then(function () { return talk(lines); }); }
    return talk(lines);
  }
  function pump() {
    var h = hold() ? 'hidden' : '';
    if (dlg) dlg.style.visibility = h;
    var ov = doc.querySelectorAll('.sqcard,.sqgot'); for (var i = 0; i < ov.length; i++) ov[i].style.visibility = h;
    if (playing) return;
    var k = CW.storyNext(queue, !!(CW.storyHold && CW.storyHold()));
    if (k < 0 || !canShow(queue[k])) return;
    playing = queue.splice(k, 1)[0]; keep();
    play(playing).then(function () { playing = null; }, function () { playing = null; });
  }
  function busy() {
    return late(playing) || queue.some(late);
  }

  // ---------- 시작 ----------
  var pumpT = 0;
  function mount(g) {
    G = g;
    addCss();
    if (G && G.state) { queue = CW.storyQueueLoad(G.state); push(CW.storyOnArea(G.state)); }
    if (!pumpT) pumpT = setInterval(pump, 400);
    root.addEventListener('resize', function () { placeDlg(); fit(); });
  }
  CW.storyUI = { mount: mount, line: drawLine, push: push, busy: busy, open: openBook };
  CW.storyBusy = function () { return busy(); };
})(this);
