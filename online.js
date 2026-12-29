// The local file only contacts the sharing service after explicit publication.
const onlineBase=location.origin;
const onlineActive=!seed.shared&&location.protocol!=='file:';
let online=null,onlineReplies=[],onlineVersion='',onlineSeq=0,onlineNotes=[],inFlight=false,onlineTag=0;
const channelKey=()=>key+':online';
const browserKey='review:device:'+onlineBase;
function localRead(k){try{return localStorage.getItem(k)}catch{return null}}
function localPut(k,x){try{if(x)localStorage.setItem(k,x);else localStorage.removeItem(k);return true}catch{return false}}
function cloudPath(id){return onlineBase+'/watch/'+projectRoot(id)}
const mailKey=browserKey+':mail';
function mailSession(){
 try{return JSON.parse(localRead(mailKey))}catch{return null}
}
function publisherKey(deviceOnly=false){
 const session=mailSession();
 if(!deviceOnly&&session)return session.secret;
 let s=localRead(browserKey);
 if(!s){
  s=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
  if(!localPut(browserKey,s))throw Error('当前浏览器无法保存关闭链接所需的本机记录。请允许此站点存储数据。')
 }return s
}
async function cloudRequest(path,body,signal){
 let res;
 try{res=await fetch(onlineBase+path,{method:body?'POST':'GET',body:body||undefined,credentials:'omit',referrerPolicy:'no-referrer',signal:signal||AbortSignal.timeout(60000)})}
 catch(e){throw Error(e.name==='AbortError'?'已取消分享':'连接在线看片台失败，请检查网络后重试。')}
 const j=await res.json().catch(()=>null);
 if(!res.ok||!j){const err=Error(j?.error||'在线服务暂时不可用，请稍后重试。');err.status=res.status;throw err}
 return j
}
const publishRequest=(op,fields={},signal)=>cloudRequest('/publish/'+op,JSON.stringify({secret:publisherKey(),...fields}),signal);
function resetCloud(){
 cuts=[];unreadIndex=0;$('versions').hidden=true;$('open').lastElementChild.textContent='打开视频';$('open').title='打开本地视频';
 const hadGuests=online&&notes.some(n=>n.guest);
 onlineTag++;online=null;showCreator(readCreator());onlineReplies=[];onlineNotes=[];onlineVersion='';onlineSeq=0;
 if(hadGuests){
   notes=notes.filter(n=>!n.guest);
   if(!active())current='';
   list();paint()
 }
 $('cloudBadge').hidden=true;$('createLink').lastElementChild.textContent='发起看片';
}
function attachCloud(){
 if(!onlineActive)return;
 try{const obj=JSON.parse(localRead(channelKey()));if(/^[a-f0-9]{48}$/.test(obj?.id))online=obj}catch{}
 if(online){
  if(grant(online.id)){showCreator(online.creator);list()}
  cloudLabel('同步中');pollReplies()}
}
function cloudLabel(text){
 versionButton();
 const btn=$('cloudBadge');btn.hidden=!online;$('createLink').lastElementChild.textContent=online?'更新分享':'发起看片';
 btn.textContent=text||'在线讨论';btn.title='在线分享 · '+onlineReplies.length.toLocaleString('en-US')+' 条回复';
}
function replyDraftKey(id){return 'review-answer:'+online.id+':'+id}
function readAnswer(id){
 try{return JSON.parse(sessionStorage.getItem(replyDraftKey(id)))}catch{return null}
}
function mountedReplies(){
 reviewMeter();
 document.getElementById('generalThread')?.remove();
 if(online&&onlineNotes.some(n=>n.id==='general')){
   const panel=document.createElement('article');panel.className='note';panel.id='generalThread';panel.dataset.note='general';
   panel.innerHTML='<b>整片讨论</b>';
   $('feed').prepend(panel);panel.classList.toggle('unseen',unreadItems().some(m=>m.id==='general'));
 }
 for(const el of all('.note')){
  const n=el.dataset.note;let slot=el.querySelector('.discussion');
  if(!slot){slot=document.createElement('div');slot.className='discussion';el.append(slot)}
  const show=online&&onlineNotes.some(m=>n===m.id);
  slot.hidden=!show;if(!show){slot.replaceChildren();continue}
  slot.innerHTML=onlineReplies.filter(m=>m.note===n).map(m=>`<div class="response">${m.avatar===0&&creator?creatorLabel():avatarHTML(m.avatar)+'<b>'+safe(m.name)+'</b>'}<time>${new Date(m.created).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time><div>${safe(m.body)}</div></div>`).join('')+`<button data-op="respond">${readAnswer(n)?.text?'继续回复':'回复'}</button>`;
 }
}
function receive(j){
 if(j.cuts)rememberCuts(j.cuts);
 const first=!onlineVersion,before=onlineReplies.length;
 let added=[];
 if(j.data){
   if(!online.base){online.base=j.version.split('-')[0];localPut(channelKey(),JSON.stringify(online))}
   if(grant(online.id)){online.creator=j.data.creator;showCreator(online.creator)}
   else if(j.data.creator&&!creator){showCreator(j.data.creator);localPut(creatorKey,JSON.stringify(creator))}
   onlineVersion=j.version;onlineNotes=j.data.notes;onlineReplies=[];onlineSeq=0;
   const sharedIds=new Map(onlineNotes.map(n=>[n.id,n]));
   const prev=new Map(notes.filter(n=>n.guest).map(n=>[n.id,n]));
   const guests=onlineNotes.filter(n=>n.guest).map(n=>prev.get(n.id)||n);
   added=guests.filter(n=>!prev.has(n.id));
   for(const g of guests)g.done=sharedIds.get(g.id).done;
   let dirty=false;
   for(const n of notes.filter(n=>!n.guest)){
    const peer=sharedIds.get(n.id);
    if(peer&&n.done!==peer.done){n.done=peer.done;dirty=true}
   }
   if(dirty)save();
   // Keep local drafts and unsent edits separate from shared guest notes.
   notes=notes.filter(n=>!n.guest).concat(guests);
   if(!active())current='';
   list();paint();
   if(added.length)restoreThumbnails(rev)
 }
 for(const m of j.replies)if(m.seq>onlineSeq)onlineReplies.push(m);
 onlineSeq=Math.max(onlineSeq,j.last);
 if(j.data||before!==onlineReplies.length){
   mountedReplies();scanCut();
   if(!first&&added.length&&!modal.open){
    const n=added.at(-1);toast(n.name+' 添加了'+(n.lines.length?'画面标注':'反馈')+' · '+where(n))
   }else if(!first&&before<onlineReplies.length&&onlineReplies.at(-1)?.avatar!==0&&!modal.open){
    const last=onlineReplies.at(-1);toast(last.name+' 回复了你 · '+last.body.slice(0,38))
   }
 }
 cloudLabel()
}
async function pollReplies(){
 if(!online||document.hidden||inFlight)return;const token=onlineTag,version=onlineVersion;
 inFlight=true;
 try{
  const j=await cloudRequest('/room/'+online.id+'?v='+onlineVersion+'&after='+onlineSeq);
  if(token===onlineTag&&version===onlineVersion&&(j.data||j.version===onlineVersion)){receive(j);if(j.more)setTimeout(pollReplies,10)}
 }catch(e){
  if(token!==onlineTag)return;
  if(e.status===410){forgetRoom(projectRoot(online.id));toast('在线链接已关闭')}
  else cloudLabel('讨论重连中')
 }finally{inFlight=false}
}
setInterval(pollReplies,4000);document.addEventListener('visibilitychange',pollReplies);
function replyOnline(n){
 if(!online||!n)return;
 if(!creator)return editCreator(()=>replyOnline(n),'保存并继续回复');
 const shared=onlineNotes.find(note=>note.id===n.id);if(!shared)return;
 const token=onlineTag;
 const tail=onlineReplies.filter(m=>m.note===n.id).at(-1);
 dialog('回复 · '+where(shared),`<p>${safe(shared.text||'画面标注')}</p>${tail?'<p>'+(tail.avatar===0&&creator?creatorLabel():safe(tail.name))+'　'+safe(tail.body)+'</p>':''}<textarea id="answer" rows="4" placeholder="写下回复…" maxlength="1500"></textarea><p id="result" class="small">拿到链接的同事都能看到你的回复。</p><div class="foot"><button id="sendAnswer" class="btn primary">发送回复</button></div>`);
 const saved=readAnswer(n.id),slot=replyDraftKey(n.id);
 const field=$('answer'),btn=$('sendAnswer'),nonce=saved?.nonce||crypto.randomUUID();
 field.value=saved?.text||'';field.focus();
 field.oninput=()=>{
  try{
   if(field.value)sessionStorage.setItem(slot,JSON.stringify({text:field.value,nonce}));
   else sessionStorage.removeItem(slot);
   $('result').textContent=field.value?'回复已暂存到此标签页，尚未发送':'发送后，拿到链接的同事都能看到这条回复。'
  }catch{$('result').textContent='无法暂存，刷新前请先发送。'}
 };
 modal.addEventListener('close',mountedReplies,{once:true});
 btn.onclick=async()=>{
  if(!field.value.trim()||token!==onlineTag)return;
  field.disabled=btn.disabled=true;
  try{
   const previous=onlineVersion,j=await cloudRequest('/room/'+online.id+'?v='+onlineVersion+'&after='+onlineSeq,JSON.stringify({note:n.id,secret:roomSecret(online.id),body:field.value.trim(),nonce}));
   try{sessionStorage.removeItem(slot)}catch{}
   if(token!==onlineTag)return;if(previous===onlineVersion)receive(j);else pollReplies();modal.close();toast('回复已同步')
  }catch(e){if($('result'))$('result').textContent=e.message;field.disabled=btn.disabled=false}
 };
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();btn.click()}}
}
function onlineMessage(e,pending){
 dialog('暂未完成',`<p>${safe(e.message)}</p><p class="small">本地视频和反馈仍保留。</p><div class="foot"><button id="goBack" class="btn outline">返回</button></div>`);
 $('goBack').onclick=()=>share(pending)
}
function shareData(arr){
 return {title,fps,notes:arr.filter(n=>!n.guest).map(({id,t,end,text,flag,done,lines})=>({id,t,end,text,flag,done,lines}))}
}
async function compareVersions(id,arr,pending){
 const ticket=busy('正在核对在线版本');
 try{
  const j=await cloudRequest('/room/'+id);
  if(!valid(ticket)||online?.id!==id)return;
  const shared=j.data.notes.filter(n=>!n.guest&&n.id!=='general');
  const local=shareData(arr).notes;
  const summary=items=>items.map(n=>'<p>'+safe(where(n))+' · '+safe(n.text||'画面标注')+(n.done?'（已完成）':'')+'</p>').join('')||'<p>暂无反馈</p>';
  dialog('另一台设备更新了分享',`<p>本机内容已保留，尚未覆盖在线版本。请先核对两边的发起人反馈。</p>
   <details open><summary>在线版本 · ${shared.length} 条</summary>${summary(shared)}</details>
   <details><summary>本次准备分享 · ${local.length} 条</summary>${summary(local)}</details>
   <p class="small">如果用本机版本替换，未包含的发起人反馈及其回复将不再显示。同事单独提交的反馈会保留。</p>
   <div class="foot"><button class="btn outline" id="keepOnline">暂不更新</button><button class="btn primary" id="useLocal">用本机版本替换</button></div>`);
  $('keepOnline').onclick=()=>modal.close();
  $('useLocal').onclick=()=>{if(online?.id===id)uploadLink(arr,pending,j.version.split('-')[0])}
 }catch(e){if(valid(ticket))onlineMessage(e,pending)}
}
async function uploadLink(arr,pending,confirmedBase,newCut){
 if(project.remote&&!online){toast('请先选择原视频再分享');return}
 const token=rev;
 if(!creator)return editCreator(()=>{if(token===rev)uploadLink(arr,pending,confirmedBase,newCut)},'保存并继续');
 const blob=newCut?.file||media,size=blob.size;
 const mime=blob.type==='video/x-m4v'?'video/mp4':blob.type||'video/mp4';
 const data=newCut?{title:blob.name.replace(/\.[^.]+$/,''),fps:newCut.rate,notes:[]}:shareData(arr),existing=newCut?null:online?.id;
 let creation,complete=false,secret;
 try{
  secret=newCut?roomSecret(online.id):publisherKey();
  const t=busy(newCut?'正在上传新版本':existing?'正在更新分享':'正在发起看片');
  const controller=new AbortController();
  const stop=()=>controller.abort();
  modal.addEventListener('close',stop,{once:true});
  try{
   if(existing){
    $('progress').textContent='更新已提交的反馈，保留原有讨论…';
    const result=await publishRequest('update/'+existing,{data,secret:roomSecret(existing),base:confirmedBase||online.base},controller.signal);
    if(token!==rev)return;
    online.pending=pending;online.base=result.version;
   }else{
    $('progress').textContent='正在准备上传…';
    creation=await publishRequest('begin',{data,bytes:size,mime,parent:newCut?.root,secret});
    const parts=[];
    for(let offset=0;offset<size;offset+=creation.chunk){
     if(!valid(t))throw Error('已取消分享');
     const progress=Math.floor(offset/size*100),index=parts.length+1;
     $('progress').textContent='上传中 '+progress+'% · '+(offset/1e6).toFixed(1)+' / '+(size/1e6).toFixed(1)+' MB';
     const body=new Blob([secret,blob.slice(offset,offset+creation.chunk)],{type:'text/plain'});
     let result;
     for(let tries=0;tries<3;tries++){
       try{result=await cloudRequest('/publish/part/'+creation.id+'/'+index,body,AbortSignal.any([controller.signal,AbortSignal.timeout(120000)]));break}
       catch(e){if(tries===2||!valid(t)||e.status<500)throw e;await new Promise(r=>setTimeout(r,800))}
     }
     parts.push(result)
    }
    if(!valid(t))throw Error('已取消分享');
    $('progress').textContent='正在确认在线副本…';
    const result=await publishRequest('complete/'+creation.id,{parts,secret});
    complete=true;
    if(token!==rev||!valid(t))throw Error('已取消分享');
    if(newCut){
     switchCut({id:creation.id,root:newCut.root,cut:result.cut});return
    }
    online={id:creation.id,root:creation.id,cut:1,pending,base:result.version};
   }
   complete=true;onlineTag++;onlineSeq=0;onlineVersion='';onlineNotes=data.notes;onlineReplies=[];
   if(mailSession())online.mail=true;
   const success=localPut(channelKey(),JSON.stringify(online));
   cloudLabel();mountedReplies();pollReplies();linkDialog(!success,!existing);
  }finally{modal.removeEventListener('close',stop)}
 }catch(e){
  if(creation&&!complete)publishRequest('discard/'+creation.id,{secret}).catch(()=>{});
  if(token===rev&&modal.open&&existing&&e.status===409)return compareVersions(existing,arr,pending);
  if(token===rev&&modal.open)onlineMessage(e,pending)
 }
}
function linkDialog(warn=false,started=false){
 if(!online)return;
 const link=cloudPath(online.id);
 dialog(started?'看片已发起':'在线分享',`<p>把这条链接发给同事，点开默认观看最新版，可切换旧版、在任意一帧上标注、写反馈或回复，无需登录。</p>
 <input id="publicURL" readonly aria-label="看片链接" value="${link}">
 <div class="foot"><a href="${link}" target="_blank" rel="noreferrer noopener" class="btn outline">打开讨论页</a><button id="copyLink" class="btn primary">${icon('copy')}复制链接</button></div>
 <p class="small">${warn?'本机没有保存链接，请先复制链接。':''}同事的反馈和回复自动同步。你改完本地反馈后点“更新分享”，原链接不变。换设备可在「我的项目」登录，或提前保存管理链接。</p>
 <div class="foot"><button id="revokeLink" class="danger">关闭分享</button><button id="manageBack" class="btn outline">分享设置</button></div>`);
 $('copyLink').onclick=async()=>{
  try{await navigator.clipboard.writeText(link);$('copyLink').textContent='已复制链接'}
  catch{$('publicURL').select();if(document.execCommand('copy'))$('copyLink').textContent='已复制链接';else $('copyLink').textContent='按 ⌘ C 复制'}
 };
 $('manageBack').onclick=()=>share(online?.pending||false);
 $('revokeLink').onclick=()=>confirmClose(projectRoot(online.id),()=>linkDialog());
}
function forgetRoom(id){
 localPut(grantKey(id),null);localPut(grantKey(id,true),null);
 const map=desks().filter(r=>r.channel?.id===id||r.channel?.root===id);
 for(const [k,r] of summaries)if(r.root===id)summaries.delete(k);
 recordSummaries([]);
 for(const r of map)localPut(r.key+':online',null);
 if(!online||projectRoot(online.id)!==id)return;
 const prior=key;localPut(channelKey(),null);resetCloud();mountedReplies();
 if(project?.remote){
  const rec=deskRecord(prior);
  if(rec)relink(rec,'分享已关闭。选择原视频即可继续编辑。')
 }
}
function confirmClose(id,back){
 dialog('关闭整个项目的分享？',`<p>所有版本的链接将失效，在线视频、同事的标注、反馈和全部回复都会删除。本机视频和反馈会保留。已经被对方保存的内容无法收回。</p><div class="foot"><button id="never" class="btn outline">取消</button><button id="endOnline" class="btn primary">关闭链接并删除</button></div>`);
 $('never').onclick=back;
 $('endOnline').onclick=async()=>{
  try{
   $('endOnline').disabled=true;
   try{await publishRequest('revoke/'+id,{secret:roomSecret(id)})}catch(e){if(e.status!==410)throw e}
   forgetRoom(id)
   modal.close();toast('分享已关闭，本机反馈已保留')
  }catch(e){dialog('未能关闭分享',`<p>${safe(e.message)}</p>`)}
 }
}
$('cloudBadge').onclick=()=>linkDialog();
$('projects').onclick=myProjects;
$('createLink').onclick=()=>{
 if(!onlineActive)return;
 if(!ready)return startReview();
 const pending=!!online?.pending;
 share(pending)
};


