(function(){
"use strict";
const $=id=>document.getElementById(id);
function applyStyle(e,s){for(const p of String(s).split(";")){const i=p.indexOf(":");if(i>0)e.style.setProperty(p.slice(0,i).trim(),p.slice(i+1).trim())}}
function el(tag,attrs,...kids){
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs||{})){
    if(v==null||v===false)continue;
    if(k==="class")e.className=v;else if(k==="style")applyStyle(e,v);else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v===true?"":v);
  }
  for(const k of kids.flat()){if(k==null||k===false)continue;e.append(k instanceof Node?k:document.createTextNode(String(k)))}
  return e;
}
const safeUrl=u=>typeof u==="string"&&/^https?:\/\/[^\s<>"']+$/i.test(u.trim())?u.trim():null;
const link=(u,t)=>{const s=safeUrl(u);return s?el("a",{href:s,target:"_blank",rel:"noopener noreferrer"},t||s):null};
const linkLabel=(l,u)=>{
  let t=String(l||"").replace(/https?:\/\/[^\s<>"')]+/gi,"").replace(/\b[0-9]{5}[A-Z]{1,2}[0-9]{4}(?:-[0-9]{8})?\b/g,"").replace(/\(\s*KUMOTTU\s*\)/gi,"").replace(/\s{2,}/g," ").trim();
  if(t)return t;
  try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return u}
};
const richText=s=>{
  const txt=String(s||""),re=/https?:\/\/[^\s<>"')]+/gi,out=[];let last=0,m;
  while((m=re.exec(txt))!==null){
    if(m.index>last)out.push(txt.slice(last,m.index));
    const raw=m[0],clean=raw.replace(/[.,;:]+$/,""),trail=raw.slice(clean.length);
    const a=link(clean,linkLabel("",clean));
    if(a)out.push(a);else out.push(clean);
    if(trail)out.push(trail);
    last=m.index+raw.length;
  }
  if(last<txt.length)out.push(txt.slice(last));
  return out;
};
const pl=(n,one,many)=>n===1?one:many;
const fiDate=s=>{const m=/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec((s||"").trim());return m?new Date(+m[3],+m[2]-1,+m[1]):null};
const fmt=d=>d?`${d.getDate()}.${d.getMonth()+1}.${d.getFullYear()}`:"–";
const fmtShort=d=>d?`${d.getDate()}.${d.getMonth()+1}.`:"–";
const pad=n=>String(n).padStart(2,"0");
const isoDate=s=>{const d=s?new Date(s):null;return d&&!isNaN(d)?d:null};
const fmtIso=s=>{const d=isoDate(s);return d?`${fmt(d)} klo ${pad(d.getHours())}.${pad(d.getMinutes())}`:"–"};
const norm=s=>(s||"").toLocaleLowerCase("fi");
const MONTHS=["Tammikuu","Helmikuu","Maaliskuu","Huhtikuu","Toukokuu","Kesäkuu","Heinäkuu","Elokuu","Syyskuu","Lokakuu","Marraskuu","Joulukuu"];
const statusClass=s=>{const v=norm(s);return v==="voimassa"?"s-voimassa":v==="kumottu"?"s-kumottu":v==="päättynyt"?"s-paattynyt":v==="säädöshanke"?"s-hanke":v==="tarkistettava"?"s-tarkistettava":"s-muu"};
const statusVar=s=>{const v=norm(s);return v==="voimassa"?"var(--ok)":v==="säädöshanke"?"var(--proj)":v==="tarkistettava"?"var(--warn)":"var(--off)"};
const typeVar=t=>{const v=norm(t);return v.startsWith("eu-")?"var(--eu)":v.startsWith("kansallinen")||v==="hallituksen esitys"?"var(--accent)":v.startsWith("kansainvälinen")?"var(--intl)":v.includes("hanke")||v==="lausuntopyyntö"?"var(--proj)":"var(--off)"};
/* "38, 39, 134" ja "1–9, 12–14" -> numerot */
function nros(s){
  const out=new Set();
  for(const part of String(s||"").split(/[,;]/)){
    const m=/^\s*(\d+)\s*[–-]\s*(\d+)\s*$/.exec(part);
    if(m){for(let i=+m[1];i<=+m[2]&&i-+m[1]<300;i++)out.add(String(i))}
    else{const n=/\d+/.exec(part);if(n)out.add(n[0])}
  }
  return [...out];
}

let REG=[],LOG=[],RUNS=[],regGen=null,runsGen=null,loadedOnce=false;
const byNro=new Map(),logByNro=new Map();
const HIDDEN_DEFAULT_STATUSES=new Set(["kumottu","päättynyt"]);
const activeRegList=()=>REG.filter(r=>!HIDDEN_DEFAULT_STATUSES.has(norm(r.voimassaolo)));
const fStatuses=new Set(),fTypes=new Set(),openDetails=new Set();
let statusValues=[],typeValues=[],statusesInitialized=false,exportAll=false;
let regSort={key:"nimi",dir:1};
let upcomingExpanded=false;
const UPCOMING_DEFAULT=6;
const PAGE=30;let logLimit=PAGE;

/* ---- välilehdet ---- */
const TABS=["yleiskuva","saadokset","muutokset","lahteet"];
const normTab=t=>t==="ajot"?"lahteet":t==="havainnot"?"muutokset":t;
function showTab(t){t=normTab(t);if(!TABS.includes(t))t="yleiskuva";
  TABS.forEach(k=>{const on=k===t;$("tab-"+k).hidden=!on;const b=$("tabbtn-"+k);b.setAttribute("aria-selected",String(on));b.tabIndex=on?0:-1});
  try{localStorage.setItem("lp-tab",t)}catch(e){}}
function goTab(t){t=normTab(t);if(location.hash.slice(1)===t)showTab(t);else location.hash=t;window.scrollTo(0,0)}
window.addEventListener("hashchange",()=>{const h=normTab(location.hash.slice(1));if(TABS.includes(h))showTab(h)});
document.querySelectorAll(".tab").forEach(b=>{
  b.addEventListener("click",()=>goTab(b.dataset.tab));
  b.addEventListener("keydown",e=>{const i=TABS.indexOf(b.dataset.tab);let n=null;
    if(e.key==="ArrowRight")n=(i+1)%TABS.length;else if(e.key==="ArrowLeft")n=(i+TABS.length-1)%TABS.length;
    if(n!=null){e.preventDefault();goTab(TABS[n]);$("tabbtn-"+TABS[n]).focus()}});
});
function stickyH(){const f=$("filters");return document.querySelector(".tabs").offsetHeight+(getComputedStyle(f).position==="sticky"?f.offsetHeight+6:0)}
function applyDefaultStatuses(){fStatuses.clear();statusValues.forEach(v=>{if(!HIDDEN_DEFAULT_STATUSES.has(norm(v)))fStatuses.add(v)})}
function closeTypeMenu(){const m=$("fTypeMenu");if(!m||m.hidden)return;m.hidden=true;$("fTypeBtn").setAttribute("aria-expanded","false")}
function closeExportMenu(){const m=$("exportMenu");if(!m||m.hidden)return;m.hidden=true;$("exportBtn").setAttribute("aria-expanded","false")}
function clearRegFilters(){$("qReg").value="";fTypes.clear();applyDefaultStatuses();$("fPending").checked=false;closeTypeMenu()}
function hasExtraDetails(r){return Boolean((r.huomio||"").trim()||(r.vireilla||"").trim()||(r.tausta||"").trim()||(r.direktiivi||"").trim()||(logByNro.get(r.nro)||[]).length)}
function openNro(n){
  clearRegFilters();
  const r=byNro.get(String(n));
  if(r&&r.voimassaolo&&!fStatuses.has(r.voimassaolo))fStatuses.add(r.voimassaolo);
  if(r&&hasExtraDetails(r))openDetails.add(r.nro);
  renderReg();
  if(location.hash.slice(1)!=="saadokset")history.pushState(null,"","#saadokset");
  showTab("saadokset");
  const tr=document.getElementById("nro-"+n);if(!tr)return;
  window.scrollTo({top:tr.getBoundingClientRect().top+window.scrollY-stickyH()-12});
  tr.classList.remove("flash");void tr.offsetWidth;tr.classList.add("flash");
}
function filterReg(type,status){
  clearRegFilters();
  if(type){fTypes.add(type)}
  if(status){fStatuses.clear();fStatuses.add(status)}
  renderReg();goTab("saadokset");
}
function filterPendingReg(){
  clearRegFilters();
  $("fPending").checked=true;
  renderReg();goTab("saadokset");
}
const nroButtons=s=>nros(s).map(n=>byNro.has(n)?el("button",{class:"nro",type:"button",title:byNro.get(n).nimi,onclick:()=>openNro(n)},"Nro "+n):el("span",{class:"mono muted"},"Nro "+n));

/* ---- tulevat muutokset ---- */
const UPCOMING_MONTHS=[
  ["tammikuu",0,"Tammi"],["helmikuu",1,"Helmi"],["maaliskuu",2,"Maalis"],
  ["huhtikuu",3,"Huhti"],["toukokuu",4,"Touko"],["kesäkuu",5,"Kesä"],
  ["heinäkuu",6,"Heinä"],["elokuu",7,"Elo"],["syyskuu",8,"Syys"],
  ["lokakuu",9,"Loka"],["marraskuu",10,"Marras"],["joulukuu",11,"Joulu"],
];
function parseUpcoming(raw,todayStart){
  const s=String(raw||"").trim();
  if(!s)return null;
  const dates=[];
  let m;
  const dre=/(\d{1,2})\.(\d{1,2})\.(\d{4})/g;
  while((m=dre.exec(s))!==null){
    const d=new Date(+m[3],+m[2]-1,+m[1]);
    if(d.getFullYear()===+m[3]&&d.getMonth()===+m[2]-1&&d.getDate()===+m[1])dates.push(d);
  }
  if(dates.length){
    const future=dates.filter(d=>d.getTime()>=todayStart).sort((a,b)=>a-b);
    if(!future.length)return null;
    const d=future[0];
    return {sortTs:d.getTime(),endTs:d.getTime(),label:`${d.getDate()}.${d.getMonth()+1}.${d.getFullYear()}`,exact:true,raw:s};
  }
  const low=s.toLocaleLowerCase("fi");
  m=/\bq([1-4])\s*[/\-\s]?\s*(20\d{2})\b/i.exec(s);
  if(m){
    const q=+m[1],y=+m[2];
    const endTs=new Date(y,q*3,0).getTime();
    if(endTs<todayStart)return null;
    return {sortTs:new Date(y,q*3-1,15).getTime(),endTs,label:`Q${q}/${y}`,exact:false,raw:s};
  }
  m=/\b(1[0-2]|0?[1-9])\s*\/\s*(20\d{2})\b/.exec(s);
  if(m){
    const mo=+m[1]-1,y=+m[2];
    const endTs=new Date(y,mo+1,0).getTime();
    if(endTs<todayStart)return null;
    return {sortTs:new Date(y,mo,15).getTime(),endTs,label:`${mo+1}/${y}`,exact:false,raw:s};
  }
  for(const [stem,mo,short] of UPCOMING_MONTHS){
    const re=new RegExp(`\\b${stem}[a-zäö]*\\s+(20\\d{2})\\b`,"i");
    m=re.exec(low);
    if(m){
      const y=+m[1],endTs=new Date(y,mo+1,0).getTime();
      if(endTs<todayStart)return null;
      return {sortTs:new Date(y,mo,15).getTime(),endTs,label:`${short} ${y}`,exact:false,raw:s};
    }
  }
  const seasons=[
    [/\balkuvuo[a-zäö]*\s+(20\d{2})\b/i,y=>({sortTs:new Date(y,1,15).getTime(),endTs:new Date(y,4,0).getTime(),label:`Alkuvuosi ${y}`})],
    [/\bkev[äa][a-zäö]*\s+(20\d{2})\b/i,y=>({sortTs:new Date(y,3,15).getTime(),endTs:new Date(y,5,0).getTime(),label:`Kevät ${y}`})],
    [/\bh1\s*[/\-\s]?\s*(20\d{2})\b/i,y=>({sortTs:new Date(y,3,15).getTime(),endTs:new Date(y,6,0).getTime(),label:`H1/${y}`})],
    [/\bkes[äa][a-zäö]*\s+(20\d{2})\b/i,y=>({sortTs:new Date(y,6,15).getTime(),endTs:new Date(y,8,0).getTime(),label:`Kesä ${y}`})],
    [/\bsyks[a-zäö]*\s+(20\d{2})\b/i,y=>({sortTs:new Date(y,9,15).getTime(),endTs:new Date(y,11,0).getTime(),label:`Syksy ${y}`})],
    [/\bh2\s*[/\-\s]?\s*(20\d{2})\b/i,y=>({sortTs:new Date(y,9,15).getTime(),endTs:new Date(y,11,31).getTime(),label:`H2/${y}`})],
    [/\bloppuvuo[a-zäö]*\s+(20\d{2})\b/i,y=>({sortTs:new Date(y,10,15).getTime(),endTs:new Date(y,11,31).getTime(),label:`Loppuvuosi ${y}`})],
  ];
  for(const [re,make] of seasons){
    m=re.exec(low);
    if(m){
      const y=+m[1],p=make(y);
      if(p.endTs<todayStart)return null;
      return {...p,exact:false,raw:s};
    }
  }
  m=/\b(20\d{2})\s*[–-]\s*(20\d{2})\b/.exec(s);
  if(m){
    const y1=+m[1],y2=+m[2];
    const endTs=new Date(Math.max(y1,y2),11,31).getTime();
    if(endTs<todayStart)return null;
    return {sortTs:new Date(y1,11,31).getTime(),endTs,label:`${y1}–${y2}`,exact:false,raw:s};
  }
  m=/\b(20\d{2})\b/.exec(s);
  if(m){
    const y=+m[1];
    const endTs=new Date(y,11,31).getTime();
    if(endTs<todayStart)return null;
    return {sortTs:new Date(y,11,31).getTime(),endTs,label:String(y),exact:false,raw:s};
  }
  return null;
}
function upcomingChanges(log,reg,todayStart){
  const items=[],seen=new Set();
  for(const e of log||[]){
    const p=parseUpcoming(e.voimaantulo,todayStart);
    if(!p)continue;
    const ns=nros(e.nrot);
    if(p.exact)ns.forEach(n=>seen.add(`${n}:${p.sortTs}`));
    items.push({saados:e.saados,nrot:e.nrot,ns,...p});
  }
  for(const r of reg||[]){
    if(HIDDEN_DEFAULT_STATUSES.has(norm(r.voimassaolo)))continue;
    const d=fiDate(r.voimaantulo);
    if(!d||d.getTime()<todayStart)continue;
    const ts=d.getTime();
    if(seen.has(`${r.nro}:${ts}`))continue;
    seen.add(`${r.nro}:${ts}`);
    const label=`${d.getDate()}.${d.getMonth()+1}.${d.getFullYear()}`;
    items.push({saados:r.nimi,nrot:r.nro,ns:[r.nro],sortTs:ts,endTs:ts,label,exact:true,raw:r.voimaantulo});
  }
  return items.sort((a,b)=>(a.sortTs-b.sortTs)||(a.endTs-b.endTs)||(a.exact===b.exact?0:a.exact?-1:1)||String(a.saados||"").localeCompare(String(b.saados||""),"fi"));
}
/* ---- tulevat muutokset loppu ---- */
function renderUpcoming(){
  const now=new Date(),todayStart=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
  const list=upcomingChanges(LOG,REG,todayStart);
  $("upcomingCount").textContent=loadedOnce?(list.length?`${list.length} tulossa`:"Ei tulevia"):"";
  const box=$("upcoming");box.replaceChildren();
  if(!list.length){
    box.append(el("li",{class:"muted"},loadedOnce?"Ei tiedossa olevia tulevia muutoksia.":"Ladataan…"));
    $("upcomingMore").hidden=true;
    return;
  }
  const shown=upcomingExpanded?list:list.slice(0,UPCOMING_DEFAULT);
  shown.forEach(item=>{
    const ns=item.ns.filter(n=>byNro.has(n));
    const r=ns.length?byNro.get(ns[0]):null;
    const showNote=norm(item.raw)!==norm(item.label);
    box.append(el("li",{},el("button",{type:"button",title:ns.length?"Näytä säädös":"Näytä muutokset",onclick:()=>ns.length?openNro(ns[0]):goTab("muutokset")},
      el("span",{class:item.exact?"d exact":"d"},item.label),
      el("span",{class:"c",style:r?`--c:${typeVar(r.tyyppi)}`:null}),
      el("span",{class:"body"},el("span",{class:"t"},item.saados),showNote?el("span",{class:"note"},item.raw):null),
      el("span",{class:"x"},item.ns.slice(0,3).map(n=>"Nro "+n).join(" ")))));
  });
  const more=$("upcomingMore");
  more.hidden=list.length<=UPCOMING_DEFAULT;
  more.textContent=upcomingExpanded?"Näytä vähemmän":`Näytä kaikki (${list.length})`;
}

/* ---- tila ja yleiskuva ---- */
function setStatus(kind,text){$("dot").className="dot"+(kind?" "+kind:"");$("statusText").textContent=text}
function renderStatus(){
  if(!loadedOnce)return;
  const stamps=[regGen,runsGen,RUNS[0]&&RUNS[0].run].map(isoDate).filter(Boolean).sort((a,b)=>b-a);
  if(stamps.length){const d=stamps[0];setStatus("live",`Päivitetty ${fmtShort(d)} klo ${pad(d.getHours())}.${pad(d.getMinutes())}`)}
  else setStatus("live",`${REG.length} ${pl(REG.length,"säädös","säädöstä")} · ${LOG.length} ${pl(LOG.length,"muutos","muutosta")}`);
  $("status").title=`${REG.length} ${pl(REG.length,"säädös","säädöstä")} · ${LOG.length} ${pl(LOG.length,"muutos","muutosta")}`;
}
function renderSummary(){
  const active=activeRegList(),archived=REG.length-active.length;
  const archiveNote=archived?` (lisäksi ${archived} kumottua tai päättynyttä)`:"";
  $("pictureLabel").textContent="Tilanne";
  $("pictureTitle").textContent=active.length?`${active.length} ${pl(active.length,"säädös","säädöstä")} aktiivisessa seurannassa`:REG.length?`${REG.length} ${pl(REG.length,"säädös","säädöstä")} rekisterissä`:"Ei dataa";
  $("pictureText").textContent=`Viralliset tietolähteet (Finlex, EUR-Lex, Hankeikkuna, Traficom, ERA) tarkistetaan viikoittain${archiveNote}.`;
  $("srcChecked").textContent="Viralliset julkiset lähteet";
  $("pictureText").className="";
  const d90=Date.now()-90*864e5,cnt=f=>REG.filter(f).length;
  const nPend=active.filter(r=>(r.vireilla||"").trim()).length;
  const nLog90=LOG.filter(e=>{const d=fiDate(e.havaittu);return d&&d.getTime()>=d90}).length;
  const cards=[
    [active.length,pl(active.length,"Aktiivinen säädös","Aktiivista säädöstä")],
    [cnt(r=>norm(r.voimassaolo)==="voimassa"),"Voimassa"],
    [nPend,pl(nPend,"Vireillä oleva muutos","Vireillä olevaa muutosta")],
    [nLog90,pl(nLog90,"Muutos 90 päivässä","Muutosta 90 päivässä")],
  ];
  $("kpis").replaceChildren(...cards.map(([n,t])=>el("div",{class:"kpi"},el("b",{},n),el("span",{},t))));
  /* tulevat muutokset */
  renderUpcoming();
  /* uusimmat muutokset */
  const box=$("latest");box.replaceChildren();
  const top=sortedLog().slice(0,6);
  if(!top.length)box.append(el("li",{class:"muted"},loadedOnce?"Ei muutoksia.":"Ladataan…"));
  top.forEach(({e,d})=>{const ns=nros(e.nrot).filter(n=>byNro.has(n));const r=ns.length?byNro.get(ns[0]):null;
    box.append(el("li",{},el("button",{type:"button",title:ns.length?"Näytä säädös":"Näytä muutokset",onclick:()=>ns.length?openNro(ns[0]):goTab("muutokset")},
      el("span",{class:"d"},fmt(d)),el("span",{class:"c",style:r?`--c:${typeVar(r.tyyppi)}`:null}),el("span",{class:"t"},e.saados),
      el("span",{class:"x"},nros(e.nrot).slice(0,3).map(n=>"Nro "+n).join(" ")))))});
  /* jakaumat */
  const bars=(id,key,colour,onPick,source)=>{const by={};source.forEach(r=>{const k=r[key]||"–";by[k]=(by[k]||0)+1});
    const rows=Object.entries(by).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"fi"));const m=Math.max(1,...rows.map(r=>r[1]));
    $(id).replaceChildren(...rows.map(([k,n])=>el("button",{class:"attr-row",type:"button",title:`Näytä: ${k}`,onclick:()=>onPick(k)},
      el("span",{},k),el("span",{class:"bar"},el("i",{style:`width:${n/m*100}%;--c:${colour(k)}`})),el("span",{class:"mono"},n))));
    if(!rows.length)$(id).append(el("div",{class:"muted"},"Ei säädöksiä."))};
  bars("byType","tyyppi",typeVar,k=>filterReg(k,null),active);
  bars("byStatus","voimassaolo",statusVar,k=>filterReg(null,k),REG);
}

/* ---- muutokset ---- */
function sortedLog(){return LOG.map((e,i)=>({e,i,d:fiDate(e.havaittu)})).sort((a,b)=>((b.d?b.d.getTime():0)-(a.d?a.d.getTime():0))||b.i-a.i)}
function renderLog(){
  const q=norm($("qLog").value.trim());
  const list=sortedLog().filter(({e})=>!q||norm([e.saados,e.kuvaus,e.nrot,e.voimaantulo].join(" ")).includes(q));
  $("logCount").textContent=`${list.length} / ${LOG.length} ${pl(LOG.length,"muutos","muutosta")}`+(list.length>logLimit?` · näytetään ${logLimit}`:"");
  const box=$("log");box.replaceChildren();
  if(!list.length){box.append(el("div",{class:"empty-state"},LOG.length?"Ei muutoksia hakuehdoilla.":"Muutoksia ei ole vielä kirjattu."));$("logMore").hidden=true;return}
  const mk=d=>d?d.getFullYear()*100+d.getMonth():-1,per={};list.forEach(({d})=>{const k=mk(d);per[k]=(per[k]||0)+1});
  let cur=null;
  list.slice(0,logLimit).forEach(({e,d})=>{const k=mk(d);
    if(k!==cur){cur=k;box.append(el("div",{class:"wk-head"},el("h3",{},d?`${MONTHS[d.getMonth()]} ${d.getFullYear()}`:"Päiväämättömät"),el("span",{class:"eyebrow"},`${per[k]} ${pl(per[k],"muutos","muutosta")}`)))}
    const ns=nros(e.nrot).filter(n=>byNro.has(n));const r=ns.length?byNro.get(ns[0]):null;
    box.append(el("article",{class:"ev"},
      el("div",{class:"when"},el("span",{},fmt(d))),
      el("div",{class:"cat",style:r?`--c:${typeVar(r.tyyppi)}`:null},el("h3",{},e.saados),
        el("div",{class:"meta"},...nroButtons(e.nrot),e.voimaantulo?el("span",{class:"pill s-voimassa"},"Voimaan: "+e.voimaantulo):null,r&&r.tyyppi?el("span",{class:"muted"},r.tyyppi):null),
        el("p",{},...richText(e.kuvaus)),
        safeUrl(e.lahde)?el("div",{class:"meta"},link(e.lahde,"Lähde")):null)))});
  $("logMore").hidden=list.length<=logLimit;
}

/* ---- säädökset ---- */
function renderStatusChips(values){
  $("fStatus").replaceChildren(...values.map(v=>el("button",{class:"chip",type:"button","aria-pressed":String(fStatuses.has(v)),
    onclick:()=>{fStatuses.has(v)?fStatuses.delete(v):fStatuses.add(v);renderReg()}},el("i",{style:`--c:${statusVar(v)}`}),v)));
}
function renderTypeMenu(){
  const btn=$("fTypeBtn"),menu=$("fTypeMenu");
  const sel=[...fTypes];
  btn.textContent=!sel.length?"Tyyppi: Kaikki":sel.length===1?"Tyyppi: "+sel[0]:`Tyyppi: ${sel.length} valittu`;
  btn.classList.toggle("active",sel.length>0);
  btn.title=sel.length?sel.join(", "):"Kaikki tyypit";
  const counts={};REG.filter(r=>fStatuses.size>0&&fStatuses.has(r.voimassaolo)).forEach(r=>{if(r.tyyppi)counts[r.tyyppi]=(counts[r.tyyppi]||0)+1});
  menu.replaceChildren(
    el("div",{class:"msel-head"},el("span",{},"Valitse yksi tai useampi"),
      sel.length?el("button",{class:"reset",type:"button",onclick:()=>{fTypes.clear();renderReg()}},"Tyhjennä"):null),
    ...typeValues.map(v=>el("label",{class:"msel-opt"},
      el("input",{type:"checkbox",checked:fTypes.has(v),onchange:e=>{e.target.checked?fTypes.add(v):fTypes.delete(v);renderReg()}}),
      el("i",{style:`--c:${typeVar(v)}`}),el("span",{},v),el("span",{class:"cnt"},counts[v]||0)))
  );
}
function fact(label,value){return value?[el("dt",{},label),el("dd",{},...richText(value))]:[]}
function sortRegList(list){
  const {key,dir}=regSort;
  const cmp=(a,b)=>{
    if(key==="nro")return (parseInt(a.nro,10)||0)-(parseInt(b.nro,10)||0);
    if(key==="voimaantulo"){const da=fiDate(a.voimaantulo),db=fiDate(b.voimaantulo);return (da?da.getTime():0)-(db?db.getTime():0)}
    if(key==="voimassaolo"){const ia=statusValues.indexOf(a.voimassaolo),ib=statusValues.indexOf(b.voimassaolo);return (ia<0?99:ia)-(ib<0?99:ib)}
    return String(a[key]||"").localeCompare(String(b[key]||""),"fi");
  };
  return [...list].sort((a,b)=>(cmp(a,b)*dir)||((parseInt(a.nro,10)||0)-(parseInt(b.nro,10)||0)));
}
function filteredRegList(){
  const q=norm($("qReg").value.trim()),fp=$("fPending").checked;
  return sortRegList(REG.filter(r=>
    (!fTypes.size||fTypes.has(r.tyyppi))&&
    (fStatuses.size>0&&fStatuses.has(r.voimassaolo))&&
    (!fp||(r.vireilla||"").trim())&&
    (!q||norm(Object.values(r).join(" ")).includes(q))
  ));
}

/* ---- vienti (Excel .xlsx, CSV, leikepöytä) ---- */
const EXPORT_COLS=[
  ["Nro",r=>r.nro,8],
  ["Säädös",r=>r.nimi,36],
  ["Diaarinumero / säädöksen numero",r=>r.numero,28],
  ["Tyyppi",r=>r.tyyppi,20],
  ["Voimassaolo",r=>r.voimassaolo,15],
  ["Antaja",r=>r.antaja,24],
  ["Voimaantulo / pvm",r=>r.voimaantulo,15],
  ["Kuvaus",r=>r.kuvaus,44],
  ["Lähde",r=>r.linkki,28],
  ["Linkki (URL)",r=>safeUrl(r.url)||"",42],
  ["Huomio",r=>r.huomio,34],
  ["Vireillä olevat muutokset",r=>r.vireilla,34],
  ["Kansallinen täytäntöönpano / EU-tausta",r=>r.tausta,40],
  ["Direktiivin asema",r=>r.direktiivi,40],
];
const exportRowValues=r=>EXPORT_COLS.map(([,fn])=>String(fn(r)||"").trim());
function guardSpreadsheetCell(v){
  const s=String(v||"");
  return s&&(/^[=+@\t\r]/.test(s)||/^-(?!$|\s*$)/.test(s))?"'"+s:s;
}
function buildCsv(rows){
  const esc=v=>{const s=guardSpreadsheetCell(v).replace(/\r?\n/g," ");return /[;"\r\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s};
  const lines=[EXPORT_COLS.map(([h])=>esc(h)).join(";")];
  for(const r of rows)lines.push(exportRowValues(r).map(esc).join(";"));
  return "\uFEFF"+lines.join("\r\n")+"\r\n";
}
function buildTsv(rows){
  const clean=v=>guardSpreadsheetCell(v).replace(/[\t\r\n]+/g," ");
  const lines=[EXPORT_COLS.map(([h])=>clean(h)).join("\t")];
  for(const r of rows)lines.push(exportRowValues(r).map(clean).join("\t"));
  return lines.join("\r\n")+"\r\n";
}
function xmlEsc(s){
  return String(s||"").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"")
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
function colLetters(n){
  let s="",x=n+1;
  while(x>0){const rem=(x-1)%26;s=String.fromCharCode(65+rem)+s;x=Math.floor((x-1)/26)}
  return s;
}
function crc32Bytes(buf){
  let crc=0xffffffff;
  for(let i=0;i<buf.length;i++){
    crc^=buf[i];
    for(let b=0;b<8;b++)crc=(crc>>>1)^(crc&1?0xedb88320:0);
  }
  return (crc^0xffffffff)>>>0;
}
function packZipStore(files){
  const enc=new TextEncoder();
  const entries=files.map(([name,text])=>{
    const nameB=enc.encode(name),dataB=enc.encode(text);
    return {nameB,dataB,crc:crc32Bytes(dataB)};
  });
  let localLen=0,cdLen=0;
  for(const e of entries){localLen+=30+e.nameB.length+e.dataB.length;cdLen+=46+e.nameB.length}
  const out=new Uint8Array(localLen+cdLen+22);
  const dv=new DataView(out.buffer);
  let pos=0;
  for(const e of entries){
    e.off=pos;
    dv.setUint32(pos,0x04034b50,true);dv.setUint16(pos+4,20,true);dv.setUint16(pos+6,0x0800,true);
    dv.setUint32(pos+14,e.crc,true);dv.setUint32(pos+18,e.dataB.length,true);dv.setUint32(pos+22,e.dataB.length,true);
    dv.setUint16(pos+26,e.nameB.length,true);
    out.set(e.nameB,pos+30);out.set(e.dataB,pos+30+e.nameB.length);
    pos+=30+e.nameB.length+e.dataB.length;
  }
  const cdOff=pos;
  for(const e of entries){
    dv.setUint32(pos,0x02014b50,true);dv.setUint16(pos+4,20,true);dv.setUint16(pos+6,20,true);dv.setUint16(pos+8,0x0800,true);
    dv.setUint32(pos+16,e.crc,true);dv.setUint32(pos+20,e.dataB.length,true);dv.setUint32(pos+24,e.dataB.length,true);
    dv.setUint16(pos+28,e.nameB.length,true);dv.setUint32(pos+42,e.off,true);
    out.set(e.nameB,pos+46);
    pos+=46+e.nameB.length;
  }
  dv.setUint32(pos,0x06054b50,true);dv.setUint16(pos+8,entries.length,true);dv.setUint16(pos+10,entries.length,true);
  dv.setUint32(pos+12,cdLen,true);dv.setUint32(pos+16,cdOff,true);
  return out;
}
function buildXlsx(rows){
  const NS_SS="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const NS_R="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const NS_REL="http://schemas.openxmlformats.org/package/2006/relationships";
  const NS_CT="http://schemas.openxmlformats.org/package/2006/content-types";
  const colsXml=EXPORT_COLS.map(([,,w],i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("");
  const headCells=EXPORT_COLS.map(([h],i)=>`<c r="${colLetters(i)}1" t="inlineStr" s="1"><is><t>${xmlEsc(h)}</t></is></c>`).join("");
  const sheetRows=[`<row r="1" ht="24" customHeight="1">${headCells}</row>`];
  const links=[];
  const urlColIdx=EXPORT_COLS.findIndex(([h])=>h==="Linkki (URL)");
  rows.forEach((r,idx)=>{
    const rn=idx+2,vals=exportRowValues(r);
    const cells=vals.map((v,ci)=>{
      const ref=colLetters(ci)+rn;
      if(ci===0&&/^\d+$/.test(v))return `<c r="${ref}" s="2"><v>${v}</v></c>`;
      if(ci===urlColIdx&&safeUrl(v)){
        const rid="rId"+(links.length+1);
        links.push({ref,rid,url:safeUrl(v)});
        return `<c r="${ref}" t="inlineStr" s="3"><is><t>${xmlEsc(v)}</t></is></c>`;
      }
      return `<c r="${ref}" t="inlineStr" s="0"><is><t>${xmlEsc(v)}</t></is></c>`;
    }).join("");
    sheetRows.push(`<row r="${rn}">${cells}</row>`);
  });
  const lastRef=colLetters(EXPORT_COLS.length-1)+(rows.length+1);
  const hlXml=links.length?`<hyperlinks>${links.map(l=>`<hyperlink ref="${l.ref}" r:id="${l.rid}"/>`).join("")}</hyperlinks>`:"";
  const sheetXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
    +`<worksheet xmlns="${NS_SS}" xmlns:r="${NS_R}">`
    +`<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    +`<cols>${colsXml}</cols>`
    +`<sheetData>${sheetRows.join("")}</sheetData>`
    +`<autoFilter ref="A1:${lastRef}"/>${hlXml}</worksheet>`;
  const stylesXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
    +`<styleSheet xmlns="${NS_SS}">`
    +`<fonts count="3"><font><sz val="10"/><name val="Calibri"/></font>`
    +`<font><b/><sz val="10"/><color rgb="FF152029"/><name val="Calibri"/></font>`
    +`<font><u/><sz val="10"/><color rgb="FF1D5A7E"/><name val="Calibri"/></font></fonts>`
    +`<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>`
    +`<fill><patternFill patternType="solid"><fgColor rgb="FFE6EAED"/><bgColor indexed="64"/></patternFill></fill></fills>`
    +`<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>`
    +`<border><left/><right/><top/><bottom style="thin"><color rgb="FFD3DADE"/></bottom><diagonal/></border></borders>`
    +`<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
    +`<cellXfs count="4">`
    +`<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>`
    +`<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`
    +`<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>`
    +`<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>`
    +`</cellXfs></styleSheet>`;
  const wbXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
    +`<workbook xmlns="${NS_SS}" xmlns:r="${NS_R}"><sheets><sheet name="Säädökset" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  const wbRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
    +`<Relationships xmlns="${NS_REL}">`
    +`<Relationship Id="rId1" Type="${NS_R}/worksheet" Target="worksheets/sheet1.xml"/>`
    +`<Relationship Id="rId2" Type="${NS_R}/styles" Target="styles.xml"/></Relationships>`;
  const rootRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
    +`<Relationships xmlns="${NS_REL}"><Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const ctXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
    +`<Types xmlns="${NS_CT}">`
    +`<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`
    +`<Default Extension="xml" ContentType="application/xml"/>`
    +`<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`
    +`<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    +`<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
  const parts=[
    ["[Content_Types].xml",ctXml],
    ["_rels/.rels",rootRels],
    ["xl/workbook.xml",wbXml],
    ["xl/_rels/workbook.xml.rels",wbRels],
    ["xl/styles.xml",stylesXml],
    ["xl/worksheets/sheet1.xml",sheetXml],
  ];
  if(links.length){
    const sRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      +`<Relationships xmlns="${NS_REL}">`
      +links.map(l=>`<Relationship Id="${l.rid}" Type="${NS_R}/hyperlink" Target="${xmlEsc(l.url)}" TargetMode="External"/>`).join("")
      +`</Relationships>`;
    parts.push(["xl/worksheets/_rels/sheet1.xml.rels",sRels]);
  }
  return packZipStore(parts);
}
function exportFilename(ext,isSubset){
  const d=new Date();
  const stamp=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  return `saantelyrekisteri${isSubset?"-suodatettu":""}-${stamp}.${ext}`;
}
function downloadBlob(blob,name){
  const url=URL.createObjectURL(blob);
  const a=el("a",{href:url,download:name,hidden:true});
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}
let exportMsgTimer;
function flashExportMsg(msg){
  clearTimeout(exportMsgTimer);
  $("exportMsg").textContent=msg;
  exportMsgTimer=setTimeout(()=>{$("exportMsg").textContent=""},3200);
}
function runExport(kind){
  const filtered=filteredRegList();
  const useAll=exportAll||filtered.length===REG.length;
  const rows=useAll?sortRegList(REG):filtered;
  if(!rows.length)return;
  const isSubset=!useAll&&rows.length<REG.length;
  closeExportMenu();
  if(kind==="xlsx"){
    const bytes=buildXlsx(rows);
    downloadBlob(new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),exportFilename("xlsx",isSubset));
    flashExportMsg(`Excel ladattu (${rows.length} ${pl(rows.length,"rivi","riviä")})`);
  }else if(kind==="csv"){
    downloadBlob(new Blob([buildCsv(rows)],{type:"text/csv;charset=utf-8"}),exportFilename("csv",isSubset));
    flashExportMsg(`CSV ladattu (${rows.length} ${pl(rows.length,"rivi","riviä")})`);
  }else if(kind==="tsv"){
    const text=buildTsv(rows);
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(()=>flashExportMsg(`Kopioitu leikepöydälle (${rows.length} ${pl(rows.length,"rivi","riviä")})`))
        .catch(()=>flashExportMsg("Kopiointi epäonnistui."));
    }else flashExportMsg("Leikepöytä ei ole käytettävissä.");
  }
}
function renderExportMenu(filteredCount){
  const btn=$("exportBtn"),menu=$("exportMenu");
  btn.disabled=!REG.length;
  const hasSubset=filteredCount<REG.length;
  if(!hasSubset)exportAll=false;
  const count=exportAll?REG.length:filteredCount;
  const disabled=!count;
  menu.replaceChildren(
    el("div",{class:"msel-head"},el("span",{},`Vietävänä ${count} ${pl(count,"säädös","säädöstä")}`),el("span",{class:"mono"},"14 saraketta")),
    hasSubset?el("label",{class:"export-scope"},
      el("input",{type:"checkbox",checked:exportAll,onchange:e=>{exportAll=e.target.checked;renderExportMenu(filteredCount)}}),
      el("span",{},`Sisällytä kaikki säädökset (${REG.length})`)):null,
    el("button",{class:"export-item",type:"button",role:"menuitem",disabled,onclick:()=>runExport("xlsx")},el("span",{},"Lataa Excel"),el("span",{class:"ext"},".xlsx")),
    el("button",{class:"export-item",type:"button",role:"menuitem",disabled,onclick:()=>runExport("csv")},el("span",{},"Lataa CSV"),el("span",{class:"ext"},".csv")),
    el("button",{class:"export-item",type:"button",role:"menuitem",disabled,onclick:()=>runExport("tsv")},el("span",{},"Kopioi leikepöydälle"),el("span",{class:"ext"},"TSV"))
  );
}

function renderReg(){
  renderStatusChips(statusValues);
  renderTypeMenu();
  const list=filteredRegList();
  renderExportMenu(list.length);
  $("regCount").textContent=`${list.length} / ${REG.length}`;
  const tbl=$("reg");tbl.replaceChildren();
  const cols=[
    ["nro","ID",true],["nimi","Säädös",true],["tyyppi","Tyyppi",true],["voimassaolo","Tila",true],
    ["antaja","Antaja",true],["voimaantulo","Voimaantulo",true],["kuvaus","Kuvaus",false],["linkki","Lähde",false]
  ];
  tbl.append(el("thead",{},el("tr",{},...cols.map(([k,label,sortable])=>{
    if(!sortable)return el("th",{scope:"col"},label);
    const active=regSort.key===k;
    const ariaSort=active?(regSort.dir>0?"ascending":"descending"):"none";
    return el("th",{scope:"col","aria-sort":ariaSort},
      el("button",{class:"sort-btn",type:"button","aria-sort":active?ariaSort:null,
        onclick:()=>{regSort=active?{key:k,dir:-regSort.dir}:{key:k,dir:1};renderReg()}},label));
  }))));
  const tb=el("tbody");
  if(!list.length){
    const msg=!REG.length?"Rekisteri on tyhjä.":!fStatuses.size?"Valitse vähintään yksi tila tai palauta oletussuodattimet.":"Ei säädöksiä hakuehdoilla.";
    tb.append(el("tr",{},el("td",{colspan:cols.length,class:"empty-state"},msg)));
    tbl.append(tb);
    return;
  }
  for(const r of list){
    const changes=logByNro.get(r.nro)||[];
    const extra=hasExtraDetails(r),isOpen=extra&&openDetails.has(r.nro);
    const toggle=()=>{if(!extra)return;isOpen?openDetails.delete(r.nro):openDetails.add(r.nro);renderReg()};
    const row=el("tr",{id:"nro-"+r.nro,class:"reg-row"+(extra?" has-more":"")+(isOpen?" open":""),
      onclick:extra?e=>{if(e.target.closest("a,button"))return;toggle()}:null},
      el("td",{class:"reg-no"},
        extra?el("button",{class:"reg-toggle",type:"button","aria-expanded":String(isOpen),"aria-label":(isOpen?"Piilota lisätiedot: ":"Näytä lisätiedot: ")+r.nimi,onclick:toggle},isOpen?"▾":"▸"):el("span",{class:"reg-toggle","aria-hidden":"true"},""),
        r.nro),
      el("td",{class:"reg-name"},el("span",{class:"t"},r.nimi),r.numero?el("span",{class:"id"},r.numero):null),
      el("td",{},el("span",{class:"pill",style:`color:${typeVar(r.tyyppi)}`},r.tyyppi||"–")),
      el("td",{},el("div",{class:"reg-pills"},
        el("span",{class:"pill "+statusClass(r.voimassaolo)},r.voimassaolo||"–"),
        (r.vireilla||"").trim()?el("span",{class:"pill s-tarkistettava"},"muutos vireillä"):null,
        changes.length?el("span",{class:"pill s-hanke"},`${changes.length} ${pl(changes.length,"muutos","muutosta")}`):null)),
      el("td",{class:"reg-issuer"},r.antaja||"–"),
      el("td",{class:"reg-date"},r.voimaantulo||"–"),
      el("td",{class:"reg-desc"},r.kuvaus||"–"),
      el("td",{class:"reg-src"},link(r.url,linkLabel(r.linkki,r.url))||r.linkki||"–")
    );
    tb.append(row);
    if(isOpen){
      tb.append(el("tr",{class:"reg-detail"},el("td",{colspan:cols.length},
        el("dl",{class:"facts"},
          ...fact("Huomio",r.huomio),...fact("Vireillä olevat muutokset",r.vireilla),
          ...fact("Kansallinen täytäntöönpano / EU-tausta",r.tausta),...fact("Direktiivin asema",r.direktiivi),
          ...(changes.length?[el("dt",{},"Muutokset"),el("dd",{},el("ul",{class:"sub"},...changes.map(e=>el("li",{},el("span",{class:"d"},e.havaittu),e.saados,". ",...richText(e.kuvaus)," ",link(e.lahde,"Lähde")))))]:[])
        ))));
    }
  }
  tbl.append(tb);
}

function index(){
  byNro.clear();logByNro.clear();
  REG.forEach(r=>byNro.set(r.nro,r));
  LOG.forEach(e=>{nros(e.nrot).forEach(n=>{if(!logByNro.has(n))logByNro.set(n,[]);logByNro.get(n).push(e)})});
  for(const list of logByNro.values())list.sort((a,b)=>((fiDate(b.havaittu)||0)-(fiDate(a.havaittu)||0)));
  const uniq=k=>[...new Set(REG.map(r=>r[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"fi"));
  typeValues=uniq("tyyppi");
  [...fTypes].forEach(v=>{if(!typeValues.includes(v))fTypes.delete(v)});
  const order=["Voimassa","Säädöshanke","Tarkistettava","Päättynyt","Kumottu"];
  statusValues=uniq("voimassaolo").sort((a,b)=>{const i=order.indexOf(a),j=order.indexOf(b);return (i<0?99:i)-(j<0?99:j)||a.localeCompare(b,"fi")});
  if(!statusesInitialized&&statusValues.length){applyDefaultStatuses();statusesInitialized=true}
  else{[...fStatuses].forEach(v=>{if(!statusValues.includes(v))fStatuses.delete(v)})}
}
function render(){
  renderStatus();renderSummary();renderLog();renderReg();
  if(loadedOnce){const act=activeRegList().length;$("n-muutokset").textContent=LOG.length;$("n-saadokset").textContent=act}
  $("foot").replaceChildren(
    "Lähteet: Finlex (oikeusministeriö), EUR-Lex (© Euroopan unioni), valtioneuvoston Hankeikkuna, Traficom, ERA."+
    (loadedOnce?` ${REG.length} ${pl(REG.length,"säädös","säädöstä")}, ${LOG.length} ${pl(LOG.length,"muutos","muutosta")}.`:"")+
    " Tiedot ovat julkisista lähteistä; tarkista sitovat tiedot aina alkuperäisestä lähteestä. ",
    el("button",{class:"reset",type:"button",onclick:()=>goTab("lahteet")},"Lisätiedot lähteistä →")
  );
}

let tq;
$("qLog").addEventListener("input",()=>{clearTimeout(tq);tq=setTimeout(()=>{logLimit=PAGE;renderLog()},150)});
$("logMore").addEventListener("click",()=>{logLimit+=PAGE;renderLog()});
$("qReg").addEventListener("input",renderReg);
$("fPending").addEventListener("change",renderReg);
$("fTypeBtn").addEventListener("click",()=>{const m=$("fTypeMenu");const open=m.hidden;closeExportMenu();m.hidden=!open;$("fTypeBtn").setAttribute("aria-expanded",String(open))});
$("exportBtn").addEventListener("click",()=>{const m=$("exportMenu");const open=m.hidden;closeTypeMenu();m.hidden=!open;$("exportBtn").setAttribute("aria-expanded",String(open))});
document.addEventListener("click",e=>{if(!$("fTypeWrap").contains(e.target))closeTypeMenu();if(!$("exportWrap").contains(e.target))closeExportMenu()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeTypeMenu();closeExportMenu()}});
$("regReset").addEventListener("click",()=>{clearRegFilters();renderReg()});
$("latestAll").addEventListener("click",()=>goTab("muutokset"));
$("upcomingPending").addEventListener("click",filterPendingReg);
$("upcomingMore").addEventListener("click",()=>{upcomingExpanded=!upcomingExpanded;renderUpcoming()});

/* teema: tallennettu valinta tai järjestelmän asetus */
const mqDark=matchMedia("(prefers-color-scheme: dark)");
function effTheme(){return document.documentElement.dataset.theme||(mqDark.matches?"dark":"light")}
function paintThemeBtn(){const d=effTheme()==="dark";const b=$("themeBtn");b.textContent=d?"\u2600\uFE0E":"\u263E";const l=d?"Vaihda vaaleaan teemaan":"Vaihda tummaan teemaan";b.setAttribute("aria-label",l);b.title=l}
$("themeBtn").addEventListener("click",()=>{const n=effTheme()==="dark"?"light":"dark";const r=document.documentElement;
  if(n===(mqDark.matches?"dark":"light")){delete r.dataset.theme;try{localStorage.removeItem("tk-theme")}catch(e){}}
  else{r.dataset.theme=n;try{localStorage.setItem("tk-theme",n)}catch(e){}}
  paintThemeBtn()});
mqDark.addEventListener("change",paintThemeBtn);paintThemeBtn();
/* pysyvän välilehtipalkin korkeus suodatinpalkkia ja vierityskohtia varten */
{const tb=document.querySelector(".tabs");const f=()=>document.documentElement.style.setProperty("--tabs-h",tb.offsetHeight+"px");f();if(window.ResizeObserver)new ResizeObserver(f).observe(tb)}
render();
{let t=normTab(location.hash.slice(1));if(!TABS.includes(t)){t="yleiskuva";try{const v=normTab(localStorage.getItem("lp-tab"));if(TABS.includes(v))t=v}catch(e){}}showTab(t)}

/* ---- data: register.json ja runs.json ---- */
const REFRESH_MS=10*60*1000;
async function getJson(name){const r=await fetch(name+"?t="+Date.now(),{cache:"no-store"});if(!r.ok)throw new Error(name+": HTTP "+r.status);return r.json()}
async function load(){
  const [reg,runs]=await Promise.allSettled([getJson("register.json"),getJson("runs.json")]);
  if(reg.status==="fulfilled"){const d=reg.value;REG=Array.isArray(d.register)?d.register:[];LOG=Array.isArray(d.changelog)?d.changelog:[];regGen=d.generatedAt||null}
  if(runs.status==="fulfilled"){const d=runs.value;RUNS=Array.isArray(d.runs)?d.runs:[];runsGen=d.generatedAt||null}
  if(reg.status==="rejected"&&!loadedOnce){setStatus("warn","Tietoja ei voitu ladata. Lataa sivu myöhemmin uudelleen.");return}
  loadedOnce=true;index();render();
  if([reg,runs].some(x=>x.status==="rejected"))setStatus("warn","Osa tiedoista ei latautunut. Näytetyt tiedot voivat olla vanhoja.");
}
load();
setInterval(load,REFRESH_MS);
})();
