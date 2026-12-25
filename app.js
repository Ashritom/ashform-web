import {presetEntries,switchPresetWorkspace,assignWorkspaceShortcut,resetWorkspaceDesign,stepWallpaper,restartWallpaperRotation,countdownFields,countdownTarget,wallpaperDue,wallpaperInterval,rotationHours,rotateWallpaper,VERSION,widgetTypes,fonts,presets,wallpapers,themes,applyTheme,engines,baseStyle,activeWorkspace,freshState,makeWorkspace,makeWidget,makeData,clone,uid,dataKinds,duplicateWorkspace,normalWorkspaces,blankWorkspace,cloneDesign,applyPreset,styleOf,safeUrl,searchUrl,safeColor,contrast} from './model.js';
import {depthMasks} from './catalog.js';
import {adaptLayout,changeLayout,addPlacement,fitRect,validateLayout,resolveOverlap,snapRect} from './layout.js';
import {loadState,mutate,subscribe,snapshot,recover,apiKey,setApiKey,readRecord,writeRecord,clearAuxiliary} from './storage.js';
import {exportBackup,importBackup,mergeState,validateState,dataUrlBytes,toDataURL} from './backup.js';
import {isExtension,hasPermission,requestPermission,revoke,granted,onPermissionChange,browserAction,widgetPermission,syncPush,syncPull,rssOrigins,notifyTimer,enableNotifications,allowLocation,syncClear} from './platform.js';
import {findCity} from './providers.js';
import {esc,icon,btn,ib,field,opt,attrId,wallpaperPresentation} from './ui.js';
import {editorPanel,layoutEditorDock,settingsPanel} from './panels.js';
import {widgetHTML,hydrateWidget,updateTime,timerValue,updateConversion,folderHTML,duration,stopwatchDuration} from './widgets.js';

