/* QRPass login keyboard and compact feedback v1 */
(() => {
  const selector = '.qrpass-login-card .qrpass-login-form';
  let previousForm, previousError = '', wasDisabled = false, attempted = false;
  function parts() {
    const form = document.querySelector(selector);
    if (!form) return null;
    const id = form.querySelector('input[autocomplete="username"], input[placeholder="Enter your ID number"]');
    const password = form.querySelector('input[autocomplete="current-password"], input[placeholder="Enter your password"]');
    const button = form.querySelector('button[type="submit"]');
    if (!id || !password || !button) return null;
    const error = Array.from(form.children).find(el => /invalid credentials|login locked|attempts? left|too many.*attempt|incorrect password/i.test(el.textContent || '') && !el.contains(button));
    return {form,id,password,button,error};
  }
  const disabled = el => el.disabled || el.getAttribute('aria-disabled') === 'true';
  function sync() {
    const p = parts();
    if (!p) { previousForm = null; attempted = false; previousError = ''; wasDisabled = false; return; }
    const {form,password,button,error} = p;
    if (previousForm !== form) { previousForm = form; previousError = ''; wasDisabled = false; attempted = false; }
    if (error) {
      error.classList.add('qrpass-compact-login-error');
      if (error.previousElementSibling) error.previousElementSibling.classList.add('qrpass-before-login-error');
    }
    const message = error?.textContent || '';
    const busy = disabled(button);
    if (attempted && message && !busy && !disabled(password) && (wasDisabled || message !== previousError)) {
      if (document.activeElement === document.body || form.contains(document.activeElement)) password.focus({preventScroll:true});
      attempted = false;
    }
    previousError = message; wasDisabled = busy;
  }
  document.addEventListener('click', event => {
    const p = parts();
    if (p && p.button.contains(event.target) && !disabled(p.button)) attempted = true;
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const p = parts();
    if (!p) return;
    if (event.target === p.id) { event.preventDefault(); event.stopPropagation(); if (!disabled(p.password)) p.password.focus(); return; }
    if (event.target !== p.password && !(event.target === document.body && attempted)) return;
    event.preventDefault(); event.stopPropagation();
    if (event.repeat || disabled(p.button) || disabled(p.password)) return;
    attempted = true;
    p.button.click();
  }, true);
  const observer = new MutationObserver(sync);
  observer.observe(document.documentElement, {subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','aria-disabled']});
  sync();
})();
