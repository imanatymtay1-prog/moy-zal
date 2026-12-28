{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const MUS={chest:'Грудь',back:'Спина',legs:'Ноги',shoulders:'Плечи',biceps:'Бицепс',triceps:'Трицепс',abs:'Пресс',cardio:'Кардио'};
const SUB={legs:{'':'Все',calf:'Икры',quad:'Бёдра спереди',ham:'Бёдра сзади',glute:'Ягодицы, внутри бедра'},shoulders:{'':'Все',press:'Жим вверх',side:'Плечи сбоку',front:'Плечи спереди',rear:'Плечи сзади'}};
const KIND={m:'Тренажёр',c:'Блок с тросом',f:'Штанга, гантели',b:'Свой вес',t:'На время',k:'Кардио'};
const ORD=['legs','back','shoulders','chest','biceps','triceps','abs','cardio'];
const WD=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],WF=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
const DEF={chest:['machchest','pecdeck','incdb'],back:['latpull','cablerow','isorow'],legs:['legpress','legext','lyingcurl','calfst'],shoulders:['machsh','lateral','reardelt'],biceps:['machcurl','hammer'],triceps:['pushdown','ropeover'],abs:['abmach','kneeraise'],cardio:['tread']};
const day=(...m)=>({m,x:m.flatMap(k=>DEF[k])});
const BASE={1:day('chest','triceps'),3:day('back','biceps'),5:day('legs','shoulders')};

/* ---------- данные: всё лежит на этом телефоне. Записи в localStorage, фото в IndexedDB ---------- */
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
let S=load('gym1',{docs:{}}),syncMsg='';
const persist=()=>{try{localStorage.setItem('gym1',JSON.stringify(S));syncMsg=''}catch{syncMsg='Не получается сохранить запись: на телефоне нет места или включён приватный режим.'}showSync()};
// документы: d_ДАТА {sets:[{id,ex,w,r,t,u,x}]}, plan {days,u}, n_УПР {t,img,u}, c_ID {своё упражнение,u}
const merge=(a,b)=>{ if(!a)return b;if(!b)return a;
  if(a.sets||b.sets){const m={};for(const s of[...(a.sets||[]),...(b.sets||[])])if(!m[s.id]||s.u>m[s.id].u)m[s.id]=s;return{sets:Object.values(m).sort((p,q)=>p.t-q.t)}}
  return (b.u||0)>(a.u||0)?b:a};
const put=(id,d)=>{S.docs[id]=d;persist()};
const showSync=()=>{$('#sync').hidden=!syncMsg;$('#sync .w').textContent=syncMsg};

// фото: p_ID из файла с фотографиями, u_ID снято самим
const IMG={};let idb=null;
const open_=()=>new Promise((ok,no)=>{const r=indexedDB.open('gym',1);r.onupgradeneeded=()=>r.result.createObjectStore('img');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=(mode,f)=>new Promise((ok,no)=>{const t=idb.transaction('img',mode),r=f(t.objectStore('img'));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)});
const show=(k,b)=>{if(IMG[k])URL.revokeObjectURL(IMG[k]);IMG[k]=URL.createObjectURL(b)};
const addPics=async m=>{await tx('readwrite',o=>{for(const[k,b]of m)o.put(b,k)});for(const[k,b]of m)show(k,b)};
const allPics=async()=>{const[k,v]=[await tx('readonly',o=>o.getAllKeys()),await tx('readonly',o=>o.getAll())];return k.map((x,i)=>[x,v[i]])};
async function boot(){
  try{idb=await open_();for(const[k,b]of await allPics())show(k,b);if(Object.keys(IMG).length)soft()}catch{}
  try{navigator.storage?.persist?.()}catch{}
  if('serviceWorker'in navigator){const had=!!navigator.serviceWorker.controller;
    // новая версия докачалась сразу после запуска: показать её, если ничего не вводят
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&performance.now()<20000&&!typing())location.reload()});
    navigator.serviceWorker.register('sw.js').catch(()=>{})}
}
const b64=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});
const unb64=u=>{const[h,d]=u.split(','),a=atob(d),n=new Uint8Array(a.length);for(let i=0;i<a.length;i++)n[i]=a.charCodeAt(i);return new Blob([n],{type:/image\/(jpeg|png|webp)/.exec(h)?.[0]||'image/jpeg'})};
async function backup(){
  const photos={};if(idb)for(const[k,b]of await allPics())if(k.startsWith('u_'))photos[k]=await b64(b);
  return new File([JSON.stringify({app:'moy-zal',v:1,date:iso(),docs:S.docs,photos})],'moy-zal-'+iso()+'.json',{type:'application/json'})}
const clean=(id,d)=>{ if(!d||typeof d!='object')return null;
  if(/^d_\d{4}-\d\d-\d\d$/.test(id))return Array.isArray(d.sets)?{sets:d.sets.filter(s=>s&&typeof s.id=='string'&&typeof s.ex=='string').map(s=>({id:s.id,ex:s.ex,w:+s.w||0,r:+s.r||0,t:+s.t||0,u:+s.u||0,...(s.x?{x:1}:{})}))}:null;
  return /^(plan|[op]_\d{4}-\d\d-\d\d|n_\w+|c_\w+)$/.test(id)?d:null};
async function restore(file){
  const j=JSON.parse(await file.text());if(j.app!=='moy-zal')throw 0;let n=0,ph=0;
  for(const[k,v]of Object.entries(j.docs||{})){const d=clean(k,v);if(d){S.docs[k]=merge(S.docs[k],d);if(d.sets)n++}}persist();
  const P=Object.entries(j.photos||{}).filter(([k,v])=>/^[pu]_\w+$/.test(k)&&String(v).startsWith('data:image/'));
  if(P.length&&idb){await addPics(P.map(([k,v])=>[k,unb64(v)]));ph=P.length}
  return[n?pl(n,'тренировочный день','тренировочных дня','тренировочных дней'):'',ph?pl(ph,'фото','фото','фото'):''].filter(Boolean).join(' и ')||'записей в файле нет'}