const creatorKey=browserKey+':creator';
let creator=null;
function readCreator(){
 try{return onlineActive&&(mailSession()||localRead(browserKey))?JSON.parse(localRead(creatorKey)):null}catch{return null}
}
function showCreator(profile){
 creator=profile;
 const btn=$('creatorButton');
 btn.hidden=!onlineActive;
 btn.innerHTML=creator?avatarHTML(creator.avatar):icon('pencil')+'<span>设置头像</span>';
 btn.title=creator?creator.name+' · 修改发起人名字和头像':'设置发起人名字和头像';
 btn.setAttribute('aria-label',btn.title)
}
function creatorLabel(){
 return creator?'<span class="creator">'+avatarHTML(creator.avatar)+'<b>'+safe(creator.name)+'</b><span class="role">发起人</span></span>':''
}
function editCreator(next,label='保存'){
 if(grant(online?.id))return dialog('发起人资料','<p>已恢复这个项目的管理权限。名字和头像由原浏览器统一设置，修改时会影响其他项目，请在原浏览器操作。</p>');
 let choice=creator?.avatar||0;
 dialog('发起人名字和头像',`<p>同事会在你的反馈和回复旁看到你的名字、头像和「发起人」标签。</p>
 <form id="creatorForm">
 <label for="creatorName">你的名字</label>
 <input id="creatorName" maxlength="30" required placeholder="输入同事认识的名字或昵称" autocomplete="off">
 <div id="creatorFaces" role="group" aria-label="选择头像">${avatars.map(([name],i)=>`<button type="button" title="${safe(name)}" aria-label="${safe(name)}" data-choice="${i+1}">${avatarHTML(i+1)}</button>`).join('')}</div>
 <p class="small">修改会同步到这个浏览器发起的所有分享，包括之前的反馈和回复。</p>
 <div id="creatorError" role="alert"></div>
 <div class="foot"><button id="saveCreator" class="btn primary" type="submit">${label}</button></div></form>`);
 const field=$('creatorName'),save=$('saveCreator'),form=$('creatorForm'),error=$('creatorError');
 field.value=creator?.name||'';
 const update=()=>{
  const reserved=['发片人','发起人','管理员','同事'].includes(field.value.trim());
  error.textContent=reserved?'请用自己的名字或昵称':'';
  save.disabled=reserved||!choice||!field.value.trim();
  for(const b of all('#creatorFaces button'))b.setAttribute('aria-pressed',String(+b.dataset.choice===choice))
 };
 for(const b of all('#creatorFaces button'))b.onclick=()=>{choice=+b.dataset.choice;update()};
 field.oninput=update;update();field.focus();
 form.onsubmit=async e=>{
  e.preventDefault();if(save.disabled)return;
  form.inert=true;save.textContent='保存中…';
  try{
   const result=await publishRequest('profile',{name:field.value.trim(),avatar:choice});
   localPut(creatorKey,JSON.stringify(result.creator));showCreator(result.creator);list();
   if(!modal.open||!form.isConnected)return;
   if(next)next();else{modal.close();toast('发起人署名已更新')}
  }catch(err){form.inert=false;save.textContent=label;error.textContent=err.message}
 }
}
showCreator(readCreator());
$('creatorButton').onclick=()=>editCreator();
window.addEventListener('storage',e=>{if(e.key===creatorKey&&!grant(online?.id)){showCreator(readCreator());list()}});

