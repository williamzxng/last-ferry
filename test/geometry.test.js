import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute} from 'three';
import {indexExactGeometry} from '../src/geometry.js';

function expandedBits(geometry,name){
  const attribute=geometry.attributes[name],source=new Uint32Array(attribute.array.buffer);
  const count=geometry.index?.count??attribute.count,result=[];
  for(let i=0;i<count;i++){
    const vertex=geometry.index?geometry.index.getX(i):i;
    for(let j=0;j<attribute.itemSize;j++)result.push(source[vertex*attribute.itemSize+j]);
  }
  return result;
}

test('compaction preserves the complete triangle stream, seams and wind anchors',()=>{
  const geometry=new BufferGeometry();
  // Coincident corners can still have different normals, colours or wind roots.
  const positions=[0,0,0, 1,0,0, 0,1,0, 0,0,0, 0,1,0, -1,0,0,
    0,0,0, 0,0,0, 0,0,0, 0.0000001,0,0, -0,0,0, 1,0,0];
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  const normals=Array.from({length:36},(_,i)=>i%3===2?1:0);
  normals.splice(18,3,0,1,0);
  const colors=Array(36).fill(.5);colors[21]=.6;
  const roots=Array(48).fill(0);roots[32]=1;
  geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setAttribute('windRoot',new Float32BufferAttribute(roots,4));
  const names=Object.keys(geometry.attributes);
  const expected=Object.fromEntries(names.map(name=>[name,expandedBits(geometry,name)]));
  indexExactGeometry(geometry);
  assert.ok(geometry.attributes.position.count<positions.length/3);
  for(const name of names)assert.deepEqual(expandedBits(geometry,name),expected[name]);
});

test('large models retain every triangle beyond the 16-bit index limit',()=>{
  const positions=new Float32Array(70002*3);
  for(let i=0;i<70000;i++)positions.set([i,i*.002,-i],i*3);
  positions.set(positions.subarray(300,306),70000*3);
  const geometry=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(positions,3));
  const expected=expandedBits(geometry,'position');
  indexExactGeometry(geometry);
  assert.equal(geometry.attributes.position.count,70000);
  assert.ok(geometry.index.array instanceof Uint32Array);
  assert.deepEqual(expandedBits(geometry,'position'),expected);
});
