import { S } from '../core/state';
import { animals, animalById, phylumById, phyla, missions, config, modeCfg, isTrick, mysteries, minFor } from '../core/data';
import { openScreen, closeScreen, h, esc, fmtTime } from './hud';
import { viewer } from './Viewer';
import { displayName, sideProgress, firstTryRates, overallFirstTry, tricksMissed, bossScore, stars, rankName, classifiedCount, zoneCollected, rankIndex } from '../systems/Progress';
import { sfx } from '../core/audio';
import { settings, saveSettings } from '../core/settings';
import { LOOKS } from '../player/Avatar';
import { bindGlossary, glossify } from '../lab/KeyPanel';

const ZN: Record<string, string> = { A: '🌳 ป่าดิบชื้น', B: '🏞️ ลำธารและบึง', C: '🐠 แนวปะการัง' };
const rar = (a: typeof animals[number]) => isTrick(a) ? 'trick' : a.tags.includes('rare') || a.tags.includes('bonus') ? 'rare' : '';

/** สมุดสนาม (Tab) */
export function openFieldBook(onClose: () => void) {
  const scanned = animals.filter(a => S.scanned[a.id]).length;
  const s = openScreen('book', `<div class="card book"><header><h2>📓 สมุดสนาม</h2><span>สแกนแล้ว ${scanned}/${animals.length} • จำแนกแล้ว ${Object.keys(S.classified).length}</span><button class="btn x">ปิด [Tab]</button></header>
    <div class="book-body"><div class="book-grid">${['A', 'B', 'C'].map(z => `<h4>${ZN[z]} <small>${zoneCollected(z)}/${animals.filter(a => a.zone === z).length}</small></h4><div class="cards">${animals.filter(a => a.zone === z).map(a => {
      const sc = S.scanned[a.id], cl = S.classified[a.id]; const p = phylumById[a.phylum];
      return `<button class="bcard ${sc ? 'got' : ''} ${rar(a)}" data-id="${a.id}" ${cl ? `style="--c:${p.color}"` : ''}><span class="bn">${sc || cl ? esc(displayName(a)) : '???'}</span><span class="bp">${cl ? `${p.icon} ${p.th}` : sc ? 'ไฟลัม: ???' : a.station ? '🔬 จุลภาค' : ''}</span>${rar(a) === 'rare' ? '<i>⭐</i>' : rar(a) === 'trick' && sc ? '<i>🃏</i>' : ''}</button>`;
    }).join('')}</div>`).join('')}</div><div class="book-detail"><div class="bd-empty">เลือกการ์ดที่สแกนแล้ว<br>เพื่อดูโมเดล 3 มิติ</div></div></div></div>`, 'dim');
  const close = () => { viewer.unmount(); closeScreen('book'); onClose(); };
  (s.querySelector('.x') as HTMLElement).onclick = close;
  s.querySelectorAll<HTMLElement>('.bcard.got').forEach(b => b.onclick = () => {
    sfx.page(); const a = animalById[b.dataset.id!]; const cl = S.classified[a.id]; const p = phylumById[a.phylum];
    const d = s.querySelector('.book-detail') as HTMLElement;
    d.innerHTML = `<div class="vbox small"></div><h3>${esc(displayName(a))}</h3>${cl ? `<div class="en">${a.en}</div>` : ''}
      <div>ไฟลัม: <b>${cl ? `${p.icon} ${p.id} (${p.th})` : '??? — ไปจำแนกที่เต็นท์แล็บ'}</b></div>
      <div class="look">🔍 ${glossify(a.look)}</div>${cl ? `<div class="fact">💡 ${a.fact}</div>` : ''}${a.mag > 1 ? `<small>ภาพขยาย ${a.mag} เท่า</small>` : ''}`;
    bindGlossary(d);
    viewer.mount(d.querySelector('.vbox')!); viewer.show(a.model);
  });
  return close;
}