// Never put the device-wide publisher key in a URL. Each grant is for one room.
function grantKey(id,issued=false){return browserKey+(issued ? ':issued:' : ':grant:')+id}
function grant(id){return id&&localRead(grantKey(projectRoot(id)))}
function roomSecret(id){
 if(online?.id===id&&online.mail&&!mailSession()&&!grant(id))throw Error('请在「我的项目」登录发起人邮箱后继续。');
 return grant(id)||publisherKey()
}
function checkGrant(id,secret){
 return cloudRequest('/publish/access/'+id,JSON.stringify({secret}))
}
async function managementDialog(reset=false){
 if(!online)return;
 const id=projectRoot(online.id),delegated=grant(id),slot=grantKey(id,true);
 if(!creator&&!delegated)return editCreator(()=>managementDialog(),'保存并继续');
 if(reset&&!confirm('重置后，旧管理链接和通过它获得的管理权限都会失效。同事的看片链接不受影响。'))return;
 const ticket=busy('管理链接');
 try{
  let token=delegated||localRead(slot);
  if(!token||reset){
   token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
   await publishRequest('management/'+id,{token});
   if(!localPut(slot,token))throw Error('浏览器无法保存管理链接，请允许网站存储后重试。')
  }else await checkGrant(id,token);
  if(!valid(ticket)||!online||projectRoot(online.id)!==id)return;
  const url=onlineBase+'/manage#'+id+'.'+token;
  dialog('管理链接',`<p><strong>仅供自己使用，请勿发给同事。</strong></p>
   <p>在另一台设备打开，即可以发起人身份回复、更新反馈或关闭「${safe(title)}」的分享。拿到这条链接的人也有这些权限。</p>
   <p class="small">只恢复已分享的内容。本机草稿不会带过去。打开后请在「我的项目」里继续看片，地址栏不会保留密钥。</p>
   <div class="foot">${delegated?'':'<button id="rotateGrant" class="btn outline">重置管理链接</button>'}<button id="copyGrant" class="btn primary">${icon('copy')}复制管理链接</button></div>`);
  if($('rotateGrant'))$('rotateGrant').onclick=()=>managementDialog(true);
  $('copyGrant').onclick=async e=>{
   const button=e.currentTarget;
   try{await navigator.clipboard.writeText(url);button.textContent='已复制，请妥善保管'}
   catch{prompt('仅供自己使用，复制管理链接',url)}
  }
 }catch(e){if(valid(ticket))dialog('无法获取管理链接','<p>'+safe(e.message)+'</p>')}
}
$('management').onclick=()=>managementDialog();
async function openManagement(fragment){
 const ticket=busy('正在恢复管理权限');
 try{
  const match=/^#([a-f0-9]{48})\.([a-f0-9]{64})$/.exec(fragment);
  if(!match)throw Error('管理链接不完整，请重新复制。');
  const [,id,token]=match;
  const result=await checkGrant(id,token);
  if(!valid(ticket))return;
  const group=(await publishRequest('summary/'+id,{secret:token})).rooms;
  if(!valid(ticket))return;
  recordSummaries(group);
  const existing=desks().find(r=>r.channel?.id===id);
  const rec=existing||{key:'review-v2:room-'+id,channel:{id,pending:false}};
  if(localRead(grantKey(id,true))!==token){
   if(!localPut(grantKey(id),token))throw Error('请允许浏览器存储此网站的数据。');
   rec.channel.creator=result.creator
  }
  if(!localPut(rec.key+':online',JSON.stringify(rec.channel)))throw Error('无法保存项目，请检查浏览器存储空间。');
  modal.close();
  if(group[0]?.id&&group[0].id!==id)switchCut(group[0]);else await resumeDesk(rec,true)
 }catch(e){
  if(valid(ticket))dialog('无法恢复管理权限','<p>'+safe(e.message)+'</p>')
 }
}
const managementEntry=onlineActive&&location.pathname==='/manage';
if(managementEntry){
 const fragment=location.hash;
 history.replaceState(null,'','/');
 queueMicrotask(()=>fragment?openManagement(fragment):myProjects())
}

