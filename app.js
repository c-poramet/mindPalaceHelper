(()=>{
const{graphemes,compress,expand,diff,csv,generate,validate,merge}=MPH,KEY='mph-data';
const $=s=>document.querySelector(s),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function h(tag,props={},...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k.startsWith('on'))e[k]=v;else if(k in e&&k!=='list')e[k]=v;else e.setAttribute(k,v)}e.append(...kids.flat().filter(x=>x!==null&&x!==false&&x!==undefined));return e}
const btn=(label,fn,cls='')=>h('button',{type:'button',className:cls,onclick:fn},label);
const newWalk=name=>({id:uid(),name,cards:[],tags:[],manual:[],off:[],names:{}});
let db={v:1,walks:[],history:[]},locked=null,tab='cards',cur,query='',walkQuery='',sort='order',session=null,exportOpen=false,exportFormat='walk-json',cardQuery='',cardFilter='all',cardView='list',cardSort='order',activeTags=[],tagMatch='any',selectedCards=new Set();
try{const raw=localStorage.getItem(KEY);if(raw){locked=raw;db=validate(JSON.parse(raw));locked=null}}catch(e){notice('Saved data could not be read ('+e.message+'). Nothing will be overwritten. Download it before resetting.')}
if(!db.walks.length)db.walks.push(newWalk('My first walk'));cur=db.walks[0].id;
function warn(msg){toast(msg)}
let timer;
function toast(msg,undoable){const n=$('#toast');n.replaceChildren(h('span',{},msg),undoable?btn('Undo',undo):'');n.hidden=false;clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,6000)}
function notice(msg){const n=$('#notice');n.replaceChildren(msg);n.hidden=false;if(locked)n.append(btn('Download saved data',()=>download('mph-damaged.txt',locked)),btn('Reset storage',async()=>{if(await ask('Reset storage?','The unreadable data will be replaced.','Reset')){locked=null;n.hidden=true;save()}}))}
function ask(title,text,ok){return new Promise(res=>{const d=h('dialog',{},h('h3',{},title),h('p',{},text),h('form',{method:'dialog',className:'row end'},h('button',{value:''},'Cancel'),h('button',{value:'y',className:'primary'},ok)));d.onclose=()=>{res(d.returnValue==='y');d.remove()};document.body.append(d);d.showModal()})}
const past=[];let prev=JSON.stringify(db);
function save(){const now=JSON.stringify(db);if(now!==prev){past.push(prev);if(past.length>30)past.shift();prev=now}if(locked)return;try{localStorage.setItem(KEY,now);$('#notice').hidden=true}catch(e){notice('Could not save: storage is full or blocked. Your changes are only in this tab, so export everything now.')}}
function undo(){if(!past.length)return toast('Nothing to undo');const history=db.history;db=JSON.parse(past.pop());db.history=[...new Map([...db.history,...history].map(x=>[x.id,x])).values()];prev=JSON.stringify(db);try{if(!locked)localStorage.setItem(KEY,prev)}catch(e){notice('Could not save the undo. Export now.')}if(!walk())cur=db.walks[0].id;session=null;$('#toast').hidden=true;render()}
const ICON={up:'M12 19V5M6 11l6-6 6 6',down:'M12 5v14M6 13l6 6 6-6',copy:'M9 9h11v11H9zM5 15H4V4h11v1',trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',plus:'M12 5v14M5 12h14',undo:'M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3',grip:'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01'};
function icon(name,label,fn,cls='icon'){const b=btn('',fn,cls);b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[name]}"/></svg>`;b.title=label;b.setAttribute('aria-label',label);return b}
const walk=()=>db.walks.find(w=>w.id===cur);
const change=()=>{save();render()};
function download(name,text){const a=h('a',{href:URL.createObjectURL(new Blob([text])),download:name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function exportData(format){const w=walk(),slug=w.name.replace(/[\\/:*?"<>|]/g,'_');
if(format==='walk-json')download(slug+'.json',JSON.stringify({v:1,walks:[w],history:db.history.filter(x=>x.walk===w.id)},null,1));
else if(format==='all-json')download('mind-palace.json',JSON.stringify(db,null,1));
else if(format==='csv')download(slug+'.csv','\uFEFF'+w.cards.map(c=>'"'+c.text.replace(/"/g,'""')+'"').join('\r\n'));
else if(format==='txt')download(slug+'.txt',w.cards.map(c=>c.text).join('\n'))}
const run=()=>compress(walk().cards.map(c=>c.text),walk());
const tokenLabel=i=>'[TK'+String(i+1).padStart(3,'0')+']';
const tagStyle=t=>`--tag-color:${t.color};--tag-ink:${(()=>{const c=t.color.slice(1).match(/../g).map(x=>parseInt(x,16)/255),l=.2126*c[0]+.7152*c[1]+.0722*c[2];return l>.46?'#111':'#fff'})()}`;
function chip(t){const label=tokenLabel(t.id)+(t.name?' '+t.name:'');return h('button',{type:'button',className:'chip',dir:'auto','data-o':t.chunk,'aria-label':'Token '+label+', stands for '+t.chunk,onclick:e=>e.currentTarget.classList.toggle('show')},label)}
const line=(card,tokens)=>h('span',{className:'line',dir:'auto'},card.map(x=>typeof x==='string'?x:chip(tokens[x.t])));
const show=ops=>h('span',{className:'line',dir:'auto'},ops.map(([op,a,b])=>h('span',{className:op,title:op},op==='same'?a:op==='wrong'?b+'→'+a:a||b)));
const scripts=['Latin','Thai','Arabic','Han','Cyrillic'].map(n=>[n,new RegExp('\\p{Script='+n+'}','u')]);
const scriptOf=g=>/\p{Nd}/u.test(g)?'Digit':/\p{Extended_Pictographic}/u.test(g)?'Emoji':(scripts.find(s=>s[1].test(g))||['Other'])[0];
function weak(){const m={};for(const s of db.history.filter(x=>x.walk===cur))for(const i of s.items){(m[i.key]||=[]).push(i.score)}return k=>m[k]?m[k].reduce((a,b)=>a+b)/m[k].length:null}

let dragged=null;
function cardsView(){const w=walk(),input=h('input',{dir:'auto',placeholder:'Add a card, then press Enter. Paste several lines to add them all.','aria-label':'New card'});
w.tags ||= [];
const addMany=list=>{w.cards.push(...list.map(t=>({id:uid(),text:MPH.nfc(t),tags:[]})));change();$('[aria-label="New card"]').focus()};
const add=()=>{if(input.value.trim()){const text=input.value;input.value='';addMany([text])}};
input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();add()}};
input.onpaste=e=>{const lines=e.clipboardData.getData('text').split(/\r?\n/).filter(x=>x);if(lines.length>1){e.preventDefault();addMany(lines);toast(lines.length+' cards added',true)}};
const move=(i,to)=>{const[c]=w.cards.splice(i,1);w.cards.splice(to,0,c);change()};
const results=h('div',{className:'card-results'}),bulkToolbar=h('div',{className:'bulk-toolbar'});
const canReorder=()=>cardView==='list'&&cardSort==='order'&&cardFilter==='all'&&!cardQuery&&!activeTags.length;
const row=(c,i)=>{const assigned=c.tags||[],canMove=canReorder();
const li=h('li',{className:'card',ondragstart:e=>{if(!canReorder())return;dragged=i;e.dataTransfer.setData('text/plain','')},ondragover:e=>{if(dragged!==null)e.preventDefault()},ondrop:e=>{if(dragged!==null){e.preventDefault();move(dragged,i)}},ondragend:()=>{dragged=null;li.draggable=false}});
const grip=icon('grip','Drag to reorder',()=>{},'icon grip');grip.onpointerdown=()=>{if(canMove)li.draggable=true};grip.onpointerup=()=>li.draggable=false;
const selection=h('input',{type:'checkbox',className:'card-select',checked:selectedCards.has(c.id),'aria-label':`Select card ${i+1} for bulk tagging`,onchange:e=>{const label=e.target.getAttribute('aria-label');e.target.checked?selectedCards.add(c.id):selectedCards.delete(c.id);draw();[...results.querySelectorAll('.card-select')].find(x=>x.getAttribute('aria-label')===label)?.focus()}});
const head=h('div',{className:'card-head'},selection,canMove?grip:null,h('span',{className:'num'},i+1),h('input',{value:c.text,dir:'auto','aria-label':'Card '+(i+1),onchange:e=>{c.text=MPH.nfc(e.target.value);save();side()},onkeydown:e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}else if(e.key==='Escape'){e.target.value=c.text;e.target.blur()}}}),h('span',{className:'tools'},canMove?icon('up','Move up',()=>i&&move(i,i-1)):'',canMove?icon('down','Move down',()=>i<w.cards.length-1&&move(i,i+1)):'',icon('copy','Duplicate card',()=>{w.cards.splice(i+1,0,{id:uid(),text:c.text,tags:[...assigned]});change()}),icon('trash','Delete card',()=>{w.cards.splice(i,1);change();toast('Card deleted',true)},'icon danger')));
const tagControls=h('div',{className:'card-tag-list',role:'group','aria-label':'Card tags'},w.tags.length?w.tags.map(t=>h('label',{className:'tag-assignment',style:tagStyle(t)},h('input',{type:'checkbox',checked:assigned.includes(t.id),'aria-label':`Tag ${t.name} on card ${i+1}`,onchange:e=>{const label=e.target.getAttribute('aria-label'),next=new Set(c.tags||[]);e.target.checked?next.add(t.id):next.delete(t.id);c.tags=[...next];save();draw();[...results.querySelectorAll('input[type=checkbox]')].find(x=>x.getAttribute('aria-label')===label)?.focus()}}),h('span',{},t.name))):h('span',{className:'hint'},'Create a tag above to categorize cards'));
li.append(head,tagControls);return li};
const paste=h('textarea',{dir:'auto',rows:4,'aria-label':'Text to paste'}),custom=h('input',{placeholder:'Custom delimiter','aria-label':'Custom delimiter'}),delim=h('select',{'aria-label':'Delimiter'},['New line','Comma','Tab','Space','Custom'].map(x=>h('option',{},x))),out=h('div');
const preview=items=>{items=items.map(MPH.nfc).filter(x=>x!=='');out.replaceChildren(h('p',{},items.length+' cards to add'),h('ol',{},items.map(x=>h('li',{dir:'auto'},x))),items.length?btn('Add these cards',()=>{w.cards.push(...items.map(text=>({id:uid(),text,tags:[]})));change()},'primary'):'')};
const file=h('input',{type:'file',accept:'.txt,.csv,.tsv,.json','aria-label':'Import file',onchange:async()=>{const f=file.files[0];if(!f)return;try{const text=await f.text();
if(/\.json$/i.test(f.name)){const inc=validate(JSON.parse(text)),same=inc.walks.filter(x=>db.walks.some(y=>y.id===x.id)).length;if(await ask('Import backup?',`${inc.walks.length} walk(s) and ${inc.history.length} attempt(s).`+(same?` This overwrites ${same} existing walk(s).`:''),'Import')){db=merge(db,inc);change();toast('Backup imported',true)}}
else if(/\.[ct]sv$/i.test(f.name)){const rows=csv(text,/tsv$/i.test(f.name)?'\t':',');if(!rows.length)throw new Error('The file is empty.');const col=h('select',{'aria-label':'Column'},rows[0].map((v,i)=>h('option',{value:i},`Column ${i+1}: ${v}`))),head=h('input',{type:'checkbox'});const go=()=>{preview(rows.slice(head.checked?1:0).map(r=>r[col.value]||''));out.prepend(col,h('label',{},head,' First row is a header'))};col.onchange=head.onchange=go;go()}
else preview(text.replace(/^\uFEFF/,'').split(/\r?\n/))}catch(e){warn('Import failed: '+e.message)}}});
const tagName=h('input',{placeholder:'Tag name','aria-label':'New tag name'}),tagColor=h('input',{type:'color',value:'#6ca965','aria-label':'New tag color'});
const addTag=()=>{const name=tagName.value.trim();if(!name)return warn('Enter a name for this tag.');if(w.tags.some(t=>t.name.toLowerCase()===name.toLowerCase()))return warn('A tag with that name already exists.');w.tags.push({id:uid(),name,color:tagColor.value});change()};
tagName.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();addTag()}};
const tagManager=h('section',{className:'tag-manager'},h('h2',{},'Tags'),h('div',{className:'tag-create'},tagName,tagColor,btn('Add tag',addTag,'primary')),
w.tags.length?h('div',{className:'tag-definitions'},w.tags.map(t=>h('div',{className:'tag-definition'},h('input',{type:'color',value:t.color,'aria-label':'Color for '+t.name,onchange:e=>{t.color=e.target.value;change()}}),h('input',{value:t.name,'aria-label':'Tag name',onchange:e=>{const name=e.target.value.trim();if(!name||w.tags.some(x=>x!==t&&x.name.toLowerCase()===name.toLowerCase())){e.target.value=t.name;return warn('Tag names must be non-empty and unique.')}t.name=name;change()}}),icon('trash','Delete tag '+t.name,()=>{w.tags=w.tags.filter(x=>x!==t);w.cards.forEach(c=>c.tags=(c.tags||[]).filter(id=>id!==t.id));activeTags=activeTags.filter(id=>id!==t.id);change();toast('Tag deleted',true)},'icon danger')))):h('p',{className:'hint'},'Create tags to categorize cards; choose any color for each one.'));
const search=h('input',{type:'search',value:cardQuery,placeholder:'Find cards or tags','aria-label':'Search cards and tags',oninput:e=>{cardQuery=e.target.value;draw()}});
const scope=h('select',{'aria-label':'Card filter'},[['all','All cards'],['tagged','Tagged only'],['untagged','Untagged only']].map(([value,label])=>h('option',{value,selected:value===cardFilter},label)));
scope.onchange=e=>{cardFilter=e.target.value;draw()};
const view=h('select',{'aria-label':'Card view'},[['list','List view'],['grid','Grid view']].map(([value,label])=>h('option',{value,selected:value===cardView},label)));
view.onchange=e=>{cardView=e.target.value;draw()};
const ordering=h('select',{'aria-label':'Card order'},[['order','Walk order'],['alpha','Alphabetical']].map(([value,label])=>h('option',{value,selected:value===cardSort},label)));
ordering.onchange=e=>{cardSort=e.target.value;draw()};
const match=h('select',{'aria-label':'Tag match mode'},[['any','Match any selected'],['all','Match all selected']].map(([value,label])=>h('option',{value,selected:value===tagMatch},label)));
match.onchange=e=>{tagMatch=e.target.value;draw()};
const filters=h('section',{className:'card-filters'},h('div',{className:'row'},search,scope,view,ordering,match),h('div',{className:'tag-filters',role:'group','aria-label':'Filter by tags'},w.tags.length?w.tags.map(t=>h('label',{className:'tag-filter',style:tagStyle(t)},h('input',{type:'checkbox',checked:activeTags.includes(t.id),'aria-label':'Filter by '+t.name,onchange:e=>{const next=new Set(activeTags);e.target.checked?next.add(t.id):next.delete(t.id);activeTags=[...next];draw()}}),h('span',{},t.name))):h('span',{className:'hint'},'Tag filters appear here when you create tags.')));
const bulkTag=h('select',{'aria-label':'Tag to add or remove',disabled:!w.tags.length},w.tags.map(t=>h('option',{value:t.id},t.name)));
const applyBulk=add=>{if(!selectedCards.size)return warn('Select at least one card first.');const tag=w.tags.find(t=>t.id===bulkTag.value);if(!tag)return warn('Create a tag first.');let changed=0;for(const c of w.cards)if(selectedCards.has(c.id)){const next=new Set(c.tags||[]),had=next.has(tag.id);add?next.add(tag.id):next.delete(tag.id);if(had!==next.has(tag.id)){c.tags=[...next];changed++}}selectedCards.clear();if(changed){save();draw();toast(`${tag.name} ${add?'added to':'removed from'} ${changed} card${changed===1?'':'s'}`)}else draw()};
function draw(){const q=cardQuery.trim().toLowerCase();let rows=w.cards.map((c,index)=>({c,index})).filter(({c})=>{const ids=c.tags||[],text=(c.text+' '+ids.map(id=>w.tags.find(t=>t.id===id)?.name||'').join(' ')).toLowerCase();if(q&&!text.includes(q))return false;if(cardFilter==='tagged'&&!ids.length)return false;if(cardFilter==='untagged'&&ids.length)return false;if(activeTags.length&&(tagMatch==='any'?!activeTags.some(id=>ids.includes(id)):!activeTags.every(id=>ids.includes(id))))return false;return true});
if(cardSort==='alpha')rows.sort((a,b)=>a.c.text.localeCompare(b.c.text));
const visibleIds=new Set(rows.map(({c})=>c.id));selectedCards=new Set([...selectedCards].filter(id=>visibleIds.has(id)));
const selectVisible=h('button',{type:'button',disabled:!rows.length,onclick:()=>{selectedCards=new Set(rows.map(({c})=>c.id));draw()}},'Select visible');
const clearSelection=h('button',{type:'button',disabled:!selectedCards.size,onclick:()=>{selectedCards.clear();draw()}},'Clear selection');
bulkToolbar.replaceChildren(...[selectVisible,h('span',{className:'selection-count'},`${selectedCards.size} selected`),selectedCards.size?bulkTag:null,selectedCards.size?btn('Apply to selected',()=>applyBulk(true),'primary'):null,selectedCards.size?btn('Remove from selected',()=>applyBulk(false)):null,selectedCards.size?clearSelection:null,!selectedCards.size?h('span',{className:'bulk-hint'},'Select cards to tag them together.'):null].filter(Boolean));
const body=rows.length?h('ol',{className:'cards'+(cardView==='grid'?' mode-grid':'')},rows.map(({c,index})=>row(c,index))):!w.cards.length?h('div',{className:'empty'},h('h3',{},'This walk is empty'),h('p',{},'Add your first card, or try an example to see tokens at work.'),btn('Add example cards',()=>addMany(['081-234-5678','089-234-5670','PIN 2345','Room 2345']))):h('div',{className:'empty'},'No cards match these filters.');
results.replaceChildren(h('p',{className:'result-count'},`Showing ${rows.length} of ${w.cards.length} cards`),body)}
draw();
function openGenerator(){
const templates={phone:'202-555-01##',code:'########',email:'person-####@ex\\ample.test',id:'ID-****',custom:'TEST-####'};
const labels={phone:'Phone',code:'Number',email:'Email',id:'ID',custom:'Custom'};
const colors={phone:'#c97f50',code:'#b9a4f0',email:'#6ca965',id:'#8bb8d1',custom:'#c8b653'};
const types=[['phone','Test-safe US phone'],['code','Numeric code'],['email','Test email'],['id','Alphanumeric ID'],['custom','Custom pattern']];
let sets=[];
const preview=h('div',{className:'generator-preview','aria-live':'polite'});
const setList=h('div',{className:'generator-sets'});
const autoTag=h('input',{type:'checkbox',checked:true,'aria-label':'Automatically tag each data type'});
const unique=h('input',{type:'checkbox',checked:true,'aria-label':'Keep values unique in this walk'});
const avoid=h('input',{type:'checkbox','aria-label':'Avoid ambiguous characters'});
const refreshSets=()=>{sets.forEach(s=>s.remove.disabled=sets.length===1);setList.replaceChildren(...sets.map(s=>s.element))};
const addSet=(kind='custom')=>{
const preset=h('select',{'aria-label':'Data type'},types.map(([value,label])=>h('option',{value,selected:value===kind},label)));
const pattern=h('input',{value:templates[kind],'aria-label':'Data pattern'});
const count=h('input',{type:'number',min:1,max:500,value:5,'aria-label':'Cards of this type'});
const tagName=h('input',{value:labels[kind],'aria-label':'Generated tag name',disabled:!autoTag.checked});
const tagColor=h('input',{type:'color',value:colors[kind],'aria-label':'Generated tag color',disabled:!autoTag.checked});
const remove=btn('Remove',()=>{sets=sets.filter(s=>s!==item);refreshSets();preview.replaceChildren()},'secondary');
const item={preset,pattern,count,tagName,tagColor,remove,element:null};
preset.onchange=e=>{const next=e.target.value;pattern.value=templates[next];tagName.value=labels[next];tagColor.value=colors[next]};
item.element=h('section',{className:'generator-set'},h('div',{className:'generator-set-head'},h('label',{},'Data type',preset),remove),h('div',{className:'generator-fields'},h('label',{className:'generator-pattern'},'Pattern',pattern),h('label',{},'Cards',count),h('label',{className:'generator-tag-name'},'Auto-tag name',tagName),h('label',{},'Color',tagColor)));
sets.push(item);refreshSets()};
addSet('phone');addSet('code');
autoTag.onchange=()=>sets.forEach(s=>{s.tagName.disabled=!autoTag.checked;s.tagColor.disabled=!autoTag.checked});
const showError=e=>preview.replaceChildren(h('p',{className:'generator-error',role:'alert'},e.message));
const collect=sample=>{
if(!sets.length)throw new Error('Add at least one data type.');
const total=sets.reduce((n,s)=>n+Number(s.count.value),0);
if(sets.some(s=>!Number.isInteger(Number(s.count.value))||Number(s.count.value)<1||Number(s.count.value)>500)||!Number.isInteger(total)||total>500)throw new Error('Use 1–500 cards total, with at least one per data type.');
const used=unique.checked?w.cards.map(c=>c.text):[];
return sets.map(set=>{const count=Number(set.count.value),values=generate(set.pattern.value,sample?Math.min(3,count):count,{unique:unique.checked,avoidAmbiguous:avoid.checked,existing:used});used.push(...values);return{set,values}});
};
const previewSample=()=>{
try{const entries=collect(true),groups=entries.map(({set,values})=>h('section',{className:'generator-preview-set'},h('strong',{},`${set.preset.selectedOptions[0].text}: ${Number(set.count.value)} card(s)`),h('ul',{},values.map(value=>h('li',{dir:'auto'},value)))));
preview.replaceChildren(...groups)}catch(e){showError(e)}};
const generateAndAdd=()=>{
try{
const entries=collect(false);
if(autoTag.checked&&entries.some(({set})=>!set.tagName.value.trim()))throw new Error('Enter a tag name for every data type.');
const tagsByName=new Map(w.tags.map(t=>[t.name.toLowerCase(),t]));
const cards=[];
for(const {set,values}of entries){
let tag=null;
if(autoTag.checked){const name=set.tagName.value.trim();tag=tagsByName.get(name.toLowerCase());if(!tag){tag={id:uid(),name,color:set.tagColor.value};w.tags.push(tag);tagsByName.set(name.toLowerCase(),tag)}}
cards.push(...values.map(text=>({id:uid(),text:MPH.nfc(text),tags:tag?[tag.id]:[]})));
}
w.cards.push(...cards);dialog.close();change();toast(`${cards.length} test cards added with ${autoTag.checked?'automatic tags':'no tags'}`);
}catch(e){showError(e)}
};
const dialog=h('dialog',{className:'generator-dialog'},h('h2',{},'Generate test data'),h('p',{className:'generator-help'},'Use # for a digit, A for uppercase, a for lowercase, and * for a letter or digit. Prefixes and separators stay as typed; use \\ to make a placeholder literal.'),h('p',{className:'generator-help'},'The phone preset uses the fictional 202-555-01xx test range. Phone and numeric sets are included by default; add more types as needed.'),
h('div',{className:'generator-checks'},h('label',{className:'generator-check'},autoTag,'Auto-create a colored tag for each type'),h('label',{className:'generator-check'},unique,'Keep values unique in this walk'),h('label',{className:'generator-check'},avoid,'Avoid ambiguous characters (0/O, 1/I/l)')),
setList,btn('Add data type',()=>addSet(),'secondary'),preview,h('div',{className:'generator-actions'},btn('Cancel',()=>dialog.close(),'secondary'),btn('Preview sample',previewSample,'secondary'),btn('Generate and add',generateAndAdd,'primary')));
dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal()
}
return[h('div',{className:'row'},input,btn('Add card',add,'primary'),btn('Generate test data',openGenerator)),
h('section',{className:'utility-panel import-panel'},h('h2',{},'Paste or import'),paste,h('div',{className:'row'},delim,custom,btn('Preview',()=>{const d={'New line':/\r?\n/,Comma:',',Tab:'\t',Space:/ +/,Custom:custom.value}[delim.value];if(d==='')return warn('Enter a custom delimiter.');preview(paste.value.split(d))})),h('label',{className:'file-import'},'Import file ',file),out),
tagManager,filters,bulkToolbar,results]}

function compressView(){const w=walk(),r=run(),score=weak(),body=h('div');
const manual=h('input',{dir:'auto',placeholder:'Text to turn into a token','aria-label':'Manual token'});
const create=()=>{const p=graphemes(manual.value),c=p.join('');if(p.length<2)return warn('A token needs at least 2 characters.');w.off=w.off.filter(x=>x!==c);if(!w.manual.includes(c))w.manual.push(c);change();const t=run().tokens.find(x=>x.chunk===c);if(t.saving<0)warn(`That token raises the load by ${-t.saving}. It was still created.`)};
const draw=()=>{const q=query.toLowerCase(),match=s=>s.toLowerCase().includes(q);
const toks=r.tokens.filter(t=>match(t.chunk+' '+t.name+' '+scriptOf(graphemes(t.chunk)[0])));
const by={saving:(a,b)=>b.saving-a.saving,frequency:(a,b)=>b.n-a.n,token:(a,b)=>(a.name||a.chunk).localeCompare(b.name||b.chunk),script:(a,b)=>scriptOf(graphemes(a.chunk)[0]).localeCompare(scriptOf(graphemes(b.chunk)[0])),weak:(a,b)=>(score(a.chunk)??2)-(score(b.chunk)??2)}[sort];if(by)toks.sort(by);
let rows=r.cards.map((c,i)=>({c,i,id:w.cards[i].id}));if(sort==='weak')rows.sort((a,b)=>(score(a.id)??2)-(score(b.id)??2));
rows=rows.filter(x=>match(w.cards[x.i].text+' '+x.c.map(y=>typeof y==='string'?'':r.tokens[y.t].name).join(' ')));
body.replaceChildren(h('h2',{},'Tokens'),r.tokens.length?h('ul',{className:'list'},toks.map(t=>h('li',{},chip(t),h('span',{className:'grow',dir:'auto'},t.chunk),h('span',{className:t.saving<0?'warnt':'num'},`used ${t.n}, saving ${t.saving}`),h('input',{value:t.name,dir:'auto',placeholder:'Name it',className:'name','aria-label':'Name for '+t.chunk,onchange:e=>{t.name=w.names[t.chunk]=e.target.value;save();e.target.closest('li').querySelector('.chip').replaceWith(chip(t))}}),btn('Turn off',()=>{w.manual=w.manual.filter(x=>x!==t.chunk);w.off.push(t.chunk);change()})))):h('p',{},'No token saves anything here, so the cards are unchanged.'),
w.off.length?h('p',{},'Disabled: ',w.off.map(c=>btn('Turn on '+c,()=>{w.off=w.off.filter(x=>x!==c);change()}))):'',h('h2',{},'Cards'),h('ol',{className:'compression-cards','aria-label':'Compressed cards'},rows.map(x=>h('li',{value:x.i+1},h('span',{className:'compression-card-number','aria-hidden':'true'},x.i+1),line(x.c,r.tokens)))))};draw();
return[h('p',{className:'num'},`Estimated load: ${r.before} before, ${r.after} after (including token list).`),h('div',{className:'row'},manual,btn('Create token',create)),
h('div',{className:'row'},h('input',{type:'search',value:query,placeholder:'Search tokens and cards','aria-label':'Search',oninput:e=>{query=e.target.value;draw()}}),h('select',{'aria-label':'Sort',onchange:e=>{sort=e.target.value;draw()}},[['order','Original order'],['token','By token'],['saving','By saving'],['frequency','By frequency'],['script','By script'],['weak','Weakest first']].map(([v,l])=>h('option',{value:v,selected:v===sort},l)))),body]}

function start(mode){const w=walk(),r=run();if(!w.cards.length)return warn('Add a card first.');
const q=[...(mode==='compressed'?r.tokens.map(t=>({kind:'token',key:t.chunk,t,answer:t.chunk})):[]),...w.cards.map((c,i)=>({kind:'card',key:c.id,i,answer:c.text}))];
session={walk:cur,mode,r,q,at:-1,items:[],mistakes:[],t0:Date.now()};render()}
function practiceView(){const s=session;
if(!s||s.walk!==cur)return[h('p',{},'Study the walk, then recall it from memory. Time includes studying.'),h('div',{className:'modes'},[['compressed','Practise compressed','Learn the tokens, then the cards.'],['raw','Practise raw','Recall the cards exactly as written.']].map(([m,l,d])=>h('div',{className:'mode'},btn(l,()=>start(m),'primary'),h('p',{},d))))];
const quit=btn('Stop without saving',()=>{session=null;render()});
if(s.at<0)return[h('h2',{},'Study'),s.mode==='compressed'?h('ul',{},s.r.tokens.map(t=>h('li',{},chip(t),' = ',h('span',{dir:'auto'},t.chunk)))):'',h('ol',{},(s.mode==='raw'?s.r.orig:s.r.cards).map(c=>h('li',{},line(c,s.r.tokens)))),btn('Hide and start recall',()=>{s.at=0;render()},'primary'),quit];
if(s.at>=s.q.length)return[h('h2',{},'Saved'),h('p',{},`Accuracy ${Math.round(s.accuracy*100)}% in ${s.seconds} s.`),btn('Done',()=>{session=null;render()},'primary')];
const x=s.q[s.at],input=h('input',{dir:'auto',autocomplete:'off',autocapitalize:'off',spellcheck:false,'aria-label':'Your answer'}),out=h('div');let done=false;
const next=()=>{if(++s.at>=s.q.length){s.accuracy=s.items.reduce((a,b)=>a+b.score,0)/s.items.length;s.seconds=Math.round((Date.now()-s.t0)/1000);db.history.push({id:uid(),walk:s.walk,date:new Date().toISOString(),mode:s.mode,accuracy:s.accuracy,seconds:s.seconds,items:s.items,mistakes:s.mistakes});save()}render()};
const check=()=>{if(done)return next();done=true;const d=diff(x.answer,input.value);s.items.push({kind:x.kind,key:x.key,score:d.score});if(d.score<1)s.mistakes.push({kind:x.kind,expected:x.answer,typed:input.value});input.readOnly=true;go.textContent='Next';out.replaceChildren(show(d.ops),h('p',{},d.score===1?'Correct':Math.round(d.score*100)+'% match'))};
const go=btn('Check',check,'primary');input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();check()}};setTimeout(()=>input.focus());
return[h('div',{className:'row'},h('progress',{style:'flex:1',max:s.q.length,value:s.at,'aria-label':'Progress'}),h('span',{className:'num'},`${s.at+1} / ${s.q.length}`)),h('h2',{},x.kind==='token'?'Stage 1: what does this token stand for?':`Stage 2: card ${x.i+1} of ${s.r.cards.length}`),x.kind==='token'?h('p',{className:'big'},tokenLabel(x.t.id)+' '+(x.t.name||'unnamed token')):'',h('div',{className:'row'},input,go),out,quit]}

const bar=(label,v,max,text)=>h('div',{className:'bar'},h('span',{dir:'auto'},label),h('i',{},h('b',{style:`width:${max?v/max*100:0}%`})),h('span',{className:'num'},text??v));
function statsView(){const w=walk(),r=run(),hist=db.history.filter(x=>x.walk===cur),score=weak(),mix={};r.orig.flat().forEach(g=>mix[scriptOf(g)]=(mix[scriptOf(g)]||0)+1);
const max=Math.max(r.before,r.after),cmax=Math.max(1,...r.orig.map(c=>c.length));
const alike=[];for(let i=0;i<w.cards.length;i++)for(let j=i+1;j<w.cards.length;j++)if(diff(w.cards[i].text,w.cards[j].text).score>=.75)alike.push(`Cards ${i+1} and ${j+1} look alike`);
const weakest=[...w.cards.map((c,i)=>['Card '+(i+1),score(c.id)]),...r.tokens.map(t=>[tokenLabel(t.id)+' '+t.chunk,score(t.chunk)])].filter(x=>x[1]!==null).sort((a,b)=>a[1]-b[1]).slice(0,5);
return[h('p',{},'Load figures are estimates, not proof of better memory.'),h('h2',{},'Load'),bar('Before',r.before,max),bar('After',r.after,max),h('p',{},`Saved ${r.before?Math.round((1-r.after/r.before)*100):0}%`),
h('h2',{},'Tokens: saving (frequency)'),r.tokens.map(t=>bar(tokenLabel(t.id)+' '+t.chunk,Math.max(0,t.saving),Math.max(1,...r.tokens.map(x=>x.saving)),`${t.saving} (${t.n}×)`)),
h('h2',{},'Card length: before, after'),r.orig.map((c,i)=>[bar('Card '+(i+1),c.length,cmax),bar('compressed',r.cards[i].length,cmax)]),
h('h2',{},'Script mix'),Object.entries(mix).map(([k,v])=>bar(k,v,r.before)),
h('h2',{},'Look-alike cards'),h('p',{},alike.join('. ')||'None found.'),
h('h2',{},'Attempts: accuracy and time'),hist.length?hist.slice(-15).map(x=>bar(x.date.slice(0,10)+' '+x.mode,x.accuracy,1,`${Math.round(x.accuracy*100)}%, ${x.seconds} s`)):h('p',{},'Practise once to see results.'),
['raw','compressed'].map(m=>{const a=hist.filter(x=>x.mode===m);return a.length?h('p',{},`${m} average: ${Math.round(a.reduce((s,x)=>s+x.accuracy,0)/a.length*100)}%, ${Math.round(a.reduce((s,x)=>s+x.seconds,0)/a.length)} s over ${a.length} attempt(s)`):''}),
h('h2',{},'Weakest cards and tokens'),weakest.map(([l,v])=>bar(l,v,1,Math.round(v*100)+'%'))]}

function side(){const w=walk(),r=run();
const visible=db.walks.filter(x=>x.name.toLowerCase().includes(walkQuery));
$('#walks').replaceChildren(...(visible.length?visible:[]).map(x=>h('button',{type:'button',className:x.id===cur?'walk active':'walk',onclick:()=>{cur=x.id;session=null;query='';cardQuery='';cardFilter='all';activeTags=[];selectedCards.clear();cardSort='order';cardView='list';render()}},h('span',{dir:'auto'},x.name),h('small',{},x.cards.length))));
if(!visible.length)$('#walks').append(h('p',{className:'hint'},'No matching walks'));
$('#summary').replaceChildren(...[[w.cards.length,'cards'],[r.tokens.length,'tokens'],[(r.before?Math.round((1-r.after/r.before)*100):0)+'%','estimated saving']].map(([v,l])=>h('div',{},h('b',{},v),h('span',{},l))))}
function newOne(x){db.walks.push(x);cur=x.id;tab='cards';session=null;cardQuery='';cardFilter='all';activeTags=[];selectedCards.clear();cardSort='order';cardView='list';change();const t=$('.title');t.focus();t.select()}
function render(){const w=walk();
const walkSearch=$('#walk-search');
walkSearch.value=walkQuery;
walkSearch.oninput=e=>{walkQuery=e.target.value.trim().toLowerCase();side()};
$('#new').onclick=()=>newOne(newWalk('Untitled walk'));
$('#bar').replaceChildren(h('input',{className:'title',value:w.name,dir:'auto','aria-label':'Walk name',onchange:e=>{w.name=e.target.value.trim()||'Untitled walk';e.target.value=w.name;save();side()},onkeydown:e=>{if(e.key==='Enter')e.target.blur()}}),
icon('undo','Undo (Ctrl+Z)',undo),icon('copy','Duplicate walk',()=>{const x={...structuredClone(w),id:uid(),name:w.name+' (copy)'};x.cards.forEach(c=>c.id=uid());newOne(x)}),
icon('trash','Delete walk',async()=>{if(await ask('Delete this walk?',`"${w.name}" and its practice history will be removed.`,'Delete')){db.walks=db.walks.filter(x=>x!==w);db.history=db.history.filter(x=>x.walk!==w.id);if(!db.walks.length)db.walks.push(newWalk('My first walk'));cur=db.walks[0].id;session=null;change();toast('Walk deleted',true)}},'icon danger'));
const tabs=$('#tabs');
tabs.replaceChildren(...['cards','compress','practice','stats'].map(t=>btn(t[0].toUpperCase()+t.slice(1),()=>{tab=t;exportOpen=false;render()},t===tab?'active':'')));
const exportButton=btn('Export',()=>{exportOpen=!exportOpen;render()},'export-trigger');
exportButton.id='export-trigger';
exportButton.setAttribute('aria-expanded',String(exportOpen));
exportButton.setAttribute('aria-haspopup','dialog');
const format=h('select',{'aria-label':'Export format'},[['walk-json','This walk (JSON)'],['all-json','Everything (JSON)'],['csv','Cards (CSV)'],['txt','Cards (TXT)']].map(([value,label])=>h('option',{value,selected:value===exportFormat},label)));
format.onchange=e=>{exportFormat=e.target.value};
const picker=h('div',{className:'export-picker',role:'dialog','aria-label':'Export options',hidden:!exportOpen},h('label',{},'Format',format),btn('Download',()=>{exportData(exportFormat);exportOpen=false;render()},'primary'));
tabs.append(exportButton,picker);
side();$('#view').replaceChildren(...[{cards:cardsView,compress:compressView,practice:practiceView,stats:statsView}[tab]()].flat(3).filter(Boolean))}
document.addEventListener('pointerdown',e=>{if(exportOpen&&!e.target.closest?.('#tabs .export-picker, #tabs .export-trigger')){exportOpen=false;$('.export-picker').hidden=true;$('#export-trigger').setAttribute('aria-expanded','false')}});
document.addEventListener('keydown',e=>{
if(e.key==='Escape'){if(exportOpen){exportOpen=false;$('.export-picker').hidden=true;$('#export-trigger').setAttribute('aria-expanded','false')}if(e.target.matches('input,select,textarea'))e.target.blur();$('#toast').hidden=true;return}
if(e.target.matches('input,textarea,select')||$('dialog'))return;
if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();undo()}
else if(e.key==='/' ){e.preventDefault();tab='compress';render();$('[type=search]').focus()}
else if(e.key==='n'){e.preventDefault();tab='cards';render();$('[aria-label="New card"]').focus()}
});
render();
})();
