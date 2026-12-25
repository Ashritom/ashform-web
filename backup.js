import {VERSION,widgetTypes,presets,wallpapers,clone,uid,defaultPrefs,safeUrl,freshState,dataKinds,upgradeState,normalWorkspaces} from './model.js';
import {fitRect,addPlacement,validateLayout} from './layout.js';
const encoder=new TextEncoder(),decoder=new TextDecoder(),MAX=64*1024*1024;
const table=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let i=0;i<8;i++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c;});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
// ZIP stored entries, standard CRC-32. Never extract paths to disk.
export function zipStore(entries){
 const chunks=[],central=[];let offset=0,cdsize=0;
 for(const [name,b] of Object.entries(entries)){
  const n=encoder.encode(name),data=b instanceof Uint8Array?b:encoder.encode(b),crc=crc32(data),h=new Uint8Array(30+n.length),v=new DataView(h.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,n.length,true);h.set(n,30);chunks.push(h,data);
  const ch=new Uint8Array(46+n.length),cv=new DataView(ch.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);ch.set(n,46);central.push(ch);offset+=h.length+data.length;cdsize+=ch.length;
 }
 const end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,central.length,true);ev.setUint16(10,central.length,true);ev.setUint32(12,cdsize,true);ev.setUint32(16,offset,true);
 const result=new Uint8Array(offset+cdsize+22);let pos=0;for(const c of [...chunks,...central,end]){result.set(c,pos);pos+=c.length;}return result;
}
export function unzipStore(bytes){
 if(bytes.length>MAX||bytes.length<22)throw Error('Invalid or oversized backup');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),entries=Object.create(null);let p=0,n=0;
 while(p+30<=bytes.length&&v.getUint32(p,true)===0x04034b50){
  if(++n>500||v.getUint16(p+8,true)!==0||(v.getUint16(p+6,true)&9))throw Error('Use an Ashform-generated (or Avenfold) backup (stored ZIP)');
  const crc=v.getUint32(p+14,true),size=v.getUint32(p+18,true),nl=v.getUint16(p+26,true),extra=v.getUint16(p+28,true);
  const start=p+30+nl+extra,end=start+size;if(end>bytes.length||size!==v.getUint32(p+22,true))throw Error('Corrupt archive');
  const name=decoder.decode(bytes.slice(p+30,p+30+nl));if(!/^(state\.json|assets\/[a-zA-Z0-9-]+\.(bin))$/.test(name)||Object.hasOwn(entries,name))throw Error('Unexpected archive path');
  const data=bytes.slice(start,end);if(crc32(data)!==crc)throw Error('Backup checksum mismatch');entries[name]=data;p=end;
 }
 if(!entries['state.json']||p+4>bytes.length||v.getUint32(p,true)!==0x02014b50||v.getUint32(bytes.length-22,true)!==0x06054b50)throw Error('Missing backup directory or manifest');
 const end=bytes.length-22,expectedCount=v.getUint16(end+10,true),expectedSize=v.getUint32(end+12,true),expectedStart=v.getUint32(end+16,true);
 if(expectedCount!==n||expectedStart!==p||expectedSize!==end-p||v.getUint16(end+20,true)!==0)throw Error('Invalid ZIP directory');
 let cursor=p,seen=0;while(cursor<end){if(cursor+46>end||v.getUint32(cursor,true)!==0x02014b50)throw Error('Corrupt directory');const nl=v.getUint16(cursor+28,true),el=v.getUint16(cursor+30,true),cl=v.getUint16(cursor+32,true);const name=decoder.decode(bytes.slice(cursor+46,cursor+46+nl));if(!Object.hasOwn(entries,name)||crc32(entries[name])!==v.getUint32(cursor+16,true))throw Error('Directory checksum mismatch');cursor+=46+nl+el+cl;seen++;}
 if(cursor!==end||seen!==n)throw Error('Invalid directory length');return entries;
}
const mimeOK=/^(image\/(png|jpeg|webp|gif|avif)|video\/(mp4|webm)|font\/(ttf|otf|woff2?|sfnt)|application\/(font-woff|x-font-ttf))$/;
export function dataUrlBytes(url){
 const match=/^data:([^;,]+);base64,([a-zA-Z0-9+/=]+)$/.exec(url);
 if(!match||!mimeOK.test(match[1]))throw Error('Unsupported media');
 return {mime:match[1],bytes:Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0))};
}
export function toDataURL(bytes,mime){
 if(!mimeOK.test(mime))throw Error('Unsupported media type');
 let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return 'data:'+mime+';base64,'+btoa(s);
}
export function exportBackup(state,workspaceId=null){
 const s=clone(state);s.prefs.sync=false;s.prefs.notifications=false;s.history=[];
 if(workspaceId){s.workspaces=s.workspaces.filter(w=>w.id===workspaceId);s.active=s.defaultWorkspace=s.workspaces[0].id;const used=new Set(s.workspaces.flatMap(w=>w.widgets.map(v=>v.dataId)));s.datasets=Object.fromEntries(Object.entries(s.datasets).filter(([id])=>used.has(id)));}
 if(workspaceId){const used=new Set();for(const w of s.workspaces){if(w.wallpaper.kind==='asset')used.add(w.wallpaper.id);if(w.appearance.font?.startsWith('asset:'))used.add(w.appearance.font.slice(6));for(const v of w.widgets)if(v.style.font?.startsWith('asset:'))used.add(v.style.font.slice(6));}for(const d of Object.values(s.datasets))if(['shortcuts','shortcut'].includes(d.type))for(const item of d.content)if(item.icon)used.add(item.icon);s.assets=Object.fromEntries(Object.entries(s.assets).filter(([id])=>used.has(id)));}
 const entries={};
 for(const [id,asset] of Object.entries(s.assets)){
  const {mime,bytes}=dataUrlBytes(asset.url);entries['assets/'+id+'.bin']=bytes;s.assets[id]={name:asset.name,mime};
 }
 for(const w of s.workspaces)for(const v of w.widgets){if(v.type==='weather')delete v.config.lastResult; if(widgetTypes[v.type][1]==='Browser')v.config.manage=false;}
 entries['state.json']=JSON.stringify(s);return zipStore(entries);
}
const isRecord=v=>v&&typeof v==='object'&&!Array.isArray(v);
const idOK=v=>typeof v==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(v);
const finite=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const forbidden=new Set(['__proto__','prototype','constructor']);
function scrub(v,depth=0){
 if(depth>24)throw Error('Backup nesting too deep');
 if(v===null||typeof v==='boolean'||typeof v==='number')return v;
 if(typeof v==='string'){if(v.length>20_000_000)throw Error('Backup value too large');return v;}
 if(Array.isArray(v)){if(v.length>5000)throw Error('Backup list too large');return v.map(x=>scrub(x,depth+1));}
 if(isRecord(v)){const o=Object.create(null);for(const [k,x] of Object.entries(v)){if(forbidden.has(k))throw Error('Unsafe backup key');o[k]=scrub(x,depth+1);}return o;}
 throw Error('Invalid backup value');
}
export function validateState(raw){
 const s=scrub(raw);if(!isRecord(s)||s.version!==VERSION||!Array.isArray(s.workspaces)||s.workspaces.length<1||s.workspaces.length>30||!isRecord(s.datasets)||!isRecord(s.assets))throw Error('Unsupported or invalid Ashform backup');
 if(!isRecord(s.prefs))throw Error('Invalid preferences');
 s.prefs={...defaultPrefs,...s.prefs,sync:false,notifications:false};s.welcome=false;s.history=[];
 if(!Array.isArray(s.prefs.engines)||s.prefs.engines.length>20||s.prefs.engines.some(e=>typeof e!=='string')||!isRecord(s.prefs.customEngines))throw Error('Invalid search preferences');
 for(const [name,url] of Object.entries(s.prefs.customEngines))if(typeof url!=='string'||!url.includes('{query}')||!safeUrl(url.replaceAll('{query}','test'))||name.length>80)throw Error('Invalid custom search provider');
 if(typeof s.prefs.locale!=='string')throw Error('Invalid locale');
 try{new Intl.DateTimeFormat(s.prefs.locale);}catch{throw Error('Invalid locale');}

 const wsIds=new Set(),widgetIds=new Set();
 for(const [id,d] of Object.entries(s.datasets)){
  if(!idOK(id)||!isRecord(d)||d.id!==id||!dataKinds.has(d.type)||typeof d.title!=='string')throw Error('Invalid dataset');
  if(d.type==='notes'){if(!isRecord(d.content)||typeof d.content.text!=='string'||d.content.text.length>2_000_000)throw Error('Invalid note');}
  else if(!Array.isArray(d.content)||d.content.some(i=>!isRecord(i)||!idOK(i.id)||(['tasks','goals'].includes(d.type)&&typeof i.text!=='string')))throw Error('Invalid dataset items');
  if(['shortcuts','shortcut'].includes(d.type)&&d.content.some(i=>!safeUrl(i.url)||typeof i.name!=='string'))throw Error('Invalid shortcut URL');
 }
 for(const w of s.workspaces){
  if(!idOK(w.id)||wsIds.has(w.id)||typeof w.name!=='string'||w.name.length>100||!isRecord(w.appearance)||!isRecord(w.wallpaper)||!Array.isArray(w.widgets)||w.widgets.length>60||!finite(w.base?.w,230,8000)||!finite(w.base?.h,1,20000))throw Error('Invalid workspace');
  wsIds.add(w.id);w.mode=['free','grid','hybrid'].includes(w.mode)?w.mode:'free';w.auto=w.auto!==false;w.allowOverlap=w.allowOverlap===true;w.isTemplate=w.isTemplate===true;const compact=w.variants?.compact;w.variants={};
  if(w.wallpaper.kind==='preset'&&!Object.hasOwn(wallpapers,w.wallpaper.id))w.wallpaper={kind:'preset',id:'verdant'};
  if(w.wallpaper.kind==='asset'&&!s.assets[w.wallpaper.id])throw Error('Missing wallpaper asset');
  for(const v of w.widgets){
   if(!idOK(v.id)||widgetIds.has(v.id)||!Object.hasOwn(widgetTypes,v.type)||!isRecord(v.rect)||!isRecord(v.config)||!isRecord(v.style))throw Error('Invalid widget');
   widgetIds.add(v.id);v.hidden=v.hidden===true;for(const k of ['x','y','w','h'])if(!finite(v.rect[k],0,20000))throw Error('Invalid widget dimensions');
   if(dataKinds.has(v.type)&&s.datasets[v.dataId]?.type!==v.type)throw Error('Missing widget data');
   if(widgetTypes[v.type][1]==='Browser')v.config.manage=false;
   v.runtime={}; // running timers are device-local sessions
  }
  if(compact?.base&&isRecord(compact.rects)&&finite(compact.base.w,230,8000)&&finite(compact.base.h,1,20000)&&w.widgets.every(v=>isRecord(compact.rects[v.id])&&['x','y','w','h'].every(k=>finite(compact.rects[v.id][k],0,20000)))&&validateLayout(w.widgets.map(v=>({...v,rect:compact.rects[v.id]})),compact.base,0,w.allowOverlap))w.variants.compact=compact;
  if(!validateLayout(w.widgets,w.base,Math.max(0,Number(w.appearance.gap)||0),w.allowOverlap)){
   const placed=[];for(const v of w.widgets){const put=addPlacement(placed,v,w.base,12,false,w.allowOverlap);v.rect=put.rect;w.base=put.bounds;placed.push(v);}
  }
 }
 if(!normalWorkspaces(s).length)throw Error('Backup must contain at least one workspace');if(!normalWorkspaces(s).some(w=>w.id===s.active))s.active=normalWorkspaces(s)[0].id;if(!normalWorkspaces(s).some(w=>w.id===s.defaultWorkspace))s.defaultWorkspace=s.active;
 for(const [id,a] of Object.entries(s.assets)){if(!idOK(id)||!isRecord(a))throw Error('Invalid asset');dataUrlBytes(a.url);}
 return upgradeState(s);
}
export function importBackup(bytes){
 const entries=unzipStore(bytes),raw=JSON.parse(decoder.decode(entries['state.json']));
 if(!isRecord(raw.assets))throw Error('Missing asset registry');
 for(const [id,a] of Object.entries(raw.assets)){const b=entries['assets/'+id+'.bin'];if(!b||!mimeOK.test(a.mime))throw Error('Missing or unsupported media');raw.assets[id]={name:String(a.name||'Asset'),url:toDataURL(b,a.mime)};}
 return validateState(raw);
}
export function mergeState(existing,incoming){
 const s=clone(existing),dmap={},amap={};
 for(const [id,d] of Object.entries(incoming.datasets)){const n=uid();dmap[id]=n;s.datasets[n]={...d,id:n};}
 for(const [id,a] of Object.entries(incoming.assets)){const n=uid();amap[id]=n;s.assets[n]=a;}
 for(const d of Object.values(s.datasets))if(['shortcuts','shortcut'].includes(d.type))for(const item of d.content)if(amap[item.icon])item.icon=amap[item.icon];
 for(const w of incoming.workspaces){const n=clone(w);n.id=uid();delete n.presetKey;delete n.switchShortcut;n.name=(n.name+' (imported)').slice(0,100);
  if(n.wallpaper.kind==='asset')n.wallpaper.id=amap[n.wallpaper.id];
  const vmap={};for(const v of n.widgets){const old=v.id;v.id=uid();vmap[old]=v.id;if(v.dataId)v.dataId=dmap[v.dataId];if(v.style.font?.startsWith('asset:'))v.style.font='asset:'+amap[v.style.font.slice(6)];}if(n.appearance.font?.startsWith('asset:'))n.appearance.font='asset:'+amap[n.appearance.font.slice(6)];if(n.variants?.compact)n.variants.compact.rects=Object.fromEntries(Object.entries(n.variants.compact.rects).filter(([id])=>vmap[id]).map(([id,r])=>[vmap[id],r]));
  s.workspaces.push(n);
 }if(s.workspaces.length>30)throw Error('Workspace limit exceeded');return s;
}