function mailPanel(expired=false){
 const logged=mailSession();
 if(logged&&!expired&&logged.expires>Date.now()){
  dialog('发起人邮箱',`<p>已登录 · ${safe(logged.label)}</p><p>登录期间新分享的项目会自动归到此邮箱。退出后，这台设备上的视频缓存、反馈记录和单独保存的管理链接仍会保留。</p><div class="foot"><button id="mailLogout" class="btn outline">退出登录</button><button id="mailBack" class="btn primary">我的项目</button></div><p role="alert" id="mailError"></p>`);
  $('mailBack').onclick=myProjects;
  $('mailLogout').onclick=async e=>{
   e.target.disabled=true;
   try{
    await cloudRequest('/mail/logout',JSON.stringify({secret:logged.secret}));
    localPut(mailKey,null);localPut(creatorKey,null);showCreator(null);list();myProjects()
   }catch(err){e.target.disabled=false;if($('mailError'))$('mailError').textContent=err.message}
  };
  return
 }
 dialog('发起人邮箱登录',`<p>首次登录会把本浏览器发起的在线分享关联到你的邮箱。换设备登录即可恢复这些项目和发起人身份。</p>
 <p class="small">仅限指定邮箱。同事无需登录。不会上传原片和本机草稿。</p>
 <form id="mailForm"><label for="mailAddress">邮箱地址</label><input type="email" id="mailAddress" required autocomplete="email" maxlength="254" placeholder="你的邮箱地址">
 <div id="codeBox" hidden><label for="mailCode">六位验证码</label><input id="mailCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="5 分钟内有效"></div>
 <p role="status" id="mailInfo">${logged?'登录已过期，请重新验证。':''}</p>
 <div class="foot"><button type="button" id="mailBack" class="btn outline">返回</button><button type="button" id="resendCode" class="btn outline" hidden>重新发送</button><button class="btn primary" id="mailNext">获取验证码</button></div></form>`);
 const form=$('mailForm'),address=$('mailAddress'),code=$('mailCode'),info=$('mailInfo'),button=$('mailNext'),resend=$('resendCode');
 let proof='',sending=false;
 const current=()=>form.isConnected&&modal.open;
 $('mailBack').onclick=()=>proof?mailPanel(expired):myProjects();
 address.focus();
 const send=async()=>{
  if(sending)return;
  sending=true;button.disabled=resend.disabled=true;address.readOnly=true;info.textContent='正在请求验证码…';
  try{
   const result=await cloudRequest('/mail/send',JSON.stringify({email:address.value.trim()}));
   if(!current())return;
   proof=result.proof;code.required=true;code.value='';$('codeBox').hidden=resend.hidden=false;button.textContent='验证并登录';
   info.textContent='如果是指定邮箱，请查收验证码。60 秒后可重新发送。';code.focus();
   setTimeout(()=>{if(current())resend.disabled=false},60000)
  }catch(e){info.textContent=e.message;address.readOnly=!!proof;resend.disabled=false}
  finally{sending=false;button.disabled=false}
 };
 resend.onclick=send;
 form.onsubmit=async e=>{
  e.preventDefault();if(sending)return;
  if(!proof)return send();
  let device;
  try{device=publisherKey(true)}catch(err){info.textContent=err.message;return}
  if(!localPut(mailKey+':test','1')){info.textContent='请允许浏览器存储登录信息。';return}
  localPut(mailKey+':test',null);
  sending=true;form.inert=true;info.textContent='正在恢复项目…';
  try{
   const result=await cloudRequest('/mail/verify',JSON.stringify({device,proof,code:code.value.trim()}));
   const label=address.value.trim().replace(/^(.).*@/,'$1***@');
   if(!localPut(mailKey,JSON.stringify({secret:result.secret,expires:result.expires,label})))throw Error('无法保存登录状态，请重新登录。');
   for(const rec of desks()){
    if(!rec.channel||grant(rec.channel.id))continue;
    localPut(rec.key+':online',JSON.stringify({...rec.channel,mail:true}));
   }
   if(online&&!grant(online.id))online.mail=true;
   if(result.creator){localPut(creatorKey,JSON.stringify(result.creator));if(!grant(online?.id))showCreator(result.creator);list()}
   if(current())myProjects()
  }catch(err){info.textContent=err.message;form.inert=false;sending=false;code.select()}
 }
}