/* ---------- помощники ---------- */
// «сегодня» всегда по времени Казахстана (UTC+5), день меняется в 00:00
const kz=()=>{const d=new Date(Date.now()+18e6);return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())};
const iso=(d=kz())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const pd=s=>{const[y,m,d]=s.split('-');return new Date(+y,m-1,+d)};
const wd=(d=kz())=>d.getDay()||7;
const dl=(s,o={day:'numeric',month:'long'})=>pd(s).toLocaleDateString('ru-RU',o);
const pl=(n,a,b,c)=>n+' '+(n%10==1&&n%100!=11?a:n%10>1&&n%10<5&&(n%100<10||n%100>20)?b:c);
const num=n=>String(+(+n).toFixed(2)).replace('.',',');
const exs=()=>[...Object.entries(S.docs).filter(([k,v])=>k.startsWith('c_')&&!v.x).map(([k,v])=>({...v,id:k})),...EX];
const get=id=>EX.find(e=>e.id===id)||(S.docs[id]?.n?{...S.docs[id],id}:null);
const plan=()=>S.docs.plan?.days||BASE;
const pday=i=>plan()[i]||{m:[],x:[]};
// план на конкретную дату: документ o_ДАТА {m,x,u}, off:1 = снова как в недельном плане
const ovr=d=>{const o=S.docs['o_'+d];return o&&!o.off?o:null};
const dplan=d=>ovr(d)||pday(wd(pd(d)));
const shift=(d,n)=>{const x=pd(d);x.setDate(x.getDate()+n);return iso(x)};
const nextDay=()=>{for(let k=1;k<32;k++){const d=shift(iso(),k);if(dplan(d).m.length)return d}return null};
const exFor=m=>{for(let i=1;i<8;i++){const x=pday(i).x.filter(e=>get(e)?.m==m);if(x.length)return x}return DEF[m]};
const doneM=d=>{const u=new Set(sets(d).map(s=>get(s.ex)?.m));return ORD.filter(m=>u.has(m))};
// план дня: документ p_ДАТА {x:[упражнения],u}; каждый день свой, старые остаются для истории
const picks=d=>S.docs['p_'+d]?.x||[];
// h: когда упражнение убрали с экрана дня; сами подходы при этом не удаляются
const setPicks=(d,x,gone=[])=>{const h={...S.docs['p_'+d]?.h},t=Date.now();for(const e of[...picks(d),...gone])if(!x.includes(e))h[e]=t;for(const e of x)delete h[e];put('p_'+d,{x,h,u:t})};
const hid=(d,x)=>{const t=S.docs['p_'+d]?.h?.[x];return t&&!sets(d,x).some(s=>s.t>t)};
const musOf=d=>{const p=picks(d).map(x=>get(x)?.m);return ORD.filter(m=>dplan(d).m.includes(m)||p.includes(m))};
const dayRows=d=>{const done=[...new Set(sets(d).map(s=>s.ex))];return[...done,...picks(d).filter(x=>!done.includes(x))].map(x=>{const e=get(x);if(!e)return'';const v=sets(d,x);return `<button class="hr" data-a="open" data-v="${esc(x)}">${pic(e)}<span><b>${esc(e.n)}</b><span>${v.length?esc(v.map(s=>fmt(s,e.k)).join(', ')):d<iso()?'Было в плане, не сделано':'В плане, ещё не сделано'}</span></span></button>`}).join('')};
const savePlan=days=>put('plan',{days,u:Date.now()});
const sets=(date,ex)=>(S.docs['d_'+date]?.sets||[]).filter(s=>!s.x&&(!ex||s.ex===ex));
const dates=()=>Object.keys(S.docs).filter(k=>k.startsWith('d_')&&sets(k.slice(2)).length).map(k=>k.slice(2)).sort().reverse();
const prev=ex=>dates().filter(d=>d<iso()&&sets(d,ex).length);
const fmt=(s,k)=>k=='k'?num(s.r)+'\u00a0мин'+(s.w?' · '+num(s.w):''):k=='t'?num(s.r)+'\u00a0сек'+(s.w?' · +'+num(s.w)+'\u00a0кг':''):k=='b'?(s.w?'+'+num(s.w)+'\u00a0кг\u00a0×\u00a0':'')+num(s.r)+(s.w?'':'\u00a0раз'):num(s.w)+'\u00a0кг\u00a0×\u00a0'+num(s.r);
const DRAWN=new Set(['abductor', 'adductor', 'arnold', 'barcurl', 'barrow', 'bench', 'benchdip', 'cabfront', 'cablecurl', 'cablerow', 'cabseatlat', 'calfbar', 'calfpress', 'calfse', 'calfst', 'closegrip', 'crossover', 'crunch', 'dbbench', 'dbcurl', 'dbfly', 'dbsh', 'dead', 'dips', 'ezcurl', 'frontraise', 'goblet', 'hack', 'hammer', 'hyper', 'incbar', 'incdb', 'incmach', 'kickback', 'lateral', 'latmach', 'latpull', 'legext', 'legpress', 'legraise', 'lunge', 'lyingcurl', 'machchest', 'machcurl', 'machpreach', 'machsh', 'machtri', 'onedbsh', 'pecdeck', 'plate', 'preacher', 'pullup', 'pushdown', 'pushup', 'rdl', 'rearfly', 'revfly', 'rope', 'ropeover', 'seatbar', 'seatcurl', 'shrug', 'skull', 'smithbench', 'smithsq', 'squat', 'strarm', 'under', 'upbar', 'upright', 'vpull']);
const pic=(e,c='')=>{const own=S.docs['n_'+e.id]?.img&&IMG['u_'+e.id],src=own||IMG['p_'+e.id]||(DRAWN.has(e.id)?'img/'+e.id+'.webp':'');
  return src?`<img class="ph ${own?'own':''} ${c}" loading="lazy" alt="${esc(e.n)}" src="${src}">`:`<span class="ph nof ${c}">${fig(e.m)}</span>`};
let tt;let ta=0;const toast=(msg,undo)=>{ta=Date.now();const t=$('#toast');t.innerHTML=`<span>${esc(msg)}</span>`;if(undo){const b=document.createElement('button');b.textContent='Отменить';b.onclick=()=>{undo();t.hidden=true;draw()};t.append(b)}t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,5000)};
// фигурка: одна и та же, подсвечена нужная мышца; спина и трицепс показаны сзади
const fig=m=>{const back=m=='back'||m=='triceps',h=k=>m==k?' class="h"':'',r=(x,y,w,H,k='',q=2)=>`<rect x="${x}" y="${y}" width="${w}" height="${H}" rx="${q}"${h(k)}/>`;
  if(m=='cardio')return '<svg class="fig" viewBox="0 0 44 66" aria-hidden="true"><path class="h" d="M22 50C8 40 5 33 5 26a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 7-3 14-17 24Z"/><path class="ln" d="M8 33h8l3-6 5 12 3-6h9"/></svg>';
  return `<svg class="fig" viewBox="0 0 44 66" aria-hidden="true"><circle cx="22" cy="6" r="5"/>${r(19,10,6,5)}${back?`<path${h('back')} d="M14 14.500h16l1.500 7-3 13h-13l-3-13Z"/>`:r(14.5,14.5,7,8,'chest')+r(22.500,14.5,7,8,'chest')+r(16,23.500,12,11.500,'abs')}
  <ellipse cx="11.500" cy="17.500" rx="3.600" ry="4"${h('shoulders')}/><ellipse cx="32.500" cy="17.500" rx="3.600" ry="4"${h('shoulders')}/>${r(8.500,22,4.800,10,back?'triceps':'biceps')}${r(30.700,22,4.800,10,back?'triceps':'biceps')}${r(7.500,33,4.200,11)}${r(32.300,33,4.200,11)}
  ${r(15,36,6.600,14,'legs',3)}${r(22.400,36,6.600,14,'legs',3)}${r(15.600,51,5,13,'legs')}${r(23.400,51,5,13,'legs')}</svg>`};
const mark='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 5 8-10"/></svg>';

/* ---------- экраны ---------- */
let view='today',sel=null,mus='',leg='',month=iso().slice(0,7),cd=iso(),edit=null,from='today',drafts=load('gymd',{}),form=null;
const card=e=>{const p=prev(e.id)[0],d=sel||iso(),t=sets(d,e.id).length,on=!mus||picks(d).includes(e.id);
  return `<div class="cw"><button class="card" data-a="open" data-v="${esc(e.id)}"><span>${pic(e)}</span><span><b>${esc(e.n)}</b><span>${esc(e.h)}</span>${p?`<span class="last">${dl(p,{day:'numeric',month:'short'})}: ${esc(sets(p,e.id).map(s=>fmt(s,e.k)).slice(0,3).join(', '))}</span>`:''}</span>${t?`<span class="done">${pl(t,'подход','подхода','подходов')}</span>`:''}</button><button class="add" data-a="pick" data-v="${esc(e.id)}" aria-pressed="${on}" aria-label="${esc(e.n)}: ${on?'убрать из плана':'добавить в план'}">${on?mus?mark+'В плане':'Убрать':'+ В план'}</button></div>`};
