import type { CrossType } from '../core/types';

/** สีมาตรฐานตามหนังสือเรียน + ลวดลายสำหรับผู้มีภาวะตาบอดสี */
export const ECTO = '#4A90D9', MESO = '#D94A4A', ENDO = '#E8C547';
const defs = (id: string) => `<defs>
<pattern id="ecto${id}" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="${ECTO}"/><circle cx="4" cy="4" r="1.5" fill="#cfe3ff"/></pattern>
<pattern id="meso${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${MESO}"/><rect width="2.2" height="8" fill="#ffb0a8"/></pattern>
</defs>`;
let uid = 0;

/** ภาพตัดขวาง 6 แบบ (+ แถวขาท่อ 5 แถวของปลิงทะเล) */
export function crossSVG(type: CrossType, opt: { size?: number; labels?: boolean; feet5?: boolean } = {}) {
  const id = 'x' + (uid++); const W = opt.size ?? 320; const L = opt.labels !== false;
  const E = `url(#ecto${id})`, M = `url(#meso${id})`;
  let body = '', notes = '';
  const c = 160, cy = 150;
  switch (type) {
    case 'none':
      body = `<ellipse cx="${c}" cy="${cy}" rx="130" ry="120" fill="#E8D8B0" stroke="#A08860" stroke-width="3"/>
      <ellipse cx="${c}" cy="${cy}" rx="70" ry="62" fill="#9ED0E8"/>
      ${Array.from({ length: 18 }, (_, i) => { const a = i / 18 * Math.PI * 2; return `<circle cx="${c + Math.cos(a) * 78}" cy="${cy + Math.sin(a) * 70}" r="9" fill="#C9B88A" stroke="#8A7A50"/><line x1="${c + Math.cos(a) * 70}" y1="${cy + Math.sin(a) * 62}" x2="${c + Math.cos(a) * 58}" y2="${cy + Math.sin(a) * 50}" stroke="#555" stroke-width="2"/>`; }).join('')}
      ${Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + 0.3; return `<circle cx="${c + Math.cos(a) * 128}" cy="${cy + Math.sin(a) * 118}" r="7" fill="#9ED0E8" stroke="#555"/>`; }).join('')}
      ${Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return `<path d="M${c + Math.cos(a) * 100} ${cy + Math.sin(a) * 92} l8 -8 l-3 10 z" fill="#fff" stroke="#888"/>`; }).join('')}`;
      notes = L ? `<text x="${c}" y="22" class="t">ไม่มีเนื้อเยื่อแท้ — เซลล์เรียงตัวหลวมๆ</text><text x="${c}" y="296" class="s">รูพรุนรอบตัว • เซลล์มีแฟลเจลลัมพัดน้ำ</text>` : '';
      break;
    case 'diploblast':
      body = `<circle cx="${c}" cy="${cy}" r="125" fill="${E}" stroke="#2a5a90" stroke-width="2"/>
      <circle cx="${c}" cy="${cy}" r="98" fill="#E8E0F0"/>
      <circle cx="${c}" cy="${cy}" r="88" fill="${ENDO}"/>
      <circle cx="${c}" cy="${cy}" r="62" fill="#fff" stroke="#999" stroke-dasharray="4 3"/>`;
      notes = L ? `<text x="${c}" y="22" class="t">เนื้อเยื่อ 2 ชั้น (ไม่มีชั้นกลาง)</text><text x="${c}" y="${cy + 6}" class="s">ช่องทางเดินอาหาร</text><text x="${c}" y="296" class="s">ระหว่างชั้นเป็นวุ้น (มีโซเกลีย)</text>` : '';
      break;
    case 'acoelomate':
      body = `<ellipse cx="${c}" cy="${cy}" rx="140" ry="70" fill="${E}" stroke="#2a5a90" stroke-width="2"/>
      <ellipse cx="${c}" cy="${cy}" rx="124" ry="56" fill="${M}"/>
      <ellipse cx="${c}" cy="${cy}" rx="38" ry="22" fill="${ENDO}"/><ellipse cx="${c}" cy="${cy}" rx="22" ry="11" fill="#fff"/>`;
      notes = L ? `<text x="${c}" y="40" class="t">ไม่มีช่องลำตัว — ชั้นกลางเต็มตัว</text><text x="${c}" y="270" class="s">ตัวแบนบาง</text>` : '';
      break;
    case 'pseudocoelomate':
      body = `<circle cx="${c}" cy="${cy}" r="125" fill="${E}" stroke="#2a5a90" stroke-width="2"/>
      <circle cx="${c}" cy="${cy}" r="108" fill="${M}"/>
      <circle cx="${c}" cy="${cy}" r="90" fill="#fff" stroke="#888"/>
      <circle cx="${c}" cy="${cy}" r="40" fill="${ENDO}"/><circle cx="${c}" cy="${cy}" r="20" fill="#fff"/>`;
      notes = L ? `<text x="${c}" y="22" class="t">ช่องลำตัวเทียม</text><text x="${c}" y="${cy - 55}" class="s">ช่องว่าง</text><text x="${c}" y="296" class="s">ช่องว่างอยู่ระหว่างชั้นแดง กับลำไส้สีเหลือง</text>` : '';
      break;
    case 'coelomate': case 'chordate':
      body = `<circle cx="${c}" cy="${cy}" r="125" fill="${E}" stroke="#2a5a90" stroke-width="2"/>
      <circle cx="${c}" cy="${cy}" r="108" fill="${M}"/>
      <circle cx="${c}" cy="${cy}" r="90" fill="#fff" stroke="#888"/>
      <circle cx="${c}" cy="${cy + (type === 'chordate' ? 18 : 0)}" r="52" fill="${M}"/>
      <circle cx="${c}" cy="${cy + (type === 'chordate' ? 18 : 0)}" r="36" fill="${ENDO}"/><circle cx="${c}" cy="${cy + (type === 'chordate' ? 18 : 0)}" r="17" fill="#fff"/>`;
      if (type === 'chordate') body += `<circle cx="${c}" cy="${cy - 62}" r="15" fill="#9A9A9A" stroke="#444" stroke-width="3"/>
      <circle cx="${c}" cy="${cy - 98}" r="11" fill="${ECTO}" stroke="#123" stroke-width="2"/><circle cx="${c}" cy="${cy - 98}" r="4" fill="#fff"/>`;
      if (opt.feet5) body += Array.from({ length: 5 }, (_, i) => { const a = i / 5 * Math.PI * 2 - Math.PI / 2; return `<g transform="translate(${c + Math.cos(a) * 125} ${cy + Math.sin(a) * 125})"><circle r="13" fill="#E8D0B0" stroke="#7a5a3a" stroke-width="2"/><circle r="5" fill="#7a5a3a"/></g>`; }).join('');
      notes = L ? `<text x="${c}" y="22" class="t">${type === 'chordate' ? 'ช่องลำตัวแท้ + โนโทคอร์ด' : 'ช่องลำตัวแท้'}</text>
      ${type === 'chordate' ? `<text x="${c + 70}" y="${cy - 92}" class="s" text-anchor="start">← ท่อประสาทด้านหลัง</text><text x="${c + 70}" y="${cy - 58}" class="s" text-anchor="start">← โนโทคอร์ด</text>` : ''}
      ${opt.feet5 ? `<text x="${c}" y="296" class="s">ขาท่อเรียง 5 แถวรอบตัว = เอไคโนเดิร์ม</text>` : `<text x="${c}" y="296" class="s">ช่องว่างล้อมด้วยชั้นแดงทั้งหมด</text>`}` : '';
      break;
  }
  const legend = L ? `<g transform="translate(330 60)" font-size="15">
    <rect width="22" height="22" fill="url(#ecto${id})"/><text x="30" y="16">ชั้นนอก</text>
    <rect y="34" width="22" height="22" fill="url(#meso${id})"/><text x="30" y="50">ชั้นกลาง</text>
    <rect y="68" width="22" height="22" fill="${ENDO}"/><text x="30" y="84">ชั้นใน</text>
    <rect y="102" width="22" height="22" fill="#fff" stroke="#888"/><text x="30" y="118">ช่องว่าง</text></g>` : '';
  return `<svg viewBox="0 0 ${L ? 440 : 320} 310" width="${W}" xmlns="http://www.w3.org/2000/svg" font-family="Sarabun, sans-serif">
  <style>.t{font:600 19px Kanit,sans-serif;text-anchor:middle;fill:#123}.s{font:15px Sarabun,sans-serif;text-anchor:middle;fill:#234}</style>
  ${defs(id)}${body}${notes}${legend}</svg>`;
}

