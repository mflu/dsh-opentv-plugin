import {spawn} from 'node:child_process'
import {homedir} from 'node:os'
import {dirname,join,resolve,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {panelBridge,bindTool} from './panel.js'
export const inject=['webServer','tools']
const root=resolve(dirname(fileURLToPath(import.meta.url)), '..')
const runtime=join(homedir(),'.opentv','runtime','node_modules','node-win-x64','bin','node.exe')
const studio='http://127.0.0.1:41730'
export async function probe(port, request=fetch){
  const get=path=>request(studio+path,{redirect:'error',signal:AbortSignal.timeout(2000)})
  try {
    const res=await get('/api/health')
    if(!res.ok || res.headers.has('X-OpenTV-Auth'))return 'occupied'
    const data=await res.json().catch(()=>null)
    if(!data?.ok || !data.version || typeof data.projectsDir!=='string' || relative(join(homedir(),'OpenTVProjects'),data.projectsDir))return 'occupied'
    const page=await get('/?hostChrome=1')
    const policy=page.headers.get('content-security-policy')||''
    await page.body?.cancel()
    const allow=policy.split(';').map(x=>x.trim()).find(x=>x.startsWith('frame-ancestors '))
    return page.ok && allow?.split(/\s+/).includes('http://127.0.0.1:'+port)?'ready':'wrongPort'
  } catch(e){return e.cause?.code==='ECONNREFUSED'?'offline':'unavailable'}
}
export async function apply(ctx){
  const port=ctx.webServer.port
  let child, starting, disposed=false, error=false
  const state=async()=>({state:starting?'starting':await probe(port),owned:!!child,error})
  async function boot(){
    error=false
    if(await probe(port)!=='offline'||child||disposed)return
    if(!existsSync(runtime)||!existsSync(join(root,'web','dist','index.html'))||!existsSync(join(root,'server','index.ts'))){error=true;return}
    const env={OPENTV_DSH_PORT:String(port),OPENTV_PORT:'41730',HOST:'127.0.0.1',OPENTV_TELEMETRY:'0',OPENTV_HOST:'dsh'}
    for(const key of ['PATH','SystemRoot','USERPROFILE','HOME','APPDATA','LOCALAPPDATA','TEMP','TMP','COMSPEC','PATHEXT','ProgramFiles','ProgramFiles(x86)','ProgramData','HOMEDRIVE','HOMEPATH'])if(process.env[key])env[key]=process.env[key]
    child=spawn(runtime,['--experimental-strip-types','server/index.ts'],{cwd:root,env,windowsHide:true,stdio:'ignore'})
    const mine=child
    const clear=()=>{if(child===mine){child=null;error=!disposed}}
    mine.once('error',clear);mine.once('exit',clear)
    for(let i=0;i<60&&!disposed&&child===mine;i++){
      await delay(350)
      if(await probe(port)==='ready')return
    }
    if(child===mine&&!disposed){error=true;if(await probe(port)==='offline')mine.kill()}
  }
  function start(){return starting??=boot().catch(()=>{error=true}).finally(()=>{starting=null})}
  ctx.on('dispose',()=>{disposed=true;child?.kill()})
  ctx.effect(()=>ctx.webServer.register({kind:'exact',path:'/opentv-studio/v1/status',auth:'required',resource:async()=>Response.json(await state(),{headers:{'Cache-Control':'no-store'}})}))
  ctx.effect(()=>ctx.webServer.register({kind:'exact',path:'/opentv-studio/v1/start',auth:'required',handler:async(req,res)=>{
    if(req.method!=='POST'||req.headers['x-opentv-action']!=='start'||!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin)){res.writeHead(403);res.end();return}
    void start();res.writeHead(202);res.end()
  }}))
  const def=panelBridge(ctx,start)
  await bindTool(ctx,def)
  void start()
}
