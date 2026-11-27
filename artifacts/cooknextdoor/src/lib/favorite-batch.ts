import { listMarketFavorites, type FavoritePage } from "@workspace/api-client-react";
import { AUTH } from "./market";

// User partitions prevent one account's membership checks entering another's cache.
type Waiting={id:number;resolve:(value:FavoritePage)=>void;reject:(error:unknown)=>void};
const queues=new Map<string,Waiting[]>();
export function fetchFavoriteBatch(user:string,id:number):Promise<FavoritePage>{
  return new Promise((resolve,reject)=>{
    const existing=queues.get(user);
    if(existing){existing.push({id,resolve,reject});return;}
    queues.set(user,[{id,resolve,reject}]);
    setTimeout(()=>{
      const waiting=queues.get(user)!;queues.delete(user);
      const ids=[...new Set(waiting.map(w=>w.id))];
      for(let start=0;start<ids.length;start+=50){
        const chunk=ids.slice(start,start+50);
        const targets=waiting.filter(w=>chunk.includes(w.id));
        void listMarketFavorites({dishIds:chunk.join(",")},AUTH).then(page=>{
          const found=new Set(page.items.map(f=>f.dishId));
          targets.forEach(w=>w.resolve({items:found.has(w.id)?[{dishId:w.id}]:[],nextCursor:null}));
        }).catch(error=>targets.forEach(w=>w.reject(error)));
      }
    },20);
  });
}
