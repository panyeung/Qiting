// Build with a C++17 compiler and system EGL + GLES 3. Output is bottom-up RGBA.
#include "egl.hpp"
#include <fstream>
#include <vector>
#include <string>
#include <chrono>
#include <cmath>
using namespace std;
using Bytes=vector<unsigned char>;
string load(string p){
 ifstream f(p,ios::binary);if(!f)throw runtime_error("missing "+p);
 return {istreambuf_iterator<char>(f),{}};
}
struct Mesh{U k,n,l,c,b[2];};
template<class T> void get(ifstream& f,T* data,size_t n){
 if(!f.read(reinterpret_cast<char*>(data),sizeof(T)*n))throw runtime_error("short read");
}
U texture(int w,int h, const void* data, bool repeat){
 U tex; glGenTextures(1,&tex);glBindTexture(3553,tex);
 glTexImage2D(3553,0,0x8058,w,h,0,6408,5121,data);
 glTexParameteri(3553,0x2802,repeat?10497:33071);
 glTexParameteri(3553,0x2803,repeat?10497:33071);
 glTexParameteri(3553,0x2801,9987); glTexParameteri(3553,0x2800,9729);
 glGenerateMipmap(3553);return tex;
}
int main(int argc,char** argv){
 if(argc!=6){fprintf(stderr,"usage: render dir width start end stride\n");return 1;}
 string folder=string(argv[1])+"/";
 int w=atoi(argv[2]),h=w*9/16,lo=atoi(argv[3]),hi=atoi(argv[4]),step=atoi(argv[5]);
 if(w<160||w>7680||w%16||lo<0||hi>1440||lo>=hi||step<1)return 2;
 init(w,h);
 ifstream data(folder+"lakeside.bin",ios::binary);U header[2];get(data,header,2);
 if(header[0]!=3701||header[1]>1024)throw runtime_error("invalid scene");
 vector<Mesh> meshes(header[1]);int stride=23;
 for(auto &m:meshes){
   U shape[4];get(data,shape,4);m.k=shape[0];m.n=shape[1];m.l=shape[2];m.c=shape[3];
   if(m.n>3000000||m.l>9000000||m.c>512)throw runtime_error("invalid topology");
   vector<float> verts(m.n*10);vector<unsigned> ix(m.l);
   get(data,verts.data(),verts.size());get(data,ix.data(),ix.size());
   glGenBuffers(2,m.b);
   glBindBuffer(34962,m.b[0]);glBufferData(34962,verts.size()*4,verts.data(),35044);
   glBindBuffer(34963,m.b[1]);glBufferData(34963,ix.size()*4,ix.data(),35044);
   stride+=1+32*m.c;
 }
 const long base=data.tellg();
 U sky[2]; for(int i=0;i<2;i++){
   string s=load(folder+"sky"+to_string(i)+".rgba");
   if(s.size()!=4096*1024*4)throw runtime_error("sky missing");
   sky[i]=texture(4096,1024,s.data(),false);
 }
 glActiveTexture(33985);
 int N=512;
 Bytes grain(N*N*4);U rng=12791;
 for(auto &x:grain){rng=1664525*rng+1013904223;x=rng>>24;}
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){
  auto at=[&](int u,int v){return grain[4*(((u+N)%N)+N*((v+N)%N))];};
  int k=(x+y*N)*4;
  float a=0,b=0;
  for(int i=-5;i<=5;i++){a+=(6-abs(i))*(at(x,y+i)-128);b+=(6-abs(i))*(at(x+i,y)-128);}
  grain[k+1]=max(0.f,min(255.f,a/13+128));grain[k+2]=max(0.f,min(255.f,b/13+128));
 }
 texture(N,N,grain.data(),true);
 glActiveTexture(33984);
 U fg=prog(load("cinema/surface.vert").c_str(),load("cinema/surface.frag").c_str());
 U bg=prog(load("cinema/back.vert").c_str(),load("cinema/back.frag").c_str());
 U lens=prog(load("cinema/lens.vert").c_str(),load("cinema/lens.frag").c_str());
 U fbo,depth,source=texture(w,h,nullptr,false);
 glGenFramebuffers(1,&fbo);glBindFramebuffer(0x8D40,fbo);
 glFramebufferTexture2D(0x8D40,0x8CE0,3553,source,0);
 glGenRenderbuffers(1,&depth);glBindRenderbuffer(0x8D41,depth);
 glRenderbufferStorage(0x8D41,0x81A6,w,h);
 glFramebufferRenderbuffer(0x8D40,0x8D00,0x8D41,depth);
 if(glCheckFramebufferStatus(0x8D40)!=0x8CD5)throw runtime_error("missing render target");
 I kind=glGetUniformLocation(fg,"kind"),A=glGetUniformLocation(fg,"A"),B=glGetUniformLocation(fg,"B");
 vector<float> pose(stride);Bytes pixels(size_t(w)*h*4);
 for(U a=0;a<4;a++)glEnableVertexAttribArray(a);
 glEnable(2929);glDepthFunc(515);
 auto t0=chrono::steady_clock::now();
 for(int i=lo;i<hi;i+=step){
   data.seekg(base+long(i)*stride*4);get(data,pose.data(),stride);
   glBindFramebuffer(0x8D40,fbo);glEnable(2929);
   glBindTexture(3553,0);glClear(0x4100);
   int night=i>=1008;
   auto use=[&](U p){
    glUseProgram(p);
    glUniformMatrix4fv(glGetUniformLocation(p,"vp"),1,0,pose.data());
    glUniform3fv(glGetUniformLocation(p,"eye"),1,pose.data()+16);
    glUniform4fv(glGetUniformLocation(p,"feet"),1,pose.data()+19);
    glUniform1f(glGetUniformLocation(p,"time"),i/24.f);
    glUniform1f(glGetUniformLocation(p,"night"),night);
    glUniform1i(glGetUniformLocation(p,"grain"),1);
    glUniform2f(glGetUniformLocation(p,"size"),w,h);
   };
   use(fg);
   int off=23;
   for(const auto &m:meshes){
    bool visible=pose[off++]>.5f;
    if(!visible){off+=32*m.c;continue;}
    glBindBuffer(34962,m.b[0]);glBindBuffer(34963,m.b[1]);
    for(long a=0;a<4;a++)glVertexAttribPointer(a,a==3?1:3,5126,0,40,(void*)(a*12));
    glUniform1i(kind,m.k);
    for(unsigned j=0;j<m.c;j++,off+=32){
      glUniformMatrix4fv(A,1,0,pose.data()+off);glUniformMatrix4fv(B,1,0,pose.data()+off+16);
      glDrawElements(4,m.l,5125,nullptr);
    }
   }
   use(bg);glBindTexture(3553,sky[night]);glDrawArrays(4,0,3);
   glBindFramebuffer(0x8D40,0);glDisable(2929);
   glBindTexture(3553,source);glGenerateMipmap(3553);
   use(lens);
   float lamps[4];
   for(int k=0;k<2;k++){
     auto axis=[&](int r){return pose[r]*(k?2.6f:-2.6f)+pose[r+4]*.57f-pose[r+8]*.89f+pose[r+12];};
     for(int a=0;a<2;a++)lamps[k*2+a]=.5f+.5f*axis(a)/axis(3);
   }
   glUniform4fv(glGetUniformLocation(lens,"lamps"),1,lamps);glDrawArrays(4,0,3);
   glReadPixels(0,0,w,h,6408,5121,pixels.data());
   if(glGetError()!=0)throw runtime_error("GL render failed");
   if(fwrite(pixels.data(),1,pixels.size(),stdout)!=pixels.size())return 3;
   if((i-lo)/step%24==0||hi-i<=step){
    double sec=chrono::duration<double>(chrono::steady_clock::now()-t0).count();
    fprintf(stderr,"%d %.2f sec %.3f avg\n",i,sec,sec/((i-lo)/step+1));
   }
 }
}
