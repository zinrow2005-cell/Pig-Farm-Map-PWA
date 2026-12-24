/* V3.4.35 GIS desktop workspace. Existing controls are moved, never duplicated. */
(()=>{'use strict';
const $=id=>document.getElementById(id), q=s=>document.querySelector(s);
const app=q('.app'),layout=q('.layout'),side=$('sidebar'),area=q('.map-area'),head=q('.head-actions'),toolbar=q('.map-toolbar');
if(!app||!layout||!side||!area||!toolbar)return;
const mq=matchMedia('(min-width:1025px)'), desktop=()=>mq.matches;
const key='pig-desktop-layout-v3430';
let config={width:310,compact:true,closed:false};try{const v=JSON.parse(localStorage.getItem(key)||'{}');if(v&&typeof v==='object')config={...config,...v}}catch{}
let focus=false,full=false,priorFocus=false;
const save=()=>{try{localStorage.setItem(key,JSON.stringify(config))}catch{}};
const clamp=n=>Math.round(Math.max(240,Math.min(460,Number(n)||310,innerWidth-650)));
const toggle=$('desktopSidebarToggle'),hide=$('desktopSidebarHide'),resize=$('desktopResize'),actions=q('.desktop-map-actions'),workflow=$('desktopWorkflow'),layers=$('desktopLayerPanel'),quick=q('.map-quick-controls'),metrics=q('.metrics'),cloud=q('.cloud-status-row'),footer=q('.sidefooter'),source=$('f03Source');
const moved=new Map();
function mark(el){const anchor=document.createComment('workspace original position');el.before(anchor);moved.set(el,anchor)}
[metrics,cloud,workflow,quick,actions,source].forEach(mark);
function restore(el){moved.get(el).after(el)}
const sync=document.createElement('details');sync.className='desktop-only desktop-sync';
sync.innerHTML='<summary>連線狀態</summary><div class="desktop-sync-panel"></div>';
head.append(sync);
const data=document.createElement('details');data.className='desktop-only desktop-data';
data.innerHTML='<summary>⇅ 資料管理</summary><div class="desktop-data-panel"></div>';footer.append(data);
const footerButtons=[...footer.querySelectorAll(':scope > button')];footerButtons.forEach(mark);
function mount(){if(desktop()){
 side.querySelector('.section').prepend(metrics);sync.querySelector('div').append(cloud);toolbar.append(workflow,actions);layers.querySelector('.layer-details').before(quick);$('desktopPrimarySource').append(source);
 footerButtons.forEach(b=>data.querySelector('div').append(b));
 workflow.open=false;
}else{
 [metrics,cloud,workflow,quick,actions,source,...footerButtons].forEach(restore);
 workflow.open=true;sync.open=false;data.open=false;focus=false;full=false;layers.classList.remove('desktop-layer-open');
 $('desktopLayersToggle').setAttribute('aria-expanded','false');
}
render()}
function notify(){document.dispatchEvent(new Event('desktop-layout-change'))}
function render(){
 const active=desktop(),closed=active&&(config.closed||focus||full);
 layout.classList.toggle('desktop-sidebar-closed',closed);
 app.classList.toggle('desktop-focus',active&&(focus||full));
 app.classList.toggle('desktop-full',active&&full);
 side.classList.toggle('desktop-compact',config.compact);
 layout.style.setProperty('--side-width',clamp(config.width)+'px');
 resize.setAttribute('aria-valuenow',String(clamp(config.width)));
 toggle.setAttribute('aria-expanded',String(!closed));toggle.textContent=closed?'☷ 清單':'☰ 收起';
 $('desktopListDensity').textContent=config.compact?'精簡清單':'詳細清單';
 $('desktopListDensity').setAttribute('aria-pressed',String(config.compact));
 $('desktopFocus').setAttribute('aria-pressed',String(focus||full));$('desktopFocus').textContent=focus||full?'退出專注':'⛶ 專注';
 $('desktopFullscreen').setAttribute('aria-pressed',String(full));$('desktopFullscreen').textContent=full?'退出全螢幕':'全螢幕';
 notify();
}
toggle.onclick=()=>{if(focus||full){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});focus=full=false;config.closed=false}else config.closed=!config.closed;save();render()};
hide.onclick=()=>{config.closed=true;save();render()};
$('desktopListDensity').onclick=()=>{config.compact=!config.compact;save();render()};
$('desktopListHelp').onclick=()=>{const n=$('desktopListNote');n.hidden=!n.hidden;$('desktopListHelp').setAttribute('aria-expanded',String(!n.hidden))};
$('desktopFocus').onclick=()=>{if(full){exitFull();focus=false}else focus=!focus;render()};
async function exitFull(){full=false;focus=priorFocus;if(document.fullscreenElement)try{await document.exitFullscreen()}catch{}render()}
$('desktopFullscreen').onclick=async()=>{if(full)return exitFull();priorFocus=focus;full=true;render();try{if(app.requestFullscreen)await app.requestFullscreen()}catch{/* CSS full workspace remains available */}};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&full){full=false;focus=priorFocus;render()}});
function setLayer(open){layers.classList.toggle('desktop-layer-open',open);$('desktopLayersToggle').setAttribute('aria-expanded',String(open));if(!open)layers.querySelector('.layer-details').open=false}
$('desktopLayersToggle').onclick=()=>setLayer(!layers.classList.contains('desktop-layer-open'));
$('desktopLayersClose').onclick=()=>setLayer(false);
$('desktopLocate').onclick=()=>$('geoLocateNow').click();
let dragging=false;
resize.addEventListener('pointerdown',e=>{if(!desktop())return;dragging=true;resize.setPointerCapture(e.pointerId);layout.classList.add('desktop-resizing');e.preventDefault()});
resize.addEventListener('pointermove',e=>{if(dragging){config.width=clamp(e.clientX-layout.getBoundingClientRect().left);layout.style.setProperty('--side-width',config.width+'px');resize.setAttribute('aria-valuenow',String(config.width))}});
function stop(){if(!dragging)return;dragging=false;layout.classList.remove('desktop-resizing');save();render()}
resize.addEventListener('pointerup',stop);resize.addEventListener('pointercancel',stop);resize.addEventListener('lostpointercapture',stop);
resize.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();config.width=clamp(e.key==='Home'?240:e.key==='End'?460:config.width+(e.key==='ArrowLeft'?-20:20));save();render()});
const menu=$('desktopToolsMenu');
document.addEventListener('pointerdown',e=>{if(!desktop())return;for(const d of [menu,workflow,sync,data])if(d?.open&&!d.contains(e.target))d.open=false;if(!layers.contains(e.target)&&!$('desktopLayersToggle').contains(e.target))setLayer(false)});
for(const d of [menu,data])d?.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>d.open=false));
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||!desktop())return;if(layers.classList.contains('desktop-layer-open'))setLayer(false);else if(full)exitFull();else if(focus){focus=false;render()}});
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(desktop()){area.style.setProperty('--toolbar-height',Math.ceil(toolbar.getBoundingClientRect().height+16)+'px');notify()}}).observe(toolbar);
mq.addEventListener('change',mount);window.addEventListener('resize',()=>{if(desktop())render()});
mount();
})();
