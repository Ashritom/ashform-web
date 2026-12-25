const ext=globalThis.browser?.runtime?.id?globalThis.browser:globalThis.chrome?.runtime?.id?globalThis.chrome:null;
export const isExtension=!!ext;
export const providerHosts={weather:['https://api.open-meteo.com/*','https://geocoding-api.open-meteo.com/*'],stocks:['https://www.alphavantage.co/*'],currency:['https://api.frankfurter.dev/*']};
export const widgetPermission={bookmarks:'bookmarks',history:'history',tabs:'tabs',sessions:'sessions',downloads:'downloads'};
export async function hasPermission(type,origins=[]){
 if(!ext)return !widgetPermission[type];
 const p=widgetPermission[type];const query=p?{permissions:[p]}:{origins:origins.length?origins:providerHosts[type]||[]};
 if(!(query.permissions?.length||query.origins?.length))return true;
 try{return await ext.permissions.contains(query);}catch{return false;}
}
export async function requestPermission(type,origins=[]){
 if(!ext)return !widgetPermission[type];
 const p=widgetPermission[type];const q=p?{permissions:[p]}:{origins:origins.length?origins:providerHosts[type]||[]};
 if(!(q.permissions?.length||q.origins?.length))return true;
 try{return await ext.permissions.request(q);}catch{return false;}
}
export async function revoke(type,origins=[]){
 if(!ext)return false;const p=widgetPermission[type];try{return await ext.permissions.remove(p?{permissions:[p]}:{origins:origins.length?origins:providerHosts[type]||[]});}catch{return false;}
}
export async function granted(){return ext?await ext.permissions.getAll():{permissions:[],origins:[]};}
export function onPermissionChange(fn){ext?.permissions?.onRemoved?.addListener(fn);ext?.permissions?.onAdded?.addListener(fn);}
export async function browserItems(type){
 if(!ext||!await hasPermission(type))throw Error('Permission required');
 if(type==='bookmarks'){const tree=await ext.bookmarks.getTree(),out=[];function walk(items){for(const i of items){if(i.url)out.push({id:i.id,title:i.title,url:i.url});if(i.children)walk(i.children);}}walk(tree);return out.slice(0,500);}
 if(type==='history')return (await ext.history.search({text:'',maxResults:200,startTime:Date.now()-90*86400000})).map(i=>({id:i.id,title:i.title,url:i.url,detail:new Date(i.lastVisitTime||0).toLocaleString()}));
 if(type==='tabs')return (await ext.tabs.query({})).map(i=>({id:i.id,title:i.title,url:i.url,windowId:i.windowId,detail:i.active?'Active':''}));
 if(type==='sessions')return (await ext.sessions.getRecentlyClosed({maxResults:25})).map(i=>({id:i.tab?.sessionId||i.window?.sessionId,title:i.tab?.title||'Closed window',url:i.tab?.url,detail:'Recently closed'}));
 if(type==='downloads')return (await ext.downloads.search({limit:100,orderBy:['-startTime']})).map(i=>({id:i.id,title:i.filename?.split(/[\\/]/).pop()||'Download',url:i.url,detail:i.state+' · '+Math.round((i.bytesReceived||0)/Math.max(1,i.totalBytes||1)*100)+'%',state:i.state}));
 return [];
}
export async function browserAction(type,action,i){
 if(!ext||!await hasPermission(type))throw Error('Permission required');
 if(type==='tabs'&&action==='open'){await ext.tabs.update(i.id,{active:true});await ext.windows.update(i.windowId,{focused:true});}
 else if(type==='tabs'&&action==='remove')await ext.tabs.remove(i.id);
 else if(type==='sessions'&&action==='open')await ext.sessions.restore(i.id);
 else if(type==='bookmarks'&&action==='remove')await ext.bookmarks.remove(i.id);
 else if(type==='bookmarks'&&action==='edit')await ext.bookmarks.update(i.id,{title:i.title,url:i.url});
 else if(type==='bookmarks'&&action==='add')await ext.bookmarks.create({title:i.title,url:i.url});
 else if(type==='history'&&action==='remove')await ext.history.deleteUrl({url:i.url});
 else if(type==='downloads'&&action==='cancel')await ext.downloads.cancel(i.id);
 else if(type==='downloads'&&action==='remove')await ext.downloads.erase({id:i.id});
}
export async function syncPush(state){
 if(!ext?.storage?.sync)throw Error('Browser sync unavailable');
 // Explicitly opt-in; only appearance/layout and shortcuts, never notes, tasks, assets or keys.
 const data=structuredClone(state);
 for(const d of Object.values(data.datasets))if(!['shortcuts','shortcut'].includes(d.type))d.content=d.type==='notes'?{text:'',format:'plain'}:[];
 for(const d of Object.values(data.datasets))if(['shortcuts','shortcut'].includes(d.type))for(const s of d.content)delete s.icon;
 for(const w of data.workspaces){if(w.wallpaper.kind==='asset')w.wallpaper={kind:'preset',id:'verdant'};for(const v of w.widgets){v.runtime={}; if(widgetPermission[v.type])v.config.manage=false;}}
 data.assets={};data.history=[];data.prefs.sync=false;data.prefs.notifications=false;
 const json=JSON.stringify(data);const bytes=new TextEncoder().encode(json);
 if(bytes.length>78000)throw Error('Configuration exceeds browser sync space. Export a backup instead.');
 const parts=[];for(let i=0;i<json.length;i+=1800)parts.push(json.slice(i,i+1800));
 const next={afSyncCount:parts.length};parts.forEach((s,i)=>next['afSync'+i]=s);
 await ext.storage.sync.set(next);const old=await ext.storage.sync.get(null);const stale=Object.keys(old).filter(k=>/^afSync\d+$/.test(k)&&Number(k.slice(6))>=parts.length);if(stale.length)await ext.storage.sync.remove(stale);
}
export async function syncPull(){
 if(!ext?.storage?.sync)throw Error('Browser sync unavailable');
 const values=await ext.storage.sync.get(null);if(!values.afSyncCount)throw Error('No synced preferences available');
 return JSON.parse(Array.from({length:values.afSyncCount},(_,i)=>values['afSync'+i]||'').join(''));
}
export function rssOrigins(url){try{return [new URL(url).origin+'/*'];}catch{return [];}}
export async function notifyTimer(title){if(ext?.notifications&&await ext.permissions.contains({permissions:['notifications']})){await ext.notifications.create({type:'basic',iconUrl:'assets/icon-128.png',title:'Ashform',message:title});return true;}if(!ext&&'Notification'in window&&Notification.permission==='granted'){new Notification(title);return true;}return false;}
export async function enableNotifications(){if(ext?.notifications)return ext.permissions.request({permissions:['notifications']});return 'Notification'in window&&(await Notification.requestPermission())==='granted';}

// Chromium does not allow geolocation as an optional extension permission.
// Preserve minimal installation privileges: extension uses city search/manual coordinates.
export async function allowLocation(){return !ext;}

export async function syncClear(){if(!ext?.storage?.sync)throw Error('Browser sync unavailable');const items=await ext.storage.sync.get(null);await ext.storage.sync.remove(Object.keys(items).filter(k=>k==='afSyncCount'||/^afSync\d+$/.test(k)));}
