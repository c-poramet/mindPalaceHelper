(()=>{
const{graphemes,compress,expand,diff,csv,validate,merge}=MPH,KEY='mph-data';
const $=s=>document.querySelector(s),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function h(tag,props={},...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k.startsWith('on'))e[k]=v;else if(k in e&&k!=='list')e[k]=v;else e.setAttribute(k,v)}e.append(...kids.flat().filter(x=>x!==null&&x!==false&&x!==undefined));return e}
const btn=(label,fn,cls='')=>h('button',{type:'button',className:cls,onclick:fn},label);
const newWalk=name=>({id:uid(),name,cards:[],manual:[],off:[],names:{}});
let db={v:1,walks:[],history:[]},locked=null,tab='cards',cur,query='',sort='order',session=null;
try{const raw=localStorage.getItem(KEY);if(raw){locked=raw;db=validate(JSON.parse(raw));locked=null}}catch(e){warn('Saved data could not be read ('+e.message+'). Nothing will be overwritten. Download it before resetting.')}
if(!db.walks.length)db.walks.push(newWalk('My first walk'));cur=db.walks[0].id;
function warn(msg){const n=$('#notice');n.replaceChildren(msg);n.hidden=false;if(locked)n.append(btn('Download saved data',()=>download('mph-damaged.txt',locked)),btn('Reset storage',()=>{if(confirm('Replace the unreadable data?')){locked=null;n.hidden=true;save()}}))}
function save(){if(locked)return;try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){warn('Could not save: storage is full or blocked. Your changes are only in this tab, so export everything now.')}}
const walk=()=>db.walks.find(w=>w.id===cur);
const change=()=>{save();render()};
function download(name,text){const a=h('a',{href:URL.createObjectURL(new Blob([text])),download:name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const run=()=>compress(walk().cards.map(c=>c.text),walk());
const SYM='◆●▲■★✚⬟♣♠♥';
const symbol=i=>SYM[i%SYM.length]+(i<SYM.length?'':Math.floor(i/SYM.length)+1);
function chip(t){const label=symbol(t.id)+(t.name?' '+t.name:'');return h('button',{type:'button',className:'chip',dir:'auto','data-o':t.chunk,'aria-label':'Token '+label+', stands for '+t.chunk,onclick:e=>e.currentTarget.classList.toggle('show')},label)}
const line=(card,tokens)=>h('span',{className:'line',dir:'auto'},card.map(x=>typeof x==='string'?x:chip(tokens[x.t])));
const show=ops=>h('span',{className:'line',dir:'auto'},ops.map(([op,a,b])=>h('span',{className:op,title:op},op==='same'?a:op==='wrong'?b+'→'+a:a||b)));
const scripts=['Latin','Thai','Arabic','Han','Cyrillic'].map(n=>[n,new RegExp('\\p{Script='+n+'}','u')]);
const scriptOf=g=>/\p{Nd}/u.test(g)?'Digit':/\p{Extended_Pictographic}/u.test(g)?'Emoji':(scripts.find(s=>s[1].test(g))||['Other'])[0];
function weak(){const m={};for(const s of db.history.filter(x=>x.walk===cur))for(const i of s.items){(m[i.key]||=[]).push(i.score)}return k=>m[k]?m[k].reduce((a,b)=>a+b)/m[k].length:null}

function cardsView(){const w=walk(),input=h('input',{dir:'auto',placeholder:'New card','aria-label':'New card'});
const add=()=>{if(input.value){w.cards.push({id:uid(),text:MPH.nfc(input.value)});change();$('[aria-label="New card"]').focus()}};input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)add()};
const move=(i,d)=>{const[c]=w.cards.splice(i,1);w.cards.splice(i+d,0,c);change()};
const paste=h('textarea',{dir:'auto',rows:4,'aria-label':'Text to paste'}),custom=h('input',{placeholder:'Custom delimiter','aria-label':'Custom delimiter'}),delim=h('select',{'aria-label':'Delimiter'},['New line','Comma','Tab','Space','Custom'].map(x=>h('option',{},x))),out=h('div');
const preview=items=>{items=items.map(MPH.nfc).filter(x=>x!=='');out.replaceChildren(h('p',{},items.length+' cards to add'),h('ol',{},items.map(x=>h('li',{dir:'auto'},x))),items.length?btn('Add these cards',()=>{w.cards.push(...items.map(text=>({id:uid(),text})));change()},'primary'):'')};
const file=h('input',{type:'file',accept:'.txt,.csv,.tsv,.json','aria-label':'Import file',onchange:async()=>{const f=file.files[0];if(!f)return;try{const text=await f.text();
if(/\.json$/i.test(f.name)){const inc=validate(JSON.parse(text)),same=inc.walks.filter(x=>db.walks.some(y=>y.id===x.id)).length;if(confirm(`Import ${inc.walks.length} walk(s) and ${inc.history.length} attempt(s)?`+(same?` This OVERWRITES ${same} existing walk(s).`:''))){db=merge(db,inc);change()}}
else if(/\.[ct]sv$/i.test(f.name)){const rows=csv(text,/tsv$/i.test(f.name)?'\t':',');if(!rows.length)throw new Error('The file is empty.');const col=h('select',{'aria-label':'Column'},rows[0].map((v,i)=>h('option',{value:i},`Column ${i+1}: ${v}`))),head=h('input',{type:'checkbox'});const go=()=>{preview(rows.slice(head.checked?1:0).map(r=>r[col.value]||''));out.prepend(col,h('label',{},head,' First row is a header'))};col.onchange=head.onchange=go;go()}
else preview(text.replace(/^\uFEFF/,'').split(/\r?\n/))}catch(e){warn('Import failed: '+e.message)}}});
const slug=w.name.replace(/[\\/:*?"<>|]/g,'_');
return[h('div',{className:'row'},input,btn('Add card',add,'primary')),
h('ol',{className:'list'},w.cards.map((c,i)=>h('li',{},h('input',{value:c.text,dir:'auto','aria-label':'Card '+(i+1),onchange:e=>{c.text=MPH.nfc(e.target.value);change()}}),btn('↑',()=>i&&move(i,-1)),btn('↓',()=>i<w.cards.length-1&&move(i,1)),btn('Delete',()=>{w.cards.splice(i,1);change()})))),
h('details',{},h('summary',{},'Paste or import'),paste,h('div',{className:'row'},delim,custom,btn('Preview',()=>{const d={'New line':/\r?\n/,Comma:',',Tab:'\t',Space:/ +/,Custom:custom.value}[delim.value];if(d==='')return warn('Enter a custom delimiter.');preview(paste.value.split(d))})),file,out),
h('details',{},h('summary',{},'Export'),h('div',{className:'row'},btn('This walk (JSON)',()=>download(slug+'.json',JSON.stringify({v:1,walks:[w],history:db.history.filter(x=>x.walk===w.id)},null,1))),btn('Everything (JSON)',()=>download('mind-palace.json',JSON.stringify(db,null,1))),btn('Cards (CSV)',()=>download(slug+'.csv','\uFEFF'+w.cards.map(c=>'"'+c.text.replace(/"/g,'""')+'"').join('\r\n'))),btn('Cards (TXT)',()=>download(slug+'.txt',w.cards.map(c=>c.text).join('\n')))))]}

function compressView(){const w=walk(),r=run(),score=weak(),body=h('div');
const manual=h('input',{dir:'auto',placeholder:'Text to turn into a token','aria-label':'Manual token'});
const create=()=>{const p=graphemes(manual.value),c=p.join('');if(p.length<2)return warn('A token needs at least 2 characters.');w.off=w.off.filter(x=>x!==c);if(!w.manual.includes(c))w.manual.push(c);change();const t=run().tokens.find(x=>x.chunk===c);if(t.saving<0)warn(`That token raises the load by ${-t.saving}. It was still created.`)};
const draw=()=>{const q=query.toLowerCase(),match=s=>s.toLowerCase().includes(q);
const toks=r.tokens.filter(t=>match(t.chunk+' '+t.name+' '+scriptOf(graphemes(t.chunk)[0])));
const by={saving:(a,b)=>b.saving-a.saving,frequency:(a,b)=>b.n-a.n,token:(a,b)=>(a.name||a.chunk).localeCompare(b.name||b.chunk),script:(a,b)=>scriptOf(graphemes(a.chunk)[0]).localeCompare(scriptOf(graphemes(b.chunk)[0])),weak:(a,b)=>(score(a.chunk)??2)-(score(b.chunk)??2)}[sort];if(by)toks.sort(by);
let rows=r.cards.map((c,i)=>({c,i,id:w.cards[i].id}));if(sort==='weak')rows.sort((a,b)=>(score(a.id)??2)-(score(b.id)??2));
rows=rows.filter(x=>match(w.cards[x.i].text+' '+x.c.map(y=>typeof y==='string'?'':r.tokens[y.t].name).join(' ')));
body.replaceChildren(h('h2',{},'Tokens'),r.tokens.length?h('ul',{className:'list'},toks.map(t=>h('li',{},chip(t),h('span',{className:'grow',dir:'auto'},t.chunk),h('span',{className:t.saving<0?'warnt':'num'},`used ${t.n}, saving ${t.saving}`),btn('Rename',()=>{const n=prompt('Token name (blank to clear)',t.name);if(n!==null){w.names[t.chunk]=n;change()}}),btn('Disable',()=>{w.manual=w.manual.filter(x=>x!==t.chunk);w.off.push(t.chunk);change()})))):h('p',{},'No token saves anything here, so the cards are unchanged.'),
w.off.length?h('p',{},'Disabled: ',w.off.map(c=>btn('Enable '+c,()=>{w.off=w.off.filter(x=>x!==c);change()}))):'',h('h2',{},'Cards'),h('ol',{className:'list'},rows.map(x=>h('li',{value:x.i+1},line(x.c,r.tokens)))))};draw();
return[h('p',{className:'num'},`Estimated load: ${r.before} before, ${r.after} after (including token list).`),h('div',{className:'row'},manual,btn('Create token',create)),
h('div',{className:'row'},h('input',{type:'search',value:query,placeholder:'Search tokens and cards','aria-label':'Search',oninput:e=>{query=e.target.value;draw()}}),h('select',{'aria-label':'Sort',onchange:e=>{sort=e.target.value;draw()}},[['order','Original order'],['token','By token'],['saving','By saving'],['frequency','By frequency'],['script','By script'],['weak','Weakest first']].map(([v,l])=>h('option',{value:v,selected:v===sort},l)))),body]}

function start(mode){const w=walk(),r=run();if(!w.cards.length)return warn('Add a card first.');
const q=[...(mode==='compressed'?r.tokens.map(t=>({kind:'token',key:t.chunk,t,answer:t.chunk})):[]),...w.cards.map((c,i)=>({kind:'card',key:c.id,i,answer:c.text}))];
session={walk:cur,mode,r,q,at:-1,items:[],mistakes:[],t0:Date.now()};render()}
function practiceView(){const s=session;
if(!s||s.walk!==cur)return[h('p',{},'Study the walk, then recall it from memory. Time includes studying.'),h('div',{className:'row'},btn('Practise compressed',()=>start('compressed'),'primary'),btn('Practise raw',()=>start('raw'),'primary'))];
const quit=btn('Stop without saving',()=>{session=null;render()});
if(s.at<0)return[h('h2',{},'Study'),s.mode==='compressed'?h('ul',{},s.r.tokens.map(t=>h('li',{},chip(t),' = ',h('span',{dir:'auto'},t.chunk)))):'',h('ol',{},(s.mode==='raw'?s.r.orig:s.r.cards).map(c=>h('li',{},line(c,s.r.tokens)))),btn('Hide and start recall',()=>{s.at=0;render()},'primary'),quit];
if(s.at>=s.q.length)return[h('h2',{},'Saved'),h('p',{},`Accuracy ${Math.round(s.accuracy*100)}% in ${s.seconds} s.`),btn('Done',()=>{session=null;render()},'primary')];
const x=s.q[s.at],input=h('input',{dir:'auto',autocomplete:'off',autocapitalize:'off',spellcheck:false,'aria-label':'Your answer'}),out=h('div');let done=false;
const next=()=>{if(++s.at>=s.q.length){s.accuracy=s.items.reduce((a,b)=>a+b.score,0)/s.items.length;s.seconds=Math.round((Date.now()-s.t0)/1000);db.history.push({id:uid(),walk:s.walk,date:new Date().toISOString(),mode:s.mode,accuracy:s.accuracy,seconds:s.seconds,items:s.items,mistakes:s.mistakes});save()}render()};
const check=()=>{if(done)return next();done=true;const d=diff(x.answer,input.value);s.items.push({kind:x.kind,key:x.key,score:d.score});if(d.score<1)s.mistakes.push({kind:x.kind,expected:x.answer,typed:input.value});input.readOnly=true;go.textContent='Next';out.replaceChildren(show(d.ops),h('p',{},d.score===1?'Correct':Math.round(d.score*100)+'% match'))};
const go=btn('Check',check,'primary');input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();check()}};setTimeout(()=>input.focus());
return[h('h2',{},x.kind==='token'?'Stage 1: what does this token stand for?':`Stage 2: card ${x.i+1} of ${s.r.cards.length}`),x.kind==='token'?h('p',{className:'big'},symbol(x.t.id)+' '+x.t.name):'',h('div',{className:'row'},input,go),out,quit]}

const bar=(label,v,max,text)=>h('div',{className:'bar'},h('span',{dir:'auto'},label),h('i',{},h('b',{style:`width:${max?v/max*100:0}%`})),h('span',{className:'num'},text??v));
function statsView(){const w=walk(),r=run(),hist=db.history.filter(x=>x.walk===cur),score=weak(),mix={};r.orig.flat().forEach(g=>mix[scriptOf(g)]=(mix[scriptOf(g)]||0)+1);
const max=Math.max(r.before,r.after),cmax=Math.max(1,...r.orig.map(c=>c.length));
const alike=[];for(let i=0;i<w.cards.length;i++)for(let j=i+1;j<w.cards.length;j++)if(diff(w.cards[i].text,w.cards[j].text).score>=.75)alike.push(`Cards ${i+1} and ${j+1} look alike`);
const weakest=[...w.cards.map((c,i)=>['Card '+(i+1),score(c.id)]),...r.tokens.map(t=>[symbol(t.id)+' '+t.chunk,score(t.chunk)])].filter(x=>x[1]!==null).sort((a,b)=>a[1]-b[1]).slice(0,5);
return[h('p',{},'Load figures are estimates, not proof of better memory.'),h('h2',{},'Load'),bar('Before',r.before,max),bar('After',r.after,max),h('p',{},`Saved ${r.before?Math.round((1-r.after/r.before)*100):0}%`),
h('h2',{},'Tokens: saving (frequency)'),r.tokens.map(t=>bar(symbol(t.id)+' '+t.chunk,Math.max(0,t.saving),Math.max(1,...r.tokens.map(x=>x.saving)),`${t.saving} (${t.n}×)`)),
h('h2',{},'Card length: before, after'),r.orig.map((c,i)=>[bar('Card '+(i+1),c.length,cmax),bar('compressed',r.cards[i].length,cmax)]),
h('h2',{},'Script mix'),Object.entries(mix).map(([k,v])=>bar(k,v,r.before)),
h('h2',{},'Look-alike cards'),h('p',{},alike.join('. ')||'None found.'),
h('h2',{},'Attempts: accuracy and time'),hist.length?hist.slice(-15).map(x=>bar(x.date.slice(0,10)+' '+x.mode,x.accuracy,1,`${Math.round(x.accuracy*100)}%, ${x.seconds} s`)):h('p',{},'Practise once to see results.'),
['raw','compressed'].map(m=>{const a=hist.filter(x=>x.mode===m);return a.length?h('p',{},`${m} average: ${Math.round(a.reduce((s,x)=>s+x.accuracy,0)/a.length*100)}%, ${Math.round(a.reduce((s,x)=>s+x.seconds,0)/a.length)} s over ${a.length} attempt(s)`):''}),
h('h2',{},'Weakest cards and tokens'),weakest.map(([l,v])=>bar(l,v,1,Math.round(v*100)+'%'))]}

function render(){const w=walk();
$('#walks').replaceChildren(h('select',{'aria-label':'Walk',onchange:e=>{cur=e.target.value;session=null;render()}},db.walks.map(x=>h('option',{value:x.id,selected:x.id===cur},x.name))),
btn('New',()=>{const n=prompt('Name the walk');if(n){const x=newWalk(n);db.walks.push(x);cur=x.id;change()}}),
btn('Rename',()=>{const n=prompt('New name',w.name);if(n){w.name=n;change()}}),
btn('Duplicate',()=>{const x={...structuredClone(w),id:uid(),name:w.name+' (copy)'};x.cards.forEach(c=>c.id=uid());db.walks.push(x);cur=x.id;change()}),
btn('Delete',()=>{if(confirm(`Delete "${w.name}" and its practice history?`)){db.walks=db.walks.filter(x=>x!==w);db.history=db.history.filter(x=>x.walk!==w.id);if(!db.walks.length)db.walks.push(newWalk('My first walk'));cur=db.walks[0].id;change()}}));
$('#tabs').replaceChildren(...['cards','compress','practice','stats'].map(t=>btn(t[0].toUpperCase()+t.slice(1),()=>{tab=t;render()},t===tab?'active':'')));
$('#view').replaceChildren(...[{cards:cardsView,compress:compressView,practice:practiceView,stats:statsView}[tab]()].flat(3).filter(Boolean))}
render();
})();
