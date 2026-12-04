import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { summarize, loadSheet, designMDB, mdbSvg, mdbSheet, autoCb, balancePhases } from '../js/sld.js';
import { makeXlsx, colName } from '../js/xlsx.js';

const lp3 = { panel: 'LP-1', system: 3, df: 80, rows: [{ name: 'แสง', va: 3000, cb: 16, ph: 'A' }, { name: 'เต้ารับ', va: 1500, cb: 20, ph: 'B' }, { name: 'แอร์ 3φ', va: 9000, cb: 32, ph: 'ABC' }] };
const lp1 = { panel: 'LP-2', system: 1, df: 100, rows: [{ name: 'แสง', va: 1200, cb: 16, ph: 'A' }, { name: 'เต้ารับ', va: 1800, cb: 20, ph: 'B' }] };

test('ตารางโหลด 3 เฟส: กระจายวงจร 3φ เท่ากันทุกเฟส และคิด DF', () => {
  const p = summarize(lp3);
  assert.equal(p.sum.A, 6000); assert.equal(p.sum.B, 4500); assert.equal(p.sum.C, 3000);
  assert.equal(p.total, 13500); assert.equal(p.demand, 10800);
  assert.ok(Math.abs(p.iMax - 6000 * 0.8 / 230) < 1e-9);
  assert.equal(p.rows[2].poles, '3P');
});
test('ตารางโหลด 1 เฟส: ทุกวงจรเป็นเฟส L', () => {
  const p = summarize(lp1);
  assert.equal(p.sum.L, 3000); assert.ok(p.rows.every(r => r.ph === 'L'));
  assert.ok(Math.abs(p.iMax - 3000 / 230) < 1e-9);
});
test('ออกแบบ MDB จากตู้ย่อย + SPARE', () => {
  const d = designMDB([summarize(lp3), summarize(lp1)], { system: 3, coin: 100, spare: 2, spareAt: 32 });
  assert.ok(Math.abs(d.kva - 13.8) < 1e-9);
  assert.equal(d.feeders.length, 4);
  assert.ok(d.at >= d.I * 1.25);
  const svg = mdbSvg(d, { project: 'ทดสอบ <&>', date: 'วันนี้' });
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
  assert.ok(svg.includes('ทดสอบ &lt;&amp;&gt;'));
  writeFileSync('/tmp/mdb.svg', svg);
});
test('สร้างไฟล์ xlsx ได้ (ตรวจต่อด้วย openpyxl)', () => {
  assert.equal(colName(0), 'A'); assert.equal(colName(25), 'Z'); assert.equal(colName(26), 'AA');
  const d = designMDB([summarize(lp3), summarize(lp1)], { spare: 1 });
  const b = makeXlsx([mdbSheet(d, 'P', 'D'), loadSheet(summarize(lp3), 'P', 'D'), loadSheet(summarize(lp1), 'P', 'D')]);
  assert.equal(b[0], 0x50); assert.equal(b[1], 0x4b);
  writeFileSync('/tmp/test.xlsx', b);
});

test('CB อัตโนมัติ: ขั้นต่ำ 16 A และ ×1.25', () => {
  assert.equal(autoCb(1200, 'A'), 16);
  assert.equal(autoCb(3500, 'A'), 20);   // 15.2 A ×1.25 = 19 → 20
  assert.equal(autoCb(9000, 'ABC'), 20); // 13 A ×1.25 = 16.2 → 20
  assert.equal(summarize({ system: 1, rows: [{ va: 3500, cb: 'auto' }] }).rows[0].cb, 20);
});
test('จัดเฟสอัตโนมัติทำให้สมดุลขึ้น', () => {
  const rows = [3000, 2500, 2000, 1500, 1000, 500].map((va, i) => ({ name: 'c' + i, va, ph: 'A' }));
  const before = summarize({ system: 3, rows }).unbalance;
  const after = summarize({ system: 3, rows: balancePhases(rows) }).unbalance;
  assert.ok(before > 100 && after < 10, `${before} → ${after}`);
});

test('จำนวนจุด × VA ต่อจุด', () => {
  const p = summarize({ system: 1, rows: [{ name: 'โคม', qty: 10, va: 40 }, { name: 'เต้ารับ', qty: '', va: 180 }] });
  assert.equal(p.rows[0].va, 400); assert.equal(p.rows[1].va, 180); assert.equal(p.total, 580);
});
