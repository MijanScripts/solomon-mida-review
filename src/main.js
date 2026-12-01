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

const labels={accept:'Accept as is',review:'Review first',reject:'Reject'};
const KEY='midareview-demo';
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{accept:0,review:0,reject:0,voted:false}}catch(e){return{accept:0,review:0,reject:0,voted:false}}}
let st=load();
function save(){try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}}
function render(){
  const t=st.accept+st.review+st.reject;
  document.getElementById('res').innerHTML=Object.keys(labels).map(k=>{const p=t?Math.round(st[k]/t*100):0;return `<div class="row"><span>${labels[k]}</span><div class="t" style="height:22px;background:var(--blue2);border-radius:4px;overflow:hidden"><i style="display:block;height:100%;width:${p}%;background:${k==='review'?'#5b7fc2':k==='accept'?'#2f8f6b':'var(--red)'}"></i></div><b style="text-align:right">${p}%</b></div>`}).join('');
  document.getElementById('total').textContent=t?`Total votes: ${t}`:'No votes yet. Be the first.';
  document.getElementById('thanks').hidden=!st.voted;
}
render();
document.getElementById('pollForm').addEventListener('submit',e=>{
  e.preventDefault();
  const v=document.querySelector('input[name=v]:checked'),err=document.getElementById('err');
  if(st.voted){err.textContent='You have already voted on this device.';return}
  if(!v){err.textContent='Please choose one of the three options.';return}
  if(!sel.value){err.textContent='Please choose your county.';return}
  const em=document.getElementById('email').value.trim(),ok=document.getElementById('consent').checked;
  if(em&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){err.textContent='Please check your email address.';return}
  const wa=document.getElementById('wa').value.replace(/[\s()-]/g,'');
  if(wa&&!/^\+?\d{7,15}$/.test(wa)){err.textContent='Please check your WhatsApp number.';return}
  if((em||wa)&&!ok){err.textContent='Tick the box if you want us to send you the brochure, or leave email and WhatsApp blank.';return}
  if(ok&&!em&&!wa){err.textContent='Please enter an email or WhatsApp number so we can send the brochure.';return}
  err.textContent='';st[v.value]++;st.voted=true;save();render();
});
}
