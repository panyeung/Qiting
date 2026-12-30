#pragma once
#include <stdexcept>
#include <cstdio>
using U=unsigned;using I=int;using P=void*;
extern "C"{
P eglGetDisplay(P);
I eglInitialize(P,I*,I*);
I eglChooseConfig(P,const I*,P*,I,I*);
P eglCreatePbufferSurface(P,P,const I*);
P eglCreateContext(P,P,P,const I*);
I eglMakeCurrent(P,P,P,P);
I eglGetError();
const char* glGetString(U);
void glEnable(U);void glDisable(U);
void glDepthFunc(U);void glDepthMask(unsigned char);
void glClearColor(float,float,float,float);
void glClear(U);void glViewport(I,I,I,I);
U glCreateShader(U);void glCompileShader(U);
void glGetShaderiv(U,U,I*);void glGetShaderInfoLog(U,I,I*,char*);
void glShaderSource(U,I,const char* const*,const I*);
U glCreateProgram();void glLinkProgram(U);void glUseProgram(U);
void glGetProgramiv(U,U,I*);void glGetProgramInfoLog(U,I,I*,char*);
void glAttachShader(U,U);I glGetUniformLocation(U,const char*);
void glUniform1i(I,I);void glUniform1f(I,float);void glUniform2f(I,float,float);
void glUniform3fv(I,I,const float*);void glUniform4fv(I,I,const float*);
void glUniformMatrix4fv(I,I,unsigned char,const float*);
void glGenBuffers(I,U*);void glBindBuffer(U,U);void glBufferData(U,long,const void*,U);
void glEnableVertexAttribArray(U);void glVertexAttribPointer(U,I,U,unsigned char,I,const void*);
void glDrawElements(U,I,U,const void*);void glDrawArrays(U,I,I);
void glReadPixels(I,I,I,I,U,U,void*);void glFinish();U glGetError();
void glGenTextures(I,U*);void glActiveTexture(U);void glBindTexture(U,U);
void glTexImage2D(U,I,I,I,I,I,U,U,const void*);
void glTexParameteri(U,U,I);void glGenerateMipmap(U);
void glGenFramebuffers(I,U*);void glBindFramebuffer(U,U);
void glFramebufferTexture2D(U,U,U,U,I);
U glCheckFramebufferStatus(U);
void glGenRenderbuffers(I,U*);void glBindRenderbuffer(U,U);
void glRenderbufferStorage(U,U,I,I);void glFramebufferRenderbuffer(U,U,U,U);
}
void init(int w,int h){
setenv("EGL_PLATFORM","surfaceless",0);
P d=eglGetDisplay(nullptr), cfg; int n=0;
I a[]={0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3038};
if(!eglInitialize(d,nullptr,nullptr)||!eglChooseConfig(d,a,&cfg,1,&n)||n<1)throw std::runtime_error("EGL configuration unavailable");
I size[]={0x3057,w,0x3056,h,0x3038}, ver[]={0x3098,3,0x3038};
P surface=eglCreatePbufferSurface(d,cfg,size),ctx=eglCreateContext(d,cfg,nullptr,ver);
if(!eglMakeCurrent(d,surface,surface,ctx))throw std::runtime_error("EGL activation failed");
fprintf(stderr,"%s / %s\n",glGetString(0x1F01),glGetString(0x1F02));
}
U prog(const char *vs,const char *fs){
U p=glCreateProgram();int ok;char log[8192]={};
for(int i=0;i<2;i++){U shader=glCreateShader(i?0x8B30:0x8B31);const char* src=i?fs:vs;
glShaderSource(shader,1,&src,nullptr);glCompileShader(shader);glGetShaderiv(shader,0x8B81,&ok);
if(!ok){glGetShaderInfoLog(shader,8192,nullptr,log);throw std::runtime_error(log);}
glAttachShader(p,shader);}
glLinkProgram(p);glGetProgramiv(p,0x8B82,&ok);if(!ok){glGetProgramInfoLog(p,8192,nullptr,log);throw std::runtime_error(log);}glUseProgram(p);return p;
}
