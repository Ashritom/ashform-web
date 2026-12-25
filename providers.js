import {cached,apiKey,readRecord,writeRecord} from './storage.js';
import {hasPermission,rssOrigins} from './platform.js';
async function get(url,kind='json'){
 const r=await fetch(url,{signal:AbortSignal.timeout(12000),credentials:'omit',referrerPolicy:'no-referrer'});
 if(!r.ok)throw Error('Provider returned HTTP '+r.status);return kind==='json'?r.json():r.text();
}
const ttl=(p,base)=>base*(p==='lightweight'?2:p==='full'?.75:1);
export async function findCity(q){
 const u=new URL('https://geocoding-api.open-meteo.com/v1/search');u.search=new URLSearchParams({name:q,count:'8',language:'en',format:'json'});return ((await get(u)).results||[]).map(i=>({name:[i.name,i.admin1,i.country].filter(Boolean).join(', '),lat:i.latitude,lon:i.longitude}));
}
export const weatherLabel=n=>n===0?'Clear':n<=3?'Partly cloudy':n<=48?'Fog':n<=57?'Drizzle':n<=67?'Rain':n<=77?'Snow':n<=82?'Showers':n<=86?'Snow showers':'Thunderstorms';
export async function weather(config,prefs){
 if(!Number.isFinite(config.lat)||!Number.isFinite(config.lon))return {error:'Choose a location in widget settings.'};
 if(!await hasPermission('weather'))return {error:'Allow weather service in widget settings.'};
 const unit=config.unit==='inherit'?prefs.temperature:config.unit,key='weather:'+config.lat+','+config.lon+':'+unit;
 return cached(key,ttl(prefs.performance,30*60000),async()=>{
  const u=new URL('https://api.open-meteo.com/v1/forecast');
  u.search=new URLSearchParams({latitude:config.lat,longitude:config.lon,current:'temperature_2m,weather_code',daily:'weather_code,temperature_2m_max,temperature_2m_min',temperature_unit:unit==='fahrenheit'?'fahrenheit':'celsius',timezone:'auto',forecast_days:'7'});
  const d=await get(u);if(!d.current||!d.daily)throw Error('Forecast not available');return d;
 });
}
export async function stocks(config,prefs){
 const key=await apiKey();if(!key)return {error:'Add your own Alpha Vantage API key in settings.'};
 if(!await hasPermission('stocks'))return {error:'Allow market data access in widget settings.'};
 const syms=[...new Set(String(config.symbols||'').toUpperCase().split(/[\s,]+/).filter(s=>/^[A-Z0-9.:-]{1,24}$/.test(s)))].slice(0,10);
 const results=await Promise.all(syms.map(symbol=>cached('quote:'+symbol,6*3600000,async()=>{
  // Shared conservative cap for the free 25-request plan. No developer-issued keys.
  const reserve=async()=>{const day=new Date().toISOString().slice(0,10);let count=await readRecord('stock-quota');if(count?.day!==day)count={day,count:0};if(count.count>=25)throw Error('Daily local request budget exhausted');count.count++;await writeRecord('stock-quota',count);};
  if(navigator.locks)await navigator.locks.request('avenfold-stock-quota',reserve);else await reserve();
  const u=new URL('https://www.alphavantage.co/query');u.search=new URLSearchParams({function:'GLOBAL_QUOTE',symbol,apikey:key});
  const d=await get(u),q=d['Global Quote'];if(!q?.['05. price'])throw Error(d.Note||d.Information||'Quote not available under this API plan');
  return {symbol,price:q['05. price'],date:q['07. latest trading day'],change:q['10. change percent']};
 })));
 return {data:results.map((r,i)=>({...r,symbol:syms[i]})),at:Date.now()};
}
export async function rates(config,prefs){
 if(!await hasPermission('currency'))return {error:'Allow exchange rate access in widget settings.'};
 const base=String(config.from).toUpperCase(),to=String(config.to).toUpperCase();
 if(!/^[A-Z]{3}$/.test(base)||!/^[A-Z]{3}$/.test(to))return {error:'Enter three-letter currency codes.'};
 if(base===to)return {data:{rate:1,date:new Date().toISOString().slice(0,10)},at:Date.now()};
 return cached('rates:'+base+':'+to,ttl(prefs.performance,12*3600000),async()=>{
 const u=new URL('https://api.frankfurter.dev/v1/latest');u.search=new URLSearchParams({base,symbols:to});const d=await get(u);if(!Number.isFinite(d.rates?.[to]))throw Error('Currency pair not available');return {rate:d.rates[to],date:d.date};});
}
export async function rss(config,prefs){
 if(!config.url)return {error:'Add an RSS or Atom feed URL.'};
 if(!await hasPermission('rss',rssOrigins(config.url)))return {error:'Allow access to this feed in widget settings.'};
 return cached('rss:'+config.url,ttl(prefs.performance,30*60000),async()=>{
 const raw=await get(config.url,'text');if(raw.length>2_000_000)throw Error('Feed too large');const xml=new DOMParser().parseFromString(raw,'application/xml');if(xml.querySelector('parsererror'))throw Error('Invalid XML feed');
 return [...xml.querySelectorAll('item, entry')].slice(0,25).map(i=>({title:i.querySelector('title')?.textContent||'Untitled',url:i.querySelector('link')?.getAttribute('href')||i.querySelector('link')?.textContent||'',date:i.querySelector('pubDate, updated, published')?.textContent||''}));
 });
}
