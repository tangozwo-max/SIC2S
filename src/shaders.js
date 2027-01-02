"use strict";
/* shaders.js - all GLSL. The wave shape in WAVE_GLSL must stay identical to wave.js (the physics uses the JS copy). */
const NW = 12; // waves the GPU knows at once
const COMMON = `
uniform mat4 uVP;uniform vec3 uCam,uSun,uSunC,uZen,uHor,uDeep,uScat;uniform float uT,uUnder,uMurk;uniform sampler2D uA,uB;
float cst(float x){float u=clamp((x-480.)/460.,0.,1.);return -367.*mix(u,u*u,.2);}/* = coast() in wave.js */
/* how far the water runs up the sand at this place and moment, in metres from the water line. Rounded tongues with sharp notches between them, every stretch of the beach has its own rhythm. swM = as far as it gets at most: up to there the sand stays wet */
float swL(float x){float w=x+3.5*sin(x*.031+1.)+1.6*sin(x*.11);return pow(abs(sin(w*.052)),.55)*4.6+pow(abs(sin(w*.121+1.7)),.6)*2.1+.8*abs(sin(x*.33+sin(x*.09)*2.));}
float swM(float x){return 2.4+3.0*sin(x*.0125+.6)*sin(x*.0125+.6)+1.6*sin(x*.029+2.)+swL(x);}
float swE(float x,float t){float p=t*.62+1.7*sin(x*.017+.4)+1.2*sin(x*.041+2.);float u=.5+.5*sin(p);u=u*u*(3.-2.*u);return .3+(swM(x)-.8)*(.30+.70*u);}
vec3 tone(vec3 c){c*=1.18;c=(c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 skyc(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,1.-exp(-y*5.2));float s=max(dot(d,uSun),0.);
 c+=uSunC*(0.055*pow(s,8.)+0.20*pow(s,60.));return c;}
const vec3 UW=vec3(0.012,0.17,0.235);
vec3 fog(vec3 c,vec3 w){float d=length(w-uCam);if(uUnder>.5){vec3 k=exp(-d*vec3(.26,.150,.135)*(1.+4.2*uMurk));return mix(UW*(1.+.10*(1.-uMurk)*(w.y-uCam.y))*(1.-.62*uMurk),c,k);}
 vec3 v=(w-uCam)/max(d,.01);return mix(c,skyc(vec3(v.x,max(v.y,.0)+.015,v.z)),1.-exp(-d*d*.0000011-d*.00022));}
`;
const NS = 6; // breaks in the bay
const WAVE_GLSL = `
uniform vec4 uWA[${NW}];/* crest z, height, bump before it breaks, -1 = off */
uniform vec4 uWB[${NW * NS}];/* for each break: curl to +x, curl to -x, lip on, growth */
uniform vec4 uWC[${NW}];/* closing section: centre x, half width, steepness, lip */
uniform vec2 uWF[${NW}];/* its foam, at which break */
uniform vec4 uS1[${NS}],uS2[${NS}],uS3[${NS}];/* wall to -x, wall to +x, length of the throwing lip, length of the tube | from, to, bump, lip | centre, extra height of the peak, its width */
uniform vec4 uWE[${NW}];/* Shorebreak, every wave is different: wall to -x, wall to +x, centre, 1 left / -1 right / 0 closeout, 9 = beginners */
uniform float uSbp;uniform vec2 uSB;/* where the whole wall closes out near the beach */
uniform float uFw,uFx,uMs,uTb[${NS}];/* width and curve of the face, onshore crumble, size of the tubes: all from the wind */
uniform float uSw,uChop,uOn,uShr,uBs,uFm,uFl,uFb,uFz;/* uSw = width of the unbroken swell */uniform int uFoc;/* only the nearest wave gets the fine lip rows */
const float LS=3.0;
float wr(float x){return -34.*(1.-smoothstep(-640.,-360.,x))-24.*smoothstep(640.,940.,x);}
struct Sec{float H,st,a,b,p,q,tb;};
float sm(float a,float b,float x){return smoothstep(a,b,x);}
int spot(float x){for(int j=0;j<${NS - 1};j++)if(x<uS2[j].y)return j;return ${NS - 1};}
Sec section(int i,float x){int j=spot(x);vec4 A=uWA[i],B=uWB[j*${NW}+i],P=uS1[j],Q=uS2[j],U=uS3[j];if(j==2&&uWE[i].w<8.){vec4 E=uWE[i];P.xy=E.xy;U.x=E.z;if(E.w==0.){U.y=0.;U.z=30.;Q.z=0.;P.z*=2.;}else{U.y=.20;U.z=(x<E.z)==(E.w>0.)?11.:44.;Q.z*=.7/max(uSbp,.01);}}Sec s;bool up=x>=(B.x+B.y)*.5;s.p=up?x-B.x:B.y-x;
 float e=sm(0.,24.,min(x-Q.x,Q.y-x)),bE=sm(uSB.x,uSB.y,(A.x+wr(x))*(1.+.7*sm(-55.,-20.,x)*(1.-sm(90.,125.,x)))),ux=(x-U.x)/U.z,ds=x-U.x,sml=uShr*sm(9.,42.,abs(ds)),dr=U.w>1.5?-ds:ds,ml=min(1.1,min(U.w,1.)*(U.w>1.5?.75*sm(115.,180.,dr)-.20*sm(270.,330.,dr):exp(-pow(abs(dr-18.)/26.,2.))+exp(-pow(abs(dr-268.)/30.,2.)))+sml);
 float k=exp(-pow(max(s.p-2.,0.)/((up?P.y:P.x)*(1.-.42*uShr)*(1.-.55*ml)),1.6))*B.w*(1.-.16*ml-.26*sml),bump=.34*A.z*Q.z*exp(-(s.p+1.)*(s.p+1.)/130.)*(1.-k)+.10*Q.z*B.w*exp(-(s.p-3.5)*(s.p-3.5)/22.),hg=U.y*exp(-ux*ux)*(.45*A.z+.55*B.w)*(1.-bE);
 vec4 C=uWC[i];bool sc=C.y>.1&&int(uWF[i].y)==j;float dx=abs(x-C.x),g=1.-sm(C.y*.55,C.y,dx);if(sc)k=max(k,(1.-sm(C.y*.8,C.y*1.7,dx))*C.z);
 float rg=.045*sin(x*1.3+uT*.9)+.035*sin(x*2.9-uT*1.6)+.018*sin(x*5.3+uT*2.2);if(A.y>2.8){float q=2.8/A.y;rg=q*q*rg+(1.-q)*(.030*sin(x*.55+uT*.6)+.018*sin(x*1.1-uT*.9));}s.a=min(1.,B.z*1.7)*(U.w>1.5?min(1.,Q.w*(1.40-.40*sm(55.,110.,dr))):Q.w)*(1.-.60*ml)*clamp(1.-s.p/P.z+rg*sm(P.z*1.05,P.z*.6,s.p),0.,1.);s.b=sm(.45,1.,B.z)*sm(0.,1.,(-s.p-P.w)/(A.y*1.3+2.));if(sc){s.a=max(s.a,clamp(g+rg*g*(1.-g)*4.,0.,1.)*C.w*Q.w);s.b=max(s.b,g*uWF[i].x);}
 if((up?P.y:P.x)<9.)s.a*=sm(1.,-5.,s.p);s.q=mix(-60.,s.p,e);k=mix(bE,k,e);s.a=max(s.a*e,.02*k);s.b=mix(bE,s.b,e);s.H=A.y*(1.+uShr*(.24*sin(x*.075+A.w-1.)+.20*sin(x*.171+A.w*2.-2.)))*(uBs+(1.-uBs)*k+(bump+hg)*e)*(1.-sm(1110.,1210.,x))*(1.-sm(640.,720.,-x));s.st=.06+.94*k;s.tb=uTb[j];return s;}
/* cross-section: arc parameter s (0 = crest, LS = start of the face) to (distance in front of the crest, height) */
vec2 profile(Sec c,float s,float x,bool lip){
 float H=c.H,fw=mix(uSw,H*uFw,c.st),T=H*(1.12+.40*c.a)*(1.+.38*c.tb),th0=.12*H*sm(0.,.15,c.a);vec2 r;
 if(s<0.){float bw=mix(uSw*1.1,H*2.+1.5,c.st);r=vec2(s,H*exp(-s*s/(bw*bw)));}
 else if(lip&&s<LS){float o=LS*.6,e=s<o?s/o:1.-(s-o)/(LS-o),t=e*c.a;vec2 q=vec2(T*t,H*(1.-t*t)+.05*H*c.a*sin(3.1416*min(t*1.6,1.)));
  if(s>=o){vec2 tn=normalize(vec2(T,-2.*H*t));q+=vec2(tn.y,-tn.x)*th0*(1.-.8*e);}r=q;}
 else{float sh=lip?LS:0.;float f=s-sh,t=clamp(f/fw,0.,1.),sw=.5+.5*cos(3.1416*t),br=pow(1.-t,uFx+.5*c.a);
  r=vec2(s-sh*(1.-sm(fw,fw+14.,f)),mix(sw,br,c.st)*(H-th0)-.07*H*c.st*sin(3.1416*clamp((t-.45)/.8,0.,1.)));if(t>=1.)r.y=-.07*H*c.st*sin(3.1416*clamp((f/fw-.45)/.8,0.,1.));}
 if(c.b>.001){float hb=H*uFm*(c.q<0.?exp(c.q/uFl):1.),wb=hb*(1.05+2.1*uMs)+.4;vec2 g;
  if(s<0.)g=vec2(s,hb*exp(-s*s/((14.+hb*6.)*uFb)));else{float t=clamp(s/wb,0.,1.);g=vec2(min(s,wb)*(1.+.22*sin(3.1416*t))+max(s-wb,0.),hb*pow(max(1.-t*t,0.),.5+1.1*uMs));}
  float env=max(sm(-5.,-.5,s),.45*sm(-uFz*.8,-2.,s))*sm(wb+1.2,wb*.7,s);
  float n1=sin(x*1.15+uT*1.7+s*1.3)*sin(s*1.6-uT*3.1+x*.45),n2=sin(x*2.7-uT*2.3+s*.8)*sin(s*3.3-uT*4.7+x*1.2),n3=sin(x*5.1+uT*2.9)*sin(s*6.1-uT*6.+x*2.3);
  float n=.55*n1+.32*n2+.16*n3+.35*sin(x*.37+uT*.6);g+=vec2(.20*hb*n1+.10*hb*n2,.20*hb*n)*env;
  r=mix(r,g,c.b);}
 return r;}
float chop(vec2 w){return uChop*(.045*sin(w.x*.8+uT*1.6+w.y*.3)+.04*sin(w.y*.55-uT*1.2+w.x*.21)+.10*sin(w.y*.13+uT*.55+w.x*.05))+uOn*(.055*sin(w.x*2.1+uT*2.6+w.y*1.3)+.050*sin(w.y*2.4-uT*3.+w.x*.9)+.035*sin(w.x*3.7-w.y*1.9+uT*3.4));}
/* the nearest wave has extra rows for the lip, so its rows are not where they seem to be: everything else (the other waves, the chop) has to be taken at the real place re, otherwise there is a step along the crest */
vec3 surface(float x,float r){float re=r,yf=0.;if(uFoc>=0&&uWA[uFoc].w>-.5){float s=r-uWA[uFoc].x;if(s>-48.&&s<50.){vec2 q=profile(section(uFoc,x),s,x,true);re=r+q.x-s;yf=q.y;}}
 float y=chop(vec2(x,re+wr(x)))*(1.-sm(40.,130.,distance(vec2(x,re+wr(x)),uCam.xz)))+yf,z=re;
 for(int i=0;i<${NW};i++){if(i==uFoc||uWA[i].w<-.5)continue;float s=re-uWA[i].x;if(s<-48.||s>50.)continue;vec2 q=profile(section(i,x),s,x,false);y+=q.y;z+=q.x-s;}
 float zz=z+wr(x);float cd=zz-cst(x);y*=sm(4.,-14.,cd)*(1.-.5*sm(480.,560.,x)*sm(-24.,-6.,cd));return vec3(x,y,zz);}
`;
const pSky = program(`layout(location=0) in vec2 aP;out vec2 vP;void main(){vP=aP;gl_Position=vec4(aP,.99999,1.);}`,
  COMMON + `in vec2 vP;out vec4 o;uniform vec3 uX,uY,uZ;uniform vec2 uTan;
void main(){vec3 d=normalize(uX*vP.x*uTan.x+uY*vP.y*uTan.y-uZ);
 if(uUnder>.5){float up=max(d.y,0.);o=vec4(tone(UW*mix(.75+1.3*up+1.2*pow(up,3.),.38+.04*up,uMurk)),1.);return;}
 vec3 c=skyc(d);float s=max(dot(d,uSun),0.);
 if(d.y>.0){vec2 q=d.xz/(d.y+.16);float a=texture(uB,q*.045+vec2(uT*.0006,0.)).b,b=texture(uB,q*.13+vec2(uT*.0011,.3)).b,f=texture(uB,q*.43+.6).g;
  float cl=smoothstep(.50,.78,a*.62+b*.30+f*.14)*smoothstep(.015,.16,d.y);float th=smoothstep(.55,.95,a*.62+b*.30+f*.14);
  vec3 cc=mix(uHor*1.05+uSunC*.10,uZen*.6+uHor*.42,th*.75)+uSunC*pow(s,5.)*.22;c=mix(c,cc,cl*.82);}
 c+=uSunC*(smoothstep(.99955,.9998,s)*6.+pow(s,900.)*1.2);o=vec4(tone(c),1.);}`);