const list=m=>m.map(k=>MUS[k]).join(', ');
const alone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform);
const tips=()=>{const pk=Object.keys(IMG).some(k=>k.startsWith('p_')),b=load('gymb',null),n=dates().length;
  if(!alone())return `<section class="w"><div class="panel"><h2>Поставь приложение на телефон</h2>${ask?'<p style="margin:6px 0 12px">Появится иконка, и всё будет работать без интернета.</p><button class="btn" data-a="inst">Установить</button>':`<ol><li>${ios?'Открой эту страницу в Safari и нажми «Поделиться»':'Открой эту страницу в Chrome и нажми ⋮ вверху'}.</li><li>Выбери «${ios?'На экран „Домой“':'Добавить на главный экран'}».</li><li>Дальше открывай приложение через иконку.</li></ol>`}<p class="dim sm">Записывай тренировки уже в приложении с иконки: ${ios?'на iPhone записи из браузера туда не попадают':'так они надёжнее хранятся'}.</p></div></section>`;
  if(!pk&&!n)return `<section class="w"><div class="panel"><h2>Есть файл с фото или копией?</h2><p style="margin:6px 0 12px">Загрузи его один раз, и появятся фотографии тренажёров и прошлые записи.</p><button class="btn b2" data-a="go" data-v="data">Загрузить файл</button></div></section>`;
  if(n>=3&&(!b||(pd(iso())-pd(b))/864e5>=14))return `<section class="w"><div class="panel"><h2>Сохрани копию записей</h2><p style="margin:6px 0 12px">${b?'Последняя копия была '+dl(b)+'.':'Копии ещё не было.'} Если телефон сломается, записи останутся.</p><button class="btn b2" data-a="go" data-v="data">К сохранению копии</button></div></section>`;return''};
// восстановление: сколько часов отдыхает мышца после последнего подхода
const REST={chest:48,back:72,legs:72,shoulders:48,triceps:48,biceps:24,abs:24};
// сила нагрузки за день: до 3 подходов с упражнения, 9 подходов (3 упражнения по 3) = ярко-красный
const FULL=9,PER=3;
const loads=()=>{const L=Object.fromEntries(Object.entries(REST).map(([m,h])=>[m,{h,t:0,n:0,left:0,k:0}])),now=Date.now();
  for(const d of dates().slice(0,8)){const D={};
    for(const s of sets(d)){const m=get(s.ex)?.m;if(!REST[m])continue;const q=D[m]??={t:0,x:{}};q.t=Math.max(q.t,s.t);q.x[s.ex]=(q.x[s.ex]||0)+1}
    for(const m in D){const l=L[m],q=D[m],n=Math.min(Object.values(q.x).reduce((a,c)=>a+Math.min(c,PER),0),FULL),f=Math.min(Math.max(1-(now-q.t)/(l.h*36e5),0),1);
      if(q.t>l.t){l.t=q.t;l.n=n;l.left=f*l.h*36e5}
      l.k=Math.min(l.k+f*n/FULL,1)}}
  return L};
const power=n=>n>=FULL?'полная':n>=6?'сильная':n>=3?'средняя':'лёгкая';
// остаток в днях и часах, неполный час считается целым
const left=ms=>{const h=Math.ceil(ms/36e5),d=Math.floor(h/24),r=h%24,w=d%10==1&&d%100!=11?'день':d%10>1&&d%10<5&&(d%100<12||d%100>14)?'дня':'дней';return[d&&d+' '+w,(r||!d)&&r+' ч'].filter(Boolean).join(' ')};
const when=t=>{const d=new Date(t+18e6),day=d.toISOString().slice(0,10),hm=d.toISOString().slice(11,16);return(day==iso()?'сегодня':day==shift(iso(),-1)?'вчера':day==shift(iso(),1)?'завтра':dl(day))+' в '+hm};
// цвет: ярко-красный сразу после нагрузки, к концу отдыха снова серый
const heat=k=>{if(!k)return'';const a=.14+.86*k,c=(x,y)=>Math.round(x+(y-x)*a);return` style="fill:rgb(${c(185,232)},${c(180,12)},${c(177,24)})"`};
// рисунок тела: правая половина (от центра x=120), вторая половина отражается
const BODY='M120 58L135 56C136 66 138 72 146 76C156 80 166 81 174 84C188 89 195 102 194 118C199 130 203 146 202 160C209 172 216 188 216 206C217 218 217 228 217 236C224 242 226 254 222 262C217 270 205 269 202 261C199 252 201 243 206 237C203 222 196 206 190 192C185 182 182 172 180 160C175 150 170 140 167 130C167 150 160 172 153 190C150 202 151 214 154 226C164 244 171 268 168 292C166 308 160 316 158 326C164 344 163 362 157 380C153 392 151 402 152 410C160 416 168 422 165 427C154 431 142 430 138 424C135 416 137 406 138 398C131 382 127 362 130 342C131 334 130 328 129 322C124 300 121 272 120 246Z';
const FORE='M201 164C210 176 217 192 216 212C216 222 215 230 215 236L210 236C208 216 203 196 194 176C197 172 200 169 201 164ZM191 174C198 190 205 214 207 236L205 236C202 220 195 206 190 192C186 184 184 176 183 168C185 172 188 174 191 174Z';
const PARTS=[[
 ['back','M135 61C137 70 143 77 160 82C150 85 140 85 127 83C131 77 134 70 135 61Z'],
 ['chest','M121 87C132 84 146 85 156 89C167 98 172 110 172 122C164 132 146 137 132 132C125 130 121 126 121 120Z'],
 ['shoulders','M160 83C180 82 195 96 193 120C187 128 181 128 176 122C173 110 168 98 156 88Z'],
 ['biceps','M177 126C183 131 189 130 193 124C199 136 202 148 200 162C195 171 187 170 184 162C180 150 177 138 177 126Z'],['',FORE],
 ['abs','M168 132C162 134 156 138 152 142C158 146 163 146 167 144ZM166 148C160 149 154 152 150 155C155 159 161 160 164 157ZM163 161C158 162 152 165 149 168C153 172 158 172 161 170ZM149 144C146 158 146 176 147 194C148 206 150 216 152 226C146 222 141 214 141 206V142C144 140 147 141 149 144ZM122 138C128 136 134 137 138 140V150Q138 153 135 153H122ZM122 156H135Q138 156 138 159V168Q138 171 135 171H122ZM122 174H135Q138 174 138 177V187Q138 190 135 190H122ZM122 193H138C138 210 131 228 122 240Z'],
 ['legs','M155 230C166 248 170 270 167 290C165 304 160 312 155 316C150 306 152 286 154 268C155 254 154 242 152 234ZM150 234C154 252 153 272 149 292C147 302 144 310 141 312C135 298 133 276 136 258C139 246 144 238 150 234ZM133 276C134 292 137 304 140 314C138 322 131 320 129 312C126 300 128 286 133 276ZM147 234C138 242 133 256 131 272C127 282 125 288 124 290C122 274 121 260 121 248C130 246 140 240 147 234ZM150 342C156 346 156 366 150 384C148 394 147 402 146 408C142 396 143 366 145 346ZM155 334C163 348 162 364 156 380C154 374 157 356 152 342ZM134 338C141 346 142 364 140 392C132 378 128 360 134 338Z'],
 ['','M134 320C140 314 150 315 154 320C157 328 153 338 146 339C138 338 133 330 134 320Z']],
[['back','M121 54L133 58C135 68 141 76 160 82C152 92 142 98 137 108C132 124 126 142 121 156ZM146 96C154 102 164 108 171 114C172 122 168 126 162 126C152 126 142 122 137 118C138 110 141 102 146 96ZM136 121C146 128 158 130 168 128C168 148 161 172 152 190C146 194 140 196 134 206C130 190 126 174 123 160C128 148 132 134 136 121ZM121 164C125 180 129 196 132 210C130 220 126 226 121 230Z'],
 ['shoulders','M160 83C180 82 195 96 193 120C186 124 178 120 172 112C164 106 154 100 148 94C152 90 156 87 160 83Z'],
 ['triceps','M174 119C181 125 185 136 187 150C188 160 186 166 183 166C178 154 172 140 169 129ZM184 124C190 125 193 122 195 122C201 136 204 150 201 163C197 170 190 168 189 160C190 146 188 134 184 124Z'],['',FORE],
 ['','M152 194C150 206 151 216 154 226C146 222 138 216 136 208C141 200 146 196 152 194Z'],
 ['legs','M122 232C128 222 142 220 153 228C162 240 163 256 155 266C144 272 130 270 122 262ZM142 273C150 273 158 269 163 263C169 280 166 300 158 320C152 318 147 304 145 290ZM123 267C129 272 135 273 139 273C143 288 146 304 149 318C144 324 137 318 133 308C127 294 124 280 123 267ZM134 326C142 322 146 332 146 346C146 360 143 370 139 372C131 362 128 342 134 326ZM149 326C156 324 162 336 161 350C160 362 156 370 152 372C149 362 148 344 149 326ZM140 377L145 367L151 377C149 388 148 398 148 410H141C142 398 142 386 140 377Z']]];
