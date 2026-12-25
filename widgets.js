import {esc,icon,btn,ib,empty,attrId,opt} from './ui.js';
import {clockText,safeUrl,safeColor,engines,widgetTypes,greetingText} from './model.js';
import {weather,weatherLabel,stocks,rates,rss} from './providers.js';
import {browserItems,isExtension,widgetPermission,hasPermission} from './platform.js';
const attr=(v)=>attrId(v.id);
const link=(url,label,extra='')=>{const safe=safeUrl(url);return safe?'<a href="'+esc(safe)+'" '+extra+' rel="noreferrer noopener">'+esc(label)+'</a>':'<span>'+esc(label)+'</span>';};
const head=(v,sub='')=>'<div class="widget-head"><span>'+esc(v.title)+'</span>'+ (sub?'<small>'+esc(sub)+'</small>':'')+'</div>';
const dateText=(d,p)=>{if(p.date==='iso')return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');try{return new Intl.DateTimeFormat(p.locale,p.date==='iso'?{year:'numeric',month:'2-digit',day:'2-digit'}:p.date==='short'?{dateStyle:'short'}:{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(d)}catch{return d.toDateString()}};
const formatted=(v,p)=>{const value=clockText(new Date(),v.config,p),m=/^(.*?)[\s\u202f]+(am|pm|a\.m\.|p\.m\.)$/i.exec(value);return m?'<span class="clock-main">'+esc(m[1])+'</span><small class="clock-period">'+esc(m[2])+'</small>':'<span class="clock-main">'+esc(value)+'</span>';};
export function timerValue(v,now=Date.now()){
 const r=v.runtime||{},elapsed=r.running?Math.max(0,now-r.started):0;
 if(v.type==='stopwatch')return Math.max(0,(r.elapsed||0)+elapsed);
 const total=r.total??(v.type==='pomodoro'?(v.config.work||25)*60000:(v.config.minutes||5)*60000);
 return Math.max(0,total-(r.elapsed||0)-elapsed);
}
export function duration(ms){let s=Math.floor(Math.max(0,ms)/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).slice(s>=3600?0:1).join(':')}
export function stopwatchDuration(ms){const n=Math.max(0,Math.floor(ms));const sec=Math.floor(n/1000);return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(v=>String(v).padStart(2,'0')).join(':')+'.'+String(n%1000).padStart(3,'0');}
const timerParts=v=>{const ms=timerValue(v),total=Math.max(1,v.runtime?.total??((v.type==='pomodoro'?v.config.work:v.config.minutes)||5)*60000);return {ms,pct:Math.max(0,Math.min(100,ms/total*100))};};
const controls=(v,a)=>'<div class="timer-controls">'+btn('timer-toggle',v.runtime?.running?'Pause':'Start',v.runtime?.running?'pause':'play',a,'primary small')+ib('timer-reset','Reset timer','refresh',a)+'</div>';
export function widgetHTML(v,s,w){
 const c=v.config,p=s.prefs,d=s.datasets[v.dataId],a=attr(v);
 switch(v.type){
 case 'clock':return c.analog?'<div class="analog-wrap"><div class="analog" data-analog="'+esc(v.id)+'"><i class="hand hour"></i><i class="hand minute"></i><i class="hand second"></i><b></b><span>12</span><span>3</span><span>6</span><span>9</span></div></div>':'<div class="clock-display" data-clock="'+esc(v.id)+'">'+formatted(v,p)+'</div>';
 case 'date':return c.month?head(v)+'<div class="month" data-month="'+esc(v.id)+'">'+calendarHTML(new Date(),p,c.firstDay)+'</div>':'<div class="date-display" data-date>'+esc(dateText(new Date(),p))+'</div>';
 case 'greeting':return '<div class="greeting" data-greeting>'+esc(greetingText(p,new Date(),c.message||''))+'</div>';
 case 'search':{const e=c.engine==='inherit'?p.engine:c.engine;const available=[...new Set([...p.engines,...Object.keys(p.customEngines),e])];return '<form class="search-form" data-form="search" '+a+'>'+ (c.switcher!==false?'<label class="engine-picker"><span class="engine-label" data-short="'+esc(e.slice(0,1))+'">'+esc(e)+'</span>'+icon('chevron')+'<select aria-label="Search engine" data-search-engine>'+available.map(k=>opt(k,k,e)).join('')+'</select></label>':'<span class="search-symbol">'+icon('search')+'</span>')+'<input name="query" aria-label="Search the web or enter address" autocomplete="off" placeholder="Search" '+((c.history||c.suggestions)?'list="search-history"':'')+'><button aria-label="Search" type="submit" class="icon-btn">'+icon('search')+'</button></form>';}
 case 'shortcut':case 'shortcuts':{const arr=d?.content||[];const groups=[];for(const item of arr){if(item.group&&!groups.includes(item.group))groups.push(item.group);}return '<div class="shortcut-list '+esc(c.view)+'">'+arr.filter(i=>!i.group).map(i=>shortcut(i,c,s,v.type==='shortcut')).join('')+groups.map(g=>'<button class="shortcut folder-shortcut" data-act="open-folder" '+a+' data-group="'+esc(g)+'"><span class="shortcut-icon">'+icon('folder')+'</span>'+(c.labels?'<span>'+esc(g)+'</span>':'')+'</button>').join('')+(v.type==='shortcut'?'':btn('shortcut-add','Add','plus',a,'shortcut-add small'))+'</div>';}
 case 'notes':return head(v)+(c.preview?'<div class="note-preview">'+formatNote(d?.content?.text||'')+'</div>':'<textarea class="note-area" aria-label="'+esc(v.title)+'" data-dataset="'+esc(v.dataId)+'" data-note placeholder="Write something…">'+esc(d?.content?.text||'')+'</textarea>');
 case 'tasks':case 'goals':{
 const items=d?.content||[],today=new Date().toLocaleDateString('en-CA'),isGoal=v.type==='goals';
 const completed=items.filter(i=>isGoal?i.doneDate===today:i.done).length,pct=Math.round(100*completed/Math.max(1,items.length));
 const rows=items.map(i=>'<div class="task-row"><label><input type="checkbox" data-task="'+esc(i.id)+'" '+a+' '+((isGoal?i.doneDate===today:i.done)?'checked':'')+'><span>'+esc(i.text)+(i.deadline?'<small>'+esc(i.deadline)+'</small>':'')+'</span></label>'+(i.priority&&i.priority!=='Normal'?'<small class="priority priority-'+esc(i.priority.toLowerCase())+'">'+esc(i.priority)+'</small>':'')+ib('task-remove','Remove item','close',a+' data-item="'+esc(i.id)+'')+'</div>').join('');
 const form='<form class="inline-form" data-form="task" '+a+'><input name="text" required maxlength="200" aria-label="New item" placeholder="Add '+(isGoal?'goal':'task')+'…"><button class="icon-btn" aria-label="Add item">'+icon('plus')+'</button></form>';
 if(isGoal)return head(v)+'<div class="goal-summary"><div class="goal-ring" style="--progress:'+pct+'%"><strong>'+pct+'%</strong></div><div><strong>'+completed+' / '+items.length+'</strong><small>Today&#39;s goals</small></div></div><div class="item-scroll">'+(rows||'<p class="quiet-empty">Set a goal for today.</p>')+'</div>'+form;
 return head(v,completed+' of '+items.length)+'<div class="task-summary"><span>'+Math.max(0,items.length-completed)+' remaining</span><div class="progress-track"><i style="width:'+pct+'%"></i></div></div><div class="item-scroll">'+(rows||'<p class="quiet-empty">Your list is clear.</p>')+'</div>'+form;}

 case 'world':return head(v)+'<div class="world-list">'+String(c.zones||'').split(',').map(z=>z.trim()).filter(Boolean).slice(0,12).map(z=>'<div><span>'+esc(z.split('/').pop().replaceAll('_',' '))+'</span><strong data-world="'+esc(z)+'" '+a+'>'+esc(clockText(new Date(),{zone:z},p))+'</strong></div>').join('')+'</div>';
 case 'countdown':{
  const configured=!!c.target&&Number.isFinite(Date.parse(c.target));
  return '<div class="widget-head countdown-head"><span>'+esc(configured?(c.name||'Event'):v.title)+'</span>'+(configured?'<div class="countdown-tools">'+ib('countdown-edit','Edit countdown','edit',a)+ib('countdown-reset','Reset countdown','refresh',a)+'</div>':'')+'</div>'+
  (configured?'<div class="timer-value" data-countdown="'+esc(v.id)+'">'+esc(countdown(c))+'</div>':'<div class="countdown-empty">'+btn('countdown-edit','Set date','calendar',a,'small primary')+'</div>');}
 case 'timer':{const t=timerParts(v);return head(v)+'<div class="timer-segments" data-timer="'+esc(v.id)+'">'+duration(t.ms)+'</div><div class="timer-track"><i data-timer-progress="'+esc(v.id)+'" style="width:'+t.pct+'%"></i></div><div class="quick-timers">'+[1,5,10,25].map(m=>'<button type="button" data-act="timer-preset" '+a+' data-minutes="'+m+'" '+(v.runtime?.running?'disabled':'')+' class="'+(c.minutes===m?'active':'')+'">'+m+'m</button>').join('')+'</div>'+controls(v,a);}
 case 'pomodoro':{const t=timerParts(v);return head(v)+'<div class="pomodoro-dial" data-pomodoro-dial="'+esc(v.id)+'" style="--progress:'+t.pct+'%"><div><strong data-timer="'+esc(v.id)+'">'+duration(t.ms)+'</strong><small>'+(v.runtime?.phase==='break'?'Break':'Focus')+'</small></div></div><div class="focus-cycles" aria-label="Cycle '+((v.runtime?.cycle||0)+1)+' of '+c.cycles+'">'+Array.from({length:Math.min(c.cycles,20)},(_,i)=>'<i class="'+(i<(v.runtime?.cycle||0)?'done':i===(v.runtime?.cycle||0)?'active':'')+'"></i>').join('')+'</div>'+controls(v,a);}
 case 'stopwatch':{const laps=v.runtime?.laps||[];return head(v)+'<div class="stopwatch-readout" data-stopwatch="'+esc(v.id)+'">'+stopwatchDuration(timerValue(v))+'</div><div class="stopwatch-controls">'+btn('timer-toggle',v.runtime?.running?'Pause':'Start',v.runtime?.running?'pause':'play',a,'primary small')+btn('stopwatch-lap','Lap','',''+a+(v.runtime?.running?'':' disabled'),'small')+ib('timer-reset','Reset stopwatch','refresh',a)+'</div><div class="lap-list">'+laps.slice().reverse().map((n,i)=>'<div><span>Lap '+String(laps.length-i).padStart(2,'0')+'</span><b>'+stopwatchDuration(n)+'</b></div>').join('')+'</div>';}

 case 'calculator':return head(v)+'<div class="calc"><input readonly aria-label="Calculator display" data-calc-display="'+esc(v.id)+'" value="0"><div class="calc-grid">'+['C','⌫','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','±','0','.','='].map(k=>'<button data-act="calc" '+a+' data-key="'+esc(k)+'" class="'+(['÷','×','−','+','='].includes(k)?'calc-op':['C','⌫','%','±'].includes(k)?'calc-util':'')+'">'+esc(k)+'</button>').join('')+'</div></div>';
 case 'unit':return head(v)+'<div class="conversion" '+a+'><select data-unit-kind aria-label="Unit type">'+Object.keys(units).map(k=>opt(k,k,c.kind)).join('')+'</select><div class="convert-row"><input type="number" aria-label="Amount" data-convert-amount value="1" step="any"><select aria-label="From" data-unit-from>'+Object.keys(units[c.kind]||units.length).map(k=>opt(k,k)).join('')+'</select></div><div class="convert-row"><output data-convert-result>1</output><select aria-label="To" data-unit-to>'+Object.keys(units[c.kind]||units.length).map(k=>opt(k,k)).join('')+'</select></div></div>';
 case 'currency':return head(v)+'<div class="conversion" '+a+'><div class="convert-row"><input type="number" aria-label="Amount" data-convert-amount value="1" step="any"><span>'+esc(c.from)+'</span></div><div class="convert-row"><output data-convert-result>—</output><span>'+esc(c.to)+'</span></div><div class="provider-content" data-provider="'+esc(v.id)+'"><small>Loading rate…</small></div></div>';
 case 'weather':case 'stocks':case 'rss':return head(v)+'<div class="provider-content" data-provider="'+esc(v.id)+'">'+empty('Select settings to configure.','configure')+'</div>';
 default:if(widgetPermission[v.type])return head(v)+'<div class="browser-content" data-browser="'+esc(v.id)+'">'+empty(isExtension?'Checking permissions…':'Available in the browser extension.')+'</div>';return '';
 }
}
function shortcut(i,c,s,single=false){
 const url=safeUrl(i.url);if(!url)return '';
 let custom=i.icon&&s.assets[i.icon]?.url;
 const image=custom?'<img src="'+esc(custom)+'" alt="">':c.icons?'<img data-favicon src="'+esc(new URL('/favicon.ico',url).href)+'" alt="" loading="lazy">':'';
 const label=i.name||new URL(url).hostname;
 const tab=(c.open==='inherit'?s.prefs.open:c.open)==='new'?'_blank':'_self';
 return '<a class="shortcut" href="'+esc(url)+'" target="'+tab+'" rel="noopener noreferrer" title="'+esc(label)+'"><span class="shortcut-icon" '+(single?'style="--icon-size:'+Math.max(20,Math.min(150,Number(c.iconSize)||46))+'px;--icon-radius:'+Math.max(0,Math.min(50,Number(c.iconShape)||12))+'px;--icon-fg:'+safeColor(c.iconColor,'#ffffff')+';--icon-bg:'+safeColor(c.iconBackground,'#263f49')+'"':'')+'><span>'+esc(label.slice(0,1).toUpperCase())+'</span>'+image+'</span>'+(c.labels?'<span class="shortcut-name">'+esc(label)+'</span>':'')+'</a>';
}
export function folderHTML(v,s,group){return '<div class="shortcut-list tiles">'+(s.datasets[v.dataId]?.content||[]).filter(i=>i.group===group).map(i=>shortcut(i,v.config,s)).join('')+'</div>'}
function formatNote(text){return esc(text).split('\n').map(line=>{const fmt=line.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>');return line.startsWith('# ')?'<h3>'+fmt.slice(2)+'</h3>':line.startsWith('- ')?'<div>• '+fmt.slice(2)+'</div>':'<div>'+fmt+'</div>';}).join('');}
function greeting(p){const h=new Date().getHours();return (h<12?'Good morning':h<18?'Good afternoon':'Good evening')+(p.name?', '+p.name:'')+'.';}
function calendarHTML(d,p,firstDay){
 const year=d.getFullYear(),month=d.getMonth(),first=(new Date(year,month,1).getDay()+(firstDay==='monday'?6:0))%7,end=new Date(year,month+1,0).getDate();
 return '<div class="month-title">'+esc(d.toLocaleDateString(p.locale,{month:'long',year:'numeric'}))+'</div><div class="calendar-grid">'+(firstDay==='monday'?['M','T','W','T','F','S','S']:['S','M','T','W','T','F','S']).map(x=>'<small>'+x+'</small>').join('')+Array(first).fill('<span></span>').join('')+Array.from({length:end},(_,i)=>'<span class="'+(i+1===d.getDate()?'today':'')+'">'+(i+1)+'</span>').join('')+'</div>';
}
export function countdown(c,now=Date.now()){if(!c.target)return 'Set date';const n=Date.parse(c.target)-now;if(!Number.isFinite(n))return 'Set date';if(n<=0)return 'Reached';const sec=Math.ceil(n/1000);return Math.floor(sec/86400)+'d '+[Math.floor(sec/3600)%24,Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');}
const units={length:{m:1,cm:.01,km:1000,in:.0254,ft:.3048,mi:1609.344},mass:{kg:1,g:.001,lb:.45359237,oz:.028349523},volume:{L:1,mL:.001,gal:3.785411784},temperature:{C:1,F:1,K:1},time:{s:1,min:60,h:3600,day:86400},data:{B:1,KB:1000,MB:1e6,GB:1e9,KiB:1024,MiB:1048576}};
export function convert(n,kind,from,to){if(!Number.isFinite(n)||!units[kind]?.[from]||!units[kind]?.[to])return NaN;if(kind==='temperature'){let c=from==='F'?(n-32)*5/9:from==='K'?n-273.15:n;return to==='F'?c*9/5+32:to==='K'?c+273.15:c;}return n*units[kind][from]/units[kind][to];}
export function updateConversion(root,rate){const n=Number(root.querySelector('[data-convert-amount]')?.value),out=root.querySelector('[data-convert-result]');if(!out)return;const kind=root.querySelector('[data-unit-kind]')?.value;
 let result=kind?convert(n,kind,root.querySelector('[data-unit-from]').value,root.querySelector('[data-unit-to]').value):n*Number(rate??root.dataset.rate);
 out.textContent=Number.isFinite(result)?Number(result.toPrecision(9)).toLocaleString('en',{maximumFractionDigits:8}):'—';
}
export function updateTime(root,s,w){
 for(const el of root.querySelectorAll('[data-clock]')){const v=w.widgets.find(v=>v.id===el.dataset.clock);if(v)el.innerHTML=formatted(v,s.prefs);}
 for(const el of root.querySelectorAll('[data-date]'))el.textContent=dateText(new Date(),s.prefs);
 for(const el of root.querySelectorAll('[data-greeting]')){const v=w.widgets.find(v=>v.id===el.closest('[data-widget]')?.dataset.widget);el.textContent=greetingText(s.prefs,new Date(),v?.config.message||'');}
 for(const el of root.querySelectorAll('[data-world]')){el.textContent=clockText(new Date(),{zone:el.dataset.world},s.prefs);}
 for(const el of root.querySelectorAll('[data-countdown]')){const v=w.widgets.find(v=>v.id===el.dataset.countdown);if(v)el.textContent=countdown(v.config);}
 for(const el of root.querySelectorAll('[data-timer]')){const v=w.widgets.find(v=>v.id===el.dataset.timer);if(v)el.textContent=duration(timerValue(v));}
 for(const el of root.querySelectorAll('[data-stopwatch]')){const v=w.widgets.find(v=>v.id===el.dataset.stopwatch);if(v)el.textContent=stopwatchDuration(timerValue(v));}
 for(const el of root.querySelectorAll('[data-timer-progress],[data-pomodoro-dial]')){const v=w.widgets.find(v=>v.id===(el.dataset.timerProgress||el.dataset.pomodoroDial));if(v){const pct=timerParts(v).pct+'%';if(el.hasAttribute('data-timer-progress'))el.style.width=pct;else el.style.setProperty('--progress',pct);}}
 for(const el of root.querySelectorAll('[data-analog]')){const v=w.widgets.find(v=>v.id===el.dataset.analog);if(!v)continue;let d=new Date();const zone=v.config.zone||s.prefs.zone;if(zone){try{const parts=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(d);const get=k=>Number(parts.find(x=>x.type===k)?.value);el.querySelector('.hour').style.transform='rotate('+(get('hour')*30+get('minute')*.5)+'deg)';el.querySelector('.minute').style.transform='rotate('+get('minute')*6+'deg)';el.querySelector('.second').style.transform='rotate('+get('second')*6+'deg)';continue;}catch{}}el.querySelector('.hour').style.transform='rotate('+(d.getHours()*30+d.getMinutes()*.5)+'deg)';el.querySelector('.minute').style.transform='rotate('+d.getMinutes()*6+'deg)';el.querySelector('.second').style.transform='rotate('+d.getSeconds()*6+'deg)';}
}
const status=r=>'<small class="provider-status">'+(r.stale?'Cached · ':'Updated ')+(r.at?esc(new Date(r.at).toLocaleString()):'')+'</small>';
export async function hydrateWidget(el,v,s){
 if(!el.isConnected)return;
 const c=v.config,p=s.prefs, a=attr(v);
 const slot=el.querySelector('[data-provider]');
 if(slot){
  let r;try{
   if(v.type==='weather')r=await weather(c,p);
   if(v.type==='stocks')r=await stocks(c,p);
   if(v.type==='currency')r=await rates(c,p);
   if(v.type==='rss')r=await rss(c,p);
  }catch(e){r={error:e.message};}
  if(!el.isConnected)return;
  if(!r?.data){slot.innerHTML='<div class="empty"><span>'+esc(r?.error||'No data')+'</span>'+btn('configure','Settings','settings',a,'small')+'</div>';return;}
  if(v.type==='weather'){
   const d=r.data,unit=c.unit==='inherit'?p.temperature:c.unit;
   slot.innerHTML='<small class="place">'+esc(c.place)+'</small><div class="weather-main"><strong>'+esc(Math.round(d.current.temperature_2m))+'°</strong>'+icon('cloud')+'</div><span>'+esc(weatherLabel(d.current.weather_code))+' · °'+(unit==='fahrenheit'?'F':'C')+'</span><div class="forecast">'+d.daily.time.slice(0,c.days||3).map((t,i)=>'<span>'+esc(new Date(t+'T12:00').toLocaleDateString(p.locale,{weekday:'short'}))+'<b>'+esc(Math.round(d.daily.temperature_2m_max[i]))+'°</b><small>'+esc(Math.round(d.daily.temperature_2m_min[i]))+'°</small></span>').join('')+'</div>'+status(r)+link('https://open-meteo.com','Open-Meteo','target="_blank" class="provider-credit"');}
  if(v.type==='stocks')slot.innerHTML='<div class="item-scroll">'+r.data.map(q=>'<div class="data-row"><b>'+esc(q.symbol)+'</b><span>'+(q.data?esc(q.data.price)+'<small>'+esc(q.data.change||'')+' · '+esc(q.data.date)+(q.stale?' · Cached':'')+'</small>':esc(q.error||'Unavailable'))+'</span></div>').join('')+'</div><small>Alpha Vantage · latest available quote, not live.</small>';
  if(v.type==='rss')slot.innerHTML='<div class="item-scroll">'+r.data.slice(0,c.count||5).map(i=>'<div class="feed-row">'+link(i.url,i.title,'target="_blank"')+'</div>').join('')+'</div>'+status(r);
  if(v.type==='currency'){const root=slot.closest('.conversion');root.dataset.rate=r.data.rate;updateConversion(root,r.data.rate);slot.innerHTML='<small>Reference rate · '+esc(r.data.date)+(r.stale?' · Cached':'')+' · Frankfurter</small>';}
 }
 const browser=el.querySelector('[data-browser]');
 if(browser&&isExtension){
  try{if(!await hasPermission(v.type)){browser.innerHTML='<div class="empty"><span>Permission required to use this widget.</span>'+btn('permission','Allow access','shield',a,'small')+'</div>';return;}
   const items=await browserItems(v.type);if(!el.isConnected)return;
   browser.innerHTML='<input class="browser-filter" data-browser-filter placeholder="Filter…" aria-label="Filter '+esc(v.title)+'"><div class="item-scroll">'+items.map((i,n)=>'<div class="browser-row" data-filter-text="'+esc((i.title+' '+i.url).toLowerCase())+'"><button class="linklike" data-act="browser-open" '+a+' data-index="'+n+'">'+esc(i.title||i.url||'Untitled')+'<small>'+esc(i.detail||'')+'</small></button>'+(c.manage&&v.type!=='sessions'?ib('browser-remove',v.type==='downloads'?'Remove download record':'Remove','trash',a+' data-index="'+n+'"'):'')+(c.manage&&v.type==='bookmarks'?ib('browser-edit','Edit bookmark','edit',a+' data-index="'+n+'"'):'')+(c.manage&&v.type==='downloads'&&i.state==='in_progress'?ib('browser-cancel','Cancel download','close',a+' data-index="'+n+'"'):'')+'</div>').join('')+(items.length?'':'<small>No items</small>')+'</div>'+(c.manage&&v.type==='bookmarks'?btn('browser-add','Add bookmark','plus',a,'small'):'');
   browser._items=items;
  }catch(e){browser.innerHTML=empty(e.message);}
 }
}
