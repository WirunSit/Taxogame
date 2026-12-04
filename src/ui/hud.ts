import { speak } from '../core/audio';

export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
export function h(tag: string, cls = '', html = ''): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
export const fmtTime = (s: number) => { s = Math.max(0, Math.ceil(s)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

let zeoTimer = 0; let lastZeo = '';
export const hud = {
  show(on: boolean) { $('#hud').classList.toggle('hidden', !on); },
  xp(n: number) { $('#xp').textContent = `🏅 ${n.toLocaleString()} XP`; },
  combo(m: number) { const e = $('#combo'); e.textContent = m > 1 ? `🔥 x${m}` : ''; e.classList.toggle('on', m > 1); },
  zone(name: string) { $('#zoneName').textContent = name; },
  mission(title: string, prog: string) { $('#mission .m-title').textContent = title; $('#mission .m-prog').textContent = prog; },
  timer(sec: number | null, paused = false) {
    const e = $('#timer'); if (sec === null) { e.textContent = ''; return; }
    e.textContent = `${paused ? '⏸️' : '⏱️'} ${fmtTime(sec)}`; e.classList.toggle('warn', sec <= 60);
  },
  prompt(text: string | null, progress = -1) {
    const e = $('#prompt'); if (!text) { e.classList.remove('on'); return; }
    e.classList.add('on'); (e.querySelector('span') as HTMLElement).textContent = text;
    const r = e.querySelector('.ring') as HTMLElement; r.style.display = progress >= 0 ? '' : 'none';
    r.style.background = `conic-gradient(#30E0F0 ${progress * 360}deg, rgba(255,255,255,0.15) 0)`;
  },
  air(frac: number | null) {
    const e = $('#air'); e.classList.toggle('on', frac !== null);
    if (frac !== null) { (e.querySelector('i') as HTMLElement).style.width = `${Math.max(0, frac) * 100}%`; e.classList.toggle('low', frac < 0.25); }
  },
  zeo(text: string, ms = 5000, voice = true) {
    const e = $('#zeo'); (e.querySelector('.zeo-text') as HTMLElement).textContent = text; e.classList.add('on');
    clearTimeout(zeoTimer); zeoTimer = window.setTimeout(() => e.classList.remove('on'), ms);
    if (voice && text !== lastZeo) speak(text); lastZeo = text;
  },
  toast(text: string, kind: 'xp' | 'good' | 'info' | 'gold' | 'bad' = 'info') {
    const t = h('div', 'toast ' + kind, text); $('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3200);
  },
  banner(big: string, small = '') {
    const b = $('#banner'); b.innerHTML = `<div class="b1">${big}</div><div class="b2">${small}</div>`; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  },
  keys(text: string) { $('#keys').innerHTML = text; },
};

/** หน้าต่าง overlay ทั่วไป */
export function openScreen(id: string, html: string, cls = ''): HTMLElement {
  closeScreen(id);
  const s = h('div', 'screen ' + cls); s.id = id; s.innerHTML = html; $('#screens').appendChild(s);
  return s;
}
export function closeScreen(id: string) { document.getElementById(id)?.remove(); }
export function anyScreen() { return $('#screens').children.length > 0; }

export function modal(html: string, buttons: { label: string; cls?: string; onClick?: () => void }[] = [{ label: 'ปิด' }]) {
  const s = openScreen('modal', `<div class="card modal-card">${html}<div class="row btns"></div></div>`, 'dim');
  const row = s.querySelector('.btns')!;
  buttons.forEach(b => { const btn = h('button', 'btn ' + (b.cls ?? ''), b.label); btn.onclick = () => { closeScreen('modal'); b.onClick?.(); }; row.appendChild(btn); });
  return s;
}