// тонкие линии волокон, пальцев и складок
const HAND='M205 244C210 242 216 242 220 246M203 250C208 248 212 249 214 252M204 256C208 254 212 255 213 258M206 262C209 260 211 261 212 263M214 252C217 250 220 251 222 254M192 190C198 202 203 216 206 230M205 178C211 192 213 208 213 226';
const FIB=['M124 94C136 92 148 94 158 100M124 102C138 100 154 103 165 110M124 111C138 111 154 114 169 119M125 121C136 124 150 125 163 125M166 86C178 95 184 108 184 125M174 86C186 95 190 108 189 122M184 134C189 142 192 152 192 164M190 134C195 144 197 152 196 162M160 244C163 262 162 286 157 306M144 246C143 266 143 288 143 304M148 244C149 262 147 286 145 300M133 252C129 262 126 270 124 276M134 292C135 300 135 308 134 314M150 354C151 368 149 382 147 394M144 200C145 208 147 214 149 220M126 200C127 210 126 220 124 228M134 58L124 82M129 62L122 78M140 418L141 425M146 420L147 427M152 420L153 428M158 421L159 427M139 324C144 320 149 321 152 325'+HAND,
 'M124 66C130 78 138 84 148 86M124 82C128 92 132 98 138 102M124 100C126 110 128 118 130 122M123 120C124 128 124 136 124 144M143 106C152 112 160 116 168 118M140 113C150 119 158 122 166 122M140 130C150 136 158 138 166 138M137 140C146 148 154 152 163 152M133 152C142 162 148 166 157 168M130 164C136 176 142 180 151 182M125 186C127 196 128 206 128 214M162 88C176 92 186 102 189 118M158 92C170 97 178 104 183 116M176 130C180 140 183 150 184 160M192 130C196 142 197 152 195 162M128 240C138 234 148 236 156 244M127 254C138 258 148 257 156 252M152 280C157 292 158 304 156 312M130 280C134 294 138 306 143 314M136 336C139 346 140 356 139 364M155 334C157 344 157 356 154 364M144 384V404'+HAND];
const HEAD=['<path class="bs" d="M100 33C96 31 96 41 101 45ZM140 33C144 31 144 41 139 45Z"/><path class="bs" d="M120 6C134 6 141 16 140 31C140 44 137 52 131 59C126 64 114 64 109 59C103 52 100 44 100 31C99 16 106 6 120 6Z"/><path class="hr2" d="M100 32C97 14 105 3 121 3C137 3 143 15 140 32C138 27 138 22 135 18C126 21 113 20 106 17C103 21 102 27 100 32Z"/><path class="ln" d="M107 31C110 29 114 29 117 31M123 31C126 29 130 29 133 31M109 35C111 34 114 34 116 35.500M124 35.500C126 34 129 34 131 35M118 35C117 41 116 44 118 46H122C124 44 123 41 122 35M113 52C117 50.500 123 50.500 127 52M116 56H124M104 44C106 50 108 54 111 57M136 44C134 50 132 54 129 57"/>',
 '<path class="bs" d="M100 33C96 31 96 41 101 45ZM140 33C144 31 144 41 139 45Z"/><path class="bs" d="M120 6C134 6 141 16 140 31C140 44 138 52 134 59H106C102 52 100 44 100 31C99 16 106 6 120 6Z"/><path class="hr2" d="M120 3C137 3 143 15 140 32C139 40 137 45 134 49C126 52 114 52 106 49C103 45 101 40 100 32C97 15 103 3 120 3Z"/><path class="ln" d="M114 55C113 62 112 66 109 70M126 55C127 62 128 66 131 70"/>'];
const body=(i,L)=>{const h=`<path class="bs" d="${BODY}"/><path class="sh" d="${BODY}"/>`+PARTS[i].map(([m,d])=>`<g${m?` data-a="rm" data-v="${m}" class="${rm==m?'on':''}"`:''}><path class="m" d="${d}"${m?heat(L[m].k):''}/>${d.split(/(?<=Z)/).map(x=>`<path class="sh" d="${x}"/>`).join('')}</g>`).join('')+`<path class="ln" d="${FIB[i]}"/>`;
  return `<figure><svg viewBox="16 0 208 434" role="img" aria-label="${i?'Тело сзади':'Тело спереди'}"><defs><radialGradient id="sh" cx=".42" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".36"/></radialGradient></defs>${h}<g transform="matrix(-1 0 0 1 240 0)">${h}</g>${HEAD[i]}</svg><figcaption>${i?'Сзади':'Спереди'}</figcaption></figure>`};