export function larvaSVG(kind: 'tadpole' | 'bipinnaria' | 'trochophore' | 'nauplius' | 'none') {
  const head = (t: string, s: string) => `<text x="210" y="26" class="t">${t}</text><text x="210" y="290" class="s">${s}</text>`;
  let b = '';
  switch (kind) {
    case 'tadpole':
      b = `<path d="M70 150 C70 100 150 95 175 120 C230 130 330 120 380 150 C330 180 230 170 175 180 C150 205 70 200 70 150Z" fill="#C8B8E8" stroke="#555" stroke-width="2"/>
      <rect x="130" y="138" width="230" height="10" rx="5" fill="#9A9A9A" stroke="#333"/><text x="250" y="132" class="s">โนโทคอร์ด</text>
      <rect x="110" y="118" width="250" height="8" rx="4" fill="${ECTO}"/><text x="250" y="112" class="s" style="fill:#2a5a90">ท่อประสาทด้านหลัง</text>
      ${[0, 1, 2, 3].map(i => `<path d="M${95 + i * 12} 160 q4 10 0 22" stroke="#B04040" stroke-width="3" fill="none"/>`).join('')}<text x="110" y="215" class="s">ช่องเหงือก</text>`;
      b += head('ตัวอ่อนรูปลูกอ๊อด', 'มีโนโทคอร์ด + เส้นประสาทด้านหลัง + ช่องเหงือก = คอร์ดาตา');
      break;
    case 'bipinnaria':
      b = `<path d="M210 60 C290 60 320 120 300 170 C290 220 250 250 210 250 C170 250 130 220 120 170 C100 120 130 60 210 60Z" fill="#F8E0B0" stroke="#555" stroke-width="2"/>
      <path d="M150 90 C190 120 230 120 270 90 M140 200 C180 170 240 170 280 200" stroke="#D07A2A" stroke-width="5" fill="none" stroke-dasharray="2 4"/>
      <line x1="210" y1="50" x2="210" y2="262" stroke="#2A8A4A" stroke-width="2" stroke-dasharray="6 4"/><text x="300" y="60" class="s">แบ่งซ้าย-ขวาเท่ากัน</text>`;
      b += head('ตัวอ่อนดาวทะเล (ไบพินนาเรีย)', 'ตัวอ่อนสมมาตรครึ่งซีก แต่ไม่มีโนโทคอร์ด');
      break;
    case 'trochophore':
      b = `<path d="M210 70 C280 70 300 130 290 160 C280 220 240 250 210 250 C180 250 140 220 130 160 C120 130 140 70 210 70Z" fill="#E8F0C8" stroke="#555" stroke-width="2"/>
      <ellipse cx="210" cy="150" rx="88" ry="8" fill="none" stroke="#3A7A2A" stroke-width="4" stroke-dasharray="3 3"/><line x1="210" y1="60" x2="210" y2="40" stroke="#333" stroke-width="2"/>
      <path d="M190 150 C190 190 230 190 230 210" stroke="${ENDO}" stroke-width="10" fill="none"/>`;
      b += head('ตัวอ่อนรูปลูกข่าง (โทรโคฟอร์)', 'ไม่มีโนโทคอร์ด ไม่มีช่องเหงือก');
      break;
    case 'nauplius':
      b = `<ellipse cx="210" cy="150" rx="70" ry="90" fill="#F0E0C0" stroke="#555" stroke-width="2"/><circle cx="210" cy="90" r="8" fill="#B02020"/>
      ${[[-1, 100], [1, 100], [-1, 140], [1, 140], [-1, 180], [1, 180]].map(([s, y]) => `<path d="M${210 + s * 65} ${y} l${s * 50} -10 l${s * 30} 20" stroke="#555" stroke-width="5" fill="none"/>`).join('')}`;
      b += head('ตัวอ่อนนอเพลียส', 'รยางค์เป็นข้อตั้งแต่ตัวอ่อน — ไม่มีโนโทคอร์ด');
      break;
    default:
      b = `<text x="210" y="150" class="t">ไม่ต้องใช้ภาพตัวอ่อนกับสัตว์ตัวนี้</text><text x="210" y="185" class="s">ลองใช้เครื่องมืออื่นดูนะ</text>`;
  }
  return `<svg viewBox="0 0 420 300" width="420" xmlns="http://www.w3.org/2000/svg"><style>.t{font:600 19px Kanit,sans-serif;text-anchor:middle;fill:#123}.s{font:15px Sarabun,sans-serif;text-anchor:middle;fill:#234}</style>${b}</svg>`;
}

