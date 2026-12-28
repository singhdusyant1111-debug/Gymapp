const db = supabase.createClient('https://irzgxjimauezrmolmcuq.supabase.co','sb_publishable_hFuU17RvBhjBOEVjgile_A_TsKA4nPo');
const $ = id => document.getElementById(id);
const say = t => { $('msg').textContent = t; };
const iso = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const h = (tag, props={}, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); e.append(...kids); return e; };
const btn = (t, fn, cls='') => h('button',{type:'button',className:cls,textContent:t,onclick:fn});
const money = n => '₹'+Number(n).toLocaleString('en-IN');
const tok = new URLSearchParams(location.search).get('m');
const DEFAULT_PLANS = [
  {name:'Silver',months:1,price:1000,offer:'Try us for a month'},
  {name:'Gold',months:3,price:2700,offer:'Save 10%'},
  {name:'Platinum',months:6,price:4800,offer:'Save 20%'},
  {name:'Diamond',months:12,price:8400,offer:'Save 30%'}
];
let members = [], plans = [];

function endDate(start, months){
  const [y,m,d] = start.split('-').map(Number);
  const last = new Date(y, m-1+months+1, 0).getDate();
  return iso(new Date(y, m-1+months, Math.min(d,last)));
}
const daysLeft = x => Math.round((new Date(x.end_date)-new Date(iso(new Date())))/86400000);

function shrink(file){
  return new Promise((ok,no)=>{
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 600/Math.max(img.width,img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width*s); c.height = Math.round(img.height*s);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      URL.revokeObjectURL(img.src);
      c.toBlob(b => b ? ok(b) : no(new Error('Could not read photo')), 'image/jpeg', 0.8);
    };
    img.onerror = () => no(new Error('Could not read photo'));
    img.src = URL.createObjectURL(file);
  });
}
async function uploadPhoto(file){
  const blob = await shrink(file);
  const path = crypto.randomUUID()+'.jpg';
  const up = await db.storage.from('photos').upload(path, blob, {contentType:'image/jpeg'});
  if(up.error) throw up.error;
  return db.storage.from('photos').getPublicUrl(path).data.publicUrl;
}

/* ---------- Plans ---------- */
async function loadPlans(seed){
  let {data,error} = await db.from('plans').select('*').order('months');
  if(error){ say('Could not load plans: '+error.message); data = []; }
  if(seed && !data.length){
    const r = await db.from('plans').insert(DEFAULT_PLANS).select();
    if(!r.error) data = r.data.sort((a,b)=>a.months-b.months);
  }
  plans = data.length ? data : DEFAULT_PLANS.map((p,i)=>({...p,id:'d'+i}));
}

function fillAdd(){
  const s = $('addPlan');
  s.replaceChildren(...plans.map(p => h('option',{value:p.id,textContent:`${p.name} (${p.months} mo)`})));
  s.onchange = () => { const p = plans.find(p => p.id===s.value); if(p) $('add').total_fee.value = p.price; };
  s.onchange();
}

function planRow(p){
  const f = h('form',{className:'m col',onsubmit:async e=>{
    e.preventDefault();
    const row = {name:f.pn.value, months:+f.pm.value, price:+f.pp.value, offer:f.po.value};
    const {error} = await db.from('plans').update(row).eq('id',p.id);
    if(error) return say('Could not save: '+error.message);
    say('Plan saved.'); await loadPlans(true); renderPlans(); fillAdd();
  }},
    h('input',{name:'pn',value:p.name,placeholder:'Plan name',required:true}),
    h('input',{name:'pm',type:'number',min:'1',value:p.months,placeholder:'Months',required:true}),
    h('input',{name:'pp',type:'number',min:'0',value:p.price,placeholder:'Price',required:true}),
    h('input',{name:'po',value:p.offer||'',placeholder:'Offer text'}),
    h('div',{className:'row'},
      h('button',{className:'main',textContent:'Save'}),
      btn('Delete', async () => {
        if(!confirm('Delete the '+p.name+' plan?')) return;
        const {error} = await db.from('plans').delete().eq('id',p.id);
        if(error) return say('Could not delete: '+error.message);
        await loadPlans(false); renderPlans(); fillAdd();
      },'danger')));
  return f;
}

