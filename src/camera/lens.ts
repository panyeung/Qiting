import { shafts } from "./shafts";
import {
  WebGLRenderTarget,
  DepthTexture,
  ShaderMaterial,
  Vector2,
  Vector4,
  PerspectiveCamera,
  WebGLRenderer,
  Scene,
  NoBlending,
  HalfFloatType,
  UnsignedByteType,
} from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

// All taps use physical pixels. Full-image coordinates keep the falloff continuous
// across overlapping tiles of a 4K photograph.
export class Lens {
  enabled = false;
  precision = true;
  saver = false;
  release() {
    this.target?.dispose();
    this.target = undefined;
    this.quad?.dispose();
    this.quad?.material.dispose();
    this.quad = undefined;
  }
  roomLight = new Vector4(0, 0, 0, 0);
  focus = 9;
  blur = 0;
  ev = 0;
  look = 1;
  private target: WebGLRenderTarget;
  private quad: FullScreenQuad;
  private size = new Vector2();
  private region = new Vector4();
  render(r: WebGLRenderer, s: Scene, c: PerspectiveCamera, island = false) {
    const photo = this.enabled && !island;
    const stylized = this.look !== 0 && (!this.saver || !!c.view?.enabled);
    if (!stylized && (!photo || (!this.ev && !this.blur)))
      return r.render(s, c);
    if (!this.target) {
      this.target = new WebGLRenderTarget(1, 1, {
        type:
          this.precision && r.extensions.has("EXT_color_buffer_float")
            ? HalfFloatType
            : UnsignedByteType,
      });
      this.target.depthTexture = new DepthTexture(1, 1);
      this.quad = new FullScreenQuad(
        new ShaderMaterial({
          depthTest: false,
          depthWrite: false,
          blending: NoBlending,
          uniforms: {
            colorMap: { value: this.target.texture },
            depthMap: { value: this.target.depthTexture },
            size: { value: this.size },
            region: { value: this.region },
            focus: { value: 1 },
            blur: { value: 0 },
            rayProject: { value: c.projectionMatrixInverse },
            rayWorld: { value: c.matrixWorld },
            roomLight: { value: this.roomLight },
            gain: { value: 1 },
            nearZ: { value: c.near },
            farZ: { value: c.far },
            look: { value: 1 },
            px: { value: 1 },
          },
          vertexShader:
            "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
          fragmentShader: `varying vec2 v;
 uniform sampler2D colorMap,depthMap;
 uniform vec2 size;uniform vec4 region;
 uniform float gain,focus,blur,nearZ,farZ,look,px;
 ${shafts}
 float linearZ(vec2 st){
   return nearZ*farZ/(farZ-texture2D(depthMap,st).r*(farZ-nearZ));
 }
 float cavity(vec2 dir,float center,float scale){
   float a=linearZ(v-dir/size), b=linearZ(v+dir/size);
   // Opposing taps cancel the first derivative of a planar surface.
   float front=max(0.,center-.5*(a+b));
   float fall=1.-smoothstep(scale*.45,scale,max(abs(a-center),abs(b-center)));
   return smoothstep(scale*.015,scale*.23,front)*fall;
 }
 void main(){
   float z=linearZ(v);
   float coc=blur*min(1.,abs(z-focus)/max(z,.1));
   vec4 center=texture2D(colorMap,v);
   vec3 c=center.rgb;
   if(coc>.08){
     float taps=1.;
     // Reject samples from an in-focus foreground silhouette against a
     // defocused lake. Brighter points form a soft bokeh disc.
     for(int i=1;i<=16;i++){
       float a=float(i)*2.39996;
       vec2 dir=vec2(cos(a),sin(a))*sqrt(float(i)/16.);
       vec2 hit=v+dir*coc/size;
       float z2=linearZ(hit);
       vec3 sampleC=texture2D(colorMap,hit).rgb;
       float edge=1.-smoothstep(.06,.18,(z-z2)/max(z,.1));
       float weight=edge*(1.+.54*smoothstep(.67,1.3,dot(sampleC,vec3(.22,.65,.13))));
       taps+=weight;c+=weight*sampleC;
     }
     c/=taps;
   }else if(look>.5){
     // Reconstruct diagonal edges along their local tangent. Flat pixels are unfiltered.
     vec2 inv=1./size;
     vec3 y=vec3(.213,.715,.072);
     float nw=dot(texture2D(colorMap,v-inv*.5).rgb,y);
     float ne=dot(texture2D(colorMap,v+vec2(.5,-.5)*inv).rgb,y);
     float sw=dot(texture2D(colorMap,v+vec2(-.5,.5)*inv).rgb,y);
     float se=dot(texture2D(colorMap,v+inv*.5).rgb,y);
     vec2 tangent=vec2(ne+nw-se-sw,nw+sw-ne-se);
     float edge=length(tangent);
     if(edge>.031){
       vec2 stepUv=inv*tangent/edge;
       vec3 pair=(texture2D(colorMap,v+stepUv*.82).rgb+texture2D(colorMap,v-stepUv*.82).rgb)*.5;
       c=mix(c,pair,.58*smoothstep(.031,.154,edge));
     }
   }
   c*=gain;
   if(look>.5){
     float ao=0.;
     if(z<170.){
       float scale=clamp(.041*z,.15,1.65);
       ao=cavity(vec2(2.,.67)*px,z,scale)+cavity(vec2(-.67,2.)*px,z,scale)
         +cavity(vec2(4.2,4.2)*px,z,scale*1.6)+cavity(vec2(-4.2,4.2)*px,z,scale*1.6);
     }
     vec3 haze=vec3(0.);
     for(int k=0;k<8;k++){
       float a=(float(k)+.3)*2.399963;
       vec2 d=vec2(cos(a),sin(a))*(1.1+float(k)*.99)*px;
       vec3 b=texture2D(colorMap,v+d/size).rgb*gain;
       haze+=b*smoothstep(.65,1.9,dot(b,vec3(.22,.66,.12)));
     }
     vec2 xy=(region.xy+gl_FragCoord.xy)/region.zw-.5;
     c*=1.-.108*ao;
     c+=haze*.018+gain*scattered(z);
     if(look<1.5){
       c*=vec3(1.03,1.018,.99);
       c=max(c-.006,vec3(0.));
       c=c*(1.55*c+.61)/(1.41*c*c+1.02*c+.365);
       c+=vec3(.004,.009,.014)*(1.-smoothstep(.04,.41,c.g));
       c*=1.-.34*dot(xy,xy);
     }else{
       c=c*(1.21+.3*c)/(1.+.57*c);
       c=mix(c,vec3(dot(c,vec3(.25,.6,.15))),.115);
       c+=vec3(.035,.024,.021);
       c*=1.-.18*dot(xy,xy);
     }
   }
   gl_FragColor=vec4(c,center.a);
   #include <colorspace_fragment>
 }`,
        }),
      );
    }
    r.getDrawingBufferSize(this.size);
    this.target.setSize(this.size.x, this.size.y);
    const tile = c.view?.enabled ? c.view : null;
    if (tile)
      this.region.set(
        tile.offsetX,
        tile.fullHeight - tile.offsetY - tile.height,
        tile.fullWidth,
        tile.fullHeight,
      );
    else this.region.set(0, 0, this.size.x, this.size.y);
    const u = (this.quad.material as ShaderMaterial).uniforms;
    u.rayProject.value = c.projectionMatrixInverse;
    u.rayWorld.value = c.matrixWorld;
    u.focus.value = this.focus;
    u.blur.value = photo ? this.blur : 0;
    u.gain.value = photo ? 2 ** this.ev : 1;
    u.nearZ.value = c.near;
    u.farZ.value = c.far;
    u.look.value = stylized ? this.look : 0;
    u.px.value = Math.min(
      2.35,
      Math.max(0.85, Math.min(this.region.z, this.region.w) / 760),
    );
    const old = r.getRenderTarget();
    try {
      r.setRenderTarget(this.target);
      r.clear();
      r.render(s, c);
    } finally {
      r.setRenderTarget(old);
    }
    this.quad.render(r);
  }
}
