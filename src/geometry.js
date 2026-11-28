import { BufferAttribute } from 'three';

// Share only bit-identical vertices. Keep every normal, colour and wind anchor,
// including deliberate hard edges; no rounding, simplification or reordering.
export function indexExactGeometry(geometry) {
  if(geometry.index)return geometry;
  const attributes=Object.entries(geometry.attributes);
  const count=geometry.attributes.position.count;
  const streams=attributes.map(([,attribute])=>{
    if(!(attribute.array instanceof Float32Array))throw new TypeError('Expected Float32 model attributes');
    return {attribute,bits:new Uint32Array(attribute.array.buffer,attribute.array.byteOffset,attribute.array.length)};
  });
  const buckets=new Map(),unique=[],next=[],indices=new Uint32Array(count);
  for(let vertex=0;vertex<count;vertex++){
    let hash=2166136261;
    for(const {attribute,bits} of streams){
      const start=vertex*attribute.itemSize;
      for(let j=0;j<attribute.itemSize;j++)hash=Math.imul(hash^bits[start+j],16777619);
    }
    const head=buckets.get(hash);
    let match=head;
    while(match!==undefined){
      const original=unique[match];let equal=true;
      for(const {attribute,bits} of streams){
        const a=vertex*attribute.itemSize,b=original*attribute.itemSize;
        for(let j=0;j<attribute.itemSize;j++)if(bits[a+j]!==bits[b+j]){equal=false;break;}
        if(!equal)break;
      }
      if(equal)break;
      match=next[match];
    }
    if(match===undefined){
      match=unique.length;unique.push(vertex);next.push(head);buckets.set(hash,match);
    }
    indices[vertex]=match;
  }
  for(const [name,attribute] of attributes){
    const array=new Float32Array(unique.length*attribute.itemSize);
    for(let i=0;i<unique.length;i++){
      const from=unique[i]*attribute.itemSize,to=i*attribute.itemSize;
      for(let j=0;j<attribute.itemSize;j++)array[to+j]=attribute.array[from+j];
    }
    geometry.setAttribute(name,new BufferAttribute(array,attribute.itemSize,attribute.normalized));
  }
  geometry.setIndex(new BufferAttribute(unique.length<=65535?new Uint16Array(indices):indices,1));
  return geometry;
}
