#version 300 es
precision highp float;
uniform sampler2D source;
uniform float night;
uniform vec2 size;
uniform vec4 lamps;
in vec2 uv;
out vec4 color;
float falloff(vec2 p){p.x*=1.7777778;return dot(p,p);}
void main(){
 vec4 src=textureLod(source,uv,0.);
 float lod=src.a;
 vec3 sharp=src.rgb;
 vec3 c=mix(sharp,textureLod(source,uv,1.0).rgb,.16);
 if(lod>.012){
   float r=lod*size.x/3840.;
   vec2 dx=vec2(3.2*r/size.x,0.);
   vec2 dy=vec2(0.,3.2*r/size.y);
   vec3 blur=textureLod(source,uv+dx,2.45).rgb+textureLod(source,uv-dx,2.45).rgb+
             textureLod(source,uv+dy,2.45).rgb+textureLod(source,uv-dy,2.45).rgb;
   c=mix(c,blur*.25,min(.975,lod*1.35));
 }
 vec3 soft=textureLod(source,uv,5.8).rgb;
 c+=max(soft-.62,0.)*vec3(.13,.12,.10);
 float lamp=min(falloff(uv-lamps.xy),falloff(uv-lamps.zw));
 c+=vec3(1.,.54,.16)*(.19+night*.18)*exp(-lamp*27.);
 c+=vec3(.085,.055,.02)*exp(-lamp*5.);
 c=(c-.42)*1.075+.416;
 c=mix(c,vec3(dot(c,vec3(.24,.62,.14))),.064);
 c+=vec3(-.013,.009,.024)*clamp(1.-c.g*1.15,0.,1.);
 c*=1.-.39*dot(uv-.5,uv-.5);
 color=vec4(c,1.);
}
