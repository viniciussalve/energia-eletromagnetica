let opened
function db(){
  if(!opened)opened=new Promise((resolve,reject)=>{
    const req=indexedDB.open('vetor-sonoro',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('runs',{keyPath:'id'})
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
  return opened
}
async function request(method,arg){
  const storage=await db()
  return new Promise((resolve,reject)=>{
    const tx=storage.transaction('runs',method==='getAll'?'readonly':'readwrite')
    const store=tx.objectStore('runs')
    const req=method==='getAll'?store.getAll():store[method](arg)
    tx.oncomplete=()=>resolve(req.result)
    tx.onerror=tx.onabort=()=>reject(tx.error)
  })
}
export const list=async()=> (await request('getAll')).reverse()
export const save=run=>request('put',{...run,id:Date.now()})
export const remove=id=>request('delete',id)
