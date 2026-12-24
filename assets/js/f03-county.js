/* V3.4.35: independent year/county F03 polygon repository. Never edits pig records. */
window.F03County=(()=>{
'use strict';
const counties=['基隆市','臺北市','新北市','桃園市','新竹市','新竹縣','苗栗縣','臺中市','彰化縣','南投縣','雲林縣','嘉義市','嘉義縣','臺南市','高雄市','屏東縣','宜蘭縣','花蓮縣','臺東縣','澎湖縣','金門縣','連江縣'];
const ROOT='https://gis.forest.gov.tw/arcgis/rest/services/BA/BA_'+encodeURIComponent('農業及農地資源盤查圖資')+'/MapServer';
const dbName='pig-f03-county-v3433',normalize=s=>String(s??'').trim().replace(/台/g,'臺'),key=(year,county)=>year+':'+county,roc=y=>y===4?112:111;
let dbp,activeYear=null,loaded=new Map(),loadToken=0;
function check(year,county){if(![4,5].includes(year)||!counties.includes(county))throw Error('不支援的年度或縣市');}
function db(){if(!dbp)dbp=new Promise((resolve,reject)=>{const r=indexedDB.open(dbName,1);r.onupgradeneeded=()=>{r.result.createObjectStore('data',{keyPath:'key'});r.result.createObjectStore('meta',{keyPath:'key'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);}).catch(e=>{dbp=null;throw e});return dbp}
async function read(store,k){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction(store),r=t.objectStore(store).get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function list(year){const d=await db();return new Promise((resolve,reject)=>{const r=d.transaction('meta').objectStore('meta').getAll(IDBKeyRange.bound(year+':',year+':\uffff'));r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function atomic(meta,text){const d=await db();await new Promise((resolve,reject)=>{const t=d.transaction(['data','meta'],'readwrite');if(text===null){t.objectStore('data').delete(meta.key);t.objectStore('meta').delete(meta.key);}else{t.objectStore('data').put({key:meta.key,text});t.objectStore('meta').put(meta);}t.oncomplete=resolve;t.onabort=t.onerror=()=>reject(t.error||Error('儲存未完成'));});}
function attrs(f){return f?.properties||{}}
function validate(year,county,text){
 check(year,county);if(new TextEncoder().encode(text).length>F03Local.MAX_BYTES)throw Error('單縣市檔案超過 60 MB');
 const raw=JSON.parse(text);if(raw?.type!=='FeatureCollection'||!Array.isArray(raw.features)||!raw.features.length)throw Error('需要非空的 GeoJSON FeatureCollection');
 const a=raw.__f03_acquisition;
 if(a&&(Number(a.year)!==roc(year)||a.status!=='complete'||Number(a.expectedCount)!==raw.features.length||Number(a.downloadedCount)!==raw.features.length||a.county&&normalize(a.county)!==county))throw Error('年度、縣市或擷取清單數不符');
 const ids=new Set();
 for(const f of raw.features){const p=attrs(f),c=normalize(p['縣市']??p.county),cl=String(p['盤查分類']??p['土地使用分類']??'');
  if(c!==county)throw Error('圖徵縣市欄位不符或缺失：'+(c||'未填')+'，預期 '+county);
  if(!/畜牧|F03|livestock/i.test(cl))throw Error('非 F03 畜牧使用分類，或缺少盤查分類');
  const id=p.OBJECTID??p.objectid??f.id;if(id!=null){if(ids.has(String(id)))throw Error('重複官方圖徵 ID');ids.add(String(id));}
 }
 const data=F03Local.prepare(text,year,county+' F03 '+roc(year));
 return {data,raw,receipt:!!a};
}
async function put(year,county,text,kind='import'){
 const {data,receipt}=validate(year,county,text),meta={key:key(year,county),year,county,kind:kind==='online'?'online':'import',receipt,count:data.meta.count,featureCount:data.meta.featureCount,hash:data.meta.hash,bytes:data.meta.bytes,updated:new Date().toISOString()};
 await atomic(meta,text);const persisted=await read('meta',meta.key);if(persisted?.hash!==meta.hash)throw Error('儲存校驗不符');
 if(activeYear===year)loaded.set(county,{data,meta});return meta;
}
async function restore(year){const token=++loadToken;activeYear=year;loaded=new Map();const rows=await list(year),errors=[];
 for(const m of rows){if(token!==loadToken)return errors;try{const row=await read('data',m.key);if(!row)throw Error('檔案遺失');const {data}=validate(year,m.county,row.text);if(data.meta.hash!==m.hash)throw Error('檔案校驗不符');if(token===loadToken)loaded.set(m.county,{data,meta:m});}catch(e){errors.push(m.county+'：'+e.message);}}
 return errors;
}
async function remove(year,county){check(year,county);await atomic({key:key(year,county)},null);if(activeYear===year)loaded.delete(county);}
function render(canvas,coords,year){if(activeYear!==year)return 0;let n=0;for(const {data} of loaded.values())n+=F03Local.renderDataset(canvas,coords,data);return n;}
function at(year,lat,lng){if(activeYear!==year)return null;for(const [county,{data,meta}] of loaded){const hits=F03Local.candidatesForBounds(data,[lng,lat,lng,lat]);const found=hits.find(f=>F03Local.inside([lng,lat],f.rings));if(found)return {...found,county,countyKind:meta.kind};}return null;}
function has(year,county){return activeYear===year&&loaded.has(county);}
async function request(year,p){const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);try{const r=await fetch(ROOT+'/'+year+'/query?'+new URLSearchParams(p),{signal:c.signal,mode:'cors',cache:'no-store'});if(!r.ok)throw Error('官方 HTTP '+r.status);const j=await r.json();if(j.error)throw Error(j.error.message||'官方回傳錯誤');return j;}finally{clearTimeout(t);}}
async function acquire(year,county,progress=()=>{}){
 check(year,county);const variant=county.replace(/臺/g,'台'),where=variant===county?"縣市='"+county+"'":"縣市 IN ('"+county+"','"+variant+"')";
 const common={where,f:'json'};progress('取得官方圖徵總數…');const result=await request(year,{...common,returnCountOnly:'true'});
 if(!Number.isSafeInteger(result.count)||result.count<0)throw Error('官方總數格式不符');
 const ids=await request(year,{...common,returnIdsOnly:'true'}),idList=ids.objectIds;
 if(!Array.isArray(idList)||idList.length!==result.count||new Set(idList).size!==result.count||idList.some(id=>!Number.isSafeInteger(id)))throw Error('官方總數與 ID 清單不符；保留舊資料');
 if(!result.count)throw Error('官方回覆 0 筆；未建立空白檔，也未將縣市標為完整');
 if(result.count>5000)throw Error('官方圖徵超過 5000 筆；請改使用依法取得的分縣檔案');
 const features=[],seen=new Set(),oid=ids.objectIdFieldName||'OBJECTID';
 for(let i=0;i<idList.length;i+=10){const batch=idList.slice(i,i+10);progress('下載 '+i+'/'+idList.length+' 筆…');const g=await request(year,{where,objectIds:batch.join(','),f:'geojson',outFields:oid+',縣市,盤查分類',returnGeometry:'true',returnZ:'false',returnM:'false',outSR:'4326'});
  if(g.type!=='FeatureCollection'||!Array.isArray(g.features)||g.exceededTransferLimit)throw Error('官方 GeoJSON 不完整');
  for(const f of g.features){const id=Number(attrs(f)[oid]??attrs(f).OBJECTID??f.id);if(!batch.includes(id)||seen.has(id))throw Error('官方 ID 驗證失敗');seen.add(id);features.push(f);}
 }
 if(seen.size!==idList.length)throw Error('下載缺筆；不覆寫舊資料');
 const finalIds=await request(year,{...common,returnIdsOnly:'true'});if(!Array.isArray(finalIds.objectIds)||finalIds.objectIds.length!==seen.size||finalIds.objectIds.some(i=>!seen.has(i))||new Set(finalIds.objectIds).size!==seen.size)throw Error('下載期間官方清單變動，請再試一次');
 const text=JSON.stringify({type:'FeatureCollection',features,__f03_acquisition:{status:'complete',county,year:roc(year),expectedCount:idList.length,downloadedCount:seen.size,source:ROOT+'/'+year,createdAt:new Date().toISOString()}});
 progress('檢查所有輪廓並保存…');return put(year,county,text,'online');
}
async function exportText(year,county){return (await read('data',key(year,county)))?.text||null;}
return {counties,roc,validate,put,restore,list,remove,render,at,has,acquire,exportText};
})();