function renderPlans(){
  const rows = plans.filter(p => !String(p.id).startsWith('d')).map(planRow);
  const nf = h('form',{className:'m col',onsubmit:async e=>{
    e.preventDefault();
    const row = {name:nf.pn.value, months:+nf.pm.value, price:+nf.pp.value, offer:nf.po.value};
    const {error} = await db.from('plans').insert(row);
    if(error) return say('Could not add: '+error.message);
    await loadPlans(false); renderPlans(); fillAdd();
  }},
    h('div',{className:'nm',textContent:'New plan'}),
    h('input',{name:'pn',placeholder:'Plan name',required:true}),
    h('input',{name:'pm',type:'number',min:'1',placeholder:'Months',required:true}),
    h('input',{name:'pp',type:'number',min:'0',placeholder:'Price',required:true}),
    h('input',{name:'po',placeholder:'Offer text'}),
    h('button',{className:'main',textContent:'Add plan'}));
  $('pList').replaceChildren(...rows, nf);
}

/* ---------- Owner: member sheet ---------- */
function closeSheet(){ $('sheet').hidden = true; }
function sheet(...kids){ $('sheetBox').replaceChildren(...kids); $('sheet').hidden = false; }
$('sheet').onclick = e => { if(e.target.id==='sheet') closeSheet(); };

function manage(id){
  const x = members.find(m => m.id===id);
  if(!x) return closeSheet();
  sheet(
    h('h2',{textContent:x.name}),
    h('p',{className:'sub',textContent:`${x.phone} | ends ${x.end_date} | due ${money(x.total_fee-x.fee_paid)}`}),
    btn('Add payment', () => payView(x), 'main'),
    btn('Renew plan', () => renewView(x)),
    btn('Edit details', () => editView(x)),
    btn('Payment history', () => historyView(x)),
    btn('Delete member', () => deleteView(x), 'danger'),
    btn('Close', closeSheet)
  );
}

function payView(x){
  const f = h('form',{onsubmit:async e=>{
    e.preventDefault();
    const {error} = await db.rpc('add_payment',{mid:x.id, amt:+f.amt.value, nt:f.nt.value||null});
    if(error) return say('Could not save: '+error.message);
    say('Payment saved.'); await load(); manage(x.id);
  }},
    h('input',{name:'amt',type:'number',min:'1',placeholder:'Amount (due '+money(x.total_fee-x.fee_paid)+')',required:true}),
    h('input',{name:'nt',placeholder:'Note (optional)'}),
    h('button',{className:'main',textContent:'Save payment'}));
  sheet(h('h2',{textContent:'Add payment'}), f, btn('Back', () => manage(x.id)));
}

function renewView(x){
  const sel = h('select',{}, ...plans.map(p => h('option',{value:p.id,textContent:`${p.name}, ${p.months} mo, ${money(p.price)}`})));
  const fee = h('input',{type:'number',min:'0',required:true,placeholder:'Fee for this plan'});
  const paid = h('input',{type:'number',min:'0',required:true,placeholder:'Paid now'});
  sel.onchange = () => { const p = plans.find(p => p.id===sel.value); if(p) fee.value = p.price; };
  sel.onchange();
  const f = h('form',{onsubmit:async e=>{
    e.preventDefault();
    const p = plans.find(p => p.id===sel.value);
    if(!p) return say('Add a plan in Settings first.');
    const {error} = await db.rpc('renew_member',{mid:x.id, months:p.months, fee:+fee.value, paid:+paid.value});
    if(error) return say('Could not renew: '+error.message);
    say(x.name+' renewed.'); await load(); manage(x.id);
  }},
    h('p',{className:'sub',textContent:'New period starts when the current one ends. Any pending fee carries over.'}),
    h('label',{textContent:'Plan'}), sel,
    h('label',{textContent:'Fee for this plan'}), fee,
    h('label',{textContent:'Paid now'}), paid,
    h('button',{className:'main',textContent:'Renew'}));
  sheet(h('h2',{textContent:'Renew plan'}), f, btn('Back', () => manage(x.id)));
}

