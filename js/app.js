import { renderTool, esc, store, ICON } from './ui.js';
import { mdbView, printLoad } from './panels.js';
import electrical from './tools/electrical.js';
import plumbing from './tools/plumbing.js';
import hvac from './tools/hvac.js';
import fire from './tools/fire.js';
import site from './tools/site.js';

export const SYSTEMS = [
  { id: 'e', name: 'ระบบไฟฟ้า', short: 'ไฟฟ้า', mark: 'E', tools: electrical },
  { id: 'p', name: 'ประปา สุขาภิบาล', short: 'ประปา', mark: 'P', tools: plumbing },
  { id: 'a', name: 'ระบบปรับอากาศ', short: 'แอร์', mark: 'A', tools: hvac },
  { id: 'f', name: 'ป้องกันอัคคีภัย', short: 'อัคคีภัย', mark: 'F', tools: fire },
  { id: 's', name: 'หน้างาน / ตรวจรับ', short: 'หน้างาน', mark: 'S', tools: site },
];
const TOOLS = {};
for (const sys of SYSTEMS) for (const t of sys.tools) { if (t.link) continue; t.sys = sys.id; t.sysName = sys.name; TOOLS[t.id] = t; }
const hrefOf = t => t.link || '#/t/' + t.id;

const app = document.getElementById('app');
const chev = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

function home() {
  app.className = 'app';
  const recent = store.get('mep.saved', []).slice(0, 3);
  app.innerHTML = `<div class="hello"><div class="sub">โปรเจค: ${esc(store.get('mep.project', 'โปรเจคทั่วไป'))}</div><h1>วันนี้คำนวณอะไรดี?</h1></div>
  <div class="wrap">${SYSTEMS.map(sys => `<section class="group sys-${sys.id}">
    <div class="group-head"><div class="badge" aria-hidden="true">${sys.mark}</div><div><div class="name">${esc(sys.name)}</div><div class="count">${sys.tools.length} เครื่องมือ</div></div>
    <a class="all" href="#/tools/${sys.id}">ดูทั้งหมด</a></div>
    <div class="chips">${sys.tools.filter(t => t.fav).slice(0, 3).map(t => `<a class="chip" href="${hrefOf(t)}">${esc(t.short || t.name)}</a>`).join('')}</div>
  </section>`).join('')}
  ${recent.length ? `<div class="card"><h2>บันทึกล่าสุด</h2>${recent.map(x => `<div class="field"><span class="lab">${esc(x.name)}<span class="help">${esc(x.project)}</span></span><b>${esc(x.value)}</b></div>`).join('')}</div>` : ''}
  <div class="note">ค่าในตารางที่ติดป้าย “ค่าตัวอย่าง” ยังไม่ได้ตรวจกับเล่ม วสท. — ใช้ตรวจเบื้องต้นเท่านั้น ผลออกแบบจริงต้องให้วิศวกรผู้มีใบอนุญาตตรวจสอบ</div></div>`;
}

function toolsList(sysId) {
  const sys = SYSTEMS.find(x => x.id === sysId) || SYSTEMS[0];
  app.className = 'app sys-' + sys.id;
  app.innerHTML = `<div class="top"><a class="iconbtn" href="#/" aria-label="ย้อนกลับ">${ICON.back}</a><h1>เครื่องมือทั้งหมด</h1></div>
  <div class="wrap"><div class="seg" role="group" style="grid-template-columns:repeat(5,minmax(0,1fr))">${SYSTEMS.map(x => `<a href="#/tools/${x.id}" style="display:flex;align-items:center;justify-content:center;min-height:42px;border-radius:9px;font-size:13px;${x.id === sys.id ? 'background:#fff;font-weight:700' : 'color:var(--muted)'}" ${x.id === sys.id ? 'aria-current="page"' : ''}>${esc(x.short)}</a>`).join('')}</div>
  <div class="list">${sys.tools.map((t, i) => `<a class="item" href="${hrefOf(t)}"><div class="no">${i + 1}</div><div class="grow"><div class="t">${esc(t.name)}</div><div class="d">${esc(t.sub)}</div></div>${chev}</a>`).join('')}</div></div>`;
}

