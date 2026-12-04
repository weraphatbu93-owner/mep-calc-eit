import { renderTool, esc, store, ICON } from './ui.js';
import { mdbView, printLoad } from './panels.js';
import { loadView } from './loadview.js';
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

const ALL = SYSTEMS.flatMap(sys => sys.tools.map(t => ({ ...t, sysId: sys.id, sysName: sys.name })));
const SEARCH_ICON = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
const itemHtml = (t, i) => `<a class="item sys-${t.sysId}" href="${hrefOf(t)}"><div class="no">${i === undefined ? SYSTEMS.find(x => x.id === t.sysId).mark : i + 1}</div><div class="grow"><div class="t">${esc(t.name)}</div><div class="d">${esc(t.sub)}</div></div>${chev}</a>`;
const findTools = q => { q = q.trim().toLowerCase(); return q ? ALL.filter(t => (t.name + ' ' + t.sub + ' ' + (t.short || '') + ' ' + t.sysName).toLowerCase().includes(q)) : []; };
function bindSearch(box, out, normal) {
  box.addEventListener('input', () => {
    const hits = findTools(box.value);
    normal.style.display = box.value.trim() ? 'none' : '';
    out.innerHTML = box.value.trim() ? (hits.length ? `<div class="list">${hits.map(t => itemHtml(t)).join('')}</div>` : '<div class="card">ไม่พบเครื่องมือ ลองคำอื่น เช่น สาย, ท่อ, ปั๊ม, แอร์</div>') : '';
  });
}

function home() {
  app.className = 'app';
  const cur = store.get('mep.homesys', 'e');
  const listOf = id => { const sys = SYSTEMS.find(x => x.id === id); return sys.tools.map((t, i) => itemHtml({ ...t, sysId: sys.id, sysName: sys.name }, i)).join(''); };
  const recent = store.get('mep.recent', []).filter(id => TOOLS[id]).slice(0, 3).map(id => ALL.find(t => t.id === id));
  const QUICK = [['#/t/load', 'e', 'ตารางโหลด', '1φ/3φ · Excel · PDF'], ['#/mdb', 's', 'ไดอะแกรมตู้ MDB', 'สร้างอัตโนมัติ'], ['#/t/cable', 'e', 'ขนาดสายตาม CB', 'AT → mm²'], ['#/t/fu', 'p', 'คำนวณ FU', 'จำนวนสุขภัณฑ์']];
  app.innerHTML = `<div class="hello"><a href="#/settings" class="sub" style="display:inline-flex;gap:4px">โปรเจค: <b>${esc(store.get('mep.project', 'โปรเจคทั่วไป'))}</b> ✎</a><h1>วันนี้คำนวณอะไรดี?</h1></div>
  <div class="wrap">
    <label class="search">${SEARCH_ICON}<input type="search" placeholder="ค้นหาเครื่องมือ เช่น สาย, ท่อ, ปั๊ม" aria-label="ค้นหาเครื่องมือ" id="q"></label>
    <div id="hits"></div>
    <div id="normal" style="display:flex;flex-direction:column;gap:12px">
      <div class="sec-title">เริ่มงานด่วน</div>
      <div class="tiles">${QUICK.map(([h, c, t, d]) => `<a class="tile sys-${c}" href="${h}">${esc(t)}<small>${esc(d)}</small></a>`).join('')}</div>
      ${recent.length ? `<div class="sec-title">ใช้ล่าสุด</div><div class="list">${recent.map(t => itemHtml(t)).join('')}</div>` : ''}
      <div class="sec-title">เครื่องมือทั้งหมด · แตะหมวดเพื่อดู</div>
      <div class="sysrow" role="tablist">${SYSTEMS.map(x => `<button type="button" role="tab" class="sysbtn sys-${x.id}" data-sys="${x.id}" aria-selected="${x.id === cur}" style="border:2px solid ${x.id === cur ? 'var(--ink-c)' : 'transparent'};cursor:pointer"><div class="badge" aria-hidden="true">${x.mark}</div>${esc(x.short)}<span style="font-weight:400;color:var(--muted);font-size:11px">${x.tools.length} รายการ</span></button>`).join('')}</div>
      <div class="list" id="syslist">${listOf(cur)}</div>
      <div class="note">ค่าที่ติดป้าย “ค่าตัวอย่าง” ยังไม่ได้ตรวจกับเล่ม วสท. — ใช้ตรวจเบื้องต้น ผลออกแบบจริงต้องให้วิศวกรผู้มีใบอนุญาตตรวจสอบ</div>
    </div>
  </div>`;
  bindSearch(app.querySelector('#q'), app.querySelector('#hits'), app.querySelector('#normal'));
  app.querySelectorAll('[data-sys]').forEach(b => b.addEventListener('click', () => { store.set('mep.homesys', b.dataset.sys); home(); document.getElementById('syslist').scrollIntoView({ block: 'start', behavior: 'smooth' }); }));
}

function toolsList(sysId) {
  const sys = SYSTEMS.find(x => x.id === sysId) || SYSTEMS[0];
  app.className = 'app sys-' + sys.id;
  app.innerHTML = `<div class="top"><a class="iconbtn" href="#/" aria-label="ย้อนกลับ">${ICON.back}</a><h1>เครื่องมือทั้งหมด</h1></div>
  <div class="wrap"><label class="search">${SEARCH_ICON}<input type="search" placeholder="ค้นหาทุกหมวด" aria-label="ค้นหาเครื่องมือ" id="q"></label><div id="hits"></div>
  <div id="normal" style="display:flex;flex-direction:column;gap:12px">
  <div class="seg" role="group" style="grid-template-columns:repeat(5,minmax(0,1fr))">${SYSTEMS.map(x => `<a href="#/tools/${x.id}" style="display:flex;align-items:center;justify-content:center;min-height:42px;border-radius:9px;font-size:13px;${x.id === sys.id ? 'background:#fff;font-weight:700' : 'color:var(--muted)'}" ${x.id === sys.id ? 'aria-current="page"' : ''}>${esc(x.short)}</a>`).join('')}</div>
  <div class="list">${sys.tools.map((t, i) => itemHtml({ ...t, sysId: sys.id, sysName: sys.name }, i)).join('')}</div></div></div>`;
  bindSearch(app.querySelector('#q'), app.querySelector('#hits'), app.querySelector('#normal'));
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
  <div class="note">MEP Calc วสท. · เวอร์ชัน 1.3.0 · ทำงานออฟไลน์ได้หลังเปิดครั้งแรก</div></div>`;
  app.querySelector('#proj').addEventListener('input', e => store.set('mep.project', e.target.value || 'โปรเจคทั่วไป'));
  app.querySelector('#clear').addEventListener('click', () => {
    if (confirm('ลบผลที่บันทึกและค่าที่กรอกไว้ทั้งหมด?')) { Object.keys(localStorage).filter(k => k.startsWith('mep.')).forEach(k => localStorage.removeItem(k)); settings(); }
  });
}

function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [a, b] = h.split('/');
  let tab = 'home';
  app.onclick = app.oninput = app.onchange = app.onfocusin = null;
  if (a === 't' && b === 'load') { loadView(app, TOOLS.load.refs); tab = 'tools'; }
  else if (a === 't' && TOOLS[b]) { renderTool(TOOLS[b], app, TOOLS[b].sys); tab = 'tools'; }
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