/** กระดานภารกิจ (Q): ภารกิจหลัก + ภารกิจรองทีละ 3 ข้อตามโซน */
export function openQuests(zone: string, mainTitle: string, mainProg: string, onClose: () => void) {
  const sorted = [...missions.side].sort((a, b) => (S.sideDone[a.id] !== undefined ? 1 : 0) - (S.sideDone[b.id] !== undefined ? 1 : 0) || (a.zone === zone ? -1 : 0) - (b.zone === zone ? -1 : 0));
  const active = sorted.filter(q => S.sideDone[q.id] === undefined).slice(0, 3);
  const done = missions.side.filter(q => S.sideDone[q.id] !== undefined);
  const row = (q: typeof missions.side[number]) => { const [a, b] = sideProgress(q); const fin = S.sideDone[q.id] !== undefined;
    return `<div class="quest ${fin ? 'done' : ''}"><div class="qi">${q.icon}</div><div><b>${q.title}</b> <small>— ${q.giver}</small><br>${q.desc}<div class="qbar"><i style="width:${(a / b) * 100}%"></i></div><small>${fin ? `✅ สำเร็จ +${S.sideDone[q.id]} XP • ${q.learn}` : `${a}/${b} • +${q.xp} XP`}</small></div></div>`; };
  const s = openScreen('quests', `<div class="card quests"><header><h2>🗺️ กระดานภารกิจ</h2><button class="btn x">ปิด [Q]</button></header>
    <div class="quest main"><div class="qi">🎯</div><div><b>ภารกิจหลัก: ${mainTitle}</b><br>${mainProg}</div></div>
    <h4>ภารกิจรอง (เลือกทำได้)</h4>${active.map(row).join('') || '<p>ทำภารกิจรองครบแล้ว เก่งมาก!</p>'}
    ${done.length ? `<h4>สำเร็จแล้ว ${done.length}/${missions.side.length}</h4>${done.map(row).join('')}` : ''}
    <h4>🏅 เหรียญ</h4><div class="ach">${missions.achievements.map(a => `<span class="${S.achievements.includes(a.id) ? 'got' : ''}" title="${a.desc}">${a.icon} ${a.title}</span>`).join('')}</div></div>`, 'dim');
  const close = () => { closeScreen('quests'); onClose(); };
  (s.querySelector('.x') as HTMLElement).onclick = close;
  return close;
}

/** หน้าจอสรุปผล */
export function openSummary(o: { onSend: () => void; onRestart: () => void; sendState: string; leaderboard: { nick: string; xp: number; stars: number }[] }) {
  const st = stars(); const rates = firstTryRates(); const miss = tricksMissed();
  const n = S.boss.order.length;
  const bars = phyla.map(p => { const r = rates[p.id]; return `<div class="bar-row"><span>${p.icon} ${p.th}</span><div class="bar"><i style="width:${r ?? 0}%;background:${p.color}"></i></div><b>${r === null ? '—' : r + '%'}</b></div>`; }).join('');
  const best = phyla.filter(p => (rates[p.id] ?? -1) >= 80).map(p => p.th); const weak = phyla.filter(p => rates[p.id] !== null && rates[p.id]! < 60).map(p => p.th);
  const bossRows = S.boss.items.map(i => { const m = mysteries.find(x => x.id === i.id)!; const p = phylumById[m.phylum]; return `<li>${i.correct ? '✅' : '❌'} ${m.th} → ${p.icon} ${p.th}${!i.correct && i.errorNode ? ` <small>(พลาดที่ ${i.errorNode === 'TIME' ? 'หมดเวลา' : 'ข้อ ' + i.errorNode.slice(1)})</small>` : ''}</li>`; }).join('');
  const s = openScreen('summary', `<div class="card summary">
    <h1>🏆 ภารกิจสำเร็จ!</h1><div class="who">${esc(S.player.nick)} • ${esc(S.player.cls)} เลขที่ ${esc(S.player.no)}</div>
    <div class="stars">${'⭐'.repeat(st)}${'☆'.repeat(3 - st)}</div>
    <div class="big-row"><div><b>${S.xp.toLocaleString()}</b><small>XP</small></div><div><b>${rankName()}</b><small>ยศนักสำรวจ</small></div><div><b>${bossScore()}/${n}</b><small>สัตว์ปริศนา</small></div><div><b>${overallFirstTry()}%</b><small>ตอบถูกครั้งแรก</small></div></div>
    <div class="cols"><div><h3>ไฟลัมที่ถนัด / ต้องทบทวน</h3>${bars}
      <p>${best.length ? `💪 ถนัด: ${best.join(', ')}` : ''}<br>${weak.length ? `📚 ควรทบทวน: ${weak.join(', ')}` : ''}</p></div>
    <div><h3>👾 สัตว์ปริศนา</h3><ul class="boss-list">${bossRows}</ul>
      <h3>🃏 ตัวหลอกที่เธอพลาด</h3>${miss.length ? `<ul>${miss.map(id => { const a = animalById[id]; return `<li><b>${a.fakeName ?? a.th}</b> → ${a.th} เป็น ${phylumById[a.phylum].th}: ${a.fact}</li>`; }).join('')}</ul>` : '<p>ไม่พลาดเลยสักตัว! 🎉</p>'}
      <h3>🏅 เหรียญ</h3><div class="ach">${missions.achievements.map(a => `<span class="${S.achievements.includes(a.id) ? 'got' : ''}">${a.icon} ${a.title}</span>`).join('')}</div></div></div>
    ${config.showLeaderboard ? `<h3>🏆 ตารางอันดับห้อง ${esc(S.player.room)}</h3><ol class="lb">${o.leaderboard.map(r => `<li><span>${esc(r.nick)}</span><span>${'⭐'.repeat(r.stars)} ${r.xp.toLocaleString()}</span></li>`).join('') || '<li>ยังไม่มีข้อมูล</li>'}</ol>` : ''}
    <div class="row btns"><span class="send-state">${o.sendState}</span><button class="btn send">📤 ส่งคะแนนให้ครู</button><button class="btn ghost again">เล่นใหม่</button></div></div>`, 'full summary-bg');
  (s.querySelector('.send') as HTMLElement).onclick = o.onSend;
  (s.querySelector('.again') as HTMLElement).onclick = () => { if (confirm('เริ่มเกมใหม่? ข้อมูลรอบนี้จะถูกล้าง')) o.onRestart(); };
  return s;
}
export function setSendState(t: string) { const e = document.querySelector('#summary .send-state'); if (e) e.textContent = t; }

