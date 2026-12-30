import * as T from "three";

// The dome stays centred on the virtual camera, including each tiled off-axis projection.
export function islandHorizon(scene: T.Scene) {
  const uniforms = {
    low: { value: new T.Color() },
    high: { value: new T.Color() },
    key: { value: new T.Color() },
    dir: { value: new T.Vector3() },
    clock: { value: 0 },
    stars: { value: 0 },
  };
  const dome = new T.Mesh(
    new T.SphereGeometry(5600, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;
    uniform vec3 low,high,key,dir;
    uniform float clock,stars;
    float hash(vec2 p){
      vec3 t=fract(p.xyx*vec3(.1031,.103,.0973));
      t+=dot(t,t.yzx+33.33);
      return fract((t.x+t.y)*t.z);
    }
    float layer(vec2 p){
       vec2 b=floor(p),f=fract(p);f=f*f*(3.-2.*f);
       return mix(mix(hash(b),hash(b+vec2(1.,0.)),f.x),
                  mix(hash(b+vec2(0.,1.)),hash(b+1.),f.x),f.y);
    }
    void main(){
      vec3 d=normalize(ray);
      float h=smoothstep(.0,.65,d.y),r=max(0.,dot(dir,d));
      vec3 col=mix(low,high,h);
      if(d.y>.0){
        vec2 u=d.xz/(d.y+.09)*vec2(2.4,4.7)+vec2(clock*.01,0.);
        float clouds=layer(u)*.57+layer(2.22*u)*.27+layer(5.4*u)*.11+layer(12.*u)*.05;
        float density=smoothstep(.46,.72,clouds)*smoothstep(.015,.16,d.y);
        vec2 s=d.xz/(1.+d.y)*460.;
        float star=smoothstep(.994,1.,hash(floor(s)))*(1.-smoothstep(.02,.24,length(fract(s)-.5)));
        col+=star*stars*h;
        col+=key*(pow(r,25.)*.57+pow(r,500.)*.87+smoothstep(.99977,.99986,r)*4.);
        col=mix(col,low*(1.14-.22*clouds)+key*.38*pow(r,9.),density*.84);
      }
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  dome.renderOrder = -50;
  dome.frustumCulled = false;
  scene.add(dome);
  return (
    cam: T.Camera,
    low: number,
    night: boolean,
    late: boolean,
    weather: number,
    time: number,
  ) => {
    dome.position.copy(cam.position);
    uniforms.low.value.set(low);
    uniforms.high.value.set(
      night ? 0x07132f : weather ? 0x8394a3 : late ? 0x596a95 : 0x428ec5,
    );
    uniforms.key.value
      .set(night ? 0xcee8ff : late ? 0xffb777 : 0xffefd4)
      .multiplyScalar(weather ? 0.06 : night ? 0.45 : 1);
    uniforms.dir.value
      .set(-0.78, late ? 0.146 : night ? 0.35 : 0.64, 0.52)
      .normalize();
    uniforms.clock.value = time;
    uniforms.stars.value = night && !weather ? 0.86 : 0;
  };
}
