/* Boya sơ cấp — Từ vựng. Dữ liệu: data/boya1.js, data/boya2.js. Không phụ thuộc mạng. */
const $=s=>document.querySelector(s), app=$('#app');
const BOOKS=[{id:'boya1',name:'Boya sơ cấp 1',data:window.BOYA1},{id:'boya2',name:'Boya sơ cấp 2',data:window.BOYA2}];
const BOOK=BOOKS.find(b=>b.id===localStorage.getItem('boya_book'))||BOOKS[0];
const sel=$('#book');sel.innerHTML=BOOKS.map(b=>`<option value="${b.id}">${b.name}</option>`).join('');sel.value=BOOK.id;
sel.onchange=()=>{localStorage.setItem('boya_book',sel.value);history.replaceState(null,'','#/');location.reload()};
document.title=BOOK.name+' — Từ vựng';
const DATA=BOOK.data, K=k=>BOOK.id+'_'+k;   // mỗi quyển lưu tiến độ riêng
DATA.forEach(b=>b.words.forEach(w=>w.bai=b.bai));
const ALL=DATA.flatMap(b=>b.words);
const MODES=[['hoc','📖 Học'],['tn','🔤 Hán → nghĩa'],['nghe','🎧 Nghe → chữ Hán'],['py','⌨️ Nghĩa → pinyin'],['han','✍️ Gõ chữ Hán'],['ghep','🧩 Ghép cặp']];
const PRACTICE=['tn','nghe','py','han','ghep'];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/ü/g,'u').replace(/[^a-z]/g,'');
const short=m=>m.split(';')[0].trim();
const store={get(){try{return JSON.parse(localStorage.getItem(K('best'))||'{}')}catch(e){return{}}},
  set(b,m,p){const d=this.get();d[b]=d[b]||{};if(p>(d[b][m]||0))d[b][m]=p;localStorage.setItem(K('best'),JSON.stringify(d))}};

/* ---- Trí nhớ từng từ (hộp Leitner, lặp lại ngắt quãng) ----
   Mỗi từ có: box 0-5, due (ngày ôn kế), ok/bad (số lần đúng/sai). Mọi dạng bài đều ghi vào đây. */
const DAY=864e5, GAP=[0,1,2,4,8,16];           // khoảng cách ngày theo hộp
const today=()=>Math.floor(Date.now()/DAY);
const srs={
  all(){try{return JSON.parse(localStorage.getItem(K('srs'))||'{}')}catch(e){return{}}},
  get(w){return this.all()[w.h]||{box:0,due:0,ok:0,bad:0,seen:0}},
  rec(w,good){const d=this.all(),s=d[w.h]||{box:0,due:0,ok:0,bad:0,seen:0};
    s.seen++;if(good){s.ok++;s.box=Math.min(5,s.box+1)}else{s.bad++;s.box=Math.max(0,s.box-2)}
    s.due=today()+GAP[s.box];d[w.h]=s;localStorage.setItem(K('srs'),JSON.stringify(d));
    const st=JSON.parse(localStorage.getItem(K('days'))||'{}');const t=today();st[t]=(st[t]||0)+1;localStorage.setItem(K('days'),JSON.stringify(st))},
  due(){const d=this.all(),t=today();return ALL.filter(w=>!d[w.h]||d[w.h].due<=t)},
  seenWords(){const d=this.all();return ALL.filter(w=>d[w.h])},
  hard(){const d=this.all();return ALL.filter(w=>d[w.h]&&d[w.h].bad>0&&d[w.h].box<=2).sort((a,b)=>d[b.h].bad-d[a.h].bad)},
  level(w){const s=this.all()[w.h];return s?s.box:-1},
  streak(){const st=JSON.parse(localStorage.getItem(K('days'))||'{}');let n=0,t=today();if(!st[t])t--;while(st[t]){n++;t--}return n}
};
const rec=(w,good)=>srs.rec(w,good);

