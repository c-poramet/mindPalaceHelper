(()=>{
const seg=new Intl.Segmenter(undefined,{granularity:'grapheme'});
const nfc=s=>String(s).normalize('NFC');
function graphemes(s){const out=[];let lead='';for(const{segment:g}of seg.segment(nfc(s))){if(/^[\u0E40-\u0E44]$/.test(g)){lead+=g;continue}out.push(lead+g);lead=''}if(lead)out.push(lead);return out}
const key=a=>JSON.stringify(a);
// Non-overlapping matches of a chunk, never across a card edge or a token
function find(cards,part){const hits=[];cards.forEach((c,ci)=>{for(let i=0;i+part.length<=c.length;){if(part.every((g,j)=>c[i+j]===g)){hits.push([ci,i]);i+=part.length}else i++}});return hits}
function best(cards,off){let top=null;for(let L=2;;L++){const map=new Map();let repeated=false;cards.forEach((c,ci)=>{for(let i=0;i+L<=c.length;i++){const part=c.slice(i,i+L);if(part.some(x=>typeof x!=='string'))continue;const k=key(part);let e=map.get(k);if(!e)map.set(k,e={part,n:0,ci,i,endCard:-1,end:0});else repeated=true;if(e.endCard!==ci||i>=e.end){e.n++;e.endCard=ci;e.end=i+L}}});
for(const[k,e]of map){if(off.has(k))continue;const s=e.n*(L-1)-(L+1);if(s<=0)continue;if(!top||s>top.s||(s===top.s&&(L>top.L||(L===top.L&&(e.ci<top.ci||(e.ci===top.ci&&e.i<top.i))))))top={s,L,part:e.part,ci:e.ci,i:e.i}}
if(!repeated)return top}}
function compress(texts,cfg={}){const orig=texts.map(graphemes),cards=orig.map(c=>c.slice()),tokens=[];const off=new Set((cfg.off||[]).map(c=>key(graphemes(c))));
function apply(part,manual){const hits=find(cards,part),id=tokens.length;for(const[ci,i]of hits.slice().reverse())cards[ci].splice(i,part.length,{t:id});const chunk=part.join(''),n=hits.length,L=part.length;tokens.push({id,chunk,L,n,saving:n*(L-1)-(L+1),manual,name:(cfg.names||{})[chunk]||''})}
for(const m of cfg.manual||[]){const p=graphemes(m);if(p.length>=2&&!off.has(key(p)))apply(p,true)}
for(let b;(b=best(cards,off));)apply(b.part,false);
const before=orig.reduce((a,c)=>a+c.length,0),after=cards.reduce((a,c)=>a+c.length,0)+tokens.reduce((a,t)=>a+t.L+1,0);
return{orig,cards,tokens,before,after}}
const expand=(card,tokens)=>card.map(x=>typeof x==='string'?x:tokens[x.t].chunk).join('');
// Grapheme alignment: [op, expected, typed]
function diff(a,b){const x=graphemes(a),y=graphemes(b),d=x.map((_,i)=>[i+1]);d.unshift([...Array(y.length+1).keys()]);for(let i=1;i<=x.length;i++)for(let j=1;j<=y.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(x[i-1]===y[j-1]?0:1));
const ops=[];let i=x.length,j=y.length;while(i||j){if(i&&j&&d[i][j]===d[i-1][j-1]+(x[i-1]===y[j-1]?0:1)){ops.unshift([x[i-1]===y[j-1]?'same':'wrong',x[--i],y[--j]])}else if(i&&d[i][j]===d[i-1][j]+1)ops.unshift(['missing',x[--i],'']);else ops.unshift(['extra','',y[--j]])}
const max=Math.max(x.length,y.length);return{ops,score:max?1-d[x.length][y.length]/max:1}}
function csv(text,sep=','){const rows=[[]];let f='',q=false;text=text.replace(/^\uFEFF/,'');for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c!=='"')f+=c;else if(text[i+1]==='"'){f+='"';i++}else q=false}else if(c==='"'&&!f)q=true;else if(c===sep){rows.at(-1).push(f);f=''}else if(c==='\n'){rows.at(-1).push(f);f='';rows.push([])}else if(c!=='\r')f+=c}rows.at(-1).push(f);return rows.filter(r=>r.some(v=>v!==''))}
function generate(pattern,count,{unique=true,avoidAmbiguous=false,existing=[]}={}){if(typeof pattern!=='string'||!Number.isInteger(count)||count<1||count>500)throw new Error('Use a pattern and a count from 1 to 500.');
const sets={'#':avoidAmbiguous?'23456789':'0123456789',A:avoidAmbiguous?'ABCDEFGHJKLMNPQRSTUVWXYZ':'ABCDEFGHIJKLMNOPQRSTUVWXYZ',a:avoidAmbiguous?'abcdefghjkmnpqrstuvwxyz':'abcdefghijklmnopqrstuvwxyz','*':avoidAmbiguous?'23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz':'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'};
const parts=[];let escaped=false,capacity=1n,slots=0;for(const ch of pattern){if(escaped){parts.push(ch);escaped=false}else if(ch==='\\')escaped=true;else if(sets[ch]){parts.push({chars:sets[ch]});capacity*=BigInt(sets[ch].length);slots++}else parts.push(ch)}if(escaped)parts.push('\\');
if(!slots)throw new Error('Add at least one random placeholder (#, A, a, or *).');
if(unique&&BigInt(count)>capacity)throw new Error(`This pattern can produce at most ${capacity} unique value(s).`);
const used=new Set(unique?existing:[]),values=[],limit=count*100;let attempts=0;
while(values.length<count&&attempts<limit){attempts++;let value='';for(const part of parts)value+=typeof part==='string'?part:part.chars[Math.floor(Math.random()*part.chars.length)];if(!unique||!used.has(value)){values.push(value);used.add(value)}}
if(values.length<count)throw new Error('Could not generate enough unique values. Reduce the count or turn off uniqueness.');
return values}
const strs=a=>Array.isArray(a)&&a.every(s=>typeof s==='string');
const validTags=a=>Array.isArray(a)&&a.every(t=>t&&typeof t.id==='string'&&typeof t.name==='string'&&typeof t.color==='string'&&/^#[\da-f]{6}$/i.test(t.color));
function validWalk(w){return w&&typeof w.id==='string'&&typeof w.name==='string'&&Array.isArray(w.cards)&&
(!('tags'in w)||validTags(w.tags))&&w.cards.every(c=>c&&typeof c.id==='string'&&typeof c.text==='string'&&
(!('tags'in c)||(Array.isArray(c.tags)&&c.tags.every(id=>typeof id==='string'&&(w.tags||[]).some(t=>t.id===id)))))&&
strs(w.manual)&&strs(w.off)&&w.names&&Object.values(w.names).every(s=>typeof s==='string')}
function validate(d){const ok=d&&d.v===1&&Array.isArray(d.walks)&&Array.isArray(d.history)&&d.walks.every(validWalk)&&d.history.every(h=>h&&typeof h.id==='string'&&typeof h.walk==='string'&&typeof h.date==='string'&&typeof h.mode==='string'&&Number.isFinite(h.accuracy)&&Number.isFinite(h.seconds)&&Array.isArray(h.items)&&h.items.every(Boolean)&&Array.isArray(h.mistakes));if(!ok)throw new Error('Not a valid version 1 backup.');return d}
const byId=(a,b)=>[...new Map([...a,...b].map(x=>[x.id,x])).values()];
const merge=(db,inc)=>({v:1,walks:byId(db.walks,inc.walks),history:byId(db.history,inc.history)});
globalThis.MPH={nfc,graphemes,compress,expand,diff,csv,generate,validate,merge};
})();
