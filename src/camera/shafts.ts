// One optically thin volume per shot. Clip the camera ray to the current room
// and the scene depth before integrating light. Reproject from tile-local NDC.
export const shafts = `
uniform mat4 rayProject,rayWorld;
uniform vec4 roomLight;
vec3 scattered(float z) {
  if(roomLight.w<=0.)return vec3(0.);
  vec3 eye=rayWorld[3].xyz;
  vec3 ray=(rayProject*vec4(v*2.-1.,1.,1.)).xyz;
  ray=mat3(rayWorld)*(ray/max(-ray.z,.0001));
  bool tea=roomLight.x>1.5;
  bool work=roomLight.x>2.5;
  vec3 ctr=work?vec3(22.,2.,-6.):tea?vec3(12.,2.,9.5):vec3(12.,2.65,-2.46);
  vec3 box=vec3(3.92,1.69,work?4.82:tea?3.82:2.44);
  vec3 inv=1./mix(vec3(.00001),ray,step(vec3(.00001),abs(ray)));
  vec3 a=(ctr-eye-box)*inv,b=(ctr-eye+box)*inv;
  vec3 mn=min(a,b),mx=max(a,b);
  float start=max(0.,max(mn.x,max(mn.y,mn.z)));
  float end=min(z,min(mx.x,min(mx.y,mx.z)));
  if(end<=start)return vec3(0.);
  float fog=0.;
  vec3 increment=ray*((end-start)/10.);
  vec3 p=eye-ctr+ray*start+.5*increment;
  for(int i=0;i<10;i++){
    if(tea||work){
      // Paired pendants at the actual shade locations.
      vec2 d=vec2(abs(p.x)-(work?1.13:2.95),p.z+(work?1.92:2.03));
      float h=.87-p.y;
      float radius=.36+.38*max(h,0.);
      fog+=exp(-dot(d,d)/(radius*radius)*1.8)*smoothstep(-.24,.15,h)/(1.+.83*max(h,0.));
    }else{
      // Project the south-facing mullions along the sun vector.
      float run=box.z-p.z;
      vec2 aperture=p.xy+roomLight.yz*run;
      float stripe=abs(fract((aperture.x+4.)*.75)-.5);
      float opening=1.-smoothstep(.36,.5,stripe);
      float edge=1.-smoothstep(1.38,1.72,abs(aperture.y));
      fog+=opening*edge*(1.-smoothstep(3.45,3.96,abs(aperture.x)))*exp(-.29*run);
    }
    p+=increment;
  }
  return vec3(1.,tea?.45:.64,tea?.17:.31)*fog*length(increment)*roomLight.w;
}`;
