import { STD, r } from '../refs.js';
import { AC_UNITS, REFRIG, CONDENSATE } from '../data.js';
import { ceilPick } from '../calc.js';
import { fmt } from '../ui.js';

const A = STD.AC;
const pickUnit = btu => ceilPick(AC_UNITS, btu);

export default [
{
  id: 'acquick', fav: true, short: 'หาขนาด แอร์', name: 'หาขนาดแอร์ (แบบเร็ว)', sub: 'พื้นที่ → BTU/h',
  inputs: [
    { id: 'room', type: 'pills', label: 'ประเภทห้อง (BTU/m² ตัวอย่าง)', cols: 2, custom: 'หรือพิมพ์ BTU/m² เอง', default: 800, options: [[700, 'ห้องนอน · 700'], [800, 'ห้องทำงาน · 800'], [900, 'ห้องรับแขก · 900'], [1000, 'ร้านค้า/ประชุม · 1000']] },
    { type: 'card' },
    { id: 'w', type: 'number', label: 'กว้าง', unit: 'm', default: 4 },
    { id: 'l', type: 'number', label: 'ยาว', unit: 'm', default: 5 },
    { id: 'ppl', adv: true, type: 'number', label: 'จำนวนคน', default: 2 },
    { id: 'sun', adv: true, type: 'toggle', label: 'โดนแดดบ่าย / ชั้นบนสุด (+10%)', default: false },
  ],
  compute(s) {
    const btu = Math.round((s.w * s.l * (Number(s.room) || 800) + Math.max(0, s.ppl - 2) * 600) * (s.sun ? 1.1 : 1));
    const u = pickUnit(btu);
    return { label: 'ขนาดเครื่องที่แนะนำ', value: u ? u.toLocaleString() : 'หลายเครื่อง', unit: 'BTU/h', demo: true, rows: [['ภาระคำนวณ', btu.toLocaleString() + ' BTU/h'], ['ตันความเย็น', fmt(btu / 12000, 2) + ' TR']] };
  },
  next: [{ label: 'ท่อน้ำยา', to: 'refrig' }],
  refs: [r('สภาวะออกแบบและภาระความเย็น', A, 'บท [ยังไม่ระบุ]', '', 'ค่า BTU/m² เป็นค่าตัวอย่างแบบประมาณ', false)],
},
{
  id: 'acload', fav: true, short: 'Cooling load', name: 'Cooling load (ละเอียด)', sub: 'ผนัง · กระจก · คน · แสง · อากาศภายนอก',
  inputs: [
    { type: 'card', title: 'เปลือกอาคาร' },
    { id: 'area', type: 'number', label: 'พื้นที่ห้อง', unit: 'm²', default: 60 },
    { id: 'wall', type: 'number', label: 'ผนังทึบภายนอก', unit: 'm²', default: 30 },
    { id: 'uw', adv: true, type: 'number', label: 'U ผนัง', unit: 'W/m²K', default: 2.0 },
    { id: 'dte', adv: true, type: 'number', label: 'ΔT เทียบเท่าผนัง', unit: 'K', default: 12 },
    { id: 'glass', type: 'number', label: 'กระจก', unit: 'm²', default: 12 },
    { id: 'sg', adv: true, type: 'number', label: 'ความร้อนแดดผ่านกระจก (SHGF×SC)', unit: 'W/m²', default: 250 },
    { id: 'roof', type: 'number', label: 'หลังคา/ฝ้าใต้หลังคา', unit: 'm²', default: 0 },
    { type: 'card', title: 'ภายใน' },
    { id: 'ppl', type: 'number', label: 'จำนวนคน', default: 8 },
    { id: 'lpd', type: 'number', label: 'แสงสว่าง', unit: 'W/m²', default: 10 },
    { id: 'eq', type: 'number', label: 'อุปกรณ์', unit: 'W', default: 1200 },
    { type: 'card', title: 'อากาศภายนอก' },
    { id: 'oa', adv: true, type: 'number', label: 'อากาศภายนอกต่อคน', unit: 'L/s', default: 10 },
    { id: 'dt', adv: true, type: 'number', label: 'ΔT ภายนอก-ภายใน', unit: 'K', default: 10 },
    { id: 'dw', adv: true, type: 'number', label: 'Δ ความชื้น', unit: 'g/kg', default: 8 },
    { id: 'sf', adv: true, type: 'number', label: 'เผื่อ', unit: '%', default: 10 },
  ],
  compute(s) {
    const wall = s.uw * s.wall * s.dte, glass = s.glass * s.sg + 5.8 * s.glass * s.dt, roof = s.roof * 1.5 * 20;
    const pS = s.ppl * 75, pL = s.ppl * 55, light = s.lpd * s.area, eq = s.eq;
    const q = s.ppl * s.oa, oaS = 1.23 * q * s.dt, oaL = 3.0 * q * s.dw;
    const sens = wall + glass + roof + pS + light + eq + oaS, lat = pL + oaL;
    const tot = (sens + lat) * (1 + s.sf / 100), btu = tot * 3.412;
    return { label: 'ภาระความเย็นรวม', value: Math.round(btu).toLocaleString(), unit: 'BTU/h', demo: true,
      rows: [['kW', fmt(tot / 1000, 2)], ['TR', fmt(btu / 12000, 2)], ['Sensible', fmt(sens / 1000, 2) + ' kW'], ['Latent', fmt(lat / 1000, 2) + ' kW'], ['SHR', fmt(sens / (sens + lat), 2)], ['BTU/m²', fmt(btu / s.area, 0)]] };
  },
  note: 'คน 75 W sensible + 55 W latent ต่อคน (งานสำนักงาน) · ค่าเริ่มต้นทั้งหมดเป็นค่าตัวอย่าง แก้ได้',
  refs: [r('การคำนวณภาระความเย็น', A, 'บท [ยังไม่ระบุ]', '', '', false), r('ความร้อนจากคน/อากาศภายนอก', STD.INTL, 'ASHRAE Fundamentals', '', 'ใช้แทนชั่วคราว', false)],
},
{
  id: 'refrig', fav: true, short: 'ท่อ น้ำยา', name: 'ขนาดท่อน้ำยาแอร์', sub: 'BTU · ความยาว → Liquid / Suction',
  inputs: [
    { id: 'c', type: 'pills', label: 'ขนาดเครื่อง (BTU/h)', cols: 4, default: 1, options: REFRIG.map((x, i) => [i, x[0]]) },
    { type: 'card' },
    { id: 'ref', type: 'select', label: 'น้ำยา', default: 'R32', options: [['R32', 'R32'], ['R410A', 'R410A']] },
    { id: 'l', type: 'number', label: 'ความยาวท่อ', unit: 'm', default: 8 },
    { id: 'h', type: 'number', label: 'ความสูงต่าง IN–OUT', unit: 'm', default: 3 },
    { id: 'std', adv: true, type: 'number', label: 'ความยาวที่บรรจุน้ำยามา', unit: 'm', default: 7.5 },
    { id: 'add', adv: true, type: 'number', label: 'เติมน้ำยาเพิ่มต่อเมตร', unit: 'g/m', default: 20 },
  ],
  compute(s) {
    const t = REFRIG[s.c], extra = Math.max(0, s.l - s.std) * s.add;
    return { label: 'ท่อ Liquid / Suction', value: `${t[1]} / ${t[2]}`, demo: true, rows: [['เติมน้ำยาเพิ่ม', fmt(extra, 0) + ' g'], ['ฉนวน', 'หุ้มแยกเส้น']], warn: s.l > s.std ? ['ท่อยาวเกินความยาวมาตรฐาน — ตรวจความยาวและความสูงสูงสุดตามคู่มือรุ่น'] : [] };
  },
  refs: [r('ขนาดท่อน้ำยาตามรุ่นเครื่อง', STD.MFR, '[รุ่นเครื่อง]', '', 'ค่าในแอพเป็นค่าทั่วไปของแอร์แยกส่วน', false), r('ฉนวนหุ้มท่อน้ำยา', A, 'ข้อ [ยังไม่ระบุ]', '', '', false)],
},
{
  id: 'condensate', name: 'ท่อน้ำทิ้งแอร์', sub: 'ตันความเย็นรวม → ขนาดท่อ',
  inputs: [{ id: 'tr', type: 'number', label: 'ตันความเย็นรวมที่ต่อท่อนี้', unit: 'TR', default: 10 }, { id: 'n', type: 'number', label: 'จำนวนเครื่อง', default: 4 }],
  compute(s) {
    const row = CONDENSATE.find(x => x[0] >= s.tr);
    return { label: 'ขนาดท่อน้ำทิ้ง', value: row ? row[1] : '> 2"', demo: true, rows: [['ความลาดเอียง', '≥ 1:100'], ['น้ำทิ้งประมาณ', fmt(s.tr * 0.4, 1) + ' L/h']] };
  },
  refs: [r('ท่อน้ำทิ้งเครื่องปรับอากาศ', A, 'ข้อ [ยังไม่ระบุ]', '', 'ตารางในแอพอิงแนว IMC 307', false)],
},
{
  id: 'ventac', name: 'ระบายอากาศ', sub: 'ACH หรือ L/s ต่อคน → CFM',
  inputs: [
    { id: 'm', type: 'seg', default: 'ach', options: [['ach', 'ตาม ACH'], ['ppl', 'ตามจำนวนคน']] },
    { type: 'card' },
    { id: 'area', type: 'number', label: 'พื้นที่', unit: 'm²', default: 20 },
    { id: 'h', type: 'number', label: 'ความสูงฝ้า', unit: 'm', default: 2.7 },
    { id: 'ach', type: 'number', label: 'อัตราเปลี่ยนอากาศ', unit: 'ครั้ง/ชม.', default: 10, show: s => s.m === 'ach' },
    { id: 'ppl', type: 'number', label: 'จำนวนคน', default: 10, show: s => s.m === 'ppl' },
    { id: 'lps', type: 'number', label: 'อากาศต่อคน', unit: 'L/s', default: 10, show: s => s.m === 'ppl' },
  ],
  compute(s) {
    const vol = s.area * s.h, m3h = s.m === 'ach' ? vol * s.ach : s.ppl * s.lps * 3.6;
    return { label: 'ปริมาณลม', value: fmt(m3h * 0.5886, 0), unit: 'CFM', demo: true, rows: [['m³/h', fmt(m3h, 0)], ['ACH', fmt(vol ? m3h / vol : 0, 1)]] };
  },
  refs: [r('อัตราการระบายอากาศขั้นต่ำตามประเภทห้อง', A, 'ตาราง [ยังไม่ระบุ]', '', '', false)],
},
{
  id: 'parking', name: 'ระบายอากาศที่จอดรถ', sub: 'ปริมาตร × ACH → พัดลม',
  inputs: [
    { id: 'area', type: 'number', label: 'พื้นที่จอดรถ', unit: 'm²', default: 2000 },
    { id: 'h', type: 'number', label: 'ความสูง', unit: 'm', default: 3 },
    { id: 'ach', type: 'number', label: 'อัตราเปลี่ยนอากาศ', unit: 'ครั้ง/ชม.', default: 6 },
    { id: 'fans', type: 'number', label: 'จำนวนพัดลม', default: 4 },
  ],
  compute(s) {
    const m3h = s.area * s.h * s.ach;
    return { label: 'ปริมาณลมต่อพัดลม', value: fmt(m3h / Math.max(1, s.fans) * 0.5886, 0), unit: 'CFM', demo: true, rows: [['รวม', fmt(m3h, 0) + ' m³/h'], ['รวม', fmt(m3h * 0.5886, 0) + ' CFM']] };
  },
  refs: [r('การระบายอากาศที่จอดรถ', 'กฎกระทรวงควบคุมอาคาร / ' + A, '', '', 'ACH เป็นค่าตัวอย่าง', false)],
},
];
