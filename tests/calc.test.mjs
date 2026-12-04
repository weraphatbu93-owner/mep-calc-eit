// รันด้วย: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/calc.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

test('กระแส 1 เฟส / 3 เฟส', () => {
  near(c.current(2.3, 1, 1, 230), 10);
  near(c.current(6.928, 1, 3, 400), 10);
});
test('เบรกเกอร์ ×1.25 แล้วปัดขึ้นขนาดมาตรฐาน', () => {
  assert.equal(c.breakerFor(16.9, true).at, 25);
  assert.equal(c.breakerFor(16.9, false).at, 20);
});
test('ตัวคูณอุณหภูมิ', () => {
  near(c.tempFactor(40), 1);
  near(c.tempFactor(45), Math.sqrt(25 / 30));
  assert.equal(c.tempFactor(75), 0);
});
test('ขนาดสาย: ใช้คอลัมน์ 3 เฟสตามตัวอย่างในเอกสาร (35 mm² = 96 A, 50 mm² = 117 A)', () => {
  assert.equal(c.cableFor(90, 'iec01', 40, 1, 3).size, 35);
  assert.equal(c.cableFor(100, 'iec01', 40, 1, 3).size, 50);
});
test('ขนาดสาย: ตัวคูณลดทำให้สายใหญ่ขึ้น', () => {
  const a = c.cableFor(32, 'iec01', 40, 1, 1).size, b = c.cableFor(32, 'iec01', 50, 3, 1).size;
  assert.ok(b > a);
});
test('การบรรจุท่อ: เกณฑ์ 53/31/40%', () => {
  assert.equal(c.fill(100, [3]).limit, 53);
  assert.equal(c.fill(100, [3, 3]).limit, 31);
  assert.equal(c.fill(100, [3, 3, 3]).limit, 40);
  near(c.fill(Math.PI * 100 / 4, [5]).pct, 25);
});
test('แรงดันตก 1 เฟส ตามสูตร 2·L·I·(Rcosφ+Xsinφ)', () => {
  const d = c.voltageDrop({ size: 2.5, lenM: 20, amps: 10, phase: 1, v: 230, pf: 1, x: 0 });
  near(d.vd, 2 * 20 * 10 * 7.41 * 1.2 / 1000);
});
test('Lumen method', () => {
  const L = c.lumens({ e: 300, area: 48, flux: 3600, cu: 0.6, mf: 0.8 });
  assert.equal(L.n, 9);
});
test('Hunter: ตรงจุดตารางและประมาณค่ากลาง', () => {
  near(c.hunterGpm(10), 14.6);
  near(c.hunterGpm(11), 15.3);
  assert.equal(c.hunterGpm(0), 0);
});
test('Hazen-Williams: 1 L/s ท่อ 25 mm ยาว 100 m C=150 ≈ 17.5 m (คำนวณมือ)', () => {
  near(c.hazen({ qLs: 1, dMm: 25, lenM: 100, c: 150 }), 17.5, 0.02);
});
test('กำลังปั๊ม', () => { near(c.pumpPower({ qLs: 10, headM: 30, eff: 100 }), 2.943); });
test('ท่อระบายน้ำตาม DFU', () => {
  assert.equal(c.drainFor('b', 6).size, '2"');
  assert.equal(c.drainFor('v', 49).size, '4"');
});
test('คาปาซิเตอร์ PF', () => { near(c.capacitorKvar(100, 0.8, 1), 75); });
test('กล่องดึงสาย: ทางตรง 8 เท่า', () => {
  assert.equal(c.pullBox([50, 32], true), 400);
  assert.equal(c.pullBox([50, 32], false), 332);
});
test('ถังแรงดัน: acceptance factor', () => {
  const t = c.pressureTank({ qLs: 1, cyclesPerHr: 15, pStartBar: 2, pStopBar: 3 });
  near(t.af, 1 / 4.013);
});
