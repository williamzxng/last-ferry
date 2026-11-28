import * as T from 'three';

export function film(renderer, scene, camera, mist) {
  // Both views use the same current transforms. Update them once per frame.
  scene.matrixWorldAutoUpdate=false;
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: Math.min(4, renderer.capabilities.maxSamples),
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  });
  const material = new T.ShaderMaterial({
    uniforms: {frame: {value: target.texture}, pixel: {value: new T.Vector2()}},
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 screenUV;
      void main(){screenUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 screenUV;uniform sampler2D frame;uniform vec2 pixel;
      void main(){
        vec3 color=texture2D(frame,screenUV).rgb;
        vec3 halo=vec3(0.);
        for(int i=0;i<6;i++){
          float angle=6.283185*float(i)/6.;
          vec2 offset=vec2(cos(angle),sin(angle))*pixel*4.5;
          vec3 lamp=texture2D(frame,screenUV+offset).rgb;
          halo+=max(lamp-vec3(.68,.31,.16),0.);
        }
        color=max(color-vec3(.0035),vec3(0.))*1.04;
        color+=halo*.012;
        color*=1.-.065*smoothstep(.26,.78,length((screenUV-.5)*vec2(1.,.94)));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const screen = new T.Scene();
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2), material));
  const lens = new T.Camera();
  return {
    resize(width,height) {
      const samples=Math.min(4,renderer.capabilities.maxSamples);
      if(target.samples!==samples){target.samples=samples;target.dispose();}
      target.setSize(width,height);
      material.uniforms.pixel.value.set(1/width,1/height);
      mist.viewport.value.set(width,height);
      mist.depth.value=target.depthTexture;
    },
    render() {
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      renderer.render(screen,lens);
      mist.inverseProjection.value.copy(camera.projectionMatrixInverse);
      mist.cameraWorld.value.copy(camera.matrixWorld);
      const autoClear=renderer.autoClear;
      renderer.autoClear=false;
      renderer.render(mist.scene,camera);
      renderer.autoClear=autoClear;
    }
  };
}