/** หน้าเข้าเกม */
export function openStart(o: { hasSave: boolean; room: string; onStart: (p: { nick: string; cls: string; no: string; room: string; look: number }) => void; onContinue: () => void }) {
  let look = 0;
  const m = modeCfg();
  const s = openScreen('start', `<div class="start">
    <div class="logo"><div class="l1">🌿 PhylumQuest</div><div class="l2">ภารกิจไขรหัสไฟลัม</div></div>
    <div class="card start-card">
      <div class="grid2">
        <label>รหัสห้อง<input name="room" placeholder="เช่น BIO-541" value="${esc(o.room)}" maxlength="20"></label>
        <label>ชั้น/ห้อง<input name="cls" placeholder="เช่น 5/4" maxlength="10"></label>
        <label>เลขที่<input name="no" placeholder="12" maxlength="4" inputmode="numeric"></label>
        <label>ชื่อเล่น<input name="nick" placeholder="ชื่อเล่น" maxlength="16"></label>
      </div>
      <div class="looks">${LOOKS.map((l, i) => `<button class="look ${i === 0 ? 'sel' : ''}" data-i="${i}" style="--a:${l.shirt};--b:${l.hat}"><span class="lk"></span>${l.name}</button>`).join('')}</div>
      <div class="mode">โหมด${config.mode === 'quick' ? 'เร็ว ~30' : 'มาตรฐาน ~38'} นาที • ขั้นต่ำ ${m.minPerPhylum} ตัว/ไฟลัม • Boss ${m.bossCount} ตัว${config.enableRotifera ? ' • มีไฟลัมโบนัส Rotifera' : ''}</div>
      <div class="row btns">${o.hasSave ? '<button class="btn ghost cont">▶ เล่นต่อจากเดิม</button>' : ''}<button class="btn big go">เริ่มภารกิจ ➜</button></div>
      <div class="err"></div>
    </div>
    <div class="controls-help">⌨️ WASD เดิน • ลากเมาส์หมุนกล้อง • <b>E</b> สแกน/ใช้ • <b>Tab</b> สมุด • <b>Q</b> ภารกิจ • C ย่อตัว • Shift วิ่ง • B กลับฐาน</div>
  </div>`, 'full start-bg');
  s.querySelectorAll<HTMLElement>('.look').forEach(b => b.onclick = () => { look = +b.dataset.i!; s.querySelectorAll('.look').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); sfx.click(); });
  const v = (n: string) => (s.querySelector(`[name=${n}]`) as HTMLInputElement).value.trim();
  (s.querySelector('.go') as HTMLElement).onclick = () => {
    if (!v('nick')) { (s.querySelector('.err') as HTMLElement).textContent = 'กรอกชื่อเล่นก่อนนะ'; return; }
    sfx.click(); o.onStart({ nick: v('nick'), cls: v('cls'), no: v('no'), room: v('room').toUpperCase(), look });
  };
  const c = s.querySelector('.cont') as HTMLElement | null; if (c) c.onclick = () => { sfx.click(); o.onContinue(); };
}

