import test from 'node:test'
import assert from 'node:assert/strict'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {probe} from './index.js'
import {panelBridge} from './panel.js'
test('reject wrong host frame policy and unrelated services',async()=>{
  const mock=url=>url.endsWith('health')?Response.json({ok:true,version:'test',projectsDir:join(homedir(),'OpenTVProjects')}):new Response('',{headers:{'Content-Security-Policy':'frame-ancestors http://127.0.0.1:12345;'}})
  assert.equal(await probe(12345,mock),'ready')
  assert.equal(await probe(1234,mock),'wrongPort')
  assert.equal(await probe(12345,()=>Response.json({ok:true})),'occupied')
})
test('panel request routing, invalid input and disposal',async t=>{
  let route,dispose
  const def=panelBridge({webServer:{register:r=>{route=r}},effect:f=>f(),on:(_,fn)=>{dispose=fn}},async()=>{})
  t.after(dispose)
  const exec={agent:{session:{id:'a'}}}
  const read=id=>route.resource(new Request('http://localhost/',{headers:{'x-opentv-session':id}}))
  assert.equal(route.auth,'required')
  await assert.rejects(def.execute({canvasId:'c'},exec))
  await assert.rejects(def.execute({projectId:'../bad'},exec))
  await def.execute({projectId:'p',canvasId:'c'},exec)
  assert.equal(read('b').status,204)
  assert.equal((await read('a').json()).canvasId,'c')
  dispose();assert.equal(read('a').status,204)
})