const pSea = program(COMMON + WAVE_GLSL + `
layout(location=0) in vec2 aG;uniform vec2 uG;out vec3 vW,vN,vX;out vec2 vR;out vec4 vS,vQ;out float vr;
void main(){float x=aG.x+uG.x,r=aG.y+uG.y;vr=r;vec3 p=surface(x,r);vec3 px=surface(x+.12,r)-p,ps=surface(x,r+.05)-p;vec3 n=cross(ps,px);
 float l=length(n);n=l<1e-5?vec3(0.,1.,0.):n/l;vW=p;vN=n;vX=normalize(px);float sh=0.;
 float best=1e9;vS=vec4(60.,60.,0.,0.);vQ=vec4(1.,0.,0.,0.);
 for(int i=0;i<${NW};i++){if(uWA[i].w<-.5)continue;float s=(i==uFoc?r:p.z-wr(x))-uWA[i].x;if(abs(s)<best){best=abs(s);Sec c=section(i,x);vS=vec4(s,c.p,c.a,c.b);vQ=vec4(c.H,c.st,1.,p.y/max(c.H,.3));if(i==uFoc&&s>0.){float fw=mix(uSw,c.H*uFw,c.st);sh=s<LS?s:LS*(1.-sm(fw,fw+14.,s-LS));sh*=1.-c.b;}}}
 if(uFoc>=0){float s=r-uWA[uFoc].x;if(s>=0.&&s<LS){float a=section(uFoc,x).a;if(a<.12){float r0=uWA[uFoc].x+LS+.06;vec3 q0=surface(x,r0),m=normalize(cross(surface(x,r0+.08)-q0,surface(x+.12,r0)-q0));vN=normalize(mix(m,vN,sm(.05,.12,a)));}}}/* no lip yet: use the normal of the face */
 vR=vec2(x,r+wr(x)-sh);/* water keeps its place while the lip rows are inserted */
 gl_Position=uVP*vec4(p,1.);}`,
  COMMON + `in vec3 vW,vN,vX;in vec2 vR;in vec4 vS,vQ;in float vr;out vec4 o;uniform vec4 uSh,uRf[6];uniform float uCalm,uFm,uFz,uOn,uShr,uMs,uFw;uniform sampler2D uRes;uniform vec4 uRg;
const float LS=3.0;
vec2 rip(vec2 p){return texture(uA,p).rg*2.-1.;}
void main(){
 vec3 V=uCam-vW;float dist=length(V);V/=dist;vec3 N=normalize(vN);vec3 X=normalize(vX-N*dot(vX,N)),B=cross(X,N);
 float s=vS.x,p=vS.y,H=vQ.x,a=vS.z*smoothstep(.45,1.1,vQ.x),b=vS.w*smoothstep(.12,.6,H),jmp=step(2.5*fwidth(vr)+1e-3,fwidth(vS.x)),st=vQ.y,hr=clamp(vQ.w,0.,1.);
 if(jmp>.5){s=-60.;a=0.;b=0.;}/* the seam where one wave ends and the next one begins */
 float lod=1./(1.+dist*.022);
 vec2 g=rip(vR*.055+uT*vec2(.010,.016))*.55+rip(vR*vec2(.17,.15)-uT*vec2(.022,-.03))*.42+rip(vR.yx*.47+uT*.05)*.26*lod;
 float fhi=LS+H*max(1.7,uFw*1.05),ff=st*smoothstep(LS-.1,LS+.8,s)*smoothstep(fhi,fhi-min(1.2,fhi*.3),s);float kF=ff*smoothstep(.35,.85,st)*(1.-b);g*=mix(1.,.62,ff)*(.35+.65*lod);
 vec3 n=normalize(N+(X*g.x+B*g.y)*.40*uCalm);
 /* --- foam coverage --- */
 float wb=H*uFm*(1.05+2.1*uMs)+.4,cov=0.,k1=texture(uA,vR*.021+.3).b,k2=texture(uB,vR*vec2(.09,.05)).g;
 float wj=wb+(k1-.5)*2.6+(k2-.5)*1.5;float body=smoothstep(wj+1.4,wj+.2,s)*(s>-1.5?1.:mix(1.,.50+.42*k2,smoothstep(-1.5,-uFz*.55,s))*smoothstep(-uFz*1.25,-uFz*.45,s));
 cov=b*body*1.25;
 cov=max(cov,b*min(.95,.35+.55*uFm)*smoothstep(-30.-uFz*.4,-3.-5.*uFm,s)*step(s,0.)*(.45+.9*k1));                       /* carpet left behind */
 float tip=1.-clamp(abs(s-LS*.6)/(LS*.42),0.,1.);
 float inL=step(0.,s)*step(s,LS);
 float cur;cur=texture(uB,vec2(vR.x*.34,s*.05+uT*.10)).g*.6+texture(uB,vec2(vR.x*.9,s*.10+uT*.17)).g*.4;
 cov=max(cov,inL*(pow(tip,2.2)*1.3+pow(tip,1.1)*.72*smoothstep(.42,.74,cur))*smoothstep(.12,.7,a));                       /* lip edge */
 cov=max(cov,smoothstep(-1.6,-.1,s)*step(s,LS*.35)*smoothstep(.03,.30,a)*(.35+.6*k2));    /* feathering crest */
 float land=exp(-pow((s-LS-H*1.5)/(.42*H+.3),2.))*smoothstep(.72,1.,a)*(1.-b);cov=max(cov,land*1.15);   /* where the lip lands */
 cov=max(cov,ff*(.17+.42*k1*k1+.20*smoothstep(9.,0.,p))*(.55+.45*hr)*(1.-inL)*.92);         /* streaks drawn up the face */
 if(uMs>0.){float n1=texture(uB,vec2(vR.x*.11,vR.y*.05+uT*.10)).g,n2=texture(uA,vec2(vR.x*.031,.61+uT*.006)).b,n3=texture(uB,vec2(vR.x*.33,vR.y*.21+uT*.22)).g;
  float near=exp(-max(p,0.)/16.),low=mix(.93,.42,near)+(n2-.5)*.55+(n1-.5)*.30,spill=smoothstep(low-.05,low+.13,hr)*smoothstep(-2.6,-.4,s)*st*smoothstep(.35,.9,H)*(1.-b);
  cov=max(cov,uMs*spill*(.80+.55*n3+.25*near));cov=max(cov,uMs*ff*smoothstep(low-.42,low,hr)*(.34+.34*n3));}/* strong onshore: the top of the wave tumbles down its own slope as white water, furthest near the curl, with streaks of foam running ahead of it */
 cov=max(cov,.30*smoothstep(.55,.85,k1));                                                    /* old foam */
 if(uOn>0.){float wc=texture(uA,vR*vec2(.030,.052)+uT*vec2(.004,.012)).b*.6+texture(uB,vR*vec2(.06,.13)-uT*vec2(.01,.03)).g*.5;wc+=(texture(uA,vR.yx*vec2(.0041,.0067)+.13).b-.5)*.55+(texture(uB,mat2(.8,-.6,.6,.8)*vR*.017).g-.5)*.30;cov=max(cov,uOn*smoothstep(.66,.84,wc)*1.05*(1.-b));float cr=texture(uA,vec2(vR.x*.013,.37+uT*.004)).b;cov=max(cov,uOn*smoothstep(-5.,-.2,s)*smoothstep(LS+.5+H*.5,LS*.4,s)*smoothstep(.46-.10*uShr,.62,cr)*smoothstep(.35,.9,H)*(.75+.7*k2));cov=max(cov,uOn*smoothstep(.40,.75,k1)*(.34+.16*uShr)*smoothstep(-330.,-150.,vW.z));}/* onshore: white caps, crests crumble */
 {vec2 wob=(texture(uA,vW.xz*.013+uT*.002).rg-.5)*7.;float rs=texture(uRes,(vW.xz+wob-uRg.xy)*uRg.zw).r;float br=texture(uA,vR*.017+.6).b*.65+texture(uB,vR*vec2(.055,.075)).g*.45;cov=max(cov,(1.-.6*kF)*(.17*smoothstep(0.,.12,rs)+.25*rs+.50*pow(rs,6.))*(.45+1.15*br));}/* foam left where waves have broken: closed at first, then lace, then single strings, gone after a minute */
 float dz=vW.z-cst(vW.x),shore=smoothstep(-9.,-.5,dz);if(dz>-34.){float x=vW.x,cv=swL(x)*.55;cov*=mix(1.,.50,smoothstep(-34.,-14.,dz)*(1.-b));cov=max(cov,shore*(.14+.40*k2*k1+.30*smoothstep(.45,.75,k1)));
  for(int j=0;j<2;j++){float ph=fract(uT*.085+float(j)*.5+.10*sin(x*.013+float(j)*2.)+.05*sin(x*.037)),at=-21.*(1.-ph)+cv-2.,q=dz-at,on=smoothstep(.05,.25,ph)*(.55+.45*sin(x*.023+float(j)*3.+floor(uT*.085+float(j)*.5)*2.1));cov=max(cov,on*(smoothstep(.9,.1,q)*smoothstep(-1.6,-.2,q)*1.05+smoothstep(.2,-.8,q)*smoothstep(-7.,-1.,q)*(.30+.55*k1)));}}/* two lines of little waves on their way in, each with a scalloped front and lace behind it */
 vec2 fu=vec2(vR.x,vR.y*.62);float kL=inL*smoothstep(.10,.35,a);/* foam on the face is drawn out, on the lip it runs with it. The pictures are blended, never their coordinates: that made streaks along every swell */
 float lace=texture(uB,vR*.115+g*.012).r*.62+texture(uB,vR*.31+vec2(uT*.006,0.)).r*.38;if(kF>.01)lace=mix(lace,texture(uB,fu*.115+g*.012).r*.62+texture(uB,fu*.31+vec2(uT*.006,0.)).r*.38,kF);if(kL>.01){vec2 fl=vec2(vR.x*1.5,s*.35);lace=mix(lace,texture(uB,fl*.115+g*.012).r*.62+texture(uB,fl*.31).r*.38,kL);}
 float foam=smoothstep(1.04-cov,1.04-cov+.30,lace);foam*=smoothstep(.02,.12,cov);
 float thick=clamp(smoothstep(.75,1.1,cov),0.,1.);foam=max(foam,thick);
 foam*=mix(1.,.65,smoothstep(120.,500.,dist)*(1.-b));
 /* --- water --- */
 vec3 L=uSun;float nv=max(dot(n,V),0.);
 if(uUnder>.5){vec3 dn=-n;float up=clamp(dot(-V,vec3(0.,1.,0.)),0.,1.);float win=smoothstep(.60,.80,up+g.x*.22);
  float glit=pow(max(dot(refract(-V,normalize(dn+vec3(g.x,0.,g.y)*.25),1.33),L),0.),24.);
  vec3 c=mix(UW*(1.15+1.1*texture(uB,vW.xz*vec2(.22,.16)+uT*.02).g*texture(uB,vW.xz*.09-uT*.013).g*2.),vec3(.30,.75,.85),win*.8)+uSunC*glit*.25;float cl=max(b*smoothstep(wb+2.,wb,s)*smoothstep(-9.,-2.,s),foam*.7);
  float pf=texture(uB,vW.xz*.23+vec2(0.,uT*.12)).g+texture(uB,vW.xz*.61-uT*.1).g*.6;c=mix(c,vec3(.62,.86,.92)*(.45+.75*pf),clamp(cl*(.35+.8*pf),0.,1.));c=mix(c,UW*.40,.93*uMurk);
  o=vec4(tone(fog(c,vW)),1.);return;}
 float fr=.02+.98*pow(1.-nv,5.);fr*=mix(.62,.55,ff);fr=min(fr,mix(.42,.62,smoothstep(60.,600.,dist)));fr=max(fr,.40*smoothstep(45.,190.,dist));
 vec3 R=reflect(-V,n);R.y=abs(R.y);vec3 rc=skyc(normalize(R+vec3(0.,.02,0.)));
 float inner=inL*step(LS*.6,s)*smoothstep(.1,.5,a);
 float day=.35+.65*max(L.y,0.);
 float up=.45+.55*max(n.y,0.);
 vec3 body3=uDeep*up;
 float lift=smoothstep(.02,.9,hr)*st;                                                       /* thin, raised water scatters light */
 float back=pow(clamp(dot(normalize(-V.xz),normalize(L.xz))*.5+.5,0.,1.),2.);
 float thin=pow(hr,2.2)*st;
 vec3 scat=uScat*(.09+.46*lift+ .62*thin*back*(.4+.6*max(dot(N,V),0.)));
 scat+=uScat*vec3(1.1,1.05,.8)*inL*smoothstep(.05,.4,a)*(.55+.9*back)*(1.-b);
 scat*=mix(1.,.72,clamp(-p*.09,0.,1.)*(1.-inL)*smoothstep(.6,1.,a));                         /* darker deep in the tube */
 {float w1=texture(uA,fu*vec2(.12,.035)).b,w2=texture(uA,vec2(fu.x*.55+fu.y*.10,fu.y*.11)).a,w3=texture(uB,vec2(fu.x*1.1+fu.y*.2,fu.y*.16)).g;scat*=.62+.45*w1+.38*w2*ff+.24*w3*ff;}                                               /* water drawn up the face */
 vec3 c=(body3+scat)*day*1.18;
 float rk=0.;for(int j=0;j<6;j++){vec4 q=uRf[j];if(q.w==0.)continue;vec2 d=(vW.xz-q.xy)/vec2(q.z,q.z*1.35);float n1=texture(uA,vW.xz*.011+.2).b,n2=texture(uA,vW.xz*.047).b;rk=max(rk,q.w*smoothstep(1.15,.35,length(d)+(n1-.5)*.9+(n2-.5)*.5));}/* rocks below: darker water */
 float shal=smoothstep(-70.,-4.,vW.z);c=mix(c,vec3(.32,.52,.40)*day,shal*.62);{float dq=vW.z-cst(vW.x);c=mix(c,vec3(.62,.60,.42)*day,smoothstep(-20.,0.,dq+3.*(k1-.5)-1.)*.62*(1.-smoothstep(770.,830.,vW.x)));}
 c=mix(c,rc,clamp(fr*(1.-.35*rk),0.,1.));c*=mix(vec3(1.),vec3(.30,.40,.52),min(rk*1.25,1.)*(1.-.75*lift));
 vec3 hv=normalize(L+V);float gl=lod*lod,sp=pow(max(dot(n,hv),0.),mix(90.,420.,lod));c+=uSunC*min(sp,.55)*mix(.5,1.,lod);
 float pt=max(dot(normalize(N+(X*g.x+B*g.y)*1.35),hv),0.);c+=uSunC*pow(pt,900.)*2.4*smoothstep(160.,30.,dist)*smoothstep(2.,14.,dist);
 /* rider's shadow and the darker wet track under the board */
 float sd=length((vW-uSh.xyz)*vec3(1.,.8,1.));c*=1.-uSh.w*.42*smoothstep(1.05,.15,sd);
 /* --- foam lighting --- */
 vec2 pg=rip(vR*vec2(.42,.40)+vec2(0.,uT*.10))+rip(vR*.95-uT*.06)*.8;vec3 fn=normalize(N+(X*pg.x+B*pg.y)*(.35+.55*thick));
 float dl=max(dot(fn,L),0.),wrap=.5+.5*dot(fn,L);float puf=texture(uB,vR*.33+vec2(0.,uT*.03)).g;
 float ao=mix(1.,.62+.62*puf,thick)*mix(1.,.62+.38*smoothstep(0.,.55,hr*1.6),b);
 vec3 fc=(uSunC*(.42*dl+.34*wrap)+mix(uHor,uZen,.35)*.72)*ao;fc+=uScat*.10*(1.-wrap);fc*=mix(vec3(.86,.97,1.),vec3(1.),smoothstep(.3,.9,foam));
 fc*=mix(1.,.72+.50*cur,inL);fc*=1.-uSh.w*.4*smoothstep(1.2,.3,sd);
 c=mix(c,fc,foam*mix(.80,.98,thick));
 o=vec4(tone(fog(c,vW)),1.);}`);

