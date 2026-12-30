(()=>{
const{compress,expand,graphemes,diff,csv,generate,validate,merge}=MPH,out=[];
const test=(name,fn)=>{try{out.push([fn()===true,name])}catch(e){out.push([false,name+': '+e.message])}};
test('"1234","3456": no token',()=>compress(['1234','3456']).tokens.length===0);
test('four cards with "34": saving 1',()=>{const t=compress(['a34','b34','c34','d34']).tokens;return t.length===1&&t[0].chunk==='34'&&t[0].saving===1});
test('"123456" twice: saving 3',()=>{const t=compress(['123456','123456']).tokens;return t.length===1&&t[0].saving===3});
test('expansion returns NFC originals (Thai, Arabic, emoji, combining)',()=>{const s=['เแโใไกิน เกเก','مرحبا مرحبا مرحبا','👨‍👩‍👧🇹🇭👍🏽👨‍👩‍👧🇹🇭👍🏽','Cafe\u0301 Café Café','',' a  a  a '];const r=compress(s.concat(s));return r.tokens.length>0&&r.cards.every((c,i)=>expand(c,r.tokens)===s[i%s.length].normalize('NFC'))});
test('Thai leading vowel stays with next cluster',()=>graphemes('เก').length===1);
test('no match across a card edge',()=>compress(['xa','bx','xa','bx','ab']).tokens.every(t=>t.chunk!=='ab'));
test('disabled and manual tokens',()=>compress(['123456','123456'],{off:['123456']}).tokens.every(t=>t.chunk!=='123456')&&compress(['ab'],{manual:['ab']}).tokens[0].saving<0);
test('diff scoring and CSV quoting',()=>diff('abc','abc').score===1&&diff('abc','').score===0&&csv('"a,""b""",2')[0][0]==='a,"b"');
test('test data patterns generate safe unique and customizable values',()=>{const phones=generate('202-555-01##',8),email=generate('user-####@ex\\ample.test',3),safe=generate('A#a*',10,{unique:false,avoidAmbiguous:true}),literal=generate('\\#-##',1)[0];let capped=false,missing=false;try{generate('#',11)}catch{capped=true}try{generate('fixed',1)}catch{missing=true}return phones.every(x=>/^202-555-01\d\d$/.test(x))&&new Set(phones).size===phones.length&&email.every(x=>/^user-\d{4}@example\.test$/.test(x))&&safe.every(x=>/^[A-HJ-NP-Z][2-9][a-hj-km-np-z][2-9A-HJ-NP-Za-hj-km-np-z]$/.test(x))&&/^#-\d\d$/.test(literal)&&capped&&missing});
test('export then import restores walks, tokens, history',()=>{const db={v:1,walks:[{id:'w',name:'n',cards:[{id:'c',text:'123456'},{id:'d',text:'123456'}],manual:['12'],off:['34'],names:{12:'x'}}],history:[{id:'h',walk:'w',date:'2026-12-30',mode:'raw',accuracy:1,seconds:2,items:[],mistakes:[]}]};const back=merge({v:1,walks:[],history:[]},validate(JSON.parse(JSON.stringify(db))));const tok=d=>JSON.stringify(compress(d.walks[0].cards.map(c=>c.text),d.walks[0]).tokens);return JSON.stringify(back)===JSON.stringify(db)&&tok(back)===tok(db)});
test('tagged backups validate while legacy walks remain valid',()=>{const walk={id:'w',name:'n',cards:[{id:'c',text:'x',tags:['t']}],tags:[{id:'t',name:'Work',color:'#12abEF'}],manual:[],off:[],names:{}};const backup={v:1,walks:[walk],history:[]};const legacy={v:1,walks:[{id:'old',name:'old',cards:[],manual:[],off:[],names:{}}],history:[]};const invalid=JSON.parse(JSON.stringify(backup));invalid.walks[0].cards[0].tags=['missing'];return validate(backup)===backup&&validate(legacy)===legacy&&(()=>{try{validate(invalid);return false}catch{return true}})()});
test('invalid backup is rejected',()=>{try{validate({v:2});return false}catch{return true}});
const text=out.map(([ok,n])=>(ok?'PASS ':'FAIL ')+n).join('\n')+`\n${out.filter(x=>x[0]).length}/${out.length} passed`;
if(typeof document==='undefined')console.log(text);else document.getElementById('out').textContent=text;
})();
