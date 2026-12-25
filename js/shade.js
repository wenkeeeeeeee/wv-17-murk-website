// every look in the room. Units: x right, y away, z up; the speaker is OS times its own units and stands at uO.
export const OS = 1.3;
const ROOM = `
#define PI 3.14159265
const float OS=${OS.toFixed(2)};
uniform vec3 uEye,uO,uBase,uWave,uGlow,uInner,uLift;uniform float uWaveR,uUp,uGlowE,uAura,uAmb,uPx;uniform sampler2D uRoom,uRing;
uniform vec4 uLP[9],uLX[9],uLY[9];uniform vec3 uLC[9];
vec3 enc(vec3 c){c=max(c,0.);return c/(1.+max(c.r,max(c.g,c.b)));}
vec3 dec(vec3 c){return c/max(2e-3,1.-max(c.r,max(c.g,c.b)));}
float level(){return .10+.90*uUp;}
vec3 haze(){return vec3(.62,.66,.72)*uAmb*(.22+.78*uUp);}
vec3 paint(vec3 p){return mix(uBase,uWave,clamp((uWaveR-length(p-uO)+.9)/1.05,0.,1.));}
// the floor runs away, curves up and becomes the backdrop; s is how far along it a spot lies
vec3 wall(vec3 p,float s,float dark){
  vec3 key=texture(uRoom,vec2((p.x+14.)/28.,(s+12.)/46.)).rgb*level()/PI;float r=length(p-uO)/8.;
  return paint(p)*(key*dark+haze()*mix(1.,dark,.7)+uGlow*uAura*texture(uRing,vec2(r,.5)).r/PI*mix(1.,dark,.55));
}
vec3 far(vec3 o,vec3 d){
  if(d.z<-.002){vec3 p=o-d*(o.z/d.z);if(p.y<9.)return wall(p,p.y,1.);}
  if(d.y>.02){vec3 p=o+d*((17.-o.y)/d.y);float s=p.z<9.?9.+max(p.z,0.)*1.571:23.14+p.z-9.;return wall(p,s,1.);}
  return haze();
}
float pane(float x,float h,float b){return smoothstep(h+b,h-b,abs(x))*min(1.,h/b);}
vec3 lamps(vec3 c,vec3 o,vec3 d,float rough){
  for(int i=0;i<9;i++){vec3 n=cross(uLX[i].xyz,uLY[i].xyz);float k=dot(d,n);if(k<.02)continue;float t=dot(uLP[i].xyz-o,n)/k;if(t<0.)continue;
    vec3 q=o+d*t-uLP[i].xyz;float b=.02+rough*t;float a=pane(dot(q,uLX[i].xyz),uLX[i].w,b)*pane(dot(q,uLY[i].xyz),uLY[i].w,b);c=mix(c,uLC[i]*mix(level(),1.,uLP[i].w),a);}
  return c;
}
vec3 env2(vec3 o,vec3 d,float rough,float self){
  vec3 c=far(o,d)*self,l=(o-uO)/OS;float a=dot(d.xy,d.xy),b=dot(l.xy,d.xy),k=dot(l.xy,l.xy)-.93;
  if(k>0.&&b<0.){float e=b*b-a*k;if(e>0.){float z=l.z+d.z*(-b-sqrt(e))/a;c=mix(c,z<.40&&z>.13?uInner*.42:vec3(.012),smoothstep(.03,.07,z)*(1.-smoothstep(.45,.49,z)));}}
  return lamps(c,o,d,rough);
}
vec3 env(vec3 o,vec3 d,float rough){return env2(o,d,rough,1.);}
float fres(float c,float f0){return f0+(1.-f0)*pow(clamp(1.-c,0.,1.),5.);}
// the stepped well with its seven rings of light, in speaker units
vec3 tread(float r,int k,float w,float z){
  float R=.796-.095*float(k),e=abs(r-R),h=.0056+w,line=(1.-smoothstep(h*.55,h*1.45,e))*.0056/h;
  z=1.-abs(z);z*=z;return uGlow*uGlowE*(line+(.0026/(e+.016)+.022)*mix(.10,1.,z))+haze()*.35+vec3(.10)*level();
}
vec3 dish(float r,float w){float e=abs(r-.222),h=.011+w;return uGlow*uGlowE*((1.-smoothstep(h*.55,h*1.45,e))*.011/h+.0040/(e+.03))+vec3(.03);}
vec4 bowl(vec3 o,vec3 d,float w){
  if(d.z>-.004)return vec4(0);
  float t=(o.z-.477)/-d.z,r=length((o+d*t).xy);if(t>0.&&r>.80)return r<.99?vec4(vec3(.03)+uGlow*uGlowE*.010,1):vec4(0);
  w+=.0056*.55*min(6.,length(d.xy)/-d.z);
  float m=2.375,u0=(o.z-.46)*m+.80,u1=d.z*m,a=dot(d.xy,d.xy)-u1*u1,b=dot(o.xy,d.xy)-u0*u1,c=dot(o.xy,o.xy)-u0*u0,q=b*b-a*c;
  if(q>0.&&abs(a)>1e-5){q=sqrt(q);float x=(-b-q)/a,y=(-b+q)/a;t=min(x,y);if(t<.0||u0+u1*t<.0)t=max(x,y);r=u0+u1*t;if(t>0.&&r>.23&&r<=.81)return vec4(tread(r,int(clamp(floor((.800-r)/.095),0.,5.)),w,d.z),1);}
  r=length((o+d*((.215-o.z)/d.z)).xy);return vec4(dish(min(r,.3),w),1);
}`;