/* ---- Giọng đọc (Web Speech, zh-CN) ---- */
let VOICE=null;
function pickVoice(){
  const vs=speechSynthesis.getVoices().filter(v=>/^zh/i.test(v.lang));
  const pref=[/Xiaoxiao/i,/Yunxi/i,/Xiaoyi/i,/Google.*(普通话|Chinese)/i,/zh[-_]CN/i];
  for(const p of pref){const v=vs.find(v=>p.test(v.name+' '+v.lang));if(v){VOICE=v;break}}
  VOICE=VOICE||vs[0]||null;
  $('#voiceName').textContent=VOICE?VOICE.name.replace(/Microsoft |Online \(Natural\)/g,'').trim().slice(0,22):'chưa có giọng zh';
}
if('speechSynthesis' in window){speechSynthesis.onvoiceschanged=pickVoice;pickVoice()}
function say(t,rate=.85){
  if(!('speechSynthesis' in window))return;
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);
  u.lang='zh-CN';if(VOICE)u.voice=VOICE;u.rate=rate;speechSynthesis.speak(u);
}
$('#voiceBtn').onclick=()=>say('你好，欢迎学习汉语');
window.say=say;

/* ---- Router ---- */
function route(){
  speechSynthesis&&speechSynthesis.cancel();
  const [,r,n,m]=location.hash.split('/');
  if(r==='b'&&DATA.find(b=>b.bai==n))lesson(+n,m||'hoc');
  else if(r==='on')reviewToday();
  else if(r==='kho')hardWords();
  else if(r==='kt')testSetup();
  else home();
  window.scrollTo(0,0);
}
addEventListener('hashchange',route);

/* ---- Trang chủ ---- */
const bar=p=>`<div class="bar"><i style="width:${p}%"></i></div>`;
function lessonMastery(b){return Math.round(b.words.reduce((s,w)=>s+Math.max(0,srs.level(w)),0)/(b.words.length*5)*100)}
function home(){
  const seen=srs.seenWords().length, master=ALL.filter(w=>srs.level(w)>=4).length,
        dueSet=new Set(srs.due().map(w=>w.h)), dueSeen=srs.seenWords().filter(w=>dueSet.has(w.h)).length, hard=srs.hard().length;
  app.innerHTML=`<h1>Từ vựng ${BOOK.name}</h1>
  <p class="muted">${ALL.length} từ · ${DATA.length} bài. Học theo bài, rồi ôn bằng hệ thống nhớ ngắt quãng: từ sai quay lại sớm, từ đúng nhiều lần thì thưa dần.</p>
  <div class="stats">
    <div><b>${seen}</b><span>từ đã gặp</span></div><div><b>${master}</b><span>đã thuộc (hộp 4-5)</span></div>
    <div><b>${dueSeen}</b><span>đến hạn ôn</span></div><div><b>🔥 ${srs.streak()}</b><span>ngày liên tiếp</span></div></div>
  <div class="grid act">
    <a class="card go" href="#/on"><div class="big">▶ Ôn tập hôm nay</div><div class="muted">Từ đến hạn + từ mới mỗi ngày. Dạng bài tự khó dần theo độ thuộc.</div></a>
    <a class="card" href="#/kt"><div class="big">🎯 Kiểm tra</div><div class="muted">Chọn bài từ–đến, số câu, dạng bài; xem danh sách từ sai.</div></a>
    <a class="card" href="#/kho"><div class="big">🔥 Từ khó (${hard})</div><div class="muted">Các từ hay sai, luyện riêng.</div></a>
  </div>
  <h2 style="margin-top:22px">Các bài</h2>
  <div class="grid">${DATA.map(b=>{const mp=lessonMastery(b);
    return `<a class="card" href="#/b/${b.bai}/hoc"><div class="big">第 ${b.bai} 课</div>
      <div><b>Bài ${b.bai}</b> · ${b.words.length} từ</div>
      <div class="han sm" style="font-size:1.1rem;color:var(--muted)">${esc(b.words.slice(0,6).map(w=>w.h).join(' '))}…</div>
      ${bar(mp)}<div class="prog">Độ thuộc: ${mp}%</div></a>`}).join('')}</div>
  <p style="margin-top:24px"><button class="btn alt" id="ex">⬇ Sao lưu tiến độ</button> <label class="btn alt" style="display:inline-block">⬆ Khôi phục<input type="file" id="im" accept=".json" hidden></label>
  <span class="muted"> Tiến độ lưu trong trình duyệt này; sao lưu để chuyển máy.</span></p>`;
  $('#ex').onclick=()=>{const o={srs:srs.all(),days:JSON.parse(localStorage.getItem(K('days'))||'{}'),best:store.get()};
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:'application/json'}));a.download=K('tien_do.json');a.click()};
  $('#im').onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{try{const o=JSON.parse(t);
    localStorage.setItem(K('srs'),JSON.stringify(o.srs||{}));localStorage.setItem(K('days'),JSON.stringify(o.days||{}));localStorage.setItem(K('best'),JSON.stringify(o.best||{}));home()}catch(x){alert('File không hợp lệ')}})};
}