/** ฉากเปิด 30 วินาที (ข้ามได้) */
export function openIntro(onDone: () => void) {
  const slides = [
    ['🌪️', 'พายุใหญ่พัดถล่ม "สถานีวิจัยป่าไทรงาม"', 'ป้ายชื่อและแฟ้มของ "ต้นไม้แห่งชีวิต" ปลิวหายหมด'],
    ['👩‍🔬', 'ดร.ลิน หัวหน้าสถานี ขอความช่วยเหลือ', 'นักสำรวจรุ่นเยาว์ ออกไปในป่า ลำธาร และแนวปะการัง'],
    ['📸', 'สแกนสัตว์ด้วยกล้องสแกนชีวภาพ', 'ไม่จับ ไม่ทำร้าย — สแกนแล้วปล่อยไว้ที่เดิม'],
    ['🌳✨', 'จำแนกไฟลัมด้วยกุญแจจำแนก', 'ทุกไฟลัมที่สำเร็จ กิ่งต้นไม้แห่งชีวิตจะกลับมาเรืองแสง!'],
  ];
  let i = 0; let timer = 0;
  const s = openScreen('intro', `<div class="intro"><div class="slide"></div><div class="dots"></div><button class="btn ghost skip">ข้าม ➜</button></div>`, 'full intro-bg');
  const show = () => {
    if (i >= slides.length) { clearTimeout(timer); closeScreen('intro'); onDone(); return; }
    const [e, a, b] = slides[i];
    (s.querySelector('.slide') as HTMLElement).innerHTML = `<div class="se">${e}</div><div class="sa">${a}</div><div class="sb">${b}</div>`;
    (s.querySelector('.dots') as HTMLElement).innerHTML = slides.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
    timer = window.setTimeout(() => { i++; show(); }, 7000);
  };
  (s.querySelector('.skip') as HTMLElement).onclick = () => { i = slides.length; show(); };
  s.onclick = e => { if ((e.target as HTMLElement).classList.contains('skip')) return; clearTimeout(timer); i++; show(); };
  show();
}

