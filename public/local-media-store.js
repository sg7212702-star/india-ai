const DB_NAME="india-ai-local-media-v1",DB_VERSION=1,STORE="generatedMedia";
function fail(message){const e=new Error(message);e.code="LOCAL_MEDIA_STORAGE_ERROR";return e;}
const req=request=>new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||fail("Local media database request failed."));});
const txDone=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||fail("Local media save cancelled."));tx.onerror=()=>reject(tx.error||fail("Local media save failed."));});
export function createLocalMediaStore({indexedDB=globalThis.indexedDB,now=()=>new Date()}={}){
 let opening;
 function open(){if(!indexedDB?.open)return Promise.reject(fail("This browser does not support local media storage."));if(opening)return opening;opening=new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains(STORE)){const os=db.createObjectStore(STORE,{keyPath:"id"});os.createIndex("createdAt","createdAt");}};r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result);};r.onerror=()=>reject(r.error||fail("Could not open local media storage."));r.onblocked=()=>reject(fail("Local media storage is busy in another tab."));}).catch(e=>{opening=null;throw e;});return opening;}
 return {
  async save(blob,{type,label,sourceUrl=""}={}){if(!(blob instanceof Blob)||!blob.size)throw fail("Generated media file is empty.");if(!["image","video"].includes(type))throw fail("Unsupported media type.");const db=await open(),t=db.transaction(STORE,"readwrite"),done=txDone(t);const id=globalThis.crypto?.randomUUID?.()||("media-"+Date.now()+"-"+Math.random().toString(36).slice(2));const safeLabel=String(label||("Generated "+type)).replace(/[\\/:*?"<>|]/g,"_").slice(0,120);t.objectStore(STORE).put({id,type,label:safeLabel,blob,mimeType:blob.type||"",size:blob.size,sourceUrl,createdAt:now().toISOString()});await done;try{if(navigator.storage?.persist)await navigator.storage.persist();}catch(_){}return id;},
  async list(){const db=await open(),t=db.transaction(STORE,"readonly"),done=txDone(t),rows=await req(t.objectStore(STORE).getAll());await done;return rows.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).map(({blob,...item})=>item);},
  async get(id){const db=await open(),t=db.transaction(STORE,"readonly"),done=txDone(t),item=await req(t.objectStore(STORE).get(id));await done;return item||null;},
  async remove(id){const db=await open(),t=db.transaction(STORE,"readwrite"),done=txDone(t);t.objectStore(STORE).delete(id);await done;}
 };
}
export async function fetchGeneratedMedia(url){const response=await fetch(url,{mode:"cors",credentials:"omit",cache:"no-store"});if(!response.ok)throw fail("Could not fetch generated media for local saving ("+response.status+").");const blob=await response.blob();if(!blob.size)throw fail("Generated file was empty.");return blob;}
