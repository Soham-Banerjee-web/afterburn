import assert from 'node:assert/strict';
import {district,adjacent} from '../district.js';
const seen=new Set();
for(const [w,h] of [[5,13],[5,14],[4,9],[5,10],[4,12],[4,13]]){
 for(let seed=1;seed<=64;seed++){
  const tiles=district(w,h,seed);
  assert.deepEqual(tiles,district(w,h,seed));
  assert.equal(tiles.length,w*h);
  assert.equal(tiles[1+w*Math.floor(h*.45)],4);
  tiles.forEach((v,i)=>{
   seen.add(v);
   if(i%w===0)assert.ok(v<3);
   if(i%w)assert.ok(adjacent[v]&(1<<tiles[i-1]));
   if(i>=w)assert.ok(adjacent[v]&(1<<tiles[i-w]));
  });
 }
}
assert.equal(seen.size,5);
console.log('384 repeatable district layouts passed');
