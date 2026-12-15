const precedence = {or:1,and:2,'==':4,'!=':4,'<':4,'<=':4,'>':4,'>=':4,in:4,'not in':4,'+':5,'-':5,'*':6,'/':6,'//':6,'%':6,'**':8};
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const truth = value => Array.isArray(value) ? value.length > 0 : Boolean(value);
const pyValue = (value, type) => {
  const input = value.trim();
  const pattern = type === 'int' ? /^[+-]?\d+$/ : /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
  if (!pattern.test(input) || !Number.isFinite(Number(input))) throw new Error(type === 'int' ? 'Bir tam sayı girmelisiniz.' : 'Bir sayı girmelisiniz.');
  if (type === 'int' && !Number.isSafeInteger(Number(input))) throw new Error('Tam sayı desteklenen aralığın dışında.');
  return Number(input);
};
function pyTree(source) {
  const lexer = /\s+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|[\p{L}_][\p{L}\p{N}_]*|\*\*|\/\/|==|!=|<=|>=|[+*/%<>,.:[\]()-]/guy;
  const tokens = [];
  const fail = () => { throw new SyntaxError('Desteklenmeyen ya da eksik ifade.'); };
  while (lexer.lastIndex < source.length) {
    const match = lexer.exec(source);
    if (!match) fail();
    if (match[0].trim()) tokens.push(match[0]);
    if (tokens.length > 400) throw new SyntaxError('İfade çok uzun.');
  }
  let position = 0;
  const peek = () => tokens[position];
  const take = () => tokens[position++];
  const accept = token => peek() === token && Boolean(take());
  const expect = token => { if (!accept(token)) fail(); };
  function sequence(close) {
    const items = [];
    while (peek() !== close) {
      items.push(expression());
      if (!accept(',')) break;
    }
    expect(close);
    return items;
  }
  function expression(minimum = 0) {
    const token = take();
    if (!token) fail();
    let left;
    if (token === 'not' || token === '-' || token === '+') left = ['unary',token,expression(token === 'not' ? 3 : 7)];
    else if (token === '[') left = ['list',sequence(']')];
    else if (token === '(') { left = expression(); expect(')'); }
    else if (/^['"]/.test(token)) {
      const escapes = {n:'\n',r:'\r',t:'\t',b:'\b',f:'\f',"\\":"\\","'":"'",'"':'"'};
      left = ['value',token.slice(1,-1).replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/g,(m,e) => e.length > 1 ? String.fromCodePoint(parseInt(e.slice(1),16)) : escapes[e] ?? m)];
    } else if (/^(?:\d|\.\d)/.test(token)) left = ['value',Number(token)];
    else if (['True','False','None'].includes(token)) left = ['value',token === 'None' ? null : token === 'True'];
    else if (/^[\p{L}_]/u.test(token)) left = ['name',token];
    else fail();
    for (;;) {
      const next = peek();
      if (next === '.') {
        take();
        const name = take();
        if (!name || !/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name)) fail();
        left = ['attr',left,name];
      } else if (next === '(') {
        take(); left = ['call',left,sequence(')')];
      } else if (next === '[') {
        take();
        const first = peek() === ':' ? null : expression();
        if (accept(':')) left = ['slice',left,first,peek() === ']' ? null : expression()];
        else left = ['index',left,first];
        expect(']');
      } else {
        const op = next === 'not' && tokens[position + 1] === 'in' ? 'not in' : next;
        if (!own(precedence,op) || precedence[op] < minimum) break;
        take(); if (op === 'not in') take();
        const right = expression(precedence[op] + (op === '**' ? 0 : 1));
        if (precedence[op] === 4) {
          if (left[0] === 'compare') left[2].push([op,right]);
          else left = ['compare',left,[[op,right]]];
        } else left = ['binary',op,left,right];
      }
    }
    return left;
  }
  const tree = expression();
  if (position !== tokens.length) fail();
  return tree;
}
function pyLookup(state, name) {
  for (let level = state; level; level = Object.getPrototypeOf(level)) {
    if (own(level,name)) return level[name];
  }
  throw new ReferenceError(name + ' tanımlanmadı');
}
const pyNumber = value => {
  if (typeof value === 'number' || typeof value === 'boolean') return Number(value);
  throw new Error('Sayısal değer bekleniyor.');
};
function pyIndex(list, index) {
  if (!Number.isSafeInteger(index)) throw new Error('İndeks tam sayı olmalıdır.');
  const i = index < 0 ? list.length + index : index;
  if (i < 0 || i >= list.length) throw new Error('Dizi veya metin sınırı aşıldı.');
  return i;
}
function pyEqual(a,b) {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((value,i) => pyEqual(value,b[i]));
  if (['boolean','number'].includes(typeof a) && ['boolean','number'].includes(typeof b)) return Number(a) === Number(b);
  return a === b;
}
function pyCompare(op,a,b) {
  if (op === '==' || op === '!=') return pyEqual(a,b) === (op === '==');
  if (op === 'in' || op === 'not in') {
    if (typeof b === 'string' && typeof a === 'string') return b.includes(a) === (op === 'in');
    if (Array.isArray(b)) return b.some(value => pyEqual(a,value)) === (op === 'in');
    throw new Error('Üyelik işlemi dizi veya metin gerektirir.');
  }
  if (typeof a !== 'string' || typeof b !== 'string') { a = pyNumber(a); b = pyNumber(b); }
  return op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : a >= b;
}
function pyArithmetic(op,a,b) {
  if (op === '+' && typeof a === 'string' && typeof b === 'string') return a + b;
  if (op === '+' && Array.isArray(a) && Array.isArray(b)) return a.concat(b);
  if (op === '*' && (typeof b === 'string' || Array.isArray(b))) [a,b] = [b,a];
  if (op === '*' && (typeof a === 'string' || Array.isArray(a))) {
    if (!Number.isSafeInteger(b) || Math.max(0,b) * a.length > 100000) throw new Error('Tekrar sayısı desteklenen aralığın dışında.');
    if (typeof a === 'string') return a.repeat(Math.max(0,b));
    if (!a.length || b <= 0) return [];
    return Array.from({length:b*a.length},(_,index) => a[index%a.length]);
  }
  a = pyNumber(a); b = pyNumber(b);
  if (['/','//','%'].includes(op) && !b) throw new Error('Sıfıra bölünemez.');
  if (op === '%') return ((a % b) + b) % b;
  if (op === '//') return Math.floor(a / b);
  const result = op === '+' ? a+b : op === '-' ? a-b : op === '*' ? a*b : op === '/' ? a/b : a**b;
  if (!Number.isFinite(result)) throw new Error('Sayısal sonuç desteklenen aralığın dışında.');
  return result;
}
async function pyEvaluate(tree,state,modules) {
  const [kind,a,b,c] = tree;
  const get = node => pyEvaluate(node,state,modules);
  async function values(items) {
    const result = [];
    for (const node of items) result.push(await get(node));
    return result;
  }
  if (kind === 'value') return a;
  if (kind === 'name') return pyLookup(state,a);
  if (kind === 'list') return values(a);
  if (kind === 'unary') {
    const value = await get(b);
    return a === 'not' ? !truth(value) : a === '-' ? -pyNumber(value) : pyNumber(value);
  }
  if (kind === 'binary') {
    const left = await get(b);
    if (a === 'and') return truth(left) ? get(c) : left;
    if (a === 'or') return truth(left) ? left : get(c);
    return pyArithmetic(a,left,await get(c));
  }
  if (kind === 'compare') {
    let left = await get(a);
    for (const [op,node] of b) {
      const right = await get(node);
      if (!pyCompare(op,left,right)) return false;
      left = right;
    }
    return true;
  }
  if (kind === 'index' || kind === 'slice') {
    const value = await get(a);
    const list = typeof value === 'string' ? Array.from(value) : value;
    if (!Array.isArray(list)) throw new Error('Dizi veya metin bekleniyor.');
    if (kind === 'index') return list[pyIndex(list,await get(b))];
    const start = b ? await get(b) : 0, end = c ? await get(c) : list.length;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) throw new Error('Dilim sınırları tam sayı olmalıdır.');
    const result = list.slice(start,end);
    return typeof value === 'string' ? result.join('') : result;
  }
  if (kind === 'attr') {
    const object = await get(a);
    if (!Object.values(modules).includes(object) || !own(object,b)) throw new Error('Bu kütüphane özelliği desteklenmiyor.');
    return object[b];
  }
  if (kind === 'call') {
    const fn = await get(a);
    if (typeof fn !== 'function') throw new Error('İşlev bekleniyor.');
    return fn(...await values(b));
  }
}
let uid=0,prog=[],funcs=[],running=false,stopF=false,steps=0,menu=null;
const $=id=>document.getElementById(id),div=c=>{const d=document.createElement('div');d.className=c;return d};
const DEF={brk:{},cnt:{},cm:{tx:''},imp:{m:'random'},arr:{v:'a',m:'list',s:'5',e:'1, 2, 3'},push:{v:'a',e:''},call:{e:''},ret:{e:''},in:{v:'x',ty:'int',p:''},out:{e:'',nl:'1'},set:{v:'x',e:''},if:{c:'',a:[],b:[],el:[]},wh:{c:'',body:[]},for:{v:'i',s:'1',e:'10',m:'r',body:[]}};
const mk=(t,o)=>Object.assign({t,id:++uid},JSON.parse(JSON.stringify(DEF[t])),o||{});
const TYPES=[['in','Girdi (Oku)'],['out','Çıktı (Yaz)'],['set','Atama'],['if','Koşul (Eğer)'],['wh','Döngü (while)'],['for','Döngü (for)'],['arr','Dizi oluştur'],['push','Diziye ekle'],['call','Fonksiyon çağır'],['ret','Döndür (return)'],['imp','Kütüphane ekle (import)'],['brk','Döngüden çık (break)'],['cnt','Sonraki tur (continue)'],['cm','Yorum']];
/* ---- Python üretimi ---- */
const inputPrompt = b => (b.p?.trim() || (b.v||'x')+' =') + ' ';
function pyBody(l,n){const code=gen(l,n);return l.some(b=>b.t!=='cm')?code:[...code,'    '.repeat(n)+'pass']}
function gen(l,n){const p='    '.repeat(n),s=[],body=x=>pyBody(x,n+1);
for(const b of l){const st=s.length;
if(b.t=='in'){const v=b.v||'x',f=b.ty==='str'?'':b.ty,prompt='input('+JSON.stringify(inputPrompt(b))+')';s.push(p+v+' = '+(f?f+'('+prompt+')':prompt))}
else if(b.t=='out')s.push(`${p}print(${[b.e,b.nl=='0'?'end=""':''].filter(Boolean).join(', ')})`);
else if(b.t=='set')s.push(`${p}${b.v||'x'} = ${b.e}`);
else if(b.t=='if'){s.push(`${p}if ${b.c}:`,...body(b.a));(b.el||[]).forEach(e=>s.push(`${p}elif ${e.c}:`,...body(e.body)));if(b.b.length)s.push(p+'else:',...body(b.b))}
else if(b.t=='wh')s.push(`${p}while ${b.c}:`,...body(b.body));
else if(b.t=='for')s.push(b.m=='d'?`${p}for ${b.v||'x'} in ${b.e}:`:`${p}for ${b.v||'i'} in range(${b.s}, ${b.e} + 1):`,...body(b.body))
else if(b.t=='arr')s.push(`${p}${b.v||'a'} = ${b.m=='list'?'['+b.e+']':'['+b.e+'] * '+b.s}`)
else if(b.t=='push')s.push(`${p}${b.v||'a'}.append(${b.e})`)
else if(b.t=='call')s.push(p+b.e)
else if(b.t=='brk')s.push(p+'break')
else if(b.t=='cnt')s.push(p+'continue')
else if(b.t=='cm')s.push(`${p}# ${b.tx}`)
else if(b.t=='imp')s.push(`${p}import ${b.m}`)
else if(b.t=='ret')s.push(`${p}return ${b.e}`.trimEnd());s[st]+='\u0001'+b.id}
return s}

