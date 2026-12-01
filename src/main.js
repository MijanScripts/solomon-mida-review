import './styles.css';
import './stack-labels.js';

{
const pages=['home','what','choices','review','cost','poll'];
const nav=document.getElementById('nav'),menu=document.getElementById('menu');
function show(){
  const h=(location.hash||'#home').slice(1),id=pages.includes(h)?h:'home';
  for(const p of pages)document.getElementById('p-'+p).classList.toggle('on',p===id);
  for(const a of nav.querySelectorAll('a'))a.toggleAttribute('aria-current',a.getAttribute('href')==='#'+id),a.getAttribute('href')==='#'+id&&a.setAttribute('aria-current','page');
  document.getElementById('banner').hidden=id==='poll';
  nav.classList.remove('open');menu.setAttribute('aria-expanded','false');
  window.scrollTo(0,0);
}
addEventListener('hashchange',show);show();
menu.addEventListener('click',()=>{const o=nav.classList.toggle('open');menu.setAttribute('aria-expanded',o)});

const dams=[
  {n:'Grand Ethiopian Renaissance Dam',c:'Ethiopia',y:2025,mw:'5,150 MW',cost:'about US$4.8–5 billion',per:0.95,pl:'about $1M'},
  {n:'Kaleta',c:'Guinea',y:2015,mw:'240 MW',cost:'about US$526 million',per:2.2,pl:'about $2.2M'},
  {n:'Karuma',c:'Uganda',y:2024,mw:'600 MW',cost:'about US$1.5–1.7 billion',per:2.65,pl:'$2.5–2.8M'},
  {n:'Isimba',c:'Uganda',y:2019,mw:'183 MW',cost:'about US$567 million',per:3.1,pl:'about $3.1M'},
  {n:'Souapiti',c:'Guinea',y:2021,mw:'450 MW',cost:'about US$1.4–2.1 billion',per:3.9,pl:'$3.1–4.7M'},
  {n:'MIDA dams (proposed)',c:'Liberia',y:'',mw:'210 MW',cost:'about US$3.9 billion (analyst estimate)',per:18.5,pl:'about $18.5M',hl:1}
];
const max=18.5;
document.getElementById('bars').innerHTML=dams.map(d=>`<div class="bar${d.hl?' hl':''}"><div class="l"><b>${d.n}</b><small>${d.c}${d.y?' · '+d.y:''}</small></div><div class="t"><i style="width:${(d.per/max*100).toFixed(1)}%"></i></div><div class="v">${d.pl}</div></div>`).join('');
document.getElementById('ctable').innerHTML=dams.map(d=>`<tr${d.hl?' class="hl"':''}><td>${d.n}</td><td>${d.c}</td><td>${d.mw}</td><td>${d.cost}</td><td class="num">${d.pl}</td></tr>`).join('');

const counties=['Bomi','Bong','Gbarpolu','Grand Bassa','Grand Cape Mount','Grand Gedeh','Grand Kru','Lofa','Margibi','Maryland','Montserrado','Nimba','River Cess','River Gee','Sinoe','Diaspora'];
const sel=document.getElementById('county');
sel.insertAdjacentHTML('beforeend',counties.map(c=>`<option>${c}</option>`).join(''));

// Enhance the existing county select without changing its value or validation.
const countyPicker=(()=>{
  const label=document.querySelector('label[for="county"]');
  const root=document.createElement('div');
  root.className='county-picker';
  const trigger=document.createElement('button');
  trigger.type='button';
  trigger.id='county-picker-trigger';
  trigger.className='county-picker__trigger';
  trigger.setAttribute('role','combobox');
  trigger.setAttribute('aria-haspopup','listbox');
  trigger.setAttribute('aria-expanded','false');
  trigger.setAttribute('aria-controls','county-picker-list');
  const value=document.createElement('span');
  value.id='county-picker-value';
  const chevron=document.createElement('span');
  chevron.className='county-picker__chevron';
  chevron.setAttribute('aria-hidden','true');
  trigger.append(value,chevron);
  const list=document.createElement('ul');
  list.id='county-picker-list';
  list.className='county-picker__list';
  list.setAttribute('role','listbox');
  list.hidden=true;
  label.id='county-picker-label';
  trigger.setAttribute('aria-labelledby','county-picker-label county-picker-value');
  list.setAttribute('aria-labelledby','county-picker-label');
  const items=counties.map((county,i)=>{
    const item=document.createElement('li');
    item.id='county-picker-option-'+i;
    item.className='county-picker__option';
    item.setAttribute('role','option');
    item.textContent=county;
    item.addEventListener('click',()=>choose(i));
    list.append(item);
    return item;
  });
  let active=-1, typed='', lastTyped=0;
  function updateValue(){
    value.textContent=sel.value||'Choose your county';
    trigger.dataset.empty=String(!sel.value);
    items.forEach((item,i)=>item.setAttribute('aria-selected',String(counties[i]===sel.value)));
  }
  function setActive(i){
    active=Math.max(0,Math.min(items.length-1,i));
    items.forEach((item,index)=>item.dataset.active=String(index===active));
    trigger.setAttribute('aria-activedescendant',items[active].id);
    const item=items[active];
    if(item.offsetTop<list.scrollTop)list.scrollTop=item.offsetTop;
    else if(item.offsetTop+item.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=item.offsetTop+item.offsetHeight-list.clientHeight;
  }
  function close(){
    list.hidden=true;
    trigger.setAttribute('aria-expanded','false');
    trigger.removeAttribute('aria-activedescendant');
    items.forEach(item=>delete item.dataset.active);
    active=-1;typed='';
  }
  function place(){
    if(window.matchMedia('(max-width:860px), (pointer:coarse)').matches){
      root.dataset.up='false';
      list.style.removeProperty('max-height');
      return;
    }
    const r=trigger.getBoundingClientRect();
    const header=document.querySelector('header').getBoundingClientRect().bottom;
    const bottomBar=document.querySelector('.mbar');
    const bottom=bottomBar.getClientRects().length?bottomBar.getBoundingClientRect().top:window.innerHeight;
    const below=bottom-r.bottom-12, above=r.top-Math.max(0,header)-12;
    const up=below<240&&above>below;
    root.dataset.up=String(up);
    list.style.maxHeight=Math.max(72,Math.min(300,up?above:below))+'px';
  }
  function open(index){
    if(trigger.disabled)return;
    place();
    list.hidden=false;
    trigger.setAttribute('aria-expanded','true');
    setActive(index??Math.max(0,counties.indexOf(sel.value)));
  }
  function choose(i){
    if(trigger.disabled||!counties[i])return;
    sel.value=counties[i];
    sel.dispatchEvent(new Event('change',{bubbles:true}));
    updateValue();close();trigger.focus({preventScroll:true});
  }
  trigger.addEventListener('click',()=>list.hidden?open():close());
  trigger.addEventListener('keydown',event=>{
    const key=event.key;
    if(key==='Tab'){close();return;}
    if(key==='Escape'&&!list.hidden){event.preventDefault();close();return;}
    if(['ArrowDown','ArrowUp','Home','End'].includes(key)){
      event.preventDefault();
      if(list.hidden){open(key==='End'||key==='ArrowUp'&&!sel.value?items.length-1:key==='Home'?0:undefined);return;}
      setActive(key==='Home'?0:key==='End'?items.length-1:active+(key==='ArrowDown'?1:-1));
      return;
    }
    if(key==='Enter'||key===' '){
      event.preventDefault();
      if(list.hidden)open();else choose(active);
      return;
    }
    if(key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&key.trim()){
      event.preventDefault();
      if(list.hidden)open();
      const now=Date.now(), char=key.toLowerCase();
      typed=now-lastTyped>700?'':typed;
      typed+=char;lastTyped=now;
      const query=[...typed].every(c=>c===char)?char:typed;
      const start=query.length===1?active+1:0;
      for(let n=0;n<counties.length;n++){
        const i=(start+n)%counties.length;
        if(counties[i].toLowerCase().startsWith(query)){setActive(i);break;}
      }
    }
  });
  // Keep focus on the combobox while its options are clicked or tapped.
  list.addEventListener('mousedown',event=>event.preventDefault());
  // Touch browsers can blur the trigger with a null relatedTarget before an option click.
  // Outside pointer events and Tab already dismiss the list; do not swallow that tap.
  root.addEventListener('focusout',event=>{if(event.relatedTarget&&!root.contains(event.relatedTarget))close();});
  document.addEventListener('pointerdown',event=>{if(!root.contains(event.target))close();});
  window.addEventListener('resize',()=>{if(!list.hidden)place();});
  window.addEventListener('scroll',()=>{if(!list.hidden)place();},{passive:true});
  window.addEventListener('hashchange',close);
  sel.addEventListener('change',updateValue);
  root.append(trigger,list);
  sel.after(root);
  sel.hidden=true;
  label.htmlFor=trigger.id;
  updateValue();
  return {setDisabled(disabled){trigger.disabled=disabled;if(disabled)close();}};
})();


const labels={accept:'Accept as is',review:'Review first',reject:'Reject'};
const API='https://sztfepbmjzhjaighukms.supabase.co';
const PUBLIC_KEY='sb_publishable_zq2NDsmx1lAtsCOTAL5knw_YOaElBVq';
const SITE_KEY='0x4AAAAAAGbmKnyRs_2YtcU8';
const ID_KEY='mida-review:browser-id:v1';
const VOTED_KEY='mida-review:voted:v1';
const form=document.getElementById('pollForm');
const statusEl=document.getElementById('poll-status');
const resultStatus=document.getElementById('results-status');
const err=document.getElementById('err');
const submit=form.querySelector('button[type=submit]');
const captchaHost=document.getElementById('poll-captcha');
const choices=[...form.querySelectorAll('input[name=v]')];
const messageInput=document.getElementById('poll-message');
const nameInput=document.getElementById('poll-name');
const contactInput=document.getElementById('poll-contact');
const brochureRequested=document.getElementById('brochure-requested');
const brochureEmail=document.getElementById('brochure-email');
const brochureFields=document.getElementById('brochure-email-fields');
const brochureReceipt=document.getElementById('brochure-receipt');
const validEmail=/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
brochureRequested.addEventListener('change',()=>{
  if(!brochureRequested.checked)brochureEmail.value='';
  err.textContent='';
  sync();
});
brochureEmail.addEventListener('input',()=>{err.textContent='';});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let browserId='', voted=false, storageOK=true;
try {
  browserId=localStorage.getItem(ID_KEY)||'';
  if (!UUID.test(browserId)) {
    browserId=crypto.randomUUID();
    localStorage.setItem(ID_KEY,browserId);
    localStorage.removeItem(VOTED_KEY);
  }
  storageOK=localStorage.getItem(ID_KEY)===browserId;
  voted=localStorage.getItem(VOTED_KEY)===browserId;
} catch { storageOK=false; }
let pollStatus=null, fresh=false, pending=false, fetching=false;
let token='', widgetId=null, captchaLoading=false, captchaScript=null, captchaError=false;
function onPoll(){return document.getElementById('p-poll').classList.contains('on');}
function sync(){
  const canVote=pollStatus==='open'&&fresh&&storageOK&&!voted&&!pending;
  choices.forEach(x=>x.disabled=!canVote);
  sel.disabled=!canVote;
  countyPicker.setDisabled(!canVote);
  messageInput.disabled=!canVote;
  nameInput.disabled=!canVote;
  contactInput.disabled=!canVote;
  brochureRequested.disabled=!canVote;
  brochureFields.hidden=!brochureRequested.checked;
  brochureEmail.disabled=!canVote||!brochureRequested.checked;
  brochureEmail.required=brochureRequested.checked&&!voted;
  submit.disabled=!canVote||!token;
  submit.style.opacity=submit.disabled?'0.6':'1';
  submit.textContent=pending?'Submitting…':'Submit my vote';
  document.getElementById('thanks').hidden=!voted;
  captchaHost.hidden=pollStatus!=='open'||!storageOK||voted;
  statusEl.textContent=voted?'Your vote has been recorded on this browser.':
    !storageOK?'Browser storage is unavailable. Enable it to vote.':
    !fresh?(pollStatus===null?'Checking whether voting is open…':'Connection unavailable. Voting will resume when results reconnect.'):
    pollStatus==='closed'?'Voting is currently closed.':
    captchaError?'Verification is unavailable. Refresh the page or try again shortly.':
    'Voting is open. Complete the verification to submit your vote.';
}
function renderResults(data){
  if(!data||!['open','closed'].includes(data.status)||!Array.isArray(data.options)||data.options.length!==3||!Number.isSafeInteger(data.total_votes)||data.total_votes<0)throw Error('invalid results');
  const counts={};
  for(const option of data.options){
    if(!Object.hasOwn(labels,option.code)||Object.hasOwn(counts,option.code)||!Number.isSafeInteger(option.votes)||option.votes<0)throw Error('invalid option');
    counts[option.code]=option.votes;
  }
  const total=Object.values(counts).reduce((a,b)=>a+b,0);
  if(total!==data.total_votes)throw Error('inconsistent total');
  document.getElementById('res').innerHTML=Object.keys(labels).map(k=>{
    const p=total?Math.round(counts[k]/total*100):0;
    const color=k==='review'?'#5b7fc2':k==='accept'?'#2f8f6b':'var(--red)';
    return '<div class="row"><span>'+labels[k]+'<br><small class="note">'+counts[k].toLocaleString()+' votes</small></span><div class="t" style="height:22px;background:var(--blue2);border-radius:4px;overflow:hidden"><i style="display:block;height:100%;width:'+p+'%;background:'+color+'"></i></div><b style="text-align:right">'+p+'%</b></div>';
  }).join('');
  document.getElementById('total').textContent='Total votes: '+total.toLocaleString();
  pollStatus=data.status;
  fresh=true;
  resultStatus.textContent='Updated '+new Date().toLocaleTimeString()+' · Refreshes every 15 seconds.';
  sync();
  if(pollStatus==='open'&&onPoll()&&!voted&&storageOK)ensureCaptcha();
}
async function refreshResults(){
  if(fetching||!onPoll()||document.hidden)return;
  fetching=true;
  try {
    const response=await fetch(API+'/rest/v1/rpc/mida_get_results',{
      method:'POST',headers:{apikey:PUBLIC_KEY,'Content-Type':'application/json'},
      body:'{}',cache:'no-store',signal:AbortSignal.timeout(12000)
    });
    if(!response.ok)throw Error('results unavailable');
    renderResults(await response.json());
  } catch {
    fresh=false;
    resultStatus.textContent=pollStatus===null?'Unable to load results. Retrying automatically.':'Showing the last available totals. Reconnecting…';
    if(pollStatus===null)document.getElementById('total').textContent='Results unavailable';
    sync();
  } finally {fetching=false;}
}
function loadCaptcha(){
  if(window.turnstile)return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    captchaScript=script;
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async=true;
    const timeout=setTimeout(()=>{script.remove();captchaScript=null;reject(Error('captcha timeout'));},15000);
    script.onload=()=>{clearTimeout(timeout);window.turnstile?resolve():reject(Error('captcha unavailable'));};
    script.onerror=()=>{clearTimeout(timeout);script.remove();captchaScript=null;reject(Error('captcha unavailable'));};
    document.head.append(script);
  });
}
async function ensureCaptcha(){
  if(widgetId!==null||captchaLoading||!onPoll()||pollStatus!=='open'||voted)return;
  captchaLoading=true;
  try{
    await loadCaptcha();
    if(!onPoll()||pollStatus!=='open'||voted)return;
    captchaError=false;
    widgetId=window.turnstile.render(captchaHost,{
      sitekey:SITE_KEY,action:'mida_vote',theme:'auto',
      size:captchaHost.clientWidth<300?'compact':'flexible',
      callback:value=>{token=value;captchaError=false;sync();},
      'expired-callback':()=>{token='';sync();},
      'error-callback':()=>{token='';captchaError=true;sync();},
      'timeout-callback':()=>{token='';captchaError=true;sync();},
      'unsupported-callback':()=>{token='';captchaError=true;sync();}
    });
  }catch{token='';captchaError=true;}
  finally{captchaLoading=false;sync();}
}
function resetCaptcha(){
  token='';
  if(widgetId!==null)try{window.turnstile.reset(widgetId);}catch{widgetId=null;captchaHost.replaceChildren();}
}
function markVoted(){
  voted=true;
  messageInput.value='';
  nameInput.value='';
  contactInput.value='';
  brochureEmail.value='';
  brochureRequested.checked=false;
  try{localStorage.setItem(VOTED_KEY,browserId);}catch{}
}
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(pending||voted||!fresh||pollStatus!=='open'||!storageOK)return;
  const selected=choices.find(x=>x.checked);
  if(!selected||!Object.hasOwn(labels,selected.value)){err.textContent='Please choose one of the three options.';return;}
  if(!counties.includes(sel.value)){err.textContent='Please choose your county.';return;}
  if(!token){err.textContent='Please complete the verification.';return;}
  const requested=brochureRequested.checked;
  const email=requested?brochureEmail.value.trim().toLowerCase():'';
  const message=messageInput.value.trim();
  if(requested&&(!validEmail.test(email)||email.length>254||!brochureEmail.validity.valid)){
    err.textContent='Please enter a valid email address to receive the brochure.';
    brochureEmail.focus();return;
  }
  if(message.length>2000||/[\u0000\uD800-\uDFFF]/u.test(message)){
    err.textContent='Please enter a valid message of no more than 2,000 characters.';
    messageInput.focus();return;
  }
  const name=nameInput.value.trim();
  const contactNumber=contactInput.value.trim();
  const normalizedContact=contactNumber.replace(/[ ()-]/g,'');
  if(name.length>120||/[\u0000-\u001f\u007f-\u009f\uD800-\uDFFF]/u.test(name)){
    err.textContent='Please enter a valid name of no more than 120 characters.';
    nameInput.focus();return;
  }
  if(contactNumber&&(contactNumber.length>40||!/^\+?[0-9 ()-]+$/.test(contactNumber)||!/^\+?[0-9]{7,15}$/.test(normalizedContact))){
    err.textContent='Please enter a valid contact number containing 7 to 15 digits, or leave it blank.';
    contactInput.focus();return;
  }
  const payload={option:selected.value,county:sel.value,browser_id:browserId,token,message,name,contact_number:normalizedContact,email,brochure_requested:requested};
  pending=true;err.textContent='';sync();
  try{
    const response=await fetch(API+'/functions/v1/mida-vote',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(35000)
    });
    const result=await response.json();
    if(response.ok&&result.code==='vote_accepted'){
      if(requested){
        brochureReceipt.textContent='Your brochure request was recorded. If this edition has not already been requested for your email address, it will be processed automatically. Please check your inbox and spam folder.';
        brochureReceipt.hidden=false;
      }
      markVoted();
    }
    else if(response.status===409&&result.code==='already_voted'){markVoted();}
    else if(result.code==='poll_closed'){pollStatus='closed';err.textContent='Voting is currently closed.';}
    else if(result.code==='invalid_email'){err.textContent='Please enter a valid email address to receive the brochure.';}
    else if(result.code==='invalid_name'){err.textContent='Please enter a valid name, or leave it blank.';}
    else if(result.code==='invalid_whatsapp'){err.textContent='Please enter a valid contact number, or leave it blank.';}
    else if(result.code==='rate_limited'){err.textContent='Too many attempts. Please try again in ten minutes.';}
    else if(['captcha_failed','captcha_already_used'].includes(result.code)){err.textContent='Verification expired or failed. Please complete a new verification.';}
    else {err.textContent='Your vote could not be confirmed. Please try again.';}
  }catch{err.textContent='Your vote could not be confirmed. Please reconnect and try again.';}
  finally{pending=false;resetCaptcha();sync();void refreshResults();}
});
addEventListener('hashchange',()=>{if(onPoll())void refreshResults();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&onPoll())void refreshResults();});
addEventListener('online',()=>{if(onPoll())void refreshResults();});
addEventListener('storage',e=>{if(e.key===VOTED_KEY&&e.newValue===browserId){markVoted();sync();}});
setInterval(()=>void refreshResults(),15000);
sync();
if(onPoll())void refreshResults();
}
