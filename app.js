'use strict';
const $ = id=>document.getElementById(id), all = q=>[...document.querySelectorAll(q)];
const avatars=/* AVATARS */ [];
const avatarHTML=i=>Number.isInteger(i)&&avatars[i-1]?'<img class="face" alt="" src="'+avatars[i-1][1]+'">':'';
const icons={
 pencil:'M15 5l4 4M4 16L16.5 3.5a2.83 2.83 0 0 1 4 4L8 20l-5 1z',
 pen:'M4 15L16.5 2.5a1.5 1.5 0 0 1 2 0l3 3a1.5 1.5 0 0 1 0 2L9 20l-6 1zM14 5l5 5M4 15l5 5M14 21h7',
 folder:'M3 18V6a2 2 0 0 1 2-2h5l2.5 3H19a2 2 0 0 1 2 2v1M3 18l2-6a2 2 0 0 1 2-1.5h14a1 1 0 0 1 1 1.4l-2 6.7a2 2 0 0 1-2 1.4H5a2 2 0 0 1-2-2Z',
 share:'M12 15V3M7 8l5-5 5 5M5 11H3v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8h-2',
 film:'M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2zM7 3v18M17 3v18M3 8h4m10 0h4M3 16h4m10 0h4M3 12h18',
 circle:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0',
 rect:'M3 4h18v16H3z',arrow:'M4 20L20 4M8 4h12v12',undo:'M9 5L3 11l6 6M4 11h10q7 0 7 8',
 pin:'M14 3l7 7M15 4L7 9l-3 .5 10.5 10.5.5-3 5-8M9 15l-6 6',
 volume:'M11 4L6 9H3v6h3l5 5zM15 9q3 3 0 6M18 5q7 7 0 14',
 muted:'M11 4L6 9H3v6h3l5 5zM16 9l6 6m0-6-6 6',
 prev:'M5 5v14M19 5L8 12l11 7z',next:'M19 5v14M5 5l11 7-11 7z',
 play:'M6.5 4.3q0-1.9 1.7-1l12.1 7.6q1.6 1.1 0 2.2L8.2 20.7q-1.7.9-1.7-1z',pause:'M6 4h4v16H6zM15 4h4v16h-4z',
 full:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',small:'M8 4v5H3m18 0h-5V4m0 16v-5h5m-18 0h5v5',
 keyboard:'M3 5h18q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V6q0-1 1-1zM6 9h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M6 12h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M9 15.5h6',
 sort:'M7 3v17m-4-4 4 4 4-4M13 5h8m-8 5h6m-6 5h4',
 flag:'M5 21V4q3-2 7 0t8 0v10q-4 2-8 0t-7 0',
 time:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6.5v6l4 2',
 range:'M7 4H4v16h3M17 4h3v16h-3M8 12h8',
 x:'M6 6l12 12M18 6L6 18',enter:'M20 5v10H4m6-6-6 6 6 6',
 check:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M8 12l3 3 5-6',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 11v5m4-5v5',
 copy:'M9 9h12v12H9zM5 15H3V3h12v2',
 image:'M3 4h18v16H3zM3 17l5-5 4 4 4-5 5 5M14 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 more:'M4 12h.7M11.7 12h.7M19.3 12h.7',down:'M12 3v12m-5-5 5 5 5-5M3 16v4h18v-4',
 loop:'M4 10a8 8 0 1 1 1 6M4 4v6h6M12 8v5l3 1'
};
const icon = name=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${['play','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='play'?.5:1.65}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
$('app').innerHTML=/* markup */;
all('[data-i]').forEach(e=>e.outerHTML=icon(e.dataset.i));
const v=$('video'),ink=$('ink'),txt=$('text'),modal=$('modal'),timeline=$('timeline');
const seed=JSON.parse($('seed').textContent);
const safe=x=>String(x).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const pad=x=>String(x).padStart(2,'0');
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
const minsec=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
let media,url,project,notes=[],draft=null,key='',fps=24,duration=0,title='',current='',filter='all',flagOnly=false,byTime=true;
let tool='circle',color='#ff574d',stroke=null,drawing=false,resume=false,playingTo=null,ready=false,timer,flashTimer,rev=0,stored=false;
function tc(t){
  const seconds=Math.floor(t+0.000001);
  return minsec(seconds)+':'+pad(Math.min(Math.ceil(fps)-1,Math.floor((t-seconds)*fps+.0001)));
}
const timeText=t=>minsec(t)+'.'+String(Math.floor((t%1)*1000+.00001)).padStart(3,'0');
const where=(n,format=tc)=>format(n.t)+(n.end!=null?' – '+format(n.end):'');
const active=()=>notes.find(n=>n.id===current);
const sameFrame=t=>Math.floor(t*fps+.0001)===Math.floor(v.currentTime*fps+.0001);
function toast(message,undo){
  clearTimeout(timer);const el=$('toast');
  el.hidden=false;el.textContent=message;
  if(undo){let b=document.createElement('button');b.textContent='撤销';b.onclick=()=>{el.hidden=true;undo()};el.append(b)}
  timer=setTimeout(()=>el.hidden=true,undo?6500:2800);
}
function flash(name){clearTimeout(flashTimer);$('overlay').hidden=false;$('overlay').innerHTML=icon(name);flashTimer=setTimeout(()=>$('overlay').hidden=true,380)}
function dialog(heading,html){
  closeMore();
  if(!v.paused)v.pause();
  modal.innerHTML=`<div class="row"><h2>${heading}</h2><div class="spacer"></div><button class="close" title="关闭">${icon('x')}</button></div>`+html;
  modal.querySelector('.close').onclick=()=>modal.close();
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
function promptValue(heading,value,desc,confirm,maxLength=60){
  dialog(heading,`<p>${desc}</p><input id="ask" maxlength="${maxLength}" aria-label="${heading}" value="${safe(value)}"><div class="foot"><button class="btn primary" id="ok">确定</button></div>`);
  $('ask').select();$('ok').onclick=()=>{if(confirm($('ask').value.trim())!==false)modal.close();else{$('ask').style.borderColor='#ff886d';$('ask').select()}};
  $('ask').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('ok').click()};
}
function setTitle(t){title=t;$('title').textContent=t;document.title=t+' · 亮帧 Lightframe'}
$('rename').onclick=()=>promptValue('修改片名',title,'这个名称会用于导出的反馈和文件名。',s=>{if(!s)return false;setTitle(s);save()});
function save(){
  if(!key||!ready)return;
  if(draft)draft.text=txt.value;
  const data={title,fps,savedAt:Date.now(),notes:notes.filter(n=>!n.guest||seed.shared),draft:draft&&(draft.text||draft.lines.length||draft.edit||draft.range||draft.end!=null||draft.flag)?draft:null};
  // Never replace edits committed by another tab with a stale auto-save.
  if(localRead(key)!==savedRaw){
    if(stored)toast('另一页有更新。请先导出本页修改，避免覆盖。');
    stored=false;storageLabel();return
  }
  const write=raw=>{localStorage.setItem(key,raw);savedRaw=raw;stored=true};
  try{write(JSON.stringify(data))}
  catch{
    try{write(JSON.stringify(data,(k,x)=>k==='thumb'?undefined:x))}
    catch{if(stored)toast('未能保存更改，请先导出备份');stored=false}
  }
  storageLabel()
}
function rememberPosition(){
 if(!ready||!key)return;
 try{localStorage.setItem(key+':pos',String(v.currentTime))}catch{}
 try{sessionStorage.setItem(key+':view',JSON.stringify({current,t:v.currentTime}))}catch{}
}
window.addEventListener('pagehide',rememberPosition);
document.addEventListener('visibilitychange',()=>{if(document.hidden)rememberPosition()});
window.addEventListener('beforeunload',e=>{if(ready&&!stored&&(notes.length||draft?.text||draft?.lines.length)){e.preventDefault();e.returnValue=''}});
function setReady(on){
  if(!on)closeMore();
  ready=on;document.body.classList.toggle('no-video',!on);$('createLink').hidden=!onlineActive;
  $('projects').hidden=!onlineActive;
  all('#transport button,#transport input,#rename,#more,#createLink,#editor button,#text,#fps').forEach(el=>el.disabled=!on);
  $('createLink').disabled=!onlineActive;
  $('file').disabled=false;timeline.style.pointerEvents=on?'':'none';
}
function fromBase64(s,type){
 const chunks=[];
 for(let i=0;i<s.length;i+=524288){
    let part=s.slice(i,i+524288);
    if(Uint8Array.fromBase64)chunks.push(Uint8Array.fromBase64(part));
    else {let bin=atob(part),arr=new Uint8Array(bin.length);for(let j=0;j<arr.length;j++)arr[j]=bin.charCodeAt(j);chunks.push(arr)}
 }
 return new Blob(chunks,{type});
}
function resetPlayer(){
  waitingFor='';document.body.classList.remove('relink');
  resetCloud();
  rememberPosition();v.pause();setReady(false);rev++;if(url?.startsWith('blob:'))URL.revokeObjectURL(url);url='';
  key='';current='';draft=null;notes=[];txt.value='';filter='all';flagOnly=false;drawing=false;stroke=null;playingTo=null;resume=false;
  ink.classList.remove('drawing');$('draw').setAttribute('aria-pressed','false');$('rates').hidden=true;$('toast').hidden=true;
  $('loader').hidden=false;$('start').hidden=true;$('picture').hidden=true;$('drawing').hidden=true;$('returnTo').hidden=true;
  $('strip').replaceChildren();$('ruler').replaceChildren();$('pins').replaceChildren();$('selection').hidden=true;$('mode').hidden=true;$('saveState').textContent='';
  $('wave').getContext('2d').clearRect(0,0,$('wave').width,$('wave').height);$('head').style.left=0;
  $('now').textContent=$('end').textContent='00:00:00';$('size').textContent='';$('fps').textContent='';$('range').querySelector('span').textContent='选片段';
  list();
}
function loadVideo(blob,config){
  resetPlayer();project=config;media=blob;url=config.remote||URL.createObjectURL(blob);
  sourceState=config.remote?'online':config.cached?'cached':'';
  if(config.remote)v.crossOrigin='anonymous';else v.removeAttribute('crossorigin');
  setTitle(config.title);$('mode').hidden=!config.shared;
  const token=rev;
  v.onloadedmetadata=()=>{
    if(rev!==token)return;
    if(!isFinite(v.duration)||!v.videoWidth||!v.duration){v.onerror();return}
    duration=v.duration;key='review-v2:'+config.key;
    let data={},pos=0;
    savedRaw=localRead(key);
    try{
      data=JSON.parse(savedRaw||'{}');
      if(savedRaw&&!Array.isArray(data?.notes))throw Error();
      pos=Number(localRead(key+':pos')||0)
    }catch{
      const rec=deskRecord(key);if(rec)relink(rec,'本机记录无法读取，原记录已保留。');else fail();
      return
    }
    if(config.restoring||seed.key){
      try{
        const view=JSON.parse(sessionStorage.getItem(key+':view'));
        if(view&&Number.isFinite(view.t)){pos=view.t;current=view.current||''}
      }catch{}
    }
    fps=data.fps||config.fps||25;
    setTitle(data.title||config.title);notes=data.notes||config.notes||[];draft=data.draft||null;
    if(draft)txt.value=draft.text||'';
    $('picture').hidden=false;$('loader').hidden=true;
    $('size').textContent=v.videoWidth.toLocaleString('en-US')+' × '+v.videoHeight.toLocaleString('en-US');
    setReady(true);fpsLabel();layout();list();ui();
    if(savedRaw){stored=true;storageLabel()}else save();
    selectDesk(key);attachCloud();persistVideo(token);
    if(config.shareAfterLoad&&!online&&!modal.open)share(false);
    if(config.restoring)toast('已恢复 '+notes.length.toLocaleString('en-US')+' 条反馈'+(draft?'和未提交的草稿':''));
    if(notes.some(n=>!n.thumb))restoreThumbnails(token);
    if(draft)seek(draft.t);
    else if(pos>0 && pos<=duration)seek(pos);
    else if(config.shared&&notes.length)go([...notes].sort((a,b)=>a.t-b.t)[0].id);
    if(!config.strip)makeStrip(token);
    if(!config.remote&&!config.wave&&media.size<90*1024*1024&&duration<750)makeWave(token);
  };
  v.onerror=()=>{
    if(rev!==token)return;
    if(config.restoring){
      const rec=deskRecord('review-v2:'+config.key)||config.restoring;
      relink(rec,'视频暂时无法播放，请重新选择同一份原片。')
    }else fail()
  };v.src=url;
}
function fail(){
  resetPlayer();$('loader').hidden=true;$('start').hidden=false;
  setTitle('未打开视频');toast('无法播放这个文件，请改用 H.264 编码的 MP4。');
}
function fpsLabel(){
  $('end').textContent=tc(duration);
  $('fps').textContent=(!project.fps&&fps===25?'约 ':'')+Number(fps.toFixed(3))+' fps';
  $('clock').title='跳到指定时间（分:秒:帧）';
}
$('fps').onclick=()=>promptValue('设置帧率',fps.toFixed(3).replace(/\.?0+$/,''),'输入片源每秒帧数，用于逐帧定位。已保存的反馈仍指向原来的时间。',s=>{
  if(!(+s>=1&&+s<=240))return false;fps=+s;project.fps=fps;fpsLabel();list();ui();save()
});
$('open').onclick=()=>online?startReview():$('file').click();
$('start').onclick=()=>$('file').click();
$('file').onchange=e=>{openFile(e.target.files[0]);e.target.value=''};
async function openFile(f){
  if(!f)return;
  if(!f.type.startsWith('video/')&&!/\.(mov|m4v|mp4|webm)$/i.test(f.name)){toast('请拖入视频文件');return}
  if(!canSwitch())return;
  const token=rev,ticket=++attempt;
  const sample=await new Blob([f.slice(0,65536),f.slice(-65536)]).arrayBuffer();
  let hash=2166136261;for(let b of new Uint8Array(sample))hash=Math.imul(hash^b,16777619);
  let rate=await readRate(f).catch(()=>0);
  if(token!==rev||ticket!==attempt)return;
  const chosen='review-v2:file-'+f.size+'-'+(hash>>>0);
  if(waitingFor&&chosen!==waitingFor&&!confirm('这份视频和之前的原片不同。将单独打开，原反馈仍保留在「我的项目」。继续吗？'))return;
  loadVideo(f,{localImport:true,title:f.name.replace(/\.[^.]+$/,''),key:'file-'+f.size+'-'+(hash>>>0),fps:rate,mime:f.type||'video/mp4'});
  if(!rate)toast('暂按 25 fps 定位，点击左下角帧率可修改');
}
document.addEventListener('dragover',e=>{e.preventDefault();if(!modal.open&&e.dataTransfer.types.includes('Files'))$('drop').hidden=false});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true});
document.addEventListener('drop',e=>{e.preventDefault();$('drop').hidden=true;if(!modal.open)openFile(e.dataTransfer.files[0])});
// Read MP4/MOV timing from the video track's time-to-sample table, without loading the entire clip.
async function readRate(f){
  const read=async (start,n)=>new DataView(await f.slice(start,start+n).arrayBuffer());
  const tag=(view,i)=>String.fromCharCode(...new Uint8Array(view.buffer,i,4));
  async function boxes([lo,hi],name){
    let found=[];
    for(let i=lo,k=0;i+8<=hi&&k<512;k++){
      const d=await read(i,16);let size=d.getUint32(0),offset=8;
      if(size===1){size=Number(d.getBigUint64(8));offset=16}
      if(size<offset||i+size>hi)break;
      if(tag(d,4)===name)found.push([i+offset,i+size]);i+=size;
    }return found;
  }
  const one=async(box,n)=>(await boxes(box,n))[0];
  for(const track of await boxes(await one([0,f.size],'moov'),'trak')){
    const mdia=await one(track,'mdia');
    if(tag(await read((await one(mdia,'hdlr'))[0],12),8)!=='vide')continue;
    let md=await read((await one(mdia,'mdhd'))[0],32),scale=md.getUint32(md.getUint8(0)?20:12);
    const table=await one(await one(await one(mdia,'minf'),'stbl'),'stts');
    const d=await read(table[0],16);
    if(d.getUint32(4)!==1)return 0;
    const rate=scale/d.getUint32(12);return rate>=1&&rate<=240?rate:0;
  }return 0;
}