/* solid things: terrain (uTer=1), board, surfer, palms */
const pObj = program(COMMON + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;uniform mat4 uM;out vec3 vW,vN,vL;out vec4 vC;
void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=mat3(uM)*aN;vC=aC;vL=aP;gl_Position=uVP*w;}`,
  COMMON + `in vec3 vW,vN,vL;in vec4 vC;out vec4 o;uniform vec4 uRf[6];uniform float uTer,uShade,uSee;uniform vec3 uPl;uniform sampler2D uAv;uniform vec4 uLy;/* uAv: painted skin and suit of an avatar, uLy: colour of a vest over it */ /* uSee, uPl: how well the part under water shines through the surface, height of the surface = x + y*X + z*Z */

/* paint of your board: cream deck, retro bands sweeping into a deep green nose, dark pin line, sun, tail pad. p = board space, u = -1..1 across */
float ed(float e,float x){float w=fwidth(x)+.0008;return smoothstep(e-w,e+w,x);}
vec3 boardArt(vec3 p,float u,float top,float kind){vec3 cream=vec3(.965,.925,.82),green=vec3(.05,.27,.27),must=vec3(.93,.66,.20),coral=vec3(.86,.33,.20),wine=vec3(.42,.11,.16);
 if(kind>7.5){float a=(1.-top)*.62,b=(u+1.)*.60,c8=(1.-u)*.60,e=-log(exp(-16.*a)+exp(-16.*b)+exp(-16.*c8))/16.,q=e*9.5+.12*sin(top*6.+u*2.);vec3 w=mix(vec3(.80,.60,.34),vec3(.64,.44,.23),smoothstep(.38,.50,fract(q))*(1.-smoothstep(.90,1.,fract(q))));w*=.93+.07*sin(top*130.+u*9.);w=mix(vec3(.66,.80,.72),w,ed(.03,e));return mix(mix(vec3(.60,.76,.70),w,.35),w,ed(.10,top));}/* 8 keel fin: layers of wood, a clear edge of glass, the bead of resin at the board */
 if(kind>6.5){vec2 s=vec2(p.x*3.2,p.z*3.);for(int i=0;i<4;i++){float k=float(i)+1.;s+=vec2(.22*sin(s.y*1.7*k+k*2.1),.20*sin(s.x*2.3*k+k*1.3)+.07*sin(s.y*4.3*k))/k;}float b=s.y*1.15+.35*sin(s.x*1.9);vec3 w=.5+.5*cos(6.2832*(b*.34+vec3(.02,.24,.34)));w=mix(vec3(.05,.27,.34),vec3(.38,.74,.66),w.g);w=mix(w,vec3(.56,.47,.74),smoothstep(.62,.95,.5+.5*sin(b*2.6+1.)));w=mix(w,vec3(.94,.86,.70),smoothstep(.86,.99,.5+.5*sin(b*5.1+s.x*.8)));w=mix(w,vec3(.84,.42,.30),smoothstep(.95,1.,.5+.5*sin(b*3.3+4.))*.8);float ln7=1.-ed(.0042,abs(p.x)),a7=abs(u);if(top<.5)return mix(w,vec3(.20,.13,.10),ln7*.75);vec3 d=mix(vec3(.965,.945,.865),vec3(.70,.47,.20),ln7);float ed7=mix(.80,.74,smoothstep(-.2,.9,p.z));d=mix(d,vec3(.07,.09,.10),ed(ed7,a7)*(1.-ed(ed7+.018,a7)));d=mix(d,w,ed(ed7+.018,a7));return mix(d,w,ed(.80,p.z+.10*a7*a7));}/* 7 fish: swirled resin on the bottom, lapped round the rails onto a cream deck with a dark pin line */
 if(kind>5.5){vec3 c=vec3(.95,.95,.92);if(top<.5)return vec3(.96,.80,.22);c=mix(c,vec3(.96,.78,.16),max(ed(.80,abs(u)),ed(.62,p.z)));c=mix(c,vec3(.10,.42,.55),ed(.52,p.z)*(1.-ed(.585,p.z)));return mix(c,vec3(.80,.80,.76),(1.-ed(.10,abs(fract(p.z*14.)-.5)))*(1.-ed(.62,abs(u)))*(1.-ed(.45,p.z)));}/* 6 beginner: soft board, white and yellow, ribbed deck */
 if(kind>4.5){vec3 dk=vec3(.23,.055,.075),cr=vec3(.97,.90,.72);if(top<.5)return mix(dk,cr,(1.-ed(.005,abs(p.x)))*.6);vec3 w3=mix(vec3(.93,.36,.12),vec3(.97,.66,.20),smoothstep(-.9,.9,p.z));w3=mix(w3,vec3(.36,.18,.10),1.-ed(.005,abs(p.x)));vec2 q=vec2(p.x,p.z-.36);float r=length(q),wv=.010*sin(p.x*62.);w3=mix(w3,cr,(1.-ed(.105,r))*ed(wv,q.y));for(int i=1;i<4;i++){float y=-.030*float(i);w3=mix(w3,i==2?cr:dk,(1.-ed(.0075,abs(q.y-y-wv)))*(1.-ed(.105-.012*float(i),abs(q.x))));}float au5=abs(u);w3=mix(w3,cr,ed(.80,au5)*(1.-ed(.825,au5)));return mix(w3,dk,ed(.825,au5));}/* 5 gun: orange fading to yellow, wine red rails and bottom, cream pin line, a sun over the water */
 vec3 c;float au=abs(u),ln=1.-ed(.0045,abs(p.x));
 if(kind>3.5){c=mix(vec3(.055,.058,.065),vec3(.95,.95,.94),ed(.865,au));if(top>.5)c+=vec3(.05)*smoothstep(.5,-.4,abs(p.x+.07)*9.-1.)*(1.-ed(.86,au));}/* 4 expert: black deck and bottom, white rails */
 else if(kind>2.5){vec3 t=vec3(.46,.76,.78);c=t*mix(1.,.93,1.-ed(.16-.55*abs(p.x),p.z));c=mix(c,vec3(.33,.20,.16),ln);c=mix(c,vec3(.10,.26,.31),ed(.835,au)*(1.-ed(.862,au)));c=mix(c,t*.90,ed(.862,au));}/* 3 intermediate: turquoise, dark pin line, wooden stringer */
 else{c=mix(vec3(.955,.955,.94),vec3(.10,.10,.11),ln);if(top>.5){float d=length(p.xz-vec2(0.,.40));c=mix(c,vec3(.93,.70,.16),1.-ed(.034,d));c=mix(c,vec3(.10,.10,.11),ed(.046,d)*(1.-ed(.052,d)));}c=mix(c,vec3(.93,.70,.16),ed(-.70,p.z)*(1.-ed(-.60,p.z))*ed(.70,u));}/* 2 advanced: white, dark stringer, a little yellow */
 if(top<.5)return c;
 float pad=ed(-.80,p.z)*(1.-ed(-.42,p.z))*(1.-ed(.84,abs(u)))*step(kind,3.4)+(kind>3.5?ed(-.86,p.z)*(1.-ed(-.50,p.z))*(1.-ed(.84,abs(u))):0.);if(kind>2.5&&kind<3.5)pad=0.;float g=max(1.-ed(.10,abs(fract(p.z*20.)-.5)),1.-ed(.05,abs(abs(u)-.30)));return mix(c,mix(vec3(.12,.13,.15),vec3(.20,.21,.24),g),pad);}
