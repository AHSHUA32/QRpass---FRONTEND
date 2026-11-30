/* QRPASS_GLOBAL_MODAL_CLOSE_UNIFORM_V2 */
const QRPASS_MODAL_FIX_FLAG = '__QRPASS_MODAL_CLOSE_UNIFORM_V2__';

function qrpassTextOf(el: Element | null): string {
  if (!el) return '';
  return ((el.textContent || '') + ' ' + (((el as HTMLElement).getAttribute?.('aria-label')) || '')).replace(/\s+/g, ' ').trim();
}

function qrpassLowerTextOf(el: Element | null): string {
  return qrpassTextOf(el).toLowerCase();
}

function qrpassInjectModalStyles(): void {
  if (document.getElementById('qrpass-modal-close-uniform-v2-styles')) return;
  const style = document.createElement('style');
  style.id = 'qrpass-modal-close-uniform-v2-styles';
  style.textContent = 
    '.qrpass-modal-close-uniform, .qrpass-modal-close-uniform:focus, .qrpass-modal-close-uniform:hover {' +
    'background:#ffffff !important;' +
    'color:#1f4b8f !important;' +
    'border:1.5px solid #c8d9f2 !important;' +
    'border-radius:18px !important;' +
    'box-shadow:none !important;' +
    'text-decoration:none !important;' +
    'font-weight:600 !important;' +
    'min-height:54px !important;' +
    'padding:0 24px !important;' +
    'line-height:1.2 !important;' +
    'white-space:nowrap !important;' +
    'display:inline-flex !important;' +
    'align-items:center !important;' +
    'justify-content:center !important;' +
    '}' +
    '.qrpass-modal-close-uniform-icon, .qrpass-modal-close-uniform-icon:focus, .qrpass-modal-close-uniform-icon:hover {' +
    'background:#ffffff !important;' +
    'color:#1f4b8f !important;' +
    'border:1.5px solid #c8d9f2 !important;' +
    'border-radius:18px !important;' +
    'box-shadow:none !important;' +
    'text-decoration:none !important;' +
    'font-weight:700 !important;' +
    'width:72px !important;' +
    'height:72px !important;' +
    'min-width:72px !important;' +
    'min-height:72px !important;' +
    'padding:0 !important;' +
    'display:inline-flex !important;' +
    'align-items:center !important;' +
    'justify-content:center !important;' +
    '}' +
    '.qrpass-modal-close-uniform-text {' +
    'min-width:120px !important;' +
    '}' +
    '.qrpass-modal-close-uniform-normal-weight {' +
    'font-weight:400 !important;' +
    '}' +
    '.qrpass-modal-close-uniform-modal [data-qrpass-close-row="true"] {' +
    'display:flex !important;' +
    'justify-content:flex-end !important;' +
    'align-items:center !important;' +
    'gap:12px !important;' +
    '}';
  document.head.appendChild(style);
}

function qrpassIsButtonLike(el: Element): el is HTMLElement {
  return el instanceof HTMLElement && (
    el.tagName === 'BUTTON' ||
    el.getAttribute('role') === 'button' ||
    el.tagName === 'A' ||
    !!el.getAttribute('aria-label')
  );
}

function qrpassFindModalAncestor(el: Element | null): HTMLElement | null {
  let node = el?.parentElement || null;
  while (node && node !== document.body) {
    const text = qrpassLowerTextOf(node);
    const style = window.getComputedStyle(node);
    const looksLikeModal =
      node.getAttribute('role') === 'dialog' ||
      node.getAttribute('aria-modal') === 'true' ||
      style.position === 'fixed' ||
      style.position === 'absolute' ||
      (text.includes('close') && (text.includes('item details') || text.includes('registered item details') || text.includes('manage items') || text.includes('manage system logs') || text.includes('lost & found record') || text.includes('how registration works')));
    if (looksLikeModal) return node;
    node = node.parentElement;
  }
  return el?.parentElement || null;
}

