import { S, type ClassRec } from '../core/state';
import { animals, animalById, phyla, missions, minFor, fullFor, config, corePhyla, isTrick, isRare, isMicro, modeCfg, symmetryOf } from '../core/data';
import { bus } from '../core/events';
import type { Animal } from '../core/types';

/** คะแนนตามหัวข้อ 8.1 */
export const XP = {
  scan: 100, scanRare: 200, scanTrick: 150,
  full0: 300, full1: 200, full2: 100,
  fastOk: 450, fastReasonWrong: 150,
  phylumMin: 300, phylumFull: 500,
  boss: 500, bossAll: 1000, hint: -30,
};

export function addXP(n: number, why: string) {
  S.xp = Math.max(0, S.xp + n);
  bus.emit('xp', n, why);
}
export function comboMult() { return S.combo >= 5 ? 2 : S.combo >= 3 ? 1.5 : 1; }

export function recordScan(a: Animal, opts: { rain: boolean; careful: boolean }) {
  if (S.scanned[a.id]) return false;
  S.scanned[a.id] = { rain: opts.rain, careful: opts.careful };
  const xp = isRare(a) ? XP.scanRare : isTrick(a) ? XP.scanTrick : XP.scan;
  addXP(xp, `สแกน ${displayName(a)}`);
  if (opts.careful) S.careful++;
  bus.emit('scanned', a);
  checkSide(); checkAchievements();
  return true;
}

/** บันทึกผลการจำแนก + คำนวณคะแนน/คอมโบ */
export function recordClassify(a: Animal, rec: Omit<ClassRec, 'xp'>) {
  let base: number;
  if (rec.method === 'fast') base = rec.reasonOk ? XP.fastOk : XP.fastReasonWrong;
  else base = rec.wrongs === 0 ? XP.full0 : rec.wrongs === 1 ? XP.full1 : XP.full2;
  let mult = 1;
  if (rec.method === 'backup') { base = Math.round(base / 2); S.combo = 0; }
  else if (rec.first) { mult = comboMult(); S.combo++; if (S.combo === 3 || S.combo === 5) bus.emit('combo', comboMult()); }
  else S.combo = 0;
  const xp = Math.round(base * mult);
  S.classified[a.id] = { ...rec, xp };
  if (rec.method === 'backup') S.backups.push(a.id);
  addXP(xp, `จำแนก ${a.th}${mult > 1 ? ` (คอมโบ x${mult})` : ''}`);
  checkPhylum(a.phylum);
  checkSide(); checkAchievements();
  bus.emit('classified', a);
}

export function classifiedCount(ph: string) { return Object.keys(S.classified).filter(id => animalById[id]?.phylum === ph).length; }
function checkPhylum(ph: string) {
  const n = classifiedCount(ph);
  const min = Math.max(1, minFor(ph));
  if (n >= min && !S.medals.includes(ph)) { S.medals.push(ph); addXP(XP.phylumMin, `🏅 เหรียญไฟลัม ${ph}`); bus.emit('medal', ph); }
  const fullN = animals.filter(a => a.phylum === ph && S.classified[a.id] && S.classified[a.id].method !== 'backup').length;
  if (fullN >= fullFor(ph) && !S.gold.includes(ph)) { S.gold.push(ph); addXP(XP.phylumFull, `🌟 ครบชุด ${ph}`); bus.emit('gold', ph); }
}

/** ภารกิจรอง */
export function sideProgress(q: typeof missions.side[number]): [number, number] {
  const c = q.cond;
  switch (c.type) {
    case 'classify': { const ids = (c.ids as string[]).filter(i => animalById[i]); return [ids.filter(i => S.classified[i]).length, ids.length]; }
    case 'scan': { const ids = (c.ids as string[]).filter(i => animalById[i]); return [ids.filter(i => S.scanned[i]).length, ids.length]; }
    case 'rainScan': return [(c.ids as string[]).filter(i => S.scanned[i]?.rain).length, c.ids.length];
    case 'tool': return [Math.min(c.count, S.radialSym.length), c.count];
    case 'careful': return [Math.min(c.count, S.careful), c.count];
  }
  return [0, 1];
}
export function checkSide() {
  for (const q of missions.side) {
    if (S.sideDone[q.id] !== undefined) continue;
    const [a, b] = sideProgress(q);
    if (a >= b) {
      let xp = q.xp;
      // จำแนกถูกครั้งแรกทั้งหมดได้เต็ม ไม่งั้นได้ครึ่งเดียว
      if (q.cond.type === 'classify' && (q.cond.ids as string[]).some(i => S.classified[i] && !S.classified[i].first)) xp = Math.round(xp / 2);
      S.sideDone[q.id] = xp; addXP(xp, `ภารกิจรอง: ${q.title}`); bus.emit('side', q, xp);
    }
  }
}

