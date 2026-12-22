import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {randomUUID} from 'node:crypto'

export function panelBridge(ctx, start){
  const pending=new Map()
  ctx.effect(()=>ctx.webServer.register({kind:'exact',path:'/opentv-studio/v1/panel',auth:'required',resource:request=>{
    const session=request.headers.get('x-opentv-session')
    const item=pending.get(session)
    if(!item||Date.now()>item.until)return new Response(null,{status:204})
    return Response.json(item,{headers:{'Cache-Control':'no-store'}})
  }}))
  const timer=setInterval(()=>{for(const [key,p] of pending)if(Date.now()>p.until)pending.delete(key)},30000)
  ctx.on('dispose',()=>{clearInterval(timer);pending.clear()})
  return {
    name:'opentv_dsh_open_panel',
    description:'Request the OpenTV right tab in the current DSH conversation. Pass a projectId to display an existing canvas. Does not generate media. The conversation must be visible.',
    parameters:{view:{type:'string',enum:['projects','assets','home','settings']},projectId:{type:'string'},canvasId:{type:'string'}},
    output:{schema:{type:'string'},render:(_,text)=>[{type:'text',text}]},
    async execute(args,exec){
      const session=exec.agent?.session?.id
      if(!session||exec.agent.session.header?.origin==='subagent')throw Error('Use the main conversation')
      if(args.canvasId&&!args.projectId)throw Error('canvasId requires projectId')
      if([args.projectId,args.canvasId].some(v=>v!==undefined&&!/^[a-zA-Z0-9_-]{1,128}$/.test(v)))throw Error('Invalid project or canvas ID')
      await start()
      pending.set(session,{...args,view:args.projectId?'canvas':args.view||'projects',id:randomUUID(),until:Date.now()+20000})
      return 'Panel request queued for this conversation for 20 seconds; display not confirmed.'
    }
  }
}
export async function bindTool(ctx,definition){
  const load=async()=>{
    try{return await import('@deepseek-ai/dsh-tools')}catch(e){
      if(!process.resourcesPath)throw e
      const entry=join(process.resourcesPath,'app.asar','dsh','node_modules','@deepseek-ai','dsh-tools','lib','index.js')
      return import(pathToFileURL(entry).href)
    }
  }
  const {defineTool}=await load()
  ctx.tools.register(defineTool(definition))
}