function lesson(n,mode){
  const b=DATA.find(x=>x.bai==n);
  const tabs=MODES.map(([k,t])=>`<a href="#/b/${n}/${k}" class="${k===mode?'on':''}">${t}</a>`).join('');
  app.innerHTML=`<a href="#/" class="muted">← Danh sách bài</a><h1>Bài ${n} <span class="badge">${b.words.length} từ</span></h1><div class="tabs">${tabs}</div><div id="box"></div>`;
  const box=$('#box');
  if(mode==='ghep')return quizMatch(b.words,box,{key:b.bai,back:`#/b/${n}/hoc`});
  if(mode==='tn'||mode==='nghe'||mode==='py'||mode==='han')
    return runQuiz(box,{key:b.bai,mode,items:shuf(b.words).map(w=>({w,t:mode})),back:`#/b/${n}/hoc`});
  learn(b,box);
}

/* ---- Học: thẻ + bảng ---- */
function learn(b,box){
  let i=0;const W=b.words;
  const lv=w=>{const l=srs.level(w);return l<0?'<span class="muted">mới</span>':'●'.repeat(l)+'○'.repeat(5-l)};
  box.innerHTML=`<div id="fc"></div>
   <div class="nav"><button class="btn alt" id="pv">◀</button><span class="prog" id="ct"></span><button class="btn" id="nx">▶</button></div>
   <h2 style="margin-top:22px">Bảng từ</h2>
   <table><tr><th>Chữ Hán</th><th>Pinyin</th><th>Loại từ · Hán Việt</th><th>Nghĩa</th><th>Độ thuộc</th><th></th></tr>
   ${W.map(w=>`<tr><td class="h">${esc(w.h)}</td><td class="py">${esc(w.p)}</td><td>${esc(w.l)}</td><td>${esc(w.m)}</td><td style="color:var(--P);white-space:nowrap">${lv(w)}</td><td><button class="spk" onclick="say('${w.h}')">🔊</button></td></tr>`).join('')}</table>`;
  const draw=()=>{const w=W[i];
    $('#fc').innerHTML=`<div class="fc" id="card"><div class="in"><div class="f"><div class="han">${esc(w.h)}</div><div class="py">${esc(w.p)}</div></div>
      <div class="b"><div class="muted">${esc(w.l)}</div><h2>${esc(w.m)}</h2><div class="han sm">${esc(w.h)}</div></div></div></div>
      <div style="text-align:center"><button class="spk" id="sp">🔊</button> <span class="muted">Bấm thẻ để lật</span></div>`;
    $('#card').onclick=e=>{if(e.target.id!=='sp')$('#card').classList.toggle('flip')};
    $('#sp').onclick=()=>say(w.h);$('#ct').textContent=`${i+1} / ${W.length}`;};
  $('#pv').onclick=()=>{i=(i-1+W.length)%W.length;draw()};
  $('#nx').onclick=()=>{i=(i+1)%W.length;draw()};
  draw();
}

/* ---- Khung chạy bài: items=[{w,t}] ; t = dạng câu hỏi ---- */
function runQuiz(box,o){
  const items=o.items;let k=0,ok=0;const N=items.length,wrong=[];
  if(!N){box.innerHTML=`<div class="card score"><p>Chưa có từ nào để luyện.</p><a class="btn" style="text-decoration:none;display:inline-block" href="#/">Về trang chủ</a></div>`;return}
  const show=()=>{
    if(k>=N)return end();
    box.innerHTML=`<div class="prog">Câu ${k+1}/${N} · đúng ${ok}</div>${bar(k/N*100)}<div class="q" id="q"></div><div class="nav"><span></span><button class="btn" id="next" disabled>Tiếp ▶</button></div>`;
    const it=items[k];
    Q[it.t](it.w,$('#q'),good=>{rec(it.w,good);if(good)ok++;else wrong.push(it.w);$('#next').disabled=false;$('#next').focus();$('#next').onclick=()=>{k++;show()}});
  };
  const end=()=>{const p=Math.round(ok/N*100);if(o.key!=null)store.set(o.key,o.mode||'mix',p);
    const uw=[...new Map(wrong.map(w=>[w.h,w])).values()];
    box.innerHTML=`<div class="card score"><div class="n">${p}%</div><p>${ok}/${N} câu đúng</p>
      ${uw.length?`<h3>Từ cần ôn lại (${uw.length})</h3><table>${uw.map(w=>`<tr><td class="h">${esc(w.h)}</td><td class="py">${esc(w.p)}</td><td>${esc(w.m)}</td><td><button class="spk" onclick="say('${w.h}')">🔊</button></td></tr>`).join('')}</table>`:'<p>🎉 Không sai từ nào!</p>'}
      <p style="margin-top:14px"><button class="btn" id="again">Làm lại</button> ${uw.length?'<button class="btn alt" id="redo">Luyện lại từ sai</button> ':''}<a class="btn alt" style="text-decoration:none;display:inline-block" href="${o.back||'#/'}">Quay lại</a></p></div>`;
    $('#again').onclick=()=>runQuiz(box,{...o,items:shuf(items)});
    if(uw.length)$('#redo').onclick=()=>runQuiz(box,{...o,key:null,items:shuf(uw).map(w=>({w,t:MIXT[(Math.random()*MIXT.length)|0]}))})};
  show();
}