function upd(){const L=pyAll2();PY=L.join('\n');$('code').innerHTML=L.map(x=>'<span class="ln">'+hl(x)+'</span>').join('');applyLint();
}
/* ---- Çizim ---- */
function inp(b,k,ph,c){const i=document.createElement('input');i.setAttribute('aria-label',ph);i.value=b[k]||'';i.placeholder=ph;i.className=c;i.spellcheck=false;i.autocapitalize='off';i.oninput=()=>{snap(1);b[k]=i.value;upd()};return i}
function sel(b,k,o){const s=document.createElement('select');o.forEach(([v,t])=>{const e=new Option(t,v);s.add(e)});s.value=b[k];s.onchange=()=>{snap();b[k]=s.value;upd()};return s}
function slot(list,i){const s=div('slot'),bt=document.createElement('button');bt.textContent='+';bt.title='Blok ekle';
bt.onclick=ev=>{ev.stopPropagation();closeMenu();const r=bt.getBoundingClientRect(),m=div('menu');
TYPES.forEach(([t,n])=>{const x=document.createElement('button');x.textContent=n;x.onclick=()=>{snap();list.splice(i,0,mk(t));closeMenu();draw()};m.append(x)});if(clip){const x=document.createElement('button');x.textContent='📋 Yapıştır';x.onclick=()=>{snap();list.splice(i,0,cl(clip));closeMenu();draw()};m.append(x)}
document.body.append(m);m.style.left=Math.max(6,Math.min(r.left,innerWidth-m.offsetWidth-6))+'px';m.style.top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-6)+'px';menu=m};
s.append(bt);return s}
function closeMenu(){if(menu){menu.remove();menu=null}}
document.addEventListener('click',closeMenu);
function lst(list){const w=div('lst');for(let i=0;i<=list.length;i++){w.append(slot(list,i));if(i<list.length)w.append(blk(list[i],list,i))}return w}
const MODS={random:{randint:(a,b)=>a+Math.floor(Math.random()*(b-a+1)),randrange:(a,b)=>a+Math.floor(Math.random()*(b-a)),random:Math.random,uniform:(a,b)=>a+Math.random()*(b-a),choice:a=>a[Math.floor(Math.random()*a.length)],shuffle:a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}}},
math:{pi:Math.PI,e:Math.E,sqrt:Math.sqrt,pow:Math.pow,floor:Math.floor,ceil:Math.ceil,sin:Math.sin,cos:Math.cos,log:Math.log,fabs:Math.abs,factorial:n=>{if(!Number.isSafeInteger(n)||n<0||n>170)throw new Error('Faktöriyel 0–170 arasında tam sayı gerektirir.');let r=1;for(let i=2;i<=n;i++)r*=i;return r}},
time:{time:()=>Date.now()/1000,sleep:s=>{if(typeof s!=='number'||!Number.isFinite(s)||s<0||s>60)throw new Error('Bekleme süresi 0–60 saniye arasında olmalıdır.');return new Promise(r=>setTimeout(r,s*1000))}}};
const MH={random:'<li><code>random.randint(a, b)</code>: a ile b arasında (b dahil) rastgele tam sayı</li><li><code>random.random()</code>: 0 ile 1 arası rastgele ondalık sayı</li><li><code>random.uniform(a, b)</code>: a ile b arası ondalık sayı</li><li><code>random.choice(dizi)</code>: diziden rastgele bir eleman</li><li><code>random.shuffle(dizi)</code>: diziyi karıştırır (Fonksiyon çağır bloğu ile)</li>',
math:'<li><code>math.sqrt(x)</code>: karekök</li><li><code>math.pow(x, y)</code>: x’in y. kuvveti</li><li><code>math.floor(x)</code> / <code>math.ceil(x)</code>: aşağı / yukarı yuvarlar</li><li><code>math.fabs(x)</code>: mutlak değer</li><li><code>math.factorial(n)</code>: n faktöriyel</li><li><code>math.pi</code>, <code>math.e</code>: sabitler; <code>math.sin(x)</code>, <code>math.cos(x)</code>, <code>math.log(x)</code></li>',
time:'<li><code>time.sleep(s)</code>: s saniye bekler (Fonksiyon çağır bloğu ile)</li><li><code>time.time()</code>: şimdiki zaman (saniye cinsinden), süre ölçmek için</li>'};
const HELP={
in:'<b>Oku (Girdi)</b>Klavyeden bir değer alır ve değişkene kaydeder. Tür seçimi önemlidir: <code>tam sayı</code> int(), <code>ondalık</code> float(), <code>metin</code> yazı olarak alır.<br>Python: <code>x = int(input("x = "))</code>',
out:'<b>Yaz (Çıktı)</b>Ekrana değer yazar. Metinler tırnak içinde yazılır: <code>"Merhaba"</code>. Virgülle birden fazla değer yazılabilir: <code>"Toplam:", t</code>. ↵ kutusunun işareti kaldırılırsa sonraki çıktı aynı satırda devam eder.<br>Python: <code>print("Toplam:", t)</code>',
set:'<b>Atama</b>Sağdaki ifadenin değerini soldaki değişkene yazar. Örnek: <code>toplam = toplam + i</code>. Dizi elemanı için <code>a[0]</code> yazılabilir. İşleçler: <code>+ - * / // % **</code>',
if:'<b>Eğer (Koşul)</b>Koşul doğruysa Evet kolu, yanlışsa Hayır kolu çalışır. Karşılaştırma: <code>== != &lt; &gt; &lt;= &gt;=</code>; birleştirme: <code>and or not</code>.<br>Python: <code>if x &gt; 5:</code> ... <code>else:</code>',
wh:'<b>Döngü (while)</b>Koşul doğru olduğu sürece (Evet) gövde tekrar eder; koşul yanlış olunca (Hayır) döngüden çıkılır. Koşulu değiştiren bir atama yoksa sonsuz döngü olur!<br>Python: <code>while n &gt; 1:</code>',
for:'<b>Döngü (for)</b>Değişken başlangıçtan bitişe kadar (bitiş dahil) birer birer artarak gövdeyi tekrarlar. <code>for i = 1 → 5</code> gövdeyi 5 kez çalıştırır.<br>Python: <code>for i in range(1, 5 + 1):</code><br>“dizi elemanları” seçilirse dizinin her elemanı sırayla alınır: <code>for x in dizi:</code>',
arr:'<b>Dizi oluştur</b>Birden fazla değeri tek değişkende tutar. Elemanlar virgülle yazılır: <code>4, 9, 2, 7</code>. İlk eleman <code>a[0]</code>’dır, eleman sayısı <code>len(a)</code>.<br>Python: <code>a = [4, 9, 2, 7]</code>',
push:'<b>Diziye ekle</b>Dizinin sonuna yeni bir eleman ekler.<br>Python: <code>a.append(değer)</code>',
call:'<b>Fonksiyon çağır</b>Değer döndürmeyen bir işi çalıştırır, örn. <code>selamla("Ali")</code> ya da <code>time.sleep(1)</code>. Değer döndürenler ifadelerde kullanılır: <code>x = enbuyuk(a)</code>',
ret:'<b>Döndür (return)</b>Fonksiyonu bitirir ve değeri çağıran yere gönderir.<br>Python: <code>return enb</code>',
def:'<b>Fonksiyon</b>Tekrar kullanılabilen bir alt programdır. Adı ve parametreleri (örn. <code>a, b</code>) üste yazın. İçindeki değişkenler fonksiyona özeldir. Sonucu Döndür bloğu ile verin.<br>Python: <code>def ad(a, b):</code>',
cm:'<b>Yorum</b>Programın çalışmasını etkilemeyen açıklama notudur. Python kodunda <code># ...</code> olarak görünür.',
brk:'<b>Döngüden çık (break)</b>İçinde bulunduğu döngüyü hemen bitirir ve döngüden sonraki bloğa geçer.<br>Python: <code>break</code>',
cnt:'<b>Sonraki tur (continue)</b>Döngünün kalan kısmını atlayıp bir sonraki tura geçer.<br>Python: <code>continue</code>',
imp:b=>'<b>Kütüphane ekle (import)</b>Hazır işlevleri kullanmak için önce kütüphane eklenir (programın başında).<br>Python: <code>import '+b.m+'</code><ul>'+MH[b.m]+'</ul>'};
function hbtn(b,k){const h=document.createElement('button');h.className='hq';h.textContent='?';h.title='Yardım';h.setAttribute('aria-label','Blok yardımı');
h.onclick=ev=>{ev.stopPropagation();closeMenu();const r=h.getBoundingClientRect(),m=div('menu hlp'),t=HELP[k||b.t];m.innerHTML=typeof t=='function'?t(b):t;m.onclick=e=>e.stopPropagation();document.body.append(m);m.style.left=Math.max(6,Math.min(r.left,innerWidth-m.offsetWidth-6))+'px';m.style.top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-6)+'px';menu=m};return h}
function loopG(b,sh){const g=div('lw'),d=div('dw'),lb=div('lb'),l=div('lab');d.append(sh);d.dataset.t=b.t=='wh'?'Hayır':'Bitti';l.textContent='Evet';lb.append(l,lst(b.body));
const m=c=>div(c);g.append(m('hz'),m('hb'),m('hx'),m('vl r1'),m('vl r2'),m('vl l1'),m('vl l2'),d,lb);return g}
function blk(b,list,i){const w=div('blk'),x=div('ctl'),sh=div('sh');const cb=(t,ti,f)=>{const q=document.createElement('button');q.className='cb';q.textContent=t;q.title=ti;q.onclick=ev=>{ev.stopPropagation();f(q)};x.append(q)};cb('⧉','Kopyala (+ menüsünden yapıştırılır)',q=>{clip=JSON.parse(JSON.stringify(b));q.textContent='✓';setTimeout(()=>q.textContent='⧉',900)});cb('×','Sil',()=>{snap();list.splice(i,1);draw()});
sh.dataset.id=b.id;sh.classList.add('k-'+b.t);const add=(...n)=>n.forEach(e=>sh.append(typeof e=='string'?document.createTextNode(e):e));
if(b.t=='in'){sh.classList.add('io');add('Oku ',inp(b,'v','değişken','s'),sel(b,'ty',[['int','tam sayı'],['float','ondalık'],['str','metin']]),inp(b,'p','mesaj (isteze bağlı)','xl'))}
else if(b.t=='out'){sh.classList.add('io');const ck=document.createElement('input'),lb=document.createElement('label');ck.type='checkbox';ck.className='ck';ck.checked=b.nl!='0';ck.onchange=()=>{snap();b.nl=ck.checked?'1':'0';upd()};lb.title='Alt satıra geç';lb.style.cssText='display:flex;align-items:center;gap:2px;cursor:pointer';lb.append(ck,'↵');add('Yaz ',inp(b,'e','"Merhaba", x','xl'),lb)}
else if(b.t=='set')add(inp(b,'v','değişken veya a[i]','s'),' = ',inp(b,'e','ifade','m'));
else if(b.t=='arr'){sh.classList.add('pr');const mode=sel(b,'m',[['list','Liste'],['repeat','Tekrarla']]);mode.addEventListener('change',draw);add('Dizi ',inp(b,'v','dizi','s'),mode,' = ',...(b.m=='list'?['[ ',inp(b,'e','1, 2, 3','m'),' ]']:['[ ',inp(b,'e','0','s'),' ] × ',inp(b,'s','5','s')]))}
else if(b.t=='push'){sh.classList.add('pr');add(inp(b,'v','dizi','s'),'.append( ',inp(b,'e','değer','m'),' )')}
else if(b.t=='call'){sh.classList.add('pr');add('Çağır ',inp(b,'e','selamla("Ali")','l'))}
else if(b.t=='imp'){add('import ',sel(b,'m',[['random','random (rastgele)'],['math','math (matematik)'],['time','time (zaman)']]))}
else if(b.t=='ret'){sh.classList.add('te');add('Döndür ',inp(b,'e','değer','m'))}
else if(b.t=='brk'){sh.classList.add('te');add('Döngüden çık (break)')}
else if(b.t=='cnt'){sh.classList.add('te');add('Sonraki tur (continue)')}
else if(b.t=='cm'){sh.classList.add('te');add('# ',inp(b,'tx','yorum yazın','l'))}
else if(b.t=='if'){sh.classList.add('dec');add('Eğer ',inp(b,'c','x > 5','m'),' ?')}
else if(b.t=='wh'){sh.classList.add('dec');add('while ',inp(b,'c','x < 10','m'),' ?')}
else{sh.classList.add('lp');b.m=b.m||'r';const fm=sel(b,'m',[['r','aralık'],['d','dizi elemanları']]);fm.onchange=()=>{snap();b.m=fm.value;draw()};add('for ',inp(b,'v',b.m=='d'?'x':'i','s'),b.m=='d'?' in ':' = ',...(b.m=='d'?[inp(b,'e','dizi','m')]:[inp(b,'s','1','s'),' → ',inp(b,'e','n','s')]),fm)}
sh.append(hbtn(b));if(b.t=='wh'||b.t=='for')w.append(x,loopG(b,sh));else w.append(x,sh);
if(b.t=='if'){const br=div('br'),cols=[['Evet',b.a]];(b.el||[]).forEach(e=>cols.push([e,e.body]));cols.push(['Hayır',b.b]);cols.forEach(([n,L])=>{const c=div('col'),l=div('lab');if(typeof n=='string')l.textContent=n;else{l.append('Değilse eğer ',inp(n,'c','x < 0','s'),' ? ');const q=document.createElement('button');q.className='cb';q.textContent='×';q.title='elif sil';q.onclick=()=>{snap();b.el.splice(b.el.indexOf(n),1);draw()};l.append(q)}c.append(l,lst(L));br.append(c)});w.append(br)}
else if(0){const l=div('lab');l.textContent=b.t=='wh'?'Evet ↻ (tekrarla)':'Her tur ↻';const lp=div('loop');lp.append(l,lst(b.body));w.append(lp);
if(b.t=='wh'){const e=div('lab');e.textContent='Hayır ↓ (döngüden çık)';w.append(e)}}
return w}
function draw(){const d=$('dia');d.innerHTML='';const r=div('lst'),t=(n)=>{const s=div('sh te');s.textContent=n;return s};
r.append(t('Başla'),lst(prog),t('Bitir'));d.append(r);
funcs.forEach((f,i)=>{const w=div('fn lst'),h=div('sh lp'),x=document.createElement('button'),e=div('sh te');x.className='btn';x.textContent='Fonksiyonu sil';x.onclick=()=>{snap();funcs.splice(i,1);draw()};
h.append('def ',inp(f,'name','ad','s'),' ( ',inp(f,'params','a, b','m'),' )',hbtn(f,'def'));e.textContent='Bitir';w.append(h,lst(f.body),e,x);d.append(w)});
const a=document.createElement('button');a.className='btn add';a.textContent='+ Fonksiyon ekle';a.onclick=()=>{snap();funcs.push({id:++uid,name:'fonk'+(funcs.length+1),params:'a',body:[]});draw()};d.append(a);upd()}
/* ---- Çalıştırma ---- */
const fmt=v=>{if(v===undefined)throw new Error('Değer yok: dizi sınırı aşılmış ya da fonksiyon değer döndürmemiş.');return v===null?'None':v===true?'True':v===false?'False':Array.isArray(v)?'['+v.map(fmt).join(', ')+']':String(v)};
const H=Object.assign(Object.create(null),{str:fmt,int:v=>typeof v==='string'?pyValue(v,'int'):Math.trunc(pyNumber(v)),float:v=>typeof v==='string'?pyValue(v,'float'):pyNumber(v),abs:Math.abs,round:Math.round,max:Math.max,min:Math.min,len:v=>v.length,sqrt:Math.sqrt,sum:a=>a.reduce((x,y)=>x+y,0),sorted:a=>[...a].sort((x,y)=>x>y?1:x<y?-1:0)});
let scope,G,mainScope,prevV={};
function ev(source){const value=pyEvaluate(pyTree(source),scope,MODS);return Promise.race([value,stopP||value])}
const con=$('con');
let curLine=null;
function out(t,nl){if(T){T.o+=t+(nl?'\n':'');return}if(!curLine){curLine=div('');curLine.style.cssText='min-height:1.5em;white-space:pre-wrap';con.append(curLine)}curLine.textContent+=t;if(nl)curLine=null;con.scrollTop=con.scrollHeight}
function log(t,c){curLine=null;const d=div(c||'');d.textContent=t;con.append(d);con.scrollTop=con.scrollHeight}
function ask(p){const r=ask0(p);return T?r:Promise.race([r,stopP||r])}
function ask0(p){if(T){if(!T.i.length)throw new Error('Test girdisi yetersiz (daha fazla girdi gerekli).');return Promise.resolve(T.i.shift())}curLine=null;return new Promise(res=>{const d=div(''),i=document.createElement('input');i.setAttribute('aria-label',p||'Veri girişi');d.append(p+' ',i);con.append(d);i.focus();
i.onkeydown=e=>{if(e.key=='Enter'){const v=i.value;d.textContent=p+' '+v;res(v)}}})}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function mark(id){document.querySelectorAll('.sh.run,#code .run').forEach(e=>e.classList.remove('run'));const ln=id&&LM[id]!==undefined&&$('code').children[LM[id]];if(ln){ln.classList.add('run');const P=$('code');P.scrollTop=Math.max(0,ln.offsetTop-P.clientHeight/2)}if(id){const e=document.querySelector('[data-id="'+id+'"]');if(e){e.classList.add('run');e.scrollIntoView({block:'nearest',inline:'nearest'})}}}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function showVars(){const v=$('vars'),o=scope?Object.keys(scope):[];if(!o.length){v.innerHTML='<span class="inf">Henüz değişken yok.</span>';return}
let h=scope!==mainScope?'<span class="inf">Fonksiyon içindeki değişkenler</span>':'';h+='<table>';
for(const k of o){let s,c;const v=scope[k];try{s=typeof v=='string'?JSON.stringify(v):fmt(v);c=Array.isArray(v)?v.map((x,j)=>'<span class="cell"><i>'+j+'</i>'+esc(typeof x=='string'?JSON.stringify(x):fmt(x))+'</span>').join(''):esc(s)}catch(e){s='?';c='?'}h+='<tr'+(prevV[k]!==s?' class="chg"':'')+'><td>'+esc(k)+'</td><td>'+c+'</td></tr>';prevV[k]=s}
v.innerHTML=h+'</table>'}
async function tick(id){if(T){if(stopF||++steps>20000)throw new Error(stopF?'Durduruldu.':'Çok fazla adım: sonsuz döngü olabilir!');return}if(stopF)throw new Error('Program durduruldu.');if(++steps>20000)throw new Error('Çok fazla adım: sonsuz döngü olabilir!');mark(id);if(+$('spd').value||steps%50==0)showVars();const d=+$('spd').value;if(d<0){$('nx').disabled=false;await new Promise(r=>stepRes=r);stepRes=null;$('nx').disabled=true;if(stopF)throw new Error('Program durduruldu.')}else if(d)await Promise.race([sleep(d),stopP]);else if(steps%100==0)await sleep(0)}
async function ex(l){for(const b of l){await tick(b.id);
if(b.t=='in'){const raw=await ask(inputPrompt(b).trimEnd());scope[b.v||'x']=b.ty==='str'?raw:pyValue(raw,b.ty)}
else if(b.t=='out')out((await ev('['+b.e+']')).map(fmt).join(' '),b.nl!='0');
else if(b.t=='set'){const val=await ev(b.e),m=b.v.match(/^\s*([\p{L}_][\p{L}\p{N}_]*)\s*\[(.+)\]\s*$/u);if(m){const ar=scope[m[1]],ix=await ev(m[2]);if(!Array.isArray(ar))throw new Error('Dizi bekleniyor.');ar[pyIndex(ar,ix)]=val}else scope[b.v||'x']=val}
else if(b.t=='arr'){scope[b.v||'a']=b.m=='list'?await ev('['+b.e+']'):pyArithmetic('*',[await ev(b.e)],await ev(b.s))}
else if(b.t=='push'){const list=pyLookup(scope,b.v||'a');if(!Array.isArray(list))throw new Error('Dizi bekleniyor.');list.push(await ev(b.e));}
else if(b.t=='call')await ev(b.e);
else if(b.t=='imp'){if(!own(MODS,b.m))throw new Error('Kütüphane desteklenmiyor.');G[b.m]=MODS[b.m]}
else if(b.t=='brk')return{k:'b'};
else if(b.t=='cnt')return{k:'c'};
else if(b.t=='cm'){}
else if(b.t=='ret')return{r:await ev(b.e||'None')};
else if(b.t=='if'){let Lb=null;if(truth(await ev(b.c)))Lb=b.a;else{for(const e of b.el||[])if(truth(await ev(e.c))){Lb=e.body;break}if(!Lb)Lb=b.b}const r=await ex(Lb);if(r)return r}
else if(b.t=='wh'){while(truth(await ev(b.c))){const r=await ex(b.body);if(r){if(r.k=='b')break;if(r.k!='c')return r}await tick(b.id)}}
else{const values=b.m=='d'?await ev(b.e):null;if(b.m=='d'&&!(Array.isArray(values)||typeof values==='string'))throw new Error('Döngü bir dizi veya metin gerektirir.');const ar=typeof values==='string'?Array.from(values):values,s=ar?0:await ev(b.s),e=ar?ar.length-1:await ev(b.e);if(!Number.isSafeInteger(s)||!Number.isSafeInteger(e))throw new Error('Döngü sınırları tam sayı olmalıdır.');for(let i=s;i<=e;i++){scope[b.v||(ar?'x':'i')]=ar?ar[i]:i;const r=await ex(b.body);if(r){if(r.k=='b')break;if(r.k!='c')return r}await tick(b.id)}}}}
$('run').onclick=async()=>{const bt=$('run');if(running){stopF=true;if(abortRun)abortRun();if(stepRes)stepRes();return}
running=true;setLocked(true);stopF=false;steps=0;newStop();init();prevV={};showVars();con.innerHTML='';curLine=null;bt.textContent='■ Durdur';bt.classList.add('stop');
try{if(await ex(prog))throw new Error('Döngü veya dönüş komutu kapsamı dışında.');log('— Program bitti —','inf')}
catch(e){if(e&&e.stopped||stopF){con.querySelectorAll('input').forEach(i=>i.disabled=true);log('— Program durduruldu —','inf')}else{const m=e instanceof ReferenceError?(MODS[e.message.split(' ')[0]]?'Önce "import '+e.message.split(' ')[0]+'" için Kütüphane ekle bloğunu kullanın.':'"'+e.message.split(' ')[0]+'" değişkeni henüz tanımlanmadı.'):e instanceof SyntaxError?'İfade boş ya da yanlış yazılmış.':e.message;log('Hata: '+m,'err')}}
mark(0);showVars();running=false;setLocked(false);bt.textContent='▶ Çalıştır';bt.classList.remove('stop')};
/* ---- Geri al, dosya, uyarı, test ---- */
let undoS=[],redoS=[],lastT=0,clip=null,LW={},LM={},PY='',tests=[],T=null,stepRes=null,zm=1;
let abortRun=null,stopP=null;function newStop(){stopP=new Promise((_,rej)=>{abortRun=()=>rej(Object.assign(new Error('Program durduruldu.'),{stopped:1}))});stopP.catch(()=>{})}
function init(){G=Object.create(H);funcs.forEach(f=>{G[f.name]=async(...a)=>{const sv=scope,sc=Object.create(mainScope);f.params.split(',').map(s=>s.trim()).filter(Boolean).forEach((p,i)=>sc[p]=a[i]);scope=sc;try{const r=await ex(f.body);if(r?.k)throw new Error('Döngü komutu döngü dışında.');return r?r.r:null}finally{scope=sv}}});scope=mainScope=Object.create(G)}
const cl=b=>{const c=JSON.parse(JSON.stringify(b));(function r(x){x.id=++uid;['a','b','body','el'].forEach(k=>Array.isArray(x[k])&&x[k].forEach(r))})(c);return c};
function snap(t){const n=Date.now();if(t&&n-lastT<1500)return;lastT=n;undoS.push(JSON.stringify({prog,funcs,tests}));if(undoS.length>80)undoS.shift();redoS=[]}
function rest(s){const o=JSON.parse(s);prog=o.prog;funcs=o.funcs;tests=o.tests||[];drawT();draw()}
function undo(){if(running||!undoS.length)return;redoS.push(JSON.stringify({prog,funcs,tests}));rest(undoS.pop())}
function redo(){if(running||!redoS.length)return;undoS.push(JSON.stringify({prog,funcs,tests}));rest(redoS.pop())}
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){const k=e.key.toLowerCase();if(k=='z'){e.preventDefault();e.shiftKey?redo():undo()}else if(k=='y'){e.preventDefault();redo()}}});
$('un').onclick=undo;$('re').onclick=redo;
const PYK=new Set(['def','return','if','elif','else','while','for','in','import','break','continue','and','or','not','True','False','pass','None']),PYB=new Set(['print','input','int','float','str','len','range','abs','round','max','min','sum','sorted','append']);
function hl(x){return x.replace(/("[^"]*"|'[^']*')|(#.*)|([\p{L}_][\p{L}\p{N}_]*)|(\d+(?:\.\d+)?)|([&<>])/gu,(m,s,c,id,n,e)=>{if(s)return '<span class="ts">'+esc(s)+'</span>';if(c)return '<span class="tc">'+esc(c)+'</span>';if(id)return PYK.has(id)?'<span class="tk">'+id+'</span>':PYB.has(id)?'<span class="tb">'+id+'</span>':id;if(n)return '<span class="tn">'+n+'</span>';return esc(e)})}
function pyAll2(){const L=[];funcs.forEach(f=>{L.push('def '+(f.name||'f')+'('+f.params+'):');pyBody(f.body,1).forEach(x=>L.push(x));L.push('')});if(prog.length)gen(prog,0).forEach(x=>L.push(x));if(!L.length)L.push('# Henüz blok yok. Diyagramdaki + düğmesine basın.');LM={};return L.map((x,i)=>{const k=x.indexOf('\u0001');if(k<0)return x;LM[x.slice(k+1)]=i;return x.slice(0,k)})}
function dl(name,data,type='text/plain;charset=utf-8'){
 const blob=data instanceof Blob?data:new Blob([data],{type});
 const url=URL.createObjectURL(blob);
 const link=document.createElement('a');link.href=url;link.download=name;
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
$('sv').onclick=()=>dl('akis-diyagrami.json',JSON.stringify({v:1,prog,funcs,tests},null,1),'application/json');
$('dp').onclick=()=>dl('program.py',PY);
$('op').onclick=()=>$('fi').click();
function validateProject(project) {
 const name = /^[\p{L}_][\p{L}\p{N}_]*$/u;
 let count=0;
 const blocks=(list,depth=0)=>{
   if(!Array.isArray(list)||depth>40)throw new Error('Geçersiz blok listesi.');
   return list.map(block=>{
     if(++count>3000||!block||!own(DEF,block.t))throw new Error('Geçersiz blok.');
     const result={...DEF[block.t],t:block.t};
     for(const [key,fallback] of Object.entries(DEF[block.t])){
       if(key==='el'){
         if(block[key]!==undefined&&!Array.isArray(block[key]))throw new Error('Geçersiz elif.');
         result[key]=(block[key]||[]).map(item=>{
           if(!item||typeof item.c!=='string')throw new Error('Geçersiz elif koşulu.');
           return {c:item.c,body:blocks(item.body,depth+1)};
         });
       }else if(Array.isArray(fallback))result[key]=blocks(block[key]??[],depth+1);
       else if(block[key]!==undefined){
         if(typeof block[key]!=='string'||block[key].length>5000)throw new Error('Geçersiz blok değeri.');
         result[key]=block[key];
       }
     }
     if(result.t==='imp'&&!own(MODS,result.m))throw new Error('Geçersiz kütüphane.');
     if(result.t==='in'&&!['int','str','float'].includes(result.ty))throw new Error('Geçersiz girdi türü.');
     return result;
   });
 };
 if(!project||!Array.isArray(project.prog)||(project.v!==undefined&&project.v!==1))throw new Error('Geçersiz proje.');
 const validProg=blocks(project.prog);
 const validFuncs=(project.funcs??[]).map(f=>{
   if(!f||typeof f.name!=='string'||(f.name!==''&&!name.test(f.name))||typeof f.params!=='string'||f.params.length>5000)throw new Error('Geçersiz fonksiyon.');
   return {name:f.name,params:f.params,body:blocks(f.body)};
 });
 const validTests=(project.tests??[]).map(t=>{
   if(!t||typeof t.i!=='string'||typeof t.o!=='string')throw new Error('Geçersiz test.');
   return {i:t.i,o:t.o};
 });
 return {prog:validProg,funcs:validFuncs,tests:validTests};
}
$('fi').onchange=e=>{
 const f=e.target.files[0];e.target.value='';if(!f||running)return;
 const reader=new FileReader();
 reader.onerror=()=>log('Dosya okunamadı.','err');
 reader.onload=()=>{
   if(running)return;
   try{
     const data=validateProject(JSON.parse(reader.result));
     const nextProg=data.prog.map(cl),nextFuncs=data.funcs.map(f=>({...f,id:++uid,body:f.body.map(cl)}));
     snap();prog=nextProg;funcs=nextFuncs;tests=data.tests;drawT();draw();con.textContent='';
   }catch{log('Dosya açılamadı: geçerli bir akış diyagramı dosyası değil.','err')}
 };
 reader.readAsText(f);
};
function cloneDia(){const c=$('dia').cloneNode(true),s=$('dia').querySelectorAll('input,select');c.querySelectorAll('.slot button,.ctl,.hq,.wi,.add,.fn>.btn').forEach(x=>x.remove());c.querySelectorAll('input,select').forEach((x,i)=>{if(x.tagName=='INPUT'){x.setAttribute('value',s[i].value);if(s[i].checked)x.setAttribute('checked','');else x.removeAttribute('checked')}else[...x.options].forEach((o,j)=>j==s[i].selectedIndex?o.setAttribute('selected',''):o.removeAttribute('selected'))});c.querySelectorAll('.run').forEach(x=>x.classList.remove('run'));return c}
$('pg').onclick=async()=>{const c=cloneDia(),css=document.querySelector('style').textContent;try{const W=$('dia').scrollWidth+24,Hh=$('dia').scrollHeight+24,rs=getComputedStyle(document.documentElement);c.style.cssText='overflow:visible;max-height:none';const x='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+Hh+'"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="padding:12px;background:'+rs.getPropertyValue('--bg')+';color:'+rs.getPropertyValue('--fg')+';font:15px system-ui,sans-serif"><style>'+css+'</style>'+new XMLSerializer().serializeToString(c)+'</div></foreignObject></svg>';const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(x)});const cv=document.createElement('canvas');cv.width=W*2;cv.height=Hh*2;const g=cv.getContext('2d');g.scale(2,2);g.drawImage(im,0,0);const b=await new Promise(r=>cv.toBlob(r));if(!b)throw 0;dl('diyagram.png',b)}catch(e){log('PNG oluşturulamadı, diyagram HTML olarak indiriliyor.','err');dl('diyagram.html','<!DOCTYPE html><meta charset="utf-8"><style>'+css+'</style><body style="padding:12px">'+c.outerHTML)}};

const zb=d=>{zm=Math.min(1.6,Math.max(.8,+(zm+d).toFixed(1)));document.querySelector('.wrap').style.zoom=zm};$('zp').onclick=()=>zb(.1);$('zm').onclick=()=>zb(-.1);
$('nx').onclick=()=>stepRes&&stepRes();
function pop(el,html){closeMenu();const r=el.getBoundingClientRect(),m=div('menu hlp');m.innerHTML=html;m.onclick=e=>e.stopPropagation();document.body.append(m);m.style.left=Math.max(6,Math.min(r.left,innerWidth-m.offsetWidth-6))+'px';m.style.top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-6)+'px';menu=m}
function lint(){const W={};try{const add=(b,m)=>(W[b.id]=W[b.id]||[]).push(m),KW=new Set(['True','False','and','or','not',...Object.keys(H)]),FN=new Set(funcs.map(f=>f.name)),imps=new Set(),ids=e=>String(e||'').replace(/"[^"]*"|'[^']*'/g,'""').match(/(?<![\p{L}\p{N}_.])[\p{L}_][\p{L}\p{N}_]*/gu)||[],base=v=>(String(v||'').match(/^\s*([\p{L}_][\p{L}\p{N}_]*)\s*\[/u)||[])[1],tg=(l,s)=>{l.forEach(b=>{if(['in','set','arr','push','for'].includes(b.t))s.add(base(b.v)||String(b.v||'').trim());['a','b','body'].forEach(k=>Array.isArray(b[k])&&tg(b[k],s));(b.el||[]).forEach(e=>tg(e.body,s))})},walk=(l,D,U)=>{for(const b of l){const use=(e,k)=>{if(k&&!String(e||'').trim())add(b,k+' alanı boş.');for(const n of ids(e)){if(KW.has(n)||FN.has(n))continue;if(MODS[n]){if(!imps.has(n))add(b,'"'+n+'" için önce Kütüphane ekle (import) bloğu gerekir.');continue}U.add(n);if(!D.has(n))add(b,'"'+n+'" henüz tanımlanmadı.')}},def=n=>{n=String(n||'').trim();if(!n)add(b,'Değişken adı boş.');else if(!D.has(n))D.set(n,b)};
if(b.t=='in')def(b.v);else if(b.t=='out'||b.t=='ret')use(b.e);else if(b.t=='set'){use(b.e,'İfade');if(base(b.v))use(b.v);else def(b.v)}else if(b.t=='arr'){use(b.e);def(b.v)}else if(b.t=='push'){use(b.v);use(b.e,'Değer')}else if(b.t=='call')use(b.e,'İfade');else if(b.t=='imp')imps.add(b.m);
else if(b.t=='if'){use(b.c,'Koşul');walk(b.a,D,U);(b.el||[]).forEach(e=>{use(e.c,'elif koşulu');walk(e.body,D,U)});walk(b.b,D,U)}
else if(b.t=='wh'){use(b.c,'Koşul');walk(b.body,D,U);const cv=ids(b.c).filter(n=>!KW.has(n)&&!FN.has(n)&&!MODS[n]),m=new Set();tg(b.body,m);if(cv.length&&!cv.some(n=>m.has(n)))add(b,'Koşuldaki değişkenler döngü içinde değişmiyor: sonsuz döngü olabilir.')}
else if(b.t=='for'){if(b.m=='d')use(b.e,'Dizi');else{use(b.s,'Başlangıç');use(b.e,'Bitiş')}def(b.v);U.add(String(b.v||'').trim());walk(b.body,D,U)}}},fin=(D,U)=>D.forEach((blk,n)=>{if(blk&&!U.has(n))add(blk,'"'+n+'" tanımlandı ama hiç kullanılmıyor.')});
const D=new Map(),U=new Set();walk(prog,D,U);fin(D,U);funcs.forEach(f=>{const D=new Map(),U=new Set();f.params.split(',').map(s=>s.trim()).filter(Boolean).forEach(p=>{D.set(p,null);U.add(p)});walk(f.body,D,U);fin(D,U)})}catch(e){}return W}
function applyLint(){LW=lint();let n=0;document.querySelectorAll('#dia .sh[data-id]').forEach(el=>{const m=LW[el.dataset.id];let w=el.querySelector('.wi');if(m){if(!w){w=document.createElement('button');w.className='wi';w.textContent='!';el.append(w)}w.onclick=ev=>{ev.stopPropagation();pop(w,'<b>Uyarı</b>'+m.map(esc).join('<br>'))};n++}else if(w)w.remove()});$('wc').textContent=n?'⚠ '+n+' uyarı':''}
function drawT(){const l=$('tl');l.innerHTML='';tests.forEach((t,i)=>{const r=div('tr'),a=document.createElement('textarea'),b=document.createElement('textarea'),s=div('tst'),x=document.createElement('button');a.placeholder='Girdiler (her satıra bir tane)';b.placeholder='Beklenen çıktı';a.value=t.i;b.value=t.o;a.rows=b.rows=2;a.oninput=()=>{t.i=a.value;upd()};b.oninput=()=>{t.o=b.value;upd()};s.id='tt'+i;s.textContent='—';a.setAttribute('aria-label','Test '+(i+1)+' girdileri');b.setAttribute('aria-label','Test '+(i+1)+' beklenen çıktı');x.className='cb';x.textContent='×';x.setAttribute('aria-label','Test '+(i+1)+' sil');x.onclick=()=>{snap();tests.splice(i,1);drawT();upd()};r.append(a,b,s,x);l.append(r)})}
$('ta').onclick=()=>{snap();tests.push({i:'',o:''});drawT();upd()};
function setLocked(locked) {
 for (const element of document.querySelectorAll('header button,header select,#dia button,#dia input,#dia select,#tl button,#tl textarea,#ta,#tr')) {
   if (element.disabled && locked) continue;
   if (locked) { element.dataset.locked='1';element.disabled=true; }
   else if (element.dataset.locked) { element.disabled=false;delete element.dataset.locked; }
 }
}
async function runTests(){if(running||!tests.length)return;running=true;setLocked(true);$('run').disabled=true;stopF=false;newStop();let ok=0;for(let i=0;i<tests.length;i++){const t=tests[i],st=$('tt'+i);T={i:t.i.trim()===''?[]:t.i.replace(/\n+$/,'').split('\n'),o:''};steps=0;init();let msg='';try{if(await ex(prog))throw new Error('Döngü veya dönüş komutu kapsamı dışında.')}catch(e){msg=e instanceof ReferenceError?'"'+e.message.split(' ')[0]+'" tanımlı değil':e.message}const norm=s=>s.replace(/[ \t]+$/gm,'').replace(/\n+$/,''),pass=!msg&&norm(T.o)==norm(t.o);if(pass)ok++;st.className='tst '+(pass?'okk':'bad');st.textContent=pass?'✓ Geçti':msg?'✗ Hata: '+msg:'✗ Kaldı';if(!pass&&!msg){const d=div('got');d.textContent='Çıkan: '+T.o.replace(/\n/g,' ⏎ ');st.append(d)}}T=null;running=false;setLocked(false);$('run').disabled=false;$('tsum').textContent=ok+' / '+tests.length+' test geçti'}
$('tr').onclick=runTests;
const sd=document.querySelector('.side');sd.prepend($('run').closest('.pan'));document.querySelectorAll('.side>.pan').forEach(p=>{if(p.contains($('run')))return;const h=p.firstElementChild,b=document.createElement('button');b.className='mn';b.textContent='—';b.title='Küçült';if(h.tagName=='H2')h.style.display='flex';h.append(b);b.onclick=()=>{p.classList.toggle('min');const m=p.classList.contains('min');b.textContent=m?'+':'—';b.title=m?'Aç':'Küçült'}});
/* ---- Genel ---- */
$('clr').onclick=()=>{snap();prog=[];funcs=[];tests=[];drawT();draw();con.innerHTML=''};
$('cp').onclick=async()=>{const b=$('cp');try{await navigator.clipboard.writeText(PY);b.textContent='Kopyalandı ✓'}catch(e){const r=document.createRange();r.selectNodeContents($('code'));getSelection().removeAllRanges();getSelection().addRange(r);b.textContent='Seçildi, kopyalayın'}setTimeout(()=>b.textContent='Kopyala',1500)};
const makeOutput = e => mk('out',{e});
function lesson(key) {
 if(key==='grade')return {
  prog:[mk('in',{v:'puan'}),mk('if',{c:'puan >= 50',a:[makeOutput('"Geçti"')],b:[makeOutput('"Kaldı"')]})],
  tests:[{i:'49',o:'Kaldı'},{i:'50',o:'Geçti'},{i:'51',o:'Geçti'}],
 };
 if(key==='sum')return {
  prog:[mk('in',{v:'n'}),mk('set',{v:'toplam',e:'0'}),mk('for',{v:'i',s:'1',e:'n',body:[mk('set',{v:'toplam',e:'toplam + i'})]}),makeOutput('toplam')],
  tests:[{i:'0',o:'0'},{i:'5',o:'15'}],
 };
 return {
  prog:[mk('in',{v:'a'}),mk('in',{v:'b'}),mk('if',{c:'a >= b',a:[makeOutput('a')],b:[makeOutput('b')]})],
  tests:[{i:'-4\n-2',o:'-2'},{i:'3\n3',o:'3'}],
 };
}
$('lesson').onchange=()=>{
 const key=$('lesson').value;$('lesson').value='';
 if(!key||running||((prog.length||funcs.length||tests.length)&&!confirm('Ders örneği mevcut diyagramın yerine açılsın mı?')))return;
 snap();({prog,tests}=lesson(key));funcs=[];drawT();draw();con.textContent='';
};
({prog,tests}=lesson('grade'));drawT();draw();

/* PGA köprüsü: diyagram cevabını (proje + Python) üst sayfaya gönderir, kaydedilmiş cevabı geri yükler. */
(function () {
  var sonGonderilen = null, yukleniyor = false;
  // Boş diyagram boş cevaptır; aksi halde "cevaplandı" sayılır.
  function deger() {
    return prog.length || funcs.length ? JSON.stringify({ v: 1, prog: prog, funcs: funcs, py: PY }) : '';
  }
  function gonder() {
    if (yukleniyor) return;
    var v = deger();
    if (v === sonGonderilen) return;
    sonGonderilen = v;
    parent.postMessage({ kind: 'pga-cevap', value: v }, location.origin);
  }
  var ilkUpd = upd;
  upd = function () { ilkUpd(); gonder(); };
  window.addEventListener('message', function (e) {
    if (e.source !== parent || !e.data || e.data.kind !== 'pga-yukle') return;
    // "Aç" düğmesiyle aynı yol: doğrula ve blok id'lerini yeniden ver (yoksa yeni bloklar eski id'lerle çakışır).
    var data = { prog: [], funcs: [] };
    try { data = validateProject(JSON.parse(e.data.value)); } catch (_) { /* boş ya da bozuk kayıt: boş başla */ }
    yukleniyor = true;
    prog = data.prog.map(cl);
    funcs = data.funcs.map(function (f) { return Object.assign({}, f, { id: ++uid, body: f.body.map(cl) }); });
    tests = []; undoS = []; redoS = [];
    drawT(); draw(); upd();
    yukleniyor = false;
    sonGonderilen = deger();  // yüklenen içerik geri yollanmaz; öğrenci değiştirince gönderilir
  });
})();

/* PGA test köprüsü: öğretmenin test durumlarını akış programında çalıştırır (Testler paneliyle aynı mantık). */
window.addEventListener('message', async function (e) {
  if (e.source !== parent || !e.data || e.data.kind !== 'pga-test') return;
  var testler = Array.isArray(e.data.tests) ? e.data.tests : [];
  tests = testler.map(function (t) { return { i: String(t.i || ''), o: String(t.o || '') }; });
  drawT();
  await runTests();
  var sonuc = tests.map(function (t, i) {
    var el = document.getElementById('tt' + i);
    var gecti = !!el && el.classList.contains('okk');
    var got = el && el.querySelector('.got');
    return { gecti: gecti, ayrinti: gecti ? '' : (got ? got.textContent : (el ? el.textContent : '')) };
  });
  parent.postMessage({ kind: 'pga-sonuc', sonuc: sonuc }, location.origin);
});