// памятка: часть тела крупно, нужная мышца выделена; [мышца, вид, рамка]
const NORM=[['chest',0,'50 62 140 98'],['back',1,'36 50 168 118'],['legs',0,'50 222 140 98'],['shoulders',0,'36 62 168 118'],['triceps',1,'134 106 100 70'],['biceps',0,'134 106 100 70'],['fore',0,'140 160 90 63'],['abs',0,'50 122 140 98']];
const crop=(m,i,vb)=>{const h=`<path class="bs" d="${BODY}"/><path class="sh" d="${BODY}"/>`+PARTS[i].map(([p,d])=>`<path class="m${p==m||m=='fore'&&d==FORE?' hot':''}" d="${d}"/><path class="sh" d="${d}"/>`).join('')+`<path class="ln" d="${FIB[i]}"/>`;return `<svg viewBox="${vb}" aria-hidden="true">${h}<g transform="matrix(-1 0 0 1 240 0)">${h}</g></svg>`};
const norm=()=>`<section class="w"><h2>Сколько нужно отдыхать</h2><div class="nm bd">${NORM.map(([m,i,vb])=>{const h=REST[m]||24;return`<div class="panel">${crop(m,i,vb)}<b>${MUS[m]||'Предплечья'}</b><span>${h} ${h==48?'часов':'часа'}</span></div>`}).join('')}</div></section>`;
let rm='';
const V={
rest(){const L=loads(),R=Object.keys(REST).sort((a,b)=>L[b].left-L[a].left||0),B=R.filter(m=>L[m].k),F=R.filter(m=>!L[m].k);
  return `<header class="top"><div class="w"><h1>Отдых мышц</h1><p>${B.length?'Ещё отдыхают: '+list(B).toLowerCase()+'.':'Все мышцы отдохнули, можно тренировать любую.'}</p></div></header>
  <section class="w"><div class="panel bd"><div class="two2">${body(0,L)}${body(1,L)}</div><p class="cap2" aria-live="polite">${rm?`<b>${MUS[rm]}</b>${L[rm].left?`<strong>${left(L[rm].left)}</strong><span>осталось до восстановления</span>`:'<strong>Отдохнула</strong><span>можно тренировать</span>'}`:'Нажми на мышцу, чтобы увидеть, сколько ей отдыхать'}</p><div class="lg"><span>отдохнула</span><i></i><span>полная нагрузка</span></div></div></section>
  ${B.length?`<section class="w"><h2>Сколько осталось</h2><div class="panel rl">${B.map(m=>`<div><b>${MUS[m]}</b><strong>${left(L[m].left)}</strong><span class="rb"><i${heat(L[m].k).replace('fill','background').replace('style="','style="width:'+(L[m].left/L[m].h/36e3).toFixed(1)+'%;')}></i></span><span class="dim sm">Нагрузка ${power(L[m].n)}: ${L[m].n} из ${FULL} подходов<br>Последний подход: ${when(L[m].t)}<br>Отдохнёт: ${when(L[m].t+L[m].h*36e5)}</span></div>`).join('')}</div></section>`:''}
  ${F.length?`<section class="w"><h2>Можно тренировать</h2><div class="mus in fr">${F.map(m=>`<button data-a="gom" data-v="${m}">${MUS[m]}</button>`).join('')}</div></section>`:''}
  ${norm()}
  <section class="w"><p class="dim sm">Ярко-красной мышца становится после 3 упражнений по 3 подхода за день. Больше 3 подходов одного упражнения цвет не добавляют. Отсчёт идёт от последнего подхода. Это ориентир: если мышца ещё болит, дай ей больше времени.</p></section>`},
today(){const t=iso(),i=sel||t,d=dplan(i),P=picks(i),M=musOf(i),X=P.map(get).filter(Boolean),extra=i!=t?[]:[...new Set(sets(t).map(s=>s.ex))].filter(x=>!P.includes(x)&&!hid(t,x)).map(get).filter(Boolean),nx=nextDay();
  const sec=(h,L)=>L.length?`<section class="w"><h2>${h}</h2><div class="cards">${L.map(e=>card(e)).join('')}</div></section>`:'',dn=X.filter(e=>sets(i,e.id).length).length;
  return `<header class="top"><div class="w"><p>${i==t?'Сегодня '+WF[wd()-1].toLowerCase()+', '+dl(t):'План на '+dl(i)+', '+WF[wd(pd(i))-1].toLowerCase()}</p>
  <h1>${X.length?list(ORD.filter(k=>X.some(e=>e.m==k))):M.length?list(M):i==t?'Сегодня отдых':'День отдыха'}</h1>
  <button class="pd" data-a="mus" data-v="" aria-pressed="${!mus}"><span><b>План дня</b>${X.length?pl(X.length,'упражнение','упражнения','упражнений')+(i==t?', сделано '+dn:''):'пока пустой'}</span><i style="width:${X.length?dn/X.length*100:0}%"></i></button>
  <div class="tiles" role="group" aria-label="Мышцы">${ORD.map(k=>{const n=X.filter(e=>e.m==k).length;return `<button data-a="mus" data-v="${k}" class="${M.includes(k)?'tr':''}" aria-pressed="${mus==k}">${fig(k)}<span>${MUS[k]}</span>${n?`<b aria-label="выбрано ${n}">${n}</b>`:''}</button>`}).join('')}</div>
  ${sel?'<button class="btn wh" data-a="day" data-v="">Вернуться к сегодняшнему дню</button>':''}</div></header>
  ${mus?(SUB[mus]?`<div class="w"><div class="mus in">${Object.entries(SUB[mus]).map(([k,n])=>`<button data-a="leg" data-v="${k}" aria-pressed="${leg==k}">${n}</button>`).join('')}</div></div>`:'')+sec((leg?SUB[mus][leg]:MUS[mus])+': выбери упражнения',exs().filter(e=>e.m==mus&&(!leg||e.g==leg)))+'<section class="w"><button class="btn b2" data-a="new">Добавить своё упражнение</button></section>':
   (X.length?ORD.map(k=>sec(MUS[k],X.filter(e=>e.m==k))).join('')+'<p class="w dim" style="margin-top:18px">По 3–4 подхода. Для роста мышц обычно берут вес, с которым выходит 8–12 раз.</p>':
   `<section class="w"><div class="panel"><h2>План пока пустой</h2><p style="margin:8px 0 14px">${d.m.length?'По календарю: '+list(d.m).toLowerCase()+'. ':nx&&i==t?`Сегодня отдых, следующая тренировка ${dl(nx)}. `:''}Выбери мышцу сверху и нажми «В план» у нужных упражнений.</p>${d.x.length?`<button class="btn" data-a="ready">Взять готовый набор: ${pl(d.x.length,'упражнение','упражнения','упражнений')}</button>`:''}</div></section>`)+sec('Ещё сделано сегодня',extra)}${tips()}`},
data(){const n=dates().length,b=load('gymb',null),pk=Object.keys(IMG).some(k=>k.startsWith('p_'));
  return `<header class="top"><div class="w"><h1>Мои данные</h1><p>${n?'На этом телефоне '+pl(n,'тренировочный день','тренировочных дня','тренировочных дней')+'.':'Записей пока нет.'}</p></div></header>
  <section class="w"><div class="panel"><h2>Сохранить копию</h2><p style="margin:6px 0 12px">Записи лежат только на этом телефоне. Раз в пару недель сохраняй файл в «Файлы», облако или отправь себе в мессенджер.</p><p class="dim sm" style="margin-bottom:12px">${b?'Последняя копия: '+dl(b)+'.':'Копии ещё не было.'} В ней тренировки, планы, заметки и твои фото.</p><button class="btn big" data-a="bk">Сохранить копию</button></div></section>
  <section class="w"><div class="panel"><h2>Загрузить файл</h2><p style="margin:6px 0 12px">Подходит копия с другого телефона или файл с фотографиями тренажёров. То, что уже записано здесь, не пропадёт.</p><label class="btn b2 lb">Выбрать файл<input type="file" id="rs" accept=".json,application/json" hidden></label><p class="dim sm" style="margin-top:10px">${pk?'Фотографии тренажёров загружены.':'Фотографии тренажёров ещё не загружены, показаны рисунки.'}</p></div></section>
  <section class="w"><p class="dim sm">Рисунки упражнений: Everkinetic, лицензия <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ru">CC BY-SA 4.0</a>, два рисунка объединены в один кадр. Источник: <a href="https://github.com/everkinetic/data">github.com/everkinetic/data</a>.</p></section>`},
cal(){const t=iso(),[y,m]=month.split('-').map(Number),first=new Date(y,m-1,1),n=new Date(y,m,0).getDate(),pad=wd(first)-1,cells=[];
  for(let k=1;k<=n;k++){const d=month+'-'+String(k).padStart(2,'0'),D=doneM(d),P=d<t?[]:musOf(d),L=D.length?D:P;
    cells.push(`<button data-a="cday" data-v="${d}" class="${D.length?'done':P.length?'pl':''} ${d==t?'now':''}" aria-pressed="${d==cd}" aria-label="${dl(d)}: ${L.length?(D.length?'сделано ':'по плану ')+list(L):'нет тренировки'}"><b>${k}</b>${L.length>4?'<i>Всё</i><i>тело</i>':L.slice(0,4).map(x=>`<i>${MUS[x]}</i>`).join('')}</button>`)}
  const d=cd,D=sets(d),pm=musOf(d),own=ovr(d),cnt=dates().filter(x=>x.startsWith(month)).length,name=first.toLocaleDateString('ru-RU',{month:'long'});
  return `<header class="top"><div class="w"><div class="row sp" style="flex-wrap:nowrap"><h1 class="cap">${name}${y==kz().getFullYear()?'':' '+y}</h1><div class="row" style="flex:none"><button class="ar" data-a="mon" data-v="-1" aria-label="Прошлый месяц">‹</button><button class="ar" data-a="mon" data-v="1" aria-label="Следующий месяц">›</button></div></div><p>${cnt?'Сделано за месяц: '+pl(cnt,'тренировка','тренировки','тренировок')+'.':'Нажми на день, чтобы посмотреть или поменять тренировку.'}</p>${month!=t.slice(0,7)?'<button class="btn wh" data-a="cday" data-v="'+t+'">К сегодняшнему дню</button>':''}</div></header>
  <section class="w up"><div class="panel cp"><div class="cal">${WD.map(x=>`<span>${x}</span>`).join('')}${'<span></span>'.repeat(pad)}${cells.join('')}</div><p class="dim sm key"><i class="k1"></i>сделано <i class="k2"></i>по плану</p></div></section>
  <section class="w" id="cd"><div class="day"><h2>${dl(d,{weekday:'long',day:'numeric',month:'long'})}</h2>
  ${D.length?`<p class="dim" style="margin-bottom:8px">Сделано: ${list(doneM(d)).toLowerCase()}</p>`:''}${dayRows(d)||(d<t?'<p class="dim">В этот день записей нет.</p>':'')}
  ${d>=t?`<p style="margin-top:8px">${pm.length?'Что тренируем в этот день:':'По плану отдых. Можно выбрать мышцы:'}</p><div class="mus in">${ORD.map(k=>`<button data-a="dm" data-v="${k}" aria-pressed="${pm.includes(k)}">${MUS[k]}</button>`).join('')}</div>
  <p class="dim sm" style="margin-top:8px">${own?'Изменено только на эту дату. Чтобы так было всегда, нажми «Повторять».':'Нажми на мышцу, чтобы добавить или убрать её.'}</p>
  <div class="row" style="margin-top:10px"><button class="btn" data-a="opday" data-v="${d}">${picks(d).length?'Открыть план дня':'Выбрать упражнения'}</button>${own?`<button class="btn b2" data-a="weekly">Повторять: ${WF[wd(pd(d))-1].toLowerCase()}, каждую неделю</button><button class="lnk" data-a="dreset">Вернуть как было</button>`:''}</div>`:''}</div></section>`},
history(){const D=dates(),t=iso(),A=[...new Set([...D,...Object.keys(S.docs).filter(k=>k.startsWith('p_')&&k.slice(2)<=t&&picks(k.slice(2)).length).map(k=>k.slice(2))])].sort().reverse(),mon=kz();mon.setDate(mon.getDate()-wd()+1);const W=D.filter(d=>d>=iso(mon));
  return `<header class="top"><div class="w"><h1>История</h1><p>${A.length?`На этой неделе: ${pl(W.length,'тренировка','тренировки','тренировок')}, ${pl(W.reduce((a,d)=>a+sets(d).length,0),'подход','подхода','подходов')}.`:'Здесь будут все твои тренировки.'}</p><button class="btn wh" data-a="go" data-v="data">Копия и перенос</button></div></header>
  <section class="w">${A.length?A.map(d=>{const m=new Set([...sets(d).map(s=>s.ex),...picks(d)].map(x=>get(x)?.m));
    return `<div class="day"><h2>${dl(d,{weekday:'long',day:'numeric',month:'long'})}</h2><p class="dim" style="margin-bottom:8px">${list(ORD.filter(k=>m.has(k)))}</p>${dayRows(d)}</div>`}).join(''):`<div class="panel"><h2>Пока пусто</h2><p style="margin:8px 0 14px">Запиши первый подход, и он появится здесь.</p><button class="btn" data-a="go" data-v="today">К тренировке</button></div>`}</section>`},
ex(id){const e=get(id);if(!e)return V.today();const P=prev(id),T=sets(iso(),id),n=S.docs['n_'+id]||{},k=e.k;
  const L=P[0]?sets(P[0],id):[],cur=edit?sets(edit.d,id).find(s=>s.id===edit.id):null;
  const df=drafts[id]?.d===iso()?drafts[id]:null,b=cur||df||T.at(-1)||L[0]||{w:k=='m'||k=='c'||k=='f'?20:k=='k'?5:0,r:k=='k'?10:k=='t'?30:10};
  const lw=k=='k'?'Скорость, уровень':k=='b'||k=='t'?'Доп. вес, кг':/гантел|молотк|арнольд/i.test(e.n+e.h)?'Вес гантели, кг':'Вес, кг',lr=k=='k'?'Минуты':k=='t'?'Секунды':'Повторения';
  let tip='';if(L.length&&'mcf'.includes(k)){const w=Math.max(...L.map(s=>s.w)),S2=L.filter(s=>s.w==w),r=Math.min(...S2.map(s=>s.r));tip=r>=12?`${num(w)} кг ты делаешь уже по ${num(r)}+ раз. Попробуй ${num(w+2.5)} кг.`:`Цель: ${num(w)} кг хотя бы на ${num(r+1)} раз.`}
  const best=d=>{const s=sets(d,id);return Math.max(...s.map(v=>('mcf'.includes(k)?v.w:v.r)))},G=[...P.slice(0,7).reverse(),...(T.length?[iso()]:[])],mx=Math.max(...G.map(best),1);
  return `<div class="hero"><button class="back" data-a="back"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 4-6 6 6 6"/></svg>Назад</button>${pic(e)}</div>
  <section class="sheet"><div class="w"><div class="ttl">${fig(e.m)}<div><h2>${esc(e.n)}</h2><p class="dim">${MUS[e.m]}${e.g=='calf'?', икры':''}. ${KIND[k]}</p></div></div>
  <div class="two">${[1,0].map(i=>`<div><span class="dim sm">${P[i]?dl(P[i]):i?'Позапрошлый раз':'Прошлый раз'}</span>${P[i]?`<div class="sets">${sets(P[i],id).map(s=>`<button data-a="edit" data-v="${P[i]}:${s.id}" aria-label="Изменить ${esc(fmt(s,k))}">${esc(fmt(s,k))}</button>`).join('')}</div>`:'<p>Нет записей</p>'}</div>`).join('')}</div>
  ${tip?`<p class="tip">${tip}</p>`:''}
  <div class="log"><h3>${cur?'Изменить подход, '+dl(edit.d):'Сегодня, подход '+(T.length+1)}</h3>
  ${T.length?`<div class="chips">${T.map(s=>`<button data-a="edit" data-v="${iso()}:${s.id}" aria-label="Изменить ${esc(fmt(s,k))}">${esc(fmt(s,k))}</button>`).join('')}</div>`:''}
  <div class="st">${[['w',lw,'mcf'.includes(k)?2.5:k=='k'?.5:2.5],['r',lr,k=='t'?5:1]].map(([f,l,s])=>`<div><label for="in-${f}">${l}</label><div class="step"><button data-a="step" data-v="${f}:-${s}" aria-label="${l}: меньше">−</button><input id="in-${f}" inputmode="decimal" autocomplete="off" value="${num(b[f])}"><button data-a="step" data-v="${f}:${s}" aria-label="${l}: больше">+</button></div></div>`).join('')}</div>
  ${cur?`<button class="btn big" data-a="save">Сохранить</button><div class="row sp"><button class="lnk" data-a="del">Удалить подход</button><button class="lnk" data-a="unedit">Не менять</button></div>`:`<button class="btn big" data-a="save">Записать подход</button>`}</div></div></section>
  <section class="w"><div class="panel"><h3>Как делать</h3><p style="margin-top:4px">${esc(e.t||e.h)}</p>${e.t?`<p class="dim" style="margin-top:4px">Как узнать: ${esc(e.h.charAt(0).toLowerCase()+e.h.slice(1))}.</p>`:''}</div></section>
  ${G.length>1?`<section class="w"><div class="panel"><h3>${'mcf'.includes(k)?'Лучший вес по тренировкам, кг':'Лучший результат: '+lr.toLowerCase()}</h3><div class="prog">${G.map(d=>`<span>${dl(d,{day:'numeric',month:'short'})}</span><div style="width:${best(d)/mx*100}%">${num(best(d))}</div>`).join('')}</div></div></section>`:''}
  <section class="w"><div class="panel"><label for="note"><h3>Моя заметка</h3></label><textarea class="f" id="note" rows="2" placeholder="Например: у окна, сиденье на 4">${esc(n.t)}</textarea>
  <div class="row" style="margin-top:10px">${idb?`<label class="btn b2" style="cursor:pointer">${n.img?'Заменить моё фото':'Поставить фото из моего зала'}<input type="file" id="photo" accept="image/*" hidden></label>`:''}${n.img?'<button class="lnk" data-a="nopic">Вернуть обычное фото</button>':''}${id.startsWith('c_')?'<button class="lnk" data-a="delex">Удалить упражнение</button>':''}</div></div></section>`},
new(){const f=form||={n:'',m:mus||'chest',k:'m',h:''};return `<header class="top"><div class="w"><h1>Своё упражнение</h1><p>Назови как удобно. Фото можно поставить после сохранения.</p></div></header>
  <section class="w"><form id="nf" class="panel"><label>Название<input class="f" id="nf-n" maxlength="60" required value="${esc(f.n)}"></label><label>Мышца<select class="f" id="nf-m">${Object.entries(MUS).map(([k,n])=>`<option value="${k}" ${f.m==k?'selected':''}>${n}</option>`).join('')}</select></label><label>Тип<select class="f" id="nf-k">${Object.entries(KIND).map(([k,n])=>`<option value="${k}" ${f.k==k?'selected':''}>${n}</option>`).join('')}</select></label><label>Как узнать<input class="f" id="nf-h" maxlength="120" placeholder="Например: синий, у зеркала" value="${esc(f.h)}"></label><button class="btn big">Сохранить</button><button type="button" class="lnk" data-a="go" data-v="today">Отмена</button></form></section>`}};