/* ---- Các dạng câu hỏi (mỗi dạng: Q[t](w, khung, done)) ---- */
function distract(w,cnt,keyFn){
  const pool=shuf(ALL.filter(x=>x.h!==w.h&&norm(x.p)!==norm(w.p)&&keyFn(x)!==keyFn(w)));
  const same=pool.filter(x=>x.bai===w.bai||x.l===w.l), out=[];
  for(const x of [...same,...pool]){if(out.length>=cnt)break;if(!out.some(o=>keyFn(o)===keyFn(x)))out.push(x)}
  return out;
}
function choices(q,w,opts,labelFn,cls,done){
  const list=shuf([w,...opts]);
  q.querySelector('.opts').innerHTML=list.map((o,i)=>`<button class="opt ${cls}" data-i="${i}">${esc(labelFn(o))}</button>`).join('');
  q.querySelectorAll('.opt').forEach(btn=>btn.onclick=()=>{
    const o=list[+btn.dataset.i],good=o===w;
    q.querySelectorAll('.opt').forEach((x,i)=>{x.disabled=true;if(list[i]===w)x.classList.add('ok')});
    if(!good)btn.classList.add('no');
    q.querySelector('.fb').className='fb '+(good?'ok':'no');
    q.querySelector('.fb').innerHTML=(good?'✔ Chính xác! ':'✘ Chưa đúng. ')+`${esc(w.h)} · ${esc(w.p)} · ${esc(w.m)}`;
    done(good);});
}
function typed(w,q,done,promptHtml,ph,isOk){
  q.innerHTML=`<div class="prompt">${promptHtml}</div>
    <input class="ans" id="a" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${ph}">
    <div style="text-align:center;margin-top:10px"><button class="btn" id="ck">Kiểm tra</button> <button class="btn alt" id="skip">Không biết</button></div><div class="fb"></div>`;
  const a=q.querySelector('#a');a.focus();let fin=false;
  const finish=good=>{if(fin)return;fin=true;a.disabled=true;q.querySelector('#ck').disabled=true;q.querySelector('#skip').disabled=true;
    q.querySelector('.fb').className='fb '+(good?'ok':'no');
    q.querySelector('.fb').innerHTML=(good?'✔ Đúng! ':'✘ Đáp án: ')+`<span class="han sm">${esc(w.h)}</span> · ${esc(w.p)} · ${esc(w.m)}`;
    say(w.h);done(good)};
  q.querySelector('#ck').onclick=()=>{if(a.value.trim())finish(isOk(a.value))};
  q.querySelector('#skip').onclick=()=>finish(false);
  a.onkeydown=e=>{if(e.key==='Enter'&&a.value.trim())finish(isOk(a.value))};
}
const Q={
  /* Hán → chọn nghĩa */
  tn(w,q,done){
    q.innerHTML=`<div class="prompt"><div class="han">${esc(w.h)}</div><div class="py">${esc(w.p)}</div><button class="spk" id="s">🔊</button></div><div class="opts"></div><div class="fb"></div>`;
    q.querySelector('#s').onclick=()=>say(w.h);
    choices(q,w,distract(w,3,x=>short(x.m).toLowerCase()),o=>short(o.m),'',done)},
  /* Nghe → chọn chữ Hán */
  nghe(w,q,done){
    q.innerHTML=`<div class="prompt"><p class="muted">Nghe và chọn chữ Hán đúng</p><button class="btn" id="s">🔊 Nghe</button> <button class="btn alt" id="s2">🐢 Chậm</button></div><div class="opts"></div><div class="fb"></div>`;
    q.querySelector('#s').onclick=()=>say(w.h);q.querySelector('#s2').onclick=()=>say(w.h,.5);setTimeout(()=>say(w.h),250);
    choices(q,w,distract(w,3,x=>x.h),o=>o.h,'han2',done)},
  /* Nghĩa → chọn chữ Hán */
  nm(w,q,done){
    q.innerHTML=`<div class="prompt"><span class="badge">${esc(w.l)}</span><h2>${esc(short(w.m))}</h2><p class="muted">Chọn chữ Hán đúng</p></div><div class="opts"></div><div class="fb"></div>`;
    choices(q,w,distract(w,3,x=>x.h),o=>o.h,'han2',done)},
  /* Nghĩa → gõ pinyin */
  py(w,q,done){typed(w,q,done,`<span class="badge">${esc(w.l)}</span><h2>${esc(w.m)}</h2><p class="muted">Gõ pinyin (không cần dấu thanh)</p>`,'pinyin…',v=>norm(v)===norm(w.p))},
  /* Hán → gõ pinyin */
  hp(w,q,done){typed(w,q,done,`<div class="han">${esc(w.h)}</div><button class="spk" id="s">🔊</button><p class="muted">Gõ pinyin của chữ này</p>`,'pinyin…',v=>norm(v)===norm(w.p));q.querySelector('#s').onclick=()=>say(w.h)},
  /* Nghĩa + pinyin → gõ chữ Hán (như cột "Chữ Hán tự gõ" trong Excel) */
  han(w,q,done){
    const n=[...w.h].length;
    typed(w,q,done,`<span class="badge">${esc(w.l)}</span><h2>${esc(w.m)}</h2><div class="py">${esc(w.p)} · ${n} chữ</div><button class="spk" id="s">🔊</button><p class="muted">Gõ chữ Hán (bật bộ gõ tiếng Trung)</p>`,'汉字…',v=>v.trim()===w.h);
    q.querySelector('#s').onclick=()=>say(w.h)},
  /* Nghe → gõ pinyin */
  ng(w,q,done){typed(w,q,done,`<p class="muted">Nghe và gõ pinyin</p><button class="btn" id="s">🔊 Nghe</button> <button class="btn alt" id="s2">🐢 Chậm</button>`,'pinyin…',v=>norm(v)===norm(w.p));
    q.querySelector('#s').onclick=()=>say(w.h);q.querySelector('#s2').onclick=()=>say(w.h,.5);setTimeout(()=>say(w.h),250)}
};
const MIXT=['tn','nghe','nm','hp','py','han','ng'];
/* dạng câu theo độ thuộc: hộp thấp = nhận biết; hộp cao = tự gõ */
const TBY=[['tn','nghe'],['tn','nm','nghe'],['nm','hp','nghe'],['hp','py','ng'],['py','han','ng'],['han','py','ng']];
const pickT=w=>{const l=Math.max(0,srs.level(w));const a=TBY[l];return a[(Math.random()*a.length)|0]};

