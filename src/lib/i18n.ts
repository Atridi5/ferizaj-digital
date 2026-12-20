import { EN, RX } from './i18n-en';
import { store } from './util';

export type Lang = 'sq' | 'en';
export const getLang = (): Lang => (store.get<string>('fd-lang', 'sq') === 'en' ? 'en' : 'sq');
export const setLang = (l: Lang) => { store.set('fd-lang', l); location.reload(); };

/* Përmbajtja e shkruar nga qytetarët nuk përkthehet. */
const USER = '[data-notr],.msg,.cmt .bub p,.aim,.coupon b,.menu pre,code,script,style';
const ATTR = ['placeholder', 'aria-label', 'title', 'alt'];

const tr = (s: string): string | null => {
  const t = s.trim(); if (!t || !/[a-zëçA-ZËÇ]/.test(t)) return null;
  let r: string | undefined = EN[t];
  if (r === undefined) {
    const m1 = t.match(/^(.+) · Ferizaj Digital$/);
    if (m1 && EN[m1[1]]) r = `${EN[m1[1]]} · Ferizaj Digital`;
    else if (t === 'Ferizaj Digital · Portali qytetar i Ferizajt') r = 'Ferizaj Digital · The citizen portal of Ferizaj';
    else for (const [re, f] of RX) { const m = t.match(re); if (m) { r = f(...m); break; } }
  }
  if (r === undefined || r === t) return null;
  return (s.match(/^\s*/)![0]) + r + (s.match(/\s*$/)![0]);
};
const text = (n: Node) => {
  const p = n.parentElement; if (!p || p.closest(USER)) return;
  const v = n.nodeValue || '', o = tr(v); if (o !== null && o !== v) n.nodeValue = o;
};
const attrs = (e: Element) => {
  if (e.parentElement?.closest('[data-notr],.msg,.aim')) return;
  for (const a of ATTR) { const v = e.getAttribute(a); if (v) { const o = tr(v); if (o !== null && o !== v) e.setAttribute(a, o); } }
};
const walk = (root: Node) => {
  if (root.nodeType === 3) return text(root);
  if (root.nodeType !== 1) return;
  attrs(root as Element);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let c: Node | null;
  while ((c = w.nextNode())) { if (c.nodeType === 3) text(c); else attrs(c as Element); }
};

/** Nis përkthimin automatik të ndërfaqes kur gjuha është anglisht. */
export function startI18n() {
  if (getLang() !== 'en') return;
  document.documentElement.lang = 'en';
  walk(document.documentElement);
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'characterData') text(m.target);
      else if (m.type === 'attributes') attrs(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
}