const w = (inner: string) => `<svg viewBox="0 0 160 110" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
/** รูปประกอบปุ่ม ก/ข ของกุญแจ (ชื่อไฟล์ตรงกับ img ใน key.json) */
export const keyArt: Record<string, string> = {
  'k1a.svg': w(`<path d="M50 100 C40 60 50 20 80 15 C110 20 120 60 110 100Z" fill="#E9C46A" stroke="#8a6a2a" stroke-width="2"/>${[[70, 40], [90, 50], [65, 65], [95, 75], [80, 88], [70, 85], [90, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#5a3a1a"/>`).join('')}<ellipse cx="80" cy="16" rx="16" ry="4" fill="#5a3a1a"/>`),
  'k1b.svg': w(`<ellipse cx="80" cy="55" rx="55" ry="30" fill="#9ED0A0" stroke="#3a6a3a" stroke-width="2"/><path d="M128 55 q12 -8 0 -4 q12 8 0 4" fill="#a33" stroke="#a33" stroke-width="3"/><text x="70" y="62" font-size="14" font-family="Sarabun">เนื้อเยื่อ</text>`),
  'k2a.svg': w(`<circle cx="80" cy="55" r="42" fill="#C8B6F0" stroke="#555" stroke-width="2"/>${[0, 1, 2, 3].map(i => `<line x1="${80 + Math.cos(i * Math.PI / 4) * 50}" y1="${55 + Math.sin(i * Math.PI / 4) * 50}" x2="${80 - Math.cos(i * Math.PI / 4) * 50}" y2="${55 - Math.sin(i * Math.PI / 4) * 50}" stroke="#2A8A4A" stroke-width="2" stroke-dasharray="5 3"/>`).join('')}`),
  'k2b.svg': w(`<path d="M80 8 C120 20 115 90 80 104 C45 90 40 20 80 8Z" fill="#F4A261" stroke="#555" stroke-width="2"/><line x1="80" y1="2" x2="80" y2="108" stroke="#2A8A4A" stroke-width="3" stroke-dasharray="6 3"/><text x="40" y="60" font-size="16">ซ้าย</text><text x="94" y="60" font-size="16">ขวา</text>`),
  'k3a.svg': w(`<rect x="55" y="60" width="50" height="40" rx="8" fill="#E9A05A"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${58 + i * 5.5} 62 q${(i - 4) * 4} -25 ${(i - 4) * 8} -45" stroke="#C25A9A" stroke-width="4" fill="none" stroke-linecap="round"/>`).join('')}<circle cx="128" cy="30" r="12" fill="#fff" stroke="#a33" stroke-width="2"/><path d="M128 30 l14 -14" stroke="#a33" stroke-width="2"/><text x="112" y="55" font-size="11">เข็มพิษ</text>`),
  'k3b.svg': w(`<path d="M80 8 L92 42 L128 42 L99 63 L110 98 L80 77 L50 98 L61 63 L32 42 L68 42Z" fill="#E8742A" stroke="#7a3a1a" stroke-width="2"/>${[[80, 30], [100, 50], [90, 75], [70, 75], [60, 50], [80, 55]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#F7C08A" stroke="#7a3a1a"/>`).join('')}`),
  'k4a.svg': crossMini('acoelomate'), 'k4b.svg': crossMini('coelomate'),
  'k5a.svg': crossMini('pseudocoelomate'), 'k5b.svg': crossMini('coelomate'),
  'k6a.svg': w(`<path d="M15 60 C40 30 60 90 85 55 C105 30 125 80 148 50" stroke="#C9C0A0" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M15 60 C40 30 60 90 85 55 C105 30 125 80 148 50" stroke="#F0EAD0" stroke-width="7" fill="none" stroke-linecap="round"/>`),
  'k6b.svg': w(`<path d="M80 100 C60 80 55 50 62 35 L98 35 C105 50 100 80 80 100Z" fill="#CDE7F0" stroke="#555" stroke-width="2"/><circle cx="64" cy="30" r="14" fill="none" stroke="#2A6A9A" stroke-width="3" stroke-dasharray="3 3"/><circle cx="96" cy="30" r="14" fill="none" stroke="#2A6A9A" stroke-width="3" stroke-dasharray="3 3"/>`),
  'k7a.svg': w(`<path d="M20 55 C20 30 60 28 70 40 C100 45 130 42 150 55 C130 68 100 65 70 70 C60 82 20 80 20 55Z" fill="#C8B8E8" stroke="#555" stroke-width="2"/><rect x="45" y="50" width="100" height="6" rx="3" fill="#888"/><rect x="40" y="40" width="105" height="5" rx="2" fill="${ECTO}"/>`),
  'k7b.svg': w(`<path d="M20 55 C20 30 60 28 70 40 C100 45 130 42 150 55 C130 68 100 65 70 70 C60 82 20 80 20 55Z" fill="#E8E0D0" stroke="#555" stroke-width="2"/><path d="M60 25 L100 85 M100 25 L60 85" stroke="#c33" stroke-width="7" stroke-linecap="round"/>`),
  'k8a.svg': w(`${Array.from({ length: 11 }, (_, i) => `<ellipse cx="${18 + i * 12.5}" cy="${55 + Math.sin(i * 0.7) * 10}" rx="8" ry="${13 - Math.abs(i - 5) * 0.6}" fill="#C9837A" stroke="#7a3a2a" stroke-width="1.5"/>`).join('')}`),
  'k8b.svg': w(`<path d="M20 90 C30 75 120 75 145 90Z" fill="#C9B59A" stroke="#555" stroke-width="2"/><circle cx="80" cy="55" r="30" fill="#A0673A" stroke="#5a3a1a" stroke-width="2"/><path d="M80 55 m0 -20 a20 20 0 1 1 -1 0 m1 8 a12 12 0 1 1 -1 0" fill="none" stroke="#5a3a1a" stroke-width="2"/><text x="102" y="105" font-size="11">เท้า</text>`),
  'k9a.svg': w(`<ellipse cx="80" cy="50" rx="35" ry="20" fill="#2B2A28"/>${[-1, 1].flatMap(s => [0, 1, 2].map(i => `<path d="M${80 + s * 20} ${45 + i * 8} l${s * 25} -12 l${s * 18} 22" stroke="#2B2A28" stroke-width="4" fill="none"/><circle cx="${80 + s * 45}" cy="${33 + i * 8}" r="3.5" fill="#E0A040"/>`)).join('')}`),
  'k9b.svg': w(`<path d="M15 60 C40 40 60 80 85 58 C105 40 125 75 148 55" stroke="#C9837A" stroke-width="16" fill="none" stroke-linecap="round"/>${Array.from({ length: 12 }, (_, i) => `<line x1="${22 + i * 11}" y1="${50 + Math.sin(i) * 6}" x2="${22 + i * 11}" y2="${66 + Math.sin(i) * 6}" stroke="#9a5a4a" stroke-width="1.5"/>`).join('')}`),
};
function crossMini(t: CrossType) { return crossSVG(t, { size: 160, labels: false }).replace('viewBox="0 0 320 310"', 'viewBox="0 0 320 300"'); }
