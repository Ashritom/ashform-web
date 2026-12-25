import {presetCatalog,themes,wallpapers} from './catalog.js';
export {themes,wallpapers} from './catalog.js';
// Pure application state and widget registry. No browser APIs.
export const VERSION=1, BASE={w:1200,h:660}, GAP=12;
export const uid=()=>crypto.randomUUID();
export const clone=x=>structuredClone(x);
export const widgetTypes={
 clock:['Clock','Essentials','clock',110,64,310,148,{format:'inherit',zone:'',seconds:false,analog:false,depth:false}],
 date:['Date & calendar','Essentials','calendar',160,45,310,54,{month:false,firstDay:'sunday'}],
 greeting:['Greeting','Essentials','sun',130,46,300,65,{message:''}],
 search:['Search','Essentials','search',220,48,520,62,{engine:'inherit',switcher:true,suggestions:false,history:false}],
 shortcut:['Website shortcut','Essentials','external',74,66,105,100,{view:'single',labels:true,open:'inherit',icons:false,iconSize:46,iconShape:12,iconColor:'#ffffff',iconBackground:'#263f49'}],
 shortcuts:['Shortcuts','Essentials','grid',80,64,440,120,{view:'icons',labels:true,open:'inherit',icons:false}],
 tasks:['Tasks','Productivity','check',210,150,300,250,{}],
 notes:['Notes','Productivity','note',160,110,300,220,{preview:false}],
 pomodoro:['Pomodoro','Productivity','timer',190,160,270,250,{work:25,rest:5,cycles:4}],
 countdown:['Countdown','Productivity','timer',150,92,250,140,{name:'Event',target:''}],
 goals:['Daily goals','Productivity','target',190,140,270,220,{}],
 weather:['Weather','Information','cloud',150,105,280,200,{place:'',lat:null,lon:null,unit:'inherit',days:3}],
 stocks:['Stock watchlist','Information','chart',200,135,300,245,{symbols:'IBM,MSFT',}],
 world:['World clocks','Information','globe',180,100,280,190,{zones:'Asia/Kolkata,Europe/London,America/New_York'}],
 rss:['RSS feed','Information','news',210,140,320,250,{url:'',count:5}],
 calculator:['Calculator','Utilities','calculator',220,250,260,320,{}],
 unit:['Unit converter','Utilities','swap',210,150,300,180,{kind:'length'}],
 currency:['Currency converter','Utilities','swap',210,145,300,190,{from:'USD',to:'INR'}],
 timer:['Timer','Utilities','timer',160,130,240,190,{minutes:5}],
 stopwatch:['Stopwatch','Utilities','clock',185,132,280,230,{}],
 bookmarks:['Bookmarks','Browser','bookmark',210,130,300,250,{manage:false}],
 history:['History','Browser','history',210,130,300,240,{manage:false}],
 tabs:['Open tabs','Browser','tabs',210,130,300,240,{manage:false}],
 sessions:['Recently closed','Browser','history',210,130,300,200,{manage:false}],
 downloads:['Downloads','Browser','download',210,130,300,220,{manage:false}]
};
export const dataKinds=new Set(['shortcuts','shortcut','tasks','notes','goals']);
export const fonts=[['DM Sans','Professional'],['Cormorant','Editorial'],['Caveat','Handwritten'],['Bebas','Display'],['Fraunces','Expressive'],['DM Mono','Technical'],['system-ui','System']];
export const engines={Google:'https://www.google.com/search?q={query}',Bing:'https://www.bing.com/search?q={query}',DuckDuckGo:'https://duckduckgo.com/?q={query}',Brave:'https://search.brave.com/search?q={query}',Wikipedia:'https://en.wikipedia.org/w/index.php?search={query}',YouTube:'https://www.youtube.com/results?search_query={query}'};
export const baseStyle={font:'DM Sans',size:16,weight:400,italic:false,color:'#f2f6f4',surface:'#10252b',opacity:0.46,radius:18,border:'#ffffff',borderWidth:0,padding:12,shadow:false,letter:0,line:1.3,align:'center',textOpacity:1,textShadow:0,blend:'normal',surfaceMode:'auto',borderMode:'auto',textBgMode:'none',textBgColor:'#10252b'};
export const presets=Object.fromEntries(Object.entries(presetCatalog).map(([id,p])=>[id,{...p,style:{...baseStyle,...themes[p.theme]},types:p.layout.map(r=>r[0])}]));
export const defaultPrefs={name:'',locale:'en-IN',time:'12',date:'long',zone:'',temperature:'celsius',currency:'INR',units:'metric',open:'same',engine:'Google',engines:['Google','Bing','DuckDuckGo','Brave','Wikipedia','YouTube'],customEngines:{},focus:false,performance:'balanced',motion:true,notifications:false,sync:false,showSwitcher:true,shortcutEdit:'Alt+E',keyboard:true};
export function makeData(type,title){
 const content=type==='shortcut'?[{id:uid(),name:'Website',url:'https://example.com'}]:type==='shortcuts'?[{id:uid(),name:'Google',url:'https://google.com'},{id:uid(),name:'YouTube',url:'https://youtube.com'},{id:uid(),name:'GitHub',url:'https://github.com'},{id:uid(),name:'Wikipedia',url:'https://wikipedia.org'}]:type==='notes'?{text:'',format:'plain'}: [];
 return {id:uid(),type,title:title||widgetTypes[type][0],content};
}
export function makeWidget(type,dataId=null){
 const a=widgetTypes[type]; if(!a)throw Error('Unknown widget');
 return {id:uid(),type,title:a[0],dataId,rect:{x:0,y:0,w:a[5],h:a[6]},locked:false,hidden:false,style:{},config:clone(a[7]),runtime:{}};
}
export function makeWorkspace(state,key='verdant',name){
 key=Object.hasOwn(presets,key)?key:'verdant';const p=presets[key];
 const w={id:uid(),name:name||p.name,theme:key,originPreset:key,palette:p.theme,wallpaper:{kind:'preset',id:p.wallpaper},appearance:{...p.style,blur:0,brightness:100,saturation:100,dim:wallpapers[p.wallpaper]?.light?0:18,gradient:'#122932,#425f63',gap:12,margin:0},mode:'hybrid',auto:true,allowOverlap:false,base:{...BASE},widgets:[],variants:{}};
 for(const [type,x,y,ww,h,style={},config={}] of p.layout){
  let d=null;if(dataKinds.has(type)){d=makeData(type);state.datasets[d.id]=d;}
  const item=makeWidget(type,d?.id);
  item.rect={x,y,w:ww,h};item.style={...style};
  item.config={...item.config,...config};if(type==='search')item.style={opacity:.94,radius:16,font:'DM Sans',...item.style};
  if(type==='shortcuts')item.style={font:'DM Sans',size:15,...item.style};
  w.widgets.push(item);
 }
 return w;
}
export function freshState(){
 const s={version:VERSION,uiRevision:4,prefs:clone(defaultPrefs),workspaces:[],datasets:{},active:'',defaultWorkspace:'',welcome:true,assets:{},history:[]};
 const w=makeWorkspace(s,'verdant','Everyday');w.presetKey='verdant';s.workspaces=[w];s.active=s.defaultWorkspace=w.id;return s;
}
export function upgradeState(s){
 if((s.uiRevision||0)<2){for(const w of s.workspaces){for(const v of w.widgets){if(v.type==='search'&&v.config.switcher===false)v.config.switcher=true;}}}
 for(const w of s.workspaces){if((s.uiRevision||0)<3&&w.appearance.margin===20)w.appearance.margin=0;w.allowOverlap=w.allowOverlap===true;w.mode=['free','grid','hybrid'].includes(w.mode)?w.mode:'free';w.appearance={...baseStyle,...w.appearance};for(const v of w.widgets)v.hidden=v.hidden===true;}
 // Bind existing named preset workspaces without changing their layout, IDs or user data.
 if((s.uiRevision||0)<4){
  const seen=new Set();
  for(const w of normalWorkspaces(s)){
   const key=w.name==='Everyday'?'verdant':Object.keys(presets).find(k=>presets[k].name===w.name);
   if(key&&!seen.has(key)){w.presetKey=key;seen.add(key);}
   if(!w.originPreset)w.originPreset=w.presetKey||(Object.hasOwn(presets,w.theme)?w.theme:'verdant');
  }
 }
 const keys=new Set(),shortcuts=new Set();
 for(const w of s.workspaces){
  if(w.isTemplate||!Object.hasOwn(presets,w.presetKey)||keys.has(w.presetKey))delete w.presetKey;else keys.add(w.presetKey);
  if(w.isTemplate||!Number.isInteger(w.switchShortcut)||w.switchShortcut<1||w.switchShortcut>9||shortcuts.has(w.switchShortcut))delete w.switchShortcut;else shortcuts.add(w.switchShortcut);
  if(w.originPreset!=='blank'&&!Object.hasOwn(presets,w.originPreset))w.originPreset=w.presetKey||(Object.hasOwn(presets,w.theme)?w.theme:'verdant');
 }
 s.uiRevision=4;return s;
}
export const normalWorkspaces=s=>s.workspaces.filter(w=>!w.isTemplate);
export const activeWorkspace=s=>normalWorkspaces(s).find(w=>w.id===s.active)||normalWorkspaces(s)[0];
export function blankWorkspace(s,name='Untitled'){
 const temp={datasets:{}};const w=makeWorkspace(temp,'verdant',name);
 w.originPreset='blank';w.widgets=[];w.wallpaper={kind:'solid',color:'#13252e'};w.appearance.dim=0;return w;
}
export function cloneDesign(s,source,name,asTemplate=false){
 const w=duplicateWorkspace(s,source);w.name=name;w.isTemplate=asTemplate;
 for(const v of w.widgets){
  v.runtime={};
  if(dataKinds.has(v.type)){const prev=s.datasets[v.dataId];const d=makeData(v.type,v.title);
   if(['shortcut','shortcuts'].includes(v.type))d.content=clone(prev?.content||[]);
   s.datasets[d.id]=d;v.dataId=d.id;
  }
 }
 return w;
}
export function safeUrl(value){
 try {const raw=String(value).trim();const u=new URL(/^[a-z][a-z\d+.-]*:/i.test(raw)?raw:'https://'+raw);
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!u.hostname) return null;
 return u.href;}catch{return null;}
}
export function searchUrl(q,engine,prefs){
 q=String(q).trim();if(!q)return null;
 if(/^https?:\/\//i.test(q)||/^(?:[\w-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#].*)?$/i.test(q))return safeUrl(q);
 const tpl=prefs.customEngines[engine]||engines[engine]||engines.Google;
 if(!tpl.includes('{query}'))return null;
 return safeUrl(tpl.split('{query}').join(encodeURIComponent(q)));
}
export function applyPreset(w,key){
 const p=presets[key];if(!p)return;
 w.theme=key;w.palette=p.theme;w.wallpaper={kind:'preset',id:p.wallpaper};w.appearance={...w.appearance,...p.style,dim:wallpapers[p.wallpaper]?.light?0:18};
}
export function applyTheme(w,key){const theme=themes[key];if(!theme)return;w.palette=key;Object.assign(w.appearance,{surface:theme.surface,color:theme.color,accent:theme.accent,opacity:theme.opacity});for(const v of w.widgets){delete v.style.color;delete v.style.surface;}}
export function greetingText(p,now=new Date(),message=''){
 let hour=now.getHours();try{if(p.zone)hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:p.zone,hourCycle:'h23',hour:'numeric'}).format(now));}catch{}
 const base=message.trim()||(hour<12?'Good morning':hour<18?'Good afternoon':'Good evening');
 return base.replace(/[,.! ]+$/,'')+(p.name.trim()?', '+p.name.trim():'')+'.';
}
export function duplicateWorkspace(s,w){
 const c=clone(w);c.id=uid();c.name=w.name+' copy';delete c.presetKey;delete c.switchShortcut;
 const map={};for(const v of c.widgets){map[v.id]=uid();v.id=map[v.id];}
 c.variants=Object.fromEntries(Object.entries(c.variants||{}).filter(([,r])=>r?.base&&r?.rects).map(([k,r])=>[k,{base:r.base,rects:Object.fromEntries(Object.entries(r.rects).filter(([id])=>map[id]).map(([id,v])=>[map[id],v]))}]));
 s.workspaces.push(c);return c;
}
export const styleOf=(w,v)=>({...baseStyle,...w.appearance,...v.style});
export function clockText(date,config,prefs){
 const options={hour:'2-digit',minute:'2-digit',hour12:(config.format==='inherit'||!config.format?prefs.time:config.format)==='12'};
 if(config.seconds)options.second='2-digit';const zone=config.zone||prefs.zone;if(zone)options.timeZone=zone;
 try{return new Intl.DateTimeFormat(prefs.locale,options).format(date);}catch{return new Intl.DateTimeFormat('en',{hour:'2-digit',minute:'2-digit'}).format(date);}
}
export function safeColor(v,fallback='#ffffff'){return /^#[\da-f]{6}$/i.test(v||'')?v:fallback}
export function contrast(a,b){
 const l=h=>{const v=safeColor(h).slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];};
 return (Math.max(l(a),l(b))+.05)/(Math.min(l(a),l(b))+.05);
}

