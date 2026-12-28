document.head.append(Object.assign(document.createElement('style'), {textContent: `
:root{--bg:#0b0c0e;--panel:#1a1c1f;--line:#282b30;--tx:#fff;--mute:#9b9fa6;--brass:#4be79b;--red:#ff8f5e}
body{background:linear-gradient(#24272b,#0b0c0e 340px) no-repeat #0b0c0e;padding-bottom:120px}
h1,h2,.stat b,.plan .pr{font-family:system-ui,sans-serif}
.m,.stat,.plan{border-radius:22px}
input,select{border-radius:16px}
button{border-radius:30px}
.av{border-radius:50%}
nav{left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));max-width:496px;margin:auto;padding:6px;border:1px solid var(--line);border-radius:40px;background:#1a1c1f}
nav button{display:flex;flex-direction:column;align-items:center;padding:8px 0;font-size:12px;border-radius:30px}
nav button.on{background:var(--brass);color:#06210f;box-shadow:none}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0}
.tiles button{margin:0;border-radius:22px;padding:18px 8px;display:flex;flex-direction:column;align-items:center;gap:8px}
.tiles i{width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#4be79b,#12895a);display:grid;place-items:center;color:#06210f}
.ring{width:170px;height:170px;border-radius:50%;margin:20px auto;display:grid;place-items:center}
.ring div{width:138px;height:138px;border-radius:50%;background:var(--bg);display:grid;place-content:center;text-align:center}
.ring b{font-size:32px}
.ring span{color:var(--mute);font-size:13px}
`}));

const ICONS = {
  home:'M3 11l9-8 9 8M5 10v10h14V10',
  members:'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 000-6M18 15c3 0 4 3 4 6',
  addSec:'M12 5v14M5 12h14',
  setSec:'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  renew:'M20 12a8 8 0 11-3-6M20 4v5h-5'
};
const svg = k => `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[k]}"/></svg>`;

document.querySelectorAll('nav button').forEach(b => b.insertAdjacentHTML('afterbegin', svg(b.dataset.t)));

const tiles = h('div',{className:'tiles'});
[['Members','members',()=>tab('members')],
 ['New member','addSec',()=>tab('addSec')],
 ['Renewals','renew',()=>$('soonList').scrollIntoView({behavior:'smooth'})],
 ['Plans','setSec',()=>tab('setSec')]
].forEach(([name,icon,go]) => {
  const b = btn('', go);
  b.innerHTML = `<i>${svg(icon)}</i>${name}`;
  tiles.append(b);
});
const ring = h('div',{className:'ring'});
document.querySelector('#home .stats').after(ring, tiles);

const oldRender = render;
render = () => {
  oldRender();
  const total = members.reduce((s,x) => s + Number(x.total_fee), 0);
  const paid = members.reduce((s,x) => s + Number(x.fee_paid), 0);
  const pc = total ? Math.min(100, Math.round(paid/total*100)) : 0;
  ring.style.background = `conic-gradient(#4be79b ${pc}%,#282b30 0)`;
  ring.innerHTML = `<div><b>${pc}%</b><span>Fee collected</span></div>`;
};
