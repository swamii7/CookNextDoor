import { batchKitchenAvailability, type KitchenPublic } from "@workspace/api-client-react";

// Coalesce all cards mounting/refetching in the same frame, including shared dish cards.
let pending=new Map<number,{resolve:(value:KitchenPublic)=>void;reject:(error:unknown)=>void}[]>();
let timer:ReturnType<typeof setTimeout>|undefined;
export function fetchKitchenBatch(id:number):Promise<KitchenPublic> {
  return new Promise((resolve,reject)=>{
    pending.set(id,[...(pending.get(id)??[]),{resolve,reject}]);
    if(timer)return;
    timer=setTimeout(()=>{
      const batch=pending;pending=new Map();timer=undefined;
      const ids=[...batch.keys()];
      for(let start=0;start<ids.length;start+=50){
        const chunk=ids.slice(start,start+50);
        void batchKitchenAvailability({ids:chunk.join(",")}).then(rows=>{
          const byId=new Map(rows.map(row=>[row.chefId,row]));
          chunk.forEach(id=>batch.get(id)!.forEach(p=>{
            const row=byId.get(id);
            if(row)p.resolve(row);else p.reject(new Error("Kitchen not found."));
          }));
        }).catch(error=>chunk.forEach(id=>batch.get(id)!.forEach(p=>p.reject(error))));
      }
    },20);
  });
}