const root=document.querySelector('#app'),wall=document.querySelector('#wallpaper'),toastEl=document.querySelector('#toast');
let pendingSwitch=null,switchBusy=false,workspaceMenu=false,panelHidden=false,fieldChanging=false,fieldRenderTimer,sceneOnly=false,sceneScroll=0;
let state,draft=null,editing=false,selected=null,editorTab='widgets',settings='',grants={},projection,undo=[],redo=[],drag=null,widgetSearch='',widgetCategory='All',wallCategory='All',widgetSetting=null,syncTimer,toastTimer,noteTimers=new Map(),calcStates=new Map(),timerBusy=new Set(),fontLoaded=new Set(),initial=true;
const current=()=>draft||state, workspace=()=>activeWorkspace(current()), widget=id=>workspace().widgets.find(v=>v.id===id);
const notify=(message,warning=false)=>{toastEl.textContent=message;toastEl.className='visible'+(warning?' warning':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.className='',4200);};
function report(e){console.error(e);notify(e?.message||String(e),true);}
const finite=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.min(max,Math.max(min,Number(v))):fallback;
function copyDraft(){undo.push(clone(draft));if(undo.length>30)undo.shift();redo=[];}
function editChange(fn,{rerender=true}={}){if(!draft)return;const next=clone(draft);fn(next);copyDraft();draft=next;if(rerender)render();}
async function commit(fn,{rerender=true}={}){
 const localActive=state.active;state=await mutate(latest=>{if(latest.workspaces.some(w=>w.id===localActive))latest.active=localActive;return fn(latest);});if(rerender)render();scheduleSync();
}
function scheduleSync(){if(!state?.prefs.sync||!isExtension)return;clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncPush(state).catch(e=>notify('Sync paused: '+e.message,true)),1800);}
function currentGap(w){return finite(w.appearance.gap,4,36,12);}
function updateWallpaper(w,s){
 const a=w.appearance,wp=w.wallpaper;
 let bg='none',vid=null;
 if(wp.kind==='preset'&&Object.hasOwn(wallpapers,wp.id))bg='url("assets/wallpapers/'+wp.id+'.webp")';
 else if(wp.kind==='asset'){const url=s.assets[wp.id]?.url;if(url?.startsWith('data:image/'))bg='url("'+url+'")';else if(url?.startsWith('data:video/'))vid=url;}
 else if(wp.kind==='gradient'){const pair=String(a.gradient).split(',').map(x=>safeColor(x.trim()));bg='linear-gradient(145deg,'+pair.slice(0,2).join(',')+')';}
 wall.style.backgroundColor=safeColor(wp.color,'#15282e');wall.style.backgroundImage=bg;
 // Do not composite an identity filter or apply a blur unless the user wants it.
 Object.assign(wall.style,wallpaperPresentation(a));
 document.documentElement.style.setProperty('--dim',String(finite(a.dim,0,80,10)/100));document.body.classList.toggle('paper',contrast('#ffffff',a.color)>7);document.body.classList.toggle('wall-light',wp.kind==='preset'&&!!wallpapers[wp.id]?.light);document.body.classList.toggle('reduce-motion',!s.prefs.motion||s.prefs.performance==='lightweight');
 let video=wall.querySelector('video');
 if(vid&&s.prefs.performance!=='lightweight'){if(!video||video.getAttribute('src')!==vid){video=document.createElement('video');video.src=vid;video.muted=true;video.loop=true;video.playsInline=true;wall.replaceChildren(video);}if(!document.hidden)video.play().catch(()=>{});}
 else wall.replaceChildren();
 for(const [id,asset] of Object.entries(s.assets))if(asset.url?.startsWith('data:font/')&&!fontLoaded.has(id)){fontLoaded.add(id);new FontFace('uploaded-'+id,'url('+asset.url+')').load().then(f=>document.fonts.add(f)).catch(()=>notify('A custom font could not be loaded.',true));}
}
function styleCSS(w,v,scale){
 const st=styleOf(w,v),n=(x,a,b,f)=>finite(x,a,b,f),font=fonts.some(x=>x[0]===st.font)?st.font:/^asset:[a-z0-9-]+$/i.test(st.font)?'uploaded-'+st.font.slice(6):'DM Sans';
 const surface=safeColor(st.surface,'#10252b'),rgb=surface.slice(1).match(/../g).map(s=>parseInt(s,16)).join(',');
 const surfaceMode=st.surfaceMode||'auto',borderMode=st.borderMode||'auto',textBg=st.textBgMode==='solid'?safeColor(st.textBgColor,'#10252b'):'transparent';
 const effectiveSize=v.type==='clock'?Math.min(n(st.size,10,180,16)*scale,v.rect.w/4.7,v.rect.h*.73):n(st.size,10,180,16)*Math.min(1.15,Math.max(.83,scale));
 return '--widget-font:'+font+';--widget-size:'+effectiveSize+'px;--text-bg:'+textBg+';--widget-color:'+safeColor(st.color)+';--widget-accent:'+safeColor(w.appearance.accent,'#a5d6a8')+';--text-blend:'+(['normal','screen','multiply','overlay','soft-light'].includes(st.blend)?st.blend:'normal')+';--widget-bg:rgba('+rgb+','+(surfaceMode==='none'?0:n(st.opacity,0,1,.46))+');--widget-radius:'+n(st.radius,0,48,18)+'px;--widget-pad:'+n(st.padding,0,28,12)+'px;--widget-weight:'+n(st.weight,300,700,400)+';--widget-italic:'+(st.italic?'italic':'normal')+';--widget-align:'+(['left','center','right'].includes(st.align)?st.align:'center')+';--widget-letter:'+n(st.letter,-2,10,0)+'px;--widget-line:'+n(st.line,1,2.5,1.3)+';--widget-border:'+(borderMode==='none'?0:n(st.borderWidth,0,6,0))+'px solid '+safeColor(st.border)+';--widget-shadow:'+(st.shadow&&surfaceMode!=='none'?'0 10px 35px #0004':'none')+';--text-opacity:'+n(st.textOpacity,.1,1,1)+';--text-shadow:'+n(st.textShadow,0,12,0)+'px;'
}
function workspacePopover(s,w){
 const rows=presetEntries(editing?state:s).map(x=>{
  const attr=x.id?attrId(x.id):'data-preset="'+esc(x.key)+'"';
  const selected=x.id===w.id;
  return '<div class="workspace-menu-row">'+btn('workspace-switch-action',x.name,selected?'check':'layers',attr+(selected?' aria-current="true"':''),'workspace-choice')+
   (!editing?'<span class="workspace-key">'+(x.shortcut?'Alt+Shift+'+x.shortcut:'')+'</span>'+ib('workspace-shortcut','Assign keyboard shortcut for '+x.name,'keyboard',attr,'workspace-key-btn'):'')+'</div>';
 }).join('');
 return '<div id="workspace-popover" class="workspace-popover"><strong>Presets &amp; workspaces</strong><div class="workspace-popover-list">'+rows+'</div>'+
  (!editing?btn('workspace-reset','Reset current design','refresh','','small')+btn('workspace-blank','Start from scratch','plus','','small')+btn('workspace-new','Create a separate workspace','layers','','small')+btn('workspace-duplicate','Duplicate current','layers',attrId(w.id),'small')+btn('save-custom-preset','Save current as preset','bookmark','','small')+btn('manage-workspaces','Manage workspaces','settings','','small'):'')+'</div>';
}
function render(){
 if(fieldChanging){clearTimeout(fieldRenderTimer);fieldRenderTimer=setTimeout(()=>{if(!root.querySelector('#dialog')?.open)render();},100);return;}clearTimeout(fieldRenderTimer);
 if(!state)return;
 const s=current(),w=workspace();
 const activeEl=document.activeElement,focusId=activeEl?.id,scroll=root.querySelector('.widget-settings-panel .panel-scroll')?.scrollTop||root.querySelector('.panel-scroll')?.scrollTop||0,details=[...root.querySelectorAll('details[open] summary')].map(e=>e.textContent);
 updateWallpaper(w,s);
 document.body.classList.toggle('scene-only',sceneOnly);
 if(sceneOnly){
  document.body.classList.remove('depth-active');
  if(!root.querySelector('.scene-exit')){
   root.innerHTML='<button type="button" class="scene-exit" data-act="scene-exit" aria-label="Restore workspace (Escape)"></button>';
   root.querySelector('.scene-exit').focus({preventScroll:true});
  }
  return;
 }
 const mobile=window.innerWidth<800,margin=finite(w.appearance.margin,0,60,0);
 const available=Math.max(230,window.innerWidth-Math.min(margin,mobile?12:60)*2);
 const availableHeight=Math.max(280,window.innerHeight-(mobile?68:margin*2));
 document.body.classList.toggle('compact-view',mobile);document.documentElement.style.setProperty('--canvas-margin',Math.min(margin,mobile?12:60)+'px');
 projection=adaptLayout(w,available,availableHeight);
 const editingClass=editing?'editing':'';
 const hasDepth=!!(!mobile&&w.wallpaper.kind==='preset'&&Object.hasOwn(depthMasks,w.wallpaper.id)&&w.widgets.some(v=>!v.hidden&&v.type==='clock'&&v.config.depth&&!v.config.analog)&&!(w.appearance.blur>0));
 document.body.classList.toggle('depth-active',hasDepth);
 root.innerHTML='<header class="topbar"><a class="brand" href="#" data-act="home" aria-label="AShform home"><img src="assets/icon-48.png" alt=""><h1 class="wordmark" style="font:inherit;margin:0;"><b>AS</b>hform</h1></a><nav class="top-actions '+(editing?'edit-actions':'view-actions')+'" aria-label="'+(editing?'Editing controls':'Workspace controls')+'">'+
 (s.prefs.showSwitcher?'<button type="button" class="workspace-switch" data-act="workspace-menu" title="Workspaces: '+esc(w.name)+'" aria-label="Workspaces: '+esc(w.name)+'" aria-expanded="'+workspaceMenu+'" aria-controls="workspace-popover">'+icon('layers')+'<span class="workspace-name">'+esc(w.name)+'</span>'+icon('chevron')+'</button>':'')+
 (editing?ib('undo','Undo','undo',undo.length?'':'disabled','toolbar-btn')+ib('redo','Redo','redo',redo.length?'':'disabled','toolbar-btn')+ib('cancel-edit','Cancel editing','close','','toolbar-btn')+btn('save-edit','Save','check','aria-label="Save changes"','primary'):
 '<div class="wall-nav" aria-label="Wallpaper navigation">'+ib('wall-prev','Previous wallpaper','chevron-left','','wall-arrow')+ib('wall-next','Next wallpaper','chevron-right','','wall-arrow')+'</div>'+
 btn('start-edit','Customize','edit','title="Customize workspace" aria-label="Customize"','toolbar-btn customize-trigger')+ib('settings','Settings','settings','','top-icon')+ib('scene-enter','Wallpaper only — click anywhere or press Escape to restore','eye','','scene-trigger top-icon'))+'</nav>'+(workspaceMenu?workspacePopover(s,w):'')+'</header>'+
 '<main class="main '+editingClass+'" aria-label="Workspace"><div id="canvas" class="canvas '+(editing&&w.mode!=='free'?'gridlines':'')+'" style="width:'+projection.bounds.w+'px;height:'+projection.bounds.h+'px;--grid-size:'+Math.max(12,24*projection.scale)+'px">'+
 (hasDepth?'<div id="foreground-depth" aria-hidden="true"></div>':'')+projection.widgets.filter(v=>!v.hidden).map(v=>{const r=v.rect,layer=w.widgets.findIndex(x=>x.id===v.id),behind=hasDepth&&v.type==='clock'&&v.config.depth&&!v.config.analog;return '<section class="widget '+(selected===v.id&&editing?'selected ':'')+(v.locked?'locked ':'')+(styleOf(w,v).surfaceMode==='none'?'no-surface ':'')+(styleOf(w,v).borderMode==='none'?'no-border ':'')+(hasDepth&&v.type==='clock'&&v.config.depth&&!v.config.analog?'behind-subject ':'')+'type-'+v.type+'" data-widget="'+esc(v.id)+'" aria-label="'+esc(v.title)+'" style="--layer:'+(behind?100+layer:300+layer)+';left:'+r.x+'px;top:'+r.y+'px;width:'+r.w+'px;height:'+r.h+'px;'+styleCSS(w,v,projection.scale)+(r.y<38?'--controls-top:0px;':'')+(r.x+150>projection.bounds.w?'--controls-left:auto;--controls-right:0;':'')+'" '+(editing?'tabindex="0"':'')+'>'+
 '<div class="widget-body" '+(editing?'inert':'')+'>'+widgetHTML(v,s,w)+'</div>'+
 (editing?'<div class="widget-controls"><button class="resize-toggle icon-btn" data-drag="resize" title="Drag to resize" aria-label="Drag to resize widget" '+(v.locked?'disabled':'')+'>'+icon('resize')+'</button><button class="drag-handle icon-btn" data-drag="move" title="Drag to move" aria-label="Move widget" '+(v.locked?'disabled':'')+'>'+icon('move')+'</button>'+ib('lock',v.locked?'Unlock widget':'Lock widget',v.locked?'lock':'unlock',attrId(v.id))+ib('select-widget','Widget settings','settings',attrId(v.id))+ib('remove-widget','Remove widget','close',attrId(v.id))+'</div><button class="resize-handle" data-drag="resize" aria-label="Resize widget" '+(v.locked?'disabled':'')+'>'+icon('resize')+'</button>':'')+'</section>';}).join('')+
 '</div></main>'+(!isExtension&&!editing?'<a class="web-install-link" href="./install.html#install" target="_blank" rel="noopener">Get AShform Extension</a>':'')+'<footer class="page-footer"><span>'+ (isExtension?'New tab':'Start page')+' <i></i> Local & private</span>'+ (editing?'<span class="edit-hint">'+(w.auto?'Automatic adjustment on':'Manual adjustment')+' · '+(w.mode==='grid'?'Grid':w.mode==='hybrid'?'Hybrid snap':'Free form')+'</span>':'')+'</footer>'+
 (editing&&!widgetSetting?layoutEditorDock(editorTab,s,w,selected,widgetSearch,projection,wallCategory,panelHidden):'')+(widgetSetting?editorPanel('widget',s,w,widgetSetting.id,widgetSearch,projection,wallCategory):'')+(settings?settingsPanel(settings,s,grants):'')+
 (s.welcome&&!editing&&!settings?'<aside class="welcome"><div><strong>Make it yours.</strong><p>Choose a preset or build your own space.</p></div>'+btn('welcome-presets','Explore presets','layers','','small primary')+ib('dismiss-welcome','Dismiss welcome','close')+'</aside>':'')+
 '<datalist id="search-history">'+s.history.slice(0,30).map(q=>'<option value="'+esc(q)+'"></option>').join('')+'</datalist><dialog id="dialog" class="dialog"></dialog>';
 const panel=root.querySelector('.widget-settings-panel .panel-scroll')||root.querySelector('.panel-scroll');if(panel)panel.scrollTop=scroll;
 if(details.length)for(const d of root.querySelectorAll('details'))if(details.includes(d.querySelector('summary')?.textContent))d.open=true;
 if(focusId&&['widget-filter','widget-category'].includes(focusId)){const el=document.getElementById(focusId);el?.focus();if(el?.tagName==='INPUT')el.setSelectionRange(el.value.length,el.value.length);}
 if(editing&&editorTab==='widgets')filterLibrary();
 if(!editing){for(const el of root.querySelectorAll('[data-widget]')){const v=w.widgets.find(v=>v.id===el.dataset.widget);if(v&&!document.hidden)hydrateWidget(el,v,s).catch(report);}
  for(const img of root.querySelectorAll('[data-favicon]'))img.addEventListener('error',()=>img.remove(),{once:true});
 }
 for(const el of root.querySelectorAll('.conversion'))updateConversion(el);for(const el of root.querySelectorAll('[data-calc-display]'))el.value=calcStates.get(el.dataset.calcDisplay)||'0';
 refreshSearchPlaceholders();
 updateDepthLayer(w);
 updateTime(root,s,w);
 if(initial){initial=false;if(s.prefs.focus&&!editing)root.querySelector('.search-form input')?.focus();}
}
function setSceneOnly(show){
 if(show&&(editing||settings||root.querySelector('#dialog')?.open))return;
 if(sceneOnly===show)return;
 if(show)sceneScroll=window.scrollY;
 workspaceMenu=false;sceneOnly=show;render();
 if(!show){
  window.scrollTo(0,sceneScroll);
  root.querySelector('[data-act="scene-enter"]')?.focus({preventScroll:true});
 }
}
function filterLibrary(){
 const cat=root.querySelector('#widget-category');if(cat)cat.value=widgetCategory;
 for(const el of root.querySelectorAll('[data-library]'))el.hidden=!(el.dataset.library.includes(widgetSearch.toLowerCase())&&(widgetCategory==='All'||el.dataset.category===widgetCategory));
}

