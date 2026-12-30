#version 300 es
precision highp float;
in vec3 dir;
in vec2 ndc;
uniform sampler2D sky;
uniform sampler2D grain;
uniform vec3 eye;
uniform float time,night;
out vec4 color;
void main(){
 vec3 farPoint=eye+dir*((-72.-eye.z)/dir.z);
 vec2 uv=vec2(.5+farPoint.x/216.,.5-(farPoint.y-11.)/54.);
 vec3 c=textureLod(sky,uv,.64).rgb;
 if(farPoint.y<-.55){
    vec2 p=(eye+dir*((-.55-eye.y)/dir.y)).xz;
    float t=time*.18;
    vec3 noise=texture(grain,vec2(p.x*.03,p.y*.14+t*.062)).rgb;
    vec2 ripples=texture(grain,vec2(p.x*.036-t*.019,p.y*.08-t*.053)).rg;
    float y=-p.y;
    float v=noise.r*.35+noise.g*.41+ripples.r*.42+ripples.g*.3-.74;
    float h=abs(p.x-.21*y+v*2.9);
    float sun=exp(-h*h/(1.05+y*.14));
    float glint=smoothstep(.02,.35,v);
    vec3 lake=mix(vec3(.085,.34,.355),vec3(.715,.818,.808),smoothstep(0.,69.,y));
    lake*=mix(vec3(1.),vec3(.21,.34,.56),night);
    lake+=v*mix(.29,.18,night);
    lake+=sun*(.27+1.22*glint)*mix(vec3(1.,.85,.5),vec3(.43,.61,1.),night);
    float pier=abs(abs(p.x+7.+.39*v)-2.35);
    lake*=1.-.49*(1.-smoothstep(.12,.42,pier))*smoothstep(14.,19.,y)*(1.-step(21.,y));
    c=mix(lake,mix(vec3(.81,.82,.75),vec3(.21,.30,.46),night),smoothstep(45.,71.,y)*.69);
 }
 c*=1.-.135*dot(ndc,ndc);
 color=vec4(max(c,vec3(0.)),.87);
}