/* ---- Ôn tập hôm nay ---- */
function reviewToday(){
  const d=srs.all(),t=today();
  const overdue=srs.seenWords().filter(w=>d[w.h].due<=t).sort((a,b)=>d[a.h].due-d[b.h].due||d[a.h].box-d[b.h].box);
  const fresh=ALL.filter(w=>!d[w.h]).slice(0,10);   // từ mới: theo thứ tự bài, 10 từ/lượt
  const items=[...overdue.slice(0,25),...fresh].slice(0,30);
  app.innerHTML=`<a href="#/" class="muted">← Trang chủ</a><h1>Ôn tập hôm nay</h1>
   <p class="muted">${overdue.length} từ đến hạn${fresh.length?` · ${fresh.length} từ mới (chưa gặp)`:''}. Từ mới nên xem thẻ từ trước ở phần "Các bài".</p><div id="box"></div>`;
  runQuiz($('#box'),{key:null,items:shuf(items).map(w=>({w,t:pickT(w)})),back:'#/'});
}
function hardWords(){
  const hw=srs.hard().slice(0,20);
  app.innerHTML=`<a href="#/" class="muted">← Trang chủ</a><h1>🔥 Từ khó</h1><p class="muted">${hw.length} từ bạn hay sai và chưa vững.</p><div id="box"></div>`;
  runQuiz($('#box'),{key:null,items:shuf(hw).map(w=>({w,t:MIXT[(Math.random()*MIXT.length)|0]})),back:'#/'});
}

