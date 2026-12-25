// Safe markup helpers. All dynamic values escape HTML; external links are validated.
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 note:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
 timer:'<circle cx="12" cy="14" r="8"/><path d="M12 6V3m-3 0h6m3 3 2-2m-8 6v5l3 1"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 cloud:'<path d="M5 18a4 4 0 0 1-1-8 7 7 0 0 1 13-2 5 5 0 1 1 2 10H5Z"/>',
 chart:'<path d="M4 4v16h16M7 15l4-5 4 3 5-7"/>',
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 news:'<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M7 8h10M7 12h4m3 0h3M7 16h4m3 0h3"/>',
 calculator:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h1m3 0h1m3 0h1M8 15h1m3 0h1m3 0h1M8 18h1m3 0h1m3 0h1"/>',
 swap:'<path d="M3 7h17l-4-4m4 4-4 4M21 17H4l4-4m-4 4 4 4"/>',
 bookmark:'<path d="M6 4h12v17l-6-5-6 5V4Z"/>',
 history:'<path d="M3 12a9 9 0 1 1 3 7M3 6v6h6m3-5v5l4 2"/>',
 tabs:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 4v5"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M10 3h4l1 3 2 1 3-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2L2 10l2-4 3 1 2-1z" transform="translate(0 -1) scale(.96)"/>',
 edit:'<path d="m4 16 12-12 4 4L8 20H4zM13 7l4 4"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 chevron:'<path d="m8 10 4 4 4-4"/>',
 'chevron-left':'<path d="m14 6-6 6 6 6"/>',
 'chevron-right':'<path d="m10 6 6 6-6 6"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 unlock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0"/>',
 move:'<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
 resize:'<path d="M5 19 19 5M12 5h7v7M5 12v7h7"/>',
 undo:'<path d="M4 10h10a6 6 0 1 1 0 12M4 10l5-5m-5 5 5 5" transform="translate(0 -2)"/>',
 redo:'<path d="M20 10H10a6 6 0 1 0 0 12M20 10l-5-5m5 5-5 5" transform="translate(0 -2)"/>',
 palette:'<path d="M12 3a9 9 0 1 0 0 18c3 0 1-3 3-4 2-1 6 1 6-5a9 9 0 0 0-9-9Z"/><path d="M7 9h.01M12 6h.01M17 9h.01M6 14h.01" stroke-width="3"/>',
 layers:'<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
 shield:'<path d="M12 3 4 6v7c0 4 3 7 8 9 5-2 8-5 8-9V6z"/><path d="m8 12 3 3 5-6"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
 external:'<path d="M13 4h7v7m0-7L10 14M10 4H4v16h16v-6"/>',
 trash:'<path d="M4 7h16m-14 0 1 14h10l1-14M9 7V4h6v3M10 11v6m4-6v6"/>',
 play:'<path d="m8 4 12 8-12 8Z"/>',
 pause:'<path d="M9 5v14m6-14v14"/>',
 refresh:'<path d="M20 8a8 8 0 1 0 0 9M20 3v5h-5"/>',
 upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 17v4h16v-4"/>',
 folder:'<path d="M3 7h7l2 3h9v10H3zM3 7V5h7l2 2"/>',
 eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 'eye-off':'<path d="M3 3l18 18M10 5a12 12 0 0 1 12 7 16 16 0 0 1-3 4M6 6a16 16 0 0 0-4 6s4 7 10 7a12 12 0 0 0 4-1"/>',
 up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',
 keyboard:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M6 9h1m3 0h1m3 0h1m3 0h1M6 12h1m3 0h1m3 0h1m3 0h1M8 15h8"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};
export function icon(name){return '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||paths.grid)+'</svg>'}
export function btn(action,label,ic='',extra='',cls=''){return '<button type="button" class="btn '+cls+'" data-act="'+esc(action)+'" '+extra+'>'+ (ic?icon(ic):'')+(label?'<span>'+esc(label)+'</span>':'')+'</button>'}
export function ib(action,label,ic,extra='',cls=''){return '<button type="button" class="icon-btn '+cls+'" data-act="'+esc(action)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" '+extra+'>'+icon(ic)+'</button>'}
export const field=(label,html,hint='')=>'<label class="field"><span>'+esc(label)+'</span>'+html+(hint?'<small>'+esc(hint)+'</small>':'')+'</label>';
export const opt=(value,label,selected)=>'<option value="'+esc(value)+'" '+(String(value)===String(selected)?'selected':'')+'>'+esc(label)+'</option>';
export const sel=(name,value,items,attr='')=>'<select data-field="'+esc(name)+'" '+attr+'>'+items.map(i=>Array.isArray(i)?opt(i[0],i[1],value):opt(i,i,value)).join('')+'</select>';
export const inp=(name,value,type='text',attr='')=>'<input type="'+type+'" data-field="'+esc(name)+'" value="'+esc(value)+'" '+attr+'>';
export const toggle=(name,value,label,hint='')=>'<label class="toggle"><span>'+esc(label)+(hint?'<small>'+esc(hint)+'</small>':'')+'</span><input type="checkbox" data-field="'+esc(name)+'" '+(value?'checked':'')+'><i></i></label>';
export const empty=(message,action='',label='Configure')=>'<div class="empty"><span>'+esc(message)+'</span>'+(action?btn(action,label,'settings','','small'):'')+'</div>';
export const attrId=id=>'data-id="'+esc(id)+'"';

// Keep the wallpaper at its native CSS bounds unless a nonzero blur needs
// bleed beyond the viewport. Identity filters use the browser's normal image path.
export function wallpaperPresentation(appearance){
 const n=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.min(max,Math.max(min,Number(v))):fallback;
 const brightness=n(appearance.brightness,30,150,100),saturation=n(appearance.saturation,0,180,100),blur=n(appearance.blur,0,40,0);
 return {filter:[brightness!==100?'brightness('+brightness+'%)':'',saturation!==100?'saturate('+saturation+'%)':'',blur>0?'blur('+blur+'px)':''].filter(Boolean).join(' ')||'none',inset:blur>0?'-'+Math.ceil(blur*2)+'px':'0'};
}
