// Human-authored art direction; original generated artwork, bundled locally.
const categories=[
 ['Nature','nature',['Verdant Hour','Black Shore','Nordic Fjord','Alpine Dawn','Copper Canyon','Blue Coast','Amber Woods','Rice Terraces','Lavender Field','Quiet Lake']],
 ['Architecture','architecture',['Solmere','Courtyard','Loft Light','Desert Modern','Concrete Steps','Stone Gallery','Mediterranean Arches','Glass City']],
 ['Space','space',['Earthrise','Rings of Saturn','Violet Nebula','Moon Meridian','Lunar Silence','Mars Dunes','Polar Aurora','Galactic Core']],
 ['Minimal','minimal',['Stillform','Ivory Arc','Pale Dune','Slate Horizon','Sand Lines','Graphite Form','Pebble Garden','Snow Line']],
 ['Abstract','abstract',['Asterline','Emerald Glass','Rose Ribbon','Purple Flow','Amber Layers','Dark Chrome','Indigo Ridges','Lavender Curves']],
 ['Cinematic','moody',['Noct Vale','Fog Signal','Rain Glass','City Noir','Afterglow','Forest Passage','Ghost Hills','Night Tide']],
 ['Illustration','art',['Botanical Study','Ocean Ink','Alpine Print','Mountain Brush','Coastal Canvas','Desert Reverie']],
 ['Technology','tech',['Neon Corridor','Circuit Atlas','Indigo Tunnel','Future Alloy']],
 ['Automotive','cars',['Silver Gullwing','British Green','American Fastback','Ivory Grand Tourer','Rosso Wedge','White Contour','Silver Carrera','Blue Skyline','Obsidian Hypercar','Electric Vision','Future Streamline','Retro Future Racer']]
];
const aliases={nature0:'verdant',architecture0:'solmere',minimal0:'stillform',abstract0:'aster',moody0:'noct'};
const light=['architecture0','architecture1','architecture2','architecture3','architecture4','architecture6','minimal0','minimal1','minimal2','minimal4','minimal6','minimal7','art0','art2','art3','art4','art5','cars0','cars3','cars5','cars9','cars10'];
export const wallpapers=Object.fromEntries(categories.flatMap(([category,prefix,names])=>names.map((name,i)=>{const key=prefix+i,id=aliases[key]||key;return [id,{id,name,category,light:light.includes(key)}]})));
export const wallpaperCategories=categories.map(c=>c[0]);
// Name, surface, readable foreground, accent, font, default surface opacity.
const palette=(name,surface,color,accent,font='DM Sans',opacity=.72)=>({name,surface,color,accent,font,opacity});
export const themes={
 ivory:palette('Ivory','#f9f6ef','#242c2b','#61796d','Cormorant',.88),
 midnight:palette('Midnight','#121a2b','#f4f6fc','#9ab5e4'),
 terracotta:palette('Terracotta','#fff3e4','#3d2922','#a65e3c','Fraunces',.88),
 forest:palette('Forest','#142d27','#edf7eb','#a5d6a8'),
 nebula:palette('Nebula','#19152e','#edf0ff','#ae9dfc','DM Mono'),
 slate:palette('Slate','#ecf1f8','#202d41','#5677a2','DM Sans',.92),
 mono:palette('Monograph','#f8f8f8','#161616','#707070','DM Sans',.86),
 ocean:palette('Ocean','#0a253a','#e5f8ff','#83cddd'),
 graphite:palette('Graphite','#171b21','#f2f5f7','#a8bacd'),
 parchment:palette('Parchment','#fff8e8','#3f3729','#a47b38','Fraunces',.91),
 lavender:palette('Lavender','#f7efff','#443155','#9375af','Fraunces',.9),
 aurora:palette('Aurora','#0e2c31','#ecfffa','#69d6bc'),
 chrome:palette('Chrome','#15191e','#eaf0f7','#bdc8d8','Bebas',.6),
 heritage:palette('Heritage','#f7eee0','#392e25','#a27146','Cormorant',.85)
};
// Rectangles are authored in a 1200 x 660 desktop workspace. Every layout
// is independent; coordinates never change when a theme or wallpaper is changed.
const P=(name,wallpaper,theme,desc,layout)=>({name,wallpaper,theme,desc,layout});
export const presetCatalog={
 verdant:P('Verdant Hour','verdant','forest','Quiet forest · generous central space',[
 ['clock',375,44,450,143,{size:104,opacity:0,textShadow:5}],['date',390,200,420,45,{opacity:.5}],['greeting',340,257,520,54,{size:27,opacity:.48}],['search',330,329,540,64],['shortcuts',300,413,600,108,{opacity:.38}]]),
 stillform:P('Stillform','stillform','ivory','Calm editorial minimalism · ink on ivory',[
 ['greeting',340,84,520,62,{size:34,opacity:0}],['clock',342,161,516,155,{size:112,opacity:0}],['search',300,337,600,64],['shortcuts',360,420,480,100,{opacity:0}]]),
 noct:P('Noct Vale','noct','midnight','Night city · split focus and notes',[
 ['clock',40,80,465,182,{size:105,opacity:0,align:'left'}],['search',40,285,465,62],['shortcuts',40,379,465,110,{opacity:.46}],['pomodoro',540,90,275,399],['notes',835,90,325,194],['tasks',835,304,325,185]]),
 solmere:P('Solmere','solmere','terracotta','Sunlit architecture · asymmetrical editorial',[
 ['greeting',42,54,560,70,{size:36,opacity:.76,align:'left'}],['clock',42,140,560,175,{size:106,opacity:.76,align:'left'}],['search',42,335,560,65],['shortcuts',42,420,560,122],['date',650,140,508,235,{size:22},{month:true}]]),
 aster:P('Asterline','aster','nebula','Iridescent digital dashboard · useful information',[
 ['search',35,28,1130,62],['clock',35,108,420,170,{size:88}],['weather',475,108,300,250],['world',795,108,370,250],['shortcuts',35,294,420,100],['rss',35,412,555,205],['countdown',610,379,555,238]]),
 focusline:P('Focusline','minimal3','slate','Intentional deep work · task board',[
 ['greeting',25,20,590,56,{size:27,opacity:.92,align:'left'}],['search',635,20,540,56],['pomodoro',25,95,330,330],['goals',25,443,330,191],['tasks',375,95,450,539],['notes',845,95,330,539]]),
 monograph:P('Monograph','moody3','mono','High-contrast monochrome · oversized typography',[
 ['clock',45,65,1110,240,{size:172,opacity:.82,font:'Bebas'}],['date',45,322,1110,54,{opacity:.92}],['search',235,402,730,65],['shortcuts',345,483,510,105,{opacity:.88}]]),
 horizon:P('Horizon','nature5','ocean','Panoramic coast · open center',[
 ['clock',30,28,265,105,{size:58,opacity:.52,align:'left'}],['weather',940,28,230,148],['search',340,464,520,60],['shortcuts',400,540,400,95,{opacity:.62}]]),
 ledger:P('Ledger','nature1','graphite','Market workspace · optional live sources',[
 ['clock',25,25,300,86,{size:48}],['search',345,25,830,86],['stocks',25,132,575,310],['currency',620,132,555,178],['rss',25,462,575,173],['calculator',620,330,555,305]]),
 scholar:P('Scholar','art0','parchment','Study desk · notes and planning',[
 ['search',25,22,805,62],['clock',850,22,325,100,{size:54}],['date',25,104,280,258,{},{month:true}],['pomodoro',25,382,280,253],['tasks',325,104,505,245],['notes',325,369,505,266],['goals',850,142,325,493]]),
 drift:P('Drift','abstract7','lavender','Playful and expressive · floating asymmetric forms',[
 ['clock',65,50,470,180,{size:105,opacity:.88,font:'Fraunces'}],['shortcuts',745,40,390,126,{opacity:.82}],['greeting',625,185,500,65,{size:29}],['search',255,278,695,64],['notes',50,385,450,224],['countdown',750,421,380,165]]),
 command:P('Command','tech0','aurora','Browser control center · compact information',[
 ['search',25,20,1150,62],['clock',25,100,255,120,{size:52}],['shortcuts',25,240,255,395],['tabs',300,100,435,535],['bookmarks',755,100,420,255],['downloads',755,375,420,260]]),
 velocite:P('Velocité','cars8','chrome','Black hypercar · cinematic digital display',[
 ['clock',175,144,850,244,{size:172,opacity:0,font:'Bebas',weight:400,letter:1,textShadow:2},{format:'24',depth:true}],['search',370,28,460,63,{opacity:.78,radius:32,font:'DM Sans'}],['shortcuts',400,560,400,88,{opacity:.5,font:'DM Sans',size:13,padding:3}]]),
 apex:P('Apex','cars0','heritage','Vintage silver grand touring · restrained luxury',[
 ['clock',170,128,860,250,{size:170,opacity:0,font:'Bebas',color:'#302a25',letter:1},{format:'24',depth:true}],['greeting',36,21,550,65,{size:26,opacity:.85,align:'left'}],['search',710,21,455,65,{opacity:.93,radius:12,font:'DM Sans'}],['shortcuts',700,559,460,88,{opacity:.84,font:'DM Sans',size:13,padding:3}]])
};
let zoneCache;
export function zoneOptions(){
 if(zoneCache)return zoneCache;
 let zones=[];try{zones=Intl.supportedValuesOf('timeZone')}catch{}
 zones=[...new Set(['Asia/Kolkata','Asia/Dubai','Asia/Tokyo','Asia/Singapore','Europe/London','America/New_York','America/Los_Angeles','Australia/Sydney','UTC',...zones])];
 return zoneCache=[['','Automatic — device time zone'],...zones.sort().map(z=>{let off='';try{off=new Intl.DateTimeFormat('en',{timeZone:z,timeZoneName:'shortOffset'}).formatToParts(new Date()).find(x=>x.type==='timeZoneName')?.value||''}catch{};return [z,z.replaceAll('_',' ').replaceAll('/',' / ')+' · '+off]})];
}

// Hand-inspected foreground silhouettes for the two full-resolution photographs.
// Cover the lower image below the silhouette; non-clock widgets render above this layer.
export const depthMasks={
 cars8:[[0,.815],[.081,.815],[.082,.648],[.101,.615],[.096,.558],[.076,.535],[.075,.499],[.14,.501],[.193,.507],[.247,.525],[.29,.515],[.368,.491],[.429,.482],[.487,.478],[.534,.486],[.59,.51],[.639,.55],[.675,.584],[.728,.589],[.786,.607],[.829,.632],[.874,.668],[.914,.704],[.932,.79],[.932,1],[0,1]],
 cars0:[[0,.815],[.103,.815],[.109,.643],[.128,.611],[.18,.594],[.252,.58],[.333,.572],[.415,.573],[.438,.562],[.471,.511],[.49,.474],[.525,.445],[.561,.435],[.612,.438],[.664,.448],[.704,.477],[.748,.52],[.766,.558],[.809,.573],[.845,.6],[.885,.63],[.923,.677],[.943,.754],[.946,1],[0,1]]
};