void main(){vec3 n=normalize(vN),V=normalize(uCam-vW);if(uTer<.5&&dot(n,V)<0.)n=-n;vec3 cl=vC.rgb;float gloss=vC.a;if(gloss>9.){cl=texture(uAv,vC.gb).rgb;gloss=vC.r>1.5?1.:vC.r>.5&&vC.r<.7?.10:vC.r>.4?.24:.35;/* .6 = loose dry cloth */if(uLy.w>.5&&vC.r>.9&&vC.r<1.1)cl=uLy.rgb*min(1.12,.80+.9*dot(cl,vec3(.33)));}else if(gloss>1.5){cl=boardArt(vec3(vL.xy,vC.b),vC.g*2.-1.,vC.r,gloss);gloss=vC.b>-.80&&vC.b<-.42&&vC.r>.5&&abs(gloss-3.)>.4&&gloss<4.5?.15:1.;}vec3 alb=cl*cl;
 if(uTer>.1&&uTer<.5){float q=texture(uA,vW.xz*.33+vW.y*.21).a,r=texture(uA,vW.xy*.45+vW.z*.31).b,s=texture(uA,vW.zy*1.7+vW.x*.9).a;alb*=.35+.75*q+.55*r+.5*s;float wt=smoothstep(.75,.05,vW.y+.2*sin(uT*.8+vW.x));alb*=mix(1.,.45,wt*(1.-uUnder));alb=mix(alb,vec3(.05,.075,.03)*(.5+s),smoothstep(.45,.1,vW.y)*smoothstep(-.6,.0,vW.y)*.6);gloss=.12+.45*wt;}/* bare rock: stains, wet and green at the water line */if(uTer>.5){if(uUnder<.5&&vW.y<-1.3)discard;float k=texture(uA,vW.xz*.035).b,f=texture(uA,vW.xz*.21).a;float sl=1.-n.y;
  vec3 sand=mix(vec3(.63,.475,.295),vec3(.78,.625,.41),k)*(.88+.24*f),grass=mix(vec3(.030,.065,.018),vec3(.085,.13,.036),k)*(.7+.6*f),rock=mix(vec3(.075,.060,.050),vec3(.20,.155,.12),f);
  alb=mix(sand,grass,smoothstep(3.6,5.4,vW.y+k*2.-1.));alb=mix(alb,rock,smoothstep(.30,.48,sl)*smoothstep(1.,5.,vW.y));{float pr=max((1.-smoothstep(-455.,-405.,vW.x))*(1.-smoothstep(-34.,-14.,vW.z+14.*k)),(1.-smoothstep(-370.,-345.,vW.x+16.*k))*(1.-smoothstep(-1.3,-.7,vW.y+.3*k)));alb=mix(alb,rock*mix(.75,1.25,f),pr*(1.-smoothstep(9.,14.,vW.y)*(1.-smoothstep(.2,.4,sl))));float px=smoothstep(500.,570.,vW.x),cd=vW.z-cst(vW.x);alb=mix(alb,vec3(.085,.082,.080)*mix(.35,1.6,f)*(.6+.8*k),smoothstep(775.,835.,vW.x+20.*k)*(1.-smoothstep(20.,28.,cd+12.*k-6.)));float bu=px*smoothstep(20.,34.,cd+14.*f)*smoothstep(.40,.56,k*.6+f*.45);alb=mix(alb,vec3(.018,.034,.012)*(.6+.9*f),bu*.8);}for(int j=0;j<6;j++){vec4 q=uRf[j];if(q.w>0.)alb=mix(alb,rock*.8,step(vW.y,-1.)*smoothstep(1.1,.6,length((vW.xz-q.xy)/vec2(q.z,q.z*1.35))+(k-.5)*.6));}
  float wet=smoothstep(1.0,.15,vW.y+.25*sin(uT*.8)),bch=(1.-smoothstep(480.,540.,vW.x))*smoothstep(-300.,-262.,vW.x)*smoothstep(-.4,-.02,vW.y)*smoothstep(1.6,1.2,vW.y);alb*=mix(1.,.52,wet*step(-1.,vW.y)*(1.-bch));gloss=wet*.5*(1.-bch);
  if(uUnder<.5){float dm=texture(uB,vW.xz*.55).g*.6+texture(uA,vW.xz*1.3).a*.4,dry=smoothstep(.40,.75,vW.y)*(1.-smoothstep(3.4,4.6,vW.y));alb*=1.+dry*(.42*(dm-.5));}/* trodden dry sand */
  if(bch>.01){float x=vW.x,t=uT,d=vW.y/.055,n1=texture(uB,vW.xz*vec2(.23,.19)).g,n2=texture(uA,vW.xz*.41+vec2(0.,t*.01)).b,e=swE(x,t)+(n1-.5)*1.1,m=swM(x)+(n1-.5)*.9;
   float damp1=smoothstep(m+2.2,m-.2,d),film=smoothstep(e+.10,e-.12,d);vec3 a=alb*mix(1.,.66,damp1)*mix(1.,.66,smoothstep(m*.95,m*.35,d));a*=1.-.10*damp1*smoothstep(.45,.75,texture(uB,vec2(x*.9,vW.z*.05)).g);
   float dep=smoothstep(0.,7.,e-d);a=mix(a,mix(vec3(.66,.55,.36),vec3(.50,.60,.46),dep),film*(.35+.40*dep));
   float lc=texture(uB,vW.xz*.23+vec2(0.,-t*.02)).r*.6+texture(uB,vW.xz*.62).r*.4,rim=smoothstep(.75,.05,e-d)*film,bd=smoothstep(5.2,.4,e-d)*film,fo=max(rim*.92,smoothstep(1.02-.62*bd,1.18-.62*bd,lc+.22*n2)*film*(.55+.45*bd));
   float ln=smoothstep(.16,.02,abs(d-m*(.86+.05*n2)))*(1.-film)*.10;/* the fine line that the last wave left */a=mix(a,vec3(.90,.90,.87),clamp(fo+ln,0.,1.));alb=mix(alb,a,bch);gloss=mix(gloss,max(film*(1.-fo)*.55,.36*smoothstep(m,m*.4,d)),bch);}
  if(uUnder>.5||vW.y<0.){float ca=texture(uB,vW.xz*.16+uT*.03).r*texture(uB,vW.xz*.13-uT*.025).r;alb*=.75+1.1*pow(ca,2.);}}
 float d=max(dot(n,uSun),0.),h=.5+.5*n.y;float skn=(uTer<.5?1.:0.)*step(.34,gloss)*step(gloss,.36);float dw=max((dot(n,uSun)+.35)/1.35,0.);vec3 amb=mix(uScat*.35+vec3(.10,.09,.08),mix(uHor,uZen,.5),h)*.62;
 vec3 c=alb*(uSunC*mix(vec3(d*1.05),vec3(mix(d,dw,.75),mix(d,dw,.35),d),skn)+amb)*uShade;vec3 hv=normalize(uSun+V);
 c+=uSunC*gloss*(pow(max(dot(n,hv),0.),46.)*.55)+gloss*skyc(reflect(-V,n))*(.03+.45*pow(1.-max(dot(n,V),0.),4.));
 c+=(uTer<.5?1.:0.)*uSunC*.10*pow(1.-max(dot(n,V),0.),3.)*max(dot(-V,uSun),0.);
 float sd=uPl.x+uPl.y*vW.x+uPl.z*vW.z-vW.y,se=0.;if(uSee>0.&&uTer<.5&&sd>0.){float pl=sd*(1.+.35/max(normalize(uCam-vW).y,.18));float bo=step(.44,gloss)*step(gloss,.46);se=uSee*exp(-pl*(uShade<.1?.42:mix(1.45,.55,bo)));c=mix(c*mix(1.,.30,bo),mix(uScat*.55+uDeep*.8,uDeep*.8+uScat*.08,bo),(.30+.45*(1.-exp(-pl*.6)))*min(1.,uSee*1.1)*step(.1,uShade));}o=vec4(tone(fog(c,vW)),se);}`);

/* spray, mist, bubbles: camera-facing instanced quads */
const pPuff = program(COMMON + `layout(location=0) in vec2 aQ;layout(location=1) in vec4 aP;layout(location=2) in vec4 aD;/* pos,size | alpha,kind,seed,stretch */
uniform vec3 uX,uY;out vec2 vQ;out vec4 vD;out vec3 vW;void main(){bool fly=aD.y>3.5;/* 4 + n = a flying drop, drawn n times longer along its way */float an=fly?aD.w:aD.z*6.28+aD.w,c=cos(an),s=sin(an);vec2 q=mat2(c,s,-s,c)*(fly?aQ*vec2(aD.y-3.,1.):aQ);vQ=aQ;vD=aD;if(fly)vD.y=1.;vec3 w=aP.xyz+(uX*q.x+uY*q.y)*aP.w;vW=w;gl_Position=uVP*vec4(w,1.);}`,
  COMMON + `in vec2 vQ;in vec4 vD;in vec3 vW;out vec4 o;
