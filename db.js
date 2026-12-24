const DB_NAME = "dayform-db";
const DB_VERSION = 2;
const STORES = ["tasks","habits","habitLogs","events","notes","transactions","journalEntries","trainingSessions","settings","waterLogs","activityLogs","importantItems","routineChecks"];
let dbPromise;

export function openDB(){
  if(dbPromise) return dbPromise;
  dbPromise = new Promise((resolve,reject)=>{
    if(!("indexedDB" in window)){reject(new Error("IndexedDB is not available in this browser."));return;}
    const request = indexedDB.open(DB_NAME,DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for(const store of STORES){
        if(!db.objectStoreNames.contains(store)){
          const objectStore = db.createObjectStore(store,{keyPath:"id"});
          if(store !== "settings") objectStore.createIndex("createdAt","createdAt",{unique:false});
        }
      }
    };
    request.onsuccess = ()=>resolve(request.result);
    request.onerror = ()=>reject(request.error || new Error("Could not open local database."));
  });
  return dbPromise;
}
export async function getAll(store){
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,"readonly"), req=tx.objectStore(store).getAll();
    req.onsuccess=()=>resolve(req.result||[]);
    req.onerror=()=>reject(req.error);
  });
}
export async function put(store,value){
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,"readwrite");
    tx.objectStore(store).put(value);
    tx.oncomplete=()=>resolve(value);
    tx.onerror=()=>reject(tx.error);
    tx.onabort=()=>reject(tx.error||new Error("Save was cancelled."));
  });
}
export async function remove(store,id){
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,"readwrite");
    tx.objectStore(store).delete(id);
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
  });
}
export async function exportAll(){
  const data={};
  for(const store of STORES) data[store]=await getAll(store);
  return {app:"DAYFORM",backupVersion:1,schemaVersion:DB_VERSION,exportedAt:new Date().toISOString(),data};
}
export async function restoreAll(payload){
  if(!payload || payload.app!=="DAYFORM" || payload.backupVersion!==1 || !payload.data || typeof payload.data!=="object") throw new Error("This is not a supported DAYFORM backup.");
  for(const store of STORES){
    if(!Array.isArray(payload.data[store])) throw new Error(`Backup is missing valid ${store} data.`);
    for(const record of payload.data[store]) if(!record || typeof record.id!=="string") throw new Error(`Invalid record found in ${store}.`);
  }
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORES,"readwrite");
    for(const store of STORES){
      const os=tx.objectStore(store);os.clear();
      for(const record of payload.data[store]) os.put(record);
    }
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error("Restore was cancelled."));
  });
}
export {STORES};