/* ---- Kiểm tra tổng hợp ---- */
function testSetup(){
  const opts=DATA.map(b=>`<option>${b.bai}</option>`).join('');
  app.innerHTML=`<a href="#/" class="muted">← Trang chủ</a><h1>🎯 Kiểm tra</h1>
  <div class="card" style="display:grid;gap:12px;max-width:460px">
   <label>Từ bài <select id="f">${opts}</select> đến bài <select id="t">${opts}</select></label>
   <label>Số câu <select id="n"><option>10</option><option selected>20</option><option>30</option><option>50</option></select></label>
   <label>Dạng bài <select id="k"><option value="mix">Trộn tất cả</option><option value="rec">Nhận biết (chọn đáp án)</option><option value="gen">Tự gõ (pinyin / chữ Hán)</option></select></label>
   <button class="btn" id="go">Bắt đầu</button></div><div id="box" style="margin-top:14px"></div>`;
  $('#t').value=DATA[DATA.length-1].bai;
  $('#go').onclick=()=>{let f=+$('#f').value,t=+$('#t').value;if(f>t)[f,t]=[t,f];
    const pool=shuf(ALL.filter(w=>w.bai>=f&&w.bai<=t)).slice(0,+$('#n').value);
    const types={mix:MIXT,rec:['tn','nghe','nm'],gen:['hp','py','han','ng']}[$('#k').value];
    runQuiz($('#box'),{key:null,items:pool.map(w=>({w,t:types[(Math.random()*types.length)|0]})),back:'#/kt'})};
}

/* ---- Ghép cặp: Hán ↔ nghĩa, mỗi lượt 6 cặp ---- */
function quizMatch(words,box,o){
  const rounds=[];const sh=shuf(words);for(let i=0;i<sh.length;i+=6)rounds.push(sh.slice(i,i+6));
  if(rounds.length>1&&rounds[rounds.length-1].length<3){const l=rounds.pop();rounds[rounds.length-1].push(...l)}
  let r=0,mistakes=0;const total=words.length,bad=new Set();
  const play=()=>{
    const R=rounds[r];let sel=null,left=R.length;
    const L=shuf(R),M=shuf(R);
    box.innerHTML=`<div class="prog">Lượt ${r+1}/${rounds.length} · chọn một chữ Hán rồi chọn nghĩa tương ứng</div>
      <div class="match"><div>${L.map((w,i)=>`<button class="m han2" style="width:100%;margin-bottom:8px" data-s="l" data-i="${i}">${esc(w.h)}</button>`).join('')}</div>
      <div>${M.map((w,i)=>`<button class="m" style="width:100%;margin-bottom:8px" data-s="r" data-i="${i}">${esc(short(w.m))}</button>`).join('')}</div></div>`;
    box.querySelectorAll('.m').forEach(el=>el.onclick=()=>{
      if(el.classList.contains('done'))return;
      if(el.dataset.s==='l'){box.querySelectorAll('.m[data-s=l]').forEach(x=>x.classList.remove('sel'));sel=el;el.classList.add('sel');say(L[+el.dataset.i].h);return}
      if(!sel)return;
      const w=L[+sel.dataset.i],m=M[+el.dataset.i];
      if(w===m){rec(w,!bad.has(w.h));sel.classList.remove('sel');sel.classList.add('done');el.classList.add('done');sel=null;
        if(--left===0){r++;setTimeout(()=>r<rounds.length?play():finish(),500)}}
      else{mistakes++;bad.add(w.h);el.classList.add('bad');setTimeout(()=>el.classList.remove('bad'),500)}
    });
  };
  const finish=()=>{const p=Math.max(0,Math.round(total/(total+mistakes)*100));store.set(o.key,'ghep',p);
    box.innerHTML=`<div class="card score"><div class="n">${p}%</div><p>${mistakes} lần ghép sai</p><button class="btn" id="again">Làm lại</button></div>`;
    $('#again').onclick=()=>quizMatch(words,box,o)};
  play();
}
route();
