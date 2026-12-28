const stat = (v,l) => h('div',{className:'stat'},h('b',{textContent:v}),h('span',{textContent:l}));

async function member(){
  $('owner').hidden = true;
  const box = $('mem'); box.hidden = false;
  const {data,error} = await db.rpc('my_profile',{t:tok});
  const p = data && data[0];
  if(error || !p){
    box.replaceChildren(h('p',{className:'sub',textContent:'This link is not valid. Ask the gym for a new one.'}));
    return;
  }
  await loadPlans(false);
  const d = daysLeft(p);
  const due = p.total_fee-p.fee_paid;

  const title = h('div',{});
  title.innerHTML = '<h1><svg class="ic lift"><use href="#db"/></svg>Shri Ram Gym</h1><p class="sub">Your membership</p>';

  const head = h('div',{className:'m'},
    p.photo_url ? h('img',{className:'av',src:p.photo_url,alt:p.name}) : h('div',{className:'av',textContent:p.name.charAt(0).toUpperCase()}),
    h('div',{},h('div',{className:'nm',textContent:p.name}),h('div',{className:'meta',textContent:p.package_months+' month plan'})));

  const ends = new Date(p.end_date).toLocaleDateString('en-IN',{day:'numeric',month:'short'});
  const stats = h('div',{className:'stats'}, stat(d<0?'Expired':d,'Days left'), stat(ends,'Ends on'), stat(money(due),'Fee due'));

  const planBox = h('div',{className:'plans'}, ...plans.map(pl => h('div',{className:'plan',id:'pl'+pl.id},
    h('b',{textContent:pl.name}),
    h('span',{textContent:pl.months+(pl.months>1?' months':' month')}),
    h('b',{className:'pr',textContent:money(pl.price)}),
    h('span',{textContent:pl.offer||''}))));

  const out = h('p',{className:'sub'});
  const f = h('form',{onsubmit:e=>{
    e.preventDefault();
    const ht = +f.ht.value, wt = +f.wt.value;
    if(!ht || !wt) return;
    const m = ht/100;
    const b = wt/(m*m);
    const k = b<18.5 ? ['Underweight',3] : b<25 ? ['Healthy weight',1] : b<30 ? ['Overweight',6] : ['Obese',12];
    const pl = plans.reduce((a,c) => Math.abs(c.months-k[1])<Math.abs(a.months-k[1]) ? c : a);
    const lo = (18.5*m*m).toFixed(0), hi = (24.9*m*m).toFixed(0);
    out.textContent = `BMI ${b.toFixed(1)}: ${k[0]}. Healthy weight for your height is about ${lo} to ${hi} kg. Drink about ${(wt*0.033).toFixed(1)} litres of water a day. Suggested plan: ${pl.name}.`;
    plans.forEach(x => { const el = $('pl'+x.id); if(el) el.classList.toggle('pick', x.id===pl.id); });
  }},
    h('input',{name:'ht',type:'number',min:'100',max:'230',placeholder:'Height (cm)',required:true}),
    h('input',{name:'wt',type:'number',min:'25',max:'250',placeholder:'Weight (kg)',required:true}),
    h('button',{className:'main',textContent:'Check my BMI'}));

  const cBox = h('div',{});
  const cs = await db.from('contacts').select('label,kind,value').order('label');
  const rows = cs.data || [];
  if(!rows.length) cBox.append(h('p',{className:'sub',textContent:'The gym has not added contact details yet.'}));
  rows.forEach(c => {
    const links = h('div',{});
    if(c.kind==='email') links.append(h('a',{href:'mailto:'+c.value,textContent:'Email'}));
    else{
      links.append(h('a',{href:'tel:'+c.value,textContent:'Call'}));
      const dg = c.value.replace(/\D/g,'').slice(-10);
      if(dg.length===10) links.append(h('a',{href:'https://wa.me/91'+dg,target:'_blank',textContent:'WhatsApp'}));
    }
    cBox.append(h('div',{className:'m'},h('div',{},
      h('div',{className:'nm',textContent:c.label}),
      h('div',{className:'meta',textContent:c.value}),
      links)));
  });

  box.replaceChildren(
    title, head, stats,
    h('h2',{textContent:'Plans'}), planBox,
    h('h2',{textContent:'Which plan suits me?'}), f, out,
    h('h2',{textContent:'Contact us'}), cBox
  );
}

if(tok) member();
else db.auth.getSession().then(({data}) => { if(data.session) show(); });
