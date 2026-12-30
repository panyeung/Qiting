import {
  WebGLRenderTarget,
  DepthTexture,
  ShaderMaterial,
  Vector2,
  PerspectiveCamera,
  WebGLRenderer,
  Scene,
  NoBlending,
} from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
// Sample a small disk whose radius depends on linear camera depth.
// The estate uses a transparent WebGL surface over the page sky.
export class Lens {
  enabled = false;
  focus = 9;
  blur = 0;
  ev = 0;
  private target: WebGLRenderTarget;
  private quad: FullScreenQuad;
  private size = new Vector2();
  render(r: WebGLRenderer, s: Scene, c: PerspectiveCamera) {
    if (!this.enabled || (!this.blur && !this.ev)) return r.render(s, c);
    if (!this.target) {
      this.target = new WebGLRenderTarget(1, 1);
      this.target.depthTexture = new DepthTexture(1, 1);
      this.quad = new FullScreenQuad(
        new ShaderMaterial({
          blending: NoBlending,
          depthTest: false,
          depthWrite: false,
          uniforms: {
            colorMap: { value: this.target.texture },
            depthMap: { value: this.target.depthTexture },
            size: { value: this.size },
            focus: { value: 1 },
            blur: { value: 0 },
            gain: { value: 1 },
            nearZ: { value: c.near },
            farZ: { value: c.far },
          },
          vertexShader:
            "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
          fragmentShader: `varying vec2 v;
 uniform sampler2D colorMap,depthMap;
 uniform vec2 size;
 uniform float gain,focus,blur,nearZ,farZ;
 void main(){
 float d=texture2D(depthMap,v).x;
 float z=(nearZ*farZ)/(farZ-d*(farZ-nearZ));
 float radius=blur*min(1.,abs(z-focus)/max(z,.1));
 vec4 col=texture2D(colorMap,v);
 for(int i=1;i<=16;i++){
 float angle=float(i)*2.39996;
 vec2 dir=vec2(cos(angle),sin(angle))*sqrt(float(i)/16.);
 col+=texture2D(colorMap,v+dir*radius/size);
 }
 gl_FragColor=col/17.;
 gl_FragColor.rgb*=gain;
 #include <colorspace_fragment>
 }`,
        }),
      );
    }
    r.getDrawingBufferSize(this.size);
    this.target.setSize(this.size.x, this.size.y);
    const u = (this.quad.material as ShaderMaterial).uniforms;
    u.focus.value = this.focus;
    u.blur.value = this.blur;
    u.gain.value = 2 ** this.ev;
    r.setRenderTarget(this.target);
    r.clear();
    r.render(s, c);
    r.setRenderTarget(null);
    this.quad.render(r);
  }
}
