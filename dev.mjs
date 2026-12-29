import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import { createServer } from 'node:http';
import worker from './dist/worker.js';

// Ephemeral, loopback-only adapter for local development. No mail delivery.
const db=new DatabaseSync(':memory:');
db.exec(fs.readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
const DB={prepare(sql){const s=db.prepare(sql);return{bind(...a){return{first:()=>s.get(...a),run:()=>({meta:s.run(...a)}),all:()=>({results:s.all(...a)})}},all:()=>({results:s.all()}),run:()=>s.run()}},batch:arr=>arr.map(s=>s.run())};
const uploads={},files={};
const BUCKET={createMultipartUpload(id){return uploads[id]={uploadId:id,parts:[],uploadPart(n,buf){this.parts[n-1]=Buffer.from(buf);return{etag:'tag',partNumber:n}},complete(parts){files[id]=Buffer.concat(this.parts);delete uploads[id];return {size:files[id].length}},async abort(){delete uploads[id]}}},
resumeMultipartUpload(id){return uploads[id]},delete(id){delete files[id]},get(id,o){let data=files[id];if(o?.range)data=data.subarray(o.range.offset,o.range.offset+o.range.length);return {body:data}}};
const server=createServer(async(req,res)=>{
 if(req.headers.host!=='127.0.0.1:52839'||(req.headers.origin&&req.headers.origin!=='http://127.0.0.1:52839')){res.writeHead(403);res.end();return}
 const origin='http://127.0.0.1:52839';
 try{
 const chunks=[];for await(const b of req)chunks.push(b);
 const headers=new Headers(req.headers)
 const r=await worker.fetch(new Request(origin+req.url,{method:req.method,headers,body:chunks.length?Buffer.concat(chunks):undefined}),{DB,BUCKET});
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){console.log(e.message);res.writeHead(500);res.end()}
});server.listen(52839,'127.0.0.1',()=>console.log('http://127.0.0.1:52839/'));