/** เมนู Esc: ตั้งค่า */
export function openMenu(o: { onClose: () => void; onBase: () => void; onTeacher: () => void; paused: boolean }) {
  const s = openScreen('menu', `<div class="card menu"><h2>⚙️ ตั้งค่า</h2>
    <label class="tg"><input type="checkbox" name="sound" ${settings.sound ? 'checked' : ''}> 🔊 เสียงเอฟเฟกต์</label>
    <label class="tg"><input type="checkbox" name="tts" ${settings.tts ? 'checked' : ''}> 🗣️ เสียงพากย์ไทย (ถ้าเครื่องรองรับ)</label>
    <label class="tg"><input type="checkbox" name="low" ${settings.low ? 'checked' : ''}> 🐢 โหมดกราฟิกต่ำ (มีผลเมื่อโหลดใหม่)</label>
    <label>🖱️ ความไวเมาส์ <input type="range" name="sens" min="0.3" max="2.5" step="0.1" value="${settings.sens}"></label>
    <div class="help">⌨️ WASD/ลูกศร เดิน • ลากเมาส์ หมุนกล้อง • ล้อเมาส์ ซูม<br><b>E</b> สแกน/ใช้ (กดค้าง 2 วิ เพื่อสแกน) • <b>Tab</b> สมุดสนาม • <b>Q</b> ภารกิจ<br>C ย่อตัว/ว่ายช้า • Shift วิ่ง (ใต้น้ำ = ดำลง) • Space กระโดด/ว่ายขึ้น • F ไฟฉาย • B กลับฐาน</div>
    <div class="row btns"><button class="btn ghost base">🏕️ กลับฐาน</button><button class="btn ghost teacher">👩‍🏫 แผงครู</button><button class="btn close">กลับเข้าเกม</button></div></div>`, 'dim');
  s.querySelectorAll<HTMLInputElement>('input').forEach(i => i.onchange = i.oninput = () => {
    (settings as any)[i.name] = i.type === 'checkbox' ? i.checked : +i.value; saveSettings();
  });
  const close = () => { closeScreen('menu'); o.onClose(); };
  (s.querySelector('.close') as HTMLElement).onclick = close;
  (s.querySelector('.base') as HTMLElement).onclick = () => { close(); o.onBase(); };
  (s.querySelector('.teacher') as HTMLElement).onclick = () => { closeScreen('menu'); o.onTeacher(); };
  return close;
}

/** แผงครูในเครื่อง (ใช้ PIN) — สำหรับคุมห้องจริงใช้ teacher.html */
export function openTeacherLocal(o: { onSkipBoss: () => void; onPause: () => void; onClose: () => void; paused: boolean }) {
  const pin = prompt('รหัสครู (ค่าเริ่มต้น 1234)');
  if (pin !== (localStorage.getItem('pq_teacher_pin') || '1234')) { o.onClose(); return; }
  const s = openScreen('tpanel', `<div class="card menu"><h2>👩‍🏫 แผงครู (เครื่องนี้)</h2>
    <p>ควบคุมทั้งห้องพร้อมกัน: เปิด <b>teacher.html</b> แล้วใส่รหัสห้อง</p>
    <div class="row btns"><button class="btn ghost pause">${o.paused ? '▶ เล่นต่อ' : '⏸ หยุดชั่วคราว'}</button><button class="btn ghost boss">⏭ ข้ามไป Boss</button><button class="btn close">ปิด</button></div></div>`, 'dim');
  (s.querySelector('.pause') as HTMLElement).onclick = () => { closeScreen('tpanel'); o.onPause(); o.onClose(); };
  (s.querySelector('.boss') as HTMLElement).onclick = () => { closeScreen('tpanel'); o.onSkipBoss(); o.onClose(); };
  (s.querySelector('.close') as HTMLElement).onclick = () => { closeScreen('tpanel'); o.onClose(); };
}

export function npcLine(id: string): string {
  const lines: Record<string, string[]> = {
    lin: ['ทุกไฟลัมที่จำแนกได้ กิ่งต้นไม้จะสว่างขึ้นนะ', 'ไส้เดือนดินกับไส้เดือนฝอย ลองดูว่าต่างกันตรงไหน', 'ลองหาเพรียงหัวหอมดูสิ มันเป็นญาติเรานะ!', 'ฟองน้ำกับดอกไม้ทะเลไม่ใช่พืชนะ ลองสแกนดู'],
    pian: ['ป้าเรียกปลาดาวกับปลาหมึกมาทั้งชีวิต มันเป็นปลาจริงไหมหลาน?', 'ใต้หินในลำธารมีหนอนแบนๆ ซ่อนอยู่นะ ลองพลิกดู', 'ตักน้ำในบึงไปส่องกล้องสิ มีตัวจิ๋วเยอะเลย'],
    photo: ['สัตว์ขี้ตกใจ ต้องย่อตัว (C) ค่อยๆ เข้าไปนะ', 'หมึกยักษ์อยู่ในโพรงมืด ต้องเปิดไฟฉาย (F)', 'ถ้ารีบว่ายเข้าไป หนอนพัดจะหดหายเลย'],
  };
  const l = lines[id] ?? ['สวัสดี!']; return l[Math.floor(Math.random() * l.length)];
}
export { fmtTime, h, rankIndex, minFor, classifiedCount };