function editView(x){
  const f = h('form',{onsubmit:async e=>{
    e.preventDefault();
    const b = f.querySelector('button.main'); b.disabled = true;
    try{
      const row = Object.fromEntries(new FormData(f));
      const file = f.photo.files[0];
      delete row.photo;
      row.package_months = +row.package_months;
      row.total_fee = +row.total_fee;
      row.fee_paid = +row.fee_paid;
      row.end_date = endDate(row.start_date, row.package_months);
      if(file && file.size){ say('Uploading photo...'); row.photo_url = await uploadPhoto(file); }
      const {error} = await db.from('members').update(row).eq('id',x.id);
      if(error) throw error;
      say('Saved.'); await load(); manage(x.id);
    }catch(err){ say('Could not save: '+err.message); b.disabled = false; }
  }},
    h('label',{textContent:'New photo (optional)'}), h('input',{name:'photo',type:'file',accept:'image/*'}),
    h('input',{name:'name',value:x.name,placeholder:'Name',required:true}),
    h('input',{name:'parent_name',value:x.parent_name||'',placeholder:"Parent's name"}),
    h('input',{name:'phone',type:'tel',pattern:'[0-9]{10}',value:x.phone,placeholder:'Phone',required:true}),
    h('label',{textContent:'Start date'}), h('input',{name:'start_date',type:'date',value:x.start_date,required:true}),
    h('label',{textContent:'Package months'}), h('input',{name:'package_months',type:'number',min:'1',value:x.package_months,required:true}),
    h('label',{textContent:'Total fee'}), h('input',{name:'total_fee',type:'number',min:'0',value:x.total_fee,required:true}),
    h('label',{textContent:'Fee paid so far'}), h('input',{name:'fee_paid',type:'number',min:'0',value:x.fee_paid,required:true}),
    h('button',{className:'main',textContent:'Save changes'}));
  sheet(h('h2',{textContent:'Edit details'}), f, btn('Back', () => manage(x.id)));
}

async function historyView(x){
  const {data,error} = await db.from('payments').select('*').eq('member_id',x.id).order('paid_on',{ascending:false});
  if(error) return say('Could not load history: '+error.message);
  const rows = data.map(p => h('div',{className:'m'},h('div',{},
    h('div',{className:'nm',textContent:money(p.amount)}),
    h('div',{className:'meta',textContent:p.paid_on+(p.note?' | '+p.note:'')}))));
  sheet(
    h('h2',{textContent:'Payment history'}),
    h('p',{className:'sub',textContent:`Total paid this plan: ${money(x.fee_paid)}. Payments entered before this update are not listed.`}),
    ...(rows.length ? rows : [h('p',{className:'sub',textContent:'No payments logged yet.'})]),
    btn('Back', () => manage(x.id)));
}

function deleteView(x){
  sheet(
    h('h2',{textContent:'Delete '+x.name+'?'}),
    h('p',{className:'sub',textContent:'This removes the member and the payment history. It cannot be undone.'}),
    btn('Delete forever', async () => {
      const {error} = await db.from('members').delete().eq('id',x.id);
      if(error) return say('Could not delete: '+error.message);
      say(x.name+' deleted.'); closeSheet(); load();
    },'danger'),
    btn('Cancel', () => manage(x.id)));
}

/* ---------- Owner: lists ---------- */
function card(x){
  const d = daysLeft(x);
  const av = x.photo_url
    ? h('img',{className:'av',src:x.photo_url,alt:x.name,onclick:()=>{$('big').querySelector('img').src=x.photo_url;$('big').hidden=false}})
    : h('div',{className:'av',textContent:x.name.charAt(0).toUpperCase()});
  const link = location.origin+location.pathname+'?m='+x.share_token;
  const wa = text => 'https://wa.me/91'+x.phone+'?text='+encodeURIComponent(text);
  const box = h('div',{},
    h('div',{className:'nm',textContent:x.name}),
    h('div',{className:'meta',textContent:`${x.phone} | ends ${x.end_date} | due ${money(x.total_fee-x.fee_paid)}`}),
    h('a',{href:wa(`Hello ${x.name}, welcome to Shri Ram Gym! Your personal page with plan, fee and BMI check: ${link}`),target:'_blank',textContent:'Send my link'}));
  if(d<=3) box.append(h('a',{href:wa(`Hello ${x.name}, your Shri Ram Gym package ${d<0?'ended on':'ends on'} ${x.end_date}. Please renew your membership.`),target:'_blank',textContent:'Send reminder'}));
  box.append(h('div',{},btn('Manage',()=>manage(x.id),'sm')));
  return h('div',{className:'m'+(d<=3?' due':'')},av,box);
}