function qrpassApplyOutlineClose(btn: HTMLElement): void {
  btn.classList.add('qrpass-modal-close-uniform', 'qrpass-modal-close-uniform-text');
  btn.style.setProperty('background', '#ffffff', 'important');
  btn.style.setProperty('color', '#1f4b8f', 'important');
  btn.style.setProperty('border', '1.5px solid #c8d9f2', 'important');
  btn.style.setProperty('border-radius', '18px', 'important');
  btn.style.setProperty('box-shadow', 'none', 'important');
  btn.style.setProperty('font-weight', '600', 'important');
  btn.style.setProperty('line-height', '1.2', 'important');
  btn.style.setProperty('white-space', 'nowrap', 'important');
  btn.style.setProperty('display', 'inline-flex', 'important');
  btn.style.setProperty('align-items', 'center', 'important');
  btn.style.setProperty('justify-content', 'center', 'important');
}

function qrpassApplyIconClose(btn: HTMLElement): void {
  btn.classList.add('qrpass-modal-close-uniform-icon');
  btn.style.setProperty('background', '#ffffff', 'important');
  btn.style.setProperty('color', '#1f4b8f', 'important');
  btn.style.setProperty('border', '1.5px solid #c8d9f2', 'important');
  btn.style.setProperty('border-radius', '18px', 'important');
  btn.style.setProperty('box-shadow', 'none', 'important');
  btn.style.setProperty('display', 'inline-flex', 'important');
  btn.style.setProperty('align-items', 'center', 'important');
  btn.style.setProperty('justify-content', 'center', 'important');
}

function qrpassSetTextClose(btn: HTMLElement): void {
  if (!btn.dataset.qrpassCloseTextConverted) {
    btn.dataset.qrpassCloseTextConverted = 'true';
    btn.innerHTML = 'Close';
  }
  qrpassApplyOutlineClose(btn);
}

function qrpassShouldBecomeTextClose(modalText: string): boolean {
  return modalText.includes('lost & found record');
}

function qrpassStyleCloseButtons(): void {
  const all = Array.from(document.querySelectorAll('button, [role="button"], a, div'));
  all.forEach((node) => {
    if (!qrpassIsButtonLike(node)) return;
    const btn = node as HTMLElement;
    const modal = qrpassFindModalAncestor(btn);
    if (!modal) return;
    modal.classList.add('qrpass-modal-close-uniform-modal');
    const modalText = qrpassLowerTextOf(modal);
    const label = qrpassLowerTextOf(btn);
    const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
    const compactLabel = label.replace(/\s+/g, '');

    const isCloseText = label === 'close';
    const isCloseIcon = ['×', '✕', '✖', 'x'].includes(compactLabel) || aria === 'close';

    if (isCloseText) {
      qrpassApplyOutlineClose(btn);
    } else if (isCloseIcon) {
      if (qrpassShouldBecomeTextClose(modalText)) {
        qrpassSetTextClose(btn);
      } else {
        qrpassApplyIconClose(btn);
      }
    }
  });
}

function qrpassFixRegisteredItemDetailWeights(): void {
  const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6, div, span')).filter((el) => qrpassTextOf(el) === 'Registered Item Details');
  headings.forEach((heading) => {
    const modal = qrpassFindModalAncestor(heading);
    if (!modal) return;

    const labels = ['OWNER', 'ITEM NAME'];
    labels.forEach((target) => {
      const candidates = Array.from(modal.querySelectorAll('div, span, p, strong, h1, h2, h3, h4, h5, h6')).filter((el) => qrpassTextOf(el).toUpperCase() === target);
      candidates.forEach((labelEl) => {
        const parent = labelEl.parentElement;
        if (!parent) return;
        const siblings = Array.from(parent.children).filter((child) => child !== labelEl && qrpassTextOf(child).trim().length > 0);
        const next = siblings[0] as HTMLElement | undefined;
        if (next) {
          next.classList.add('qrpass-modal-close-uniform-normal-weight');
          next.style.setProperty('font-weight', '400', 'important');
        }
      });
    });
  });
}

function qrpassRunModalUniformFix(): void {
  qrpassInjectModalStyles();
  qrpassStyleCloseButtons();
  qrpassFixRegisteredItemDetailWeights();
}

function qrpassInstallModalUniformFix(): void {
  const win = window as typeof window & Record<string, unknown>;
  if (win[QRPASS_MODAL_FIX_FLAG]) return;
  win[QRPASS_MODAL_FIX_FLAG] = true;

  const run = () => window.requestAnimationFrame(() => qrpassRunModalUniformFix());

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }

  const observer = new MutationObserver(run);
  observer.observe(document.body, { childList: true, subtree: true, attributes: true });

  window.addEventListener('load', run);
  window.addEventListener('resize', run);
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  qrpassInstallModalUniformFix();
}
