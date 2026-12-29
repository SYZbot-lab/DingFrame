const CHUNK=6*1024*1024;
const common={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive','Vary':'Origin'};
const response=(body,status=200,headers={})=>new Response(body,{status,headers:{...common,...headers}});
const json=(data,status=200)=>response(JSON.stringify(data),status,{'Content-Type':'application/json;charset=utf-8'});
const fail=(msg,status=400)=>{throw json({error:msg},status)};
const html=s=>response(s,200,{'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src 'self' blob: data:; media-src 'self' blob: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
const random=()=>crypto.randomUUID().replaceAll('-','');
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(n=>n.toString(16).padStart(2,'0')).join('');
const query=(env,sql,...args)=>env.DB.prepare(sql).bind(...args);
const studioPage=/* STUDIO_HTML */ "";
const short=(s,max)=>typeof s==='string'?s.trim().slice(0,max):'';
const safeKey=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
async function parse(req,n=1450000){
 if(Number(req.headers.get('Content-Length'))>n)fail('内容过长');
 let data;try{const raw=await req.text();if(raw.length<=n)data=JSON.parse(raw)}catch{}
 if(!data||typeof data!=='object')fail('无法读取提交内容');return data
}
// A public viewing URL never grants editing or listing rights. Only a digest is stored.
async function ownerHash(secret,env){
 if(typeof secret==='string'&&/^z[a-f0-9]{63}$/.test(secret)){
  const session=await query(env,'SELECT owner FROM mail_sessions WHERE digest=? AND expires>?',await hash(secret),Date.now()).first();
  if(!session)fail('登录已过期，请在「我的项目」重新登录。',401);
  return session.owner
 }
 if(!safeKey(secret))fail('请在生成分享的浏览器中操作',403);
 return hash(secret)
}
async function requireRoom(env,secret,id,allowManager=true){
 if(!id)fail('缺少分享编号');
 const owner=await ownerHash(secret,env);
 const row=await query(env,'SELECT owner_hash,coalesce((SELECT management_hash FROM rooms p WHERE p.id=r.parent),management_hash) AS management_hash,published,parent FROM rooms r WHERE id=?',id).first();
 if(!row)fail('这条链接已关闭',410);
 if(row.owner_hash===owner)return;
 if(allowManager&&(row.published===1||row.parent)&&row.management_hash===owner)return;
 // Original rooms predate browser-specific ownership. Preserve access for previously approved browsers only.
 if(row.owner_hash==null&&await query(env,'SELECT 1 FROM publishers WHERE fingerprint=?',owner).first())return;
 fail('管理权限无效，请在原浏览器操作或使用最新的管理链接。',403)
}
async function reserve(req,env,bytes){
 // Limit anonymous traffic without retaining an IP address or a permanent visitor identifier.
 const now=Date.now(),period=Math.floor(now/600000);
 const slot=await hash(period+'-'+(req.headers.get('CF-Connecting-IP')||'shared'));
 await query(env,'DELETE FROM share_limits WHERE period<?',period-1).run();
 const count=await query(env,'INSERT INTO share_limits (slot,period,uploads,bytes) VALUES (?,?,1,?) ON CONFLICT(slot) DO UPDATE SET uploads=uploads+1, bytes=bytes+excluded.bytes WHERE uploads<24 AND bytes+excluded.bytes<=? RETURNING uploads',slot,period,bytes,10*1024**3).first();
 if(!count)fail('这个网络刚刚创建的分享较多，几分钟后可以再试。',429)
}
function validate(d){
 if(!d||!Array.isArray(d.notes)||d.notes.length>2000||!Number.isFinite(d.fps)||d.fps<=0||d.fps>240)fail('请检查帧率和反馈内容');
 let notes=d.notes.map(n=>{
  if(!n||typeof n.id!=='string'||n.id==='general'||n.id.startsWith('guest-')||!/^[A-Za-z0-9_-]{1,90}$/.test(n.id)||!Number.isFinite(n.t)||n.t<0||!Array.isArray(n.lines))fail('时间码无效');
  return {id:n.id,t:n.t,end:Number.isFinite(n.end)&&n.end>n.t?n.end:null,text:short(n.text,3000),flag:!!n.flag,done:!!n.done,lines:n.lines.map(l=>{
   if(!l||typeof l.color!=='string'||!['pen','circle','arrow','rect'].includes(l.type)||!/^#[a-fA-F0-9]{6}$/.test(l.color)||!Array.isArray(l.p)||!l.p.length||!l.p.every(p=>Array.isArray(p)&&p.length===2&&p.every(t=>Number.isFinite(t)&&t>=0&&t<=1)))fail('画面标记无效');
   return {type:l.type,color:l.color,p:l.p}
  })}
 });
 const result={title:short(d.title,150)||'视频反馈',fps:d.fps,notes};
 const snap=JSON.stringify(result);if(new TextEncoder().encode(snap).length>1400000)fail('标注数据较多，请减少手绘笔画再试');
 return {snap,title:result.title};
}
async function revoke(env,id){
 const row=await query(env,'SELECT parent,published FROM rooms WHERE id=?',id).first();
 if(!row)return json({ok:true});
 if(row.parent){
  if(row.published===1)fail('请从项目关闭全部版本。',409);
  return removeCut(env,id)
 }
 await query(env,'UPDATE rooms SET published=-1 WHERE id=? OR parent=?',id,id).run();
 const children=await query(env,'SELECT id FROM rooms WHERE parent=?',id).all();
 for(const child of children.results)await removeCut(env,child.id);
 return removeCut(env,id)
}
async function removeCut(env,id){
 const row=await query(env,'SELECT upload FROM rooms WHERE id=?',id).first();
 if(!row)return json({ok:true});
 await query(env,"UPDATE rooms SET published=-1 WHERE id=?",id).run();
 if(row.upload)await env.BUCKET.resumeMultipartUpload(id,row.upload).abort().catch(()=>{});
 await env.BUCKET.delete(id);
 await env.DB.batch([query(env,'DELETE FROM guest_notes WHERE room=?',id),query(env,'DELETE FROM replies WHERE room=?',id),query(env,'DELETE FROM rooms WHERE id=?',id)]);
 return json({ok:true})
}
async function update(env,id,data,base){
 const {snap,title}=validate(data),version=random();
 const r=await query(env,'UPDATE rooms SET snapshot=?, title=?, version=?, updated=? WHERE id=? AND published=1 AND (? IS NULL OR version=?)',snap,title,version,Date.now(),id,base||null,base||null).run();
 if(!r.meta.changes&&base)fail('其他设备已更新这条分享。本机修改仍保留，请先核对在线版本。',409);
 if(!r.meta.changes)fail('链接已关闭',410);
 return json({id,version})
}
const overview=`SELECT id,title,updated,published,coalesce(parent,id) AS root,cut,
 guest_seen,reply_seen,
 json_array_length(snapshot,'$.notes')+(SELECT count(*) FROM guest_notes g WHERE g.room=r.id) AS total,
 (SELECT count(*) FROM json_each(snapshot,'$.notes') WHERE json_extract(value,'$.done')=1)
  +(SELECT count(*) FROM guest_notes g WHERE g.room=r.id AND json_extract(g.note,'$.done')=1) AS done,
 (SELECT count(*) FROM guest_notes g WHERE g.room=r.id AND g.seq>guest_seen)
  +(SELECT count(*) FROM replies p WHERE p.room=r.id AND p.seq>reply_seen AND coalesce(p.avatar,1)<>0
    AND (p.note='general' OR p.note LIKE 'guest-%' OR EXISTS(SELECT 1 FROM json_each(snapshot,'$.notes') WHERE json_extract(value,'$.id')=p.note))) AS unread
 FROM rooms r WHERE published=1 AND `;
async function editions(env,id){
 return (await query(env,`SELECT id,cut,coalesce(parent,id) AS root FROM rooms WHERE published=1 AND
 (id=(SELECT coalesce(parent,id) FROM rooms WHERE id=?) OR parent=(SELECT coalesce(parent,id) FROM rooms WHERE id=?)) ORDER BY cut DESC`,id,id).all()).results
}
async function setStatus(env,id,d){
 if(typeof d.done!=='boolean'||typeof d.note!=='string'||d.note==='general')fail('无效的反馈');
 const value=JSON.stringify(d.done),revision=random();
 if(d.note.startsWith('guest-')){
  const result=await query(env,`UPDATE guest_notes SET note=json_set(note,'$.done',json(?)) WHERE room=? AND json_extract(note,'$.id')=?`,value,id,d.note).run();
  if(!result.meta.changes)fail('反馈不存在',404);
  await query(env,'UPDATE rooms SET activity=?,updated=? WHERE id=?',revision,Date.now(),id).run();
  return json({ok:true})
 }
 const result=await query(env,`UPDATE rooms SET snapshot=json_set(snapshot,
  (SELECT fullkey||'.done' FROM json_each(snapshot,'$.notes') WHERE json_extract(value,'$.id')=?),json(?)),version=?,updated=?
  WHERE id=? AND published=1 AND version=? AND EXISTS(SELECT 1 FROM json_each(snapshot,'$.notes') WHERE json_extract(value,'$.id')=?)`,
  d.note,value,revision,Date.now(),id,d.base||'',d.note).run();
 if(!result.meta.changes)fail('在线反馈有变动，请先核对最新版本。',409);
 return json({base:revision})
}
async function publish(req,env,op,id,part){
 if(req.method!=='POST')fail('需要提交请求',405);
 if(op==='part'){
  if(!/^\d{1,5}$/.test(part)||Number(req.headers.get('Content-Length'))>CHUNK+64)fail('上传分段无效');
  const bytes=await req.arrayBuffer();
  await requireRoom(env,new TextDecoder().decode(bytes.slice(0,64)),id);
  const row=await query(env,'SELECT upload,bytes FROM rooms WHERE id=? AND published=0',id).first();
  if(!row?.upload||+part<1||bytes.byteLength-64!==Math.min(CHUNK,row.bytes-(+part-1)*CHUNK))fail('分段长度不符，请重试');
  const upload=env.BUCKET.resumeMultipartUpload(id,row.upload);
  const uploaded=await upload.uploadPart(+part,bytes.slice(64));
  return json({partNumber:uploaded.partNumber,etag:uploaded.etag})
 }
 const d=await parse(req);
 const owner=await ownerHash(d.secret,env);
 if(op==='profile'){
  const creator=reviewer(d);
  await query(env,'INSERT INTO creator_profiles(owner_hash,name,avatar,revision) VALUES(?,?,?,?) ON CONFLICT(owner_hash) DO UPDATE SET name=excluded.name,avatar=excluded.avatar,revision=excluded.revision',owner,creator.name,creator.avatar,random()).run();
  return json({creator})
 }
 if(op==='list'){
  const result=await query(env,overview+'(owner_hash=? OR (owner_hash IS NULL AND EXISTS(SELECT 1 FROM publishers WHERE fingerprint=?))) AND published=1 ORDER BY updated DESC',owner,owner).all();
  return json({rooms:result.results})
 }
 if(op==='management'){
  await requireRoom(env,d.secret,id,false);
  if(!safeKey(d.token)||d.token===d.secret)fail('管理链接无效');
  const result=await query(env,'UPDATE rooms SET management_hash=? WHERE id=? AND published=1',await hash(d.token),id).run();
  if(!result.meta.changes)fail('分享已关闭',410);
  return json({ok:true})
 }
 if(op==='access'){
  const room=await query(env,'SELECT name,avatar FROM rooms LEFT JOIN creator_profiles c ON rooms.owner_hash=c.owner_hash WHERE id=? AND management_hash=? AND published=1',id,owner).first();
  if(!room)fail('管理链接已失效，请从原浏览器复制最新链接。',403);
  return json({creator:room.name?{name:room.name,avatar:room.avatar}:null})
 }
 if(op!=='begin')await requireRoom(env,d.secret,id);
 if(op==='summary'){
  const root=(await query(env,'SELECT coalesce(parent,id) root FROM rooms WHERE id=?',id).first()).root;
  return json({rooms:(await query(env,overview+'(id=? OR parent=?) ORDER BY cut DESC',root,root).all()).results})
 }
 if(op==='seen'){
  if(![d.guest,d.reply].every(n=>Number.isSafeInteger(n)&&n>=0))fail('读取位置无效');
  await query(env,'UPDATE rooms SET guest_seen=max(guest_seen,?), reply_seen=max(reply_seen,?) WHERE id=?',d.guest,d.reply,id).run();
  return json({ok:true})
 }
 if(op==='resolve')return setStatus(env,id,d);
 if(op==='discard'){
  const stopped=await query(env,'UPDATE rooms SET published=-1 WHERE id=? AND published=0',id).run();
  if(stopped.meta.changes)return removeCut(env,id);
  return json({ok:true})
 }
 if(op==='revoke')return revoke(env,id);
 if(op==='update')return update(env,id,d.data,d.base);
 if(op==='begin'){
  let parent=null,author=owner;
  if(d.parent){
   await requireRoom(env,d.secret,d.parent);
   const root=await query(env,'SELECT id,owner_hash FROM rooms WHERE id=? AND parent IS NULL AND published=1',d.parent).first();
   if(!root)fail('原项目已关闭',410);
   parent=root.id;author=root.owner_hash
  }
  if(!parent&&!await query(env,'SELECT 1 FROM creator_profiles WHERE owner_hash=?',owner).first())fail('请刷新页面，设置发起人的名字和头像。');
  const {snap,title}=validate(d.data);
  if(!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>CHUNK*10000)fail('文件大小不受支持');
  if(!['video/mp4','video/webm','video/quicktime','video/ogg'].includes(d.mime))fail('请使用浏览器可播放的 MP4 或 WebM 视频');
  await reserve(req,env,d.bytes);
  const room=random()+random().slice(0,16),up=await env.BUCKET.createMultipartUpload(room,{httpMetadata:{contentType:d.mime}});
  try{await query(env,'INSERT INTO rooms (id,title,snapshot,bytes,mime,upload,version,updated,owner_hash,parent) VALUES (?,?,?,?,?,?,?,?,?,?)',room,title,snap,d.bytes,d.mime,up.uploadId,random(),Date.now(),author,parent).run()}
  catch(e){await up.abort().catch(()=>{});throw e}
  return json({id:room,chunk:CHUNK})
 }
 if(op==='complete'){
  const row=await query(env,'SELECT upload,bytes,version,published,parent,cut FROM rooms WHERE id=?',id).first();
  if(!row||row.published<0)fail('链接已关闭',410);
  if(row.published===1)return json({id,version:row.version,cut:row.cut});
  if(!Array.isArray(d.parts)||d.parts.length!==Math.ceil(row.bytes/CHUNK))fail('还有分段没有上传');
  const result=await env.BUCKET.resumeMultipartUpload(id,row.upload).complete(d.parts);
  if(result.size!==row.bytes){await revoke(env,id);fail('视频长度不符，请重试')}
  const status=await query(env,`UPDATE rooms SET published=1,upload=NULL,updated=?,cut=CASE WHEN parent IS NULL THEN 1 ELSE
    (SELECT coalesce(max(cut),1)+1 FROM rooms r WHERE r.parent=rooms.parent AND r.published=1) END
    WHERE id=? AND published=0 AND (parent IS NULL OR EXISTS(SELECT 1 FROM rooms r WHERE r.id=rooms.parent AND r.published=1)) RETURNING cut`,Date.now(),id).first();
  if(!status){await env.BUCKET.delete(id);fail('分享已取消',410)}
  return json({id,version:row.version,cut:status.cut})
 }
 fail('找不到请求',404)
}
async function video(req,env,id){
 const row=await query(env,'SELECT bytes,mime FROM rooms WHERE id=? AND published=1',id).first();
 if(!row)return response('',410);
 const headers={'Content-Type':row.mime,'Accept-Ranges':'bytes','Content-Length':String(row.bytes),'Content-Disposition':'inline'};
 const value=req.headers.get('range');let range;
 if(value){
  const m=/^bytes=(\d*)-(\d*)$/i.exec(value);
  if(!m||(!m[1]&&!m[2]))return response(null,416,{'Content-Range':'bytes */'+row.bytes});
  const start=m[1]?Number(m[1]):Math.max(0,row.bytes-Number(m[2])),end=m[1]&&m[2]?Math.min(row.bytes-1,Number(m[2])):row.bytes-1;
  if(start>end)return response(null,416,{'Content-Range':'bytes */'+row.bytes});
  range={offset:start,length:end-start+1};
  headers['Content-Range']='bytes '+start+'-'+end+'/'+row.bytes;
  headers['Content-Length']=String(range.length)
 }
 if(req.method==='HEAD')return response(null,range?206:200,headers);
 const file=await env.BUCKET.get(id,range?{range}:undefined);
 if(!file)return response('',410);
 return response(file.body,range?206:200,headers)
}
// Guest feedback lives outside the owner's replaceable snapshot. Retrying a submission
// with the same nonce returns its first id, including after the owner updates the link.
function reviewer(d){
 const name=short(d.name,30).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g,'').trim();
 if(!name||!Number.isInteger(d.avatar)||d.avatar<1||d.avatar>18)fail('请刷新页面，填写名字并选择头像。');
 if(['发片人','发起人','管理员','同事'].includes(name))fail('请用自己的名字或昵称');
 return {name,avatar:d.avatar}
}
async function addFeedback(req,env,id){
 const d=await parse(req,112000);
 if(typeof d.nonce!=='string'||!/^[a-zA-Z0-9_-]{12,60}$/.test(d.nonce))fail('提交编号无效');
 if(!Array.isArray(d.lines)||d.lines.length>160||d.t>604800)fail('请检查时间码或减少笔画');
 const text=short(d.text,3000),{name,avatar}=reviewer(d);
 if(!text&&!d.lines.length)fail('请先在画面上标注或写下反馈');
 const checked=validate({fps:25,notes:[{id:'new',t:d.t,text,lines:d.lines}]});
 const created=Date.now(),note=JSON.stringify({...JSON.parse(checked.snap).notes[0],id:'guest-'+random(),guest:true,name,avatar,created});
 // Check the link state and limits within the insert to cover simultaneous submissions.
 await query(env,`INSERT OR IGNORE INTO guest_notes(room,nonce,note,created)
   SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE id=? AND published=1)
   AND (SELECT count(*) FROM guest_notes WHERE room=? AND created>?)<40
   AND (SELECT count(*)<1000 AND coalesce(sum(length(CAST(note AS BLOB))),0)<4194304 FROM guest_notes WHERE room=?)`,
   id,d.nonce,note,created,id,id,created-60000,id).run();
 const row=await query(env,'SELECT note FROM guest_notes WHERE room=? AND nonce=?',id,d.nonce).first();
 if(!row)fail('这条链接的反馈较多，请稍后再试或联系发片人。',429);
 return JSON.parse(row.note).id
}
async function review(req,env,id,url,creating){
 if(creating&&req.method!=='POST')fail('需要提交请求',405);
 if(!['GET','POST'].includes(req.method))fail('请求方式不支持',405);
 let addedId;
 if(creating){
  if(!await query(env,'SELECT 1 FROM rooms WHERE id=? AND published=1',id).first())fail('分享已关闭或链接无效',410);
  addedId=await addFeedback(req,env,id)
 }
 const room=await query(env,`SELECT snapshot,version,activity,c.name,c.avatar,c.revision,(SELECT coalesce(max(seq),0) FROM guest_notes WHERE room=rooms.id) AS latest
     FROM rooms LEFT JOIN creator_profiles c ON c.owner_hash=rooms.owner_hash WHERE rooms.id=? AND published=1`,id).first();
 if(!room)fail('分享已关闭或链接无效',410);
 const version=room.version+'-'+room.latest+'-'+(room.revision||'')+'-'+room.activity,same=!creating&&url.searchParams.get('v')===version;
 const data=JSON.parse(room.snapshot);
 if(room.revision)data.creator={name:room.name,avatar:room.avatar};
 if(!data.notes.length||await query(env,"SELECT 1 FROM replies WHERE room=? AND note='general' LIMIT 1",id).first()){
  data.notes.push({id:'general',text:'整片讨论',t:0,end:null,lines:[],flag:false,done:false})
 }
 if(room.latest&&(!same||req.method==='POST')){
  const {results}=await query(env,'SELECT seq,note FROM guest_notes WHERE room=? AND seq<=? ORDER BY seq',id,room.latest).all();
  data.notes.push(...results.map(r=>({...JSON.parse(r.note),seq:r.seq})));
  data.notes.sort((a,b)=>a.t-b.t)
 }
 const ids=new Set(data.notes.map(n=>n.id));
 if(!creating&&req.method==='POST'){
  const d=await parse(req,16000);
  if(!ids.has(d.note))fail('这条反馈已被移除，请刷新',409);
  const body=short(d.body,1500),nonce=short(d.nonce,60);
  if(d.secret)await requireRoom(env,d.secret,id);
  const {name,avatar}=d.secret?{name:'发片人',avatar:0}:reviewer(d);
  if(!body||!nonce)fail('请填写回复');
  const count=await query(env,'SELECT count(*) as n FROM replies WHERE room=? AND created>?',id,Date.now()-60000).first();
  if(count.n>=50)fail('回复频繁，请稍等一分钟',429);
  await query(env,'INSERT OR IGNORE INTO replies(room,note,name,body,created,nonce,avatar) VALUES (?,?,?,?,?,?,?)',id,d.note,name,body,Date.now(),nonce,avatar).run()
 }
 const since=same?Math.max(0,Number(url.searchParams.get('after'))||0):0;
 const {results}=await query(env,'SELECT seq,note,name,body,created,avatar FROM replies WHERE room=? AND seq>? ORDER BY seq LIMIT 500',id,since).all();
 return json({version,addedId,cuts:await editions(env,id),data:same?undefined:data,replies:results.filter(r=>ids.has(r.note)||r.note.startsWith('guest-')),last:results.at(-1)?.seq||since,more:results.length===500})
}
// The one allowed mailbox is configured server-side. Only digests are persisted.
const mailReady=env=>!!(env.OWNER_EMAIL&&env.RESEND_API_KEY);
async function mailAuth(req,env,op){
 if(op==='status')return json({enabled:mailReady(env)});
 if(req.method!=='POST')fail('需要提交请求',405);
 const d=await parse(req,2048),now=Date.now();
 if(op==='logout'){
  if(typeof d.secret==='string')await query(env,'DELETE FROM mail_sessions WHERE digest=?',await hash(d.secret)).run();
  return json({ok:true})
 }
 if(!mailReady(env))fail('尚未配置发信服务。原有的分享和管理链接仍可使用。',503);
 const address=env.OWNER_EMAIL.trim().toLowerCase();
 const account=await hash('address:'+address);
 if(op==='send'){
  const ip=await hash('mail:'+Math.floor(now/3600000)+':'+(req.headers.get('CF-Connecting-IP')||'local'));
  await query(env,'DELETE FROM mail_limits WHERE expires<?',now).run();
  const limit=async(slot,max,ttl)=>query(env,'INSERT INTO mail_limits VALUES (?,1,?) ON CONFLICT(slot) DO UPDATE SET used=used+1 WHERE used<? RETURNING used',slot,now+ttl,max).first();
  if(!await limit(ip,15,3600000))fail('请求较多，请稍后再试。',429);
  const proof=random()+random();
  if(short(d.email,254).toLowerCase()!==address)return json({proof});
  const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');
  const accepted=await query(env,`INSERT INTO mail_codes VALUES (?,?,?,?,0) ON CONFLICT(address_hash) DO UPDATE SET proof=excluded.proof,answer=excluded.answer,sent=excluded.sent,attempts=0 WHERE mail_codes.sent<=? RETURNING sent`,account,await hash(proof),await hash(proof+code),now,now-60000).first();
  if(!accepted)fail('请等待 60 秒再获取验证码。',429);
  if(!await limit('daily:'+Math.floor(now/86400000),12,86400000))fail('今日验证码发送次数已达上限。',429);
  let sent;
  try{
   sent=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:env.MAIL_FROM||'看片台 <onboarding@resend.dev>',to:[address],subject:'亮帧 Lightframe · 看片台登录验证码',text:'你的看片台验证码为 '+code+'，5 分钟内有效，仅限本人登录使用。请勿转发。如果不是你本人操作，请忽略本邮件。'}),signal:AbortSignal.timeout(12000)})
  }catch{}
  if(!sent?.ok)fail('邮件未能发出，请稍后再试或检查发信配置。',503);
  return json({proof})
 }
 if(op!=='verify'||!safeKey(d.proof)||typeof d.code!=='string'||!/^\d{6}$/.test(d.code))fail('请填写六位验证码。');
 const device=safeKey(d.device)?await hash(d.device):null;
 const proof=await hash(d.proof),answer=await hash(d.proof+d.code);
 const ok=await query(env,'DELETE FROM mail_codes WHERE address_hash=? AND proof=? AND answer=? AND attempts<5 AND sent>? RETURNING sent',account,proof,answer,now-300000).first();
 if(!ok){
  await query(env,'UPDATE mail_codes SET attempts=attempts+1 WHERE address_hash=? AND proof=? AND attempts<5',account,proof).run();
  fail('验证码错误或已失效，请核对邮箱和验证码。',401)
 }
 await query(env,'INSERT OR IGNORE INTO mail_accounts VALUES (?,?)',account,random()+random()).run();
 const {owner}=await query(env,'SELECT owner FROM mail_accounts WHERE address_hash=?',account).first();
 const secret='z'+(random()+random()).slice(1),expires=now+30*86400000;
 const statements=[];
 if(device){
  statements.push(query(env,'INSERT OR IGNORE INTO creator_profiles(owner_hash,name,avatar,revision) SELECT ?,name,avatar,revision FROM creator_profiles WHERE owner_hash=?',owner,device),
   query(env,'UPDATE rooms SET owner_hash=? WHERE published=1 AND (owner_hash=? OR (owner_hash IS NULL AND EXISTS(SELECT 1 FROM publishers WHERE fingerprint=?)))',owner,device,device))
 }
 statements.push(query(env,'DELETE FROM mail_sessions WHERE expires<?',now),query(env,'INSERT INTO mail_sessions VALUES (?,?,?)',await hash(secret),owner,expires));
 await env.DB.batch(statements);
 const creator=await query(env,'SELECT name,avatar FROM creator_profiles WHERE owner_hash=?',owner).first();
 return json({secret,expires,creator:creator||null})
}
async function route(req,env){
 const url=new URL(req.url),path=url.pathname;
 if(path==='/favicon.ico')return response(null,204);
 if(req.method==='OPTIONS')return response(null,204,{'Access-Control-Allow-Methods':'POST,GET,HEAD,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Range'});
 const auth=/^\/mail\/(status|send|verify|logout)$/.exec(path);
 if(auth)return mailAuth(req,env,auth[1]);
 if((path==='/'||path==='/manage'||path==='/connect')&&req.method==='GET')return html(studioPage);
 let m=/^\/publish\/(list|discard|summary|seen|resolve|profile|management|access|begin|part|complete|update|revoke)(?:\/([0-9a-f]{48})(?:\/(\d+))?)?$/.exec(path);
 if(m)return publish(req,env,m[1],m[2],m[3]);
 m=/^\/(watch|video|room|feedback)\/([0-9a-f]{48})$/.exec(path);
 if(!m)fail('链接无效',404);
 if(m[1]==='watch'){
  const id=m[2],cuts=await editions(env,id);
  const active=cuts.find(r=>r.id===url.searchParams.get('cut'))||cuts[0];
  return html(watchPage.replace('__ACTIVE_CUT__',active?.id||id).replace('__PROJECT_ROOT__',active?.root||id))
 }
 if(m[1]==='video')return video(req,env,m[2]);
 return review(req,env,m[2],url,m[1]==='feedback');
}
export default {async fetch(req,env){
 try{return await route(req,env)}catch(e){if(e instanceof Response)return e;console.error('review request failed',e.name,String(e.message).slice(0,125));return json({error:'在线服务暂时不可用，请稍后重试'},503)}
}};
const brandStyle=/* BRAND_STYLE */ "";
const frame=(main,script='',style='')=>`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer"><link rel="icon" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0OCA0OCI+PHJlY3QgeD0iMSIgeT0iNSIgd2lkdGg9IjQ2IiBoZWlnaHQ9IjM4IiByeD0iOSIgZmlsbD0iIzE5MTkxOSIvPjxwYXRoIGZpbGw9IiNmZjY3MWYiIGQ9Ik0xOCAxM0wzNiAyNCAxOCAzNVoiLz48L3N2Zz4=">
<title>亮帧 Lightframe · 在线反馈</title>
<style>
:root{color-scheme:dark;--base:#101113;--side:#18191c;--rail:#2b2d32;--dim:#a8acb5;--fg:#f4f5f6;--lime:#ffffff;--mono:"SF Mono",Menlo,Consolas,monospace}
*{box-sizing:border-box}body{margin:0;background:var(--base);color:var(--fg);font:16px/1.55 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}
[hidden]{display:none!important}header,.flex,.brand,button,.btn{display:flex;align-items:center;gap:10px}header{height:68px;border-bottom:1px solid var(--rail);padding:0 2vw;background:#161719;gap:20px}
.brand{font-weight:650;letter-spacing:1px;white-space:nowrap;font-size:19px}.brand svg{color:var(--lime);width:33px}
#name{font-weight:550;border-left:1px solid #42454a;padding-left:19px;text-overflow:ellipsis;white-space:nowrap;overflow:hidden}
#sync{white-space:nowrap;color:var(--dim);margin-left:auto;font-size:14px}#sync.on{color:var(--lime)}.grow{flex:1}
button,input,textarea,.btn{font:inherit;color:inherit;border:0;border-radius:8px;font-size:14px;padding:8px 12px;background:#2b2d32}
button,.btn{cursor:pointer;justify-content:center;font-weight:540;text-decoration:none}
button:hover,.btn:hover{filter:brightness(1.13)}a{color:var(--lime)}button:disabled{opacity:.5;cursor:default}.primary{background:var(--lime);color:#181818;font-weight:650}
textarea,input{border:1px solid #42454c;outline:0;resize:vertical;min-width:0}textarea:focus,input:focus{border-color:var(--lime)}
.box{margin:10vh auto;padding:clamp(18px,4vw,44px);max-width:min(590px,93vw);border:1px solid #34363b;border-radius:18px;background:#1c1d21}
h1,h2,p{margin:0}h1{font-size:1.65rem}h2{font-size:1.12rem}p{color:var(--dim);margin:14px 0 20px;overflow-wrap:anywhere}small{font-size:13px;color:var(--dim)}
.flex{flex-wrap:wrap}.row{border-top:1px solid #393c41;padding:14px 0;overflow-wrap:anywhere}.row .flex{margin-top:7px}
code{font:600 28px var(--mono);padding:12px 0;color:var(--lime);display:block;letter-spacing:3px}
@media(max-width:750px){header{height:54px;gap:10px;padding:0 14px}.brand{font-size:0;gap:0}.brand svg{width:26px}#name{padding-left:10px;font-size:14px}#sync{font-size:12px}}
${style}
${brandStyle}
</style></head><body>
<header><div class="brand" aria-label="亮帧 Lightframe"><span>亮帧</span></div><div id="name">在线反馈</div><select id="cuts" hidden aria-label="切换视频版本"></select><button hidden id="latestCut"></button><div id="sync"></div><button id="identity" title="修改名字和头像" aria-label="修改名字和头像" hidden></button></header>
${main}
<script>
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function post(path,data){
 const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const j=await res.json();if(!res.ok)throw Error(j.error||'网络异常');return j;
}
${script}</script></body></html>`;
const watchStyle=`
#cuts,#latestCut{font-size:13px;padding:6px 9px;background:#2b3030;color:var(--lime);border:1px solid #454d40;border-radius:8px;flex:none;white-space:nowrap}
#count{font-size:14px;line-height:1.5}
#replyAlert{font-size:12px;color:var(--lime);white-space:nowrap}
#summary:has(#replyAlert:not([hidden])) #copy{font-size:12px;padding:6px}
#feed article.fresh{box-shadow:inset 3px 0 var(--lime)}
#watchProgress{font-size:12px;color:var(--lime);font-weight:500;display:block}
@media(max-width:620px){header:has(#cuts:not([hidden])) #name,header:has(#latestCut:not([hidden])) #sync{display:none}#cuts,#latestCut{padding:5px}}

#join{max-width:min(470px,93vw);margin:clamp(12px,5vh,56px) auto;padding:clamp(19px,5vw,32px)}
#join h1{font-size:clamp(20px,4vw,24px)}
#join p{font-size:14px;margin:8px 0 21px}
#join label,#chooseFace{font-size:14px;font-weight:600}
#nickname{display:block;width:100%;font-size:16px;margin-top:7px;background:#141518;padding:11px}
#profileError{color:#ffae98}
#chooseFace{margin:19px 0 10px}
#faces{display:grid;grid-template-columns:repeat(6,1fr);gap:clamp(7px,2vw,13px)}
#faces button{padding:0;border-radius:50%;aspect-ratio:1;position:relative;background:white}
#faces .face{position:absolute;inset:0;width:100%;height:100%}
#faces button[aria-pressed=true]{outline:3px solid var(--lime);outline-offset:2px}
#faces button[aria-pressed=true]:after{content:"✓";position:absolute;bottom:-3px;right:-4px;color:#161616;background:var(--lime);border-radius:50%;font:bold 12px/18px sans-serif;width:18px;box-shadow:0 0 0 2px #191a1f}
#join .flex{margin-top:25px}#enter{flex:1;font-size:16px;padding:11px}
#join>small:last-child{display:block;text-align:center;margin-top:13px}
.face{width:26px;height:26px;border-radius:50%;vertical-align:middle;background:white}
#identity,.byline,.author{display:inline-flex;align-items:center;gap:7px;font-size:14px;overflow-wrap:anywhere}
#identity{padding:5px 9px;flex:none}#identity span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:12ch}
.byline{margin:5px 0 9px;color:#d7e5c8}
.reply .face{margin-right:7px}.reply b{overflow-wrap:anywhere}
.author{max-width:100%;white-space:normal}
@media(max-width:600px){#identity span{display:none}#identity{padding:0;border-radius:50%}#join{margin:12px auto}}

#watch{display:grid;grid-template-columns:minmax(0,1fr) clamp(355px,31vw,510px);height:calc(100dvh - 68px)}
#desk{padding:2vw;min-width:0;display:grid;grid-template-rows:minmax(0,1fr) auto auto;gap:16px}
#screen{background:#060607;position:relative;border-radius:10px;overflow:hidden;display:flex;justify-content:center;align-items:center}
video{width:100%;height:100%;position:absolute;inset:0;object-fit:contain}canvas{position:absolute;pointer-events:none}
#marks{position:relative;background:#36383e;height:6px;border-radius:6px;margin:6px 8px;cursor:pointer;touch-action:none}
#elapsed{position:absolute;height:6px;background:#d2d4d9;border-radius:5px;pointer-events:none}
#marks button{position:absolute;top:-4px;height:14px;width:14px;transform:translateX(-50%);border-radius:50%;background:var(--lime);padding:0;border:2px solid var(--base)}
#marks .marked{background:white;outline:1px solid var(--lime)}
#marks .flag{background:#ffba6c}
#desk .flex{min-height:40px;gap:10px}#at{font:14px var(--mono);color:var(--lime)}#hint{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#c4c6cd;font-size:14px}
aside{border-left:1px solid var(--rail);background:var(--side);min-height:0;display:flex;flex-direction:column}
aside>.flex{padding:18px 20px;border-bottom:1px solid var(--rail)}#feed{overflow:auto;overscroll-behavior:contain}
article{border-bottom:1px solid var(--rail);padding:18px 20px 20px;cursor:pointer}article.active{background:#232323;box-shadow:inset 3px 0 var(--lime)}
article p{margin:10px 0 14px;color:var(--fg);white-space:pre-line}
.tc{background:#ffffff11;color:var(--lime);font:14px var(--mono);padding:6px 8px}.flagtext{font-size:13px;color:#ffc281}
.thread{border-left:2px solid #494d47;padding-left:13px;margin:14px 0 0}
.reply{font-size:15px;padding:5px 0 10px}.reply b{font-size:14px;color:#d7d7d7}.reply small{margin-left:9px;font-size:12px}
.reply div{overflow-wrap:anywhere;white-space:pre-wrap;padding-top:4px}
.replybtn,.playbtn{padding:6px 10px}.replybtn{color:var(--lime);background:#ffffff13}
.compose{margin-top:12px;cursor:default}.compose textarea{display:block;width:100%;margin:8px 0;font-size:16px;min-height:76px}
.compose input{width:100%;font-size:15px}.compose small{display:block;margin-top:6px;color:#ffbd89}
#feed>.empty{padding:20px}
@media(max-width:800px){#watch{display:block;height:auto}#desk{position:sticky;top:0;z-index:2;background:var(--base);padding:10px 12px 8px;gap:9px}
#screen{height:min(52vw,38vh)}#hint{display:none}#desk .flex{gap:6px}#at{margin-right:auto}#desk button{font-size:13px}
#feed{overflow:visible}aside{border:0}article{padding:17px}aside>.flex{padding:11px 17px}.compose{scroll-margin-bottom:20px}
}
#desk{min-height:0}
#desk svg,#writeBox svg{width:18px;height:18px;flex-shrink:0}
#desk button{white-space:nowrap;gap:6px}
#desk #controls{flex-wrap:nowrap}
#hint{min-width:0}
#draw{font-weight:650;padding:8px 13px}
#draw kbd{font:11px/17px -apple-system,sans-serif;padding:0 5px;border:1px solid #293d1c47;color:#364524;border-radius:4px}
#screen.locked video,#marks.locked{pointer-events:none}
#ink.drawing{pointer-events:auto;cursor:crosshair;touch-action:none}
#drawing,#finishRow{height:40px;display:flex;justify-content:center;align-items:center;gap:5px;white-space:nowrap}
#drawing button{height:36px;width:37px;padding:0;background:transparent}
#drawing [data-tool]:hover,#undo:hover{background:#303236}
#drawing .divider{width:1px;height:19px;background:#45484f;margin:0 3px}
#drawing button[aria-pressed=true]{color:var(--lime);background:#363636}
#drawing [data-color]{width:28px;background:none!important}
#drawing [data-color]:before{content:"";width:15px;height:15px;border-radius:50%;background:var(--color)}
#drawing [data-color][aria-pressed=true]:before{outline:1px solid white;outline-offset:3px}
#drawing #drawDone{width:auto;padding:0 13px;color:#17200e;background:var(--lime);margin-left:4px;font-weight:650}
#finishRow{gap:14px}#resumeDraw{color:var(--lime)}
#writeBox{overflow:auto;padding:21px;min-height:0}
#writeBox .flex{gap:9px}
#writeBox .tc{font-size:13px;padding:6px 8px;border-radius:6px}
#writeBox p{margin:13px 0 18px;font-size:14px;color:#c5c9cf}
#writeBox input,#writeBox textarea{width:100%;font-size:16px;display:block;resize:vertical}
#writeBox textarea{margin:10px 0 14px;min-height:105px}
#writeBox small{display:block;color:#ffc281;margin-top:9px}
#writeBox h2{font-size:17px}
#draftState,.draftInfo{font-size:12px;color:#cacaca;margin:5px 0 9px}
#draftState:empty,.draftInfo:empty{display:none}
#writeBox b{color:var(--lime);font-size:13px;font-weight:500}
.author.creator{max-width:100%;vertical-align:middle;white-space:normal}
.creator b{min-width:0;overflow-wrap:anywhere}
.role{color:var(--lime);background:#ffffff15;border-radius:5px;padding:2px 6px;font-size:12px;white-space:nowrap}
.author{max-width:47%;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;color:#d2d2d2;font-size:14px}
.inklabel{display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#cccccc}
.inklabel svg{width:14px;height:14px}
#before svg,#after svg{display:none}
#before svg{transform:rotate(180deg)}
@media(max-width:1050px){#draw kbd{display:none}#desk .flex{gap:6px}#at{font-size:13px}}
@media(max-width:925px){
 #desk #before span,#desk #after span{display:none}#before svg,#after svg{display:block}
 #desk #before,#desk #after{padding:8px}
 #drawing{gap:2px}#drawing button{width:34px}
}
@media(max-width:800px){
 #writeBox{padding:12px 16px}#writeBox textarea{min-height:76px;margin:8px 0 10px}
 #writeBox p{margin:7px 0 11px}#writeBox input,#writeBox textarea{padding:9px}
 #writeBox .flex{gap:7px}
 #desk #draw{padding:9px 11px;font-size:14px}
 #at{font-size:12px}#desk #write{padding:9px 10px}
 #drawing .divider{display:none}#drawing{gap:1px}#drawing [data-color]{width:28px}
 #drawing #drawDone{padding:0 10px}
}
@media(max-width:370px){
 #desk #before,#desk #after{padding:7px 4px}#desk #draw,#desk #write{padding:8px 7px}#draw svg{display:none}
 #drawing button{width:29px}#drawing [data-color]{width:22px}
 #drawing #drawDone{padding:0 7px}
}
@media(max-height:520px) and (max-width:800px){#desk{position:relative}#screen{height:53vh}}
`;
const watchPage=frame(`<section id="gate" hidden>
 <div class="welcome">Lightframe<small>亮帧　协作看片台</small></div><form id="join" class="box">
  <h1 id="joinTitle">你希望大家怎么称呼你？</h1>
  <p>名字和头像会显示在你发出的反馈和回复旁。</p>
  <label for="nickname">名字或昵称</label>
  <input id="nickname" maxlength="30" required placeholder="输入同事熟悉的名字" autocomplete="off">
  <small id="profileError" role="alert"></small>
  <div id="chooseFace">选一个头像</div>
  <div id="faces" role="group" aria-labelledby="chooseFace"></div>
  <div class="flex"><button id="cancelProfile" type="button" hidden>取消</button><button type="submit" id="enter" class="primary" disabled>进入看片台</button></div>
  <small>无需注册 · 本浏览器会记住你的选择</small>
 </form>
</section>
<div hidden id="message" class="box"><h1>正在打开看片链接…</h1></div>
<main id="watch" hidden>
<section id="desk"><div id="screen"><video id="clip" controls playsinline preload="metadata"></video><canvas id="ink"></canvas></div>
<div id="marks"><div id="elapsed"></div></div>
<div id="controls" class="flex">
 <span id="at">00:00:00</span><span id="hint">点击反馈回看对应画面</span>
 <button id="before" title="上一条" aria-label="上一条"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg><span>上一条</span></button>
 <button id="after" title="下一条" aria-label="下一条"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg><span>下一条</span></button>
 <button id="write" title="在这一帧写反馈 C" disabled>写反馈</button>
 <button class="primary" id="draw" title="在这一帧画标注 D" disabled><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15L16.5 2.5a1.5 1.5 0 0 1 2 0l3 3a1.5 1.5 0 0 1 0 2L9 20l-6 1zM14 5l5 5M4 15l5 5M14 21h7"/></svg>画面标注<kbd aria-hidden="true">D</kbd></button>
</div>
<div id="drawing" role="group" aria-label="标注工具" hidden>
        <button data-tool="pen" title="画笔"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15L16.5 2.5a1.5 1.5 0 0 1 2 0l3 3a1.5 1.5 0 0 1 0 2L9 20l-6 1zM14 5l5 5M4 15l5 5M14 21h7"/></svg></button>
        <button data-tool="circle" title="圈选"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0"/></svg></button>
        <button data-tool="rect" title="矩形"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h18v16H3z"/></svg></button>
        <button data-tool="arrow" title="箭头"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20L20 4M8 4h12v12"/></svg></button>
        <span class="divider"></span>
        <button data-color="#ff574d" title="朱红"></button><button data-color="#ffdc46" title="黄色"></button><button data-color="#50f4db" title="薄荷"></button>
        <span class="divider"></span>
        <button id="undo" title="撤销上一步"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5L3 11l6 6M4 11h10q7 0 7 8"/></svg></button>
        <button id="drawDone">完成</button>
      </div>
<div id="finishRow" hidden><small id="sketchStatus">已暂停在反馈画面</small><button id="resumeDraw"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15L16.5 2.5a1.5 1.5 0 0 1 2 0l3 3a1.5 1.5 0 0 1 0 2L9 20l-6 1zM14 5l5 5M4 15l5 5M14 21h7"/></svg>画面标注</button></div>
</section>
<aside>
<div id="writeBox" hidden>
 <div class="flex"><h2>新反馈</h2><span class="tc" id="stamp"></span><span class="grow"></span><b id="inkStatus"></b></div>
 <p id="writeHint">在画面上拖动即可圈选。可以只发标注，也可以补充文字。</p>
 <div class="byline"></div>
 <textarea id="feedbackText" rows="3" maxlength="3000" placeholder="在这一帧写下反馈…" aria-label="反馈内容"></textarea>
 <div id="draftState" role="status"></div>
 <div class="flex"><small id="writeError" role="alert"></small><div class="grow"></div><button id="discard">取消</button><button id="sendNote" class="primary" disabled>发送反馈</button></div>
</div>
<div class="flex" id="summary"><h2 id="count">反馈</h2><div class="grow"></div><button id="replyAlert" hidden></button><button id="copy">复制链接</button></div><div id="feed"></div></aside></main>`,String.raw`
const rootId='__PROJECT_ROOT__',selected='__ACTIVE_CUT__';
const id=selected,api='/room/'+id,v=$('clip'),c=$('ink'),feed=$('feed');
let notes=[],fps=24,current='',version='',last=0,messages=[],dead=false,busy=false,until=null,jumpPending=false;
// Guests have no account. Track only threads joined in this browser, separately per cut.
const personalKey='review-threads:'+id;
let participated={};
try{participated=JSON.parse(localStorage.getItem(personalKey))||{}}catch{}
function trackThread(note,seq){
 if(!note)return;
 participated[note]=Math.max(participated[note]||0,seq);
 try{localStorage.setItem(personalKey,JSON.stringify(participated))}catch{}
}
function showAlerts(){
 const pending=messages.filter(m=>Object.hasOwn(participated,m.note)&&m.seq>participated[m.note]);
 $('replyAlert').hidden=!pending.length;
 $('replyAlert').textContent=pending.length+' 条新回复';
 $('replyAlert').onclick=()=>{
  if(draft||!pending.length)return;
  const target=pending[0].note;
  jump(notes.find(n=>n.id===target),false,true);
  trackThread(target,last);showAlerts()
 };
 for(const n of notes)$('r'+n.id)?.classList.toggle('fresh',pending.some(m=>m.note===n.id))
}
let creator=null;
function creatorLabel(){
 return '<span class="author creator">'+(creator?face(creator.avatar)+'<b>'+esc(creator.name)+'</b>':'')+'<span class="role">发起人</span></span>'
}
const faces=/* AVATARS */ [];
const face=i=>Number.isInteger(i)&&faces[i-1]?'<img class="face" src="'+faces[i-1][1]+'" alt="">':'';
const profileKey='reviewer:'+rootId;
let profile=null,choice=0;
function validName(value){
 const name=value.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g,'').trim();
 return ['发片人','发起人','管理员','同事'].includes(name)?'':name
}
function readProfile(storage,k){
 try{const p=JSON.parse(window[storage].getItem(k));if(p&&validName(p.name)&&face(p.avatar))return p}catch{}
}
function updateChoices(){
 for(const b of $('faces').children)b.setAttribute('aria-pressed',String(Number(b.dataset.face)===choice));
 const name=validName($('nickname').value);
 $('enter').disabled=!choice||!name;
 $('profileError').textContent=$('nickname').value&&!name?'请填写自己的名字或昵称。':''
}
function showProfile(){
 const prior=profile||readProfile('localStorage','reviewer-default');
 let previous='';try{previous=localStorage.getItem('reply-name')||''}catch{}
 $('nickname').value=prior?.name||previous;
 choice=prior?.avatar||0;
 $('joinTitle').textContent=profile?'修改名字和头像':'你希望大家怎么称呼你？';
 $('enter').textContent=profile?'保存修改':'进入看片台';
 $('cancelProfile').hidden=!profile;
 $('gate').hidden=false;$('watch').hidden=true;$('message').hidden=true;
 $('identity').hidden=true;updateChoices()
}
function displayProfile(){
 $('gate').hidden=true;
 $('identity').innerHTML=face(profile.avatar)+'<span>'+esc(profile.name)+'</span>';
 $('identity').hidden=false;
 if(version)$('watch').hidden=false;else $('message').hidden=false;
 updateByline()
}
function updateByline(){
 for(const el of document.querySelectorAll('.byline'))el.innerHTML=face(profile.avatar)+esc(profile.name)
}
$('faces').innerHTML=faces.map(([name],i)=>'<button type="button" data-face="'+(i+1)+'" aria-label="'+name+'" title="'+name+'">'+face(i+1)+'</button>').join('');
$('faces').onclick=e=>{const b=e.target.closest('button');if(b){choice=Number(b.dataset.face);updateChoices()}};
$('nickname').oninput=updateChoices;
$('join').onsubmit=e=>{
 e.preventDefault();const name=validName($('nickname').value);
 if(!choice||!name)return;
 profile={name,avatar:choice};
 try{sessionStorage.setItem(profileKey,JSON.stringify(profile))}catch{}
 try{localStorage.setItem('reviewer-default',JSON.stringify(profile))}catch{}
 displayProfile();refresh()
};
$('identity').onclick=()=>{if(!dead&&!sending){v.pause();showProfile()}};
$('cancelProfile').onclick=displayProfile;
function initializeProfile(){
 if(performance.getEntriesByType('navigation')[0]?.type==='reload'||new URLSearchParams(location.search).has('cut'))profile=readProfile('sessionStorage',profileKey);
 if(profile){displayProfile();refresh()}else showProfile()
}

const pad=x=>String(x).padStart(2,'0');
const tc=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60))+':'+pad(Math.floor((t%1)*fps+.0001));
const same=(t,b)=>Math.floor(t*fps+.0001)===Math.floor(b*fps+.0001);
const active=()=>notes.find(n=>n.id===current);
let draft=null,drawing=false,tool='circle',color='#ff574d',stroke=null,pointer=null,sending=false;
const field=$('feedbackText'),sendNote=$('sendNote');
const buttons=[...$('drawing').querySelectorAll('[data-tool],[data-color]')];
// Unsent feedback belongs only to this tab and this link. Never replay a POST on reload.
const sessionKey='review-watch:'+id;
if(!location.search&&performance.getEntriesByType('navigation')[0]?.type==='reload'){
 try{
  const old=sessionStorage.getItem('current-cut:'+rootId);
  if(old&&old!==id&&/^[a-f0-9]{48}$/.test(old)){
   const view=JSON.parse(sessionStorage.getItem('review-watch:'+old));
   if(view?.pending||view?.replies?.length)location.replace('/watch/'+rootId+'?cut='+old)
  }
 }catch{}
}
try{sessionStorage.setItem('current-cut:'+rootId,id)}catch{}
let resumeView=null,localError=false;
try{resumeView=JSON.parse(sessionStorage.getItem(sessionKey))}catch{}
const replyDrafts=new Map(resumeView?.replies||[]);
function saveView(includeStroke=false){
 if(dead)return;
 const pending=draft&&(field.value||draft.lines.length||stroke&&includeStroke)?{
  t:draft.t,lines:includeStroke&&stroke?[...draft.lines,stroke]:draft.lines,
  nonce:draft.nonce,text:field.value,drawing,tool,color
 }:null;
 const state={current,t:v.currentTime,pending:pending||resumeView?.pending||null,replies:[...replyDrafts]};
 try{sessionStorage.setItem(sessionKey,JSON.stringify(state));localError=false}
 catch{localError=!!(pending||replyDrafts.size)}
 if(draft)$('draftState').textContent=!pending?'':localError?'无法暂存，刷新前请先发送':'草稿已暂存到此标签页，尚未发送';
}
window.addEventListener('pagehide',()=>saveView(true));
window.addEventListener('beforeunload',e=>{
 if(dead)return;saveView(true);if(localError){e.preventDefault();e.returnValue=''}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveView(true)});
function drawUI(){
 const marked=!!draft?.lines.length;
 $('undo').disabled=!marked||sending;
 $('inkStatus').textContent=marked?'已附标注':'';
 $('sketchStatus').textContent=marked?'已附上画面标注':'已暂停在反馈画面';
 $('resumeDraw').lastChild.textContent=marked?'继续标注':'画面标注';
 $('writeHint').textContent=drawing?'在画面上拖动即可标注。可直接发送，也可以补充文字。':marked?'标注已保留。可以直接发送，也可以补充文字。':'写下反馈，或点「画面标注」在画面上圈画。';
 sendNote.disabled=sending||!!stroke||(!marked&&!field.value.trim());
 $('discard').disabled=field.disabled=$('resumeDraw').disabled=$('drawDone').disabled=sending;
 for(const b of buttons){
  b.disabled=sending;
  b.setAttribute('aria-pressed',String(b.dataset.tool===tool||b.dataset.color===color))
 }
 if(draft)saveView()
}
function setMode(on){
 drawing=on;stroke=null;pointer=null;
 $('drawing').hidden=!drawing;
 $('finishRow').hidden=!draft||drawing;
 c.classList.toggle('drawing',drawing);
 drawUI();paint()
}
function startNote(on,backup){
 if(dead||sending||!v.videoWidth||!Number.isFinite(v.duration))return;
 until=null;v.pause();
 if(!draft){
  draft={t:Math.min(v.currentTime,Math.max(0,v.duration-.0001)),lines:[],nonce:crypto.randomUUID()};
  field.value=backup?.text||'';$('writeError').textContent='';
  if(backup){
   draft={t:backup.t,lines:backup.lines,nonce:backup.nonce};tool=backup.tool;color=backup.color
  }
  $('stamp').textContent=tc(draft.t);
  $('summary').hidden=feed.hidden=$('controls').hidden=true;
  $('writeBox').hidden=false;
  $('screen').classList.add('locked');$('marks').classList.add('locked');$('marks').inert=true;
  v.controls=false;if(v.currentTime!==draft.t)v.currentTime=draft.t;
 }
 setMode(on);
 if(innerWidth<=800)window.scrollTo(0,0);
 if(!on&&!backup)field.focus()
}
function closeNote(){
 draft=null;
 $('summary').hidden=feed.hidden=$('controls').hidden=false;
 $('writeBox').hidden=true;
 $('screen').classList.remove('locked');$('marks').classList.remove('locked');$('marks').inert=false;
 v.controls=true;setMode(false);field.value='';saveView()
}
for(const b of buttons){
 if(b.dataset.color)b.style.setProperty('--color',b.dataset.color);
 b.onclick=()=>{if(b.dataset.color)color=b.dataset.color;else tool=b.dataset.tool;drawUI()}
}
$('draw').onclick=$('resumeDraw').onclick=()=>startNote(true);
$('write').onclick=()=>startNote(false);
$('drawDone').onclick=()=>{setMode(false);field.focus()};
$('discard').onclick=closeNote;
$('undo').onclick=()=>{draft.lines.pop();setMode(true)};
field.oninput=drawUI;
function point(e){
 const r=c.getBoundingClientRect();
 const clamp=x=>Math.max(0,Math.min(1,Math.round(x*10000)/10000));
 return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)]
}
c.onpointerdown=e=>{
 if(!drawing||!draft||sending||stroke||e.button!==0||!e.isPrimary)return;
 e.preventDefault();c.setPointerCapture(e.pointerId);pointer=e.pointerId;
 stroke={type:tool,color,p:[point(e)]};drawUI();paint()
};
function extend(e){
 const p=point(e);
 if(stroke.type==='pen'){
  const [x,y]=stroke.p.at(-1);
  if(Math.hypot(p[0]-x,p[1]-y)>.0007)stroke.p.push(p)
 }else stroke.p[1]=p
}
c.onpointermove=e=>{if(stroke&&e.pointerId===pointer){extend(e);paint()}};
c.onpointerup=e=>{
 if(!stroke||e.pointerId!==pointer)return;
 extend(e);draft.lines.push(stroke);stroke=null;pointer=null;
 $('writeError').textContent='';drawUI();paint()
};
c.onpointercancel=c.onlostpointercapture=e=>{
 if(e.pointerId===pointer){stroke=null;pointer=null;drawUI();paint()}
};
sendNote.onclick=async()=>{
 if(dead||sending||!draft||stroke||sendNote.disabled)return;
 sending=true;sendNote.textContent='发送中…';$('writeError').textContent='';drawUI();
 try{
  const payload={...draft,text:field.value.trim(),...profile};
  if(payload.lines.length>160||new Blob([JSON.stringify(payload)]).size>112000)throw Error('笔画较多，请撤销几笔后分条发送。');
  const j=await post('/feedback/'+id,payload);
  if(dead)return;

  trackThread(j.addedId,j.last);closeNote();apply(j);jump(notes.find(n=>n.id===j.addedId),false,true)
 }catch(e){if(!dead)$('writeError').textContent=e.message||'发送失败，请重试'}
 finally{if(!dead){sending=false;sendNote.textContent='发送反馈';drawUI()}}
};
field.onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey&&innerWidth>800){e.preventDefault();sendNote.click()}
};
document.addEventListener('keydown',e=>{
 if(!profile||!$('gate').hidden||dead||sending||e.isComposing||e.target.closest('input,textarea')||e.altKey)return;
 const k=e.key.toLowerCase();
 if(e.ctrlKey||e.metaKey){if(k==='z'&&drawing){e.preventDefault();$('undo').click()}return}
 if(k==='d'){e.preventDefault();drawing?$('drawDone').click():startNote(true)}
 if(k==='c'){e.preventDefault();startNote(false)}
 if(k==='escape'&&draft){if(drawing&&draft.lines.length)setMode(false);else if(!draft.lines.length&&!field.value.trim())closeNote()}
});
function paint(){
 const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);
 const n=draft||active();if(!n||!same(n.t,v.currentTime)||!v.paused)return;
 const w=c.width,h=c.height,s=Math.max(1,Math.min(w,h)/160);
 g.lineCap='round';g.lineJoin='round';g.lineWidth=s;g.shadowColor='#0008';g.shadowBlur=s*.75;
 for(const l of stroke?[...n.lines,stroke]:n.lines){
  let [x,y]=l.p[0],[a,b]=l.p[l.p.length-1];x*=w;y*=h;a*=w;b*=h;
  const dx=a-x,dy=b-y;g.beginPath();g.fillStyle=g.strokeStyle=l.color;
  if(Math.hypot(dx,dy)<s&&l.p.length<3){g.arc(x,y,s*1.45,0,Math.PI*2);g.fill();continue}
  if(l.type==='pen')l.p.forEach(([i,j],k)=>k?g.lineTo(i*w,j*h):g.moveTo(i*w,j*h));
  if(l.type==='rect')g.rect(x,y,dx,dy);
  if(l.type==='circle')g.ellipse(x+dx/2,y+dy/2,Math.abs(dx)/2,Math.abs(dy)/2,0,0,Math.PI*2);
  if(l.type==='arrow'){
   g.moveTo(x,y);g.lineTo(a,b);const t=Math.atan2(dy,dx),len=Math.min(5*s,Math.hypot(dx,dy)*.45);
   for(const r of [-.55,.55]){g.moveTo(a,b);g.lineTo(a-len*Math.cos(t+r),b-len*Math.sin(t+r))}
  }
  g.stroke()
 }
}
function resize(){
 if(!v.videoWidth)return;
 const r=v.videoWidth/v.videoHeight,w=Math.min(v.clientWidth,v.clientHeight*r);
 c.width=w*2;c.height=w*2/r;c.style.width=w+'px';c.style.height=w/r+'px';paint()
}
new ResizeObserver(resize).observe($('screen'));
function jump(note,play=false,scroll=false){
 if(!note||draft)return;
 current=note.id;v.pause();until=null;
 feed.querySelectorAll('article').forEach(a=>a.classList.toggle('active',a.id==='r'+current));
 document.querySelectorAll('#marks button').forEach(a=>a.classList.toggle('marked',a.dataset.id===current));
 $('hint').textContent=note.text||'请看画面标注';
 if(v.readyState){
  v.currentTime=Math.min(v.duration,play&&note.end==null?Math.max(0,note.t-2):note.t);
  if(play){until=note.end??Math.min(note.t+2,v.duration);v.play().catch(()=>{})}paint()
 }else jumpPending=true;
 if(scroll){const a=$('r'+current);if(a){if(innerWidth>800)a.scrollIntoView({block:'nearest'});else window.scrollTo({top:scrollY+a.getBoundingClientRect().top-$('desk').offsetHeight,behavior:'smooth'})}}
}
v.onloadedmetadata=()=>{
 $('draw').disabled=$('write').disabled=false;resize();markers();
 const state=resumeView;resumeView=null;
 if(!jumpPending&&state?.current&&notes.some(n=>n.id===state.current))current=state.current;
 const manual=jumpPending;jumpPending=false;jump(active()||notes[0]);
 if(!manual&&Number.isFinite(state?.t))v.currentTime=Math.max(0,Math.min(v.duration,state.t));
 if(state?.pending)startNote(state.pending.drawing,state.pending)
};
v.onpause=v.onseeked=paint;
v.onplay=()=>{if(draft)v.pause();paint()};
v.onseeking=()=>{if(draft&&!same(v.currentTime,draft.t))v.currentTime=draft.t};
v.ontimeupdate=()=>{
 if(dead)return;
 $('at').textContent=tc(v.currentTime);$('elapsed').style.width=(v.currentTime/v.duration*100)+'%';
 if(until!=null&&v.currentTime>=until){v.pause();v.currentTime=until;until=null}
};
v.onerror=()=>{if(!dead)$('hint').textContent='视频加载失败，请刷新或换用其他浏览器'};
function markers(){
 $('marks').querySelectorAll('button').forEach(x=>x.remove());
 if(!v.duration)return;
 notes.forEach(n=>{const el=document.createElement('button');el.dataset.id=n.id;el.title=tc(n.t)+' '+n.text;el.className=(n.flag?'flag ':'')+(n.id===current?'marked':'');el.style.left=Math.min(1,n.t/v.duration)*100+'%';el.onclick=()=>jump(n,false,true);$('marks').append(el)})
}
$('marks').onclick=e=>{if(e.target===$('marks')&&v.duration){until=null;v.currentTime=e.offsetX/$('marks').clientWidth*v.duration}};
$('before').onclick=()=>jump(notes[(notes.indexOf(active())-1+notes.length)%notes.length],false,true);
$('after').onclick=()=>jump(notes[(notes.indexOf(active())+1)%notes.length],false,true);
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.origin+'/watch/'+rootId);$('copy').textContent='已复制';setTimeout(()=>$('copy').textContent='复制链接',2100)}catch{prompt('复制看片链接',location.origin+'/watch/'+rootId)}};
function render(){
 const forms=[...feed.querySelectorAll('.compose')],focus=document.activeElement;
 feed.innerHTML=notes.map(n=>'<article id="r'+n.id+'" class="'+(current===n.id?'active':'')+'"><div class="flex"><button class="tc">'+tc(n.t)+(n.end!=null?' – '+tc(n.end):'')+'</button>'+(n.flag?'<b class="flagtext">重点</b>':'')+(n.done?'<small>已完成</small>':'')+(n.guest?'<span class="author">'+face(n.avatar)+esc(n.name)+'</span>':n.id==='general'?'':creatorLabel())+(n.lines.length?'<span class="inklabel">画面标注</span>':'')+'</div><p>'+esc(n.text||'请看画面标注')+'</p><div class="flex"><button class="playbtn">'+(n.end!=null?'播放片段':'回看前后')+'</button><span class="grow"></span><button class="replybtn">回复</button></div><div class="thread"></div></article>').join('')||'<p class="empty">发布者还没有添加反馈。</p>';
 forms.forEach(el=>{const card=$('r'+el.dataset.id);if(card){card.append(el);if(el.contains(focus))focus.focus({preventScroll:true})}});
 for(const n of notes){
  const saved=replyDrafts.get(n.id),card=$('r'+n.id);
  if(saved&&!card.querySelector('.compose'))form(card,n,saved)
 }
 $('before').disabled=$('after').disabled=!notes.length;markers()
}
function renderReplies(){
 showAlerts();
 $('count').textContent='反馈 '+notes.filter(n=>n.id!=='general').length.toLocaleString('en-US')+' · 回复 '+messages.length.toLocaleString('en-US');
 const items=notes.filter(n=>n.id!=='general');
 if(items.length)$('count').innerHTML+='<span id="watchProgress">已完成 '+items.filter(n=>n.done).length+' / '+items.length+' · 待处理 '+items.filter(n=>!n.done).length+'</span>';
 for(const n of notes){
  const slot=$('r'+n.id).querySelector('.thread');
  slot.innerHTML=messages.filter(m=>m.note===n.id).map(m=>'<div class="reply">'+(m.avatar===0?creatorLabel():face(m.avatar)+'<b>'+esc(m.name)+'</b>')+'<small>'+new Date(m.created).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+'</small><div>'+esc(m.body)+'</div></div>').join('');
  slot.hidden=!slot.innerHTML
 }
}
function form(card,n,saved){
 let el=card.querySelector('.compose');if(el){el.querySelector('textarea').focus();return}
 v.pause();el=document.createElement('div');el.className='compose';el.dataset.id=n.id;
 el.innerHTML='<div class="byline"></div><textarea maxlength="1500" placeholder="回复这条反馈…" aria-label="回复内容"></textarea><div class="flex"><span class="grow"></span><button class="cancel">取消</button><button class="primary">发送回复</button></div><small role="alert"></small>';
 const body=el.querySelector('textarea'),send=el.querySelector('.primary'),error=el.querySelector('small');
 body.value=saved?.body||'';
 const nonce=saved?.nonce||crypto.randomUUID();
 const info=document.createElement('div');info.className='draftInfo';info.setAttribute('role','status');body.after(info);
 function retain(){
  if(body.value)replyDrafts.set(n.id,{body:body.value,...profile,nonce});
  else replyDrafts.delete(n.id);
  saveView();
  info.textContent=!body.value?'':localError?'无法暂存，刷新前请先发送':'回复已暂存到此标签页，尚未发送'
 }
 if(saved)info.textContent='已恢复未发送的回复';
 body.oninput=retain;
 function clearReply(){replyDrafts.delete(n.id);el.remove();saveView()}
 const cancel=el.querySelector('.cancel');cancel.onclick=clearReply;
 send.onclick=async()=>{
  if(!body.value.trim()){body.focus();return}
  cancel.disabled=body.disabled=send.disabled=true;send.textContent='发送中…';error.textContent='';
  try{
    const previous=version,result=await post(api+'?v='+version+'&after='+last,{note:n.id,body:body.value,...profile,nonce});

    trackThread(n.id,result.last);clearReply();if(previous===version)apply(result);else refresh();
  }catch(e){error.textContent=e.message||'发送失败，请重试';cancel.disabled=body.disabled=send.disabled=false;send.textContent='重新发送'}
 };
 body.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey&&innerWidth>800){e.preventDefault();send.click()}};
 card.append(el);updateByline();if(!saved){body.focus();el.scrollIntoView({block:'nearest'})}
}
feed.onclick=e=>{
 const a=e.target.closest('article');if(!a||e.target.closest('.compose,.thread'))return;
 const n=notes.find(x=>x.id===a.id.slice(1));
 if(e.target.closest('.replybtn')){jump(n);form(a,n)}else if(!window.getSelection().toString())jump(n,!!e.target.closest('.playbtn'))
};
function chooseCut(next){
 if(sending||!next)return;
 saveView(true);
 if(localError){alert('草稿暂存失败，请先提交。');return}
 location.assign('/watch/'+rootId+'?cut='+next)
}
$('cuts').onchange=e=>chooseCut(e.target.value);
function updateCuts(cuts){
 if(!cuts?.length)return;
 const select=$('cuts'),latest=cuts[0];
 if(select.dataset.latest===latest.id)return;
 select.dataset.latest=latest.id;select.hidden=false;
 select.replaceChildren(...cuts.map(r=>new Option('V'+r.cut+(r.id===latest.id?' · 最新':''),r.id,false,r.id===id)));
 const jump=$('latestCut');jump.hidden=latest.id===id;jump.textContent='看最新 V'+latest.cut;jump.onclick=()=>chooseCut(latest.id)
}
function apply(j){
 updateCuts(j.cuts);
 if(dead)return;
 if(j.data){
  creator=j.data.creator||null;
  notes=j.data.notes;fps=j.data.fps;version=j.version;messages=[];last=0;
  $('name').textContent=j.data.title;document.title=j.data.title+' · 亮帧 Lightframe';
  $('message').hidden=true;$('watch').hidden=!$('gate').hidden;
  if(!v.getAttribute('src'))v.src='/video/'+id;
  if(!active())current='';render();paint()
 }
 const before=messages.length;
 for(const r of j.replies)if(r.seq>last)messages.push(r);
 last=Math.max(last,j.last);if(j.data||before!==messages.length)renderReplies();
 $('sync').textContent='已同步';$('sync').className='on'
}
async function refresh(){
 if(!profile||!$('gate').hidden||dead||busy||document.hidden)return;busy=true;const requested=version;
 try{
  const res=await fetch(api+'?v='+version+'&after='+last,{cache:'no-store'});
  if(res.status===410){
    dead=true;$('identity').hidden=true;$('gate').hidden=true;try{sessionStorage.removeItem(sessionKey)}catch{}draft=null;v.ontimeupdate=null;v.onloadedmetadata=null;v.pause();v.removeAttribute('src');v.load();$('watch').remove();$('message').hidden=false;
    $('message').innerHTML='<h1>分享已关闭</h1><p>这条链接已失效，请联系发片人。</p>';
    $('name').textContent='在线反馈';$('sync').textContent='';document.title='分享已关闭';return
  }
  if(!res.ok)throw Error();
  const j=await res.json();if(version===requested&&(j.data||version===j.version))apply(j)
 }catch{$('sync').textContent='正在重连';$('sync').className=''}finally{busy=false}
}
initializeProfile();setInterval(refresh,4000);document.addEventListener('visibilitychange',refresh);
`,watchStyle);
