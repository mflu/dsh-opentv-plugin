window.__ModuleLoader__.load({id:'opentv-dsh',factory(require){
  const R=require('react'), h=R.createElement
  const origin=location.hostname==='localhost'?'http://localhost:41730':'http://127.0.0.1:41730', kind='opentv-studio', id='opentv.studio'
  const messages={
    waiting:['正在加载 OpenTV 工作台…','Loading OpenTV Studio…'],
    timeout:['服务正常，但工作台未响应。请重试或独立打开。','Studio did not respond. Retry or open separately.'],
    blocked:['当前窗口限制了嵌入，请独立打开。','Embedding is blocked in this window. Open separately.'],
    ready:['已连接','Connected'], starting:['正在启动…','Starting…'], offline:['未启动','Offline'],
    wrongPort:['当前 Studio 未允许此 DSH 端口嵌入。请退出独立 Studio，再点启动。','Close standalone Studio, then start it here to allow this DSH port.'],
    occupied:['端口被其他工作区或服务占用','Port occupied by another service or workspace'],
    unavailable:['无法验证服务，请检查插件状态','Cannot verify Studio. Check the plugin status.'],
    start:['启动 Studio','Start Studio'], retry:['重试','Retry'], loading:['连接中…','Connecting…'],
    settings:['模型设置','Models'],projects:['项目','Projects'],home:['首页','Home'],assets:['素材','Assets'],
    reload:['刷新','Reload'], split:['右侧打开 OpenTV','Open OpenTV beside chat'],
    manual:['请手动选中并复制','Select and copy manually'],copy:['复制提示词','Copy prompt for chat'],copied:['已复制，请粘贴到对话','Copied'],close:['关闭','Close'],
    failed:['启动失败，请检查本地 Node 和 OpenTV 构建','Check the local Node runtime and Studio build.'],
    open:['独立打开','Open separately'], error:['请先打开一个对话，再从右侧新标签页选择 OpenTV','Open a conversation and choose OpenTV from a new right tab.']
  }
  const theme=()=>document.documentElement.dataset.theme==='dark'||document.documentElement.classList.contains('dark')||getComputedStyle(document.documentElement).colorScheme==='dark'?'dark':'light'
  function Icon(){return h('svg',{viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor',strokeWidth:1.8,'aria-hidden':true},h('rect',{x:2,y:7,width:20,height:14,rx:3}),h('path',{d:'M3 7 21 2M10 11l5 3-5 3z',strokeLinejoin:'round'}))}
  return {inject:['slots','locale','sidebarRightTabs','sidebarRight'],apply(ctx){
    const t=k=>ctx.locale.resolveText({zh:messages[k][0],en:messages[k][1]})
    const btn={font:'inherit',color:'inherit',border:'1px solid transparent',background:'transparent',borderRadius:6,padding:'5px 8px',cursor:'pointer',whiteSpace:'nowrap'}
    const button=(label,fn,extra={})=>h('button',{type:'button',style:btn,onClick:fn,...extra},label)
    const targets=new Map(), seen=new Set(), watches=new Set()
    const getSession=p=>p.sessionId||p.session?.id||p.binding?.sessionId||p.session?.sessionId
    function Entry(props){
      const session=getSession(props)
      const anchor=R.useRef(null)
      R.useEffect(()=>{
        if(!session)return
        let active=true,timer;const abort=new AbortController()
        async function check(){
          try{
            if(document.hidden||!anchor.current?.getClientRects().length)return
            const res=await fetch('/opentv-studio/v1/panel',{headers:{'X-OpenTV-Session':session},cache:'no-store',signal:abort.signal})
            if(res.status!==200)return
            const item=await res.json()
            if(!active||seen.has(item.id)||!anchor.current?.getClientRects().length)return
            seen.add(item.id);if(seen.size>100)seen.delete(seen.values().next().value)
            targets.set(session,item)
            await ctx.sidebarRight.openTab(kind,{sessionId:session,params:item})
            if(active)for(const fn of watches)fn(session,item)
          }catch{if(active)set(true)}finally{if(active)timer=setTimeout(check,3000)}
        }
        void check();return ()=>{active=false;clearTimeout(timer);abort.abort();targets.delete(session)}
      },[session])
      const [failed,set]=R.useState(false)
      async function open(){try{await ctx.sidebarRight.openTab(kind);set(false)}catch{set(true)}}
      return h('div',{ref:anchor,style:{display:'flex',alignItems:'center'}},button([h(Icon,{key:'i'}),'OpenTV'],open,{title:t('split'),style:{...btn,display:'inline-flex',alignItems:'center',gap:5}}),failed&&h('small',{role:'alert'},t('error')))
    }
    function Panel(props){
      const session=getSession(props)
      const navigate=item=>{if(item&&item.until>Date.now())send('opentv:navigate',{view:item.view,projectId:item.projectId,canvasId:item.canvasId})}
      R.useEffect(()=>{const notify=(key,item)=>{if(key===session)navigate(item)};watches.add(notify);return ()=>watches.delete(notify)},[session])
      const frame=R.useRef(null), [status,set]=R.useState('loading'),[rev,reload]=R.useState(0),[draft,draftSet]=R.useState(''),[copied,copySet]=R.useState(false)
      const ready=status==='ready'
      const [stage,stageSet]=R.useState('waiting')
      const src=R.useMemo(()=>{
        const item=targets.get(session)
        const q=new URLSearchParams({hostChrome:'1',theme:theme(),view:'home',reload:String(rev)})
        if(item?.until>Date.now())for(const k of ['view','projectId','canvasId'])if(item[k])q.set(k,item[k])
        return origin+'/?'+q
      },[session,rev,ready])
      R.useLayoutEffect(()=>{
        stageSet('waiting')
        if(!ready)return
        const timer=setTimeout(()=>stageSet(s=>s==='waiting'?'timeout':s),12000)
        function handshake(e){
          if(e.origin!==origin||e.source!==frame.current?.contentWindow||e.data?.source!=='opentv-studio'||e.data.type!=='opentv:state')return
          clearTimeout(timer);stageSet('connected')
        }
        function blocked(e){if(e.effectiveDirective==='frame-src'&&e.blockedURI?.startsWith(origin))stageSet('blocked')}
        document.addEventListener('securitypolicyviolation',blocked)
        window.addEventListener('message',handshake)
        return ()=>{clearTimeout(timer);window.removeEventListener('message',handshake);document.removeEventListener('securitypolicyviolation',blocked)}
      },[ready,src])
      function send(type,params){frame.current?.contentWindow?.postMessage({source:'opentv-dsh',type,...params},origin)}
      const sync=()=>send('opentv:theme',{theme:theme()})
      R.useEffect(()=>{
        let timer,alive=true;const controller=new AbortController()
        async function poll(){
          let s='unavailable'
          try{const r=await fetch('/opentv-studio/v1/status',{cache:'no-store',signal:controller.signal});if(r.ok){const d=await r.json();s=d.error&&d.state==='offline'?'failed':d.state}}catch{}
          if(alive){set(s);timer=setTimeout(poll,s==='starting'?900:7000)}
        }
        function receive(e){if(e.origin===origin&&e.source===frame.current?.contentWindow&&e.data?.source==='opentv-studio'&&e.data.type==='opentv:agent-prompt'&&typeof e.data.prompt==='string'){draftSet(e.data.prompt);copySet(false)}}
        const observer=new MutationObserver(sync);observer.observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme','style']})
        window.addEventListener('message',receive);void poll()
        return ()=>{alive=false;controller.abort();clearTimeout(timer);observer.disconnect();window.removeEventListener('message',receive)}
      },[rev])
      async function start(){set('starting');try{const r=await fetch('/opentv-studio/v1/start',{method:'POST',headers:{'X-OpenTV-Action':'start'}});if(!r.ok)throw Error();reload(v=>v+1)}catch{set('unavailable')}}
      return h('section',{style:{height:'100%',minHeight:0,width:'100%',display:'flex',flexDirection:'column',fontSize:13}},
        h('style',null,'.otv-bar button:hover,.otv-bar a:hover{background:color-mix(in srgb,currentColor 9%,transparent)!important}.otv-bar a{color:inherit}'),
        h('div',{className:'otv-bar',style:{display:'flex',alignItems:'center',flexWrap:'wrap',padding:6,gap:2}},h(Icon),h('strong',{style:{margin:'0 8px'}},'OpenTV'),
          ready&&stage==='connected'&&['home','projects','assets','settings'].map(view=>button(t(view),()=>send('opentv:navigate',{view}),{key:view})),
          button('↻',()=>reload(v=>v+1),{title:t('reload'),'aria-label':t('reload'),style:{...btn,marginLeft:'auto'}}),
          (ready||status==='wrongPort')&&h('a',{href:origin,target:'_blank',rel:'noopener noreferrer',title:t('open'),'aria-label':t('open'),style:{padding:6}},'↗')),
        draft&&h('div',null,h('textarea',{readOnly:true,value:draft,style:{width:'100%'}}),button(t(copied==='manual'?'manual':copied?'copied':'copy'),async()=>{try{await navigator.clipboard.writeText(draft);copySet(true)}catch{copySet('manual')}}),button(t('close'),()=>draftSet(''))),
        ready?h('div',{style:{position:'relative',flex:'1 1 auto',minHeight:0,width:'100%'}},
          h('iframe',{ref:frame,key:src,src,title:'OpenTV Studio',onLoad:sync,style:{position:'absolute',inset:0,width:'100%',height:'100%',border:0,display:'block',visibility:stage==='connected'?'visible':'hidden'}}),
          stage!=='connected'&&h('div',{role:'status',style:{position:'absolute',inset:0,display:'grid',placeContent:'center',textAlign:'center',padding:16}},
            h('p',null,t(stage)),h('div',null,stage!=='waiting'&&button(t('retry'),()=>reload(v=>v+1),{style:{...btn,borderColor:'currentColor'}}),
              h('a',{href:origin,target:'_blank',rel:'noopener noreferrer',style:{color:'inherit',padding:10}},t('open')+' ↗')))):
          h('div',{role:'status',style:{margin:'auto',padding:24,textAlign:'center'}},h('p',null,t(status)),['offline','failed'].includes(status)&&button(t('start'),start,{style:{...btn,borderColor:'currentColor'}})))
    }
    const slot=(spec,component)=>ctx.slots.inject(spec.name,()=>ctx.slots.register(spec,component))
    slot({name:'main',key:'opentv'},Panel)
    slot({name:'sidebar.panellist',id:'opentv',label:'OpenTV',order:-90},Icon)
    ctx.effect(()=>ctx.sidebarRightTabs.register({id,kind,title:()=> 'OpenTV',keepMounted:true,guide:[{id:'studio',order:-20,title:()=> 'OpenTV',description:()=>t('split')}]}))
    slot({name:'sidebar.right.pane.tab',key:id},Panel)
    slot({name:'conversation.composer.dock',id:'opentv-split',order:10},Entry)
  }}
}})