function paintWave(){
  const a=project.wave,c=$('wave'),wrap=$('tracks');
  wrap.style.gridTemplateRows=a?.length?'2fr 1fr':'1fr';c.hidden=!a?.length||document.body.classList.contains('cinema');
  if(c.hidden||!c.clientWidth)return;
  const w=c.width=c.clientWidth*2,h=c.height=c.clientHeight*2,ctx=c.getContext('2d');
  ctx.fillStyle='#889c9b';
  for(let i=0;i<w;i+=4){
    let val=0;for(let j=Math.floor(i/w*a.length);j<Math.ceil((i+4)/w*a.length);j++)val=Math.max(val,a[j]||0);
    let bar=Math.min(h-3,Math.max(2,Math.round(val*h/235)));ctx.fillRect(i,(h-bar)/2,2.6,bar);
  }
}
function layout(){
 if(!ready)return;
 const w=$('stage').clientWidth,h=$('stage').clientHeight,r=v.videoWidth/v.videoHeight;
 const width=Math.min(w,h*r);
 $('picture').style.width=width+'px';$('picture').style.height=width/r+'px';
 ink.width=Math.round(width*2);ink.height=Math.round(width/r*2);paint();
 const tw=timeline.clientWidth,th=$('tracks').clientHeight;
 paintWave();
 const count=Math.max(4,Math.min(24,Math.round(tw/($('strip').clientHeight*1.77||80))));
 if(project.strip){
   $('strip').innerHTML=Array.from({length:count},(_,i)=>`<div style="background-size:2400% 100%;background-position:${Math.floor((i+.5)/count*24)/23*100}% center"></div>`).join('');
   for(const el of $('strip').children)el.style.backgroundImage='url('+project.strip+')';
   $('hover').firstElementChild.style.backgroundImage='url('+project.strip+')';
 }
 const segs=clamp(Math.floor(tw/107),3,12);
 const step=[.1,.2,.5,1,2,5,10,15,20,30,45,60,90,120,180,300,600,900,1800,3600].find(s=>duration/s<=segs)||duration/6;
 let html='';
 for(let i=0;i*step/10<duration;i++){
   const t=i*step/10,x=t/duration*100;
   html+=`<s class="${i%10===0?'major':''}" style="left:${x}%"></s>`;
   if(i%10===0&&tw*(1-x/100)>68)html+=`<span style="left:${x}%;transform:translateX(${i?'-50%':'0'})">${step<1?timeText(t):minsec(t)}</span>`;
 }
 $('ruler').innerHTML=html+'<span style="right:0">'+minsec(duration)+'</span>';
 timeline.setAttribute('aria-valuemax',duration);
}
new ResizeObserver(layout).observe($('stage'));
new ResizeObserver(layout).observe(timeline);
function once(el,event){
  return new Promise((resolve,reject)=>{
    const finish=e=>{clearTimeout(timeout);el.removeEventListener(event,finish);el.removeEventListener('error',finish);e?.type===event?resolve():reject(Error('无法读取画面'))};
    let timeout=setTimeout(finish,9000);el.addEventListener(event,finish);el.addEventListener('error',finish);
  });
}
async function decoder(){
 const clip=document.createElement('video');clip.muted=true;clip.preload='auto';clip.playsInline=true;
 if(project.remote)clip.crossOrigin='anonymous';
 const loaded=once(clip,'loadeddata');clip.src=url;await loaded;return clip;
}
function release(clip){if(clip){clip.removeAttribute('src');clip.load()}}
async function readFrame(clip,t){
 const target=clamp(t,0,Math.max(0,clip.duration-.0001));
 if(Math.abs(clip.currentTime-target)<.00001&&clip.readyState>=2)return;
 const done=once(clip,'seeked');clip.currentTime=target;await done;
}
async function makeStrip(token){
 let clip;
 try{
   clip=await decoder();const sheet=document.createElement('canvas');sheet.width=24*192;sheet.height=108;
   const ctx=sheet.getContext('2d'),w=clip.videoWidth,h=clip.videoHeight,cw=Math.min(w,h*16/9),ch=cw*9/16;
   for(let i=0;i<24;i++){
     if(token!==rev)return;await readFrame(clip,(i+.5)/24*duration);
     ctx.drawImage(clip,(w-cw)/2,(h-ch)/2,cw,ch,i*192,0,192,108);
   }
   if(token===rev){project.strip=sheet.toDataURL('image/jpeg',.8);layout()}
 }catch{}finally{release(clip)}
}
async function makeWave(token){
 try{
  const ctx=new OfflineAudioContext(1,1,8000),a=(await ctx.decodeAudioData(await media.arrayBuffer())).getChannelData(0);
  if(token!==rev)return;let wave=[],n=a.length/2400;
  for(let i=0;i<2400;i++){let peak=0;for(let j=Math.floor(i*n);j<Math.floor((i+1)*n);j++)peak=Math.max(peak,Math.abs(a[j]));wave.push(Math.round(Math.pow(peak,.68)*255))}
  project.wave=wave;layout();
 }catch{}
}
function seek(t){
  if(!ready)return;
  if(drawing)drawMode(false);
  v.pause();playingTo=null;
  v.currentTime=clamp(t,0,Math.max(0,duration-.0005));
  ui();
}
function moveFrame(n){
 if(!ready)return;
 const frame=Math.floor(v.currentTime*fps+.0001)+n;
 seek((frame+.001)/fps);
}
function toggle(){
  if(!ready)return;
  if(drawing)drawMode(false);
  txt.blur();resume=false;
  if(v.paused){playingTo=null;v.play().catch(()=>{});flash('play')}
  else{v.pause();flash('pause')}
}
function tick(){
 if(!ready)return;
 if(playingTo!==null&&v.currentTime>=playingTo){seek(playingTo);return}
 const frac=clamp(v.currentTime/duration,0,1);
 $('now').textContent=tc(v.currentTime);
 $('head').style.left=frac*100+'%';
 timeline.setAttribute('aria-valuenow',v.currentTime.toFixed(3));
 timeline.setAttribute('aria-valuetext',tc(v.currentTime));
 stamp();
}
function animate(){
 whileFrame=0;if(v.paused)return;tick();if(!v.paused)whileFrame=requestAnimationFrame(animate);
}
let whileFrame=0;
v.onplay=()=>{$('play').innerHTML=icon('pause');if(!whileFrame)animate();paint()};
v.onpause=()=>{$('play').innerHTML=icon('play');if(ready){tick();paint();rememberPosition()}};
v.onseeked=()=>{if(ready){tick();paint();rememberPosition()}};v.ontimeupdate=tick;
$('play').onclick=toggle;$('prev').onclick=()=>moveFrame(-1);$('next').onclick=()=>moveFrame(1);
$('mute').onclick=()=>{v.muted=!v.muted;if(!v.muted&&!v.volume)v.volume=.7};
$('volume').oninput=e=>{v.volume=Number(e.target.value)/100;v.muted=!v.volume};
v.onvolumechange=()=>{let n=v.muted?0:Math.round(v.volume*100);$('volume').value=n;$('volume').style.setProperty('--level',n+'%');$('mute').innerHTML=icon(n?'volume':'muted')};
$('clock').onclick=()=>promptValue('跳到指定时间',tc(v.currentTime),'格式为「分:秒:帧」，也可以输入「分:秒」或总秒数。',s=>{
 const a=s.replaceAll('：',':').split(':');if(a.length>3||!a.every(x=>/^\d+(\.\d+)?$/.test(x)))return false;
 const [m,sec,frames=0]=a.map(Number);
 if(frames>=fps||(a.length>1&&sec>=60))return false;
 const t=a.length===1?m:m*60+sec+frames/fps;if(t>duration)return false;seek(t);return true;
});
$('speed').onclick=()=>{
 $('rates').hidden=!$('rates').hidden;
 $('rates').innerHTML=[.25,.5,.75,1,1.25,1.5,1.75,2].map(x=>`<button data-rate="${x}" class="${x===v.playbackRate?'active':''}">${x}×</button>`).join('');
 all('[data-rate]').forEach(b=>b.onclick=()=>{v.defaultPlaybackRate=v.playbackRate=+b.dataset.rate;$('speed').textContent=(v.playbackRate===1?'1.0':v.playbackRate)+'×';$('rates').hidden=true});
};
document.addEventListener('click',e=>{if(!e.target.closest('#speed,#rates'))$('rates').hidden=true});
function cinema(on){document.body.classList.toggle('cinema',on);$('full').innerHTML=icon(on?'small':'full');requestAnimationFrame(layout)}
async function exitFull(){if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});cinema(false)}
$('full').onclick=async()=>{
 if(document.body.classList.contains('cinema'))return exitFull();
 cinema(true);try{await document.documentElement.requestFullscreen()}catch{}
};
document.onfullscreenchange=()=>{if(!document.fullscreenElement)cinema(false)};
let scrub=false;
function at(e){let r=timeline.getBoundingClientRect();return clamp((e.clientX-r.left)/r.width,0,1)}
timeline.onpointerdown=e=>{
 if(e.target.closest('button')||!ready||e.button!==0)return;
 drawMode(false);scrub=true;timeline.setPointerCapture(e.pointerId);seek(at(e)*duration)
};
timeline.onpointermove=e=>{
 if(!ready)return;
 if(scrub)seek(at(e)*duration);
 let x=at(e),p=$('hover');p.hidden=false;p.style.left=clamp(x*timeline.clientWidth-78,0,timeline.clientWidth-156)+'px';
 p.firstElementChild.style.backgroundPosition=Math.min(23,Math.floor(x*24))/23*100+'% center';
 p.firstElementChild.hidden=!project.strip;p.lastElementChild.textContent=tc(Math.min(x*duration,duration));
};
timeline.onpointerup=timeline.onpointercancel=()=>{scrub=false;$('hover').hidden=true};
timeline.onpointerleave=()=>{$('hover').hidden=true};


