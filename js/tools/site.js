import { STD, r } from '../refs.js';
import { breakerFor, cableFor } from '../calc.js';
import { fmt, esc } from '../ui.js';

const TESTS = {
  ir: ['ความต้านทานฉนวน', 'MΩ', 1, 'min'],
  gr: ['ความต้านทานดิน', 'Ω', 5, 'max'],
  pp: ['ทดสอบแรงดันท่อน้ำ (แรงดันตก)', 'bar', 0, 'max'],
  rf: ['ทดสอบรั่วท่อน้ำยา (แรงดันตก)', 'psi', 0, 'max'],
};

export default [
{ link: '#/mdb', fav: true, id: 'mdb-link', short: 'ไดอะแกรม ตู้ MDB', name: 'ไดอะแกรมไฟฟ้า ตู้ MDB (อัตโนมัติ)', sub: 'จากตารางโหลดที่บันทึก → Single line diagram · PDF · Excel' },
{ link: '#/t/load', fav: true, id: 'load-link', short: 'ตาราง โหลด', name: 'ตารางโหลด (Load schedule)', sub: '1φ / 3φ · Excel · PDF' },
{
  id: 'temp', fav: false, short: 'ไฟฟ้า ชั่วคราว', name: 'ไฟฟ้าชั่วคราวในไซต์', sub: 'รายการเครื่องมือ → kVA, CB, สาย',
  inputs: [
    { id: 'rows', type: 'rows', title: { id: 'name', label: 'อุปกรณ์', type: 'text' }, newRow: { name: 'อุปกรณ์ใหม่', kw: 1, qty: 1, df: 100 }, addLabel: 'เพิ่มอุปกรณ์',
      default: [{ name: 'ทาวเวอร์เครน', kw: 45, qty: 1, df: 100 }, { name: 'เครื่องเชื่อม', kw: 10, qty: 3, df: 60 }, { name: 'ไฟส่องสว่างไซต์', kw: 0.4, qty: 20, df: 100 }, { name: 'ปั๊มน้ำ', kw: 2.2, qty: 2, df: 80 }],
      fields: [{ id: 'kw', label: 'kW/ชิ้น', type: 'number' }, { id: 'qty', label: 'จำนวน', type: 'number' }, { id: 'df', label: 'ใช้พร้อมกัน %', type: 'number' }] },
    { type: 'card' },
    { id: 'pf', adv: true, type: 'number', label: 'Power factor', default: 0.8 },
  ],
  compute(s) {
    const kw = s.rows.reduce((a, x) => a + (Number(x.kw) || 0) * (Number(x.qty) || 0) * (Number(x.df) || 0) / 100, 0);
    const kva = kw / s.pf, i = kva * 1000 / (Math.sqrt(3) * 400), b = breakerFor(i, false), c = cableFor(b.at || 0, 'nyy', 40, 1, 3);
    return { label: 'โหลดไฟฟ้าชั่วคราว', value: fmt(kva, 1), unit: 'kVA', demo: true, rows: [['kW', fmt(kw, 1)], ['กระแส 3φ', fmt(i, 0) + ' A'], ['CB เมน', (b.at ?? '–') + ' AT'], ['สาย NYY', c.size ? c.size + ' mm²' : '–']],
      warn: ['วงจรเต้ารับในไซต์ต้องมีเครื่องตัดไฟรั่ว และตรวจข้อกำหนดบทที่ 14'] };
  },
  refs: [r('การติดตั้งไฟฟ้าชั่วคราว', STD.EE, 'บทที่ 14', 'หน้า 14-1', '', true)],
},
{
  id: 'tests', fav: true, short: 'บันทึก ผลทดสอบ', name: 'บันทึกผลทดสอบตรวจรับ', sub: 'ฉนวน · ดิน · แรงดันท่อ · รั่วน้ำยา',
  inputs: [
    { id: 'rows', type: 'rows', title: { id: 'loc', label: 'ตำแหน่ง/วงจร', type: 'text' }, newRow: { loc: 'จุดทดสอบ', kind: 'ir', val: '', crit: 1 }, addLabel: 'เพิ่มผลทดสอบ',
      default: [{ loc: 'LP-1 วงจร C1', kind: 'ir', val: 50, crit: 1 }, { loc: 'หลักดิน MDB', kind: 'gr', val: 3.2, crit: 5 }],
      fields: [{ id: 'kind', label: 'ชนิด', type: 'select', options: Object.entries(TESTS).map(([k, v]) => [k, v[0]]) }, { id: 'val', label: 'ค่าที่วัด', type: 'number' }, { id: 'crit', label: 'เกณฑ์', type: 'number' }] },
  ],
  compute(s) {
    let pass = 0, fail = 0;
    const rows = s.rows.map(x => {
      const t = TESTS[x.kind], v = Number(x.val), c = Number(x.crit);
      const ok = x.val === '' ? null : t[3] === 'min' ? v >= c : v <= c;
      if (ok === true) pass++; if (ok === false) fail++;
      return `<tr><td>${esc(x.loc)}</td><td>${esc(t[0])}</td><td>${x.val === '' ? '–' : esc(v) + ' ' + t[1]}</td><td>${t[3] === 'min' ? '≥' : '≤'} ${esc(c)}</td><td>${ok === null ? '' : ok ? '<span class="tag ok">ผ่าน</span>' : '<span class="tag bad">ไม่ผ่าน</span>'}</td></tr>`;
    }).join('');
    return { label: 'ผลทดสอบ', value: `${pass} ผ่าน · ${fail} ไม่ผ่าน`, status: fail ? ['fail', 'มีรายการไม่ผ่าน'] : ['ok', 'ผ่านทั้งหมด'],
      extra: `<div class="card"><h2>สรุปสำหรับพิมพ์ / PDF</h2><table class="t"><tr><th>ตำแหน่ง</th><th>ชนิด</th><th>วัดได้</th><th>เกณฑ์</th><th></th></tr>${rows}</table>
        <div style="margin-top:8px"><button class="btn" type="button" onclick="window.print()">พิมพ์ / บันทึก PDF</button></div></div>` };
  },
  note: 'เกณฑ์เริ่มต้น (ฉนวน ≥ 1 MΩ, ดิน ≤ 5 Ω) เป็นค่าตัวอย่าง แก้ได้ทุกแถว',
  refs: [r('ความต้านทานดิน', STD.EE, 'ข้อ 4.27', 'หน้า 4-14 ถึง 4-15', '', true), r('การทดสอบความต้านทานฉนวน', STD.INTL, 'IEC 60364-6', '', 'ใช้แทนชั่วคราว', false)],
},
{
  id: 'boq', fav: false, short: 'ถอดปริมาณ BOQ', name: 'ถอดปริมาณ (BOQ)', sub: 'รายการ × จำนวน + เผื่อเสีย',
  inputs: [
    { id: 'rows', type: 'rows', title: { id: 'item', label: 'รายการ', type: 'text' }, newRow: { item: 'รายการใหม่', unit: 'ม.', qty: 0, waste: 5, price: 0 }, addLabel: 'เพิ่มรายการ',
      default: [{ item: 'สาย IEC 01 2.5 mm²', unit: 'ม.', qty: 300, waste: 10, price: 12 }, { item: 'ท่อ EMT 1/2"', unit: 'เส้น', qty: 40, waste: 5, price: 95 }, { item: 'กล่องพักสาย 4×4', unit: 'ชิ้น', qty: 30, waste: 0, price: 25 }],
      fields: [{ id: 'qty', label: 'จำนวน', type: 'number' }, { id: 'waste', label: 'เผื่อ %', type: 'number' }, { id: 'price', label: 'ราคา/หน่วย', type: 'number' }, { id: 'unit', label: 'หน่วย', type: 'text' }], cols: 4 },
  ],
  compute(s) {
    let sum = 0;
    const rows = s.rows.map(x => {
      const q = (Number(x.qty) || 0) * (1 + (Number(x.waste) || 0) / 100), amt = q * (Number(x.price) || 0); sum += amt;
      return `<tr><td>${esc(x.item)}</td><td>${fmt(Math.ceil(q), 0)} ${esc(x.unit)}</td><td style="text-align:right">${fmt(amt, 0)}</td></tr>`;
    }).join('');
    return { label: 'ราคารวม (ค่าของ)', value: fmt(sum, 0), unit: 'บาท', rows: [['รายการ', s.rows.length]],
      extra: `<div class="card"><h2>สรุปปริมาณ</h2><table class="t"><tr><th>รายการ</th><th>สั่งซื้อ</th><th style="text-align:right">บาท</th></tr>${rows}</table></div>` };
  },
  refs: [r('ถอดปริมาณ', 'แนวปฏิบัติงานก่อสร้าง', '', '', 'ไม่มีข้อกำหนดใน วสท.', false)],
},
{
  id: 'support', name: 'ระยะจับยึดท่อ', sub: 'ชนิด/ขนาดท่อ → ระยะสูงสุด',
  inputs: [
    { id: 'kind', type: 'select', label: 'ชนิดท่อ', default: 'emt', options: [['emt', 'ท่อโลหะบาง EMT'], ['imc', 'ท่อโลหะหนาปานกลาง IMC'], ['rsc', 'ท่อโลหะหนา RSC'], ['pvc', 'ท่ออโลหะแข็ง PVC']] },
    { id: 'size', type: 'select', label: 'ขนาด', default: '1/2', options: [['1/2', '1/2"–1"'], ['1', '1 1/4"–2"'], ['2', '2 1/2" ขึ้นไป']] },
    { id: 'run', type: 'number', label: 'ความยาวแนวท่อ', unit: 'm', default: 30 },
  ],
  compute(s) {
    const tbl = { emt: [3, 3, 3], imc: [3, 3.6, 4.2], rsc: [3, 3.6, 4.2], pvc: [0.9, 1.5, 1.8] };
    const sp = tbl[s.kind][{ '1/2': 0, '1': 1, '2': 2 }[s.size]];
    return { label: 'ระยะจับยึดสูงสุด', value: sp, unit: 'm', demo: true, rows: [['จำนวนตัวยึด', Math.ceil(s.run / sp) + 1 + ' ตัว'], ['ห่างจากกล่อง', '≤ 0.9 m (ค่าตัวอย่าง)']] };
  },
  refs: [r('ระยะจับยึดท่ออโลหะแข็ง', STD.EE, 'ตารางที่ 5-5 (ก)', 'หน้า 5-16', '', true), r('ท่อโลหะหนา/หนาปานกลาง/บาง', STD.EE, 'ข้อ 5.4', 'หน้า 5-10', '', true), r('ระยะจับยึดสายในแนวดิ่ง', STD.EE, 'ตารางที่ 5-2', 'หน้า 5-4', '', true)],
},
];
