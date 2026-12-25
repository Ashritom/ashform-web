import {freshState,clone,VERSION,upgradeState} from './model.js';
const DB='avenfold-local',STORE='records';
let connection;
function db(){
 if(!connection)connection=new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 return connection;
}
async function withStore(mode,fn){
 const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction(STORE,mode);let result;const s=t.objectStore(STORE);try{fn(s,v=>result=v)}catch(e){t.abort();reject(e);}
 t.oncomplete=()=>resolve(result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('Storage operation cancelled'));});
}
export const readRecord=k=>withStore('readonly',(s,done)=>{let r=s.get(k);r.onsuccess=()=>done(r.result)});
export const writeRecord=(k,v)=>withStore('readwrite',(s,done)=>{s.put(v,k);done(v)});
export const deleteRecord=k=>withStore('readwrite',(s)=>{s.delete(k)});
const channel=new BroadcastChannel('avenfold-state');channel.unref?.();
export async function loadState(){const stored=await readRecord('state');return stored?.uiRevision===4?stored:await mutate(s=>upgradeState(s),false);}
export async function mutate(f,broadcast=true){
 const next=await withStore('readwrite',(s,done)=>{const r=s.get('state');r.onsuccess=()=>{try{const current=upgradeState(r.result||freshState());if(current.version!==VERSION)throw Error('Unsupported local data version');const returned=f(current);const value=returned&&returned.version===VERSION&&Array.isArray(returned.workspaces)?returned:current;s.put(value,'state');done(value);}catch(e){console.error(e);s.transaction.abort();}}});
 if(broadcast)channel.postMessage('state');return next;
}
export function subscribe(f){channel.addEventListener('message',()=>f());}
export async function snapshot(){const s=await loadState();await writeRecord('recovery',s);return s;}
export async function recover(){const s=await readRecord('recovery');if(!s)throw Error('No recovery snapshot available');return mutate(()=>clone(s));}
export const apiKey=()=>readRecord('alpha-key');
export const setApiKey=v=>v?writeRecord('alpha-key',v):deleteRecord('alpha-key');
// Cache per provider key, coalesced across tabs using browser Web Locks where available.
const pending=new Map();
export async function cached(key,ttl,fetcher,force=false){
 if(pending.has(key))return pending.get(key);
 const run=async()=>{
  const k='cache:'+key,old=await readRecord(k);if(old&&Date.now()-old.at<ttl)return {...old,stale:false};
  const lastAttempt=await readRecord(k+':attempt');
  if(lastAttempt&&Date.now()-lastAttempt<60_000)return old?{...old,stale:true,error:'Refresh cooling down'}:{error:'Refresh cooling down'};
  if(!navigator.onLine)return old?{...old,stale:true}:{error:'Offline — no cached data'};
  try{await writeRecord(k+':attempt',Date.now());const data=await fetcher();const entry={at:Date.now(),data};await writeRecord(k,entry);return {...entry,stale:false};}
  catch(e){return old?{...old,stale:true,error:String(e.message)}:{error:String(e.message)};}
 };
 const p=(navigator.locks?navigator.locks.request('avenfold-'+key,run):run()).finally(()=>pending.delete(key));pending.set(key,p);return p;
}

export async function clearAuxiliary(){return withStore('readwrite',s=>{const r=s.openCursor();r.onsuccess=()=>{const c=r.result;if(!c)return;if(!['state','recovery'].includes(c.key))c.delete();c.continue();};});}