function renderInk(ctx,lines,w,h){
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 const s=Math.max(1,Math.min(w,h)/160);ctx.lineWidth=s;ctx.shadowColor='#0008';ctx.shadowBlur=s*.75;
 for(const line of lines){
  if(!line?.p?.length)continue;
  ctx.strokeStyle=ctx.fillStyle=line.color;
  let [x,y]=line.p[0],[x2,y2]=line.p.at(-1);
  x*=w;y*=h;x2*=w;y2*=h;
  const dx=x2-x,dy=y2-y;
  ctx.beginPath();
  if(Math.hypot(dx,dy)<s&&line.p.length<3){ctx.arc(x,y,s*1.45,0,2*Math.PI);ctx.fill();continue}
  switch(line.type){
   case 'pen':line.p.forEach(([a,b],i)=>i?ctx.lineTo(a*w,b*h):ctx.moveTo(a*w,b*h));break;
   case 'circle':ctx.ellipse(x+dx*.5,y+dy*.5,Math.abs(dx)/2,Math.abs(dy)/2,0,0,2*Math.PI);break;
   case 'rect':ctx.rect(x,y,dx,dy);break;
   case 'arrow':{
    ctx.moveTo(x,y);ctx.lineTo(x2,y2);
    const angle=Math.atan2(dy,dx),length=Math.min(5*s,Math.hypot(dx,dy)*.45);
    for(const a of [-.55,.55]){ctx.moveTo(x2,y2);ctx.lineTo(x2-length*Math.cos(angle+a),y2-length*Math.sin(angle+a))}
   }
  }
  ctx.stroke();
 }
 ctx.restore();
}
function paint(){
 const ctx=ink.getContext('2d');ctx.clearRect(0,0,ink.width,ink.height);
 const n=draft||active();
 if(!n||!sameFrame(n.t)||!v.paused)return;
 renderInk(ctx,stroke?[...n.lines,stroke]:n.lines,ink.width,ink.height);
}
function point(e){
 const r=ink.getBoundingClientRect();
 return [clamp((e.clientX-r.left)/r.width,0,1),clamp((e.clientY-r.top)/r.height,0,1)];
}
ink.onpointerdown=e=>{
 if(!drawing||!ready||e.button!==0||!e.isPrimary)return;
 ink.setPointerCapture(e.pointerId);stroke={p:[point(e)],type:tool,color};paint();
};
ink.onpointermove=e=>{
 if(!stroke||!e.isPrimary)return;const p=point(e);
 if(tool==='pen')stroke.p.push(p);else stroke.p[1]=p;
 paint()
};
ink.onpointerup=e=>{
 if(!stroke||!e.isPrimary)return;
 if(tool==='pen')stroke.p.push(point(e));else stroke.p[1]=point(e);
 draft.lines.push(stroke);stroke=null;paint();ui();save();
};
ink.onpointercancel=()=>{stroke=null;paint()};
ink.onclick=()=>{if(!drawing)toggle()};
function draftStart(){
 if(!ready)return;
 if(!v.paused){resume=true;v.pause()}
 if(!draft){
  draft={t:Math.min(v.currentTime,duration-.0001),end:null,lines:[],flag:false,text:'',range:false};
  if(current){current='';highlight()}
 }
}
function drawMode(on){
 if(on){
  if(!ready)return;
  draftStart();if(!sameFrame(draft.t))seek(draft.t);
  if(!drawing&&innerWidth<=850)$('stage').scrollIntoView({block:'nearest'});
 }
 stroke=null;drawing=on;ink.classList.toggle('drawing',on);$('drawing').hidden=!on;
 $('draw').setAttribute('aria-pressed',String(on));
 for(const b of all('[data-tool]'))b.classList.toggle('active',tool===b.dataset.tool);
 for(const b of all('[data-color]'))b.classList.toggle('chosen',color===b.dataset.color);
 ui();
}
for(const b of all('[data-tool]'))b.onclick=()=>{tool=b.dataset.tool;drawMode(true)};
for(const b of all('[data-color]')){b.style.setProperty('--color',b.dataset.color);b.onclick=()=>{color=b.dataset.color;drawMode(true)}}
$('draw').onclick=$('sketch').onclick=()=>drawMode(!drawing);
$('drawDone').onclick=async()=>{drawMode(false);await focusText()};
$('undo').onclick=()=>{draft?.lines.pop();ui();save()};
function stamp(){
 if(!ready)return;
 const n=draft||{t:v.currentTime},p=active();
 const end=n.range?Math.max(n.t,v.currentTime):n.end;
 $('stamp').querySelector('span').textContent=where({...n,end:n.range?null:end});
 const range=n.range||n.end!=null?{t:n.t,end}:draft?null:p;
 const selected=range?.end!=null;
 $('selection').hidden=!selected;
 if(selected){
  $('selection').style.left=range.t/duration*100+'%';$('selection').style.width=Math.max(0,range.end-range.t)/duration*100+'%';
 }
 if(n.range)$('notice').textContent='拖动到片段结尾或播放到终点，按 O 确认';
 $('returnTo').hidden=!draft||drawing||n.range||sameFrame(n.t)||!v.paused;
 if(!$('returnTo').hidden)$('returnTo').lastElementChild.textContent='回到正在写的反馈 '+tc(n.t);
}
function ui(){
 if(!ready)return;
 const range=draft?.range,end=draft?.end!=null,marked=!!draft?.lines.length,edit=draft?.edit;
 $('flag').classList.toggle('flagged',!!draft?.flag);$('sketch').classList.toggle('active',marked||drawing);
 $('sketch').lastElementChild.textContent=marked?'已标注':'画面标注';
 $('cancel').hidden=!draft;$('undo').disabled=!marked;
 $('add').disabled=!txt.value.trim()&&!marked;
 $('add').firstElementChild.textContent=edit?'保存修改':'添加反馈';
 $('range').classList.toggle('active',!!range||end);
 $('range').lastElementChild.textContent=range?'设终点':end?'取消片段':'选片段';
 $('notice').hidden=!(range||edit||marked);
 $('notice').textContent=edit?'正在修改反馈':marked?'已附上画面标注，可以直接提交':'';
 tick();paint()
}
function setIn(){
 const wasPlaying=!v.paused;
 draftStart();draft.range=true;draft.end=null;ui();save();
 if(wasPlaying)v.play().catch(()=>{});
}
function setOut(){
 if(!draft?.range)return true;
 if(v.currentTime<=draft.t+.0005){toast('把播放头移到起点之后，再设置终点');return false}
 v.pause();draft.end=v.currentTime;draft.range=false;ui();save();return true;
}
$('range').onclick=()=>{
 if(draft?.range){if(setOut())focusText()}
 else if(draft?.end!=null){draft.end=null;ui();save()}
 else setIn();
};
$('stamp').onclick=$('returnTo').onclick=()=>{if(draft)seek(draft.t);else focusText()};
async function focusText(){
 if(!ready)return;
 if(document.body.classList.contains('cinema'))await exitFull();
 txt.focus();if(document.activeElement===txt)startText()
}
function startText(){
 draftStart();if(drawing)drawMode(false);
 if(draft.range&&v.currentTime>draft.t+.0005)setOut();ui();
}
txt.onfocus=startText;
txt.oninput=()=>{draftStart();ui();save()};
txt.onblur=()=>{
 if(draft&&!draft.edit&&!draft.range&&draft.end==null&&!draft.flag&&!txt.value&&!draft.lines.length&&!drawing){
   draft=null;resume=false;ui()
 }
};
function clearDraft(){
 draft=null;resume=false;txt.value='';txt.blur();drawMode(false);save()
}
$('cancel').onmousedown=e=>e.preventDefault();
$('cancel').onclick=()=>{const last=draft;clearDraft();if(last?.text||last?.lines.length)toast('已取消这条反馈',()=>{if(!draft){draft=last;txt.value=last.text;seek(last.t);save()}})};
$('flag').onclick=()=>{draftStart();draft.flag=!draft.flag;ui();save();txt.focus()};
function frameCanvas(clip,n,maxW=960,maxH=660){
 const can=document.createElement('canvas'),scale=Math.min(maxW/clip.videoWidth,maxH/clip.videoHeight);
 can.width=Math.max(1,Math.round(clip.videoWidth*scale));can.height=Math.max(1,Math.round(clip.videoHeight*scale));
 const ctx=can.getContext('2d');ctx.drawImage(clip,0,0,can.width,can.height);
 renderInk(ctx,n.lines,can.width,can.height);return can;
}
async function smallPreview(n){
 let clip;
 try{
  const token=rev;
  if(!sameFrame(n.t)||v.readyState<2||v.seeking){clip=await decoder();await readFrame(clip,n.t)}
  if(token!==rev||!notes.includes(n))return;
  n.thumb=frameCanvas(clip||v,n,190,110).toDataURL('image/jpeg',.76);save();
  const img=document.querySelector('[data-note="'+n.id+'"] .message img');
  if(img){img.src=n.thumb;img.hidden=false}
 }catch{}finally{release(clip)}
}
async function restoreThumbnails(token){
 let clip;
 try{
  clip=await decoder();
  for(const n of notes.slice()){
   if(rev!==token)return;
   if(n.thumb)continue;
   await readFrame(clip,n.t);
   if(rev!==token)return;
   n.thumb=frameCanvas(clip,n,190,110).toDataURL('image/jpeg',.76);
   const img=document.querySelector('[data-note="'+n.id+'"] .message img');
   if(img){img.src=n.thumb;img.hidden=false}
  }
  if(rev===token)save();
 }catch{}finally{release(clip)}
}
function submit(){
 if(!draft||!setOut())return;
 const text=txt.value.trim();if(!text&&!draft.lines.length)return;
 const old=notes.find(a=>a.id===draft.edit);
 const n={id:old?.id||uid(),t:draft.t,end:draft.end,lines:draft.lines,flag:draft.flag,text,done:old?.done||false};
 const again=resume;
 if(old)notes[notes.indexOf(old)]=n;else notes.push(n);
 current=n.id;filter='all';flagOnly=false;
 clearDraft();list();highlight(true);smallPreview(n);
 if(again&&!old)v.play().catch(()=>{});
 else if(!sameFrame(n.t))seek(n.t);
}
$('add').onclick=submit;
txt.onkeydown=e=>{
 if(e.isComposing||e.keyCode===229)return;
 if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit()}
 if(e.key==='Escape'){e.preventDefault();txt.blur()}
};


