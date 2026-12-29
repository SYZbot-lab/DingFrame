import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from './dist/worker.js';

const get = path => worker.fetch(new Request('https://example.org'+path), {});
test('blank studio contains no embedded project or media',async()=>{
  const page=await (await get('/')).text();
  assert.ok(page.includes('id="movie"></script>'));
  assert.ok(page.includes('id="seed">{}</script>'));
  assert.ok(!page.includes('@@MOVIE@@'));
  assert.ok(page.includes('Lightframe'));
});
test('email login is opt-in',async()=>{
  assert.deepEqual(await (await get('/mail/status')).json(),{enabled:false});
});
test('unknown routes return 404',async()=>{
  assert.equal((await get('/unknown')).status,404);
});
test('schema initializes empty project tables',()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync('schema.sql','utf8'));
  for(const table of ['rooms','guest_notes','replies']){
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM '+table).get().n,0);
  }
  db.close();
});