// One stable public link and one local editing record per cut.
const summaries=new Map();
let cuts=[],focusUnread='',busyStatus=false;
function projectRoot(id){
 return (online?.id===id&&online.root)||summaries.get(id)?.root||id
}
function recordSummaries(rows){
 for(const r of rows)summaries.set(r.id,r);
 const count=[...summaries.values()].reduce((a,r)=>a+r.unread,0);
 $('inboxCount').hidden=!count;$('inboxCount').textContent=count.toLocaleString('en-US');
 $('projects').title=count?'我的项目 · '+count+' 条未读':'我的项目';
 reviewMeter()
}
async function scanProjects(){
 if(!onlineActive||document.hidden||(location.protocol==='file:'&&!online)||(!localRead(browserKey)&&!mailSession()))return;
 try{
  const result=await publishRequest('list',{},AbortSignal.timeout(10000));
  for(const id of summaries.keys())if(!grant(id)&&!result.rooms.some(r=>r.id===id))summaries.delete(id);
  recordSummaries(result.rooms)
 }catch{}
}
async function scanCut(){
 if(!online)return;
 const id=online.id;
 try{
  const rows=(await publishRequest('summary/'+id,{secret:roomSecret(id)})).rooms;
  if(id===online?.id)recordSummaries(rows)
 }catch{}
}
function unreadItems(){
 const r=summaries.get(online?.id);
 if(!r)return [];
 return onlineNotes.filter(n=>n.guest&&n.seq>r.guest_seen).map(n=>({id:n.id,at:n.created})).concat(
  onlineReplies.filter(m=>m.avatar!==0&&m.seq>r.reply_seen).map(m=>({id:m.note,at:m.created}))).sort((a,b)=>a.at-b.at)
}
function reviewMeter(){
 const r=summaries.get(online?.id),done=notes.filter(n=>n.done).length;
 $('reviewMeter').hidden=!ready||(!notes.length&&!r?.unread);
 $('progressLabel').textContent='已完成 '+done+' / '+notes.length+' · 待处理 '+(notes.length-done);
 $('doneMeter').max=notes.length||1;$('doneMeter').value=done;
 $('jumpUnread').hidden=$('markRead').hidden=!r?.unread;
 $('jumpUnread').textContent=(r?.unread||0)+' 条未读 ↓';
 const ids=new Set(unreadItems().map(n=>n.id));
 for(const el of all('.note'))el.classList.toggle('unseen',ids.has(el.dataset.note));
 if(focusUnread&&focusUnread===online?.id&&ids.size){focusUnread='';requestAnimationFrame(jumpUnread)}
}
let unreadIndex=0;
function jumpUnread(){
 const ids=[...new Set(unreadItems().map(n=>n.id))];
 if(!ids.length){pollReplies();return}
 const id=ids[unreadIndex++%ids.length];filter='all';flagOnly=false;list();
 if(id==='general')$('generalThread')?.scrollIntoView({block:'nearest'});
 else go(id)
}
$('jumpUnread').onclick=jumpUnread;
$('markRead').onclick=async()=>{
 if(!online)return;
 const id=online.id;
 try{
  const guest=Math.max(0,...onlineNotes.map(n=>n.seq||0)),reply=onlineSeq;
  await publishRequest('seen/'+id,{secret:roomSecret(id),guest,reply});
  if(online?.id===id){unreadIndex=0;await scanCut();toast('当前版本已读')}
 }catch(e){toast(e.message)}
};
async function changeStatus(n){
 if(busyStatus)return;
 const done=!n.done,token=onlineTag;
 if(online&&(n.guest||onlineNotes.some(m=>m.id===n.id))){
  const id=online.id;
  busyStatus=true;
  try{
   const result=await publishRequest('resolve/'+id,{secret:roomSecret(id),note:n.id,done,base:online.base});
   if(token!==onlineTag)return;
   if(result.base){online.base=result.base;localPut(channelKey(),JSON.stringify(online))}
   const m=onlineNotes.find(m=>m.id===n.id);if(m)m.done=done;
   scanCut()
  }catch(e){toast(e.message);return}finally{busyStatus=false}
 }
 n.done=done;list();save();paint()
}
function startReview(){
 dialog('发起看片',`<p>选择一段视频，先在本机看片、标注。确认发起后，才会上传并生成新的看片链接。</p>
 <div class="foot">${online?'<button class="btn outline" id="insteadCut">给当前项目上传新版</button>':''}<button class="btn primary" id="chooseReview">${icon('folder')}选择本地视频</button></div>`);
 $('chooseReview').onclick=()=>{modal.close();$('file').click()};
 if($('insteadCut'))$('insteadCut').onclick=versionsDialog
}
function versionButton(){
 $('open').lastElementChild.textContent=online?'发起看片':'打开视频';
 $('open').title=online?'发起新的看片项目':'打开本地视频';
 const button=$('versions');button.hidden=!online;
 if(!online)return;
 const cut=cuts.find(r=>r.id===online.id)?.cut||online.cut||1;
 button.textContent='V'+cut+(cuts[0]?.cut>cut?' · 有新版':innerWidth>950?' · 版本管理':'')+' ▾'
}
function switchCut(cut,unread=false){
 if(!canSwitch())return;
 const root=cut.root||cut.id;
 if(unread)focusUnread=cut.id;
 if(modal.open)modal.close();
 if(online?.id===cut.id){focusUnread='';if(unread)jumpUnread();return}
 let rec=desks().find(r=>r.channel?.id===cut.id);
 if(!rec)rec={key:'review-v2:room-'+cut.id,channel:{id:cut.id,pending:false,mail:!!mailSession()}};
 Object.assign(rec.channel,{root,cut:cut.cut});
 if(root!==cut.id&&grant(root))rec.channel.creator=online?.creator;
 resumeDesk(rec,true)
}
async function versionsDialog(){
 if(!online)return;
 const id=online.id,ticket=busy('版本管理');
 try{
  const rows=(await publishRequest('summary/'+id,{secret:roomSecret(id)})).rooms;
  if(!valid(ticket)||id!==online?.id)return;
  rememberCuts(rows);recordSummaries(rows);
  dialog('版本管理',`<p>同一个看片链接默认打开最新版。各版本的时间码、反馈和回复分开保留。</p>
   ${rows.map((r,i)=>`<button class="cutRow" data-cut="${i}"><b>V${r.cut}</b><span>${safe(r.title)}<small>已完成 ${r.done} / ${r.total}${r.unread?' · '+r.unread+' 条未读':''}</small></span><em>${!i?'最新 ':''}${r.id===id?'当前':'切换'}</em></button>`).join('')}
   <div class="foot"><button id="addCut" class="btn primary">＋ 上传新版本</button></div>`);
  for(const b of all('[data-cut]'))b.onclick=()=>switchCut(rows[+b.dataset.cut]);
  $('addCut').onclick=()=>$('newCutFile').click()
 }catch(e){if(valid(ticket))dialog('版本管理',`<p>${safe(e.message)}</p>`)}
}
function rememberCuts(rows){
 cuts=rows;
 if(!online)return;
 const now=rows.find(r=>r.id===online.id);
 if(now&&(now.root!==online.root||now.cut!==online.cut)){
  Object.assign(online,{root:now.root,cut:now.cut});localPut(channelKey(),JSON.stringify(online))
 }
 versionButton()
}
$('versions').onclick=versionsDialog;
$('newCutFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';
 if(!file||!online||!canSwitch())return;
 const id=online.id,src=URL.createObjectURL(file),probe=document.createElement('video'),ticket=busy('检查新版本');
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error()),15000);
   probe.onloadedmetadata=()=>{clearTimeout(timer);resolve()};
   probe.onerror=()=>{clearTimeout(timer);reject(Error())};probe.preload='metadata';probe.src=src
  });
  if(!probe.videoWidth||!Number.isFinite(probe.duration))throw Error();
  const rate=await readRate(file).catch(()=>0);
  if(!valid(ticket)||online?.id!==id)return;
  dialog('发布新版本',`<div class="launch"><b>V${(cuts[0]?.cut||1)+1}</b><strong>${safe(file.name)}</strong><small>${probe.videoWidth} × ${probe.videoHeight} · ${Math.round(probe.duration)} 秒</small></div>
   <p>确认后上传完整视频，原链接将打开新版本。旧版的反馈、标注和回复都保留在原版。</p>
   <div class="foot"><button class="btn outline" id="cancelCut">返回</button><button class="btn primary" id="confirmCut">上传并发布新版</button></div>`);
  $('cancelCut').onclick=versionsDialog;
  $('confirmCut').onclick=()=>uploadLink([],false,null,{file,rate:rate||25,root:projectRoot(id)})
 }catch{if(valid(ticket))dialog('无法播放新版本','<p>请选择可以播放的 MP4 或 WebM 视频，原版未改动。</p>')}
 finally{probe.removeAttribute('src');probe.load();URL.revokeObjectURL(src)}
};
if(onlineActive){
 setInterval(scanProjects,30000);
 document.addEventListener('visibilitychange',scanProjects);
 if(location.protocol!=='file:')queueMicrotask(scanProjects)
}