function projects() {
  app.className = 'app';
  const saved = store.get('mep.saved', []);
  const groups = {};
  saved.forEach((x, i) => { (groups[x.project] ||= []).push([x, i]); });
  app.innerHTML = `<div class="top"><h1 style="flex:1">โปรเจคและผลที่บันทึก</h1><button class="btn" type="button" onclick="window.print()">พิมพ์ / PDF</button></div>
  <div class="wrap">${saved.length ? Object.entries(groups).map(([p, list]) => `<div class="card"><h2>${esc(p)} · ${list.length} รายการ</h2>
    ${list.map(([x, i]) => `<div class="row-card"><div class="rowtop"><div style="flex:1"><div style="font-weight:600">${esc(x.name)}</div>
    <div class="help" style="font-size:12px;color:var(--muted)">${new Date(x.at).toLocaleString('th-TH')}</div></div>
    <b>${esc(x.value)}</b><button class="del" type="button" aria-label="ลบ" data-del="${i}">${ICON.x}</button></div>
    ${x.rows?.length ? `<div style="font-size:12.5px;color:var(--muted)">${x.rows.map(([k, v]) => `${esc(k)} ${esc(v)}`).join(' · ')}</div>` : ''}
    ${x.status ? `<div style="font-size:12.5px;font-weight:600">${esc(x.status)}</div>` : ''}</div>`).join('')}</div>`).join('')
    : '<div class="card">ยังไม่มีผลที่บันทึก — กด “บันทึก” ในหน้าเครื่องมือเพื่อเก็บผลไว้ที่นี่</div>'}</div>`;
  app.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
    const s = store.get('mep.saved', []); s.splice(Number(b.dataset.del), 1); store.set('mep.saved', s); projects();
  }));
}

function settings() {
  app.className = 'app';
  const total = Object.keys(TOOLS).length;
  app.innerHTML = `<div class="top"><h1>ตั้งค่า</h1></div><div class="wrap">
  <div class="card"><label class="field"><span class="lab">ชื่อโปรเจคปัจจุบัน<span class="help">ผลที่กดบันทึกจะเก็บเข้าโปรเจคนี้</span></span><input type="text" id="proj" value="${esc(store.get('mep.project', 'โปรเจคทั่วไป'))}"></label></div>
  <div class="card"><h2>มาตรฐานที่ใช้อ้างอิง</h2>
    <table class="t"><tr><th>หมวด</th><th>มาตรฐาน</th></tr>
    <tr><td>ไฟฟ้า</td><td>วสท. 022001-22 (พ.ศ. 2564)</td></tr>
    <tr><td>แจ้งเหตุเพลิงไหม้</td><td>วสท. 021002-24 (พ.ศ. 2567)</td></tr>
    <tr><td>ไฟฉุกเฉิน/ป้ายทางออก</td><td>วสท. 021004-22 (พ.ศ. 2565)</td></tr>
    <tr><td>ป้องกันฟ้าผ่า</td><td>มาตรฐานการป้องกันฟ้าผ่า พ.ศ. 2565</td></tr>
    <tr><td>สุขาภิบาล / ปรับอากาศ</td><td>มาตรฐาน วสท. ที่เกี่ยวข้อง (ยังไม่ระบุเลขหน้า)</td></tr></table>
    <div class="warnbox" style="margin-top:8px">วงรอบการรับรอง วสท. 022001-22 จากสภาวิศวกรระบุถึง 12 ก.ย. 2569 — ตรวจสอบว่ามีฉบับปรับปรุงใหม่หรือไม่</div></div>
  <div class="card"><h2>สถานะข้อมูล</h2><div class="note" style="padding:0">มีเครื่องมือ ${total} รายการ · ค่าตารางส่วนใหญ่เป็นค่าตัวอย่าง (ไฟล์ js/data.js) ต้องคีย์จากเล่ม วสท. ที่ถูกลิขสิทธิ์และให้วิศวกรตรวจทานก่อนใช้งานจริง</div></div>
  <div class="card"><button class="btn" type="button" id="clear" style="border-color:var(--bad);color:var(--bad)">ล้างข้อมูลทั้งหมดในเครื่องนี้</button></div>
  <div class="note">MEP Calc วสท. · เวอร์ชัน 1.1.0 · ทำงานออฟไลน์ได้หลังเปิดครั้งแรก</div></div>`;
  app.querySelector('#proj').addEventListener('input', e => store.set('mep.project', e.target.value || 'โปรเจคทั่วไป'));
  app.querySelector('#clear').addEventListener('click', () => {
    if (confirm('ลบผลที่บันทึกและค่าที่กรอกไว้ทั้งหมด?')) { Object.keys(localStorage).filter(k => k.startsWith('mep.')).forEach(k => localStorage.removeItem(k)); settings(); }
  });
}

function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [a, b] = h.split('/');
  let tab = 'home';
  if (a === 't' && TOOLS[b]) { renderTool(TOOLS[b], app, TOOLS[b].sys); tab = 'tools'; }
  else if (a === 'tools') { toolsList(b); tab = 'tools'; }
  else if (a === 'mdb') { mdbView(app); tab = 'tools'; }
  else if (a === 'print' && b === 'load') { printLoad(app); tab = 'tools'; }
  else if (a === 'print' && b === 'mdb') { mdbView(app, true); tab = 'tools'; }
  else if (a === 'projects') { projects(); tab = 'projects'; }
  else if (a === 'settings') { settings(); tab = 'settings'; }
  else home();
  document.querySelectorAll('.tabbar a').forEach(x => { if (x.dataset.tab === tab) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
export { TOOLS };