// ------------------------------------------------------------ the liquid: letters and the ball under the glass share one skin
export const SKIN_V = `
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in uvec3 aI;
uniform mat4 uCam;uniform vec3 uAt;uniform vec4 uTurn;uniform float uR,uFront,uFlat,uSwell,uBig;uniform sampler2D uSeed,uDir,uTall;uniform vec3 uO2;uniform float uEcho[64];
out vec3 vP,vN,vM;out float vDry;
void main(){
  vec3 p=aP*uR,n=normalize(aN),g=vec3(0),S=vec3(0);float top=0.;
  for(int i=0;i<3;i++){ivec2 a=ivec2(int(aI[i]),0);vec4 s=texelFetch(uSeed,a,0);vec3 q=p-s.xyz;float D=length(q),R=s.w*.86,x=clamp(1.-D/R,0.,1.),h=texelFetch(uTall,a,0).r,b=h*(pow(x,2.2)*.84+.16*x);
    if(b>top){top=b;g=-h*(1.848*pow(x,1.2)+.16)/R*q/max(D,1e-4);S=texelFetch(uDir,a,0).xyz*.7+n*.3;}}
  vec3 m=n;
  if(uFlat>.5){float d=max(0.,length(p.xy-uO2.xy)-1.019),a=clamp((uFront-d)/1.768,0.,6.),s=clamp(1.-exp(-a*3.2)*cos(a*4.2),0.,1.3),k=.012+.988*min(s,1.2);
    float e=uEcho[int(clamp(d*4.2857,0.,63.))];
    p+=S*top+n*(.030*(s-.6)+.020*e*s);n=n*(1.+dot(S,g))-g*dot(S,n);p.z=p.z*k+.004;n=normalize(vec3(n.xy*k,n.z));m=normalize(vec3(m.xy*k,m.z));vDry=1.-clamp(s/.35,0.,1.);}
  else{p+=S*top;n=normalize(n*(1.+dot(S,g))-g*dot(S,n));vec3 c=vec3(0,0,uO2.z);p=c+(p-c)*uBig;vDry=0.;p+=uAt;}
  vP=p;vN=n;vM=m;gl_Position=uCam*vec4(p,1);
}`;
export const INK_F = ROOM + `
in vec3 vP,vN,vM;in float vDry;out vec4 o;uniform float uIn;
void main(){
  vec3 v=normalize(uEye-vP),n=normalize(vN),m=normalize(vM);float c=dot(n,v);if(c<0.){n=normalize(n-v*c*1.02);c=.01;}
  vec3 r=reflect(-v,n);float shut=smoothstep(-.30,.42,dot(r,m));
  float lit=1.+min(vDry,0.);vec3 e=env2(vP,r,.05,.36*lit*lit);
  if(uIn>.5){vec3 l=(vP-uO)/OS;vec4 b=bowl(l-vec3(0,0,uLift.x),r,.02);e=mix(e,b.rgb,b.a);}
  float F=fres(c,.067);
  vec3 k=e*F*mix(shut,1.,.12);k=min(k,vec3(9.));
  o=vec4(enc(mix(k+vec3(.0015),vec3(.0022,.002,.003)+paint(vP)*.004,max(vDry,0.))),1);
}`;
// the arms: tubes along a path, fat where they start and where they land
export const ARM_V = `
layout(location=0)in vec2 aX;uniform mat4 uCam;uniform sampler2D uPath;uniform float uRow,uLong,uGrow,uTime,uBeat,uFat;uniform vec2 uRad;uniform vec3 uAt;out vec3 vP,vN,vM;out float vDry;
vec3 way(float l){float f=clamp(l,0.,1.)*127.;int i=int(min(f,126.));return mix(texelFetch(uPath,ivec2(i,int(uRow)),0).xyz,texelFetch(uPath,ivec2(i+1,int(uRow)),0).xyz,f-float(i));}
float rad(float x){float e=.16*uRad.y/.13/max(.35,uGrow),t=clamp((x-(1.-e))/e,0.,1.);
  return mix(uRad.x,uRad.y,x)*(.50+.62*pow(clamp(1.-x*2.4,0.,1.),1.5)+.22*pow(clamp(x*2.-1.,0.,1.),1.6))*(1.+.20*sin(x*9.-uTime*12.566+uRow*1.7)*sin(PI_*x))*(1.+.22*uBeat)*sqrt(max(0.,1.-t*t))*uFat;}
void main(){float x=aX.x,h=.012;vec3 c=way(x*uGrow),T=normalize(way(min(1.,(x+h)*uGrow))-way(max(0.,(x-h)*uGrow))),s=normalize(cross(T,vec3(0,0,1))),u=cross(s,T);
  vec3 a=s*cos(aX.y)+u*sin(aX.y);float r=rad(x),dr=(rad(min(1.,x+h))-rad(max(0.,x-h)))/(2.*h*uGrow*uLong);
  vP=c+a*r+uAt*(1.-x);vN=normalize(a-T*dr);vM=a;vDry=-1.+smoothstep(.05,.42,x)*.9;gl_Position=uCam*vec4(vP,1);}`.replace('PI_', '3.14159265');
