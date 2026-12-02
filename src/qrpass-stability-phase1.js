// QRPass stability phase 1: browser connectivity only.
function bootQrpassConnectionV1(){
  if(document.querySelector('[data-qp-connection-v1]'))return;
  const el=document.createElement('div');el.dataset.qpConnectionV1='true';el.setAttribute('role','status');el.setAttribute('aria-live','polite');el.hidden=true;
  document.body.appendChild(el);let timer;
  function show(online){clearTimeout(timer);el.hidden=false;el.dataset.state=online?'online':'offline';el.textContent='';
    const title=document.createElement('strong');title.textContent=online?'Connection restored':'Connection lost';
    const detail=document.createElement('span');detail.textContent=online?'You are back online.':'Please check your internet connection.';el.append(title,detail);
    if(online)timer=setTimeout(()=>{el.hidden=true;},4500);
  }
  window.addEventListener('offline',()=>show(false));window.addEventListener('online',()=>show(true));if(!navigator.onLine)show(false);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bootQrpassConnectionV1,{once:true});else bootQrpassConnectionV1();
