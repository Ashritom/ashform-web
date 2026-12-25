import {widgetTypes,clone,GAP} from './model.js';
export const minSize=type=>({w:widgetTypes[type][3],h:widgetTypes[type][4]});
export const intersects=(a,b,gap=GAP)=>a.x<b.x+b.w+gap&&a.x+a.w+gap>b.x&&a.y<b.y+b.h+gap&&a.y+a.h+gap>b.y;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function fitRect(r,type,bounds,grid=false){
 const m=minSize(type), snap=n=>grid?Math.round(n/24)*24:Math.round(n);
 const w=clamp(snap(r.w),m.w,Math.max(m.w,bounds.w)),h=clamp(snap(r.h),m.h,Math.max(m.h,bounds.h));
 return {x:clamp(snap(r.x),0,Math.max(0,bounds.w-w)),y:clamp(snap(r.y),0,Math.max(0,bounds.h-h)),w,h};
}
export const inBounds=(r,b)=>r.x>=0&&r.y>=0&&r.x+r.w<=b.w&&r.y+r.h<=b.h;
export function validateLayout(widgets,bounds,gap=GAP,allowOverlap=false){
 for(let i=0;i<widgets.length;i++){const a=widgets[i],m=minSize(a.type);
 if(!inBounds(a.rect,bounds)||a.rect.w<m.w||a.rect.h<m.h)return false;
 if(!allowOverlap&&!a.hidden&&widgets.slice(i+1).some(b=>!b.hidden&&intersects(a.rect,b.rect,gap)))return false;}
 return true;
}
// Generate placements adjacent to occupied rectangle edges and canvas boundaries,
// selecting the closest legal candidate. Deterministic and bounded, not a global optimum.
export function findSpace(rect,type,occupied,bounds,gap=GAP,shrink=false,grid=false){
 const m=minSize(type);
 const step=grid?24:1,up=n=>Math.ceil(n/step)*step,down=n=>Math.floor(n/step)*step;
 const ws=[rect.w],hs=[rect.h];
 if(shrink){ws.push(Math.max(m.w,Math.floor(rect.w*.8)),Math.max(m.w,Math.floor(rect.w*.6)),m.w);
 hs.push(Math.max(m.h,Math.floor(rect.h*.8)),Math.max(m.h,Math.floor(rect.h*.6)),m.h);
 for(const o of occupied){const r=o.rect;ws.push(Math.max(m.w,down(r.x-gap)),Math.max(m.w,down(bounds.w-r.x-r.w-gap)));hs.push(Math.max(m.h,down(r.y-gap)),Math.max(m.h,down(bounds.h-r.y-r.h-gap)));}}
 let best=null,bestScore=Infinity;
 for(const w of [...new Set(ws)].filter(w=>w>=m.w&&w<=rect.w&&w<=bounds.w).sort((a,b)=>b-a).slice(0,20))
 for(const h of [...new Set(hs)].filter(h=>h>=m.h&&h<=rect.h&&h<=bounds.h).sort((a,b)=>b-a).slice(0,20)){
  const xs=new Set([clamp(rect.x,0,bounds.w-w),0,down(bounds.w-w)]),ys=new Set([clamp(rect.y,0,bounds.h-h),0,down(bounds.h-h)]);
  for(const {rect:r} of occupied){xs.add(up(r.x+r.w+gap));xs.add(down(r.x-gap-w));ys.add(up(r.y+r.h+gap));ys.add(down(r.y-gap-h));}
  for(const x of xs)for(const y of ys){
   const candidate={x,y,w,h};if(!inBounds(candidate,bounds)||occupied.some(v=>intersects(candidate,v.rect,gap)))continue;
   const score=Math.abs(x-rect.x)+Math.abs(y-rect.y)+(rect.w-w+rect.h-h)*5;
   if(score<bestScore){best=candidate;bestScore=score;}
  }
 }
 return best;
}
export function changeLayout(widgets,id,requested,bounds,{auto=true,grid=false,gap=GAP,allowOverlap=false}={}){
 const next=clone(widgets),current=next.find(v=>v.id===id);
 if(!current||current.locked)return {ok:false,reason:'This widget is locked.'};
 current.rect=fitRect(requested,current.type,bounds,grid);
 if(allowOverlap||current.hidden)return {ok:true,widgets:next};
 const others=next.filter(v=>v.id!==id&&!v.hidden);
 const impacted=others.filter(v=>intersects(current.rect,v.rect,gap));
 if(!impacted.length)return {ok:true,widgets:next};
 if(!auto||impacted.some(v=>v.locked))return {ok:false,reason:impacted.some(v=>v.locked)?'A locked widget occupies that space.':'Move other widgets first.'};
 const occupied=[current,...others.filter(v=>!impacted.includes(v))];
 // Try relocation first, then smaller responsive dimensions. Never move a locked widget.
 for(const v of impacted){
  const r=findSpace(v.rect,v.type,occupied,bounds,gap,false,grid)||findSpace(v.rect,v.type,occupied,bounds,gap,true,grid);
  if(!r)return {ok:false,reason:'Not enough space. Try reducing a widget or unlocking it.'};
  v.rect=r;occupied.push(v);
 }
 return {ok:true,widgets:next};
}
export function addPlacement(widgets,v,bounds,gap=GAP,grid=false,allowOverlap=false,preferred=null){
 const desired=fitRect(preferred||{...v.rect,x:Math.round((bounds.w-v.rect.w)/2),y:Math.round((bounds.h-v.rect.h)/2)},v.type,bounds,grid);
 widgets=widgets.filter(v=>!v.hidden);
 let rect=findSpace(desired,v.type,widgets,bounds,gap,true,grid);
 if(rect)return {rect,bounds};
 if(allowOverlap)return {rect:desired,bounds};
 const y=widgets.reduce((a,v)=>Math.max(a,v.rect.y+v.rect.h+gap),0);
 const min=minSize(v.type),w=Math.min(desired.w,bounds.w);rect={x:0,y,w:Math.max(min.w,w),h:desired.h};
 return {rect,bounds:{...bounds,h:Math.max(bounds.h,y+rect.h+gap)}};
}
// Resolve collisions atomically; locked visible widgets are never moved.
export function resolveOverlap(widgets,bounds,gap=GAP){
 const next=clone(widgets),occupied=next.filter(v=>v.locked&&!v.hidden);
 if(!validateLayout(occupied,bounds,gap))return {ok:false,reason:'Locked widgets overlap. Unlock or move them first.'};
 for(const v of next.filter(v=>!v.locked&&!v.hidden)){
  if(occupied.some(o=>intersects(v.rect,o.rect,gap))){
   const r=findSpace(v.rect,v.type,occupied,bounds,gap,false)||findSpace(v.rect,v.type,occupied,bounds,gap,true);
   if(!r)return {ok:false,reason:'Not enough space to separate widgets. Resize or remove one first.'};
   v.rect=r;
  }occupied.push(v);
 }
 return {ok:true,widgets:next};
}
export function snapRect(rect,type,bounds,mode,others=[],gap=GAP){
 const r=fitRect(rect,type,bounds,mode==='grid');if(mode!=='hybrid')return r;
 const near=(n,targets)=>targets.reduce((best,x)=>Math.abs(x-n)<Math.abs(best-n)?x:best,n+10000);
 const xs=[0,bounds.w-r.w,Math.round(r.x/24)*24],ys=[0,bounds.h-r.h,Math.round(r.y/24)*24];
 for(const {rect:o,hidden} of others){if(hidden)continue;xs.push(o.x,o.x+o.w+gap,o.x-r.w-gap);ys.push(o.y,o.y+o.h+gap,o.y-r.h-gap);}
 const x=near(r.x,xs),y=near(r.y,ys);
 return fitRect({...r,x:Math.abs(x-r.x)<=5?x:r.x,y:Math.abs(y-r.y)<=5?y:r.y},type,bounds);
}
// Desktop is an edge-to-edge logical canvas with independent axis scaling.
// If minimum sizes cannot fit, a separate compact arrangement preserves content.
export function adaptLayout(w,available,height=Infinity){
 const width=Math.max(230,Math.floor(available)),small=width<800,gap=w.appearance.gap??GAP;
 if(!small){
  const sx=width/w.base.w;
  const requested=Number.isFinite(height)?Math.max(1,Math.floor(height)):Math.round(w.base.h*sx);
  const floor=Math.max(0,...w.widgets.filter(v=>!v.hidden).map(v=>minSize(v.type).h/v.rect.h));
  const h=Math.max(requested,Math.ceil(w.base.h*floor),w.base.h>660?Math.round(requested*w.base.h/660):0);const sy=h/w.base.h;
  const widgets=w.widgets.map(v=>({...v,rect:{x:Math.round(v.rect.x*sx),y:Math.round(v.rect.y*sy),w:Math.max(minSize(v.type).w,Math.round(v.rect.w*sx)),h:Math.max(minSize(v.type).h,Math.round(v.rect.h*sy))}}));
  const bounds={w:width,h};
  if(validateLayout(widgets,bounds,Math.max(0,Math.floor(gap*Math.min(sx,sy))-2),w.allowOverlap))return {widgets,bounds,key:'desktop',scale:Math.min(sx,sy),scaleX:sx,scaleY:sy};
 }
 const saved=w.variants?.compact;
 if(saved?.base&&saved?.rects){
  const sx=width/saved.base.w,widgets=w.widgets.map(v=>{const r=saved.rects[v.id];return {...v,rect:r?{x:Math.round(r.x*sx),y:r.y,w:Math.max(minSize(v.type).w,Math.round(r.w*sx)),h:r.h}:v.rect};});
  const bounds={w:width,h:saved.base.h};
  if(widgets.every(v=>saved.rects[v.id])&&validateLayout(widgets,bounds,0,w.allowOverlap))return {widgets,bounds,key:'compact',scale:1,scaleX:1,scaleY:1};
 }
 const widgets=[];let y=0;const bounds={w:width,h:0};
 for(const v of w.widgets){
  const prior=saved?.rects?.[v.id],min=minSize(v.type);
  const ww=Math.min(width,Math.max(min.w,prior?.w||Math.min(v.rect.w,width)));
  const preferredHeight=v.type==='shortcuts'?(v.config?.view==='list'?Math.max(v.rect.h,200):Math.max(v.rect.h,width<350?156:110)):v.type==='clock'?Math.min(v.rect.h,200):Math.min(v.rect.h,300);
  const hh=Math.max(min.h,prior?.h||preferredHeight);
  widgets.push({...v,rect:{x:Math.round((width-ww)/2),y,w:ww,h:hh}});if(!v.hidden)y+=hh+gap;
  bounds.h=Math.max(bounds.h,y,v.hidden?y+hh:hh);
 }
 bounds.h=Math.max(1,bounds.h);return {widgets,bounds,key:'compact',scale:1,scaleX:1,scaleY:1};
}
