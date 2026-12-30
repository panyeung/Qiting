#version 300 es
precision highp float;
layout(location=0) in vec3 P;
layout(location=1) in vec3 N;
layout(location=2) in vec3 C;
layout(location=3) in float weight;
uniform mat4 vp,A,B;
uniform vec3 eye;
uniform highp int kind;
uniform float time,night;
out vec3 lightColor;
out vec3 coord;
out vec3 W;
out vec3 normal;
void main(){
 mat4 M=A*(1.-weight)+B*weight;
 vec3 p=P;
 if(kind==2 && gl_VertexID%3==2)p.x+=.0025*sin(time*2.+P.y*7.+P.x*9.);
 vec3 world=(M*vec4(p,1.)).xyz;
 gl_Position=vp*vec4(world,1.);
 W=world;
 vec3 n=normalize(mat3(M)*N);
 if(kind==12 || kind==13 || kind==10)n=normalize(transpose(inverse(mat3(M)))*N);
 vec3 v=normalize(eye-world);
 float facing=abs(dot(n,v));
 if(kind==7 && dot(n,v)<0.)n=-n;
 vec3 key=normalize(mix(vec3(-.50,.7,.63),vec3(.35,.4,.8),night));
 vec3 edge=normalize(vec3(.4,.3,-.8));
 float soft=clamp(dot(key,n)*.63+.37,0.,1.);
 float rim=clamp(dot(edge,n)*.81+.19,0.,1.);
 vec3 amb=mix(vec3(.45,.46,.50),vec3(.22,.27,.49),night)*(.87+.28*n.y);
 vec3 sunlight=mix(vec3(.71,.585,.46),vec3(.54,.32,.17),night);
 vec3 back=mix(vec3(1.65,.99,.38),vec3(.65,.98,1.68),night);
 vec3 illum=amb+sunlight*soft+back*rim*rim;
 if(kind<=3 && kind>0)illum+=back*(1.-facing)*(1.-facing)*.45;
 if(kind==2)illum*=gl_VertexID%3==2?1.16:.88;
 if(kind==3)illum=mix(illum,amb+sunlight*.75,.21);
 if(kind==7)illum+=vec3(.33,.102,.076);
 if(kind==5||kind==12||kind==4){
  float glint=pow(max(0.,dot(n,normalize(key+v))),86.);
  float other=pow(max(0.,dot(n,normalize(edge+v))),64.);
  lightColor=C*illum+vec3(.94,.85,.72)*(.95*glint+.73*other+.08*pow(1.-facing,4.));
 }else lightColor=C*illum;
 if(kind==6||kind==11)lightColor=C;
 if(kind==8)lightColor=mix(vec3(1.,.72,.70),vec3(1.,.84,.27),night);
 if(kind==10)lightColor+=vec3(.019,.015,.013)*rim;
 normal=n;coord=p;
}
