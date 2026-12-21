/* Statistikat e vizitave (Vercel Web Analytics): anonime, pa cookies.
   Faqja përdor lidhje me # (p.sh. /#njoftime), prandaj çdo faqe e dërgojmë vetë si /njoftime. */
import { inject, pageview } from '@vercel/analytics';

const ON = /(^|\.)ferizaj\.digital$|\.vercel\.app$/.test(location.hostname);
/* faqet me emra personash ose lagjesh grupohen, që të mos dërgohen emra */
const route = () => {
  const seg = location.hash.replace(/^#\/?/, '').split(/[?&]/)[0].split('/').filter(Boolean);
  if (!seg.length) return '/';
  return '/' + seg[0] + (seg.length > 1 ? '/[id]' : '');
};

export function startAnalytics() {
  if (!ON) return;
  inject({ mode: 'production', disableAutoTrack: true, beforeSend: e => ({ ...e, url: e.url.split('#')[0] }) });
  let last = '';
  const send = () => { const r = route(); if (r === last) return; last = r; pageview({ route: r, path: r }); };
  send();
  addEventListener('hashchange', send);
}
