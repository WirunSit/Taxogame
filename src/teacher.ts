import '@fontsource/kanit/400.css';
import '@fontsource/kanit/600.css';
import '@fontsource/sarabun/400.css';
import configRaw from './data/config.json';

/** แผงควบคุมครู: ตั้งค่าลิงก์เกม + ส่งคำสั่งทั้งห้องผ่าน Apps Script */
const st = JSON.parse(localStorage.getItem('pq_teacher') || '{}');
const app = document.getElementById('app')!;
document.head.insertAdjacentHTML('beforeend', `<style>
body{margin:0;font-family:Sarabun,sans-serif;font-size:20px;background:#eef3ee;color:#12261e}
.wrap{max-width:900px;margin:0 auto;padding:24px}h1,h2{font-family:Kanit,sans-serif}
.card{background:#fff;border-radius:18px;padding:18px 22px;margin:14px 0;box-shadow:0 4px 18px rgba(0,0,0,.08)}
label{display:block;margin:8px 0}input,select{font:inherit;padding:8px 12px;border-radius:10px;border:2px solid #ccd;width:100%;box-sizing:border-box}
.row{display:flex;gap:10px;flex-wrap:wrap}button{font:600 20px Kanit,sans-serif;border:none;border-radius:12px;padding:12px 20px;background:#1f7a5c;color:#fff;cursor:pointer}
button.o{background:#e8803a}button.r{background:#b0302a}button.g{background:#5a6a7a}code,.link{background:#f3f0e6;padding:6px 10px;border-radius:8px;word-break:break-all;display:block}
.msg{min-height:28px;color:#1f7a5c;font-family:Kanit}table{border-collapse:collapse;width:100%}td,th{padding:6px;border-bottom:1px solid #eee;text-align:left}
</style>`);
app.innerHTML = `<div class="wrap"><h1>👩‍🏫 PhylumQuest — แผงควบคุมครู</h1>
<div class="card"><h2>1) ตั้งค่า</h2>
<label>Apps Script Web App URL<input id="ep" placeholder="https://script.google.com/macros/s/.../exec" value="${st.ep ?? (configRaw.sheetsEndpoint.includes('XXXX') ? '' : configRaw.sheetsEndpoint)}"></label>
<div class="row"><label style="flex:1">รหัสห้อง<input id="room" placeholder="BIO-541" value="${st.room ?? ''}"></label>
<label style="flex:1">รหัสครู (TEACHER_KEY)<input id="key" type="password" value="${st.key ?? ''}"></label></div>
<div class="row"><label style="flex:1">โหมด<select id="mode"><option value="standard">มาตรฐาน (~38 นาที)</option><option value="quick">เร็ว (~30 นาที)</option></select></label>
<label style="flex:1">ไฟลัมโบนัส Rotifera<select id="rot"><option value="1">เปิด</option><option value="0">ปิด</option></select></label>
<label style="flex:1">ตารางอันดับ<select id="board"><option value="1">แสดง</option><option value="0">ซ่อน</option></select></label>
<label style="flex:1">รอครูกดเริ่ม<select id="wait"><option value="0">ไม่ต้องรอ</option><option value="1">รอพร้อมกัน</option></select></label></div>
<h3>ลิงก์สำหรับแจกนักเรียน</h3><code id="link"></code><div class="row" style="margin-top:8px"><button class="g" id="copy">📋 คัดลอกลิงก์</button></div></div>
<div class="card"><h2>2) ควบคุมห้อง</h2><div class="row">
<button data-cmd="start">🚀 เริ่มพร้อมกัน</button><button class="g" data-cmd="pause">⏸ หยุดชั่วคราว</button><button class="g" data-cmd="resume">▶ เล่นต่อ</button><button class="o" data-cmd="boss">⏭ ข้ามไป Boss ทุกคน</button></div>
<p class="msg" id="msg"></p><small>คำสั่งถึงเครื่องนักเรียนภายใน ~15 วินาที</small></div>
<div class="card"><h2>3) ตารางอันดับห้อง</h2><button class="g" id="lb">🔄 โหลด</button><table id="tb"></table></div></div>`;
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
(['mode', 'rot', 'board', 'wait'] as const).forEach(k => { if (st[k] !== undefined) $(k).value = st[k]; });
function save() { const o: any = {}; ['ep', 'room', 'key', 'mode', 'rot', 'board', 'wait'].forEach(k => o[k] = $(k).value.trim()); localStorage.setItem('pq_teacher', JSON.stringify(o)); return o; }
function link() {
  const o = save(); const base = new URL('./index.html', location.href);
  const p = new URLSearchParams({ room: o.room.toUpperCase(), mode: o.mode, rotifera: o.rot, board: o.board });
  if (o.ep) p.set('endpoint', o.ep); if (o.wait === '1') p.set('wait', '1');
  $('link').textContent = `${base.origin}${base.pathname}?${p}`;
}
document.querySelectorAll('input,select').forEach(e => e.addEventListener('input', link)); link();
$('copy').onclick = () => navigator.clipboard.writeText($('link').textContent || '').then(() => ($('msg').textContent = 'คัดลอกลิงก์แล้ว'));
document.querySelectorAll<HTMLButtonElement>('[data-cmd]').forEach(b => b.onclick = async () => {
  const o = save(); if (!o.ep || !o.room) { $('msg').textContent = 'ใส่ URL และรหัสห้องก่อน'; return; }
  try { await fetch(o.ep, { method: 'POST', mode: 'no-cors', body: JSON.stringify({ type: 'control', room: o.room.toUpperCase(), cmd: b.dataset.cmd, key: o.key }) }); $('msg').textContent = `ส่งคำสั่ง "${b.textContent}" แล้ว`; }
  catch { $('msg').textContent = 'ส่งไม่สำเร็จ ตรวจเน็ตหรือ URL'; }
});
$('lb').onclick = async () => {
  const o = save(); if (!o.ep) return;
  try { const r = await fetch(`${o.ep}?room=${encodeURIComponent(o.room.toUpperCase())}`); const rows = await r.json();
    $('tb').innerHTML = '<tr><th>#</th><th>ชื่อเล่น</th><th>XP</th><th>ดาว</th></tr>' + rows.map((x: any, i: number) => `<tr><td>${i + 1}</td><td>${String(x.nick).replace(/</g, '&lt;')}</td><td>${x.xp}</td><td>${'⭐'.repeat(x.stars)}</td></tr>`).join('');
  } catch { $('msg').textContent = 'โหลดตารางไม่สำเร็จ'; }
};