// Rotation is workspace-local; old daily settings remain compatible.
export const rotationHours=[1,3,6,12,24];
export function wallpaperInterval(r){return rotationHours.includes(Number(r?.hours))?Number(r.hours):24;}
export function localWallpaperDay(now=new Date()){return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;}
export function wallpaperDue(w,now=new Date()){
 const r=w.wallpaperRotation;if(r?.enabled!==true)return false;
 if(Number.isFinite(r.lastAt))return +now-r.lastAt>=wallpaperInterval(r)*3600000;
 return r.day!==localWallpaperDay(now);
}
export function restartWallpaperRotation(w,now=new Date()){
 if(w.wallpaperRotation?.enabled===true)w.wallpaperRotation={enabled:true,hours:wallpaperInterval(w.wallpaperRotation),lastAt:+now};
}
export function stepWallpaper(w,direction=1,now=new Date()){
 const ids=Object.keys(wallpapers);if(!ids.length)return false;
 const index=w.wallpaper.kind==='preset'?ids.indexOf(w.wallpaper.id):-1;
 const next=index<0?(direction<0?ids.length-1:0):(index+(direction<0?-1:1)+ids.length)%ids.length;
 w.wallpaper={kind:'preset',id:ids[next]};restartWallpaperRotation(w,now);return true;
}
export function rotateWallpaper(w,now=new Date()){
 return wallpaperDue(w,now)&&stepWallpaper(w,1,now);
}
// Missing built-ins are virtual until first opened; existing workspaces are never replaced.
export function presetEntries(s){
 const items=normalWorkspaces(s).map(w=>({id:w.id,key:w.presetKey||'',name:w.name,shortcut:w.switchShortcut||0,saved:true}));
 for(const [key,p] of Object.entries(presets))if(!items.some(x=>x.key===key))items.push({id:'',key,name:key==='verdant'?'Everyday':p.name,shortcut:0,saved:false});
 return items;
}
export function resolvePresetWorkspace(s,{id,key}){
 if(id){const w=normalWorkspaces(s).find(w=>w.id===id);if(!w)throw Error('Workspace is no longer available.');return w;}
 if(!Object.hasOwn(presets,key))throw Error('Unknown preset.');
 const found=normalWorkspaces(s).find(w=>w.presetKey===key);if(found)return found;
 if(s.workspaces.length>=30)throw Error('Workspace limit reached. Remove an unused workspace first.');
 const w=makeWorkspace(s,key,key==='verdant'?'Everyday':undefined);w.presetKey=key;s.workspaces.push(w);return w;
}
export function switchPresetWorkspace(s,target){const w=resolvePresetWorkspace(s,target);s.active=w.id;return w;}
export function assignWorkspaceShortcut(s,target,slot){
 if(!Number.isInteger(slot)||slot<0||slot>9)throw Error('Choose a shortcut from 1 to 9, or None.');
 const existing=slot&&normalWorkspaces(s).find(w=>w.switchShortcut===slot);
 const targetExisting=normalWorkspaces(s).find(w=>target.id?w.id===target.id:w.presetKey===target.key);
 if(existing&&existing.id!==targetExisting?.id)throw Error('That shortcut is already assigned to '+existing.name+'.');
 if(slot===0&&!targetExisting)return;
 const w=targetExisting||resolvePresetWorkspace(s,target);
 if(slot)w.switchShortcut=slot;else delete w.switchShortcut;
}
export function resetWorkspaceDesign(s,id){
 const old=normalWorkspaces(s).find(w=>w.id===id);if(!old)throw Error('Workspace is no longer available.');
 const key=old.originPreset||old.presetKey||old.theme;
 const next=key==='blank'?blankWorkspace(s,old.name):makeWorkspace(s,key,old.name);
 next.id=old.id;if(old.presetKey)next.presetKey=old.presetKey;if(old.switchShortcut)next.switchShortcut=old.switchShortcut;
 // Retain matching datasets (including notes/tasks); extra datasets remain in storage for recovery.
 const prior=old.widgets.filter(v=>v.dataId&&s.datasets[v.dataId]);
 for(const v of next.widgets){const index=prior.findIndex(x=>x.type===v.type);if(index>=0&&v.dataId){delete s.datasets[v.dataId];v.dataId=prior.splice(index,1)[0].dataId;}}
 s.workspaces[s.workspaces.indexOf(old)]=next;return next;
}
export function countdownFields(target){
 const d=new Date(target);if(!target||!Number.isFinite(+d))return {date:'',time:'09:00'};
 return {date:localWallpaperDay(d),time:String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
}
export function countdownTarget(date,time){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time))throw Error('Choose a valid date and time.');
 const d=new Date(date+'T'+time);const f=countdownFields(d);
 if(!Number.isFinite(+d)||f.date!==date||f.time!==time)throw Error('Choose a valid local date and time.');
 return d.toISOString();
}
