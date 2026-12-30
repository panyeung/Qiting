import * as T from "three";
// Evaluate the reflected ridgelines using the same horizon as the sky.
// The displaced part of the ray is tied to the plane of the water.
export function lakeSky() {
  const high = { value: new T.Color() },
    edge = { value: new T.Color() },
    pines = { value: new T.Color() },
    light = { value: new T.Color() };
  const clock = { value: 0 },
    sun = { value: new T.Vector3() },
    night = { value: 0 };
  const mat = new T.ShaderMaterial({
    uniforms: { high, edge, pines, light, clock, sun, night },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 ray;
   uniform vec3 high,edge,pines,light,sun;
   uniform float clock,night;
   float hash(vec2 p){
     vec3 h=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
     h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
   }
   float n(vec2 p){
     vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   void main(){
     vec3 d=normalize(ray);
     float water=1.-step(0.,d.y);
     float wave=0.;
     if(water>.5){
       vec2 point=cameraPosition.xz+d.xz*(cameraPosition.y+.22)/max(.0001,-d.y);
       vec2 p=point*vec2(.97,6.1);
       wave=n(p+vec2(.23,-1.14)*clock)*.72+.28*n(2.52*p+vec2(-1.,1.6)*clock)-.5;
       float amp=smoothstep(0.,.105,-d.y);
       d.y=abs(d.y)+wave*amp*.19;
       d.x+=amp*.022*sin(point.y*5.+clock*1.1);
       d=normalize(d);
     }
     float a=atan(d.x,-d.z),r=length(d-sun);
     vec3 c=mix(edge,high,smoothstep(0.,.34,d.y));
     vec2 cloud=vec2(a*5.+clock*.013,d.y*31.);
     float vapour=.58*n(cloud)+.27*n(cloud*2.4)+.15*n(cloud*5.);
     c=mix(c,mix(edge,light,.32),smoothstep(.48,.84,vapour)*.41);
     c+=light*(.48*exp(-7.2*r)+.58*exp(-37.*r)+1.45*(1.-smoothstep(.022,.024,r)));
     if(night>.2){
       vec2 st=vec2(a,d.y)*320.;
       float spark=smoothstep(.988,1.,hash(floor(st)))*(1.-smoothstep(.05,.38,length(fract(st)-.5)));
       c+=vec3(.7,.83,1.)*spark*night;
     }
     for(int j=0;j<4;j++){
       float k=float(j);
       vec2 seed=vec2((6.+k*2.)*a+9.*k,16.7*k);
       float shape=.51*n(seed)+.29*n(seed*2.2)+.14*n(seed*5.1)+.06*n(seed*20.);
       float ridge=.033+(.144-.032*k)*shape-.012*k;
       ridge+=.005*hash(vec2(floor(a*1100.),k));
       vec3 band=mix(edge,pines,.39+k*.18);
       band+=.19*light*exp(-7.*r);
       band=mix(band,edge,.28*(1.-smoothstep(.0,.059,d.y)));
       c=mix(band,c,smoothstep(ridge-.0015,ridge+.0015,d.y));
     }
     float windows=hash(vec2(floor(a*540.),6.1));
     c+=vec3(1.,.41,.12)*step(.957,windows)*(.3+night)*exp(-510.*abs(d.y-.006));
     if(water>.5){
       float spec=exp(-abs(a-atan(sun.x,-sun.z))*32.);
       c=mix(c,high,.26+.23*clamp(d.y,0.,1.));
       c+=light*(.06+1.4*smoothstep(.15,.42,wave))*spec;
       c*=.83+.26*wave;
     }
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
   }`,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(59, 32, 20), mat);
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  const colors = [
    [0x4889aa, 0xffe0c2, 0x365e68, 0xffe4ad],
    [0x07173c, 0x778aa5, 0x092c3a, 0xaccfff],
    [0x986b72, 0xffb567, 0x5b3437, 0xffdf95],
    [0x283f64, 0xffc1af, 0x2f405a, 0xffebd3],
  ];
  function set(i: number, t: number, cam: T.Camera) {
    const [h, e, p, l] = colors[i];
    high.value.setHex(h);
    edge.value.setHex(e);
    pines.value.setHex(p);
    light.value.setHex(l);
    sun.value
      .set([0.22, -0.196, 0.201, -0.203][i], [0.162, 0.183, 0.12, 0.154][i], -1)
      .normalize();
    night.value = [0, 1, 0, 0.44][i];
    clock.value = t;
    mesh.position.copy(cam.position);
  }
  return { mesh, set };
}
