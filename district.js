// Neighbour masks for gardens, residences, offices, spires and landmarks.
// Gardens transition to residences. Spires need an office or residential buffer.
export const adjacent=[3,15,30,6,4];
const weights=[2,4,4,2,1];
const choices=Array.from({length:32},(_,mask)=>weights.map((_,i)=>i).filter(i=>mask&(1<<i)));
const entropy=choices.map(ids=>{
 const sum=ids.reduce((s,i)=>s+weights[i],0);
 return ids.reduce((s,i)=>s-weights[i]/sum*Math.log(weights[i]/sum),0);
});
export function district(width,height,seed){
 let state=seed>>>0;
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const count=width*height,anchor=1+width*Math.floor(height*.45);
 const near=Array.from({length:count},(_,i)=>[
  ...(i%width?[i-1]:[]),...(i%width<width-1?[i+1]:[]),
  ...(i>=width?[i-width]:[]),...(i+width<count?[i+width]:[])
 ]);
 function solve(wave,queue){
  while(queue.length){
   const i=queue.pop();
   const allowed=choices[wave[i]].reduce((mask,t)=>mask|adjacent[t],0);
   for(const j of near[i]){
    const next=wave[j]&allowed;
    if(!next)return null;
    if(next!==wave[j]){wave[j]=next;queue.push(j)}
   }
  }
  let pick=-1,best=Infinity;
  for(let i=0;i<count;i++)if(choices[wave[i]].length>1){
   const score=entropy[wave[i]]+random()*.0001;
   if(score<best){best=score;pick=i}
  }
  if(pick<0)return wave.map(mask=>choices[mask][0]);
  // Weighted collapse without replacement. Backtrack on contradiction.
  const options=choices[wave[pick]].slice();
  while(options.length){
   let r=random()*options.reduce((s,i)=>s+weights[i],0);
   const index=options.findIndex(i=>(r-=weights[i])<0);
   const branch=wave.slice();branch[pick]=1<<options.splice(index,1)[0];
   const result=solve(branch,[pick]);
   if(result)return result;
  }
  return null;
 }
 const wave=Array.from({length:count},(_,i)=>i===anchor?16:i%width?15:7);
 const layout=solve(wave,near.map((_,i)=>i));
 if(!layout)throw Error('Incompatible waterfront constraints');
 return layout;
}
