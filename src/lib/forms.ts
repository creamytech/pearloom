/**
 * What a form says when something is missing. Ours, in our words and our type,
 * instead of the browser's bubble. Fields say what they need with data-need
 * (the sentence to show), data-kind="email" and data-min.
 */
const line = (el: HTMLElement): HTMLElement => {
  const box = el.closest('.f,.field') ?? el.parentElement!; let out = box.querySelector<HTMLElement>(':scope > .err');
  if (!out) { out = document.createElement('small'); out.className = 'err'; out.id = `${el.id || el.getAttribute('name')}-err`; box.append(out); }
  return out;
};
export function mark(el: HTMLElement, say: string) {
  const out = line(el); out.textContent = say; out.hidden = !say; el.toggleAttribute('data-wrong', !!say);
  if (!say) { el.removeAttribute('aria-invalid'); return; }
  el.setAttribute('aria-invalid', 'true'); if (out.id) el.setAttribute('aria-errormessage', out.id);
  el.addEventListener('input', () => mark(el, ''), { once: true });
}
export const looksLikeEmail = (v: string) => /^\S+@\S+\.\S{2,}$/.test(v.trim());
/** True when everything is filled in. Otherwise it says what isn't, and goes to the first one. */
export function check(form: HTMLElement): boolean {
  let first: HTMLElement | null = null;
  for (const el of form.querySelectorAll<HTMLInputElement>('[data-need],[data-kind],[data-min]')) {
    if (el.closest('[hidden]') || !el.getClientRects().length) continue;
    const v = (el.value ?? '').trim(), min = Number(el.dataset.min ?? 0);
    const say = el.dataset.need !== undefined && !v ? el.dataset.need || 'This one is needed.' : v && el.dataset.kind === 'email' && !looksLikeEmail(v) ? 'That doesn’t look like an email address.' : v && v.length < min ? `Use at least ${min} characters.` : '';
    mark(el, say); if (say) first ??= el;
  }
  first?.focus(); return !first;
}
