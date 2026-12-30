#version 300 es
precision highp float;
uniform mat4 vp;
out vec3 dir;
out vec2 ndc;
void main(){
 vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 gl_Position=vec4(p,1.,1.);ndc=p;
 vec4 a=inverse(vp)*vec4(p,1.,1.);
 vec4 b=inverse(vp)*vec4(p,0.,1.);
 dir=a.xyz/a.w-b.xyz/b.w;
}
