/* QRpass: remove duplicate modal header dismiss controls only. */
(() => {
  const marker = 'data-qrpass-duplicate-modal-close';
  const semantic = '[role="dialog"],[role="alertdialog"],[data-slot="dialog-content"]';
  const overlays = '.fixed.inset-0,[data-qrpass-manage-logs-overlay],[data-qrpass-mobile-qr-overlay]';
  const style = document.createElement('style');
  style.textContent = `html body button[${marker}="true"] { display:none !important; }`;
  document.head.appendChild(style);
  const label = b => (b.textContent || '').replace(/\s+/g,' ').trim();
  const visible = b => b.getClientRects().length > 0 && getComputedStyle(b).visibility !== 'hidden';
  function panelFor(el) {
    const dialog = el.closest(semantic);
    const overlay = el.closest(overlays);
    if (dialog && (!overlay || overlay.contains(dialog))) return dialog;
    if (!overlay || overlay === el) return null;
    let panel = el;
    while (panel.parentElement && panel.parentElement !== overlay) panel = panel.parentElement;
    return panel.parentElement === overlay && panel.querySelector('h1,h2,h3,h4,[data-slot="dialog-title"]') ? panel : null;
  }
  function update() {
    const keep = new Set();
    for (const b of document.querySelectorAll('button')) {
      if (!b.querySelector('svg.lucide-x,svg.lucide-x-icon')) continue;
      if (!/^(?:close(?:\s+.*)?|cancel)?$/i.test(label(b))) continue;
      const name = (b.getAttribute('aria-label') || b.title || label(b)).trim();
      if (name && !/^(close|cancel)(\b|$)/i.test(name)) continue;
      const panel = panelFor(b);
      if (!panel) continue;
      const heading = [...panel.querySelectorAll('h1,h2,h3,h4,[data-slot="dialog-title"]')].find(h => panelFor(h) === panel);
      if (!heading) continue;
      // Only a close icon in the heading row, or the shared absolute-positioned Radix close.
      let header = b.parentElement;
      while (header && header !== panel && !header.contains(heading)) header = header.parentElement;
      const absoluteClose = b.parentElement === panel && getComputedStyle(b).position === 'absolute';
      if ((!header || header === panel) && !absoluteClose) continue;
      if (!absoluteClose && header.querySelector('input,textarea,select')) continue;
      const buttons = [...panel.querySelectorAll('button')].filter(x => panelFor(x) === panel);
      const footer = buttons.find(x => x !== b && /^(Close|Cancel)$/i.test(label(x)) && !x.disabled && x.getAttribute('aria-disabled') !== 'true' && visible(x) && (heading.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) && (absoluteClose || !header.contains(x)));
      if (!footer) continue;
      // A footer must follow the form fields and the heading, not be an inline cancel action.
      const fields = [...panel.querySelectorAll('input:not([type="hidden"]),textarea,select')].filter(x => panelFor(x) === panel && visible(x));
      if (fields.some(x => footer.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      const later = buttons.filter(x => x !== b && visible(x) && (footer.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (later.some(x => x.parentElement !== footer.parentElement && !footer.parentElement.contains(x))) continue;
      keep.add(b);
      if (document.activeElement === b) footer.focus({preventScroll:true});
    }
    document.querySelectorAll(`[${marker}]`).forEach(b => {if (!keep.has(b)) b.removeAttribute(marker);});
    keep.forEach(b => {if (!b.hasAttribute(marker)) b.setAttribute(marker,'true');});
  }
  let frame = 0;
  const schedule = () => { if (!frame) frame = requestAnimationFrame(() => {frame = 0; update();}); };
  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','aria-disabled','data-state','hidden']});
  window.addEventListener('resize',schedule);
  schedule();
})();
