import { STD, r } from '../refs.js';
import { CB_STD, WIRE_SIZES, AMPACITY, CONDUIT, WIRE_OD, WIRE_TYPES, R20, TX_STD, GEN_STD, METER } from '../data.js';
import { current, breakerFor, cableFor, groundFor, fill, voltageDrop, lumens, capacitorKvar, pullBox, ceilPick, round } from '../calc.js';
import { fmt, esc } from '../ui.js';
import { summarize } from '../sld.js';
import { exportLoadXlsx, savePanel } from '../panels.js';

const E = STD.EE;
const wireTypeOpts = Object.entries(WIRE_TYPES);
const sizeOpts = WIRE_SIZES.map(s => [s, s + ' mm²']);
const ph = [[1, '1 เฟส 230 V'], [3, '3 เฟส 400 V']];
const V = p => (p === 3 ? 400 : 230);

export default [
{
  id: 'cable', fav: true, short: 'ขนาดสาย ตาม CB', name: 'ขนาดสายตามเบรกเกอร์', sub: 'AT → mm² + สายดิน',
  inputs: [
    { type: 'card', title: 'พิกัดเบรกเกอร์ (AT)' },
    { id: 'at', type: 'pills', label: '', cols: 5, custom: 'หรือพิมพ์พิกัด CB เอง (A)', default: 32, options: [16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400].map(x => [x, x]) },
    { type: 'card' },
    { id: 'phase', type: 'seg', default: 1, options: ph },
    { id: 'type', type: 'select', label: 'ชนิดสาย', default: 'iec01', options: wireTypeOpts.map(([k, l]) => [k, l.replace(' 1C', '')]) },
    { id: 'method', adv: true, type: 'select', label: 'วิธีเดินสาย', default: 'conduit', options: [['conduit', 'ในท่อ ในอากาศ (กลุ่ม 2)']], help: 'วิธีอื่น (ฝังดิน, รางเคเบิล) รอคีย์ตาราง 5-23, 5-30 ถึง 5-33' },
    { id: 't', adv: true, type: 'number', label: 'อุณหภูมิแวดล้อม', unit: '°C', default: 40 },
    { id: 'n', adv: true, type: 'number', label: 'จำนวนวงจรในท่อเดียวกัน', default: 1 },
  ],
  compute(s) {
    const c = cableFor(s.at, s.type, s.t, Math.round(s.n) || 1, s.phase);
    const g = groundFor(s.at);
    return {
      label: 'ขนาดสายไฟ', value: c.size ?? 'เกินตาราง', unit: c.size ? 'mm²' : '', demo: true,
      rows: [['พิกัดสาย', c.amp ? c.amp + ' A' : '–'], ['ตัวคูณรวม', fmt(c.factor, 2)], ['หลังปรับค่า', c.derated ? fmt(c.derated, 1) + ' A' : '–'], ['สายดิน', g ? g + ' mm²' : '–']],
      status: c.size ? ['ok', 'ผ่าน'] : ['fail', 'เลือกไม่ได้'],
    };
  },
  next: [{ label: 'เลือกขนาดท่อ', to: 'conduit' }, { label: 'ตรวจแรงดันตก', to: 'vd' }],
  refs: [r('พิกัดกระแสสาย PVC ในท่อในอากาศ', E, 'ตารางที่ 5-20', 'หน้า 5-35', 'ค่าในแอพเป็นค่าตัวอย่าง', true),
    r('พิกัดกระแสสาย XLPE ในท่อในอากาศ', E, 'ตารางที่ 5-27', 'หน้า 5-41', '', true),
    r('ตัวคูณปรับอุณหภูมิที่ต่างจาก 40 °C', E, 'ตารางที่ 5-43', 'หน้า 5-61', 'แอพใช้สูตร √((Tc−T)/(Tc−40)) ระหว่างรอคีย์ตาราง', true),
    r('ตัวคูณปรับหลายกลุ่มวงจร', E, 'ตารางที่ 5-8', 'หน้า 5-30', '', true),
    r('ขนาดต่ำสุดของสายดินของบริภัณฑ์', E, 'ตารางที่ 4-2 · ข้อ 4.20', 'หน้า 4-13', '', true)],
},
{
  id: 'breaker', fav: false, name: 'หาขนาดเบรกเกอร์', sub: 'kW → AT',
  inputs: [
    { id: 'phase', type: 'seg', default: 1, options: ph },
    { type: 'card' },
    { id: 'kw', type: 'number', label: 'กำลังไฟฟ้า', unit: 'kW', default: 3.5 },
    { id: 'pf', adv: true, type: 'number', label: 'Power factor', default: 0.9 },
    { id: 'cont', type: 'toggle', label: 'โหลดต่อเนื่อง (×1.25)', default: true },
  ],
  compute(s) {
    const i = current(s.kw, s.pf, s.phase, V(s.phase));
    const b = breakerFor(i, s.cont);
    return { label: 'เบรกเกอร์ที่แนะนำ', value: b.at ?? 'เกิน 4000', unit: 'AT', rows: [['กระแสโหลด', fmt(i, 1) + ' A'], ['กระแสออกแบบ', fmt(b.design, 1) + ' A'], ['ขั้ว', s.phase === 3 ? '3P · 400 V' : '1P/2P · 230 V']] };
  },
  next: [{ label: 'หาขนาดสาย', to: 'cable' }],
  refs: [r('วงจรย่อย', E, 'ข้อ 3.1', 'หน้า 3-1', '', true), r('การป้องกันกระแสเกิน', E, 'ข้อ 3.3', 'หน้า 3-6', '', true)],
},
{
  id: 'conduit', fav: true, short: 'สายในท่อ / ราง', name: 'จำนวนสายในท่อ / ราง', sub: 'เลือก % เกณฑ์ได้ · แสดง % บรรจุจริง',
  inputs: [
    { type: 'card', title: 'ท่อ / ราง' },
    { id: 'ct', type: 'select', label: 'ชนิด', default: 'emt', options: Object.entries(CONDUIT).map(([k, v]) => [k, v[0]]), onChange: s => { s.cs = 0; } },
    { id: 'cs', type: 'select', label: 'ขนาด', default: 1, options: s => CONDUIT[s.ct][1].map((x, i) => [i, x[0]]) },
    { type: 'card', title: 'เกณฑ์การบรรจุ' },
    { id: 'lm', type: 'seg', default: 'eit', options: [['eit', 'ตาม วสท. (อัตโนมัติ)'], ['custom', 'กำหนด % เอง']] },
    { id: 'pct', type: 'pills', label: 'เลือก % สูงสุดที่ยอมให้บรรจุ', cols: 5, custom: 'หรือพิมพ์ % เอง', default: 40, options: [[20, '20%'], [31, '31%'], [40, '40%'], [53, '53%'], [60, '60%']], show: s => s.lm === 'custom' },
    { type: 'card', title: 'สายไฟในท่อ' },
    { id: 'g', type: 'rows', default: [{ type: 'iec01', size: '2.5', n: 6 }, { type: 'iec01', size: '2.5', n: 1 }], newRow: { type: 'iec01', size: '2.5', n: 1 }, addLabel: 'เพิ่มสายอีกขนาด (เช่น สายดิน)',
      fields: [{ id: 'type', label: 'ชนิด', type: 'select', options: wireTypeOpts }, { id: 'size', label: 'ขนาด', type: 'select', options: WIRE_SIZES.map(x => [String(x), x + ' mm²']) }, { id: 'n', label: 'จำนวน', type: 'number' }] },
  ],
  compute(s) {
    const c = CONDUIT[s.ct], row = c[1][Math.min(Number(s.cs), c[1].length - 1)];
    const ww = s.ct === 'ww';
    const area = ww ? row[1] * row[2] : Math.PI * row[1] ** 2 / 4;
    const ods = [];
    s.g.forEach(g => { const od = WIRE_OD[g.type][WIRE_SIZES.indexOf(Number(g.size))]; for (let i = 0; i < (Number(g.n) || 0); i++) ods.push(od); });
    const f = fill(area, ods);
    const auto = ww ? 20 : f.limit;
    const limit = s.lm === 'custom' ? Number(s.pct) || auto : auto;
    const ok = f.pct <= limit && (!ww || ods.length <= 30);
    const g0 = s.g[0], od0 = g0 ? WIRE_OD[g0.type][WIRE_SIZES.indexOf(Number(g0.size))] : 0;
    const left = od0 ? Math.max(0, Math.floor((area * limit / 100 - f.wires) / (Math.PI * od0 * od0 / 4))) : 0;
    return { label: `${c[0]} ${row[0]} · สาย ${ods.length} เส้น · บรรจุจริงคิดเป็น`, value: fmt(f.pct, 1) + '%', demo: true,
      rows: [['เกณฑ์ที่ใช้', '≤ ' + fmt(limit, 1) + '%' + (s.lm === 'custom' ? ' (กำหนดเอง)' : ' (วสท.)')], ['ใช้ไป / เกณฑ์', fmt(limit ? f.pct / limit * 100 : 0, 0) + '%'],
        ['พื้นที่ภายใน', fmt(area, 0) + ' mm²'], ['พื้นที่สายรวม', fmt(f.wires, 0) + ' mm²'], ['ใส่เพิ่มได้อีก', g0 ? `${left} เส้น (${g0.size} mm²)` : '–'], ['เกณฑ์ วสท.', '≤ ' + auto + '%']],
      status: ok ? ['ok', 'ผ่าน'] : ['fail', 'เกิน'],
      extra: `<div class="card"><div style="display:flex;justify-content:space-between;font-size:13px;color:var(--muted)"><span>บรรจุจริง ${fmt(f.pct, 1)}%</span><span>เกณฑ์ ${fmt(limit, 1)}%</span></div>
        <div style="height:14px;border-radius:9px;background:#F1F5F9;overflow:hidden;margin-top:6px;position:relative"><div style="height:100%;width:${Math.min(100, f.pct)}%;background:${ok ? 'var(--ok)' : 'var(--bad)'}"></div><div style="position:absolute;top:0;bottom:0;left:${Math.min(100, limit)}%;width:2px;background:#111827"></div></div>
        <div style="font-size:12px;color:var(--muted);margin-top:4px">แถบ = % ของพื้นที่หน้าตัดท่อ · เส้นดำ = เกณฑ์</div></div>`,
      warn: [...(ww && ods.length > 30 ? ['Wireway: สายที่มีกระแสไหลไม่ควรเกิน 30 เส้น'] : []), ...(s.lm === 'custom' && limit > auto ? [`% ที่กำหนดเกินเกณฑ์ วสท. (${auto}%)`] : [])] };
  },
  refs: [r('การบรรจุสายในท่อ (Conduit fill)', E, 'ตารางที่ 5-3', 'หน้า 5-5', '1 เส้น 53% · 2 เส้น 31% · เกิน 2 เส้น 40%', true),
    r('รางเดินสาย (Wireways)', E, 'ข้อ 5.12', 'หน้า 5-18', '≤ 20% ของพื้นที่หน้าตัด · สายที่มีกระแส ≤ 30 เส้น', true),
    r('จำนวนสูงสุดของสายขนาดเดียวกันในท่อ', E, 'ภาคผนวก ฎ', 'หน้า ฎ-1', '', true),
    r('Ø นอกของสายรวมฉนวน', STD.TIS11, 'ตามชนิดสาย', '', 'ค่าตัวอย่าง', false)],
},
{
  id: 'load', fav: true, short: 'ตาราง โหลด', name: 'ตารางโหลด (Load schedule)', sub: '1φ / 3φ · Excel · PDF · ต่อไดอะแกรม MDB',
  inputs: [
    { id: 'system', type: 'seg', default: 3, options: [[1, '1 เฟส 230 V'], [3, '3 เฟส 400/230 V']] },
    { type: 'card' },
    { id: 'panel', type: 'text', label: 'ชื่อตู้', default: 'LP-1' },
    { id: 'df', type: 'number', label: 'Demand factor รวม', unit: '%', default: 100, help: 'ตาม ตาราง 3-1 ถึง 3-3' },
    { type: 'card', title: 'วงจร' },
    { id: 'rows', type: 'rows', title: { id: 'name', label: 'ชื่อวงจร', type: 'text' }, newRow: { name: 'วงจรใหม่', va: 1000, cb: 16, ph: 'A' }, addLabel: 'เพิ่มวงจร',
      default: [{ name: 'แสงสว่าง ชั้น 1', va: 1200, cb: 16, ph: 'A' }, { name: 'เต้ารับ ห้องทำงาน', va: 1800, cb: 20, ph: 'B' }, { name: 'เต้ารับ ห้องประชุม', va: 1440, cb: 20, ph: 'C' }, { name: 'แอร์ 18,000 BTU', va: 2100, cb: 20, ph: 'A' }],
      fields: [{ id: 'va', label: 'VA', type: 'number' }, { id: 'cb', label: 'CB (A)', type: 'select', options: CB_STD.slice(0, 12).map(x => [x, x]) },
        { id: 'ph', label: 'เฟส', type: 'select', options: (row, s) => (Number(s.system) === 1 ? [['L', 'L']] : [['A', 'A'], ['B', 'B'], ['C', 'C'], ['ABC', '3φ']]) }] },
  ],
  compute(s) {
    const p = summarize(s), three = p.system === 3;
    const mx = Math.max(p.sum.A, p.sum.B, p.sum.C);
    const bar = ph => `<div style="display:grid;grid-template-columns:24px 1fr 120px;gap:8px;align-items:center;font-size:13px"><b>${ph}</b><div style="height:10px;border-radius:9px;background:#F1F5F9;overflow:hidden"><div style="height:100%;background:var(--ink-c);width:${mx ? p.sum[ph] / mx * 100 : 0}%"></div></div><span style="text-align:right">${fmt(p.sum[ph], 0)} VA · ${fmt(p.sum[ph] / 230, 1)} A</span></div>`;
    return { label: `โหลดรวม ${s.panel} (หลังคิด DF)`, value: fmt(p.demand / 1000, 2), unit: 'kVA', demo: true,
      extra: three ? `<div class="card" style="display:flex;flex-direction:column;gap:8px"><h2 style="margin:0">สมดุลเฟส</h2>${['A', 'B', 'C'].map(bar).join('')}</div>` : '',
      rows: [[three ? 'กระแสเฟสสูงสุด' : 'กระแสโหลด', fmt(p.iMax, 1) + ' A'], ['CB เมนตู้', (p.mainAt ?? '–') + ' AT'], ['สายป้อน', p.feeder ? p.feeder + ' mm²' : '–'], ...(three ? [['ไม่สมดุล', fmt(p.unbalance, 0) + '%']] : [['จำนวนวงจร', s.rows.length]])],
      status: three && p.unbalance > 20 ? ['warn', 'ไม่สมดุล > 20%'] : ['ok', three ? 'สมดุลดี' : '1 เฟส'] };
  },
  acts: [{ label: 'Excel', act: 'xlsx' }, { label: 'PDF', act: 'pdf' }],
  actions: {
    xlsx: s => exportLoadXlsx(s),
    pdf: s => { location.hash = '#/print/load'; },
  },
  afterSave: s => { savePanel(s); return { title: 'บันทึกตู้ ' + s.panel + ' แล้ว', html: `<div class="note" style="padding:0">ตู้นี้ถูกเก็บในโปรเจคปัจจุบัน ใช้สร้างไดอะแกรมตู้ MDB ได้ทันที</div>
    <a class="btn solid" href="#/mdb" style="justify-content:center">สร้างไดอะแกรมไฟฟ้า (ตู้ MDB อัตโนมัติ)</a>
    <button class="btn" type="button" data-act="xlsx" style="justify-content:center">ดาวน์โหลด Excel ตารางโหลด</button>
    <a class="btn" href="#/print/load" style="justify-content:center">พิมพ์ / บันทึก PDF</a>` }; },
  next: [{ label: 'ไดอะแกรม MDB', href: '#/mdb' }],
  refs: [r('ดีมานด์แฟกเตอร์โหลดแสงสว่าง', E, 'ตารางที่ 3-1', 'หน้า 3-4', '', true), r('ดีมานด์แฟกเตอร์เต้ารับ (ไม่ใช่ที่อยู่อาศัย)', E, 'ตารางที่ 3-2', 'หน้า 3-5', '', true),
    r('ดีมานด์แฟกเตอร์เครื่องใช้ไฟฟ้าทั่วไป', E, 'ตารางที่ 3-3', 'หน้า 3-5', '', true), r('ดีมานด์แฟกเตอร์เครื่องปรับอากาศ', E, 'ภาคผนวก ฌ', 'หน้า ฌ-1', '', true),
    r('ค่าโคอินซิเดนต์แฟกเตอร์ อาคารชุด', E, 'ตารางที่ 9-5, 9-6', 'หน้า 9-9', '', true), r('สายป้อน', E, 'ข้อ 3.2', 'หน้า 3-3', '', true)],
},
{
  id: 'light', name: 'ค่าแสงสว่าง (Lumen method)', sub: 'lux → จำนวนโคม',
  inputs: [
    { id: 'room', type: 'select', label: 'ประเภทห้อง (lux เป้าหมายตัวอย่าง)', default: '300', options: [['300', 'สำนักงานทั่วไป · 300'], ['500', 'งานละเอียด / ห้องเขียนแบบ · 500'], ['200', 'ห้องประชุม / ห้องเรียน · 200'], ['100', 'ทางเดิน / บันได · 100'], ['75', 'ที่จอดรถ · 75']], onChange: s => { s.e = Number(s.room); } },
    { type: 'card' },
    { id: 'w', type: 'number', label: 'กว้าง', unit: 'm', default: 6 },
    { id: 'l', type: 'number', label: 'ยาว', unit: 'm', default: 8 },
    { id: 'e', type: 'number', label: 'lux เป้าหมาย', default: 300 },
    { id: 'f', type: 'number', label: 'ลูเมนต่อโคม', unit: 'lm', default: 3600 },
    { id: 'cu', adv: true, type: 'number', label: 'CU', default: 0.6 },
    { id: 'mf', adv: true, type: 'number', label: 'MF', default: 0.8 },
    { id: 'w1', adv: true, type: 'number', label: 'วัตต์ต่อโคม', unit: 'W', default: 36 },
  ],
  compute(s) {
    const a = s.w * s.l, L = lumens({ e: s.e, area: a, flux: s.f, cu: s.cu, mf: s.mf });
    return { label: 'จำนวนโคมที่ต้องใช้', value: L.n, unit: 'โคม', demo: true, rows: [['ได้จริง', fmt(L.lux, 0) + ' lux'], ['พื้นที่', fmt(a, 1) + ' m²'], ['กำลังไฟรวม', fmt(L.n * s.w1, 0) + ' W'], ['W/m²', fmt(a ? L.n * s.w1 / a : 0, 1)]] };
  },
  next: [{ label: 'ใส่ตารางโหลด', to: 'load' }],
  refs: [r('ค่าความส่องสว่างตามประเภทพื้นที่', STD.TIEA, 'ตามประเภทห้อง', '', 'ไม่ใช่เล่ม วสท. · lux ในรายการเป็นค่าตัวอย่าง', false), r('โคมไฟฟ้า', E, 'ข้อ 6.1', 'หน้า 6-1', '', true)],
},
{
  id: 'vd', name: 'แรงดันตก', sub: '%VD จากขนาดสายและระยะ',
  inputs: [
    { id: 'phase', type: 'seg', default: 1, options: ph },
    { type: 'card' },
    { id: 'size', type: 'select', label: 'ขนาดสาย', default: '6', options: WIRE_SIZES.map(x => [String(x), x + ' mm²']) },
    { id: 'len', type: 'number', label: 'ความยาวสาย (ทางเดียว)', unit: 'm', default: 40 },
    { id: 'i', type: 'number', label: 'กระแสโหลด', unit: 'A', default: 25 },
    { id: 'pf', adv: true, type: 'number', label: 'Power factor', default: 0.9 },
    { id: 'lim', adv: true, type: 'number', label: 'เกณฑ์ที่ยอมรับ', unit: '%', default: 3, help: 'ตามภาคผนวก ฐ' },
  ],
  compute(s) {
    const v = V(s.phase), d = voltageDrop({ size: Number(s.size), lenM: s.len, amps: s.i, phase: s.phase, v, pf: s.pf });
    if (!d) return { label: 'แรงดันตก', value: '–' };
    return { label: 'แรงดันตก', value: fmt(d.pct, 2) + '%', rows: [['แรงดันตก', fmt(d.vd, 1) + ' V'], ['แรงดันปลายทาง', fmt(v - d.vd, 1) + ' V']], status: d.pct <= s.lim ? ['ok', 'ผ่าน'] : ['fail', 'เกินเกณฑ์'] };
  },
  note: 'R ตัวนำทองแดงจาก IEC 60228 ปรับเป็น ~70°C, X = 0.09 Ω/km (ค่าประมาณ)',
  refs: [r('แรงดันตก (Voltage Drop)', E, 'ภาคผนวก ฐ', 'หน้า ฐ-1', '', true), r('ความต้านทานตัวนำ', STD.INTL, 'IEC 60228', '', '', false)],
},
{
  id: 'ground', name: 'ขนาดสายดิน', sub: 'ตาราง 4-1 / 4-2',
  inputs: [
    { id: 'kind', type: 'seg', default: 'eq', options: [['eq', 'สายดินบริภัณฑ์'], ['ge', 'สายต่อหลักดิน']] },
    { type: 'card' },
    { id: 'at', type: 'number', label: 'พิกัด CB (สายดินบริภัณฑ์)', unit: 'A', default: 100, show: s => s.kind === 'eq' },
    { id: 'main', type: 'select', label: 'ขนาดสายประธาน (สายต่อหลักดิน)', default: '50', options: WIRE_SIZES.map(x => [String(x), x + ' mm²']), show: s => s.kind === 'ge' },
  ],
  compute(s) {
    if (s.kind === 'eq') { const g = groundFor(s.at); return { label: 'สายดินของบริภัณฑ์', value: g ?? '–', unit: 'mm²', demo: true, rows: [['พิกัด CB', s.at + ' A']], warn: ['แผงย่อย/มอเตอร์บางกรณีกำหนดขั้นต่ำ 4 mm² — ดูข้อกำหนดเฉพาะ'] }; }
    const m = Number(s.main);
    const g = m <= 35 ? 10 : m <= 50 ? 16 : m <= 95 ? 25 : m <= 185 ? 35 : m <= 300 ? 50 : 70;
    return { label: 'สายต่อหลักดิน', value: g, unit: 'mm²', demo: true, rows: [['สายประธาน', m + ' mm²']] };
  },
  refs: [r('ขนาดต่ำสุดของสายต่อหลักดิน', E, 'ตารางที่ 4-1 · ข้อ 4.19', 'หน้า 4-12', '', true), r('ขนาดต่ำสุดของสายดินของบริภัณฑ์', E, 'ตารางที่ 4-2 · ข้อ 4.20', 'หน้า 4-13', '', true), r('วิธีหาขนาดสายดินของวงจรย่อย', E, 'ภาคผนวก ญ', 'หน้า ญ-1', '', true)],
},
{
  id: 'service', name: 'ตัวนำประธาน + มิเตอร์', sub: 'โหลด → ขนาดมิเตอร์ / CB เมน',
  inputs: [
    { id: 'phase', type: 'seg', default: 3, options: ph },
    { type: 'card' },
    { id: 'kva', type: 'number', label: 'โหลดหลังคิด Demand', unit: 'kVA', default: 40 },
  ],
  compute(s) {
    const i = s.kva * 1000 / (s.phase === 3 ? Math.sqrt(3) * 400 : 230);
    const m = METER.find(x => x[1] >= i);
    const at = breakerFor(i, false).at;
    const c = cableFor(at || 0, 'iec01', 40, 1, s.phase);
    return { label: 'ขนาดมิเตอร์', value: m ? m[0] : 'แรงสูง/หม้อแปลง', demo: true, rows: [['กระแส', fmt(i, 1) + ' A'], ['CB เมน', (at ?? '–') + ' AT'], ['สายประธาน', c.size ? c.size + ' mm²' : '–']] };
  },
  refs: [r('พิกัดเครื่องป้องกันกระแสเกินและโหลดสูงสุดตามขนาดเครื่องวัด', E, 'ตารางที่ 3-4', 'หน้า 3-10', '', true), r('ขนาดสาย เซฟตี้สวิตช์ คัตเอาต์ สำหรับตัวนำประธาน', E, 'ตารางที่ 3-5', 'หน้า 3-11', '', true), r('ตัวนำประธาน', E, 'ข้อ 3.4', 'หน้า 3-7', '', true)],
},
{
  id: 'motor', name: 'วงจรมอเตอร์', sub: 'kW → FLC, สาย, CB',
  inputs: [
    { id: 'phase', type: 'seg', default: 3, options: ph },
    { type: 'card' },
    { id: 'kw', type: 'number', label: 'กำลังมอเตอร์', unit: 'kW', default: 7.5 },
    { id: 'pf', adv: true, type: 'number', label: 'Power factor', default: 0.85 },
    { id: 'eff', adv: true, type: 'number', label: 'ประสิทธิภาพ', unit: '%', default: 88 },
    { id: 'start', adv: true, type: 'select', label: 'วิธีสตาร์ท', default: 'dol', options: [['dol', 'DOL'], ['sd', 'Star-Delta'], ['vfd', 'Soft starter / VFD']] },
  ],
  compute(s) {
    const flc = current(s.kw / (s.eff / 100), s.pf, s.phase, V(s.phase));
    const cab = cableFor(flc * 1.25, 'iec01', 40, 1, s.phase);
    const cbMax = ceilPick(CB_STD, flc * 2.5);
    return { label: 'กระแสพิกัด (FLC)', value: fmt(flc, 1), unit: 'A', demo: true,
      rows: [['สาย ≥ 125% FLC', cab.size ? cab.size + ' mm²' : '–'], ['CB สูงสุด (≈250%)', (cbMax ?? '–') + ' AT'], ['Overload ตั้ง', fmt(flc * 1.15, 1) + ' A'], ['กระแสสตาร์ท', s.start === 'dol' ? '≈ 6–7 × FLC' : s.start === 'sd' ? '≈ 2–3 × FLC' : '≈ 1–3 × FLC']] };
  },
  refs: [r('มอเตอร์ วงจรมอเตอร์ และเครื่องควบคุม', E, 'ข้อ 6.3', 'หน้า 6-3', '', true), r('พิกัดเครื่องป้องกันการลัดวงจรและการรั่วลงดินของวงจรย่อยมอเตอร์', E, 'ตารางที่ 6-3', 'หน้า 6-9', 'ค่า 250% ในแอพเป็นค่าตัวอย่าง', true)],
},
{
  id: 'tray', name: 'สายบนรางเคเบิล', sub: 'ความกว้างราง (ชั้นเดียว)',
  inputs: [
    { id: 'rows', type: 'rows', label: 'สายเคเบิล', newRow: { type: 'cv', size: '95', n: 4 }, addLabel: 'เพิ่มสาย',
      default: [{ type: 'cv', size: '95', n: 4 }, { type: 'cv', size: '50', n: 4 }],
      fields: [{ id: 'type', label: 'ชนิด', type: 'select', options: wireTypeOpts }, { id: 'size', label: 'ขนาด', type: 'select', options: WIRE_SIZES.map(x => [String(x), x + ' mm²']) }, { id: 'n', label: 'จำนวน', type: 'number' }] },
    { type: 'card' },
    { id: 'gap', adv: true, type: 'number', label: 'เผื่อช่องว่าง', unit: '%', default: 20 },
  ],
  compute(s) {
    let sum = 0, n = 0;
    s.rows.forEach(x => { sum += WIRE_OD[x.type][WIRE_SIZES.indexOf(Number(x.size))] * (Number(x.n) || 0); n += Number(x.n) || 0; });
    const need = sum * (1 + s.gap / 100);
    const w = [100, 150, 200, 300, 400, 500, 600, 750, 900].find(x => x >= need);
    return { label: 'ความกว้างรางที่แนะนำ', value: w ?? '> 900', unit: 'mm', demo: true, rows: [['ผลรวม Ø สาย', fmt(sum, 0) + ' mm'], ['จำนวนสาย', n]], warn: ['พิกัดกระแสสายบนรางใช้ตาราง 5-30 ถึง 5-33 และตัวคูณ 5-40/5-41'] };
  },
  refs: [r('รางเคเบิล (Cable Trays)', E, 'ข้อ 5.15', 'หน้า 5-21', '', true), r('พิกัดกระแสสายบนรางเคเบิล', E, 'ตารางที่ 5-30 ถึง 5-33', 'หน้า 5-44 ถึง 5-49', '', true), r('ตัวคูณปรับสายบนรางเคเบิล', E, 'ตารางที่ 5-40, 5-41', 'หน้า 5-56 ถึง 5-59', '', true)],
},
{
  id: 'pullbox', name: 'ขนาดกล่องดึงสาย', sub: '≥ 8 เท่าของท่อใหญ่สุด',
  inputs: [
    { id: 'kind', type: 'seg', default: 's', options: [['s', 'ดึงทางตรง'], ['a', 'ดึงเลี้ยวมุม / รูปตัว U']] },
    { type: 'card', title: 'ท่อที่เข้ากล่อง (ผนังด้านเดียวกัน)' },
    { id: 'p', type: 'rows', newRow: { d: 25 }, addLabel: 'เพิ่มท่อ', default: [{ d: 50 }, { d: 32 }], fields: [{ id: 'd', label: 'ขนาดท่อ (mm)', type: 'number' }], cols: 1 },
  ],
  compute(s) {
    const ds = s.p.map(x => Number(x.d) || 0);
    const L = pullBox(ds, s.kind === 's');
    return { label: s.kind === 's' ? 'ความยาวกล่องขั้นต่ำ' : 'ระยะขั้นต่ำถึงผนังตรงข้าม', value: fmt(L, 0), unit: 'mm', demo: s.kind !== 's', rows: [['ท่อใหญ่สุด', Math.max(...ds, 0) + ' mm']] };
  },
  refs: [r('กล่องสำหรับงานไฟฟ้า · กล่องดึงสาย', E, 'ข้อ 5.16.3.1', 'หน้า 5-23', 'ดึงทางตรง: ยาว ≥ 8 เท่าของท่อใหญ่สุด · กรณีเลี้ยวมุมในแอพใช้ 6 เท่า + ผลรวมท่ออื่น (ยังไม่ยืนยัน)', true), r('การคำนวณขนาดกล่อง', E, 'ภาคผนวก', '', '', false)],
},
{
  id: 'lp', name: 'ระบบป้องกันฟ้าผ่า', sub: 'ระดับป้องกัน → ตัวนำลงดิน',
  inputs: [
    { id: 'lpl', type: 'seg', label: 'ระดับการป้องกัน', default: 3, options: [[1, 'I'], [2, 'II'], [3, 'III'], [4, 'IV']] },
    { type: 'card' },
    { id: 'w', type: 'number', label: 'กว้างอาคาร', unit: 'm', default: 30 },
    { id: 'l', type: 'number', label: 'ยาวอาคาร', unit: 'm', default: 50 },
    { id: 'h', type: 'number', label: 'สูงอาคาร', unit: 'm', default: 25 },
  ],
  compute(s) {
    const R = { 1: 20, 2: 30, 3: 45, 4: 60 }[s.lpl], M = { 1: 5, 2: 10, 3: 15, 4: 20 }[s.lpl], D = { 1: 10, 2: 10, 3: 15, 4: 20 }[s.lpl];
    const per = 2 * (s.w + s.l), n = Math.max(2, Math.ceil(per / D));
    return { label: 'จำนวนตัวนำลงดิน', value: n, unit: 'เส้น', demo: true, rows: [['รัศมีทรงกลมกลิ้ง', R + ' m'], ['ขนาดตาข่าย', M + '×' + M + ' m'], ['ระยะห่างตัวนำลงดิน', D + ' m'], ['เส้นรอบรูป', fmt(per, 0) + ' m']], warn: s.h > R ? ['อาคารสูงกว่ารัศมีทรงกลมกลิ้ง — ต้องตรวจการป้องกันฟ้าผ่าด้านข้าง'] : [] };
  },
  refs: [r('มาตรฐานการป้องกันฟ้าผ่า', STD.LP, 'ตามระดับการป้องกัน', '', 'ค่าในแอพอิง IEC 62305 ระหว่างรอคีย์จากเล่ม', false), r('ระบบป้องกันฟ้าผ่า (การต่อลงดิน)', E, 'ข้อ 4.13', 'หน้า 4-6', '', true)],
},
{
  id: 'tx', name: 'หม้อแปลง / เครื่องกำเนิดไฟฟ้า', sub: 'kW → kVA มาตรฐาน',
  inputs: [
    { id: 'kind', type: 'seg', default: 'tx', options: [['tx', 'หม้อแปลง'], ['gen', 'เครื่องกำเนิดไฟฟ้า']] },
    { type: 'card' },
    { id: 'kw', type: 'number', label: 'โหลดหลังคิด Demand', unit: 'kW', default: 300 },
    { id: 'pf', adv: true, type: 'number', label: 'Power factor', default: 0.85 },
    { id: 'spare', adv: true, type: 'number', label: 'เผื่อขยาย', unit: '%', default: 20 },
  ],
  compute(s) {
    const kva = s.kw / s.pf * (1 + s.spare / 100);
    const list = s.kind === 'tx' ? TX_STD : GEN_STD, pick = ceilPick(list, kva);
    const i = (pick || kva) * 1000 / (Math.sqrt(3) * 400);
    return { label: s.kind === 'tx' ? 'ขนาดหม้อแปลง' : 'ขนาดเครื่องกำเนิดไฟฟ้า', value: pick ?? 'เกินรายการ', unit: 'kVA', rows: [['kVA คำนวณ', fmt(kva, 0)], ['กระแสด้านแรงต่ำ', fmt(i, 0) + ' A'], ['CB เมนแรงต่ำ', (breakerFor(i, false).at ?? '–') + ' AT']] };
  },
  refs: [r('หม้อแปลง ห้องหม้อแปลง และลานหม้อแปลง', E, 'ข้อ 6.4', 'หน้า 6-17', '', true), r('วงจรไฟฟ้าช่วยชีวิต', E, 'บทที่ 12', 'หน้า 12-1', 'โหลดที่ต้องจ่ายจากเครื่องกำเนิดไฟฟ้า', true)],
},
{
  id: 'cap', name: 'คาปาซิเตอร์ปรับ PF', sub: 'kW, PF เดิม → kVAR',
  inputs: [
    { id: 'kw', type: 'number', label: 'โหลด', unit: 'kW', default: 200 },
    { id: 'pf1', type: 'number', label: 'PF ปัจจุบัน', default: 0.78 },
    { id: 'pf2', type: 'number', label: 'PF เป้าหมาย', default: 0.95 },
  ],
  compute(s) {
    const q = capacitorKvar(s.kw, s.pf1, s.pf2);
    const step = Math.ceil(q / 25) * 25;
    return { label: 'ขนาดคาปาซิเตอร์', value: fmt(q, 1), unit: 'kVAR', rows: [['ตู้แนะนำ', step + ' kVAR'], ['kVA ลดลง', fmt(s.kw / s.pf1 - s.kw / s.pf2, 1) + ' kVA']] };
  },
  refs: [r('คาปาซิเตอร์', E, 'ข้อ 6.5', 'หน้า 6-25', '', true)],
},
];
