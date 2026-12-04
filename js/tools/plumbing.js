import { STD, r } from '../refs.js';
import { PIPE, FIXTURES, INCH_MM } from '../data.js';
import { hunterGpm, gpmToLs, pipeFor, hazen, pumpPower, drainFor, rainLeader, pressureTank, ceilPick } from '../calc.js';
import { fmt, store } from '../ui.js';

const S = STD.SP;
const matOpts = Object.entries(PIPE).map(([k, v]) => [k, v[0]]);
const last = () => store.get('mep.last.fu', { fu: 0, dfu: 0 });
const MOTOR = [0.37, 0.55, 0.75, 1.1, 1.5, 2.2, 3, 4, 5.5, 7.5, 11, 15, 18.5, 22, 30, 37, 45, 55, 75];

export default [
{
  id: 'fu', fav: true, short: 'คำนวณ FU', name: 'คำนวณ FU จากสุขภัณฑ์', sub: 'จำนวนสุขภัณฑ์ → FU, DFU, อัตราไหล',
  inputs: [
    { id: 'use', type: 'seg', default: 'priv', options: [['priv', 'ใช้ส่วนตัว'], ['pub', 'ใช้สาธารณะ']] },
    { type: 'card' },
    { id: 'n', type: 'counters', default: { wc_tank: 2, lav: 2, shower: 1, ksink: 1, floor: 1 },
      items: FIXTURES.map(([k, l, a, b, d]) => [k, l, s => `${s.use === 'pub' ? b : a} FU · ${d} DFU`]) },
  ],
  compute(s) {
    let fu = 0, dfu = 0, cnt = 0;
    FIXTURES.forEach(([k, , a, b, d]) => { const n = s.n[k] || 0; fu += n * (s.use === 'pub' ? b : a); dfu += n * d; cnt += n; });
    store.set('mep.last.fu', { fu, dfu });
    const gpm = hunterGpm(fu);
    return { label: 'FU รวม (น้ำดี)', value: fu, unit: 'FU', demo: true, rows: [['DFU (น้ำทิ้ง)', dfu], ['อัตราไหลออกแบบ', fmt(gpmToLs(gpm), 2) + ' L/s'], ['', fmt(gpm, 1) + ' gpm'], ['สุขภัณฑ์', cnt + ' ชิ้น']] };
  },
  next: [{ label: 'ขนาดท่อประปา', to: 'pipe' }, { label: 'ท่อระบายน้ำ', to: 'drain' }],
  refs: [r('ค่าหน่วยสุขภัณฑ์ (FU) แต่ละชนิด', S, 'ตาราง [ยังไม่ระบุ]', '', 'ค่าในแอพเป็นค่าตัวอย่างแนว Hunter', false), r('FU → อัตราการไหล (Hunter, ระบบถังพักน้ำ)', STD.INTL, 'IPC Appendix E', '', 'ใช้แทนชั่วคราว', false)],
},
{
  id: 'pipe', fav: true, short: 'ขนาดท่อ ประปา', name: 'ขนาดท่อประปา', sub: 'FU / Q → ขนาดตามชนิดท่อ',
  inputs: [
    { id: 'src', type: 'seg', default: 'fu', options: [['fu', 'จากค่า FU'], ['q', 'กรอกอัตราไหล']] },
    { type: 'card' },
    { id: 'fu', type: 'number', label: 'FU รวม', default: 18, help: () => `ค่าล่าสุดจากหน้าคำนวณ FU: ${last().fu}`, show: s => s.src === 'fu' },
    { id: 'q', type: 'number', label: 'อัตราการไหล', unit: 'L/s', default: 1.2, show: s => s.src === 'q' },
    { id: 'mat', type: 'select', label: 'ชนิดท่อ', default: 'ppr', options: matOpts },
    { id: 'v', adv: true, type: 'number', label: 'ความเร็วสูงสุด', unit: 'm/s', default: 2.0, help: 'ไม่เกิน ~3 m/s (10 ft/s)' },
  ],
  compute(s) {
    const q = s.src === 'fu' ? gpmToLs(hunterGpm(s.fu)) : s.q;
    const m = PIPE[s.mat], p = pipeFor(q, s.v, m[2]);
    return { label: 'ขนาดท่อ ' + m[0], value: p.pick ? p.pick[0] : 'เกินรายการ', demo: true,
      rows: [['อัตราไหล', fmt(q, 2) + ' L/s'], ['Ø ที่ต้องการ', fmt(p.dreq, 1) + ' mm'], ['Ø ภายในจริง', p.pick ? p.pick[1] + ' mm' : '–'], ['ความเร็วจริง', fmt(p.v, 2) + ' m/s']] };
  },
  next: [{ label: 'ขนาดปั๊มน้ำ', to: 'pump' }],
  refs: [r('การออกแบบระบบท่อน้ำดี', S, 'บท/ข้อ [ยังไม่ระบุ]', '', '', false), r('ความเร็วน้ำสูงสุด ≤ 10 ft/s · ท่อเล็กสุด ½"', STD.COE, '', '', '', false), r('Ø ภายในท่อ', 'มอก. ของท่อแต่ละชนิด', '', '', 'ค่าตัวอย่าง', false)],
},
{
  id: 'drain', name: 'ขนาดท่อระบายน้ำ', sub: 'DFU → ท่อแยก / ดิ่ง / นอน',
  inputs: [
    { id: 'dfu', type: 'number', label: 'DFU รวม', default: 12, help: () => `ค่าล่าสุดจากหน้าคำนวณ FU: ${last().dfu}` },
    { id: 'mat', type: 'select', label: 'ชนิดท่อ', default: 'pvc85', options: [['pvc85', 'PVC ชั้น 8.5'], ['pvc135', 'PVC ชั้น 13.5'], ['ci', 'เหล็กหล่อ'], ['hdpe', 'HDPE']] },
    { type: 'card' },
    { id: 'role', type: 'seg', label: 'ตำแหน่งท่อ', default: 'h', options: [['b', 'ท่อแยก'], ['v', 'ท่อแนวดิ่ง'], ['h', 'ท่อประธานนอน']] },
    { id: 'slope', type: 'seg', label: 'ความลาดเอียง (แนวนอน)', default: 1, options: [[0, '1:50'], [1, '1:100'], [2, '1:200']], show: s => s.role === 'h' },
    { id: 'wc', type: 'toggle', label: 'ท่อนี้รับโถส้วม', default: true },
  ],
  compute(s) {
    const d = drainFor(s.role, s.dfu, s.slope);
    let size = d?.size ?? 'เกินตาราง';
    const warn = [];
    if (d && s.wc && (INCH_MM[size] || 0) < 80) { size = '3"'; warn.push('ท่อที่รับโถส้วมใช้ขั้นต่ำ 3" (80 mm) — ตรวจข้อกำหนดในเล่ม'); }
    const mm = INCH_MM[size];
    return { label: 'ขนาดท่อระบายน้ำ', value: s.mat === 'hdpe' && mm ? mm + ' mm' : size, demo: true, rows: [['รับได้', d ? '≤ ' + d.cap + ' DFU' : '–'], ['≈', mm ? mm + ' mm' : '–']], warn };
  },
  next: [{ label: 'ท่ออากาศ', to: 'vent' }],
  refs: [r('ขนาดท่อระบายน้ำตามค่า DFU', S, 'ตาราง [ยังไม่ระบุ]', '', 'ค่าในแอพเป็นค่าตัวอย่างแนว IPC', false), r('ความลาดเอียงท่อแนวนอน', S, 'ข้อ [ยังไม่ระบุ]', '', '', false)],
},
{
  id: 'vent', name: 'ท่ออากาศ (Vent)', sub: 'ขนาดท่อระบาย → ท่ออากาศ',
  inputs: [
    { id: 'drain', type: 'select', label: 'ขนาดท่อระบายที่รับ', default: '4"', options: Object.keys(INCH_MM).map(k => [k, k + ' (' + INCH_MM[k] + ' mm)']) },
    { id: 'len', type: 'number', label: 'ความยาวท่ออากาศ', unit: 'm', default: 15 },
  ],
  compute(s) {
    const d = INCH_MM[s.drain];
    let v = Math.max(32, d / 2);
    if (s.len > 30) v = d * 0.75;
    const pick = [32, 40, 50, 65, 80, 100, 125, 150].find(x => x >= v);
    return { label: 'ขนาดท่ออากาศ', value: pick, unit: 'mm', demo: true, rows: [['เกณฑ์', '≥ ½ ของท่อระบาย, ≥ 32 mm']], warn: s.len > 30 ? ['ท่อยาวเกิน 30 m — แอพเพิ่มขนาด ตรวจตารางท่ออากาศในเล่ม'] : [] };
  },
  refs: [r('ระบบท่ออากาศ', S, 'ข้อ [ยังไม่ระบุ]', '', 'เกณฑ์ ½ ขนาดท่อระบายอิงแนว IPC', false)],
},
{
  id: 'rain', name: 'ระบายน้ำฝน', sub: 'พื้นที่หลังคา → ท่อดิ่ง',
  inputs: [
    { id: 'a', type: 'number', label: 'พื้นที่หลังคาที่รับน้ำ', unit: 'm²', default: 200 },
    { id: 'i', type: 'number', label: 'ความเข้มฝนออกแบบ', unit: 'mm/h', default: 150 },
    { id: 'n', type: 'number', label: 'จำนวนท่อดิ่ง', default: 2 },
  ],
  compute(s) {
    const per = s.a / Math.max(1, s.n), L = rainLeader(per, s.i);
    return { label: 'ขนาดท่อดิ่งน้ำฝน (ต่อจุด)', value: L.size ?? 'เกิน 8"', demo: true, rows: [['ปริมาณน้ำรวม', fmt(s.a * s.i / 3600, 2) + ' L/s'], ['ต่อท่อ', fmt(L.ls, 2) + ' L/s'], ['พื้นที่ต่อท่อ', fmt(per, 0) + ' m²']] };
  },
  refs: [r('ระบบระบายน้ำฝน', S, 'ข้อ [ยังไม่ระบุ]', '', '', false), r('ความจุท่อดิ่งน้ำฝน', STD.INTL, 'IPC 1106.2', '', 'ใช้แทนชั่วคราว', false)],
},
{
  id: 'pump', fav: true, short: 'ขนาด ปั๊มน้ำ', name: 'ขนาดปั๊มน้ำ', sub: 'Q + TDH → kW',
  inputs: [
    { type: 'card', title: 'ท่อส่ง' },
    { id: 'mat', type: 'select', label: 'ชนิดท่อ', default: 'ppr', options: matOpts, onChange: s => { s.ps = 4; } },
    { id: 'ps', type: 'select', label: 'ขนาดท่อ', default: 4, options: s => PIPE[s.mat][2].map((x, i) => [i, x[0]]) },
    { type: 'card' },
    { id: 'q', type: 'number', label: 'อัตราการไหล', unit: 'L/s', default: 1.2 },
    { id: 'z', type: 'number', label: 'ความสูงยก', unit: 'm', default: 15 },
    { id: 'l', adv: true, type: 'number', label: 'ความยาวท่อ', unit: 'm', default: 40 },
    { id: 'fit', adv: true, type: 'number', label: 'เผื่ออุปกรณ์ข้อต่อ', unit: '%', default: 30 },
    { id: 'pr', adv: true, type: 'number', label: 'แรงดันปลายทาง', unit: 'm', default: 10, help: 'Flush valve ≈ 15 psi (10.5 m) · Flush tank ≈ 8 psi (5.6 m)' },
    { id: 'eff', adv: true, type: 'number', label: 'ประสิทธิภาพปั๊ม', unit: '%', default: 60 },
  ],
  compute(s) {
    const m = PIPE[s.mat], d = m[2][Math.min(Number(s.ps), m[2].length - 1)][1];
    const hf = hazen({ qLs: s.q, dMm: d, lenM: s.l, c: m[1] });
    const tdh = s.z + hf * (1 + s.fit / 100) + s.pr;
    const kw = pumpPower({ qLs: s.q, headM: tdh, eff: s.eff });
    const mot = ceilPick(MOTOR, kw * 1.15);
    return { label: 'มอเตอร์ที่แนะนำ', value: mot ?? '> 75', unit: 'kW', rows: [['TDH', fmt(tdh, 1) + ' m'], ['แรงเสียดทาน', fmt(hf, 2) + ' m'], ['กำลังเพลา', fmt(kw, 2) + ' kW'], ['Q', fmt(s.q * 3.6, 1) + ' m³/h']], warn: tdh > 42 ? ['แรงดัน > 60 psi ที่จุดใช้ ควรมีวาล์วลดแรงดัน'] : [] };
  },
  next: [{ label: 'ถังแรงดัน', to: 'booster' }],
  refs: [r('แรงดันที่สุขภัณฑ์ต้องการ · เกิน 60 psi ต้องมีวาล์วลดแรงดัน', STD.COE, '', '', '', false), r('การคำนวณแรงเสียดทานในท่อ (Hazen-Williams)', S, 'ข้อ [ยังไม่ระบุ]', '', '', false)],
},
{
  id: 'tank', name: 'ถังเก็บน้ำ', sub: 'ผู้ใช้ × อัตราใช้น้ำ × วันสำรอง',
  inputs: [
    { id: 'p', type: 'number', label: 'จำนวนผู้ใช้', unit: 'คน', default: 100 },
    { id: 'rate', type: 'number', label: 'อัตราใช้น้ำ', unit: 'ลิตร/คน/วัน', default: 200 },
    { id: 'days', type: 'number', label: 'สำรอง', unit: 'วัน', default: 1 },
    { id: 'fire', adv: true, type: 'number', label: 'น้ำสำรองดับเพลิง', unit: 'm³', default: 0, help: 'จากหน้าปั๊มดับเพลิง' },
    { id: 'split', adv: true, type: 'number', label: 'สัดส่วนถังล่าง', unit: '%', default: 67 },
  ],
  compute(s) {
    const use = s.p * s.rate * s.days / 1000, tot = use + s.fire;
    return { label: 'ปริมาตรถังรวม', value: fmt(tot, 1), unit: 'm³', rows: [['น้ำใช้', fmt(use, 1) + ' m³'], ['ถังล่าง', fmt(use * s.split / 100 + s.fire, 1) + ' m³'], ['ถังบน', fmt(use * (1 - s.split / 100), 1) + ' m³']] };
  },
  refs: [r('อัตราการใช้น้ำตามประเภทอาคาร', S, 'ตาราง [ยังไม่ระบุ]', '', '', false)],
},
{
  id: 'septic', name: 'ถังบำบัด / บ่อดักไขมัน', sub: 'จำนวนผู้ใช้ → ปริมาตร',
  inputs: [
    { id: 'kind', type: 'seg', default: 'st', options: [['st', 'ถังบำบัดน้ำเสีย'], ['gt', 'บ่อดักไขมัน']] },
    { type: 'card' },
    { id: 'p', type: 'number', label: 'จำนวนผู้ใช้', unit: 'คน', default: 50, show: s => s.kind === 'st' },
    { id: 'ww', type: 'number', label: 'น้ำเสียต่อคน', unit: 'ลิตร/วัน', default: 150, show: s => s.kind === 'st' },
    { id: 'hrt', type: 'number', label: 'ระยะเก็บกัก', unit: 'วัน', default: 1, show: s => s.kind === 'st' },
    { id: 'q', type: 'number', label: 'อัตราไหลน้ำเสียครัว', unit: 'L/min', default: 30, show: s => s.kind === 'gt' },
    { id: 't', type: 'number', label: 'ระยะเก็บกัก', unit: 'นาที', default: 30, show: s => s.kind === 'gt' },
  ],
  compute(s) {
    if (s.kind === 'gt') return { label: 'ปริมาตรบ่อดักไขมัน', value: fmt(s.q * s.t, 0), unit: 'ลิตร', demo: true };
    const v = s.p * s.ww * s.hrt / 1000;
    return { label: 'ปริมาตรถังบำบัด (ส่วนเก็บกัก)', value: fmt(v, 1), unit: 'm³', demo: true, rows: [['น้ำเสีย/วัน', fmt(s.p * s.ww / 1000, 1) + ' m³']], warn: ['ขนาดและมาตรฐานน้ำทิ้งตามกฎหมายอาคาร / กรมควบคุมมลพิษ — ไม่ใช่ วสท.'] };
  },
  refs: [r('ระบบบำบัดน้ำเสีย', 'กฎกระทรวงควบคุมอาคาร / กรมควบคุมมลพิษ', '', '', 'ไม่ใช่เล่ม วสท.', false)],
},
{
  id: 'booster', name: 'Booster / ถังแรงดัน', sub: 'Q, แรงดันตัด-ต่อ → ขนาดถัง',
  inputs: [
    { id: 'q', type: 'number', label: 'อัตราไหลปั๊ม', unit: 'L/s', default: 1.2 },
    { id: 'c', adv: true, type: 'number', label: 'จำนวนครั้งสตาร์ทสูงสุด', unit: 'ครั้ง/ชม.', default: 15 },
    { id: 'p1', type: 'number', label: 'แรงดันสั่งเดิน', unit: 'bar', default: 2.5 },
    { id: 'p2', type: 'number', label: 'แรงดันสั่งหยุด', unit: 'bar', default: 3.5 },
  ],
  compute(s) {
    const t = pressureTank({ qLs: s.q, cyclesPerHr: s.c, pStartBar: s.p1, pStopBar: s.p2 });
    const std = [24, 50, 80, 100, 150, 200, 300, 500, 750, 1000].find(x => x >= t.volume);
    return { label: 'ขนาดถังแรงดัน', value: std ?? fmt(t.volume, 0), unit: 'ลิตร', rows: [['ปริมาตรคำนวณ', fmt(t.volume, 0) + ' L'], ['Drawdown', fmt(t.drawdown, 0) + ' L'], ['Acceptance factor', fmt(t.af, 2)]] };
  },
  refs: [r('ถังแรงดัน (หลักการบอยล์)', STD.INTL, '', '', 'สูตรวิศวกรรมทั่วไป', false)],
},
];