export function useTool(tool: string, a: { id: string; path: string[]; phylum: string }) {
  if (tool === 'symmetry' && symmetryOf(a.path, a.phylum) === 'radial' && !S.radialSym.includes(a.id)) { S.radialSym.push(a.id); checkSide(); }
}

export function unlock(id: string) {
  if (S.achievements.includes(id)) return;
  S.achievements.push(id); bus.emit('achievement', missions.achievements.find(x => x.id === id));
}
export function checkAchievements() {
  if (S.scanned['A3']?.rain) unlock('rain');
  if (animals.filter(a => isTrick(a) && S.classified[a.id]?.first).length >= 5) unlock('trick');
  const micro = animals.filter(isMicro); if (micro.length && micro.every(a => S.scanned[a.id])) unlock('hawk');
  if (phyla.every(p => S.gold.includes(p.id))) unlock('gold');
}

/** อัตราตอบถูกครั้งแรกรายไฟลัม (0–100) หรือ null ถ้ายังไม่เคยจำแนก */
export function firstTryRates(): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const p of phyla) {
    const recs = Object.entries(S.classified).filter(([id]) => animalById[id]?.phylum === p.id).map(([, r]) => r);
    out[p.id] = recs.length ? Math.round(100 * recs.filter(r => r.first).length / recs.length) : null;
  }
  return out;
}
export function overallFirstTry() {
  const recs = Object.values(S.classified); return recs.length ? Math.round(100 * recs.filter(r => r.first).length / recs.length) : 0;
}
export function tricksMissed() { return animals.filter(a => isTrick(a) && S.classified[a.id] && !S.classified[a.id].first).map(a => a.id); }
export function bossScore() { return S.boss.items.filter(i => i.correct).length; }
export function stars() {
  const allPhyla = corePhyla().every(p => classifiedCount(p.id) >= minFor(p.id));
  const n = modeCfg().bossCount; const b = bossScore();
  let s = 0;
  if (allPhyla) s = 1;
  if (s === 1 && b >= Math.ceil(n * 2 / 3)) s = 2;
  if (s === 2 && b === n && S.gold.length >= 5) s = 3;
  return s;
}
export function rankIndex() { let r = 0; config.ranks.forEach((v, i) => { if (S.xp >= v) r = i; }); return r; }
export function rankName() { return config.rankNames[rankIndex()]; }
export function displayName(a: Animal) { return a.fakeName && !S.classified[a.id] ? `🃏 ${a.fakeName}` : a.th; }
export function zoneCollected(zone: string) { return animals.filter(a => a.zone === zone && S.scanned[a.id]).length; }
export function zoneMicro(zone: string) { return animals.filter(a => a.zone === zone && isMicro(a) && S.scanned[a.id]).length; }
export function unclassified() { return animals.filter(a => S.scanned[a.id] && !S.classified[a.id]); }
/** ตัวอย่างสำรองจากพิพิธภัณฑ์สำหรับไฟลัมที่ยังไม่ถึงขั้นต่ำ */
export function backupNeeds(): Animal[] {
  const out: Animal[] = [];
  for (const p of corePhyla()) {
    const have = classifiedCount(p.id) + unclassified().filter(a => a.phylum === p.id).length;
    let need = minFor(p.id) - have;
    if (need <= 0) continue;
    for (const a of animals.filter(x => x.phylum === p.id && !S.scanned[x.id] && !S.classified[x.id])) { if (need-- <= 0) break; out.push(a); }
  }
  return out;
}
