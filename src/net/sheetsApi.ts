import { config, phyla, animals } from '../core/data';
import { S } from '../core/state';
import { firstTryRates, stars, rankName, bossScore, tricksMissed } from '../systems/Progress';

/** ส่งคะแนนเข้า Google Sheets ผ่าน Apps Script Web App (มีคิวสำรองเมื่อเน็ตหลุด) */
const QKEY = 'pq_queue';
export const sheetsOn = () => !!config.sheetsEndpoint && !config.sheetsEndpoint.includes('XXXX');

export function buildPayload(kind: 'progress' | 'final') {
  const rates = firstTryRates();
  return {
    type: 'score', kind, sessionId: S.sessionId, roomCode: S.player.room, cls: S.player.cls, no: S.player.no, nick: S.player.nick,
    totalXP: S.xp, stars: stars(), rank: rankName(), collected: Object.keys(S.scanned).length,
    phyla: phyla.map(p => p.id), firstTryRates: phyla.map(p => rates[p.id] ?? ''),
    bossScore: `${bossScore()}/${S.boss.order.length || '-'}`, bossErrors: S.boss.items.filter(i => !i.correct).map(i => `${i.id}@${i.errorNode ?? '?'}`),
    tricksMissed: tricksMissed(), timeUsedSec: Math.round(S.elapsed), phase: S.phase,
    classified: Object.keys(S.classified).length, totalAnimals: animals.length,
  };
}
function queue(): any[] { try { return JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch { return []; } }
function setQueue(q: any[]) { localStorage.setItem(QKEY, JSON.stringify(q.slice(-20))); }

export async function sendScore(kind: 'progress' | 'final'): Promise<'ok' | 'queued' | 'off'> {
  const p = buildPayload(kind);
  saveLocalBoard(p);
  if (!sheetsOn()) return 'off';
  // ใหม่แทนที่ของเก่าของ session เดียวกัน
  setQueue([...queue().filter(x => x.sessionId !== p.sessionId), p]);
  return (await flush()) ? 'ok' : 'queued';
}
export async function flush(): Promise<boolean> {
  if (!sheetsOn()) return false;
  const q = queue(); if (!q.length) return true;
  const left: any[] = [];
  for (const p of q) {
    try {
      // ไม่ใส่ Content-Type: application/json เพื่อเลี่ยง CORS preflight ของ Apps Script
      await fetch(config.sheetsEndpoint, { method: 'POST', body: JSON.stringify(p), mode: 'no-cors' });
    } catch { left.push(p); }
  }
  setQueue(left); return left.length === 0;
}
setInterval(() => { if (navigator.onLine) flush(); }, 20000);
addEventListener('online', () => flush());

function saveLocalBoard(p: ReturnType<typeof buildPayload>) {
  const k = 'pq_local_lb_' + (p.roomCode || 'LOCAL');
  let rows: any[] = []; try { rows = JSON.parse(localStorage.getItem(k) || '[]'); } catch { /* */ }
  rows = rows.filter(r => r.sessionId !== p.sessionId); rows.push({ sessionId: p.sessionId, nick: p.nick, xp: p.totalXP, stars: p.stars });
  localStorage.setItem(k, JSON.stringify(rows));
}
export async function leaderboard(room: string): Promise<{ nick: string; xp: number; stars: number }[]> {
  if (sheetsOn() && room) {
    try { const r = await fetch(`${config.sheetsEndpoint}?room=${encodeURIComponent(room)}`); if (r.ok) return await r.json(); } catch { /* ใช้ข้อมูลในเครื่อง */ }
  }
  let rows: any[] = []; try { rows = JSON.parse(localStorage.getItem('pq_local_lb_' + (room || 'LOCAL')) || '[]'); } catch { /* */ }
  return rows.sort((a, b) => b.xp - a.xp).slice(0, 10);
}
/** คำสั่งจากครู (start / boss / pause / resume) */
export async function pollControl(room: string): Promise<{ cmd: string; at: number } | null> {
  if (!sheetsOn() || !room) return null;
  try { const r = await fetch(`${config.sheetsEndpoint}?room=${encodeURIComponent(room)}&control=1`); if (r.ok) return await r.json(); } catch { /* */ }
  return null;
}
