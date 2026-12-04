import { STD, r } from '../refs.js';
import { pumpPower, ceilPick } from '../calc.js';
import { fmt } from '../ui.js';

export default [
{
  id: 'fa', fav: true, short: 'แจ้งเหตุ เพลิงไหม้', name: 'ระบบแจ้งเหตุเพลิงไหม้', sub: 'จำนวนอุปกรณ์ตรวจจับ + จุดแจ้งเหตุด้วยมือ',
  inputs: [
    { id: 'det', type: 'seg', label: 'ชนิดอุปกรณ์ตรวจจับ', default: 'smoke', options: [['smoke', 'ควัน'], ['heat', 'ความร้อน']], onChange: s => { s.sp = s.det === 'smoke' ? 9 : 7; } },
    { type: 'card' },
    { id: 'w', type: 'number', label: 'กว้าง', unit: 'm', default: 20 },
    { id: 'l', type: 'number', label: 'ยาว', unit: 'm', default: 30 },
    { id: 'h', type: 'number', label: 'ความสูงเพดาน', unit: 'm', default: 3 },
    { id: 'sp', type: 'number', label: 'ระยะห่างระหว่างอุปกรณ์', unit: 'm', default: 9, help: 'ตามตารางในมาตรฐาน (ค่าตัวอย่าง)' },
    { id: 'travel', adv: true, type: 'number', label: 'ระยะเดินไกลสุดถึงจุดแจ้งเหตุ', unit: 'm', default: 45 },
  ],
  compute(s) {
    const nx = Math.ceil(s.l / s.sp), ny = Math.ceil(s.w / s.sp), n = nx * ny;
    const ms = Math.max(1, Math.ceil(s.travel / 30));
    return { label: 'จำนวนอุปกรณ์ตรวจจับ', value: n, unit: 'ตัว', demo: true, rows: [['การจัดวาง', nx + ' × ' + ny], ['พื้นที่ต่อตัว', fmt(s.w * s.l / n, 0) + ' m²'], ['จุดแจ้งเหตุด้วยมือ', '≥ ' + ms + ' จุด'], ['ความสูงติดตั้ง', '1.00–1.30 m']],
      warn: s.h > 10 ? ['เพดานสูงเกิน 10 m — ใช้อุปกรณ์ชนิดลำแสง/ดูดอากาศ ตรวจข้อกำหนด'] : [] };
  },
  refs: [r('มาตรฐานระบบแจ้งเหตุเพลิงไหม้', STD.FA, 'ตามชนิดอุปกรณ์และความสูงเพดาน', '', 'ระยะห่างในแอพเป็นค่าตัวอย่าง', false),
    r('อุปกรณ์แจ้งเหตุด้วยมือ: ระยะเข้าถึง ≤ 30 m · ติดสูง 1.00–1.30 m', 'วสท. 021002-19 (ฉบับก่อน)', 'ข้อ 8.7.1', '', 'ตรวจกับฉบับ 2567 อีกครั้ง', false)],
},
{
  id: 'em', fav: true, short: 'ไฟฉุกเฉิน ป้ายทางออก', name: 'ไฟฉุกเฉินและป้ายทางออก', sub: 'จำนวนโคมตามเส้นทางหนีไฟ',
  inputs: [
    { id: 'len', type: 'number', label: 'ความยาวเส้นทางหนีไฟ', unit: 'm', default: 60 },
    { id: 'sp', type: 'number', label: 'ระยะห่างโคมไฟฉุกเฉิน', unit: 'm', default: 10 },
    { id: 'turns', type: 'number', label: 'จุดเลี้ยว / ทางแยก / เปลี่ยนระดับ', default: 3 },
    { id: 'doors', type: 'number', label: 'ประตูทางออก', default: 2 },
    { id: 'signd', adv: true, type: 'number', label: 'ระยะมองเห็นป้าย', unit: 'm', default: 20 },
    { id: 'hr', adv: true, type: 'number', label: 'เวลาสำรองไฟ', unit: 'ชม.', default: 2 },
  ],
  compute(s) {
    const lamps = Math.ceil(s.len / s.sp) + s.turns + s.doors;
    const signs = Math.ceil(s.len / s.signd) + s.doors;
    return { label: 'โคมไฟฉุกเฉิน', value: lamps, unit: 'ชุด', demo: true, rows: [['ป้ายทางออก', signs + ' ชุด'], ['เวลาสำรอง', s.hr + ' ชม.']] };
  },
  refs: [r('มาตรฐานระบบไฟฟ้าแสงสว่างฉุกเฉินและป้ายทางออก', STD.EM, 'ตามประเภทอาคาร', '', 'ระยะห่าง/เวลาสำรองในแอพเป็นค่าตัวอย่าง', false), r('วงจรไฟฟ้าช่วยชีวิต', STD.EE, 'บทที่ 12', 'หน้า 12-1', '', true)],
},
{
  id: 'firepump', fav: true, short: 'ปั๊ม ดับเพลิง', name: 'ปั๊มดับเพลิงและน้ำสำรอง', sub: 'Q, แรงดัน → kW, ปริมาตรน้ำ',
  inputs: [
    { id: 'gpm', type: 'number', label: 'อัตราไหล', unit: 'gpm', default: 500 },
    { id: 'psi', type: 'number', label: 'แรงดันที่ต้องการ', unit: 'psi', default: 100 },
    { id: 'eff', adv: true, type: 'number', label: 'ประสิทธิภาพปั๊ม', unit: '%', default: 65 },
    { id: 'min', type: 'number', label: 'เวลาสำรองน้ำ', unit: 'นาที', default: 30 },
  ],
  compute(s) {
    const qLs = s.gpm * 0.0630902, head = s.psi * 0.70307;
    const kw = pumpPower({ qLs, headM: head, eff: s.eff });
    const vol = s.gpm * 3.785 * s.min / 1000;
    const mot = ceilPick([15, 18.5, 22, 30, 37, 45, 55, 75, 90, 110, 132, 160], kw * 1.15);
    return { label: 'มอเตอร์ปั๊มดับเพลิง', value: mot ?? '> 160', unit: 'kW', demo: true, rows: [['กำลังเพลา', fmt(kw, 1) + ' kW'], ['น้ำสำรอง', fmt(vol, 1) + ' m³'], ['Q', fmt(qLs, 1) + ' L/s'], ['Head', fmt(head, 0) + ' m']],
      warn: ['ปั๊มดับเพลิงต้องรับไฟจากวงจรช่วยชีวิต และเลือกตามกราฟปั๊มที่รับรองแล้ว'] };
  },
  next: [{ label: 'รวมเข้าถังเก็บน้ำ', to: 'tank' }],
  refs: [r('ระบบดับเพลิงด้วยน้ำ / ปั๊มดับเพลิง', STD.FP, '[ยังไม่ระบุ]', '', 'อัตราไหลและเวลาสำรองเป็นค่าตัวอย่าง', false), r('วงจรไฟฟ้าช่วยชีวิต', STD.EE, 'บทที่ 12', 'หน้า 12-1', '', true)],
},
{
  id: 'sprinkler', name: 'หัวกระจายน้ำดับเพลิง', sub: 'พื้นที่ × ระดับความเสี่ยง → จำนวนหัว',
  inputs: [
    { id: 'haz', type: 'seg', label: 'ระดับความเสี่ยง', default: 'l', options: [['l', 'ต่ำ'], ['o', 'ปานกลาง'], ['x', 'สูง']], onChange: s => { s.cov = { l: 20.9, o: 12.1, x: 9.3 }[s.haz]; } },
    { type: 'card' },
    { id: 'area', type: 'number', label: 'พื้นที่ป้องกัน', unit: 'm²', default: 600 },
    { id: 'cov', type: 'number', label: 'พื้นที่ครอบคลุมต่อหัว', unit: 'm²', default: 20.9 },
  ],
  compute(s) {
    const n = Math.ceil(s.area / s.cov), sp = Math.sqrt(s.cov);
    return { label: 'จำนวนหัวกระจายน้ำ', value: n, unit: 'หัว', demo: true, rows: [['ระยะห่างประมาณ', fmt(sp, 1) + ' m'], ['พื้นที่ต่อหัว', s.cov + ' m²']] };
  },
  refs: [r('ระบบหัวกระจายน้ำดับเพลิง', STD.FP, '[ยังไม่ระบุ]', '', 'พื้นที่ครอบคลุมในแอพอิงแนว NFPA 13', false)],
},
];