const emptyArt=`<svg viewBox="0 0 120 90" fill="none" aria-hidden="true" stroke="#888" stroke-width="1.5"><rect x="16" y="12" width="72" height="43" rx="3"/><path fill="#222" stroke="#eee" d="M43 35h61v34H66L54 79V69H43z"/><path stroke="#eee" d="M56 48h35M56 56h20"/></svg>`;
function sorted(a){return a.slice().sort((x,y)=>x.t-y.t)}
function highlight(scroll=false){
 for(const row of all('.note'))row.classList.toggle('active',current===row.dataset.note);
 for(const pin of all('.pin'))pin.classList.toggle('current',current===pin.dataset.id);
 if(scroll){
  const row=document.querySelector('.note.active');
  if(row&&window.innerWidth>850)row.scrollIntoView({block:'nearest',behavior:'smooth'})
 }
}
function list(){
 reviewMeter();
 $('total').textContent=notes.length.toLocaleString('en-US');
 all('[data-filter]').forEach(b=>b.classList.toggle('active',filter===b.dataset.filter));
 $('onlyFlag').classList.toggle('flagged',flagOnly);
 $('sort').lastElementChild.textContent=byTime?'按时间码':'最新在前';
 const shown=notes.filter(n=>(!flagOnly||n.flag)&&(filter==='all'||(filter==='done')===n.done));
 $('pins').innerHTML=!ready?'':shown.map(n=>`<button class="pin ${n.done?'done':n.flag?'flag':''}" data-id="${n.id}" title="${safe(where(n)+' '+(n.text||'画面标注'))}" style="left:${n.t/duration*100}%"></button>`).join('');
 if(!shown.length){
  $('feed').innerHTML=`<div class="empty">${emptyArt}<strong>${notes.length?'没有符合条件的反馈':'还没有反馈'}</strong><div>${notes.length?'<button id="clearFilter">查看全部反馈</button>':'按 <kbd>C</kbd> 暂停，写下第一条反馈<br>点播放器下方的「画面标注」直接圈画'}</div></div>`;
  if($('clearFilter'))$('clearFilter').onclick=()=>{filter='all';flagOnly=false;list()};
  mountedReplies();
  return;
 }
 $('feed').innerHTML=(byTime?sorted(shown):shown.reverse()).map(n=>`
 <article class="note ${n.done?'done':''}" data-note="${n.id}">
  <div class="line"><button class="jump" title="定位这一帧" data-op="go">${where(n)}</button>${n.flag?'<span class="flagged" title="重点">'+icon('flag')+'</span>':''}
   ${n.guest?avatarHTML(n.avatar)+'<span class="guest" title="'+safe(n.name)+'">'+safe(n.name)+'</span>':creatorLabel()}
   <div class="spacer"></div><button data-op="done" class="resolve" title="${n.done?'恢复为待处理':'标为已完成'}">${icon(n.done?'check':'circle')}${n.done?'已完成':'完成'}</button>
  </div>
  <div class="message"><p>${safe(n.text||'请看画面标注')}</p><img alt="对应画面" ${n.thumb?'src="'+n.thumb+'"':'hidden'}></div>
  <div class="ops"><button data-op="replay">${icon('loop')}${n.end!=null?'播放片段':'回看前后'}</button>${n.lines.length?icon('pen'):''}<div class="spacer"></div>
    <button data-op="picture" title="将这条反馈和截图复制成一张图">${icon('image')}复制图文</button><button data-op="copy" title="复制文字">${icon('copy')}</button>${n.guest?'':`<button data-op="edit" title="编辑反馈">${icon('pencil')}</button><button data-op="delete" title="删除反馈">${icon('trash')}</button>`}
  </div>
 </article>`).join('');
 highlight();mountedReplies()
}
for(const b of all('[data-filter]'))b.onclick=()=>{filter=b.dataset.filter;list()};
$('onlyFlag').onclick=()=>{flagOnly=!flagOnly;list()};
$('sort').onclick=()=>{byTime=!byTime;list()};
function go(id,replay=false){
 const n=notes.find(x=>x.id===id);if(!n)return;
 if(draft){toast('请先添加或取消正在写的反馈');return}
 drawMode(false);current=id;highlight(true);
 seek(replay&&n.end==null?n.t-2:n.t);
 if(replay){playingTo=n.end??Math.min(n.t+2,duration);v.play().catch(()=>{})}
 if(window.innerWidth<=850)$('stage').scrollIntoView({block:'start',behavior:'smooth'});
}
$('pins').onclick=e=>{let b=e.target.closest('.pin');if(b){go(b.dataset.id);$('hover').hidden=true}};
$('feed').onclick=e=>{
 const card=e.target.closest('.note');if(!card)return;
 if(card.id==='generalThread'){if(e.target.closest('[data-op="respond"]'))replyOnline({id:'general'});return}
 const n=notes.find(x=>x.id===card.dataset.note);
 const op=e.target.closest('button')?.dataset.op;
 if(!ready){if(op==='copy')copyText(textLine(n));else if(waitingFor)$('file').click();return}
 if(!n||(n.guest&&['delete','edit'].includes(op)))return;
 switch(op){
  case 'delete':{
    if(draft?.edit===n.id)return toast('请先结束编辑');
    const idx=notes.indexOf(n);notes.splice(idx,1);if(current===n.id)current='';const token=rev;
    toast('已删除反馈',()=>{if(token===rev){notes.splice(idx,0,n);list();save()}});break;
  }
  case 'done':return changeStatus(n);
  case 'edit':
    if(draft)return toast('请先添加或取消正在写的反馈');
    current=n.id;draft={...n,lines:JSON.parse(JSON.stringify(n.lines)),edit:n.id,range:false};txt.value=n.text;
    highlight(true);seek(n.t);focusText();save();return;
  case 'respond':replyOnline(n);return;
  case 'copy':copyText(textLine(n));return;
  case 'picture':copyPicture(n);return;
  default:if(!window.getSelection().toString()||op)go(n.id,op==='replay');return;
 }
 list();ui();save();
};
$('keys').onclick=()=>{
 const items=[['播放或暂停','空格'],['逐帧后退或前进','←  →'],['后退或前进 5 秒','Shift + ← / →'],['暂停并写反馈','C'],['开始或结束圈画','D'],['片段起点、终点','I  O'],['提交反馈、输入换行','Enter / Shift + Enter'],['静音、全屏','M  F'],['退出输入或标注','Esc']];
 dialog('快捷键',items.map(([name,key])=>`<div class="shortcut"><span>${name}</span><kbd>${key}</kbd></div>`).join('')+'<p class="small">时间码按「分:秒:帧」显示。点击播放区下方的时间可直接跳转。播放中按 C，提交后会继续播放。</p>')
};
document.addEventListener('keydown',e=>{
 if(!ready||modal.open||e.isComposing||e.defaultPrevented)return;
 if(!$('moreMenu').hidden){
   if(e.key==='Escape'){e.preventDefault();closeMore(true)}
   return
 }
 if(e.target===$('more')&&e.key===' ')return;
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&drawing){e.preventDefault();$('undo').click();return}
 if(e.metaKey||e.ctrlKey||e.altKey||e.target.closest('textarea,input,select,[contenteditable]'))return;
 let k=e.key.toLowerCase();
 if(e.repeat&&!k.startsWith('arrow'))return;
 if(k==='escape'){
   if(drawing)drawMode(false);
   else if(!$('rates').hidden)$('rates').hidden=true;
   else if(document.body.classList.contains('cinema'))exitFull();
   else if(draft)$('cancel').click();
   else{current='';highlight();ui()}return
 }
 if(k==='arrowleft'||k==='arrowright'){
   e.preventDefault();drawMode(false);let n=k==='arrowleft'?-1:1;
   if(e.shiftKey)seek(v.currentTime+n*5);else moveFrame(n);return
 }
 const action={' ':toggle,'c':focusText,'d':()=>$('draw').click(),'m':()=>$('mute').click(),'f':()=>$('full').click(),'?':()=>$('keys').click(),
  'i':()=>{if(document.body.classList.contains('cinema'))exitFull();setIn()},
  'o':()=>{if(!draft?.range)toast('先按 I 设置片段起点');else if(setOut())focusText()}
 }[k];
 if(action){e.preventDefault();action()}
});


