// Sculpts the god statues in statues/ as signed distance fields and renders them to transparent WebP.
// Only needed to change the art: node tools/sculpt-statues.cjs [outDir] [name ...]   (Playwright + Chrome)
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const GODS=['hermes','nike','ares','athena','apollo','artemis','hephaestus','demeter','asclepius','poseidon','heracles','zeus'];
const FRAG=`#version 300 es
precision highp float; precision highp int; out vec4 O; uniform vec2 R; uniform vec2 J; uniform float YAW;
int M=0; // 0 marble, 1 gold
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float ell(vec3 p,vec3 c,vec3 r){p-=c;float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-4);}
float sph(vec3 p,vec3 c,float r){return length(p-c)-r;}
float cap(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(r1,r2,h);}
float box(vec3 p,vec3 c,vec3 b,float r){vec3 q=abs(p-c)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cyl(vec3 p,float y0,float y1,float r,float e){vec2 d=vec2(length(p.xz)-r+e,abs(p.y-(y0+y1)*.5)-(y1-y0)*.5+e);return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
float tor(vec3 p,float r,float t){return length(vec2(length(p.xz)-r,p.y))-t;}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);float a=0.;for(int k=0;k<8;k++){vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1);vec3 w=mix(1.-f,f,o);a+=w.x*w.y*w.z*h3(i+o).x;}return a;}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}
// ringlets: every cell is one coiled lock
float curls(vec3 p,float f){vec3 q=p*f,i=floor(q);float m=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 c=i+vec3(x,y,z);m=min(m,length(q-c-.18-.64*h3(c)));}
 m=min(m,1.);return (1.-m*m)*.8+.16*cos(m*17.);}
// combed waves falling from the crown
float waves(vec3 p,float n,float w){float a=atan(p.x,p.z);float s=sin(a*n+sin(p.y*w)*1.3+p.y*4.)*.5+.5;float f=sin(a*n*3.1+sin(p.y*w)*3.+p.y*9.)*.5+.5;return s*.72+.28*f;}
vec3 mx(vec3 p){return vec3(abs(p.x),p.yz);}
float leaf(vec3 p,vec3 c,float a,float tilt,float s){p-=c;p.xy=rot(a)*p.xy;p.xz=rot(tilt)*p.xz;return ell(p,vec3(0,.045*s,0),vec3(.018,.05,.007)*s);}
float face(vec3 p){vec3 q=mx(p);
 float d=ell(p,vec3(0,.74,-.045),vec3(.212,.245,.25));
 d=smin(d,ell(p,vec3(0,.6,.05),vec3(.155,.235,.165)),.09);
 d=smin(d,ell(q,vec3(.095,.51,.045),vec3(.06,.085,.1)),.08);
 d=smin(d,ell(p,vec3(0,.425,.15),vec3(.052,.042,.045)),.07);
 d=smin(d,ell(q,vec3(.085,.6,.135),vec3(.052,.05,.05)),.06);
 d=smax(d,-ell(q,vec3(.077,.668,.235),vec3(.05,.03,.052)),.045);
 d=smin(d,cap(q,vec3(.022,.708,.212),vec3(.108,.722,.158),.016,.013),.035);
 float nose=cap(p,vec3(0,.72,.2),vec3(0,.578,.262),.017,.024);
 nose=smin(nose,sph(q,vec3(.024,.572,.232),.017),.022);
 d=smin(d,nose,.026);
 d=smax(d,-sph(q,vec3(.013,.558,.244),.007),.01);
 // eyeball with lids
 float eye=sph(q,vec3(.073,.664,.158),.041);
 float lid=smax(sph(q,vec3(.073,.665,.158),.0465),-ell(q,vec3(.074,.662,.205),vec3(.036,.0145,.04)),.006);
 d=min(d,eye);d=smin(d,lid,.008);
 // mouth
 float mu=ell(p,vec3(0,.51,.168),vec3(.088,.05,.046));d=smin(d,mu,.07);
 float up=min(cap(q,vec3(.010,.5235,.2275),vec3(.058,.5140,.2115),.0098,.0045),1.);
 float lo=cap(q,vec3(.0,.4975,.2245),vec3(.047,.5055,.2155),.0125,.006);
 d=smin(d,up,.012);d=smin(d,lo,.012);
 d=smax(d,-cap(q,vec3(0,.5110,.2395),vec3(.064,.5120,.2160),.0036,.0024),.004);
 d=smax(d,-sph(p,vec3(0,.468,.238),.02),.03);
 // ears
 float ear=ell(q,vec3(.207,.63,-.02),vec3(.02,.058,.036));ear=smax(ear,-ell(q,vec3(.232,.635,-.008),vec3(.016,.036,.02)),.012);
 return smin(d,ear,.015);}
float torso(vec3 p,bool fem){vec3 q=mx(p);float w=fem?.86:1.;
 float d=cap(p,vec3(0,.46,-.045),vec3(0,.16,-.055),fem?.088:.11,fem?.1:.13);
 d=smin(d,cap(q,vec3(.075,.5,-.06),vec3(.02,.19,.055),.02,.018),.045);
 d=smin(d,ell(p,vec3(0,.02,-.05),vec3(.36*w,.2,.165)),.12);
 d=smin(d,ell(q,vec3(.33*w,.05,-.05),vec3(.125,.13,.125)),.09);
 d=smin(d,cap(q,vec3(.03,.165,.07),vec3(.3*w,.16,.0),.018,.02),.05);
 if(fem)d=smin(d,ell(q,vec3(.13,-.06,.07),vec3(.12,.11,.085)),.12);else{d=smin(d,ell(q,vec3(.14,-.02,.05),vec3(.17,.12,.082)),.07);d=smax(d,-cap(p,vec3(0,.12,.16),vec3(0,-.2,.2),.012,.014),.04);}
 // rounded classical truncation
 d=smax(d,-(p.y+.17+.0*p.x)+.0,.03);d=smax(d,ell(p,vec3(0,.12,-.04),vec3(.47,.35,.4)),.03);
 return d;}
float base(vec3 p){vec3 q=p-vec3(0,0,-.04);
 float d=cyl(q,-.24,-.14,.105,.02);d=smin(d,tor(q-vec3(0,-.245,0),.105,.022),.02);
 float r=length(q.xz);float n=.085+.07*smoothstep(-.26,-.36,q.y);d=smin(d,max(r-n,abs(q.y+.31)-.06)*.8,.015);
 d=min(d,tor(q-vec3(0,-.375,0),.152,.02));d=min(d,box(q,vec3(0,-.435,0),vec3(.195,.045,.185),.008));return d;}
float drape(vec3 p,float side){vec3 q=p;q.x*=side; // cloth from one shoulder across the chest
 float d=ell(p,vec3(0,.01,-.03),vec3(.395,.225,.205));d=smin(d,ell(mx(p),vec3(.13,-.05,.07),vec3(.15,.13,.1)),.12);d=smin(d,ell(mx(p),vec3(.33,.05,-.05),vec3(.15,.155,.15)),.09);
 float line=q.y-(q.x*.75+.02);float f=sin((q.y-q.x*.62)*62.+sin(q.x*9.)*1.6);
 d-=.011*f+.004*sin((q.y-q.x*.5)*131.);d=smax(d,line-.015,.03);
 d=smax(d,-(p.y+.18),.03);return smax(d,ell(p,vec3(0,.12,-.04),vec3(.49,.37,.42)),.03);}
float robe(vec3 p){float d=ell(p,vec3(0,.02,-.04),vec3(.36,.225,.2));d=smin(d,ell(mx(p),vec3(.13,-.06,.07),vec3(.135,.125,.1)),.1);d=smin(d,ell(mx(p),vec3(.28,.05,-.05),vec3(.135,.15,.14)),.09);
 float f=sin(abs(p.x)*46.+length(p.xy-vec2(0,.42))*58.);d-=.011*f;d=smax(d,-(length((p-vec3(0,.3,.12))*vec3(1.,.82,1.))-.2),.03);
 d=smax(d,-(p.y+.18),.03);return smax(d,ell(p,vec3(0,.12,-.04),vec3(.47,.37,.42)),.03);}
// hair mass over the skull, kept off the face
float scalp(vec3 p,float t,float line){float d=ell(p,vec3(0,.755,-.06),vec3(.222+t,.25+t,.262+t));
 float cut=line-p.y+.55*max(p.z-.02,0.)*0.;float f=smax(p.z-.03-1.9*max(p.y-line,0.),-(p.y-.52)*.0-1.,.02);return smax(d,f,.035);}
float beard(vec3 p,float len,float fr,float amp){vec3 q=mx(p);
 float d=ell(p,vec3(0,.46-len*.35,.125),vec3(.115,.09+len*.55,.085));
 d=smin(d,cap(q,vec3(.175,.6,.02),vec3(.1,.45-len*.2,.105),.03,.055),.06);
 d=smax(d,-ell(p,vec3(0,.512,.245),vec3(.047,.02,.05)),.012);
 float mo=cap(q,vec3(.008,.543,.236),vec3(.085,.492,.18),.013,.013);
 if(d<.07)d-=amp*curls(p*vec3(1.,.72,1.),fr);d=smin(d,mo-.004*sin(p.x*190.),.012);return d;}
void add(inout float d,float g){if(g<d){d=g;M=1;}}
float wreath(vec3 p,float y,float tilt){vec3 q=p-vec3(0,y,-.05);q.yz=rot(tilt)*q.yz;float a=atan(q.x,q.z);float n=26.;float id=round(a/6.2832*n);float g=9.;
 for(int k=-1;k<=1;k++){float b=(id+float(k))/n*6.2832;vec3 r=q;r.xz=rot(-b)*r.xz;r.z-=.262+.012*cos(b);float s=sign(sin(b+.001));float e=mod(id+float(k),2.)*2.-1.;
  r.y-=e*.008;r.xy=rot(s*(1.05+e*.42)*-1.)*r.xy;r.yz=rot(-.28)*r.yz;g=min(g,ell(r,vec3(0,.03,0),vec3(.019,.05,.0085)));}
 float band=length(vec2(length(q.xz*vec2(1.12,1.))-.262,q.y))-.007;return min(g,band);}
float wing(vec3 p,float n,float len,float w){ // feathers fan from the origin toward +y, overlapping
 float d=ell(p,vec3(len*.12,len*.2,0),vec3(len*.2,len*.32,w*1.5));for(int i=0;i<9;i++){float t=float(i)/8.;if(t*8.>n)break;vec3 q=p-vec3(len*.05*t,len*.1*(1.-t),-.003*float(i));q.xy=rot(.12-t*1.3)*q.xy;float L=len*(1.-.48*t);d=min(d,ell(q,vec3(0,L*.5,0),vec3(len*.085,L*.52,w)));}return d;}
float map(vec3 p){M=0;float d;
 #if G==1||G==3||G==5||G==7
 const bool fem=true;
 #else
 const bool fem=false;
 #endif
 #if G==1||G==3||G==5||G==7
 vec3 fp=p;fp.x*=1.06;d=face(fp)*.95;
 #else
 d=face(p);
 #endif
 d=smin(d,torso(p-vec3(0,.085,0),fem),.035);
 #if G==0 // Hermes: short curls, winged band
  {float h=scalp(p,.012,.80);if(h<.07)h-=.026*curls(p,13.);d=min(d,h);d=min(d,drape(p-vec3(0,.085,0),1.));
  vec3 q=p-vec3(0,.80,-.05);q.yz=rot(.2)*q.yz;add(d,max(abs(length(q.xz*vec2(1.1,1.))-.274)-.006,abs(q.y)-.016)-.003);
  vec3 w=mx(p)-vec3(.235,.80,-.03);w.xz=rot(.75)*w.xz;w.xy=rot(.12)*w.xy;add(d,wing(w,7.,.36,.0125));}
 #elif G==1 // Nike: wings and a victor's wreath
  {float h=scalp(p,.012,.80);if(h<.07)h-=.021*waves(p-vec3(0,.95,-.05),26.,20.);h=smin(h,sph(p,vec3(0,.76,-.35),.095)-.012*waves(p-vec3(0,.76,-.35),9.,30.),.04);d=min(d,h);d=min(d,robe(p-vec3(0,.085,0)));
  vec3 w=mx(p)-vec3(.16,.08,-.24);w.xz=rot(-.3)*w.xz;w.xy=rot(-.2)*w.xy;d=min(d,wing(w,8.,.74,.018));add(d,wreath(p,.845,.22));}
 #elif G==2 // Ares: raised Corinthian helmet, crest
  {float b=beard(p,.0,17.,.016);d=smin(d,b,.01);float h=scalp(p,.0,.78);if(h<.06)h-=.02*curls(p,15.);d=min(d,h);d=min(d,drape(p-vec3(0,.085,0),-1.));
  vec3 q=p-vec3(0,.885,-.075);q.yz=rot(-.42)*q.yz;float o=ell(q,vec3(0),vec3(.245,.235,.31));o=smin(o,ell(q,vec3(0,-.09,.13),vec3(.17,.14,.2)),.06);float s=max(o,-ell(q,vec3(0,-.04,0),vec3(.226,.225,.29)));s=smax(s,-(q.y+.15),.012);
  vec3 e=mx(q);s=smax(s,-ell(e,vec3(.075,-.02,.31),vec3(.05,.026,.16)),.01);s=smax(s,-box(q,vec3(0,-.13,.33),vec3(.02,.075,.16),.005),.01);
  d=min(d,s);
  float cr=max(abs(length(q.yz-vec2(-.03,-.02))-.325)-.06,abs(q.x)-.026-.004*sin(atan(q.y,q.z)*70.));cr=max(cr,-(q.y-.02-.35*max(q.z,0.)));cr-=.004;add(d,cr*.9);}
 #elif G==3 // Athena: Attic helmet, crest, scaled aegis
  {vec3 hp=p;float h=ell(p,vec3(0,.56,-.13),vec3(.19,.27,.15));if(h<.07)h-=.022*waves(p-vec3(0,.9,-.05),24.,22.);h=smin(h,cap(mx(p),vec3(.17,.7,.03),vec3(.2,.24,.02),.045,.035)-.012*sin(p.y*75.),.03);d=min(d,h);d=min(d,robe(p-vec3(0,.085,0)));
  vec3 q=p-vec3(0,.765,-.055);q.yz=rot(.1)*q.yz;float o=ell(q,vec3(0),vec3(.243,.275,.285));float s=smax(o,-(q.y-.02+.75*max(.02-q.z,0.)),.012);
  float vis=max(abs(ell(q,vec3(0,.03,.02),vec3(.252,.13,.297)))-.007,-(q.z-.08));vis=max(vis,abs(q.y-.055-.18*max(.12-abs(q.x),0.))-.038);s=min(s,vis);
  s=min(s,max(abs(o)-.01,abs(q.y-.022+.75*max(.02-q.z,0.))-.012));d=min(d,s);
  float cr=max(abs(length(q.yz-vec2(-.0,-.03))-.325)-.06,abs(q.x)-.022-.004*sin(atan(q.y,q.z)*66.));cr=max(cr,-(q.y-.05-.5*max(q.z,0.)+.5*max(-q.z-.1,0.)));add(d,(cr-.004)*.9);
  add(d,max(tor((p-vec3(0,.17,-.02))*vec3(1.,1.6,1.),.185,.02),-(p.z-.02)));add(d,ell(p,vec3(0,.08,.2),vec3(.045,.05,.03)));}
 #elif G==4 // Apollo: long hair, crown of rays
  {float h=scalp(p,.014,.81);h=smin(h,cap(mx(p),vec3(.2,.72,-.05),vec3(.19,.32,-.02),.06,.04),.06);h=smin(h,ell(p,vec3(0,.55,-.2),vec3(.18,.26,.1)),.06);if(h<.07)h-=.024*waves(p-vec3(0,.9,-.03),20.,24.);d=min(d,h);d=min(d,drape(p-vec3(0,.085,0),1.));
  vec3 q=p-vec3(0,.865,-.06);q.yz=rot(.12)*q.yz;float g=max(abs(length(q.xz*vec2(1.1,1.))-.262)-.006,abs(q.y)-.018)-.003;float a=atan(q.x,q.z),n=14.;float b=round(a/6.2832*n)/n*6.2832;vec3 r=q;r.xz=rot(-b)*r.xz;r.z-=.26;r.yz=rot(-.42)*r.yz;float L=.25;float t=clamp(r.y/L,0.,1.);g=min(g,(max(length(r.xz*vec2(1.,1.4))-mix(.02,.001,t),max(-r.y,r.y-L)))*.8);add(d,g);}
 #elif G==5 // Artemis: gathered hair, crescent
  {float h=scalp(p,.01,.81);if(h<.07)h-=.02*waves(p-vec3(0,.96,-.03),28.,16.);h=smin(h,ell(p,vec3(0,1.0,-.14),vec3(.085,.075,.085))-.012*waves(p-vec3(0,1.,-.14),8.,40.),.03);d=min(d,h);d=min(d,drape(p-vec3(0,.085,0),-1.));
  vec3 q=p-vec3(0,1.03,.13);q.yz=rot(.2)*q.yz;float c=max(length(q.xy)-.135,-(length(q.xy-vec2(0,.062))-.118));add(d,max(c,abs(q.z)-.013)-.004);
  vec3 b=p-vec3(0,.86,-.05);b.yz=rot(.18)*b.yz;add(d,max(abs(length(b.xz*vec2(1.1,1.))-.264)-.005,abs(b.y)-.012)-.003);
  // quiver over the shoulder
  vec3 v=p-vec3(-.25,.27,-.25);v.xy=rot(.35)*v.xy;d=min(d,max(length(v.xz)-.058,abs(v.y)-.23)-.006);for(int i=0;i<4;i++){float a=float(i)*1.57+.5;vec3 u=v-vec3(cos(a)*.03,.0,sin(a)*.03);add(d,max(length(u.xz)-.007,abs(u.y-.28)-.07));add(d,ell(u,vec3(0,.34,0),vec3(.022,.045,.006)));}}
 #elif G==6 // Hephaestus: felt cap, beard, hammer
  {float b=beard(p,.07,15.,.022);d=smin(d,b,.01);float h=scalp(p,.004,.76);if(h<.06)h-=.022*curls(p,14.);d=min(d,h);d=min(d,drape(p-vec3(0,.085,0),1.));
  vec3 q=p-vec3(0,.84,-.06);q.yz=rot(.14)*q.yz;float c=ell(q,vec3(0,.0,0),vec3(.25,.3,.275));c=smax(c,-(q.y-.005),.02);c-=.003*sin(q.y*60.+q.x*8.);c=min(c,tor(q*vec3(1.09,1.,1.)-vec3(0,.012,0),.262,.018));d=min(d,c);
  vec3 v=p-vec3(-.36,.36,-.13);v.xy=rot(.2)*v.xy;d=min(d,max(length(v.xz)-.02,abs(v.y+.05)-.3)-.004);add(d,box(v,vec3(0,.27,0),vec3(.135,.062,.062),.012));add(d,box(v,vec3(0,.27,0),vec3(.04,.075,.075),.01));}
 #elif G==7 // Demeter: veil, crown of wheat
  {float h=scalp(p,.008,.80);if(h<.07)h-=.02*waves(p-vec3(0,.95,-.03),26.,24.);d=min(d,h);d=min(d,robe(p-vec3(0,.085,0)));
  float o=ell(p,vec3(0,.72,-.11),vec3(.272,.33,.29));o=smin(o,ell(p,vec3(0,.28,-.17),vec3(.3,.36,.16)),.14);o-=.008*sin(atan(p.x,p.z+.1)*24.+p.y*6.);float v=max(o,-(o+.022));v=smax(v,p.z+.055-.16*max(p.y-.72,0.)+.12*max(.5-p.y,0.),.02);v=smax(v,-(p.y+.1),.02);d=min(d,v);
  vec3 q=p-vec3(0,.875,-.03);q.yz=rot(.16)*q.yz;float a=atan(q.x,q.z),n=22.;float id=round(a/6.2832*n);float g=length(vec2(length(q.xz*vec2(1.1,1.))-.25,q.y))-.009;for(int k=-1;k<=1;k++){float bb=(id+float(k))/n*6.2832;if(abs(bb)>1.75)continue;vec3 r=q;r.xz=rot(-bb)*r.xz;r.z-=.25;r.yz=rot(-.25)*r.yz;r.xy=rot(.25*sin(bb*7.))*r.xy;g=min(g,cap(r,vec3(0),vec3(0,.08,0),.005,.004));float y=clamp(round((r.y-.075)/.018),0.,5.);vec3 s=r-vec3(0,.075+y*.018,0);s.x=abs(s.x)-.0095;s.xy=rot(.45)*s.xy;g=min(g,ell(s,vec3(0),vec3(.0085,.0165,.0085)));}add(d,g*.9);}
 #elif G==8 // Asclepius: gentle beard, serpent staff
  {float b=beard(p,.05,16.,.02);d=smin(d,b,.01);float h=scalp(p,.012,.80);if(h<.07)h-=.024*curls(p,12.);d=min(d,h);d=min(d,drape(p-vec3(0,.085,0),-1.));
  vec3 q=p-vec3(0,.85,-.05);q.yz=rot(.18)*q.yz;d=min(d,length(vec2(length(q.xz*vec2(1.1,1.))-.268,q.y))-.014);
  vec3 v=p-vec3(.40,.3,.06);v.xy=rot(-.05)*v.xy;d=min(d,max(length(v.xz)-.02-.004*noise(v*30.),abs(v.y)-.55)-.004);d=min(d,ell(v,vec3(0,.56,0),vec3(.034,.03,.034)));
  float t=v.y*14.;float s=length(v.xz-vec2(cos(t),sin(t))*.043)-mix(.012,.02,smoothstep(-.4,.35,v.y));s=max(s*.62,abs(v.y+.02)-.40);add(d,s);float te=.38*14.;vec3 e=vec3(cos(te)*.043,.38,sin(te)*.043);add(d,cap(v,e,e+vec3(-.045,.05,.05),.019,.017));add(d,ell(v-e-vec3(-.06,.062,.07),vec3(0),vec3(.026,.018,.034)));}
 #elif G==9 // Poseidon: sea-swept hair and beard, trident
  {float b=beard(p,.12,12.,.026);d=smin(d,b,.01);float h=scalp(p,.02,.80);h=smin(h,cap(mx(p),vec3(.2,.74,-.05),vec3(.225,.36,-.04),.07,.045),.07);if(h<.08)h-=.02*curls(p*vec3(1.,.6,1.),12.)+.014*waves(p-vec3(0,.9,0),11.,26.);d=min(d,h);d=min(d,drape(p-vec3(0,.085,0),1.));
  vec3 v=p-vec3(-.40,.42,-.08);v.xy=rot(.06)*v.xy;add(d,max(length(v.xz)-.016,abs(v.y+.07)-.50)-.003);vec3 u=v-vec3(0,.43,0);vec3 a=mx(u);add(d,cap(a,vec3(0,.0,0),vec3(.105,.015,0),.014,.014));add(d,cap(a,vec3(.105,.015,0),vec3(.12,.2,0),.013,.009));add(d,cap(u,vec3(0),vec3(0,.25,0),.013,.009));
  add(d,max(abs(a.x-.12)+max(a.y-.2,0.)*.55-.028,max(abs(a.z)-.008,max(.2-a.y,a.y-.26)))*.8);add(d,max(abs(u.x)+max(u.y-.25,0.)*.55-.028,max(abs(u.z)-.008,max(.25-u.y,u.y-.31)))*.8);}
 #elif G==10 // Heracles: the Nemean lion's skin
  {float b=beard(p,.0,19.,.018);d=smin(d,b,.01);float h=scalp(p,-.004,.79);if(h<.06)h-=.018*curls(p,17.);d=min(d,h);
  vec3 q=p-vec3(0,.80,-.09);float o=ell(q,vec3(0,.02,-.02),vec3(.285,.30,.30));o=smin(o,ell(p,vec3(0,.36,-.16),vec3(.33,.4,.17)),.12);if(o<.09)o-=.034*curls(p*vec3(1.,.75,1.),8.5);float s=max(o,-ell(p,vec3(0,.66,.1),vec3(.198,.265,.32)));s=smax(s,p.z-.1-.0*p.y-.5*max(p.y-.86,0.),.03);s=smax(s,-(p.y+.12),.03);
  vec3 z=p-vec3(0,1.015,.12);z.yz=rot(.12)*z.yz;vec3 m=mx(z);float l=ell(z,vec3(0,.01,-.08),vec3(.17,.115,.17));l=smin(l,ell(z,vec3(0,-.03,.09),vec3(.082,.058,.1)),.06);l=smin(l,ell(m,vec3(.038,-.045,.155),vec3(.042,.034,.04)),.02);l=smin(l,ell(m,vec3(.075,.055,.02),vec3(.045,.025,.045)),.03);l=smax(l,-ell(m,vec3(.07,.028,.075),vec3(.026,.015,.03)),.015);l=min(l,ell(m,vec3(.069,.026,.055),vec3(.018,.013,.018)));l=smin(l,ell(z,vec3(0,-.012,.185),vec3(.028,.017,.016)),.008);
  l=min(l,cap(m,vec3(.045,-.075,.16),vec3(.043,-.125,.165),.012,.002));l=smin(l,max(ell(m,vec3(.165,.09,-.07),vec3(.052,.06,.026)),-ell(m,vec3(.17,.09,-.045),vec3(.034,.042,.02))),.015);s=smin(s,l,.03);
  vec3 k=mx(p);s=smin(s,cap(k,vec3(.27,.28,.0),vec3(.02,.19,.125),.055,.036),.03);s=min(s,sph(p,vec3(0,.185,.14),.043));for(int i=0;i<3;i++)s=smin(s,ell(k,vec3(.045+.024*float(i),.118+.012*float(i),.155),vec3(.017,.05,.02)),.012);add(d,s*.9);}
 #else // Zeus: mane, great beard, wreath and thunderbolt
  {float b=beard(p,.11,13.,.027);d=smin(d,b,.01);float h=scalp(p,.03,.81);h=smin(h,cap(mx(p),vec3(.215,.78,-.03),vec3(.225,.42,-.03),.075,.05),.07);if(h<.08)h-=.034*curls(p*vec3(1.,.8,1.),10.5);d=min(d,h);d=min(d,drape(p-vec3(0,.085,0),-1.));add(d,wreath(p*vec3(.93,1.,.93),.875,.2)*.95);
  vec3 v=(p-vec3(.42,.40,-.04))/1.12;v.xy=rot(-.16)*v.xy;float g=ell(v,vec3(0),vec3(.036,.085,.036));vec3 a=vec3(v.x,abs(v.y),v.z);for(int i=0;i<3;i++){float an=float(i)*2.094;vec2 c=vec2(cos(an),sin(an))*.052;vec3 w=a;float zz=(abs(fract(a.y*7.)-.5)-.25)*.09;w.x+=zz;float t=smoothstep(.04,.2,a.y)*(1.-.35*smoothstep(.2,.42,a.y));g=min(g,max(length(w.xz-c*t)-mix(.03,.005,clamp(a.y/.42,0.,1.)),a.y-.42)*.62);}g=min(g,max(length(vec2(length(a.xz)-.0,a.y-.09))-.04,0.)+.0);add(d,g);}
 #endif
 int m=M;float b=base(p-vec3(0,.085,0));if(b<d){d=b;m=0;}M=m;return d;}
vec3 nor(vec3 p){vec2 e=vec2(.0011,-.0011);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
float sh(vec3 p,vec3 l){float r=1.,t=.02;for(int i=0;i<36;i++){float h=map(p+l*t);r=min(r,9.*h/t);t+=clamp(h,.012,.08);if(r<.01||t>1.4)break;}r=clamp(r,0.,1.);return r*r*(3.-2.*r);}
float ao(vec3 p,vec3 n){float s=0.,w=1.;for(int i=1;i<=6;i++){float h=.022*float(i)*float(i)*.55;s+=(h-map(p+n*h))*w;w*=.72;}return clamp(1.-2.6*s,0.,1.);}
vec3 env(vec3 d){float k=smoothstep(.35,.9,dot(d,normalize(vec3(-.6,.6,.5))));float b=smoothstep(.55,.95,dot(d,normalize(vec3(.9,.2,-.1))));float h=smoothstep(-.3,.7,d.y);
 return mix(vec3(.10,.065,.035),vec3(.62,.5,.36),h)+k*vec3(2.1,1.75,1.25)+b*vec3(.35,.5,.85);}
void main(){vec2 u=(gl_FragCoord.xy+J-.5*R)/R.y;vec3 ro=vec3(0,.42,4.6),rd=normalize(vec3(u.x*.395,u.y*.395,-1.));ro.y=.425;
 mat2 Y=rot(YAW);ro.xz=Y*ro.xz;rd.xz=Y*rd.xz;
 float t=3.4;bool hit=false;for(int i=0;i<190;i++){float h=map(ro+rd*t);if(h<.0006){hit=true;break;}t+=h*.62;if(t>6.)break;}
 if(!hit){O=vec4(0);return;}
 vec3 p=ro+rd*t;map(p);int m=M;vec3 n=nor(p);mat2 Q=Y;
 vec3 l=vec3(-.62,.72,.62),r=vec3(.95,.25,-.45),f=vec3(.5,.1,.9);l.xz=Q*l.xz;r.xz=Q*r.xz;f.xz=Q*f.xz;l=normalize(l);r=normalize(r);f=normalize(f);
 float s=sh(p+n*.004,l),a=ao(p,n),nl=dot(n,l);vec3 v=-rd,hv=normalize(l+v);float fr=pow(1.-max(dot(n,v),0.),4.);vec3 c;
 if(m==0){float ve=fbm(p*3.2+fbm(p*5.)*1.8);float vein=smoothstep(.035,.0,abs(ve-.5))*.5+smoothstep(.02,.0,abs(fbm(p*6.+9.)-.47))*.22;
  vec3 al=mix(vec3(.90,.86,.785),vec3(.80,.755,.68),fbm(p*2.3+3.));al=mix(al,vec3(.50,.455,.41),vein*.5);al*=mix(.62,1.,smoothstep(.1,.9,a));
  float w=clamp((nl+.18)/1.18,0.,1.);vec3 li=vec3(1.42,1.21,.91)*pow(w,1.35)*mix(.06,1.,s);li+=vec3(.075,.068,.066)*(.5+.5*n.y)*a+vec3(.085,.068,.052)*max(dot(n,f),0.)*a;li+=vec3(.17,.27,.56)*pow(max(dot(n,r),0.),1.4)*a;
  li+=vec3(.28,.13,.06)*pow(clamp(1.-abs(nl),0.,1.),3.)*.35*a;c=al*li+pow(max(dot(n,hv),0.),42.)*.22*s+fr*.10*a;}
 else{vec3 rf=reflect(rd,n);vec3 lr=rf;lr.xz=transpose(Q)*lr.xz;vec3 g=vec3(1.,.70,.29);c=g*env(lr)*mix(.35,1.,a)*(.55+.45*s)*.8+g*vec3(1.5,1.3,1.)*max(nl,0.)*s*.34;c+=pow(max(dot(n,hv),0.),60.)*vec3(1.5,1.25,.8)*s;c+=g*vec3(.2,.3,.6)*max(dot(n,r),0.)*.5;}
 c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));O=vec4(c,1.);}`;
