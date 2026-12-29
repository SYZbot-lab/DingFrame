// The last tab, the saved edits and the video copy have separate lifetimes.
// Keep the v2 file keys so earlier reviews can be opened without re-publishing.
const lastDesk='review:last:'+location.pathname;
const deskKey=/^review-v2:(file-\d+-\d+|room-[a-f0-9]{48})$/;
let attempt=0,sourceState='',savedRaw=null,waitingFor='',cachedKey='';
function selectDesk(k){
 if(seed.key||!deskKey.test(k))return;
 if(location.protocol!=='file:'&&new URLSearchParams(location.search).get('home')==='1'){
  const u=new URL(location.href);u.searchParams.delete('home');history.replaceState(null,'',u);
 }
 try{sessionStorage.setItem(lastDesk,k)}catch{}
 localPut(lastDesk,k);
}
function deskRecord(k){
 if(!deskKey.test(k))return null;
 let data,channel;
 const raw=localRead(k);
 try{data=JSON.parse(raw)}catch{}
 try{channel=JSON.parse(localRead(k+':online'))}catch{}
 if(!/^[a-f0-9]{48}$/.test(channel?.id))channel=null;
 if(!Array.isArray(data?.notes))data=null;
 if(!data&&!channel&&!raw)return null;
 const last=(data?.notes||[]).reduce((n,item)=>Math.max(n,parseInt(item.id,36)||0),0);
 return {key:k,data,channel,damaged:!!raw&&!data,title:data?.title||'未命名视频',time:data?.savedAt||last}
}
function desks(){
 const found=new Set();
 try{
  for(let i=0;i<localStorage.length;i++){
   const k=localStorage.key(i)?.replace(/:online$/,'');
   if(deskKey.test(k))found.add(k)
  }
 }catch{}
 return [...found].map(deskRecord).filter(Boolean).sort((a,b)=>b.time-a.time)
}
function cacheVideo(op,item){
 // One replaceable slot bounds storage. A failed write leaves the previous slot intact.
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('frame-notes-local',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('movies');
  req.onerror=req.onblocked=()=>reject(Error('浏览器未开放视频缓存'));
  req.onsuccess=()=>{
   const db=req.result;
   try{
    const tx=db.transaction('movies',op==='get'?'readonly':'readwrite');
    const store=tx.objectStore('movies');
    const action=op==='get'?store.get('last'):op==='put'?store.put(item,'last'):store.delete('last');
    tx.onabort=()=>reject(tx.error);
    tx.oncomplete=()=>resolve(action.result);
   }catch(e){reject(e)}finally{db.close()}
  }
 })
}
function storageLabel(){
 const el=$('saveState');
 const text=!stored?'反馈未保存':sourceState==='online'?'反馈已存 · 在线视频':sourceState==='saving'?'反馈已存 · 正在缓存视频':sourceState==='missing'?'仅反馈已存':'已存本机';
 el.innerHTML=icon(stored?'check':'flag')+text;
 el.classList.toggle('warn',!stored||sourceState==='missing');
 el.title=!stored?'请先导出反馈，避免丢失修改。':sourceState==='missing'?'本机没有视频缓存，重新选择同一原片即可恢复。':sourceState==='online'?'正在播放之前分享的视频。本机编辑仅在点更新分享后同步。':'反馈保存在此浏览器，清除站点数据前请先导出。'
}
async function persistVideo(token){
 if(!project.localImport||seed.key)return;
 const k=key,blob=media,meta={key:project.key,title:project.title,fps:project.fps,mime:project.mime};
 sourceState='saving';storageLabel();
 try{
  await cacheVideo('put',{key:k,blob:blob.slice(0,blob.size,blob.type),meta});
  if(token!==rev)return;
  cachedKey=k;sourceState='cached'
 }catch{
  if(token!==rev)return;
  sourceState='missing';
  toast(stored?'浏览器无法缓存视频。反馈已存，刷新后可重新选择原片。':'浏览器存储不可用，请导出备份。')
 }
 storageLabel()
}
function relink(rec,why){
 resetPlayer();waitingFor=rec.key;selectDesk(rec.key);
 const d=rec.data||{};
 setTitle(rec.title);fps=d.fps||25;notes=d.notes||[];draft=d.draft||null;
 txt.value=draft?.text||'';
 document.body.classList.add('relink');
 $('loader').hidden=true;$('start').hidden=false;
 $('resumeTitle').textContent=rec.title;
 $('resumeInfo').textContent=why;
 $('resumeCount').textContent=(rec.damaged?'本机记录无法读取':notes.length.toLocaleString('en-US')+' 条本机反馈')+(draft?' · 1 条草稿':'');
 $('notice').hidden=!draft;
 $('notice').textContent=draft?'未提交的草稿'+(draft.lines?.length?' · 含标注':''):'';
 $('stamp').querySelector('span').textContent=tc(draft?.t||+localRead(rec.key+':pos')||0);
 list()
}
async function resumeDesk(rec,fromShare=false,shareAfterLoad=false){
 if(!rec||!canSwitch())return;
 const ticket=++attempt,prior=rev;
 const live=()=>ticket===attempt&&prior===rev;
 if(rec.damaged){relink(rec,'未改动原记录，请先查看「我的项目」中的在线副本。');return}
 if(!ready){$('start').hidden=true;$('loader').hidden=false}
 const cache=await cacheVideo('get').catch(()=>null);
 if(!live())return;
 cachedKey=cache?.key||'';
 if(cache?.key===rec.key&&cache.blob?.size&&rec.data){
  loadVideo(cache.blob,{...cache.meta,key:rec.key.slice(10),restoring:rec,cached:true,shareAfterLoad});return
 }
 if(rec.channel){
  const channel=rec.channel,remote=onlineBase+'/video/'+channel.id;
  try{
   const [head,room]=await Promise.all([
    fetch(remote,{method:'HEAD',credentials:'omit',signal:AbortSignal.timeout(15000)}),
    rec.data?null:cloudRequest('/room/'+channel.id)
   ]);
   if(!live())return;
   if(!head.ok)throw Error('没有可播放的在线副本');
   const mime=head.headers.get('content-type')||'video/mp4';
   const original=rec.data||room?.data;
   if(!original)throw Error('没有反馈记录');
   if(fromShare&&!localPut(rec.key+':online',JSON.stringify(channel)))throw Error('本机存储不足');
   loadVideo({size:Number(head.headers.get('content-length')),type:mime},{
    key:rec.key.slice(10),title:original.title,fps:original.fps,mime,remote,restoring:rec,
    notes:original.notes.filter(n=>!n.guest&&n.id!=='general')
   });
   return
  }catch{
   if(!live())return;
   relink(rec,'暂时无法连接在线副本。请检查网络，或重新选择原视频。');return
  }
 }
 relink(rec,'本机没有缓存这段视频。重新选择同一份原片，即可接着看片。')
}
function canSwitch(){
 return !ready||stored||!(draft||notes.length)||confirm('这段视频还有未保存的修改。仍要切换吗？')
}
// A local editing record and its published copy share a room id. Titles are not unique.
function mergeProjects(rooms){
 const byRoom=new Map(rooms.map(r=>[r.id,r])),seen=new Set(),rows=[];
 const local=desks();
 if(ready&&key&&online){
  const currentRow=local.find(r=>r.key===key);
  if(currentRow)currentRow.channel=online
 }
 for(const rec of local){
  const id=rec.channel?.id;
  if(id&&seen.has(id))continue;
  if(id)seen.add(id);
  const room=byRoom.get(id);
  rows.push({...rec,title:rec.data?.title||room?.title||rec.title,time:Math.max(rec.time,room?.updated||0),verified:!!room||!!grant(id)})
 }
 for(const room of rooms){
  if(!seen.has(room.id))rows.push({key:'review-v2:room-'+room.id,title:room.title,channel:{id:room.id,pending:false,mail:!!mailSession()},time:room.updated,fromShare:true,verified:true})
 }
 return rows.sort((a,b)=>b.time-a.time)
}
async function myProjects(){
 const ticket=busy('我的项目');
 if(!ready)cachedKey=(await cacheVideo('get').catch(()=>null))?.key||'';
 let rooms=[],failed=false,expired=false;
 const session=mailSession();
 if(session||localRead(browserKey)){
  try{rooms=(await publishRequest('list',{},AbortSignal.timeout(6000))).rooms}
  catch(e){failed=true;expired=e.status===401}
 }
 if(!valid(ticket))return;
 for(const rec of desks()){
  const root=rec.channel?.root||rec.channel?.id;
  if(root&&grant(root)&&!rooms.some(r=>r.id===root)){
   try{rooms.push(...(await publishRequest('summary/'+root,{secret:grant(root)})).rooms)}catch{}
  }
 }
 if(!valid(ticket))return;
 recordSummaries(rooms);
 const rows=mergeProjects(rooms).filter(rec=>{
  const cut=rooms.find(r=>r.id===rec.channel?.id);
  if(!cut)return true;
  rec.channel.root=cut.root;rec.channel.cut=cut.cut;
  rec.versions=rooms.filter(r=>r.root===cut.root).sort((a,b)=>b.cut-a.cut);
  rec.latest=rec.versions[0];return cut.id===rec.latest.id
 });
 const cards=rows.map((r,i)=>{
  const id=r.channel?.root||r.channel?.id,here=ready&&key===r.key,cached=cachedKey===r.key;
  const available=here||cached||id;
  const status=r.latest?'V'+r.latest.cut+' · 最新':id?(r.verified?'已分享':'分享待核实'):'本地草稿';
  const activity=r.versions?.filter(c=>c.unread)||[],progress=r.latest||{total:r.data?.notes.length||0,done:r.data?.notes.filter(n=>n.done).length||0};
  const details=[];
  if(here)details.push('当前影片');
  details.push('已完成 '+progress.done+' / '+progress.total+' · 待处理 '+(progress.total-progress.done));
  if(r.data?.draft)details.push('有未提交草稿');
  if(!available)details.push('需选择原片');
  else if(cached)details.push('视频已缓存');
  if(r.time)details.push(new Date(r.time).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}));
  return `<section class="projectRow">
   <div class="projectName"><strong>${safe(r.title)}</strong><span class="projectState ${id?'shared':''}">${status}</span></div>
   <small>${details.join(' · ')}</small>
   <progress max="${progress.total||1}" value="${progress.done}"></progress>
   ${activity.map(c=>`<button class="activity" data-unread="${c.id}">V${c.cut} · ${c.unread} 条未读 →</button>`).join('')}
   <div class="projectActions">
    <button class="btn outline" data-resume="${i}">${here?'返回看片':available?'继续看片':'选择原片'}</button>
    ${id?`<button class="projectCopy" data-copy="${id}">${icon('copy')}复制链接</button>
    <a href="${cloudPath(id)}" target="_blank" rel="noreferrer noopener">查看讨论</a>`:
      available?`<button class="projectCopy" data-publish="${i}">发起看片</button>`:''}
    ${id||cached?`<details><summary>管理</summary><div>
     ${cached?'<button id="releaseVideo">清除视频缓存</button>':''}
     ${id?`<button data-stop="${id}">关闭分享</button>`:''}
    </div></details>`:''}
   </div></section>`
 }).join('');
 dialog('我的项目',`<div id="projectList"><button id="startFromList" class="btn primary">＋ 发起看片</button><a id="deskHome" href="${onlineBase}/?home=1" target="_blank" rel="noopener">打开首页 ↗</a>
  <div id="accountBar"><div><strong>${session&&!expired?safe(session.label):'跨设备恢复项目'}</strong><small>${expired?'登录已过期，请重新验证':session?'已登录 · 已分享项目在各设备可见':'发起人可选，同事无需登录'}</small></div>
   <button class="btn outline" id="mailLogin">${expired?'重新登录':session?'账号设置':'邮箱登录'}</button></div>
  ${failed?'<p class="warn">暂时无法核对在线分享，已显示本机项目。<button id="retryList">重试</button></p>':''}
  ${cards||'<p>还没有本机项目。打开视频后，这里会自动记录看片进度和反馈。</p>'}
  <p class="small">未分享的项目只保存在当前浏览器。最近导入的 1 部视频可缓存在本机，清除浏览器数据前请先备份。</p></div>`);
 $('startFromList').onclick=startReview;
 const login=$('mailLogin');
 login.onclick=()=>mailPanel(expired);
 if(!session){
  login.disabled=true;
  cloudRequest('/mail/status').then(state=>{
   if(!login.isConnected)return;
   login.disabled=!state.enabled;
   if(!state.enabled){
    login.textContent='邮箱登录待启用';
    $('accountBar').querySelector('small').textContent='邮件服务尚未配置，换设备请用「更多」中的管理链接。'
   }
  }).catch(()=>{login.disabled=false})
 }
 for(const b of all('[data-unread]'))b.onclick=()=>switchCut(summaries.get(b.dataset.unread),true);
 if($('retryList'))$('retryList').onclick=myProjects;
 for(const b of all('[data-resume]'))b.onclick=()=>{
  const r=rows[+b.dataset.resume];modal.close();
  if(ready&&key===r.key)return;
  if(r.latest)return switchCut(r.latest);
  if(!r.channel&&r.key!==cachedKey){
   if(!canSwitch())return;
   ++attempt;relink(r,'选择同一份原视频，继续编辑本机反馈。');$('file').click();return
  }
  resumeDesk(r,r.fromShare)
 };
 for(const b of all('[data-publish]'))b.onclick=()=>{
  const r=rows[+b.dataset.publish];
  if(ready&&r.key===key){share(false);return}
  modal.close();resumeDesk(r,false,true)
 };
 for(const b of all('[data-copy]'))b.onclick=async()=>{
  const link=cloudPath(b.dataset.copy);
  try{await navigator.clipboard.writeText(link);b.textContent='已复制'}catch{prompt('复制看片链接',link)}
 };
 for(const b of all('[data-stop]'))b.onclick=()=>confirmClose(b.dataset.stop,myProjects);
 if($('releaseVideo'))$('releaseVideo').onclick=async()=>{
  try{
   await cacheVideo('delete');if(cachedKey===key){sourceState='missing';storageLabel()}
   cachedKey='';modal.close();toast('已清除视频缓存，反馈和原文件已保留')
  }catch{toast('暂时无法清除缓存')}
 }
}
function startDesk(){
 if(new URLSearchParams(location.search).get('home')==='1')return;
 const rows=desks();
 if(!rows.length||location.pathname==='/manage'||managementEntry)return;
 let id;try{id=sessionStorage.getItem(lastDesk)}catch{}
 const rec=rows.find(r=>r.key===id)||rows.find(r=>r.key===localRead(lastDesk))||
   rows.find(r=>r.data?.draft||r.data?.notes.length||r.channel)||rows[0];
 resumeDesk(rec)
}