function render(){
  const soon = members.filter(x => daysLeft(x)<=3);
  $('sTotal').textContent = members.length;
  $('sSoon').textContent = soon.length;
  $('sDue').textContent = members.filter(x => x.total_fee>x.fee_paid).length;
  const none = t => h('p',{className:'sub',textContent:t});
  $('soonList').replaceChildren(...(soon.length ? soon.map(card) : [none('Nobody needs a reminder today.')]));
  const q = $('q').value.trim().toLowerCase();
  const list = members.filter(x => !q || x.name.toLowerCase().includes(q) || x.phone.includes(q));
  $('allList').replaceChildren(...(list.length ? list.map(card) : [none('No members found.')]));
}

async function load(){
  const {data,error} = await db.from('members').select('*').order('end_date');
  if(error) return say('Could not load list: '+error.message);
  members = data; render();
}

async function loadContacts(){
  const {data,error} = await db.from('contacts').select('*').order('label');
  if(error) return say('Could not load contacts: '+error.message);
  $('cList').replaceChildren(...data.map(c => h('div',{className:'m'},
    h('div',{},h('div',{className:'nm',textContent:c.label}),h('div',{className:'meta',textContent:c.value})),
    btn('Delete', async () => {
      const r = await db.from('contacts').delete().eq('id',c.id);
      if(r.error) say('Could not delete: '+r.error.message); else loadContacts();
    },'sm danger'))));
}

function tab(t){
  ['home','members','addSec','setSec'].forEach(id => $(id).hidden = id!==t);
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.t===t));
  window.scrollTo(0,0);
}

async function show(){
  $('login').hidden = true; $('nav').hidden = false;
  $('add').start_date.value = iso(new Date());
  $('today').textContent = new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'});
  tab('home');
  await loadPlans(true);
  fillAdd(); renderPlans(); load(); loadContacts();
}

document.querySelectorAll('nav button').forEach(b => b.onclick = () => tab(b.dataset.t));
$('q').oninput = render;
$('big').onclick = () => $('big').hidden = true;
$('logout').onclick = async () => { await db.auth.signOut(); location.reload(); };

$('loginForm').onsubmit = async e => {
  e.preventDefault(); say('Logging in...');
  const {error} = await db.auth.signInWithPassword({email:$('email').value,password:$('pass').value});
  if(error) return say('Login failed: '+error.message);
  say(''); show();
};

$('cForm').onsubmit = async e => {
  e.preventDefault();
  const row = Object.fromEntries(new FormData(e.target));
  const {error} = await db.from('contacts').insert(row);
  if(error) return say('Could not save: '+error.message);
  e.target.reset(); loadContacts();
};

$('add').onsubmit = async e => {
  e.preventDefault();
  const form = e.target, button = form.querySelector('button');
  const row = Object.fromEntries(new FormData(form));
  const plan = plans.find(p => p.id===row.plan_id);
  if(!plan) return say('Add a plan in Settings first.');
  const file = form.photo.files[0];
  delete row.photo; delete row.plan_id;
  row.package_months = plan.months;
  row.total_fee = +row.total_fee;
  row.fee_paid = +row.fee_paid;
  row.end_date = endDate(row.start_date, plan.months);
  button.disabled = true;
  try{
    if(file && file.size){ say('Uploading photo...'); row.photo_url = await uploadPhoto(file); }
    const ins = await db.from('members').insert(row).select().single();
    if(ins.error) throw ins.error;
    if(row.fee_paid > 0) await db.from('payments').insert({member_id:ins.data.id, amount:row.fee_paid, note:'First payment'});
    say(row.name+' added.');
    form.reset(); form.start_date.value = iso(new Date()); fillAdd();
    await load(); tab('members');
  }catch(err){ say('Could not save: '+err.message); }
  button.disabled = false;
};