(async()=>{
 const [,,dir='statues',...pick]=process.argv,out=path.resolve(dir),W=+process.env.W||420,Hh=Math.round(W*1.25);fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--ignore-gpu-blocklist','--enable-gpu']});
 const p=await b.newPage();
 for(const g of pick.length?pick:GODS){const t=Date.now();
  const r=await p.evaluate(async({F,W,H,yaw,draft})=>{
   const c=document.createElement('canvas');c.width=W;c.height=H;const gl=c.getContext('webgl2',{alpha:true,preserveDrawingBuffer:true,premultipliedAlpha:false});
   const mk=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o};
   const P=gl.createProgram();gl.attachShader(P,mk(gl.VERTEX_SHADER,'#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'));gl.attachShader(P,mk(gl.FRAGMENT_SHADER,F));gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(P));
   gl.useProgram(P);gl.uniform2f(gl.getUniformLocation(P,'R'),W,H);gl.uniform1f(gl.getUniformLocation(P,'YAW'),yaw);const J=gl.getUniformLocation(P,'J');gl.enable(gl.SCISSOR_TEST);
   const sum=new Float32Array(W*H*4),px=new Uint8Array(W*H*4),S=draft?[[0,0]]:[[-.375,-.125],[.125,-.375],[.375,.125],[-.125,.375]];
   for(const s of S){gl.uniform2f(J,...s);for(let y=0;y<H;y+=60)for(let x=0;x<W;x+=60){gl.scissor(x,y,60,60);gl.drawArrays(gl.TRIANGLES,0,3);gl.finish()}gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);for(let i=0;i<px.length;i+=4){const a=px[i+3]/255;sum[i]+=px[i]*a;sum[i+1]+=px[i+1]*a;sum[i+2]+=px[i+2]*a;sum[i+3]+=a}}
   const o=document.createElement('canvas');o.width=W;o.height=H;const x=o.getContext('2d'),I=x.createImageData(W,H);
   for(let y=0;y<H;y++)for(let X=0;X<W;X++){const i=((H-1-y)*W+X)*4,j=(y*W+X)*4,a=sum[i+3];if(a){I.data[j]=sum[i]/a;I.data[j+1]=sum[i+1]/a;I.data[j+2]=sum[i+2]/a;I.data[j+3]=a/S.length*255}}
   x.putImageData(I,0,0);const e=gl.getExtension('WEBGL_debug_renderer_info');const name=e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'';gl.getExtension('WEBGL_lose_context')?.loseContext();return[o.toDataURL('image/webp',.86),name];
  },{F:FRAG.replace('precision highp float;',`#define G ${GODS.indexOf(g)}\nprecision highp float;`),W,H:Hh,yaw:-.42,draft:!!process.env.DRAFT});
  const buf=Buffer.from(r[0].split(',')[1],'base64');fs.writeFileSync(path.join(out,g+'.webp'),buf);console.log(g,Math.round(buf.length/1024)+' KB',Date.now()-t+' ms',r[1].slice(0,60));}
 await b.close();
})().catch(e=>{console.error(e.message.slice(0,1500));process.exit(1)});