export const DROP_V = `
layout(location=0)in vec3 aP;layout(location=1)in vec3 iP;layout(location=2)in vec4 iS;uniform mat4 uCam;out vec3 vP,vN,vM;out float vDry;
void main(){float c=cos(iS.w),s=sin(iS.w);mat2 m=mat2(c,s,-s,c);vec3 p=aP*iS.xyz,n=aP/max(iS.xyz,vec3(1e-4));p.xy=m*p.xy;n.xy=m*n.xy;vP=p+iP;vN=normalize(n);vM=vN;vDry=0.;gl_Position=uCam*vec4(vP,1);}`;

// ------------------------------------------------------------ the floor
export const FLOOR_V = `layout(location=0)in vec4 aP;uniform mat4 uCam;out vec3 vP;out float vS;void main(){vP=aP.xyz;vS=aP.w;gl_Position=uCam*vec4(vP,1);}`;
export const FLOOR_F = ROOM + `
in vec3 vP;in float vS;out vec4 o;uniform sampler2D uSdf,uMirror;uniform vec4 uBox;uniform vec2 uRes;uniform float uFront;
float sdf(vec2 p){vec2 u=(p-uBox.xy)/uBox.zw;u.y=1.-u.y;vec2 q=clamp(u,0.,1.);return texture(uSdf,q).r*2.-.5+length((u-q)*uBox.zw);}
void main(){
  float d=max(0.,length(vP.xy-uO.xy)-1.019),a=clamp((uFront-d)/1.768,0.,6.),s=clamp(1.-exp(-a*3.2)*cos(a*4.2),0.,1.1);
  float dark=1.;if(vS<8.){if(s>.01){float w=sdf(vP.xy+vec2(-.26,.30)),c=sdf(vP.xy);dark-=s*(.42*(1.-smoothstep(-.15,.62,w))+.40*(1.-smoothstep(-.02,.26,c)));}
    float b=length(vP.xy-uO.xy-vec2(.34,-.38));dark*=mix(.62,1.,smoothstep(.75,1.95,b));b=length(vP.xy-uO.xy);dark*=mix(.5,1.,smoothstep(1.15,1.5,b));}
  vec3 c=wall(vP,vS,dark),v=normalize(uEye-vP);
  if(vS<8.){float F=fres(max(v.z,.0),.035)*.80;c=c*(1.-F)+dec(texture(uMirror,gl_FragCoord.xy/uRes).rgb)*F;}
  o=vec4(enc(c),1);
}`;

