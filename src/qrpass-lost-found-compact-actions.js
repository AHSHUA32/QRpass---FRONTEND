// QRPass: scoped, presentation-only Lost & Found actions.
const actions = {
  'view details':['View','eye'], 'edit report':['Edit','edit'],
  'delete report':['Delete','delete'], 'record recovery':['Recover','recover'],
  'claim item':['Claim','claim'], 'cancel claim':['Cancel','cancel']
};
const tag = 'data-qp-lf-compact';
const group = 'data-qp-lf-group';
const original = new WeakMap();
const norm = s => (s || '').replace(/\s+/g,' ').trim().toLowerCase();
const isPage = s => /^(lost\s*(?:&|and|\/)\s*found)(?:\s+(?:items|management|reports))?$/.test(norm(s));
function restore(b) {
  const prev=original.get(b);
  if(prev){ for(const [k,v] of Object.entries(prev)) { if(v===null)b.removeAttribute(k); else b.setAttribute(k,v); } original.delete(b); }
  b.removeAttribute(tag); b.removeAttribute('data-qp-lf-short');
}
function update(){
  const roleRoots=[...document.querySelectorAll('#root [data-qrpass-role="student"],#root [data-qrpass-role="security"],#root [data-qrpass-role="csu"]')];
  const keep=new Set(), groups=new Set();
  for(const role of roleRoots){
    const main=role.querySelector('.qrpass-main, main') || role;
    const heading=[...main.querySelectorAll('h1,h2,h3,[role="heading"]')].some(el=>isPage(el.textContent));
    const nav=[...role.querySelectorAll('[aria-current="page"],[aria-selected="true"],nav .active,aside .active')].some(el=>isPage(el.textContent));
    for(const b of main.querySelectorAll('button')){
      const label=norm(b.textContent); const action=actions[label];
      if(!action || b.closest('[role="dialog"],dialog,[aria-modal="true"],form'))continue;
      // Require a nearby item card containing a picture/placeholder and an item status.
      let card=b.parentElement, found=false;
      for(let i=0;card && card!==main && i<7;i++,card=card.parentElement){
        const status=[...card.querySelectorAll('span,div,p')].some(el=>el.children.length===0 && /^(found|lost|claimed|recovered|pending|pending claim|already claimed|item claimed)$/i.test((el.textContent||'').trim()));
        const photo=card.querySelector('img') || /\[item photo\]|no (?:item )?photo/i.test(card.textContent||'');
        if(status && photo && card.querySelectorAll('button').length<=9){found=true;break;}
      }
      if(!found)continue;
      // Page signal or a Lost & Found-specific action/status in the item card.
      const specific=[...card.querySelectorAll('button')].some(x=>/^(edit report|delete report|record recovery|claim item|cancel claim)$/.test(norm(x.textContent))) || /\b(item claimed|already claimed)\b/i.test(card.textContent||'');
      if(!heading && !nav && !specific)continue;
      keep.add(b);
      if(!original.has(b))original.set(b,{'aria-label':b.getAttribute('aria-label'),'title':b.getAttribute('title')});
      if(!b.hasAttribute('aria-label'))b.setAttribute('aria-label',(b.textContent||'').trim());
      if(!b.hasAttribute('title'))b.setAttribute('title',(b.textContent||'').trim());
      if(b.getAttribute(tag)!==action[1])b.setAttribute(tag,action[1]);
      if(b.getAttribute('data-qp-lf-short')!==action[0])b.setAttribute('data-qp-lf-short',action[0]);
    }
  }
  // QP_CLAIMED_COMPACT_V1
  const claimedBars=new Set(), claimedViews=new Set();
  for(const b of keep){
    if(b.getAttribute(tag)!=='eye')continue;
    let card=b.parentElement;
    for(let i=0;card && i<7;i++,card=card.parentElement){
      if(card.matches('main,.qrpass-main,[data-qrpass-role]'))break;
      if(card.querySelectorAll('button['+tag+']').length!==1)break;
      const leaves=[...card.querySelectorAll('span,div,p')].filter(e=>e.children.length===0);
      const badge=leaves.find(e=>norm(e.textContent)==='claimed');
      const bar=leaves.find(e=>norm(e.textContent)==='item claimed');
      if(!badge||!bar||!card.querySelector('img'))continue;
      if(bar.closest('button,[role="button"],[role="dialog"],form'))break;
      claimedBars.add(bar); claimedViews.add(b);break;
    }
  }
  for(const e of document.querySelectorAll('[data-qp-claimed-bar]'))if(!claimedBars.has(e))e.removeAttribute('data-qp-claimed-bar');
  for(const e of document.querySelectorAll('[data-qp-claimed-view]'))if(!claimedViews.has(e)){e.removeAttribute('data-qp-claimed-view');e.setAttribute('data-qp-lf-short','View');}
  for(const e of claimedBars)e.setAttribute('data-qp-claimed-bar','');
  for(const e of claimedViews){e.setAttribute('data-qp-claimed-view','');e.setAttribute('data-qp-lf-short','View Details');}
  for(const b of document.querySelectorAll('['+tag+']'))if(!keep.has(b))restore(b);
  for(const b of keep){
    const p=b.parentElement;
    if(p && p.children.length && [...p.children].every(x=>x.tagName==='BUTTON' && keep.has(x))){groups.add(p);if(!p.hasAttribute(group))p.setAttribute(group,'');}
  }
  for(const p of document.querySelectorAll('['+group+']'))if(!groups.has(p))p.removeAttribute(group);
}
let queued=false;
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;update();});}
function boot(){schedule();new MutationObserver(schedule).observe(document.getElementById('root')||document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-qrpass-role','aria-current','aria-selected']});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
