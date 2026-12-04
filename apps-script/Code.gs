/**
 * PhylumQuest — รับคะแนนเข้า Google Sheets + ตารางอันดับ + คำสั่งครู
 * วิธีติดตั้ง: ดู README.md หัวข้อ "ตั้งค่า Google Sheets"
 */
const HEAD = ['timestamp', 'sessionId', 'roomCode', 'class', 'number', 'nickname', 'totalXP', 'stars', 'rank', 'animalsCollected',
  'firstTry_Porifera', 'firstTry_Cnidaria', 'firstTry_Platyhelminthes', 'firstTry_Nematoda', 'firstTry_Annelida', 'firstTry_Mollusca',
  'firstTry_Arthropoda', 'firstTry_Echinodermata', 'firstTry_Chordata', 'firstTry_Rotifera',
  'bossScore', 'bossErrors', 'tricksMissed', 'timeUsedSec', 'kind', 'phase'];
const PHYLA = ['Porifera', 'Cnidaria', 'Platyhelminthes', 'Nematoda', 'Annelida', 'Mollusca', 'Arthropoda', 'Echinodermata', 'Chordata', 'Rotifera'];

function scoresSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName('Scores');
  if (!sh) { sh = ss.insertSheet('Scores'); sh.appendRow(HEAD); sh.setFrozenRows(1); }
  return sh;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000); // กัน 40 เครื่องส่งพร้อมกันแล้วเขียนทับกัน
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.type === 'control') return control_(d);
    const sh = scoresSheet_();
    const rates = PHYLA.map(p => { const i = (d.phyla || []).indexOf(p); return i >= 0 ? d.firstTryRates[i] : ''; });
    const row = [new Date(), d.sessionId, d.roomCode, d.cls, d.no, d.nick, d.totalXP, d.stars, d.rank, d.collected]
      .concat(rates).concat([d.bossScore, (d.bossErrors || []).join(','), (d.tricksMissed || []).join(','), d.timeUsedSec, d.kind, d.phase]);
    // อัปเดตแถวเดิมของ session เดียวกัน (autosave ทุกจบโซน) แทนการเพิ่มแถวซ้ำ
    const ids = sh.getRange(1, 2, sh.getLastRow(), 1).getValues().map(r => r[0]);
    const idx = ids.indexOf(d.sessionId);
    if (idx > 0) sh.getRange(idx + 1, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
    return json_({ ok: true });
  } finally { lock.releaseLock(); }
}

function doGet(e) {
  const room = (e.parameter.room || '').toUpperCase();
  if (e.parameter.control) {
    const v = PropertiesService.getScriptProperties().getProperty('ctl_' + room);
    return json_(v ? JSON.parse(v) : null);
  }
  const rows = scoresSheet_().getDataRange().getValues().slice(1)
    .filter(r => String(r[2]).toUpperCase() === room)
    .sort((a, b) => b[6] - a[6]).slice(0, 10)
    .map(r => ({ nick: r[5], xp: r[6], stars: r[7] }));
  return json_(rows);
}

/** คำสั่งครู: start / boss / pause / resume (ต้องใส่รหัสครูให้ตรงกับ Script Property TEACHER_KEY) */
function control_(d) {
  const key = PropertiesService.getScriptProperties().getProperty('TEACHER_KEY') || '1234';
  if (String(d.key) !== key) return json_({ ok: false, error: 'bad key' });
  PropertiesService.getScriptProperties().setProperty('ctl_' + String(d.room).toUpperCase(), JSON.stringify({ cmd: d.cmd, at: Date.now() }));
  return json_({ ok: true });
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** รันครั้งเดียวจากเมนู Run เพื่อสร้างชีต Dashboard สำหรับครู */
function setupDashboard() {
  const ss = SpreadsheetApp.getActive(); scoresSheet_();
  let d = ss.getSheetByName('Dashboard'); if (d) ss.deleteSheet(d); d = ss.insertSheet('Dashboard');
  d.getRange('A1').setValue('รหัสห้อง →').setFontWeight('bold'); d.getRange('B1').setValue('BIO-541').setBackground('#fff2cc');
  d.getRange('A3:B3').setValues([['จำนวนนักเรียน', '=COUNTIF(Scores!C:C,B1)']]);
  d.getRange('A4:B4').setValues([['ค่าเฉลี่ย Boss (ถูก)', '=IFERROR(AVERAGE(ARRAYFORMULA(IFERROR(VALUE(REGEXEXTRACT(FILTER(Scores!U2:U,Scores!C2:C=B1),"^\\d+"))))),"-")']]);
  d.getRange('A5:B5').setValues([['% ได้ Boss ≥ 4', '=IFERROR(COUNTIF(ARRAYFORMULA(IFERROR(VALUE(REGEXEXTRACT(FILTER(Scores!U2:U,Scores!C2:C=B1),"^\\d+")))),">=4")/B3,"-")']]);
  d.getRange('B5').setNumberFormat('0%');
  d.getRange('A7').setValue('Heatmap: อัตราตอบถูกครั้งแรกเฉลี่ย (%)').setFontWeight('bold');
  PHYLA.forEach((p, i) => {
    const col = String.fromCharCode(75 + i); // K..T
    d.getRange(8 + i, 1, 1, 2).setValues([[p, `=IFERROR(AVERAGE(FILTER(Scores!${col}2:${col},Scores!C2:C=$B$1,Scores!${col}2:${col}<>"")),"-")`]]);
  });
  d.getRange('B8:B17').setNumberFormat('0');
  const rule = SpreadsheetApp.newConditionalFormatRule().setGradientMaxpoint('#57bb8a').setGradientMidpointWithValue('#ffd666', SpreadsheetApp.InterpolationType.NUMBER, '60').setGradientMinpoint('#e67c73').setRanges([d.getRange('B8:B17')]).build();
  d.setConditionalFormatRules([rule]);
  d.getRange('D7').setValue('Top 5 ตัวหลอกที่ห้องพลาดมากที่สุด').setFontWeight('bold');
  d.getRange('D8').setFormula('=IFERROR(QUERY(FLATTEN(ARRAYFORMULA(TRIM(SPLIT(FILTER(Scores!W2:W,Scores!C2:C=B1,Scores!W2:W<>""),",")))),"select Col1, count(Col1) where Col1 <> \'\' group by Col1 order by count(Col1) desc limit 5 label count(Col1) \'จำนวนคน\'",0),"ยังไม่มีข้อมูล")');
  d.getRange('G7').setValue('ขั้นของกุญแจที่ผิดบ่อยที่สุด (Boss)').setFontWeight('bold');
  d.getRange('G8').setFormula('=IFERROR(QUERY(FLATTEN(ARRAYFORMULA(IFERROR(REGEXEXTRACT(TRIM(SPLIT(FILTER(Scores!V2:V,Scores!C2:C=B1,Scores!V2:V<>""),",")),"@(.+)$")))),"select Col1, count(Col1) where Col1 <> \'\' group by Col1 order by count(Col1) desc label count(Col1) \'ครั้ง\'",0),"ยังไม่มีข้อมูล")');
  d.autoResizeColumns(1, 8);
}