function draw(){
  const ex=view.startsWith('ex-')?view.slice(3):null;
  $('#app').innerHTML=ex?V.ex(ex):V[view]();
  document.body.classList.toggle('nav',!ex);$('nav').hidden=!!ex;
  document.querySelectorAll('nav a').forEach(a=>a.getAttribute('href')=='#'+view?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));dock();
}
const typing=()=>/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
let late=false;const soft=()=>{if(typing())late=true;else draw()};
document.addEventListener('focusout',()=>setTimeout(()=>{if(late&&!typing()){late=false;draw()}},200));
function route(){if(Date.now()-ta>400)$('#toast').hidden=true;let h=location.hash.slice(1)||'today';const ok=h.startsWith('ex-')?get(h.slice(3)):V[h]&&h!='ex';if(!ok)h='today';
  if(h!=view&&!view.startsWith('ex-')&&view!='new')from=view;if(h!=view)edit=null;view=h;draw();scrollTo(0,h==from&&V[h]?pos[h]||0:0)}
const pos={};addEventListener('scroll',()=>pos[view]=scrollY,{passive:true});
const go=h=>{const y=scrollY;if('#'+h==location.hash)return route();pos[view]=y;location.hash=h};

/* ---------- действия ---------- */
const val=f=>{const v=parseFloat($('#in-'+f).value.replace(',','.'));return isFinite(v)&&v>=0?Math.min(v,9999):null};
const draft=()=>{if(edit)return;const id=view.slice(3),w=val('w'),r=val('r');if(w===null||!r)return;drafts[id]={d:iso(),w,r};keep('gymd',drafts)};
const upSet=(d,s)=>{const k='d_'+d,o=S.docs[k]?.sets||[];put(k,{sets:[...o.filter(x=>x.id!==s.id),{...s,u:Date.now()}].sort((a,b)=>a.t-b.t)})};
const chg=(i,f)=>{const old=JSON.parse(JSON.stringify(plan())),p=JSON.parse(JSON.stringify(old)),d=p[i]||={m:[],x:[]};f(d,p);if(!d.m.length&&!d.x.length)delete p[i];savePlan(p);return()=>savePlan(old)};
const A={
 rm:v=>{rm=rm==v?'':v;draw()},gom:v=>{sel=null;mus=v;leg='';pos.today=0;go('today')},
 async bk(){try{const f=await backup();if(navigator.canShare?.({files:[f]})&&/Android|iPhone|iPad|Mac/.test(navigator.userAgent))await navigator.share({files:[f]});else{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}keep('gymb',iso());draw();toast('Копия готова')}catch(e){if(e?.name!='AbortError')toast('Не получилось сохранить копию')}},
 async inst(){const a=ask;ask=null;await a.prompt();draw()},
 go:v=>{form=null;go(v)},open:v=>go('ex-'+v),back:()=>go(from),day:v=>{sel=v&&v!=iso()?v:null;mus='';draw();scrollTo(0,0)},leg:v=>{const y=scrollY;leg=v;draw();scrollTo(0,y);document.querySelector(`[data-a=leg][data-v="${v}"]`).focus({preventScroll:true})},mus:v=>{mus=v;leg='';draw();scrollTo(0,0)},
 cday:v=>{cd=v;month=v.slice(0,7);draw();document.querySelector(`.cal [data-v="${v}"]`)?.focus({preventScroll:true})},
 mon:v=>{const[y,m]=month.split('-').map(Number),d=iso(new Date(y,m-1+ +v,1));month=d.slice(0,7);cd=month==iso().slice(0,7)?iso():d;draw();document.querySelector(`[data-a=mon][data-v="${v}"]`).focus({preventScroll:true})},
 pick:v=>{const d=sel||iso(),old=picks(d),was=S.docs['p_'+d]||{x:[]},on=!mus||old.includes(v),y=scrollY,back=()=>put('p_'+d,{...was,u:Date.now()});setPicks(d,on?old.filter(x=>x!=v):[...old,v],on?[v]:[]);draw();scrollTo(0,y);
  if(on)toast(sets(d,v).length?'Убрано. Подходы остались в истории':'Убрано из плана',back);else toast('В плане: '+get(v).n,back);document.querySelector(`[data-a=pick][data-v="${v}"]`)?.focus({preventScroll:true})},
 ready:()=>{const d=sel||iso();setPicks(d,[...dplan(d).x]);draw();toast('Набор добавлен',()=>setPicks(d,[]))},
 opday:v=>{sel=v!=iso()?v:null;mus='';pos.today=0;go('today')},
 dm:m=>{const o=dplan(cd),on=musOf(cd).includes(m);if(on&&picks(cd).some(x=>get(x)?.m==m)){const old=picks(cd),day=cd;setPicks(cd,old.filter(x=>get(x)?.m!=m));toast(MUS[m]+': убрано из плана',()=>setPicks(day,old))}
  if(on!=o.m.includes(m)){draw();return}put('o_'+cd,{m:on?o.m.filter(x=>x!=m):ORD.filter(k=>k==m||o.m.includes(k)),x:on?o.x.filter(x=>get(x)?.m!=m):[...o.x,...exFor(m)],u:Date.now()});draw();document.querySelector(`[data-a=dm][data-v="${m}"]`).focus({preventScroll:true})},
 weekly:()=>{const k='o_'+cd,o=S.docs[k],u=chg(wd(pd(cd)),d=>{d.m=[...o.m];d.x=[...o.x]});put(k,{off:1,u:Date.now()});draw();toast('Теперь так каждую неделю',()=>{u();put(k,{...o,u:Date.now()})})},
 dreset:()=>{const k='o_'+cd,o=S.docs[k];put(k,{off:1,u:Date.now()});draw();toast('Вернул как было',()=>put(k,{...o,u:Date.now()}))},new:()=>go('new'),
 step:v=>{const[f,s]=v.split(':'),i=$('#in-'+f);i.value=num(Math.max(0,(val(f)??0)+ +s));draft()},
 edit:v=>{const[d,id]=v.split(':');edit={d,id};draw();$('.log').scrollIntoView({block:'center'})},unedit:()=>{edit=null;draw()},
 save(){const id=view.slice(3),w=val('w');let r=val('r');if(r&&get(id).k!='k')r=Math.round(r);if(w===null||!r)return toast('Впиши вес и повторения числом');
  if(edit){const s=sets(edit.d,id).find(x=>x.id===edit.id);if(s)upSet(edit.d,{...s,w,r});edit=null;toast('Подход изменён')}
  else{const s={id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),ex:id,w,r,t:Date.now()},d=iso();upSet(d,s);delete drafts[id];keep('gymd',drafts);toast('Записано: '+fmt(s,get(id).k),()=>upSet(d,{...s,x:1}))}
  draw()},
 del(){const id=view.slice(3),d=edit.d,s=sets(d,id).find(x=>x.id===edit.id);edit=null;if(s){upSet(d,{...s,x:1});toast('Подход удалён',()=>upSet(d,{...s,x:0}))}draw()},
 nopic(){const k='n_'+view.slice(3),o=S.docs[k];put(k,{...o,img:null,u:Date.now()});draw()},
 delex(){const k=view.slice(3),o=S.docs[k];put(k,{...o,x:1,u:Date.now()});go('today');toast('Упражнение убрано из списка',()=>put(k,{...o,x:0,u:Date.now()}))},
 rest:v=>startT(+v),more:v=>{if(T){const rem=Math.max(0,T.end-Date.now())+ +v*1000;if(rem<=0)return stopT();T={end:Date.now()+rem,dur:Math.max(T.dur,rem),rang:false};keep('gymt',T);ring();dock()}},stop:()=>stopT()};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b.dataset.v)});
