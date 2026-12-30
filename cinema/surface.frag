#version 300 es
precision highp float;
in vec3 lightColor;
in vec3 coord;
in vec3 W;
in vec3 normal;
uniform highp int kind;
uniform sampler2D grain;
uniform vec4 feet;
uniform vec3 eye;
uniform vec2 size;
uniform float night;
out vec4 color;
float sq(vec2 p){return dot(p,p);}
void main(){
 vec3 c=lightColor;
 if(kind==1||kind==3||kind==2){
  vec2 uv=vec2(coord.x+coord.z*.61,coord.y+coord.z*.24);
  vec3 tuft=texture(grain,uv*.77).rgb-.5;
  vec3 fiber=texture(grain,vec2(uv.x+.009*sin(uv.y*41.+uv.x*13.),uv.y)*vec2(3.8,2.4)).rgb-.5;
  c*=1.+(kind==3?.095:.51)*(.59*fiber.r+.9*fiber.g+.39*tuft.b+.23*tuft.g);
 }else if(kind==4){
  vec3 R=reflect(normalize(W-eye),normalize(normal));
  float band=smoothstep(-.22,.36,R.y);
  c+=mix(vec3(.009,.006,.009),vec3(.068,.074,.095),band);
  c+=vec3(.35,.30,.25)*smoothstep(.91,.99,1.-abs(R.y-.255))*smoothstep(.2,.53,R.x);
  c+=vec3(.045,.021,.009)*exp(-36.*abs(R.y+.14+.01*sin(R.x*30.)));
  c+=vec3(.8,.57,.32)*exp(-380.*sq(R.xy-vec2(-.48,.25)));
 }else if(kind==9){
  vec2 p=W.xz;
  vec2 uv=vec2(p.x*.022,p.y*.63);
  float ring=texture(grain,uv*.41).b;
  float stripe=texture(grain,uv+vec2(0.,.024*ring)).g;
  float board=fract(p.y*3.3);
  float joint=1.-smoothstep(.004,.014,abs(board-.5));
  vec2 a=p-feet.xy,b=p-feet.zw;
  float contact=min(sq(a),sq(b));
  float shadow=min(sq((a-vec2(-.21,.49))*vec2(1.,.56)),sq((b-vec2(-.21,.49))*vec2(1.,.56)));
  vec2 d=vec2(abs(p.x)-2.6,p.y+.89);
  float lamp=exp(-1.14*sq(d));
  c=vec3(.42,.181,.085)*(1.+.47*(stripe-.5)+.41*(ring-.5)-joint*.62);
  c*=mix(vec3(1.,1.,1.),vec3(.22,.31,.61),night);
  c+=vec3(.54,.26,.055)*lamp+vec3(.11,.078,.05)*smoothstep(.1,1.8,-p.y);
  float toes=min(sq(vec2(abs(a.x)-.19,a.y)),sq(vec2(abs(b.x)-.16,b.y)));
  c*=1.-.65*exp(-toes*24.);
  c*=1.-.74*exp(-sq(d)*9.);
  c*=(1.-.80*exp(-contact*3.75))*(1.-.42*exp(-2.8*shadow));
 }else if(kind==10){
  vec2 pad=vec2(abs(W.x)-.89,W.z);
  c*=(.89+texture(grain,vec2(W.x,W.y+W.z)*5.).r*.29)*(1.-.79*exp(-sq(pad)*4.9));
 }else if(kind==13){
  c*=.84+.34*texture(grain,W.xy*vec2(.13,1.)+W.z*.32).g;
 }else if(kind==6){
  c*=1.25-.43*abs(W.y-.57);
 }else if(kind==5){
  c*=.93+.14*texture(grain,coord.xy*2.).r;
 }
 vec2 uv=gl_FragCoord.xy/size;
 c*=1.-.52*sq(uv-.5);
 c=max(c,vec3(0.));
 // Warm shoulder and lifted cool shadows, in linear light.
 c=c*(1.18+.09*c)/(1.+.34*c);
 float coc=kind==7?.93:(kind==13&&W.z< -3.? .78:0.);
 if(kind==8)coc=.33;
 if(kind==9)coc=.29*smoothstep(1.,3.,abs(W.z));
 color=vec4(sqrt(c)+vec3(.006,.009,.015),coc);
}
