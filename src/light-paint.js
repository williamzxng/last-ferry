import * as T from 'three';

// Model-space shading stays attached to each solid surface as the camera moves.
export function paintedLight(material, id, paint) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 paintPosition;\nvarying vec3 paintNormal;');
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npaintPosition=position;paintNormal=normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
      '#include <common>\nvarying vec3 paintPosition;\nvarying vec3 paintNormal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      '{vec3 p=paintPosition;vec3 n=normalize(paintNormal);\n'+paint+'\n}\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => id;
  return material;
}

// Integrate light through a closed 3D volume. Opaque surfaces still occlude it.
// The soft boundary is inside the box, so there is no visible billboard or box edge.
export function lightHaze(parent, position, size, strength, cone=false, rotation=[0,0,0]) {
  const material = new T.ShaderMaterial({
    side:T.BackSide, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    defines:{CONE:cone?'1.0':'0.0'},
    uniforms:{eye:{value:new T.Vector3()},strength:{value:strength}},
    vertexShader:`
      varying vec3 localPosition;
      void main(){localPosition=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec3 localPosition;uniform vec3 eye;uniform float strength;
      const float cone=CONE;
      void main(){
        vec3 direction=normalize(localPosition-eye);
        vec3 safeDirection=mix(vec3(-1.),vec3(1.),step(vec3(0.),direction))*max(abs(direction),vec3(.00001));
        vec3 nearHit=(-.5-eye)/safeDirection,farHit=(.5-eye)/safeDirection;
        vec3 entry=min(nearHit,farHit),leave=max(nearHit,farHit);
        float start=max(max(entry.x,entry.y),max(entry.z,0.));
        float end=min(min(leave.x,leave.y),leave.z);
        float stepSize=max(end-start,0.)/10.;
        float light=0.;
        for(int i=0;i<10;i++){
          vec3 q=eye+direction*(start+(float(i)+.5)*stepSize);
          float progress=q.z+.5;
          float radius=mix(.47,.12+.36*progress,cone);
          vec2 radial=q.xy/radius;
          float edge=1.-smoothstep(.48,1.,dot(radial,radial));
          float longitudinal=smoothstep(0.,.10,progress)*(1.-smoothstep(.38,1.,progress));
          light+=edge*longitudinal*stepSize;
        }
        gl_FragColor=vec4(vec3(.80,.19,.052),light*strength);
        #include <colorspace_fragment>
      }
    `
  });
  const mesh=new T.Mesh(new T.BoxGeometry(1,1,1),material);
  mesh.name='Local amber light volume';
  mesh.position.set(...position);mesh.scale.set(...size);mesh.rotation.set(...rotation);
  const inverseWorld=new T.Matrix4();
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    inverseWorld.copy(mesh.matrixWorld).invert();
    material.uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverseWorld);
  };
  parent.add(mesh);
  return mesh;
}