void main(){float r=length(vQ);if(r>1.)discard;float al;vec3 c;vec3 lit=uSunC*.50+mix(uHor,uZen,.35)*.62;
 if(vD.y<.5){float n=texture(uB,vQ*.17+vD.z*vec2(3.1,7.7)).g*.62+texture(uB,vQ*.42+vD.z*5.).g*.38;al=smoothstep(.26,.74,n+.42*(1.-r)-.16)*(1.-smoothstep(.35,1.,r));c=lit*(.80+.42*n+.10*vQ.y);}
 else if(vD.y<1.5){al=smoothstep(1.,.2,r);c=lit*1.12;}
 else if(vD.y>2.5){float n=texture(uB,vQ*.2+vD.z*vec2(3.1,7.7)).g;al=smoothstep(.2,.8,n+.4*(1.-r)-.1)*(1.-smoothstep(.3,1.,r));c=vec3(.50,.40,.27)*(.7+.6*n);}
 else{al=smoothstep(.55,.95,r)*(1.-smoothstep(.93,1.,r))+.18;c=vec3(.55,.85,.92);}
 if(uUnder>.5&&vD.y<.5)al*=.42;al*=vD.x*smoothstep(.5,2.2,length(vW-uCam));if(al<.004)discard;o=vec4(tone(fog(c,vW)),al);}`);
/* foam track behind the board */
const pTrail = program(COMMON + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aU;out vec3 vU,vW;void main(){vU=aU;vW=aP;gl_Position=uVP*vec4(aP,1.);gl_Position.z-=.0006*gl_Position.w;}`,
  COMMON + `in vec3 vU,vW;out vec4 o;void main(){float e=1.-abs(vU.x);float l=texture(uB,vec2(vU.x*.10,vU.y*.13)).r*.6+texture(uB,vec2(vU.x*.3,vU.y*.4)).r*.4;
 float al=smoothstep(1.-vU.z*1.05,1.35-vU.z*1.05,l*.75+.25*e)*smoothstep(0.,.25,e)*.92;if(al<.01)discard;o=vec4(tone(fog(uSunC*.45+mix(uHor,uZen,.4)*.55,vW)),al);}`);