function textLine(n){
 return `[${where(n,timeText)}] ${n.guest?n.name+' · ':''}${n.done?'【已完成】':''}${n.flag?'【重点】':''}${n.text||(n.lines.length?'请看画面标注':'')}${n.lines.length&&n.text?'（有画面标注）':''}`;
}
function asText(arr){return `《${title}》看片反馈 · ${arr.length.toLocaleString('en-US')} 条\n\n`+arr.map((n,i)=>`${i+1}. ${textLine(n)}`).join('\n\n')}
async function copyText(s){
 try{
   await navigator.clipboard.writeText(s);if(modal.open)modal.close();toast('已复制，可以粘贴到微信或飞书')
 }catch{
  dialog('复制反馈','<textarea id="plain" rows="9" readonly></textarea><p class="small">已全选，请按 ⌘ C 或 Ctrl + C 复制。</p>');
  $('plain').value=s;$('plain').select();
  try{if(document.execCommand('copy')){modal.close();toast('已复制反馈')}}catch{}
 }
}
function filename(suffix){return title.replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').slice(0,72)+' · '+suffix}
function download(blob,name){
 const a=document.createElement('a'),link=URL.createObjectURL(blob);
 a.href=link;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(link),90000)
}
async function send(file){
 try{await navigator.share({files:[file],title})}catch(err){if(err.name!=='AbortError')download(file,file.name)}
}
const shareButton=f=>navigator.canShare?.({files:[f]})?`<button class="btn outline" id="system">${icon('share')}系统分享</button>`:'';
let job=0;
modal.onclose=()=>{job++};
const chosenNotes=pending=>sorted(notes.filter(n=>!pending||!n.done));
function closeMore(focus=false){
 $('moreMenu').hidden=true;$('more').setAttribute('aria-expanded','false');
 if(focus)$('more').focus({preventScroll:true})
}
function moreOptions(){
 const pending=$('onlyPending').checked,arr=chosenNotes(pending);
 const mb=Math.ceil(media.size*4/3/1e6+.2);
 $('management').hidden=!onlineActive;
 $('management').disabled=!online;
 $('managementHint').textContent=online?'仅供自己换设备使用':'发起看片后可用';
 $('textOut').disabled=!arr.length;
 $('textOut').querySelector('span').textContent=pending?'复制待处理反馈文字':'复制全部反馈文字';
 $('textOut').querySelector('small').textContent=arr.length.toLocaleString('en-US')+' 条';
 $('bundle').disabled=mb>350;
 $('bundleHint').textContent=mb>350?'视频过大，请改用分享链接或复制文字':'含完整视频 · 约 '+mb.toLocaleString('en-US')+' MB';
 $('selectionTools').hidden=!notes.some(n=>n.done)&&!online?.pending;
 $('shareSelection').hidden=!onlineActive;
}
function openMore(){
 if(!ready)return;
 $('onlyPending').checked=false;moreOptions();
 $('more').setAttribute('aria-expanded','true');$('moreMenu').hidden=false;
}
$('more').onclick=()=>$('moreMenu').hidden?openMore():closeMore();
$('onlyPending').onchange=moreOptions;
$('textOut').onclick=()=>{closeMore(true);copyText(asText(chosenNotes($('onlyPending').checked)))};
$('bundle').onclick=()=>{
 const pending=$('onlyPending').checked;
 closeMore(true);bundle(chosenNotes(pending),pending)
};
$('shareSelection').onclick=()=>share($('onlyPending').checked);
document.addEventListener('click',e=>{if(!e.target.closest('#moreWrap'))closeMore()});
document.addEventListener('focusin',e=>{if(!e.target.closest('#moreWrap'))closeMore()});
$('moreWrap').onkeydown=e=>{
 if(!['ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();if($('moreMenu').hidden)openMore();
 const items=all('#moreMenu button,#moreMenu input').filter(b=>!b.disabled&&b.getClientRects().length);
 if(!items.length)return;
 const i=items.indexOf(document.activeElement);
 items[i<0?(e.key==='ArrowDown'?0:items.length-1):(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus()
};
function share(pending=online?.pending||false){
 const count=chosenNotes(pending).filter(n=>!n.guest).length.toLocaleString('en-US');
 if(!creator)return editCreator(()=>share(pending),'下一步 · 确认看片');
 dialog(online?'更新分享':'发起看片',`<div class="launch poster"><div id="launchStill"><b>V${online?.cut||1}</b></div><div class="launchBody"><strong>${safe(title)}</strong><small>${creatorLabel()} · ${Math.round(duration)} 秒</small></div></div><div class="row"><span>我的反馈 · ${count} 条</span><div class="spacer"></div><label><input type="checkbox" id="pending" ${pending?'checked':''}>仅待处理</label></div>
 ${draft?'<p style="color:var(--warm)">正在编辑的草稿不会分享。要发给同事，请先添加反馈。</p>':''}
 <p>${online?'更新后链接不变，同事的反馈会保留。':'确认后上传完整视频和已提交的反馈。拿到链接的人都能观看、标注和回复。'}</p>
 <div class="foot">${online?'<button id="onlineURL" class="btn outline">查看已有链接</button>':''}<button id="publishOnline" class="btn primary">${online?'更新分享':'确认发起看片'}</button></div>`);
 if(v.readyState>=2)try{$('launchStill').prepend(frameCanvas(v,{lines:[]},760,420))}catch{}
 $('publishOnline').onclick=()=>uploadLink(chosenNotes(pending),pending);
 if($('onlineURL'))$('onlineURL').onclick=()=>linkDialog();
 $('pending').onchange=e=>share(e.target.checked);
}
function busy(s){dialog(s,'<p class="row"><i class="spinner"></i><span id="progress">正在准备…</span></p>');return ++job}
function valid(token){return job===token&&modal.open}
function exportFail(pending){
 dialog('导出未完成','<p>浏览器没有读到完整视频，或本机内存不足。可以先复制反馈文字。</p><div class="foot"><button id="back" class="btn outline">复制反馈文字</button></div>');
 $('back').onclick=()=>copyText(asText(chosenNotes(pending)))
}
async function bundle(arr,pending){
 const token=busy('正在打包看片页');
 try{
  const json=JSON.stringify({key:'share-'+uid(),title,fps,shared:true,strip:project.strip||'',wave:project.wave||[],mime:project.mime||'video/mp4',notes:arr}).replaceAll('<','\\u003c');
  const header=document.head.cloneNode(true);header.querySelector('title').textContent='亮帧 Lightframe';
  const parts=['<!doctype html><html lang="zh-CN">',header.outerHTML,'<body><noscript>请在电脑上用浏览器打开这个文件，并启用 JavaScript。</noscript><div id="app"></div><script type="application/json" id="seed">',json,'<\/script><script type="application/octet-stream" id="movie">'];
  // Each non-final slice must be a multiple of three so the base64 pieces concatenate.
  const slice=3*1024*1024;
  for(let i=0;i<media.size;i+=slice){
   if(!valid(token))return;
   $('progress').textContent='正在打包视频 '+Math.round(i/media.size*100)+'%';
   const chunk=project.remote?await fetch(url,{headers:{Range:'bytes='+i+'-'+(Math.min(i+slice,media.size)-1)},credentials:'omit'}).then(res=>{
     if(res.status!==206)throw Error('未获取到视频分段');return res.blob()
   }):media.slice(i,i+slice);
   const data=await dataURL(chunk);
   parts.push(data.slice(data.indexOf(',')+1))
  }
  if(!valid(token))return;
  parts.push('<\/script><script id="code">',$('code').textContent,'<\/script></body></html>');
  const out=new File(parts,filename('看片反馈.html'),{type:'text/html;charset=utf-8'});
  dialog('互动看片页已生成',`<p>${safe(out.name)}<br>共 ${arr.length.toLocaleString('en-US')} 条反馈 · ${(out.size/1e6).toFixed(1)} MB</p><p>把这一个文件发给同事。下载到电脑，用 Chrome 或 Edge 打开，点击右侧反馈就能回看。文件包含完整视频。</p><div class="foot">${shareButton(out)}<button id="savePage" class="btn primary">${icon('down')}保存文件</button></div>`);
  $('savePage').onclick=()=>{download(out,out.name);modal.close();toast('已请求下载，请把 HTML 文件发给同事')};
  if($('system'))$('system').onclick=()=>send(out);
 }catch(e){console.error(e);if(valid(token))exportFail(pending)}
}
function dataURL(blob){return new Promise((yes,no)=>{const reader=new FileReader();reader.onload=()=>yes(reader.result);reader.onerror=no;reader.readAsDataURL(blob)})}
function font(size,bold=400){return `${bold} ${size}px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif`}
function wrap(ctx,s,max){
 const lines=[];
 for(const paragraph of s.split('\n')){
  let line='';
  for(const char of paragraph){
   if(line&&ctx.measureText(line+char).width>max){lines.push(line);line=''}
   line+=char
  }
  lines.push(line)
 }
 return lines;
}
async function copyPicture(n){
 const token=busy('正在复制图文');
 // Start the clipboard request in the click event to retain the browser's user gesture.
 let giveImage,clipboard,clip;
 if(navigator.clipboard?.write&&window.ClipboardItem){
  try{
   const png=new Promise(resolve=>giveImage=resolve);
   clipboard=navigator.clipboard.write([new ClipboardItem({'image/png':png})]).then(()=>true,()=>false)
  }catch{}
 }
 try{
  clip=await decoder();if(!valid(token))return;
  await readFrame(clip,n.t);if(!valid(token))return;
  const frame=frameCanvas(clip,n,904,1060);
  const card=document.createElement('canvas'),ctx=card.getContext('2d');
  card.width=1000;ctx.font=font(40,600);
  const heading=wrap(ctx,title,904),top=58+heading.length*54;
  ctx.font=font(35,500);
  const message=(n.guest?n.name+' · ':'')+(n.text||'请看画面标注');
  const lines=wrap(ctx,message.replace(/\n{3,}/g,'\n\n'),904);
  const base=top+frame.height;
  card.height=base+133+lines.length*52;
  if(card.height>16000)throw Error('文字过长');
  ctx.fillStyle='#141618';ctx.fillRect(0,0,card.width,card.height);
  ctx.fillStyle='#fff';ctx.font=font(40,600);heading.forEach((line,i)=>ctx.fillText(line,48,76+i*54));
  ctx.fillStyle='#08090a';ctx.fillRect(48,top,904,frame.height);
  ctx.drawImage(frame,Math.round((1000-frame.width)/2),top);
  ctx.fillStyle='#ffffff';ctx.font='600 31px Menlo,Monaco,monospace';ctx.fillText(where(n,timeText),48,base+56);
  ctx.fillStyle=n.flag?'#ffc18a':'#adb5be';ctx.textAlign='right';ctx.font=font(27,550);
  ctx.fillText((n.flag?'重点  ':'')+(n.done?'已完成':''),951,base+56);ctx.textAlign='left';
  ctx.fillStyle='#fafafa';ctx.font=font(35,500);lines.forEach((line,i)=>ctx.fillText(line,48,base+119+i*52));
  const blob=await new Promise(done=>card.toBlob(done,'image/png'));
  if(!blob)throw Error('无法读取画面');
  if(!valid(token))return;
  const file=new File([blob],filename('反馈 '+minsec(n.t).replace(':','-')+'.png'),{type:'image/png'});
  giveImage?.(file);
  if(clipboard&&await clipboard){
   if(valid(token)){modal.close();toast('已复制截图和反馈，可以直接粘贴到聊天窗口')}
   return
  }
  if(valid(token))picturePreview(file)
 }catch(e){
  if(!valid(token))return;
  dialog('未能复制图文','<p>无法生成这条反馈的截图，可以先复制文字。</p><div class="foot"><button class="btn primary" id="copyOne">复制文字</button></div>');
  $('copyOne').onclick=()=>copyText(textLine(n))
 }finally{giveImage?.(null);release(clip)}
}
function picturePreview(f){
 const url=URL.createObjectURL(f);
 dialog('单条反馈',`<div class="preview"><img id="preview" alt="当前反馈的截图和文字"></div><p class="small">复制后可直接粘贴到聊天窗口。</p><div class="foot">${shareButton(f)}<button class="btn outline" id="pngSave">保存图片</button><button class="btn primary" id="pngCopy">${icon('copy')}复制图片</button></div>`);
 $('preview').onload=()=>URL.revokeObjectURL(url);$('preview').src=url;
 if($('system'))$('system').onclick=()=>send(f);
 $('pngSave').onclick=()=>download(f,f.name);
 $('pngCopy').onclick=async()=>{
  try{await navigator.clipboard.write([new ClipboardItem({'image/png':f})]);$('pngCopy').textContent='已复制'}
  catch{$('pngCopy').textContent='请保存图片';$('pngCopy').disabled=true;$('pngSave').className='btn primary'}
 };
}
/* online */
/* recovery */
setReady(false);list();
if(seed.key){
 const bytes=fromBase64($('movie').textContent,seed.mime);
 $('movie').remove();$('seed').remove();loadVideo(bytes,seed);
}else{
 $('loader').hidden=true;$('start').hidden=false;$('picture').hidden=true;startDesk();
}