// ------------------------------------------------------------ the speaker's body
export const BODY_V = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aM;uniform mat4 uCam;uniform vec3 uO,uGrp[4];out vec3 vP,vN,vL;flat out float vM;
void main(){vec3 l=aP+uGrp[int(aM.y)];vL=aP;vN=aN;vM=aM.x;vP=uO+l*${OS.toFixed(2)};gl_Position=uCam*vec4(vP,1);}`;
export const BODY_F = ROOM + `
in vec3 vP,vN,vL;flat in float vM;out vec4 o;uniform float uPick;uniform float uUpper;
void main(){
  if(uUpper>.5&&vP.z<.002)discard;
  vec3 v=normalize(uEye-vP),n=normalize(vN),g=cross(dFdx(vP),dFdy(vP));g*=sign(dot(g,v));if(dot(n,g)<0.)n=-n;float c=dot(n,v);if(c<0.){n=normalize(n-v*c*1.02);c=.01;}
  vec3 r=reflect(-v,n),k;float R=length(vL.xy);vec2 e=vL.xy/max(R,1e-3);int m=int(vM+.5);float w=uPx*length(uEye-vP)/OS*.6;
  if(m==4)k=uGlow*uGlowE;
  else if(m==5)k=uInner;
  else if(m==1){float in_=smoothstep(-.15,.55,-dot(r.xy,e));float s=vL.z;k=.74*mix(env(vP,r,.12),uInner*.85,in_)+uInner*.05*smoothstep(.98,.93,R);k*=mix(.55,1.,smoothstep(.10,.20,s));}
  else if(m==7)k=.92*env(vP,r,.015);
  else if(m==2){k=.92*env(vP,r,.015);if(R<.93&&vL.z>.44&&vL.z<.6)k+=uGlow*uGlowE*.022*smoothstep(.93,.80,R);if(R<.24)k=.8*mix(k,dish(R,w),.5);if(vL.z<.16)k+=uInner*.10;}
  else if(m==3){float f=(.800-R)/.095;int i=int(clamp(floor(f),0.,5.));k=R<.232?dish(R,w):tread(R,i,w,v.z);if(abs(n.z)<.5)k=uGlow*uGlowE*.10;k+=.10*env(vP,r,.25);}
  else if(m==6)k=vec3(.95,.45,.22)*(env(vP,r,.18)+uInner*.10);
  else k=env(vP,r,.22)*fres(c,.045)+uInner*.004;
  if(m==2||m==7)k=min(k,vec3(7.));
  o=vec4(enc(min(k,vec3(40.))),1);
}`;

// ------------------------------------------------------------ the thick glass dome: each ray bends in, bounces about and bends out
export const DOME_V = `layout(location=0)in vec3 aP;uniform mat4 uCam;uniform vec3 uO,uLift;out vec3 vP;void main(){vP=uO+(aP+vec3(0,0,uLift.z))*${OS.toFixed(2)};gl_Position=uCam*vec4(vP,1);}`;
export const DOME_F = ROOM + `
in vec3 vP;out vec4 o;uniform float uTwice;uniform sampler2D uScene,uLiquid;uniform mat4 uCam;uniform float uCoreZ;
const vec2 A=vec2(.850,1.),B=vec2(.818,.965);
float g(vec3 p,vec2 s){return pow(pow(length(p.xy)/s.x,2.5)+pow(abs(p.z)/s.y,2.5),.4);}
vec4 gg(vec3 p,vec2 s){float r=length(p.xy),a=r/s.x,b=abs(p.z)/s.y,a5=a*sqrt(a),b5=b*sqrt(b);return vec4(vec3(p.xy/max(r,1e-4)*a5/s.x,sign(p.z)*b5/s.y)*2.5,a5*a+b5*b-1.);}
vec3 gn(vec3 p,vec2 s){return normalize(gg(p,s).xyz);}
// start on the slightly larger egg round the shape, then three exact steps
vec3 egg(vec3 p,vec3 d,vec2 s){vec3 k=1./s.xxy,q=p*k,e=d*k;float a=dot(e,e),b=dot(q,e);return vec3(a,b,b*b-a*(dot(q,q)-1.1488));}
float leave(vec3 p,vec3 d,vec2 s){vec3 q=egg(p,d,s);float t=(sqrt(max(q.z,0.))-q.y)/q.x;for(int i=0;i<3;i++){vec4 k=gg(p+d*t,s);t-=k.w/max(dot(k.xyz,d),.08);}return max(t,0.);}
float enter(vec3 p,vec3 d,vec2 s){vec3 q=egg(p,d,s);if(q.z<0.)return -1.;float t=max(0.,(-q.y-sqrt(q.z))/q.x);for(int i=0;i<4;i++){vec4 g=gg(p+d*t,s);float k=dot(g.xyz,d);if(k>-.03)return -1.;t-=g.w/k;}return t>2.?-1.:t;}
vec3 out_(vec3 l){return uO+(l+vec3(0,0,.474+uLift.z))*OS;}
vec4 at(sampler2D t,vec3 w){vec4 q=uCam*vec4(w,1);return textureLod(t,clamp(q.xy/q.w*.5+.5,.001,.999),0.);}
vec3 behind(vec3 l,vec3 d){vec3 w=out_(l);if(d.y<-.25&&d.z>-.05)return env(w,d,.0);vec3 c=dec(at(uScene,d.z<-.02?w-d*(w.z/d.z):w+d*30.).rgb);return lamps(c,w,d,.0);}
vec3 well(vec3 l){return l+vec3(0,0,.474+uLift.z-uLift.x);}
vec3 cavity(vec3 p,vec3 d,float w){
  vec3 k=vec3(0,0,uCoreZ-.474-uLift.z);float t=max(0.,dot(k-p,d));vec4 L=at(uLiquid,out_(p+d*t));
  vec3 c=vec3(0);float T=1.;
  for(int b=0;b<4;b++){
    vec3 q=p+d*leave(p,d,B),n=gn(q,B);float F=min(.94,fres(max(dot(d,n),0.),.035)*1.85);
    if(q.z<=.004){F=0.;vec4 e=bowl(well(p),d,w);if(e.a>.5){c+=T*e.rgb;break;}}
    c+=T*(1.-F)*behind(q,d);T*=F;if(T<.02)break;d=reflect(d,-n);p=q+d*.002;w=w*2.5+.002;
  }
  return mix(c,dec(L.rgb/max(L.a,1e-3)),L.a*step(.001,L.a));
}
vec3 look(vec3 l,vec3 d){
  float w=uPx*length(uEye-vP)/OS*.7;vec3 n=gn(l,A);float F=fres(-dot(d,n),.035);vec3 c=lamps(far(vP,reflect(d,n)),vP,reflect(d,n),.0)*F;
  vec3 e=refract(d,n,1./1.46),p=l+e*.004,to_=e;float T=1.-F,K=0.;int where=0;       // first follow the ray through the glass, then look once at where it came out
  for(int b=0;b<5;b++){
    float ti=enter(p,e,B),to=leave(p,e,A),tb=e.z<0.?-p.z/e.z:9.;int h=ti>=0.&&ti<to&&ti<tb?1:to<tb?2:3;p+=e*(h==1?ti:h==2?to:tb);
    if(h==3){c+=T*(uGlow*uGlowE*.035);p.z=.002;e.z=abs(e.z);T*=.72;continue;}
    n=h==1?gn(p,B):-gn(p,A);vec3 q=refract(e,n,1.46);if(dot(q,q)<.1){e=reflect(e,n);p+=e*.004;continue;}
    K=h==1?T*(1.-fres(-dot(e,n),.035)):T;T=0.;to_=q;where=h;break;
  }
  if(where==1)c+=K*cavity(p,to_,w);else if(where==2)c+=K*behind(p,to_);
  return c+T*uGlow*uGlowE*.02;
}
void main(){
  vec3 l=(vP-uO)/OS-vec3(0,0,.474+uLift.z);vec3 d=normalize(vP-uEye);
  vec3 dx=dFdx(l)*.25,dy=dFdy(l)*.25,k=vec3(0);int N=uTwice>.5?2:1;
  for(int i=0;i<N;i++){vec3 a=l+(dx+dy*.6)*(N==1?0.:float(1-2*i));a/=max(1.,g(a,A));k+=min(look(a,d),vec3(24.));}
  o=vec4(enc(k/float(N)),1);
}`;

// ------------------------------------------------------------ after the picture is drawn
export const FULL_V = `out vec2 vU;void main(){vU=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(vU*2.-1.,0,1);}`;
const PIC = `in vec2 vU;out vec4 o;uniform sampler2D uTex;uniform vec2 uStep;vec3 dec(vec3 c){return c/max(2e-3,1.-max(c.r,max(c.g,c.b)));}vec3 enc(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}`;
export const BLUR_F = PIC + `void main(){vec4 s=texture(uTex,vU)*.204;s+=(texture(uTex,vU+uStep*1.41)+texture(uTex,vU-uStep*1.41))*.304;s+=(texture(uTex,vU+uStep*3.29)+texture(uTex,vU-uStep*3.29))*.094;o=s;}`;
export const DOWN_F = PIC + `uniform float uCut;void main(){vec3 s=vec3(0);for(int i=0;i<4;i++){vec2 q=vec2(i&1,i>>1)*2.-1.;vec3 c=texture(uTex,vU+q*uStep).rgb;if(uCut>0.){c=min(dec(c),vec3(12.));float m=max(c.r,max(c.g,c.b));c*=max(0.,m-uCut)/max(m,1e-3);}s+=c;}o=vec4(s*.25,1);}`;
export const UP_F = PIC + `uniform sampler2D uAdd;uniform float uMix;void main(){vec3 s=vec3(0);for(int i=0;i<4;i++)s+=texture(uTex,vU+(vec2(i&1,i>>1)*2.-1.)*uStep).rgb*.25;o=vec4(s*uMix+texture(uAdd,vU).rgb,1);}`;
export const SHOW_F = PIC + `uniform sampler2D uBloom;uniform float uSoft,uSeedT;
vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b)),f=x<.08?x-6.25*x*x:.04;c-=f;float p=max(c.r,max(c.g,c.b)),s=.76;if(p<s)return c;float d=1.-s,q=1.-d*d/(p+d-s);c*=q/p;return mix(c,vec3(q),1.-1./(.15*(p-q)+1.));}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=dec(texture(uTex,vU).rgb)+texture(uBloom,vU).rgb*uSoft;c=neutral(c);c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));o=vec4(c+(hash(gl_FragCoord.xy+uSeedT)-.5)/160.,1);}`;