document.addEventListener('input',e=>{const i=e.target.id;if(/^in-/.test(i))draft();else if(/^nf-/.test(i))form[i.slice(3)]=e.target.value});
document.addEventListener('focusin',e=>{if(/^in-/.test(e.target.id))e.target.select()});
document.addEventListener('keydown',e=>{if(e.key=='Enter'&&/^in-/.test(e.target.id)){e.target.blur();A.save()}});
document.addEventListener('submit',e=>{e.preventDefault();if(!form.n.trim())return;const id='c_'+Date.now().toString(36);put(id,{n:form.n.trim(),m:form.m,k:form.k,h:form.h.trim()||'Моё упражнение',u:Date.now()});form=null;go('ex-'+id)});
document.addEventListener('change',async e=>{
  if(e.target.id=='rs'&&e.target.files[0]){const f=e.target.files[0];toast('Загружаю…');try{const r=await restore(f);draw();toast('Загружено: '+r)}catch{toast('Этот файл не подходит')}return}
  if(e.target.id=='note'){const k='n_'+view.slice(3);put(k,{...S.docs[k],t:e.target.value.trim(),u:Date.now()});toast('Заметка сохранена')}
  if(e.target.id=='photo'&&e.target.files[0]){const k='n_'+view.slice(3);toast('Загружаю фото…');
    try{const bm=await createImageBitmap(e.target.files[0]),z=Math.min(1,1200/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=bm.width*z;c.height=bm.height*z;c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
      await addPics([['u_'+k.slice(2),await new Promise(r=>c.toBlob(r,'image/jpeg',.82))]]);put(k,{...S.docs[k],img:1,u:Date.now()});draw();toast('Фото сохранено')}
    catch(x){toast('Фото не загрузилось. Попробуй ещё раз.')}}
});

/* ---------- таймер отдыха ---------- */
let T=load('gymt',null),ac=null,osc=[],lock=null;if(T&&Date.now()-T.end>6e5)T=null;
const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
function ring(){osc.forEach(o=>{try{o.stop()}catch{}});osc=[];if(!T||!ac)return;const at=ac.currentTime+(T.end-Date.now())/1000;
  for(const k of[0,.3,.6]){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=k==.6?1175:880;g.gain.value=.35;o.connect(g).connect(ac.destination);o.start(at+k);o.stop(at+k+.2);osc.push(o)}}
function startT(s){keep('gymr',s);T={end:Date.now()+s*1000,dur:s*1000,rang:false};keep('gymt',T);try{ac||=new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}ring();try{navigator.wakeLock?.request('screen').then(l=>{lock?.release();lock=l},()=>{})}catch{}dock()}
function stopT(){T=null;keep('gymt',null);ring();lock?.release?.();lock=null;dock()}
function dock(){const D=$('#dock'),ex=view.startsWith('ex-');D.classList.remove('over');
  if(T)D.innerHTML=`<div id="bar"></div><div class="w"><span class="t" id="tm" role="timer"></span><button data-a="more" data-v="-15">−15</button><button data-a="more" data-v="30">+30</button><button data-a="stop" class="on" id="stp">Стоп</button></div>`;
  else if(ex){const l=load('gymr',90);D.innerHTML=`<div class="w"><span class="lab">Отдых</span>${[60,90,120,180].map(s=>`<button data-a="rest" data-v="${s}" class="${s==l?'on':''}" aria-label="Отдых ${mmss(s)}">${mmss(s)}</button>`).join('')}</div>`}
  D.hidden=!T&&!ex;tick()}
function tick(){if(!T||!$('#tm'))return;const ms=T.end-Date.now(),s=Math.ceil(ms/1000);$('#tm').textContent=s>0?mmss(s):'+'+mmss(-s);$('#bar').style.transform=`scaleX(${s>0?ms/T.dur:1})`;
  const o=s<=0;$('#dock').classList.toggle('over',o);$('#stp').textContent=o?'Готово':'Стоп';
  if(o&&!T.rang){T.rang=true;keep('gymt',T);try{navigator.vibrate?.([300,120,300])}catch{}}if(-s>600)stopT()}
setInterval(tick,250);
let today=iso();function roll(){const t=iso();if(t==today)return;if(sel&&sel<=t)sel=null;if(cd==today){cd=t;month=t.slice(0,7)}today=t;soft()}
setInterval(roll,5000);setInterval(()=>{if(view=='rest'&&!document.hidden)draw()},30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();roll();if(view=='rest')draw()}});
addEventListener('hashchange',route);
addEventListener('storage',e=>{if(e.key=='gym1'){S=load('gym1',{docs:{}});soft()}});
let ask=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;soft()});addEventListener('appinstalled',()=>{ask=null;soft()});
route();boot();
}