function updateDepthLayer(w){
 const el=root.querySelector('#foreground-depth');if(!el)return;const points=depthMasks[w.wallpaper.id],width=window.innerWidth,height=window.innerHeight,ratio=1672/941;
 const iw=Math.max(width,height*ratio),ih=iw/ratio,dx=(width-iw)/2,dy=(height-ih)/2;
 el.style.backgroundImage='url("assets/wallpapers/'+w.wallpaper.id+'.webp")';el.style.backgroundSize=iw+'px '+ih+'px';el.style.backgroundPosition=dx+'px '+dy+'px';
 el.style.clipPath='polygon('+points.map(([x,y])=>(x*iw+dx)+'px '+(y*ih+dy)+'px').join(',')+')';
 el.style.filter='brightness('+finite(w.appearance.brightness,30,150,100)+'%) saturate('+finite(w.appearance.saturation,0,180,100)+'%)';
 el.style.boxShadow='inset 0 0 0 100vmax rgba(0,0,0,'+finite(w.appearance.dim,0,80,10)/100+')';
}
function refreshSearchPlaceholders(){
 for(const form of root.querySelectorAll('.search-form')){
  const q=form.querySelector('input'),select=form.querySelector('select'),v=widget(form.dataset.id);
  const engine=select?.value||(v?.config.engine==='inherit'?current().prefs.engine:v?.config.engine)||current().prefs.engine;
  const available=q.clientWidth||form.clientWidth-100;
  const ctx=document.createElement('canvas').getContext('2d');if(ctx){const computed=getComputedStyle(q);ctx.font=computed.fontSize+' '+computed.fontFamily;}
  q.placeholder=['Search '+engine+' or enter URL','Search '+engine,'Search',''].find(t=>!t||(ctx?ctx.measureText(t).width:t.length*8)<available-5)||'';
  const badge=form.querySelector('.engine-label');if(badge){badge.textContent=engine;badge.dataset.short=engine==='DuckDuckGo'?'DDG':engine==='Wikipedia'?'W':engine.slice(0,1);}
 }
}
function startEdit(tab='widgets',id=null){
 if(!editing){workspaceMenu=false;draft=clone(state);editing=true;panelHidden=false;settings='';editorTab=tab==='widget'?'widgets':tab;selected=id;undo=[];redo=[];}
 else if(tab!=='widget'){panelHidden=false;editorTab=tab;selected=id||selected;}
 if(tab==='widget'&&id){openWidgetSettings(id);return;}render();
}
function setEditorPanelCollapsed(collapsed){
 if(!editing||widgetSetting)return;
 panelHidden=!!collapsed;
 const dock=root.querySelector('.editor-dock'),panel=dock?.querySelector('#layout-editor'),handle=dock?.querySelector('.editor-edge');
 if(!dock||!panel||!handle)return;
 if(panel.contains(document.activeElement))handle.focus({preventScroll:true});
 dock.dataset.collapsed=String(panelHidden);panel.inert=panelHidden;
 if(panelHidden)panel.setAttribute('aria-hidden','true');else panel.removeAttribute('aria-hidden');
 const label=panelHidden?'Expand layout editor':'Collapse layout editor';
 handle.setAttribute('aria-expanded',String(!panelHidden));handle.setAttribute('aria-label',label);handle.title=label;
 handle.innerHTML=icon(panelHidden?'chevron-left':'chevron-right');
}
function openWidgetSettings(id){if(!widget(id))return;selected=id;widgetSetting={id,baseline:clone(draft),undo:undo.slice(),redo:redo.slice()};render();}
function closeWidgetSettings(save){
 if(!widgetSetting)return;
 const old=widgetSetting,changed=JSON.stringify(draft)!==JSON.stringify(old.baseline);
 if(!save){draft=old.baseline;undo=old.undo;redo=old.redo;}
 else{undo=old.undo;redo=old.redo;if(changed){undo.push(old.baseline);if(undo.length>30)undo.shift();redo=[];}}
 widgetSetting=null;render();if(save&&changed)notify('Widget changes applied. Save the workspace when ready.');
}
function dismissWidgetSettings(){
 clearTimeout(fieldRenderTimer);if(!widgetSetting)return;
 if(JSON.stringify(draft)===JSON.stringify(widgetSetting.baseline)){closeWidgetSettings(false);return;}
 const d=root.querySelector('#dialog');
 d.innerHTML='<div class="dialog-top"><h2>Unsaved widget changes</h2></div><div class="dialog-body"><p>Save these changes, discard them, or continue editing.</p></div><div class="dialog-actions wrap-actions">'+btn('keep-widget-settings','Keep editing')+btn('cancel-widget-settings','Discard','','','danger')+btn('save-widget-settings','Save changes','','','primary')+'</div>';
 d.showModal();
}
async function saveEdit(){
 if(!draft)return;
 if(widgetSetting){dismissWidgetSettings();return;}
 const before=state,save=clone(draft);
 // Keep data created during edit; preserve unrelated data changed in another tab.
 await commit(latest=>{
  latest.workspaces=latest.workspaces.filter(w=>!w.isTemplate||!before.workspaces.some(x=>x.id===w.id)||save.workspaces.some(x=>x.id===w.id));
  for(const w of save.workspaces){const old=before.workspaces.find(x=>x.id===w.id),idx=latest.workspaces.findIndex(x=>x.id===w.id);if(idx<0)latest.workspaces.push(w);else if(JSON.stringify(old)!==JSON.stringify(w)){
   const existing=latest.workspaces[idx],merged={...existing};
   for(const k of new Set([...Object.keys(old||{}),...Object.keys(w)]))if(JSON.stringify(old?.[k])!==JSON.stringify(w[k])){if(Object.hasOwn(w,k))merged[k]=w[k];else delete merged[k];}
   if(w.wallpaperRotation?.enabled&&JSON.stringify(old?.wallpaperRotation)!==JSON.stringify(w.wallpaperRotation))restartWallpaperRotation(merged);
   latest.workspaces[idx]=merged;
  }}
  for(const [id,d] of Object.entries(save.datasets))if(!before.datasets[id]||JSON.stringify(before.datasets[id])!==JSON.stringify(d))latest.datasets[id]=d;
  for(const [id,a] of Object.entries(save.assets))if(!before.assets[id])latest.assets[id]=a;
  latest.active=save.active;latest.welcome=false;return latest;
 },{rerender:false});draft=null;editing=false;selected=null;widgetSetting=null;render();notify('Workspace saved.');
}
// Switches from either the dropdown or preset library share a single save/discard flow.
async function performWorkspaceSwitch(target,mode,keepEditing){
 if(switchBusy)return;switchBusy=true;
 try{
  if(editing){
   if(mode==='save'){widgetSetting=null;await saveEdit();}
   else leaveEdit();
  }
  workspaceMenu=false;settings='';pendingSwitch=null;
  await commit(s=>{switchPresetWorkspace(s,target);});
  if(keepEditing)startEdit('presets');
 }finally{switchBusy=false;}
}
async function requestWorkspaceSwitch(target){
 const entries=presetEntries(state),entry=entries.find(x=>target.id?x.id===target.id:x.key===target.key);
 if(!entry)throw Error('Workspace is no longer available.');
 if(switchBusy||root.querySelector('#dialog')?.open)return;
 if(entry.id===workspace().id){workspaceMenu=false;render();return;}
 const keepEditing=editing;
 if(editing&&JSON.stringify(draft)!==JSON.stringify(state)){
  workspaceMenu=false;pendingSwitch={target,keepEditing};render();
  const d=root.querySelector('#dialog');
  d.innerHTML='<div class="dialog-top"><h2>Save your changes?</h2>'+ib('switch-cancel','Cancel switch','close')+'</div><div class="dialog-body"><p>Save changes to '+esc(workspace().name)+' before opening '+esc(entry.name)+'. Each preset keeps its own design.</p></div><div class="dialog-actions wrap-actions">'+btn('switch-cancel','Cancel')+btn('switch-discard','Discard changes','','','danger')+btn('switch-save','Save and switch','check','','primary')+'</div>';
  d.addEventListener('cancel',()=>{pendingSwitch=null;},{once:true});d.showModal();return;
 }
 await performWorkspaceSwitch(target,'discard',keepEditing);
}
function leaveEdit(){draft=null;editing=false;selected=null;widgetSetting=null;render();}
function locateWidget(el){return el.dataset.id||el.closest('[data-widget]')?.dataset.widget;}
function dialog(title,body,action,label='Save'){
 const d=root.querySelector('#dialog');if(d.open)d.close();d.innerHTML='<form method="dialog" id="dialog-form"><div class="dialog-top"><h2>'+esc(title)+'</h2><button class="icon-btn" type="button" data-act="dialog-close" aria-label="Close">'+icon('close')+'</button></div><div class="dialog-body">'+body+'</div><div class="dialog-actions"><button class="btn" type="button" data-act="dialog-close">Cancel</button><button type="submit" class="btn primary">'+esc(label)+'</button></div></form>';
 d.showModal();d.querySelector('form').addEventListener('submit',async ev=>{ev.preventDefault();const f=new FormData(ev.target);try{const result=await action(f,d);if(result!==false&&d.open)d.close();}catch(e){report(e);}},{once:false});
}
const formInput=(name,label,value='',type='text',extra='')=>'<label class="field"><span>'+esc(label)+'</span><input name="'+esc(name)+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
function confirmDialog(title,message,action){dialog(title,'<p>'+esc(message)+'</p>',action,'Confirm');}
function dataChange(fn){if(editing)editChange(fn);else return commit(fn);}
function withWidget(s,id,fn){const v=activeWorkspace(s).widgets.find(i=>i.id===id);if(v)fn(v,activeWorkspace(s));}
function placeWidget(w,v,preferred=null){const put=addPlacement(w.widgets,v,w.base,currentGap(w),w.mode==='grid',w.allowOverlap,preferred);v.rect=put.rect;w.base=put.bounds;w.widgets.push(v);if(w.variants?.compact){const c=w.variants.compact,items=w.widgets.filter(x=>x.id!==v.id&&c.rects[x.id]).map(x=>({...x,rect:c.rects[x.id]}));const p=addPlacement(items,v,c.base,currentGap(w),w.mode==='grid',w.allowOverlap);c.base=p.bounds;c.rects[v.id]=p.rect;}return v;}
function addWidget(type){
 editChange(s=>{const w=activeWorkspace(s);if(w.widgets.length>=60)throw Error('Workspace widget limit reached.');
 let d=null;if(dataKinds.has(type)){d=makeData(type);s.datasets[d.id]=d;}
 const v=placeWidget(w,makeWidget(type,d?.id));selected=v.id;});
 notify('Widget added. Drag to reposition.');
}
function applyRect(id,rect){
 const w=workspace(),compact=projection.key==='compact',result=changeLayout(compact?projection.widgets:w.widgets,id,rect,compact?projection.bounds:w.base,{auto:w.auto,grid:w.mode==='grid',gap:currentGap(w),allowOverlap:w.allowOverlap});
 if(!result.ok){notify(result.reason,true);return false;}
 editChange(s=>{const w=activeWorkspace(s);if(compact)w.variants.compact={base:clone(projection.bounds),rects:Object.fromEntries(result.widgets.map(v=>[v.id,v.rect]))};else w.widgets=result.widgets;});return true;
}
function navigate(url,open='same'){const safe=safeUrl(url);if(!safe){notify('Enter a valid HTTP or HTTPS address.',true);return;}if(open==='new')window.open(safe,'_blank','noopener,noreferrer');else location.assign(safe);}
function taskDialog(v){
 const d=current().datasets[v.dataId];
 dialog('Manage '+v.title,'<div class="manage-list">'+d.content.map(i=>'<div class="setting-block"><strong>'+esc(i.text)+'</strong><label class="field">Priority<select name="p-'+esc(i.id)+'">'+['Normal','Low','High'].map(p=>opt(p,p,i.priority)).join('')+'</select></label>'+formInput('d-'+i.id,'Deadline',i.deadline||'','date')+'</div>').join('')+(d.content.length?'':'<p>No items yet.</p>')+'</div>',async f=>dataChange(s=>{for(const i of s.datasets[v.dataId].content){i.priority=f.get('p-'+i.id)||'Normal';i.deadline=f.get('d-'+i.id)||'';}}));
}
function shortcutDialog(v,itemId=null){
 const items=current().datasets[v.dataId].content,i=items.find(x=>x.id===itemId);
 dialog(i?'Edit shortcut':'Add shortcut',formInput('name','Name',i?.name||'','text','required maxlength="60"')+formInput('url','Website URL',i?.url||'','text','required')+formInput('group','Folder (optional)',i?.group||'','text','maxlength="60"')+ '<label class="field"><span>Custom icon (optional)</span><input name="icon" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif"></label>',async f=>{
  const url=safeUrl(f.get('url'));if(!url)throw Error('Enter a valid HTTP or HTTPS URL.');
  const file=f.get('icon');let asset=null;if(file?.size){asset=await readAsset(file,'image',1_000_000);}
  await dataChange(s=>{const arr=s.datasets[v.dataId].content;let record=arr.find(x=>x.id===itemId);if(!record){record={id:uid()};arr.push(record);}Object.assign(record,{name:String(f.get('name')).trim()||new URL(url).hostname,url,group:String(f.get('group')).trim()});if(asset){s.assets[asset.id]=asset;record.icon=asset.id;}});
 });
}
async function readAsset(file,kind,max){
 if(!file||file.size>max||!file.size)throw Error('File exceeds size limit or is empty.');
 let mime=file.type;if(kind==='font'&&!mime.startsWith('font/')){const ext=file.name.split('.').pop().toLowerCase();mime='font/'+ext;}
 if(kind==='image'&&!/^image\/(png|jpeg|webp|gif|avif)$/.test(mime))throw Error('Choose a supported raster image.');
 if(kind==='wall'&&!/^(image\/(png|jpeg|webp|gif|avif)|video\/(mp4|webm))$/.test(mime))throw Error('Choose a supported image or MP4/WebM video.');
 if(kind==='font'&&!/^font\/(ttf|otf|woff2?)$/.test(mime))throw Error('Choose TTF, OTF, WOFF or WOFF2.');
 const asset={id:uid(),name:file.name.slice(0,100),url:toDataURL(new Uint8Array(await file.arrayBuffer()),mime)};
 const total=Object.values(current().assets).reduce((n,a)=>n+a.url.length,0)+asset.url.length;if(total>48*1024*1024)throw Error('Local asset budget reached. Remove unused assets or export a backup.');
 return asset;
}
function filePick(accept){return new Promise(resolve=>{let input=document.createElement('input');input.type='file';input.accept=accept;input.onchange=()=>resolve(input.files[0]);input.oncancel=()=>resolve(null);input.click();});}
function download(bytes,name){const url=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));let a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
async function handleAction(action,el){
 const id=locateWidget(el),v=widget(id),w=workspace(),type=el.dataset.type,key=el.dataset.preset;
 switch(action){
 case 'scene-enter':setSceneOnly(true);break;
 case 'scene-exit':setSceneOnly(false);break;
 case 'home':if(settings){settings='';render();}break;
 case 'workspace-menu':workspaceMenu=!workspaceMenu;render();root.querySelector('.workspace-switch')?.focus({preventScroll:true});break;
 case 'manage-workspaces':workspaceMenu=false;settings='workspaces';render();break;
 case 'save-custom-preset':{workspaceMenu=false;dialog('Save custom preset',formInput('name','Preset name',w.name+' design','text','required maxlength="80"')+'<p>Stores a copy of the layout, design and shortcuts. Notes, tasks and timer sessions are not copied.</p>',async f=>{const name=String(f.get('name')).trim();if(!name)throw Error('Enter a name.');await dataChange(s=>{if(s.workspaces.length>=30)throw Error('Workspace and preset limit reached.');cloneDesign(s,activeWorkspace(s),name,true);});notify('Custom preset saved.');});break;}
 case 'new-custom-preset':editChange(s=>{if(s.workspaces.length>=30)throw Error('Workspace limit reached.');const source=s.workspaces.find(x=>x.id===id&&x.isTemplate);if(!source)return;const nw=cloneDesign(s,source,source.name);s.active=nw.id;selected=null;});break;
 case 'delete-custom-preset':confirmDialog('Delete custom preset?','Existing workspaces made from this preset are unchanged.',()=>dataChange(s=>{s.workspaces=s.workspaces.filter(x=>x.id!==id||!x.isTemplate);}));break;
 case 'layer-select':selected=id;panelHidden=true;render();root.querySelector('[data-widget="'+id+'"]')?.focus();break;
 case 'layer-up':case 'layer-down':editChange(s=>{const a=activeWorkspace(s).widgets,i=a.findIndex(x=>x.id===id),j=i+(action==='layer-up'?1:-1);if(i>=0&&j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];});break;
 case 'layer-hide':{if(!v)break;const next=clone(w.widgets),target=next.find(x=>x.id===id);target.hidden=!target.hidden;
  if(!target.hidden&&!w.allowOverlap){const res=resolveOverlap(next,w.base,currentGap(w));if(!res.ok){notify(res.reason,true);break;}const c=w.variants?.compact,cr=c&&next.every(v=>c.rects[v.id])?resolveOverlap(next.map(v=>({...v,rect:c.rects[v.id]})),c.base,currentGap(w)):null;if(cr&&!cr.ok){notify('Compact layout: '+cr.reason,true);break;}editChange(s=>{const a=activeWorkspace(s);a.widgets=res.widgets;if(cr)a.variants.compact.rects=Object.fromEntries(cr.widgets.map(v=>[v.id,v.rect]));});}else editChange(s=>{activeWorkspace(s).widgets=next;});break;}
 case 'start-edit':startEdit();break;
 case 'welcome-presets':await commit(s=>{s.welcome=false},{rerender:false});startEdit('presets');break;
 case 'dismiss-welcome':await commit(s=>{s.welcome=false});break;
 case 'save-edit':await saveEdit();break;
 case 'cancel-edit':if(widgetSetting){dismissWidgetSettings();break;}if(undo.length)confirmDialog('Discard workspace changes?','The current edits have not been saved.',()=>leaveEdit());else leaveEdit();break;
 case 'undo':if(undo.length){redo.push(clone(draft));draft=undo.pop();render();}break;
 case 'redo':if(redo.length){undo.push(clone(draft));draft=redo.pop();render();}break;
 case 'settings':workspaceMenu=false;grants=await granted();settings='general';render();break;
 case 'close-settings':settings='';render();break;
 case 'settings-tab':settings=el.dataset.tab;grants=await granted();render();break;
 case 'editor-tab':editorTab=el.dataset.tab;render();break;
 case 'toggle-panel':setEditorPanelCollapsed(!panelHidden);break;
 case 'select-widget':openWidgetSettings(id);break;
 case 'dismiss-widget-settings':dismissWidgetSettings();break;
 case 'save-widget-settings':closeWidgetSettings(true);break;
 case 'cancel-widget-settings':closeWidgetSettings(false);break;
 case 'keep-widget-settings':root.querySelector('#dialog')?.close();break;
 case 'configure':startEdit('widget',id);break;
 case 'add-widget':addWidget(type);break;
 case 'lock':editChange(s=>withWidget(s,id,v=>v.locked=!v.locked));break;
 case 'remove-widget':if(widgetSetting){widgetSetting=null;}editChange(s=>{const w=activeWorkspace(s);w.widgets=w.widgets.filter(v=>v.id!==id);if(selected===id)selected=null;});break;
 case 'clear-style':editChange(s=>withWidget(s,id,v=>v.style={}));break;
 case 'reset-wall-effects':editChange(s=>{const w=activeWorkspace(s);Object.assign(w.appearance,{blur:0,brightness:100,saturation:100,dim:w.wallpaper.kind==='preset'&&wallpapers[w.wallpaper.id]?.light?0:18});});break;
 case 'wall-prev':case 'wall-next':await dataChange(s=>stepWallpaper(activeWorkspace(s),action==='wall-prev'?-1:1));break;
 case 'wall-rotation':editChange(s=>{const w=activeWorkspace(s);w.wallpaperRotation={enabled:w.wallpaperRotation?.enabled!==true,hours:wallpaperInterval(w.wallpaperRotation),lastAt:Date.now()};});break;
 case 'wallpaper':if(!wallpapers[key])break;editChange(s=>{const w=activeWorkspace(s);w.wallpaper={kind:'preset',id:key};restartWallpaperRotation(w);if(w.appearance.autoContrast!==false){const light=wallpapers[key].light;w.appearance.color=light?'#222b30':'#f4f6f8';w.appearance.surface=light?'#f9f6ef':'#121a24';w.appearance.dim=light?0:18;for(const v of w.widgets){delete v.style.color;delete v.style.surface;}}});break;
 case 'theme':editChange(s=>applyTheme(activeWorkspace(s),key));break;
 case 'replace-preset':case 'new-preset':case 'open-preset':await requestWorkspaceSwitch({key});break;
 case 'apply-preset':await requestWorkspaceSwitch({key});break;
 case 'upload-wall':{const file=await filePick('image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4,video/webm');if(!file)break;const asset=await readAsset(file,'wall',16*1024*1024);editChange(s=>{s.assets[asset.id]=asset;const w=activeWorkspace(s);w.wallpaper={kind:'asset',id:asset.id};restartWallpaperRotation(w);});break;}
 case 'upload-font':{const file=await filePick('.ttf,.otf,.woff,.woff2');if(!file)break;const asset=await readAsset(file,'font',4*1024*1024);editChange(s=>{s.assets[asset.id]=asset;activeWorkspace(s).appearance.font='asset:'+asset.id;});break;}
 case 'new-dataset':editChange(s=>withWidget(s,id,v=>{const d=makeData(v.type,v.title+' '+(Object.values(s.datasets).filter(d=>d.type===v.type).length+1));s.datasets[d.id]=d;v.dataId=d.id;}));break;
 case 'rename-dataset':dialog('Rename data source',formInput('name','Name',current().datasets[v.dataId].title,'text','required maxlength="80"'),async f=>dataChange(s=>s.datasets[v.dataId].title=String(f.get('name'))));break;
 case 'bookmark-import':{const file=await filePick('.html,.htm');if(!file)break;if(file.size>4*1024*1024)throw Error('Bookmark file too large.');const html=new DOMParser().parseFromString(await file.text(),'text/html');const entries=[...html.querySelectorAll('a[href]')].slice(0,500).map(a=>({id:uid(),name:(a.textContent||'Shortcut').trim().slice(0,60),url:safeUrl(a.getAttribute('href'))})).filter(a=>a.url);if(!entries.length)throw Error('No supported website bookmarks in this file.');await dataChange(s=>s.datasets[v.dataId].content.push(...entries));notify(entries.length+' bookmarks imported.');break;}
 case 'shortcut-add':shortcutDialog(v);break;
 case 'shortcut-edit':shortcutDialog(v,el.dataset.item);break;
 case 'shortcut-remove':await dataChange(s=>{const d=s.datasets[v.dataId];d.content=d.content.filter(i=>i.id!==el.dataset.item);});break;
 case 'shortcut-detach':case 'shortcut-detach-all':editChange(s=>{
  const w=activeWorkspace(s),source=w.widgets.find(x=>x.id===id),old=s.datasets[source.dataId];
  const entries=old.content.filter(i=>action==='shortcut-detach-all'||i.id===el.dataset.item);
  if(!entries.length)return;
  const removeGroup=entries.length===old.content.length;
  if(w.widgets.length+entries.length-(removeGroup?1:0)>60)throw Error('Workspace widget limit reached');
  if(removeGroup){w.widgets=w.widgets.filter(x=>x.id!==id);if(w.variants?.compact)delete w.variants.compact.rects[id];widgetSetting=null;}
  else{const d=makeData('shortcuts',old.title);d.content=old.content.filter(i=>!entries.includes(i));s.datasets[d.id]=d;source.dataId=d.id;}
  for(const [index,entry] of entries.entries()){const nd=makeData('shortcut',entry.name);nd.content=[{...entry,group:''}];s.datasets[nd.id]=nd;const nv=makeWidget('shortcut',nd.id);nv.title=entry.name;nv.style=clone(source.style);nv.config={...nv.config,labels:source.config.labels,open:source.config.open,icons:source.config.icons};const g=currentGap(w),cols=Math.max(1,Math.floor((source.rect.w+g)/(nv.rect.w+g))),x=source.rect.x+(index%cols)*(nv.rect.w+g),y=source.rect.y+Math.floor(index/cols)*(nv.rect.h+g);placeWidget(w,nv,{...nv.rect,x,y});if(removeGroup)selected=nv.id;}
 });notify('Shortcut separated. Drag and resize it independently.');break;
 case 'world-add':editChange(s=>withWidget(s,id,v=>{const zones=String(v.config.zones||'').split(',').filter(Boolean);if(zones.length<12)zones.push('UTC');v.config.zones=zones.join(',');}));break;
 case 'world-remove':editChange(s=>withWidget(s,id,v=>{const zones=String(v.config.zones||'').split(',').filter(Boolean);zones.splice(Number(el.dataset.index),1);v.config.zones=zones.join(',');}));break;
 case 'shortcut-up':await dataChange(s=>{const a=s.datasets[v.dataId].content,i=a.findIndex(x=>x.id===el.dataset.item);if(i>0)[a[i-1],a[i]]=[a[i],a[i-1]];});break;
 case 'open-folder':dialog(el.dataset.group,folderHTML(v,current(),el.dataset.group),()=>{},'Close');break;
 case 'task-remove':await commit(s=>{const d=s.datasets[v.dataId];d.content=d.content.filter(i=>i.id!==el.dataset.item);});break;
 case 'task-manage':taskDialog(v);break;
 case 'timer-toggle':await commit(s=>withWidget(s,id,v=>{const r=v.runtime;const now=Date.now();if(r.running){r.elapsed=(r.elapsed||0)+Math.max(0,now-r.started);r.running=false;}else{if(v.type!=='stopwatch'&&timerValue(v,now)===0){r.elapsed=0;r.total=v.type==='pomodoro'?v.config.work*60000:v.config.minutes*60000;}r.started=now;r.running=true;}}));break;
 case 'timer-preset':await commit(s=>withWidget(s,id,v=>{v.config.minutes=Number(el.dataset.minutes);v.runtime={};}));break;
 case 'stopwatch-lap':await commit(s=>withWidget(s,id,v=>{if(!v.runtime.running)return;const elapsed=timerValue(v);v.runtime.laps=[...(v.runtime.laps||[]),elapsed].slice(0,100);}));break;
 case 'timer-reset':await commit(s=>withWidget(s,id,v=>v.runtime={}));break;
 case 'calc':calculator(id,el.dataset.key);break;
 case 'permission':case 'permission-global':{
  const t=v?.type||type,origins=t==='rss'?rssOrigins(v.config.url):[];
  if(t==='rss'&&!origins.length)throw Error('Set a valid HTTPS feed URL first.');
  const allowed=await requestPermission(t,origins);grants=await granted();notify(allowed?'Access allowed.':'Permission denied. This feature stays unavailable.',!allowed);render();break;}
 case 'revoke-global':await revoke(type);grants=await granted();render();break;
 case 'revoke-origin':await revoke('rss',[el.dataset.origin]);grants=await granted();render();break;
 case 'api-key':{const present=!!await apiKey();dialog('Personal market API key','<p>Stored only on this device. '+(present?'A key is already saved.':'')+' Leave blank to remove it.</p>'+formInput('key','Alpha Vantage API key','','password','autocomplete="off" maxlength="120"'),async f=>{await setApiKey(String(f.get('key')).trim());notify('API key settings updated.');render();});break;}
 case 'city':dialog('Find a city',formInput('query','City name','','search','required')+'<div id="city-results"></div>',async(f,d)=>{
  if(!await requestPermission('weather'))throw Error('Weather permission denied.');const results=await findCity(String(f.get('query')).trim());const container=d.querySelector('#city-results');container.innerHTML=results.length?results.map((x,i)=>btn('city-result',x.name,'globe','data-index="'+i+'"','small')).join(''):'<p>No matching cities.</p>';container._cities=results;container._widget=id;return false;
 },'Search');break;
 case 'city-result':{const container=el.closest('#city-results'),city=container._cities[Number(el.dataset.index)],wid=container._widget;await dataChange(s=>withWidget(s,wid,v=>Object.assign(v.config,{place:city.name,lat:city.lat,lon:city.lon})));notify('Location selected.');break;}
 case 'location':{
  if(!await allowLocation())throw Error('Location permission denied.');
  if(!navigator.geolocation)throw Error('Geolocation unavailable.');
  navigator.geolocation.getCurrentPosition(pos=>{dataChange(s=>withWidget(s,id,v=>Object.assign(v.config,{place:'Current location',lat:pos.coords.latitude,lon:pos.coords.longitude})));notify('Location selected.');},()=>notify('Location permission denied or unavailable.',true),{timeout:10000});break;}
 case 'browser-open':case 'browser-remove':case 'browser-edit':case 'browser-cancel':{
  const i=el.closest('[data-browser]')._items[Number(el.dataset.index)];if(!i)return;
  if(action==='browser-open'){
   if(['tabs','sessions'].includes(v.type)){await browserAction(v.type,'open',i);render();}else if(i.url)navigate(i.url,current().prefs.open);
  }else if(!v.config.manage)throw Error('Enable management first.');
  else if(action==='browser-edit'){dialog('Edit bookmark',formInput('title','Title',i.title,'text','required')+formInput('url','URL',i.url,'text','required'),async f=>{const url=safeUrl(f.get('url'));if(!url)throw Error('Invalid URL');await browserAction(v.type,'edit',{...i,title:f.get('title'),url});render();});}
  else confirmDialog('Confirm action','This changes your browser data, not just this workspace. It cannot be undone here.',async()=>{await browserAction(v.type,action==='browser-cancel'?'cancel':'remove',i);render();});break;}
 case 'browser-add':if(v.config.manage)dialog('Create browser bookmark',formInput('title','Title','','text','required')+formInput('url','URL','','text','required'),async f=>{const url=safeUrl(f.get('url'));if(!url)throw Error('Invalid URL');await browserAction(v.type,'add',{title:f.get('title'),url});render();});break;
 case 'workspace-new':case 'workspace-blank':workspaceMenu=false;dialog('Create workspace',formInput('name','Workspace name','','text','required maxlength="80"')+(action==='workspace-new'?'<label class="field">Preset<select name="preset">'+Object.entries(presets).map(([k,p])=>opt(k,p.name)).join('')+state.workspaces.filter(x=>x.isTemplate).map(x=>opt('custom:'+x.id,x.name+' (custom)')).join('')+'</select></label>':''),async f=>{await commit(s=>{if(s.workspaces.length>=30)throw Error('Workspace limit reached');const key=String(f.get('preset')||''),name=String(f.get('name')).trim();if(!name)throw Error('Enter a name.');let nw;if(action==='workspace-blank')nw=blankWorkspace(s,name);else if(key.startsWith('custom:'))nw=cloneDesign(s,s.workspaces.find(x=>x.id===key.slice(7)&&x.isTemplate),name);else nw=makeWorkspace(s,key,name);if(!s.workspaces.includes(nw))s.workspaces.push(nw);s.active=nw.id;});settings='';render();if(action==='workspace-blank')startEdit();});break;
 case 'workspace-switch-action':await requestWorkspaceSwitch({id,key});break;
 case 'switch-save':case 'switch-discard':if(pendingSwitch){const p=pendingSwitch;await performWorkspaceSwitch(p.target,action==='switch-save'?'save':'discard',p.keepEditing);}break;
 case 'switch-cancel':pendingSwitch=null;root.querySelector('#dialog')?.close();workspaceMenu=false;render();break;
 case 'workspace-shortcut':{
  const target={id,key},entry=presetEntries(state).find(x=>id?x.id===id:x.key===key);if(!entry)break;
  workspaceMenu=false;dialog('Shortcut for '+entry.name,'<label class="field"><span>Keyboard shortcut</span><select name="slot">'+opt(0,'None',entry.shortcut)+Array.from({length:9},(_,i)=>{const n=i+1,owner=normalWorkspaces(state).find(x=>x.switchShortcut===n&&x.id!==entry.id);return '<option value="'+n+'" '+(entry.shortcut===n?'selected':'')+(owner?' disabled':'')+'>Alt + Shift + '+n+(owner?' — '+esc(owner.name):'')+'</option>';}).join('')+'</select></label><small>Works inside AShform when the browser delivers the key combination. Shortcuts never run while typing.</small>',async f=>{await commit(s=>assignWorkspaceShortcut(s,target,Number(f.get('slot'))));notify('Shortcut saved.');});break;
 }
 case 'countdown-edit':{
  if(v?.type!=='countdown')break;const f=countdownFields(v.config.target);
  dialog('Set countdown',formInput('name','Event name',v.config.name||'Event','text','required maxlength="100"')+formInput('date','Target date',f.date,'date','required')+formInput('time','Target time (local)',f.time,'time','required')+'<small>Uses the device time zone and stores an absolute target time.</small>',async form=>{const name=String(form.get('name')).trim();if(!name)throw Error('Enter an event name.');const target=countdownTarget(String(form.get('date')),String(form.get('time')));await dataChange(s=>withWidget(s,id,a=>{a.config.name=name;a.config.target=target;}));notify(editing?'Countdown set. Save the workspace to keep it.':'Countdown saved.');},'Save countdown');break;
 }
 case 'countdown-reset':if(v?.type==='countdown')confirmDialog('Reset countdown?','The target date and time will be cleared.',async()=>{await dataChange(s=>withWidget(s,id,a=>{a.config.target='';}));});break;
 case 'workspace-rename':dialog('Rename workspace',formInput('name','Name',state.workspaces.find(w=>w.id===id)?.name,'text','required maxlength="80"'),async f=>commit(s=>s.workspaces.find(w=>w.id===id).name=String(f.get('name'))));break;
 case 'workspace-duplicate':workspaceMenu=false;await commit(s=>{if(s.workspaces.length>=30)throw Error('Workspace limit reached');s.active=duplicateWorkspace(s,s.workspaces.find(w=>w.id===id)).id;});break;
 case 'workspace-default':await commit(s=>{s.defaultWorkspace=id;});notify('Default workspace updated.');break;
 case 'workspace-delete':if(normalWorkspaces(state).length===1)throw Error('Keep at least one workspace.');confirmDialog('Delete workspace?','The layout will be removed. Shared datasets are retained.',async()=>{await snapshot();await commit(s=>{s.workspaces=s.workspaces.filter(w=>w.id!==id);if(s.active===id)s.active=normalWorkspaces(s)[0].id;if(s.defaultWorkspace===id)s.defaultWorkspace=normalWorkspaces(s)[0].id;});});break;
 case 'workspace-reset':workspaceMenu=false;confirmDialog('Reset '+w.name+'?','Restore only this design to its factory layout and wallpaper. Matching widget data is retained; other workspaces are unchanged. A recovery snapshot is saved first.',async()=>{await snapshot();await commit(s=>{resetWorkspaceDesign(s,w.id);});notify('Original design restored.');});break;
 case 'custom-engine':dialog('Custom search engine',formInput('name','Name','','text','required maxlength="40"')+formInput('url','URL containing {query}','','text','required placeholder="https://example.com/search?q={query}"'),async f=>{const name=String(f.get('name')).trim(),url=String(f.get('url'));if(!name||['__proto__','constructor','prototype'].includes(name)||Object.hasOwn(engines,name)||!url.includes('{query}')||!safeUrl(url.replace('{query}','test')))throw Error('Use a unique name and a valid search URL with {query}.');await commit(s=>s.prefs.customEngines[name]=url);});break;
 case 'remove-engine':await commit(s=>{delete s.prefs.customEngines[el.dataset.engine];if(s.prefs.engine===el.dataset.engine)s.prefs.engine='Google';});break;
 case 'clear-search':await commit(s=>s.history=[]);break;
 case 'export-all':case 'export-one':download(exportBackup(state,action==='export-one'?activeWorkspace(state).id:null),'ashform-'+new Date().toISOString().slice(0,10)+'.zip');notify('Backup prepared.');break;
 case 'import':{const file=await filePick('.zip');if(!file)break;if(file.size>64*1024*1024)throw Error('Backup exceeds 64 MB.');const imported=importBackup(new Uint8Array(await file.arrayBuffer()));
 dialog('Import backup','<p>'+imported.workspaces.length+' workspace(s), '+Object.keys(imported.datasets).length+' datasets, '+Object.keys(imported.assets).length+' custom assets.</p><label class="field">Import mode<select name="mode"><option value="merge">Merge with current data</option><option value="replace">Replace current configuration</option></select></label><p>Permissions and API keys are not transferred.</p>',async f=>{await snapshot();await commit(s=>f.get('mode')==='replace'?imported:mergeState(s,imported));notify('Backup imported.');},'Import');break;}
 case 'recovery':confirmDialog('Restore recovery snapshot?','Your current layout and preferences will be replaced.',async()=>{state=await recover();render();notify('Previous configuration restored.');});break;
 case 'prune-data':confirmDialog('Remove unused data?','Datasets and custom assets not referenced by any workspace will be removed. A recovery snapshot will be saved first.',async()=>{await snapshot();await commit(s=>{const ds=new Set(s.workspaces.flatMap(w=>w.widgets.map(v=>v.dataId)));s.datasets=Object.fromEntries(Object.entries(s.datasets).filter(([id])=>ds.has(id)));const used=new Set();for(const w of s.workspaces){if(w.wallpaper.kind==='asset')used.add(w.wallpaper.id);if(w.appearance.font?.startsWith('asset:'))used.add(w.appearance.font.slice(6));for(const v of w.widgets)if(v.style.font?.startsWith('asset:'))used.add(v.style.font.slice(6));}for(const d of Object.values(s.datasets))if(['shortcut','shortcuts'].includes(d.type))for(const item of d.content)if(item.icon)used.add(item.icon);s.assets=Object.fromEntries(Object.entries(s.assets).filter(([id])=>used.has(id)));});notify('Unused local data removed.');});break;
 case 'factory':confirmDialog('Reset all application data?','Workspaces, preferences, uploads and local API key will be removed. A recovery snapshot remains on this device. A previous browser sync copy is not removed automatically.',async()=>{await snapshot();await clearAuxiliary();await commit(()=>freshState());notify('Application reset.');});break;
 case 'sync-clear':confirmDialog('Clear browser sync copy?','The synced AShform preference copy will be removed, but local workspaces will remain.',async()=>{clearTimeout(syncTimer);await commit(s=>{s.prefs.sync=false;});await syncClear();notify('Browser sync copy cleared.');});break;
 case 'sync-push':await syncPush(state);notify('Preferences sent to browser sync.');break;
 case 'sync-pull':{const incoming=validateState(await syncPull());confirmDialog('Import synced preferences?','Synced workspaces will be added; notes and tasks are not synced.',async()=>{await snapshot();await commit(s=>mergeState(s,incoming));});break;}
 case 'safe-style':await commit(s=>{applyPreset(activeWorkspace(s),'verdant');for(const v of activeWorkspace(s).widgets)v.style={};});notify('Safe appearance restored.');break;
 case 'dialog-close':root.querySelector('#dialog')?.close();if(!workspaceMenu&&root.querySelector('#workspace-popover'))render();break;
 }
}
function calculator(id,key){
 let val=calcStates.get(id)||'0';
 if(key==='C')val='0';else if(key==='⌫')val=val.slice(0,-1)||'0';else if(key==='±')val=val.startsWith('-')?val.slice(1):'-'+val;
 else if(key==='='){try{val=String(evaluateMath(val));}catch{val='Error';}}
 else if(val==='Error')val='0';else if(val.length<65)val=(val==='0'&&/\d/.test(key)?'':val)+key;
 calcStates.set(id,val);const el=root.querySelector('[data-calc-display="'+id+'"]');if(el)el.value=val;
}
export function evaluateMath(expr){
 const tokens=String(expr).replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-').match(/(?:\d+(?:\.\d*)?|\.\d+)|[+\-*/%]/g)||[];if(tokens.join('')!==String(expr).replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-'))throw Error('Invalid expression');
 let i=0;function atom(){let sign=1;if(tokens[i]==='-'){i++;sign=-1;}const n=Number(tokens[i++]);if(!Number.isFinite(n))throw Error('Invalid number');let result=sign*n;if(tokens[i]==='%'){i++;result/=100;}return result;}
 function term(){let v=atom();while(['*','/'].includes(tokens[i])){const op=tokens[i++],n=atom();v=op==='*'?v*n:v/n;}return v;}
 let v=term();while(['+','-'].includes(tokens[i])){const op=tokens[i++],n=term();v=op==='+'?v+n:v-n;}if(i!==tokens.length||!Number.isFinite(v))throw Error('Invalid result');return Number(v.toPrecision(12));
}
function applyField(el){
 const path=el.dataset.field; if(!path)return;
 let value=el.type==='checkbox'?el.checked:el.type==='number'?(el.value===''?null:Number(el.value)):el.value;
 if(el.type==='number'&&value!==null)value=finite(value,el.min===''?-1e9:Number(el.min),el.max===''?1e9:Number(el.max),0);
 const [scope,key,sub]=path.split('.');const v=widget(selected),w=workspace();
 if(scope==='prefs'){
  if(key==='notifications'&&value){enableNotifications().then(allowed=>commit(s=>{s.prefs.notifications=allowed;})).catch(report);return;}
  if(key==='zone'&&value)try{new Intl.DateTimeFormat('en',{timeZone:value});}catch{notify('Choose a valid time zone.',true);render();return;}
  commit(s=>{s.prefs[key]=value}).catch(report);return;
 }
 if(!editing)return;
 if(scope==='rect'&&v){if(value===null)return;applyRect(v.id,{...(projection.key==='compact'?projection.widgets.find(x=>x.id===v.id).rect:v.rect),[key]:value});return;}
 if(scope==='worldZone'&&v){editChange(s=>withWidget(s,v.id,a=>{const zones=String(a.config.zones||'').split(',').filter(Boolean);zones[Number(key)]=value||Intl.DateTimeFormat().resolvedOptions().timeZone; a.config.zones=zones.join(',');}));return;}
 if(scope==='config'&&v){
  if(key==='zone'&&value)try{new Intl.DateTimeFormat('en',{timeZone:value});}catch{notify('Choose a valid time zone.',true);render();return;}
  if(key==='url'&&value){value=safeUrl(value);if(!value||!value.startsWith('https://')){notify('Use a valid HTTPS feed URL.',true);render();return;}}
  editChange(s=>withWidget(s,v.id,a=>{a.config[key]=value;if(['work','rest','cycles','minutes'].includes(key))a.runtime={};}));return;
 }
 if(scope==='widget'&&v){editChange(s=>withWidget(s,v.id,a=>{if(key==='style')a.style[sub]=value;else a[key]=value;}));if(key==='style'&&v){const st=styleOf(workspace(),widget(v.id));if(contrast(st.color,st.surface)<4.5)notify('Low text contrast — some content may be hard to read.',true);else if(sub==='size'&&Number(value)>Math.min(v.rect.w/4,v.rect.h/2))notify('This text size may not fit the widget. Enlarge it or reduce the font.',true);}return;}
 if(scope==='workspace'){
  if(key==='allowOverlap'&&!value){const res=resolveOverlap(w.widgets,w.base,currentGap(w));if(!res.ok){notify(res.reason,true);render();return;}
   const compact=w.variants?.compact;let compactRes=null;
   if(compact&&w.widgets.every(v=>compact.rects[v.id])){compactRes=resolveOverlap(w.widgets.map(v=>({...v,rect:compact.rects[v.id]})),compact.base,currentGap(w));if(!compactRes.ok){notify('Compact layout: '+compactRes.reason,true);render();return;}}
   editChange(s=>{const a=activeWorkspace(s);a.allowOverlap=false;a.widgets=res.widgets;if(compactRes)a.variants.compact.rects=Object.fromEntries(compactRes.widgets.map(v=>[v.id,v.rect]));});return;
  }
  editChange(s=>{activeWorkspace(s)[key]=value;});return;
 }
 if(scope==='rotation'){const hours=Number(value);if(rotationHours.includes(hours))editChange(s=>{const a=activeWorkspace(s);a.wallpaperRotation={enabled:a.wallpaperRotation?.enabled===true,hours,lastAt:Date.now()};});return;}
 if(scope==='wallpaper'){
  if(key==='gradient'&&!/^#[0-9a-f]{6}\s*,\s*#[0-9a-f]{6}$/i.test(value)){notify('Enter two HEX colours separated by a comma.',true);render();return;}
  editChange(s=>{const w=activeWorkspace(s);if(key==='gradient'){w.appearance.gradient=value;w.wallpaper={kind:'gradient'};}else w.wallpaper={kind:'solid',color:value};restartWallpaperRotation(w);});return;}
 if(scope==='appearance'){
  if(key==='gap'&&!validateLayout(w.widgets,w.base,value,w.allowOverlap)){notify('Not enough spacing. Move widgets apart before increasing the gap.',true);render();return;}
  editChange(s=>{activeWorkspace(s).appearance[key]=value;});
  if(contrast(workspace().appearance.color,workspace().appearance.surface)<4.5)notify('Low contrast may make text difficult to read.',true);else if(key==='size'&&Number(value)>42)notify('Large text may require larger widgets.',true);
 }
}
root.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(!el)return;e.preventDefault();if(el.disabled)return;handleAction(el.dataset.act,el).catch(report);
});
document.addEventListener('pointerdown',e=>{if(workspaceMenu&&!e.target.closest('.workspace-popover,.workspace-switch,#dialog')){workspaceMenu=false;root.querySelector('.workspace-popover')?.remove();root.querySelector('.workspace-switch')?.setAttribute('aria-expanded','false');}});
root.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='wall-category'){wallCategory=el.value;render();return;}
 if(el.matches('[data-search-engine]')&&!editing){const id=el.closest('[data-widget]').dataset.widget;const engine=el.value;refreshSearchPlaceholders();commit(s=>withWidget(s,id,v=>v.config.engine=engine),{rerender:false}).catch(report);return;}
 if(el.id==='widget-category'){widgetCategory=el.value;filterLibrary();return;}
 if(el.dataset.field){fieldChanging=true;try{applyField(el);}finally{fieldChanging=false;}return;}
 if(el.dataset.engine&&el.type==='checkbox'){commit(s=>{if(el.checked){if(!s.prefs.engines.includes(el.dataset.engine))s.prefs.engines.push(el.dataset.engine);}else{if(s.prefs.engines.length===1)throw Error('Keep at least one search provider.');s.prefs.engines=s.prefs.engines.filter(x=>x!==el.dataset.engine);if(s.prefs.engine===el.dataset.engine)s.prefs.engine=s.prefs.engines[0];}}).catch(report);return;}
 if(el.dataset.task){const v=widget(el.dataset.id);commit(s=>{const i=s.datasets[v.dataId].content.find(i=>i.id===el.dataset.task);if(i){if(v.type==='goals')i.doneDate=el.checked?new Date().toLocaleDateString('en-CA'):'';else i.done=el.checked;}}).catch(report);return;}
 if(el.matches('[data-unit-kind]')){const v=widget(el.closest('[data-widget]').dataset.widget);commit(s=>withWidget(s,v.id,v=>v.config.kind=el.value)).catch(report);return;}
 if(el.matches('[data-unit-from],[data-unit-to]'))updateConversion(el.closest('.conversion'));
});
root.addEventListener('input',e=>{
 const el=e.target;
 if(el.matches('[data-zone-filter]')){const q=el.value.trim().toLowerCase();const select=el.parentElement.querySelector('select');for(const option of select.options)option.hidden=!!q&&!option.text.toLowerCase().includes(q)&&!option.selected;return;}
 if(el.id==='widget-filter'){widgetSearch=el.value;filterLibrary();}
 if(el.id==='settings-filter'){const q=el.value.toLowerCase();const terms={general:'name language region clock time date temperature currency',search:'engine google bing suggestions links focus',workspaces:'layout default switch workspace',integrations:'weather stock api key currency rss provider',permissions:'permission bookmarks history tabs downloads notification',performance:'animations refresh battery performance',data:'backup export import restore sync recovery reset',accessibility:'keyboard shortcut contrast motion',about:'version help privacy changelog'};for(const b of root.querySelectorAll('.settings-tabs button'))b.hidden=!!q&&!((b.textContent+' '+terms[b.dataset.tab]).toLowerCase().includes(q));}
 if(el.matches('[data-note]')&&!editing){
  const id=el.dataset.dataset,val=el.value;clearTimeout(noteTimers.get(id));noteTimers.set(id,setTimeout(()=>commit(s=>{if(s.datasets[id])s.datasets[id].content.text=val;},{rerender:false}).catch(report),200));
 }
 if(el.matches('[data-browser-filter]'))for(const row of el.closest('[data-browser]').querySelectorAll('[data-filter-text]'))row.hidden=!row.dataset.filterText.includes(el.value.toLowerCase());
 if(el.matches('[data-convert-amount]'))updateConversion(el.closest('.conversion'));
});
let reorderSource=null;
root.addEventListener('dragstart',e=>{const row=e.target.closest('[data-reorder]');if(!row)return;reorderSource={id:row.dataset.reorder,widget:row.dataset.widgetId};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',row.dataset.reorder);});
root.addEventListener('dragover',e=>{const row=e.target.closest('[data-reorder]');if(row&&reorderSource?.widget===row.dataset.widgetId){e.preventDefault();row.classList.add('drag-over');}});
root.addEventListener('dragleave',e=>e.target.closest('[data-reorder]')?.classList.remove('drag-over'));
root.addEventListener('drop',e=>{const row=e.target.closest('[data-reorder]');if(!row||reorderSource?.widget!==row.dataset.widgetId)return;e.preventDefault();const v=widget(row.dataset.widgetId),from=reorderSource.id,to=row.dataset.reorder;reorderSource=null;editChange(s=>{const arr=s.datasets[v.dataId].content,i=arr.findIndex(x=>x.id===from),j=arr.findIndex(x=>x.id===to);if(i>=0&&j>=0){const [item]=arr.splice(i,1);arr.splice(j,0,item);}});});
root.addEventListener('dragend',()=>{reorderSource=null;root.querySelectorAll('.drag-over').forEach(x=>x.classList.remove('drag-over'));});
root.addEventListener('focusout',e=>{
 const el=e.target;if(el.matches('[data-note]')&&!editing){const id=el.dataset.dataset,val=el.value;clearTimeout(noteTimers.get(id));commit(s=>{if(s.datasets[id])s.datasets[id].content.text=val;},{rerender:false}).catch(report);}
});
root.addEventListener('submit',e=>{
 const form=e.target;if(!form.dataset.form)return;e.preventDefault();const v=widget(form.dataset.id),f=new FormData(form);if(!v||editing)return;
 if(form.dataset.form==='search'){const q=String(f.get('query')).trim();const engine=form.querySelector('[data-search-engine]')?.value||(v.config.engine==='inherit'?state.prefs.engine:v.config.engine);const url=searchUrl(q,engine,state.prefs);
 if(url){if(v.config.history||v.config.suggestions){const p=commit(s=>{s.history=[q,...s.history.filter(x=>x!==q)].slice(0,100);},{rerender:false});if(state.prefs.open==='same'){p.then(()=>navigate(url,'same')).catch(report);return;}p.catch(report);}navigate(url,state.prefs.open);}return;}
 if(form.dataset.form==='task'){const val=String(f.get('text')).trim();if(!val)return;commit(s=>{s.datasets[v.dataId].content.push({id:uid(),text:val,done:false,priority:'Normal',deadline:''});}).catch(report);}
});
function dragPreview(e){
 if(!drag||e.pointerId!==drag.pointer)return;
 const w=workspace(),dx=(e.clientX-drag.x)/drag.scaleX,dy=(e.clientY-drag.y)/drag.scaleY;
 if(!drag.active&&Math.hypot(dx,dy)<3)return;
 drag.active=true;root.classList.add('dragging');
 const req={...drag.rect};if(drag.mode==='move'){req.x+=dx;req.y+=dy;}else{req.w+=dx;req.h+=dy;}
 const list=drag.compact?projection.widgets:w.widgets;if(drag.mode==='move'&&w.mode==='hybrid')Object.assign(req,snapRect(req,widget(drag.id).type,drag.compact?projection.bounds:w.base,'hybrid',list.filter(v=>v.id!==drag.id),currentGap(w)));
 const res=changeLayout(list,drag.id,req,drag.compact?projection.bounds:w.base,{auto:w.auto,grid:w.mode==='grid',gap:currentGap(w),allowOverlap:w.allowOverlap});drag.result=res;
 const canvas=root.querySelector('#canvas');canvas.classList.toggle('invalid',!res.ok);
 const projected=res.ok?res.widgets:drag.original;
 for(const v of projected){const el=canvas.querySelector('[data-widget="'+v.id+'"]');if(!el)continue;for(const [prop,k] of [['left','x'],['top','y'],['width','w'],['height','h']])el.style[prop]=v.rect[k]*(k==='x'||k==='w'?drag.scaleX:drag.scaleY)+'px';}
 if(!res.ok){const el=canvas.querySelector('[data-widget="'+drag.id+'"]');const target=fitRect(req,w.widgets.find(v=>v.id===drag.id).type,drag.compact?projection.bounds:w.base,w.mode==='grid');for(const [prop,k] of [['left','x'],['top','y'],['width','w'],['height','h']])el.style[prop]=target[k]*(k==='x'||k==='w'?drag.scaleX:drag.scaleY)+'px';}
 refreshSearchPlaceholders();
}
root.addEventListener('pointerdown',e=>{
 if(!editing||widgetSetting||e.button!==0)return;const handle=e.target.closest('[data-drag]'),card=e.target.closest('[data-widget]');
 if(!card){if(!e.target.closest('.editor-dock,.editor-panel,.topbar,.dialog')){selected=null;root.querySelectorAll('.widget.selected').forEach(el=>el.classList.remove('selected'));}return;}
 if(e.target.closest('[data-act]')||handle?.disabled)return;
 const v=widget(card.dataset.widget);if(!v)return;
 selected=v.id;root.querySelectorAll('.widget.selected').forEach(el=>el.classList.remove('selected'));card.classList.add('selected');
 if(v.locked||(!handle&&e.pointerType==='touch'))return;
 e.preventDefault();
 const compact=projection.key==='compact',list=compact?projection.widgets:workspace().widgets,scale=compact?1:projection.scale;
 drag={id:selected,mode:handle?.dataset.drag||'move',x:e.clientX,y:e.clientY,rect:clone(list.find(x=>x.id===v.id).rect),scaleX:compact?1:projection.scaleX,scaleY:compact?1:projection.scaleY,pointer:e.pointerId,compact,result:null,active:false,original:clone(list)};
 card.setPointerCapture(e.pointerId);
});
root.addEventListener('pointermove',dragPreview);
root.addEventListener('pointerup',e=>{
 if(!drag||e.pointerId!==drag.pointer)return;const end=drag;drag=null;root.classList.remove('dragging');
 if(end.active&&end.result?.ok){editChange(s=>{const w=activeWorkspace(s);if(end.compact)w.variants.compact={base:clone(projection.bounds),rects:Object.fromEntries(end.result.widgets.map(v=>[v.id,v.rect]))};else w.widgets=end.result.widgets;});}
 else if(end.active){render();if(end.result&&!end.result.ok)notify(end.result.reason,true);}
});
root.addEventListener('pointercancel',()=>{if(drag){drag=null;root.classList.remove('dragging');render();}});
document.addEventListener('keydown',e=>{
 if(sceneOnly){if(e.key==='Escape'){e.preventDefault();setSceneOnly(false);}return;}
 if(e.key==='Escape'){if(workspaceMenu){workspaceMenu=false;render();root.querySelector('.workspace-switch')?.focus({preventScroll:true});return;}if(root.querySelector('#dialog')?.open){pendingSwitch=null;return;}if(widgetSetting){dismissWidgetSettings();}else if(settings){settings='';render();}else if(editing){if(undo.length)confirmDialog('Discard workspace changes?','Your unsaved layout changes will be discarded.',()=>leaveEdit());else leaveEdit();}return;}
 if(state?.prefs.keyboard&&e.altKey&&e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&/^Digit[1-9]$/.test(e.code)&&!e.target.isContentEditable&&!e.target.closest('input,textarea,select,[contenteditable="true"]')&&!root.querySelector('#dialog')?.open){
  const slot=Number(e.code.slice(-1)),target=normalWorkspaces(state).find(w=>w.switchShortcut===slot);
  if(target){e.preventDefault();requestWorkspaceSwitch({id:target.id}).catch(report);return;}
 }
 if(state?.prefs.keyboard&&e.altKey&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&e.key.toUpperCase()===state.prefs.shortcutEdit.slice(-1)){e.preventDefault();if(!editing)startEdit();return;}
 if(!editing||widgetSetting||!/^Arrow/.test(e.key)||e.target.matches('input,select,textarea,button'))return;
 const id=e.target.closest('[data-widget]')?.dataset.widget;if(!id)return;e.preventDefault();const v=widget(id),r=clone(projection.key==='compact'?projection.widgets.find(x=>x.id===id).rect:v.rect),step=workspace().mode==='grid'?24:8,delta={ArrowLeft:-step,ArrowRight:step,ArrowUp:-step,ArrowDown:step}[e.key];
 const horizontal=['ArrowLeft','ArrowRight'].includes(e.key);r[e.shiftKey?(horizontal?'w':'h'):(horizontal?'x':'y')]+=delta;
 applyRect(id,r);root.querySelector('[data-widget="'+id+'"]')?.focus();
});
let rotationBusy=false;
async function tick(){
 if(!state||document.hidden)return;
 const w=workspace();updateTime(root,current(),w);
 if(editing||switchBusy)return;
 if(!rotationBusy&&!root.querySelector('#dialog')?.open&&wallpaperDue(w)&&!document.activeElement?.matches('[data-note],.search-form input')){rotationBusy=true;try{await commit(s=>rotateWallpaper(activeWorkspace(s)));}catch(e){report(e);}finally{rotationBusy=false;}return;}
 for(const v of w.widgets.filter(v=>['timer','pomodoro'].includes(v.type)&&v.runtime?.running&&timerValue(v)<=0)){
  if(timerBusy.has(v.id))continue;timerBusy.add(v.id);
  try{
   let finished=false;await commit(s=>withWidget(s,v.id,a=>{if(!a.runtime.running||timerValue(a)>0)return;finished=true;const r=a.runtime;r.running=false;r.elapsed=r.total??((a.type==='pomodoro'?a.config.work:a.config.minutes)*60000);
    if(a.type==='pomodoro'){const wasBreak=r.phase==='break';const cycle=(r.cycle||0)+(wasBreak?1:0);if(wasBreak&&cycle>=a.config.cycles){a.runtime={phase:'focus',cycle:0,running:false,elapsed:0};}else{a.runtime={phase:wasBreak?'focus':'break',cycle,running:false,elapsed:0,total:(wasBreak?a.config.work:a.config.rest)*60000};}}
   }));
   if(finished){notify(v.title+' finished.');if(state.prefs.notifications)await notifyTimer(v.title+' finished.');}
  }catch(e){report(e);}finally{timerBusy.delete(v.id);}
 }
}
let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!drag&&!root.querySelector('#dialog')?.open)render();},120);});
document.addEventListener('visibilitychange',()=>{const video=wall.querySelector('video');if(document.hidden)video?.pause();else{video?.play().catch(()=>{});tick();if(!editing)for(const el of root.querySelectorAll('[data-widget]')){const v=widget(el.dataset.widget);if(v)hydrateWidget(el,v,state).catch(report);}}});
window.addEventListener('online',()=>{if(!editing)render();});window.addEventListener('offline',()=>notify('Offline · local features remain available.'));
subscribe(async()=>{if(editing)return;const newState=await loadState();if(newState.workspaces.some(w=>w.id===state.active))newState.active=state.active;if(document.activeElement?.matches('[data-note],.search-form input')){state=newState;return;}state=newState;render();});
onPermissionChange(async()=>{grants=await granted();if(!editing)render();});
setInterval(tick,1000);
 // The displayed stopwatch uses elapsed timestamps; animation frames only update text.
 function stopwatchFrame(){if(!document.hidden&&state&&!drag){for(const el of root.querySelectorAll('[data-stopwatch]')){const v=widget(el.dataset.stopwatch);if(v?.runtime?.running)el.textContent=stopwatchDuration(timerValue(v));}}requestAnimationFrame(stopwatchFrame);}
 requestAnimationFrame(stopwatchFrame);
setInterval(()=>{if(!document.hidden&&!editing&&state)for(const el of root.querySelectorAll('[data-provider],[data-browser]')){const card=el.closest('[data-widget]'),v=widget(card?.dataset.widget);if(v)hydrateWidget(card,v,state).catch(report);}},60000);
try{
 state=await loadState();if(!state.workspaces?.length)throw Error('No workspace available.');
 // Default workspace for new pages; retain current active view on this tab.
 if(isExtension)state.active=state.defaultWorkspace||state.active;
 grants=await granted();render();tick();
 if(!isExtension&&'serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
}catch(e){root.innerHTML='<div class="fatal"><h1>Unable to open AShform</h1><p>'+esc(e.message)+'</p><p>Browser local storage must be available. Reload the page to try again.</p><button onclick="location.reload()">Reload</button></div>';console.error(e);}
