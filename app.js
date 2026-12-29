const $=i=>document.getElementById(i),view=$('view'),N=20,KEY='b1-sort';
const LAB={n:'не знаю',m:'путаю',e:'знаю'};
const el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
let W,cur,ts=0,S={v:'sort',list:'',pos:''},page=[],pick={},draft={},undo=[],open=new Set(),tr=false,limit=100;
try{W=await (await fetch('./words.json')).json()}catch(e){$('cnt').textContent='Слова не загрузились. Обновите страницу.';throw e}
// Код отметки: n = new (не знаю), m = mix (путаю), e = easy (знаю), '.' = не разобрано
const CODE={new:'n',mix:'m',easy:'e'};
const fromStatus=w=>CODE[w.status]||'.';
cur=W.map(fromStatus);
try{const d=JSON.parse(localStorage.getItem(KEY)||'{}');if(d.s?.length===W.length){cur=[...d.s];ts=d.t||0;draft=d.p||{}}Object.assign(S,d.S||{})}catch(e){}
const local=()=>{try{localStorage.setItem(KEY,JSON.stringify({s:cur.join(''),t:ts,S,p:draft}))}catch(e){}};
const note=t=>{const m=$('msg');if(m)m.textContent=t};
const name=w=>(w.article?w.article+' ':'')+w.word;
const POS={noun:'существительное',verb:'глагол',adjective:'прилагательное',adverb:'наречие',pronoun:'местоимение',preposition:'предлог',conjunction:'союз',numeral:'числительное',interjection:'междометие',article:'артикль'};
const same={};W.forEach(w=>(same[w.word]??=[]).push(w));
const twins=w=>same[w.word].filter(x=>x!==w),ru=w=>w.senses.map(s=>s.ru).join('; ');
const forms=w=>w.past?`${w.past}, ${w.participle||'–'}`:w.plural||'';
const ok=w=>(!S.list||w.list===S.list)&&(!S.pos||(S.pos==='irr'?w.irregular:S.pos==='other'?!['verb','noun','adjective','adverb'].includes(w.pos):w.pos===S.pos));
const idx=f=>W.map((w,i)=>i).filter(i=>ok(W[i])&&f(cur[i]));
const set=(i,v)=>{cur[i]=v;ts=Date.now()};
function head(){
  const c={n:0,m:0,e:0,'.':0};cur.forEach(x=>c[x]++);
  $('bar').replaceChildren(...['e','m','n'].map(k=>{const i=el('i',{className:k});i.style.width=c[k]/W.length*100+'%';return i}));
  $('cnt').textContent=`Разобрано ${W.length-c['.']} из ${W.length}: знаю ${c.e}, путаю ${c.m}, не знаю ${c.n}`;
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.v));$('list').value=S.list;$('pos').value=S.pos;
}
// draft: отметки, для которых ещё не нажали «Дальше». Переживают обновление страницы и смену вкладки
function next(){page=idx(x=>x==='.').slice(0,N);pick={};page.forEach(i=>{if(draft[i])pick[i]=draft[i]});open=new Set(Object.keys(pick).map(Number))}
function sort(){
  if(!page.length){view.replaceChildren(el('p',{className:'how',textContent:'Здесь всё разобрано. Выберите другой список вверху или откройте «Мои слова».'}));
    if(undo.length)view.append(el('div',{className:'act'},back()));return}
  const g=el('div',{className:'g',lang:'nl'}),cards=[];
  page.forEach(i=>{const w=W[i],tw=twins(w),full=ru(w)+(tw.length?` (${POS[w.pos]}). Ещё бывает: `+tw.map(x=>`${ru(x)} (${POS[x.pos]})`).join(', '):'');
    const txt=el('span',{lang:'ru'}),word=el('button',{className:'w',onclick(){open.has(i)?open.delete(i):open.add(i);paint()}},el('b',{textContent:name(w)}),txt);
    const k={},c=el('div',{className:'c'},word,el('div',{className:'pk',lang:'ru'},...['n','m'].map(x=>k[x]=el('button',{className:'k'+x,textContent:LAB[x],onclick(){choose(x)}}))));
    const choose=x=>{pick[i]=draft[i]=pick[i]===x?undefined:x;if(pick[i])open.add(i);local();paint()};
    const paint=()=>{const o=tr||open.has(i);c.className='c '+(pick[i]||'');word.setAttribute('aria-expanded',o);txt.textContent=o?full:tw.length?POS[w.pos]:'перевод';txt.className='t'+(o?full.length>44?' long':'':' hid');for(const x in k)k[x].setAttribute('aria-pressed',pick[i]===x)};
    c.onkeydown=e=>{if(e.key==='1')choose('n');if(e.key==='2')choose('m')};
    paint();cards.push(paint);g.append(c)});
  const all=el('button',{textContent:tr?'Скрыть':'Все переводы',onclick(){tr=!tr;all.textContent=tr?'Скрыть':'Все переводы';cards.forEach(f=>f())}});
  view.replaceChildren(g,el('div',{className:'foot'},...(undo.length?[back()]:[]),all,el('button',{className:'go',textContent:'Дальше',onclick(){page.forEach(i=>{set(i,pick[i]||'e');delete draft[i]});undo.push({page,pick});next();save();scrollTo(0,0)}})));
}
const back=()=>el('button',{textContent:'Назад',onclick(){const u=undo.pop();u.page.forEach(i=>{set(i,'.');draft[i]=u.pick[i]});page=u.page;pick=u.pick;open=new Set(page.filter(i=>pick[i]));save()}});
const save=()=>{local();head();draw()};
const chosen=()=>idx(x=>x==='n'||x==='m').sort((a,b)=>(cur[a]==='m')-(cur[b]==='m')||a-b);
const out=(ids)=>'[\n'+ids.map(i=>JSON.stringify({...W[i],status:{n:'new',m:'mix',e:'easy','.':''}[cur[i]]})).join(',\n')+'\n]\n';
function file(filename,data){
  const a=el('a',{download:filename,href:URL.createObjectURL(new Blob([data],{type:'application/json'}))});
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);note('Файл сохранён: '+filename);
}
// Загружает отметки из JSON, который раньше скачали кнопкой «JSON: все слова»
async function load(f){
  try{
    const by=new Map(JSON.parse(await f.text()).map(w=>[w.id,w]));let n=0;
    W.forEach((w,i)=>{const x=by.get(w.id);if(x&&CODE[x.status]){set(i,CODE[x.status]);n++}});
    undo=[];draft={};next();save();note('Загружено отметок: '+n);
  }catch(e){note('Не удалось прочитать файл. Нужен JSON, скачанный из этого приложения.')}
}
function show(data){let t=$('ta');if(!t){t=el('textarea',{id:'ta',readOnly:true});$('msg').after(t)}t.value=data;t.select();note('Скопируйте текст ниже.')}
function res(){
  const inp=el('input',{id:'file',type:'file',accept:'.json',onchange(){if(inp.files[0])load(inp.files[0])}});
  const c=chosen(),a=el('div',{className:'act'},
    el('button',{textContent:'Скопировать список',async onclick(){const t=c.map(i=>`${name(W[i])} – ${W[i].senses.map(s=>s.ru).join('; ')}`).join('\n');try{await navigator.clipboard.writeText(t);note(`Скопировано слов: ${c.length}`)}catch(e){show(t)}}}),
    el('button',{textContent:'JSON: только учить',onclick(){file('dutch-b1-to-learn.json',out(c))}}),
    el('button',{textContent:'JSON: все слова',onclick(){file('dutch-b1-words.json',out(W.map((w,i)=>i)))}}),
    el('button',{textContent:'Загрузить отметки',onclick(){inp.click()}}),inp);
  const u=el('ul');
  c.slice(0,limit).forEach(i=>{const w=W[i],b=el('button',{className:'tag '+cur[i],textContent:cur[i]==='n'?'не знаю':'путаю',title:'Изменить отметку'});
    b.onclick=()=>{set(i,{n:'m',m:'e',e:'n'}[cur[i]]);b.className='tag '+cur[i];b.textContent={n:'не знаю',m:'путаю',e:'знаю'}[cur[i]];local();head()};
    const f=forms(w),li=el('li',{},el('b',{lang:'nl',textContent:name(w)}),b);if(f)li.append(el('em',{lang:'nl',textContent:f}));
    w.senses.forEach(s=>li.append(el('p',{textContent:`${s.ru} (${s.en})`}),el('em',{lang:'nl',textContent:s.example})));u.append(li)});
  view.replaceChildren(a,el('div',{id:'msg',role:'status',textContent:c.length?`Слов для изучения: ${c.length}`:'Пока пусто. Сначала отметьте слова на вкладке «Разбор».'}),...(c.length?[u]:[]));
  if(c.length>limit)view.append(el('div',{className:'act'},el('button',{textContent:'Показать ещё',onclick(){limit+=100;res()}})));
}
const draw=()=>{document.querySelector('main').className=S.v==='sort'&&page.length?'s':'';S.v==='sort'?sort():res()};
const go=()=>{limit=100;undo=[];next();local();head();draw()};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{S.v=b.dataset.v;go()});
for(const k of['list','pos'])$(k).onchange=e=>{S[k]=e.target.value;go()};
go();
