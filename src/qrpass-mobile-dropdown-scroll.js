(() => {
  const media=matchMedia('(max-width: 767px)');
  const visible=e=>e instanceof HTMLElement && e.getClientRects().length>0 && getComputedStyle(e).visibility!=='hidden';
  const main=()=>document.querySelector('.qrpass-main');
  const eligible=()=>{
    const m=main(); if(!m || !media.matches)return false;
    const title=[...m.querySelectorAll('h1,h2,h3')].map(e=>e.textContent.trim()).join(' ');
    return /register item|lost\s*(?:&|and)\s*found|report (?:lost|found)|computer equipment/i.test(title);
  };
  const active=()=>{
    if(!eligible())return null;
    for(const t of document.querySelectorAll('[aria-expanded="true"][aria-controls]')){
      if(!visible(t)||!main().contains(t))continue;
      const p=document.getElementById(t.getAttribute('aria-controls'));
      if(visible(p)&&(p.matches('[role="listbox"],[role="menu"],[data-state="open"]')||p.querySelector('[role="option"]')))return {t,p};
    }
    for(const p of document.querySelectorAll('[role="listbox"],[data-radix-select-content][data-state="open"]')){
      if(!visible(p))continue;
      const t=main().querySelector('[role="combobox"][aria-expanded="true"]');
      if(visible(t))return {t,p};
    }
    return null;
  };
  const style=document.createElement('style');
  style.textContent='@media(max-width:767px){[data-qp-scroll-menu]{touch-action:pan-y!important;overflow-y:auto!important;overscroll-behavior-y:contain!important;-webkit-overflow-scrolling:touch;}[data-qp-scroll-menu] [role="option"]{touch-action:pan-y!important;}}';
  document.head.appendChild(style);
  let marked=null, frame=0, gesture=null;
  const update=()=>{const a=active();if(marked&&marked!==a?.p)marked.removeAttribute('data-qp-scroll-menu');marked=a?.p||null;if(marked)marked.setAttribute('data-qp-scroll-menu','');};
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update);};
  const observer=new MutationObserver(schedule);
  observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-expanded','aria-controls','data-state']});
  media.addEventListener('change',schedule);schedule();
  function scroller(el,limit){for(let n=el;n instanceof HTMLElement;n=n.parentElement){const s=getComputedStyle(n);if(n.scrollHeight>n.clientHeight+2&&/auto|scroll|hidden/.test(s.overflowY))return n;if(n===limit)break;}return limit&&limit.scrollHeight>limit.clientHeight+2?limit:null;}
  function pageScroller(){const m=main();for(let n=m;n instanceof HTMLElement;n=n.parentElement){if(n.scrollHeight>n.clientHeight+2&&/auto|scroll|hidden/.test(getComputedStyle(n).overflowY))return n;}return document.scrollingElement;}
  function route(target,a){return a.p.contains(target)?scroller(target,a.p):pageScroller();}
  window.addEventListener('touchstart',e=>{const a=active();gesture=null;if(!a||e.touches.length!==1)return;const t=e.touches[0];gesture={x:t.clientX,y:t.clientY,target:e.target,a};},{capture:true,passive:true});
  window.addEventListener('touchmove',e=>{if(!gesture||e.touches.length!==1)return;const a=active();if(!a||a.p!==gesture.a.p){gesture=null;return;}const t=e.touches[0],dy=gesture.y-t.clientY,dx=gesture.x-t.clientX;if(Math.abs(dy)<Math.abs(dx))return;const s=route(gesture.target,a);gesture.x=t.clientX;gesture.y=t.clientY;if(!s||!e.cancelable)return;e.preventDefault();s.scrollTop+=dy;},{capture:true,passive:false});
  for(const name of ['touchend','touchcancel'])window.addEventListener(name,()=>{gesture=null;},{capture:true,passive:true});
  window.addEventListener('wheel',e=>{const a=active();if(!a||e.ctrlKey||!e.cancelable)return;const s=route(e.target,a);if(!s)return;e.preventDefault();s.scrollTop+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?s.clientHeight:1);},{capture:true,passive:false});
})();