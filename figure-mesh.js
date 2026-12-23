'use strict';
// Sculpts the 3D figure: a body described by maths (signed distance fields), turned into a mesh.
// Runs in a worker so the page never freezes. figure.js poses, lights and draws the result.
const Sculptor=(()=>{
 const h2=(a,b)=>Math.sqrt(a*a+b*b), abs=Math.abs, sin=Math.sin, cos=Math.cos, PI=Math.PI, hyp=(x,y,z)=>Math.sqrt(x*x+y*y+z*z);
 const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, step=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
 const smin=(a,b,k)=>{const h=k-abs(a-b);return(a<b?a:b)-(h>0?h*h/(4*k):0)}, smax=(a,b,k)=>-smin(-a,-b,k);
 // ---- shapes, in metres: x to his left, y up, z forward ----
 const ell=(x,y,z,cx,cy,cz,rx,ry,rz)=>{x-=cx;y-=cy;z-=cz;const a=hyp(x/rx,y/ry,z/rz);return a*(a-1)/Math.max(hyp(x/rx/rx,y/ry/ry,z/rz/rz),1e-4)};
 const cap=(x,y,z,ax,ay,az,bx,by,bz,r,s)=>{x-=ax;y-=ay;z-=az;bx-=ax;by-=ay;bz-=az;const t=clamp((x*bx+y*by+z*bz)/(bx*bx+by*by+bz*bz));return hyp(x-bx*t,y-by*t,z-bz*t)-r-(s-r)*t};
 // a muscle belly: thickest in the middle, tapering to each end
 const mus=(x,y,z,ax,ay,az,bx,by,bz,r)=>{const L=hyp(bx-ax,by-ay,bz-az),ux=(bx-ax)/L,uy=(by-ay)/L,uz=(bz-az)/L;x-=(ax+bx)/2;y-=(ay+by)/2;z-=(az+bz)/2;
  const t=x*ux+y*uy+z*uz,q=Math.sqrt(Math.max(0,x*x+y*y+z*z-t*t)),h=L*.54,a=h2(t/h,q/r);return a*(a-1)/Math.max(h2(t/h/h,q/r/r),1e-4)};
 const torus=(x,y,z,rx,rz,t)=>{const a=h2(x/rx,z/rz);return h2((a-1)*Math.min(rx,rz),y)-t};
 const hash=(x,y,z,k)=>{const v=sin(x*127.1+y*311.7+z*74.7+k*53.3)*43758.5453;return v-Math.floor(v)};
 const curls=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let m=1;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++){const u=i+a,v=j+b,w=k+c,d=hyp(x-u-.18-.64*hash(u,v,w,0),y-v-.18-.64*hash(u,v,w,1),z-w-.18-.64*hash(u,v,w,2));if(d<m)m=d}return(1-m*m)*.8+.16*cos(m*17)};
 // arm at rest: shoulder, elbow, wrist
 const S=[.192,1.448,-.012],E=[.300,1.184,-.018],W=[.372,.944,.022];
 const HY=1.419,HZ=.014,HS=.378; // the head is modelled at its own scale
 const neck=(x,y,z,b)=>smin(cap(x,y,z,0,1.60,-.012,0,1.45,-.034,.05+.006*b,.058+.012*b),cap(x,y,z,.034,1.575,-.012,.012,1.475,.026,.009,.009),.03);

 function bodyField(o){
  const m=o.m,g=k=>clamp(m[k]||0),ch=g('Chest'),ba=g('Back'),sh=g('Shoulders'),bi=g('Biceps'),tr=g('Triceps'),qu=g('Quads'),ha=g('Hamstrings'),gl=g('Glutes'),ca=g('Calves'),ab=g('Abs');
  // thin and soft at 0, a statue at 1
  const all=(ch+ba+sh+bi+tr+qu+ha+gl+ca+ab)/10, soft=1-clamp(all*1.7+ab*.5), fore=(bi+ba)/2;
  const arm=(x,y,z)=>{
     let a=cap(x,y,z,S[0],S[1],S[2],E[0],E[1],E[2],.03,.025);
     if(y>1.27){a=smin(a,mus(x,y,z,.152,1.5,-.012,.258+.008*sh,1.305,-.012,.038+.038*sh),.03);
      a=smin(a,mus(x,y,z,.19,1.46,.022,.238,1.335,.026,.024+.026*sh),.02);
      a=smin(a,mus(x,y,z,.19,1.45,-.045,.24,1.335,-.042,.022+.026*sh),.02);}
     if(y>1.14){a=smin(a,mus(x,y,z,.224,1.385,.012+.006*bi,.296,1.185,.01,.022+.035*bi),.016);
      a=smin(a,mus(x,y,z,.214,1.40,-.032-.006*tr,.29,1.21,-.036,.023+.033*tr),.016);}
     if(y<1.26){a=smin(a,cap(x,y,z,E[0],E[1],E[2],W[0],W[1],W[2],.024,.018),.03);
      a=smin(a,mus(x,y,z,.295,1.225,.0,.342,1.02,.008,.024+.022*fore),.025);
      a=smin(a,mus(x,y,z,.314,1.21,-.022,.354,1.03,-.004,.019+.019*fore),.02);}
     return a};
  return(x,y,z)=>{x=abs(x);let d=9;
   if(x>.31&&y<1.24&&y>.75)return arm(x,y,z);
   if(y>.72){
    d=ell(x,y,z,0,1.275,-.012,.118+.032*ba+.012*ch,.2,.086+.018*ch+.012*ba);
    d=smin(d,ell(x,y,z,0,.965,-.008,.132+.012*gl,.115,.092+.006*gl),.08);
    d=smin(d,ell(x,y,z,0,1.105,-.002,.113+.012*soft,.15,.077+.012*soft),.07);
    if(soft>.02)d=smin(d,ell(x,y,z,0,1.03,.04,.095,.1,.066),.06*soft+.001);
    d=smin(d,cap(x,y,z,.02,1.478,.012,.17,1.468,-.012,.026,.03),.05);
    d=smin(d,cap(x,y,z,.02,1.535,-.038,.155,1.475,-.024,.021+.03*ba,.02+.026*ba),.05);
    d=smin(d,ell(x,y,z,.125,1.395,-.012,.055,.075,.05),.05); // under the collarbone
    d=smin(d,neck(x,y,z,ba),.035);
    d=smin(d,mus(x,y,z,.112+.036*ba,1.41,-.056,.068,1.04,-.048,.034+.056*ba),.045); // lats
    d=smin(d,ell(x,y,z,.082,1.36,-.078,.062,.082,.024+.022*ba),.04);
    d=smin(d,cap(x,y,z,.033,1.22,-.074,.036,.97,-.082,.018+.016*ba,.02+.014*ba),.03);
    d=smax(d,-cap(x,y,z,0,1.43,-.128-.02*ba,0,1.0,-.112-.012*ba,.004+.012*ba,.004+.008*ba),.035);
    {const pz=.044+.022*ch-.45*Math.max(0,x-.05)*(x-.05)*4; // chest: a broad plate running into the shoulder
     d=smin(d,smax(ell(x,y,z,.077,1.345,pz,.09+.02*ch,.064+.012*ch,.024+.03*ch),1.283-.006*ch+.16*Math.max(0,x-.09)-y,.02+.012*ch),mix(.05,.026,ch));
     d=smin(d,cap(x,y,z,.09,1.375,.04+.016*ch,.185,1.425,.012,.012+.024*ch,.012+.03*ch),.04);}
    if(ch>.05)d=smax(d,-cap(x,y,z,0,1.4,.13+.02*ch,0,1.28,.135+.02*ch,.008*ch,.012*ch),.022);
    if(ab>.02||all>.2){const k=clamp(ab*.85+all*.3),r=.006+.017*k; // abs, one block at a time
     let a=ell(x,y,z,.034,1.205,.07,.032,.029,r+.012);a=Math.min(a,ell(x,y,z,.035,1.143,.069,.032,.029,r+.012));a=Math.min(a,ell(x,y,z,.034,1.081,.069,.031,.029,r+.012));a=Math.min(a,ell(x,y,z,.03,1.0,.068,.029,.05,r+.01));
     d=smin(d,a,.016);d=smax(d,-cap(x,y,z,0,1.25,.108+.012*k,0,1.0,.108+.01*k,.007*k,.006*k),.018);
     d=smin(d,mus(x,y,z,.122,1.19,.02,.112,.98,.04,.022+.016*k),.028);
     for(let i=0;i<3;i++)d=smin(d,mus(x,y,z,.142-.008*i,1.27-.036*i,.018,.103-.004*i,1.243-.036*i,.062,.008+.007*k),.012);}
    d=smin(d,ell(x,y,z,.074,.915,-.062-.012*gl,.07+.012*gl,.085,.052+.03*gl),.04);
    // arm
    if(x>.08)d=smin(d,arm(x,y,z),.03);
   }
   if(y<1.02){
    let l=cap(x,y,z,.088,.92,-.004,.104,.49,.006,.06,.04);
    l=smin(l,mus(x,y,z,.122,.87,.012,.132,.53,.022,.038+.042*qu),.03);
    l=smin(l,mus(x,y,z,.09,.88,.036,.1,.545,.042,.031+.038*qu),.026);
    l=smin(l,ell(x,y,z,.076,.572,.036,.02+.015*qu,.052,.02+.022*qu),.02);
    l=smin(l,mus(x,y,z,.058,.88,-.004,.078,.6,.0,.05),.03);
    l=smin(l,mus(x,y,z,.098,.86,-.036,.104,.52,-.03,.037+.036*ha),.03);
    l=smin(l,ell(x,y,z,.104,.492,.03,.031,.04,.026),.018);
    l=smin(l,cap(x,y,z,.104,.47,.0,.112,.08,-.016,.036,.024),.03);
    l=smin(l,mus(x,y,z,.09,.475,-.022,.102,.2,-.03,.024+.032*ca),.022);
    l=smin(l,mus(x,y,z,.126,.465,-.02,.12,.235,-.026,.022+.03*ca),.022);
    l=smin(l,mus(x,y,z,.118,.45,.012,.113,.17,.006,.026+.006*ca),.022);
    d=y>.72?smin(d,l,.03):l;}
   return d}}
 const footField=(x,y,z)=>{x=abs(x);let d=cap(x,y,z,.112,.19,-.016,.112,.07,-.018,.026,.027);d=smin(d,cap(x,y,z,.112,.034,-.05,.116,.03,.04,.029,.026),.03);
  d=smin(d,ell(x,y,z,.114,.05,.03,.031,.034,.075),.03);d=smin(d,cap(x,y,z,.092,.022,.09,.1,.02,.132,.018,.0155),.02);
  for(let i=0;i<4;i++)d=smin(d,cap(x,y,z,.113+.0125*i,.02,.09-.008*i,.119+.0135*i,.0165,.128-.011*i,.012,.0105),.009);
  d=smin(d,ell(x,y,z,.139,.075,-.018,.009,.012,.012),.012);return smax(d,-y,.006)};
 // a loose fist, thumb forward
 const handField=(x,y,z)=>{const ux=.287,uy=-.944,uz=.158;x-=W[0];y-=W[1];z-=W[2];const u=x*ux+y*uy+z*uz,v=x*.957+y*.29,w=z-u*uz+.0;
  let d=cap(v,u,w,0,-.05,0,0,.02,0,.0205,.0195);d=smin(d,ell(v,u,w,.002,.06,.0,.019,.044,.04),.03);
  for(let i=0;i<4;i++){const q=-.03+.0195*i,l=i===0?.9:1;let f=cap(v,u,w,.006,.088*l,q,-.03,.099*l,q,.0115,.011);f=smin(f,cap(v,u,w,-.03,.099*l,q,-.044,.066,q,.0108,.01),.006);d=smin(d,f,.007)}
  let t=cap(v,u,w,-.004,.022,.034,-.026,.056,.046,.0145,.013);t=smin(t,cap(v,u,w,-.026,.056,.046,-.05,.078,.028,.0125,.0105),.008);return smin(d,t,.014)};
 function headField(o){const thin=.004*(1-o.looks);return(px,py,pz)=>{
   const x=abs(px)/HS,y=(py-HY)/HS,z=(pz-HZ)/HS;
   let d=ell(x,y,z,0,.74,-.045,.212,.245,.25);
   d=smin(d,ell(x,y,z,0,.6,.05,.155,.235,.165),.09);
   d=smin(d,ell(x,y,z,.095+.006*o.looks,.505,.045,.06,.085,.1),.08);
   d=smin(d,ell(x,y,z,0,.425,.15+.006*o.looks,.052,.042,.045),.07);
   d=smin(d,ell(x,y,z,.085,.6,.135,.052,.05,.05),.06);
   d=smax(d,-ell(x,y,z,.077,.668,.235,.05,.03,.052),.045);
   d=smin(d,cap(x,y,z,.022,.708,.212,.108,.722,.158,.016,.013),.035);
   let n=cap(x,y,z,0,.72,.2,0,.578,.262,.017,.024);n=smin(n,hyp(x-.024,y-.572,z-.232)-.017,.022);d=smin(d,n,.026);
   d=smin(d,smax(hyp(x-.073,y-.665,z-.158)-.0475,-ell(x,y,z,.074,.660,.205,.036,.0122,.04),.006),.008);
   d=smin(d,ell(x,y,z,0,.51,.168,.088,.05,.046),.07);
   d=smin(d,cap(x,y,z,.01,.5245,.2275,.058,.514,.2115,.0105,.005),.012);d=smin(d,cap(x,y,z,0,.496,.2245,.047,.5055,.2155,.0135,.006),.012);
   d=smax(d,-cap(x,y,z,0,.511,.2405,.064,.512,.217,.0045,.003),.004);d=smax(d,-(hyp(x,y-.468,z-.238)-.02),.03);
   let e=ell(x,y,z,.207,.63,-.02,.02,.058,.036);e=smax(e,-ell(x,y,z,.232,.635,-.008,.016,.036,.02),.012);d=smin(d,e,.015);
   return smin(d*HS+thin,neck(abs(px),py,pz,clamp(o.m.Back||0)),.02)}}
 function hairField(o){const L=o.looks,t=.004+.02*L,amp=.012+.02*L,line=.815-.012*L;return(px,py,pz)=>{
   const x=abs(px)/HS,y=(py-HY)/HS,z=(pz-HZ)/HS;let d=ell(x,y,z,0,.755,-.06,.216+t,.245+t,.256+t);
   if(L>.55)d=smin(d,ell(x,y,z,0,.56,-.2,.15,.16*L+.02,.075),.06);
   d=smax(d,z-.03-1.9*Math.max(y-line,0),.035);d=smax(d,-(y-.5),.03);
   d=smax(d,-ell(x,y,z,.225,.625,.0,.05,.075,.055),.02); // clear of the ears
   if(d<.06)d-=amp*curls(px/HS*12.5+40,y*12.5,z*12.5);return d*HS}}
 function beardField(o){const k=o.beard,len=.1*k;return(px,py,pz)=>{const x=abs(px)/HS,y=(py-HY)/HS,z=(pz-HZ)/HS;
   let d=ell(x,y,z,0,.462-len*.35,.122,.11,.085+len*.55,.082);d=smin(d,cap(x,y,z,.178,.6,.015,.1,.45-len*.2,.1,.024,.05),.06);d=smax(d,-ell(x,y,z,0,.512,.245,.05,.022,.055),.012);
   if(d<.06)d-=.02*curls(px/HS*14+40,y*10,z*14);d=smin(d,cap(x,y,z,.008,.543,.236,.085,.492,.178,.012,.012),.012);return d*HS}}
 // ---- clothes follow the body underneath, so they always fit ----
 const kiltField=body=>(x,y,z)=>{const t=clamp((1.02-y)/.36),a=Math.atan2(x,z),r=h2(x/mix(.142,.222,t),z/mix(.11,.19,t));
   const pl=(sin(a*22+sin(y*9)*.6)*.6+sin(a*37+y*7)*.3)*.0075*step(0,.5,t);let d=(r-1)*mix(.11,.19,t)-pl;d=smin(d,body(x,y,z)-.012-pl*.5,.075);return smax(smax(d,y-1.02,.008),.67+.01*sin(a*3+.6)-y,.008)};
 const beltField=body=>(x,y,z)=>{const r=h2(x/.142,z/.108);return smax(smin((r-1)*.108,body(x,y,z)-.013,.03)-.0125,abs(y-1.012)-.021,.008)};
 const bandField=(body,f,off,lo,hi)=>(x,y,z)=>{const t=f(abs(x),y,z);return smax(body(x,y,z)-off,Math.max(lo-t,t-hi),.005)};
 const foreT=(x,y,z)=>x<.2?-1:((x-E[0])*(W[0]-E[0])+(y-E[1])*(W[1]-E[1])+(z-E[2])*(W[2]-E[2]))/(.2546*.2546);
 const capeField=body=>(x,y,z)=>{ // over both shoulders, falling behind
   const t=clamp((1.46-y)/1.2),w=mix(.2,.33,t),fold=(sin(x*46+sin(y*4)*1.2)*.6+sin(x*83+1+y*3)*.25)*.016*step(0,.35,t);
   const back=-.12-.11*step(0,.45,t)-.05*t+.45*x*x+fold;let d=Math.max(abs(z-back)*.8-.0085,abs(x)-w,y-1.475,.3+.02*sin(x*30)-y);
   if(y<1.36)return d;
   const top=Math.max(body(x,y,z)-.019-.004*sin(abs(x)*70+y*50),1.425+.09*step(.02,.09,z)*step(.2,0,abs(x))-.02*step(-.02,-.1,z)-y,abs(x)-.215,y-1.53+.35*Math.max(0,.085-abs(x)));return smin(d,top,.04)};
 const owlField=(x,y,z)=>{x=abs(x);let d=ell(x,y,z,0,.085,0,.052,.078,.05);d=smin(d,ell(x,y,z,0,.172,.008,.05,.043,.043),.02);d=smin(d,ell(x,y,z,.046,.085,-.012,.018,.07,.04),.008);d=smin(d,cap(x,y,z,.026,.2,.012,.04,.225,.008,.012,.003),.01);
   d=smin(d,ell(x,y,z,.02,.178,.043,.021,.021,.012),.005);d=smax(d,-ell(x,y,z,.02,.178,.06,.012,.012,.012),.004);d=smin(d,cap(x,y,z,0,.172,.05,0,.156,.058,.007,.002),.004);d=smin(d,cap(x,y,z,.02,.012,.03,.022,.004,.05,.012,.009),.008);d=smin(d,ell(x,y,z,0,.03,-.045,.028,.05,.018),.02);
   return d-.0016*sin(y*230)*sin(x*230+z*150)};

 // ---- mesh building ----
 function builder(){
  const P=[],N=[],C=[],M=[],B=[],K=[],I=[];let n=0;
  const put=(p,q,c,ao,mat,b,w)=>{P.push(p[0],p[1],p[2]);N.push(q[0],q[1],q[2]);C.push(c[0]*255,c[1]*255,c[2]*255,ao*255);M.push(mat);B.push(...b);K.push(...w);return n++};
  return{put,tri:(a,b,c)=>I.push(a,b,c),get n(){return n},
   // move what was just placed, or stop it following the body
   edit(from,pos,nor){for(let i=from;i<n;i++){const p=pos([P[i*3],P[i*3+1],P[i*3+2]]),q=nor([N[i*3],N[i*3+1],N[i*3+2]]),l=hyp(...q)||1;for(let k=0;k<3;k++){P[i*3+k]=p[k];N[i*3+k]=q[k]/l}}},
   pin(from){for(let i=from;i<n;i++)if(K[i*4]===1)B[i*4]=13},
   done:()=>({n,P:new Float32Array(P),N:new Float32Array(N),C:new Uint8ClampedArray(C),M:new Float32Array(M),B:new Uint8Array(B),K:new Float32Array(K),I:new Uint32Array(I)})}}
 // which bones move a point, and how much
 const BONE={hips:0,chest:1,head:2,armL:3,armR:4,foreL:5,foreR:6,thighL:7,thighR:8,shinL:9,shinR:10,footL:11,footR:12};
 function weigh(px,y,z,cloth){
  const s=px<0?1:0,x=abs(px),W8=new Float32Array(13);
  const x0=Math.min(.285,.182+.27*Math.max(0,1.42-y)),h=mix(.045,.012,clamp((1.45-y)/.12)),a=y>.7&&!cloth?step(x0-h,x0+h,x):cloth===2?step(.17,.25,x)*step(1.36,1.42,y):0;
  const t=((x-S[0])*(E[0]-S[0])+(y-S[1])*(E[1]-S[1]))/.2852,f=step(.24,.33,t);
  W8[3+s]=a*(1-f);W8[5+s]=a*f;const r=1-a;
  const c=step(.99,1.2,y),hd=step(1.52,1.6,y);
  const l=(1-step(.84,.985,y))*(cloth===1?.5:1)*(cloth===2?0:1),kn=cloth?0:1-step(.44,.545,y),an=cloth?0:1-step(.065,.125,y),sb=step(-.035,.035,px);
  if(cloth===2){W8[1]=r}else{W8[2]=r*hd;W8[1]+=r*(1-hd)*c;W8[0]=r*(1-c)*(1-l);
   for(const[k,q]of[[0,sb],[1,1-sb]]){const v=r*(1-c)*l*q;W8[7+k]+=v*(1-kn);W8[9+k]+=v*kn*(1-an);W8[11+k]+=v*kn*an}}
  const top=[...W8.keys()].sort((i,j)=>W8[j]-W8[i]).slice(0,4),sum=top.reduce((q,i)=>q+W8[i],0)||1;return[top,top.map(i=>W8[i]/sum)]}
 const only=b=>()=>[[b,0,0,0],[1,0,0,0]];
 // Surface nets over a grid, skipping blocks far from the surface. Points are then pulled onto the exact surface.
 function sculpt(G,f,lo,hi,h,{color,mat,bones,ao,sym=false,move=null}){
  const nx=Math.ceil((hi[0]-lo[0])/h)+1,ny=Math.ceil((hi[1]-lo[1])/h)+1,nz=Math.ceil((hi[2]-lo[2])/h)+1,F=new Float32Array(nx*ny*nz),Q=4,far=h*Q*.87*1.35+h;
  const at=(i,j,k)=>i+nx*(j+ny*k);
  const half=sym?Math.ceil(nx/2):nx;
  for(let k=0;k<nz;k+=Q)for(let j=0;j<ny;j+=Q)for(let i=0;i<half;i+=Q){
   const v=f(lo[0]+(i+1.5)*h,lo[1]+(j+1.5)*h,lo[2]+(k+1.5)*h),skip=abs(v)>far;
   for(let c=k;c<Math.min(k+Q,nz);c++)for(let b=j;b<Math.min(j+Q,ny);b++)for(let a=i;a<Math.min(i+Q,half);a++){const e=skip?v:f(lo[0]+a*h,lo[1]+b*h,lo[2]+c*h);F[at(a,b,c)]=e;if(sym)F[at(nx-1-a,b,c)]=e}}
  const V=new Int32Array(nx*ny*nz).fill(-1),e=h*.35,g=[0,0,0];
  const grad=(x,y,z)=>{const a=f(x+e,y-e,z-e),b=f(x-e,y-e,z+e),c=f(x-e,y+e,z-e),d=f(x+e,y+e,z+e);const X=a-b-c+d,Y=-a-b+c+d,Z=-a+b-c+d,L=hyp(X,Y,Z)||1;g[0]=X/L;g[1]=Y/L;g[2]=Z/L;return L/(4*e)};
  const A=ao||f;
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
   let s=0,x=0,y=0,z=0,c=0;const q=[];for(let t=0;t<8;t++){const v=F[at(i+(t&1),j+(t>>1&1),k+(t>>2))];q.push(v);if(v<0)s++}
   if(!s||s===8)continue;
   for(let t=0;t<8;t++)for(let b=1;b<8;b<<=1){if(t&b)continue;const u=q[t],v=q[t|b];if(u<0===v<0)continue;const r=u/(u-v);x+=(t&1)+(b===1?r:0);y+=(t>>1&1)+(b===2?r:0);z+=(t>>2)+(b===4?r:0);c++}
   x=lo[0]+(i+x/c)*h;y=lo[1]+(j+y/c)*h;z=lo[2]+(k+z/c)*h;
   const sl=grad(x,y,z),d=clamp(f(x,y,z)/Math.max(.5,sl),-h*.6,h*.6);x-=g[0]*d;y-=g[1]*d;z-=g[2]*d;
   let o=0,w=1;for(const r of[.014,.045]){o+=Math.max(0,r-A(x+g[0]*r,y+g[1]*r,z+g[2]*r))/r*w;w*=.75}
   const p=[x,y,z],bw=bones(x,y,z),col=color(x,y,z,g),nn=[g[0],g[1],g[2]];if(move)move(p,nn);
   V[at(i,j,k)]=G.put(p,nn,col,clamp(1-o*.55,.12,1),mat,bw[0],bw[1])}
  const quad=(a,b,c,d,s)=>{if(a<0||b<0||c<0||d<0)return;if(s){G.tri(a,b,c);G.tri(a,c,d)}else{G.tri(a,c,b);G.tri(a,d,c)}};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const s=F[at(i,j,k)]<0;
   if(s!==F[at(i+1,j,k)]<0)quad(V[at(i,j-1,k-1)],V[at(i,j,k-1)],V[at(i,j,k)],V[at(i,j-1,k)],s);
   if(s!==F[at(i,j+1,k)]<0)quad(V[at(i-1,j,k-1)],V[at(i-1,j,k)],V[at(i,j,k)],V[at(i,j,k-1)],s);
   if(s!==F[at(i,j,k+1)]<0)quad(V[at(i-1,j-1,k)],V[at(i,j-1,k)],V[at(i,j,k)],V[at(i-1,j,k)],s)}}
 // right side from the left, for hands and feet
 function twice(G,run){const g=builder();run(g);const m=g.done();for(const s of[1,-1]){const o=G.n;for(let i=0;i<m.n;i++){const p=[m.P[i*3]*s,m.P[i*3+1],m.P[i*3+2]],c=[m.C[i*4]/255,m.C[i*4+1]/255,m.C[i*4+2]/255];
   let b=[...m.B.subarray(i*4,i*4+4)];if(s<0)b=b.map(k=>k>2?k+1:k);G.put(p,[m.N[i*3]*s,m.N[i*3+1],m.N[i*3+2]],c,m.C[i*4+3]/255,m.M[i],b,[...m.K.subarray(i*4,i*4+4)])}
   for(let i=0;i<m.I.length;i+=3)s>0?G.tri(o+m.I[i],o+m.I[i+1],o+m.I[i+2]):G.tri(o+m.I[i],o+m.I[i+2],o+m.I[i+1])}}
 // turned shapes: columns, coins, plates. Corners stay sharp.
 function lathe(G,prof,{seg=48,color,mat,bone=0,at=[0,0,0],flute=0,axis='y',ao=1}){
  const w=[[bone,0,0,0],[1,0,0,0]];
  for(let i=0;i<prof.length-1;i++){const[r0,y0]=prof[i],[r1,y1]=prof[i+1],dy=y1-y0,dr=r1-r0,L=h2(dy,dr)||1,o=G.n;
   for(let s=0;s<=seg;s++){const a=s/seg*2*PI,fl=flute&&r0>.01?flute*Math.pow(abs(sin(a*10)),.6):0;for(const[r,y]of[[r0,y0],[r1,y1]]){const R=r-fl,na=flute?a+.35*cos(a*10)*Math.sign(sin(a*10)):a;let p=[sin(a)*R,y,cos(a)*R],n=[sin(na)*dy/L,-dr/L,cos(na)*dy/L];
     if(axis==='x'){p=[p[1],p[0],p[2]];n=[n[1],n[0],n[2]]}G.put([p[0]+at[0],p[1]+at[1],p[2]+at[2]],n,color,ao*(flute?.8+.2*abs(sin(a*10)):1),mat,...w)}}
   for(let s=0;s<seg;s++){const a=o+s*2;G.tri(a,a+1,a+2);G.tri(a+1,a+3,a+2)}}}
 const box=(G,c,b,color,mat,bone=0)=>{const w=[[bone,0,0,0],[1,0,0,0]];for(let a=0;a<3;a++)for(const s of[1,-1]){const u=(a+1)%3,v=(a+2)%3,o=G.n;for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const p=[...c],n=[0,0,0];p[a]+=b[a]*s;p[u]+=b[u]*i;p[v]+=b[v]*j;n[a]=s;G.put(p,n,color,j<0&&a!==1?.75:1,mat,...w)}G.tri(o,o+1,o+2);G.tri(o,o+2,o+3)}};
 function wreath(G,color){ // two sprays of laurel meeting at the brow
  for(const s of[1,-1])for(let i=0;i<15;i++)for(const e of[1,-1]){const a=s*(.14+i*.187),R=.101,cx=sin(a)*R*.93,cz=cos(a)*R*1.06+HZ-.02,cy=1.728+.026*cos(a)+e*.004;
   const dir=[cos(a)*-s*.55,.62*e+.25,-sin(a)*-s*.55],out=[sin(a),.25,cos(a)],L=.034,wd=.0085,o=G.n,l=hyp(...dir);for(let k=0;k<3;k++)dir[k]/=l;
   const side=[dir[1]*out[2]-dir[2]*out[1],dir[2]*out[0]-dir[0]*out[2],dir[0]*out[1]-dir[1]*out[0]],w=[[2,0,0,0],[1,0,0,0]];
   const pt=(t,q,r)=>[0,1,2].map(k=>[cx,cy,cz][k]+dir[k]*L*t+side[k]*wd*q+out[k]*(r+.012*t));const no=q=>out.map((v,k)=>v*.8+side[k]*q*.6);
   const p=[[0,0,.001],[.3,.9,0],[.65,.8,.001],[1,0,.002],[.65,-.8,.001],[.3,-.9,0],[.5,0,.005]];for(const v of p)G.put(pt(...v),no(v[1]),color,1,2,...w);for(let k=0;k<6;k++)G.tri(o+6,o+k,o+(k+1)%6)}}

 // ---- him, and everything he has earned ----
 const GOLD=[1,.735,.39],BRONZE=[.72,.43,.22],MARBLE=[.86,.81,.73],STONE=[.45,.42,.38],LEATHER=[.36,.2,.11];
 const mix3=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
 const PED=.24;
 function build(o){
  const G=builder(),body=bodyField(o),head=headField(o),L=o.looks;
  const tint=o.skin||[1,1,1],skin=mix3([.73,.60,.53],[.72,.465,.315],L).map((v,i)=>v*tint[i]),white=()=>skin,sk={color:white,mat:0,bones:weigh};
  const whole=(x,y,z)=>y<1.5?body(x,y,z):y>1.62?head(x,y,z):Math.min(body(x,y,z),head(x,y,z));
  sculpt(G,(x,y,z)=>Math.max(body(x,y,z),y-1.555,.09-y),[-.4515,.07,-.2],[.4515,1.58,.19],.0117,{...sk,sym:true,ao:whole});
  sculpt(G,(x,y,z)=>Math.max(head(x,y,z),1.515-y),[-.1125,1.5,-.13],[.1125,1.82,.15],.005,{...sk,sym:true,ao:whole});
  twice(G,g=>{sculpt(g,(x,y,z)=>Math.max(footField(x,y,z),y-.15),[.05,-.006,-.1],[.19,.165,.17],.0068,sk);
   sculpt(g,handField,[.3,.8,-.05],[.46,.99,.1],.0058,sk);
   lathe(g,Array.from({length:9},(_,i)=>[.0166*sin(i/8*PI),.0166*-cos(i/8*PI)]),{seg:16,color:[1,1,1],mat:5,bone:2,at:[.073*HS,.664*HS+HY,.158*HS+HZ]})});
  const hc=o.hair||[.17,.09,.045];
  sculpt(G,hairField(o),[-.13,1.58,-.15],[.13,1.86,.14],.0056,{color:()=>hc,mat:3,bones:only(2)});
  if(o.beard>0)sculpt(G,beardField(o),[-.1,1.48,-.01],[.1,1.68,.14],.0052,{color:()=>hc,mat:3,bones:only(2)});
  // clothes, plain wool to dyed linen
  const w=o.wealth,cloth=[[.44,.39,.32],[.62,.56,.46],[.84,.79,.69],[.9,.86,.77],[.93,.89,.81],[.95,.92,.85]][w],trim=w>=3;
  sculpt(G,kiltField(body),[-.29,.64,-.24],[.29,1.05,.24],.0092,{color:(x,y)=>trim&&y<.697?GOLD:cloth,mat:1,bones:(x,y,z)=>weigh(x,y,z,1)});
  sculpt(G,beltField(body),[-.2,.97,-.18],[.2,1.05,.18],.0075,{color:()=>w>=3?GOLD:w?LEATHER:[.5,.42,.29],mat:w>=3?2:1,bones:(x,y,z)=>weigh(x,Math.max(y,1.0),z,1)});
  if(w)disc(G,.03,[0,1.012,.122],w>=2?GOLD:BRONZE,0);
  if(w>=2){const c=w>=3?GOLD:BRONZE;sculpt(G,bandField(body,foreT,.0055,.42,.86),[-.4515,.93,-.07],[.4515,1.13,.08],.0068,{color:()=>c,mat:2,bones:weigh,sym:true})}
  if(w>=5)sculpt(G,bandField(body,(x,y)=>y,.006,.13,.43),[-.18,.11,-.1],[.18,.45,.09],.0085,{color:()=>GOLD,mat:2,bones:weigh,sym:true});
  if(w>=4){const c=w>=5?[.33,.06,.20]:[.46,.09,.09];
   sculpt(G,capeField(body),[-.38,.26,-.38],[.38,1.56,.2],.0115,{color:(x,y)=>y<.345?GOLD:c,mat:6,bones:(x,y,z)=>weigh(x,y,z,2)});
   for(const s of[1,-1])disc(G,.024,[s*.112,1.452,.088],GOLD,1)}
  if(o.laurel)wreath(G,o.laurel>1?GOLD:[.33,.42,.17]);
  // what he stands on
  const k=o.rank,ps=k>=3?MARBLE:k>=1?[.66,.62,.55]:STONE,gm=k>=6?2:4,gc=k>=6?GOLD:ps,ped=G.n;
  if(k>=1){lathe(G,[[.40,-.036],[.40,0]],{seg:64,color:gc,mat:gm});lathe(G,[[0,0],[.40,0]].reverse(),{seg:64,color:ps,mat:4});lathe(G,[[.34,-.066],[.375,-.052],[.38,-.036],[.40,-.036]],{seg:64,color:ps,mat:4});
   lathe(G,[[.335,-.19],[.33,-.066]],{seg:120,color:ps,mat:4,flute:.014});lathe(G,[[.40,-.24],[.40,-.21],[.37,-.19],[.33,-.19]],{seg:64,color:gc,mat:gm})}
  else{lathe(G,[[.42,-PED],[.40,-.1],[.36,-.02],[.33,0]],{seg:11,color:ps,mat:4});lathe(G,[[.33,0],[0,0]],{seg:11,color:ps,mat:4})}
  // scrolls and Athena's owl for wisdom, coins for wealth, set down around him
  const wis=o.wisdom,y0=-PED;
  if(wis>=1){const n=wis>=3?6:3;for(let i=0;i<n;i++){const q=G.n,r=.022;lathe(G,[[0,-.085],[r*.45,-.085],[r*.45,-.075],[r,-.075],[r,.075],[r*.45,.075],[r*.45,.085],[0,.085]],{seg:16,axis:'x',color:i%2?[.82,.72,.53]:[.9,.82,.64],mat:1});
    const row=i<3?0:i<5?1:2,c=row===0?i-1:row===1?i-3.5:0;G.edit(q,p=>{const x=p[0],z=p[2]+c*.047;return[-.47+x*.75+z*.66,y0+p[1]+r+row*.038,.2-x*.66+z*.75]},p=>[p[0]*.75+p[2]*.66,p[1],-p[0]*.66+p[2]*.75])}}
  if(wis>=2){const oy=k>=1?y0:y0,c=wis>=4?GOLD:[.62,.5,.36];lathe(G,[[.075,oy],[.075,oy+.2],[.088,oy+.215],[.088,oy+.235],[0,oy+.235]],{seg:32,color:ps,mat:4,at:[-.52,0,-.06]});
   sculpt(G,owlField,[-.085,-.012,-.085],[.085,.24,.085],.0062,{color:(x,y,z)=>h2(abs(x)-.02,y-.178)<.0125&&z>.02?(wis>=4?[.05,.04,.03]:[.93,.68,.2]):c,mat:wis>=4?2:4,bones:only(13),move:p=>{const x=p[0]*1.15,z=p[2]*1.15;p[0]=-.52+x*.93+z*.36;p[1]=oy+.235+p[1]*1.15;p[2]=-.06-x*.36+z*.93}})}
  if(w>=1){const n=[0,5,14,34,70,120][w];for(let i=0;i<n;i++){const a=hash(i,1,2,3)*2*PI,t=i/n,R=(1-t)*(.035+.012*Math.sqrt(n)),q=G.n;lathe(G,[[0,.004],[.0215,.004],[.0215,-.004],[0,-.004]],{seg:14,color:GOLD,mat:2});
    const tx=(hash(i,5,1,2)-.5)*.7*(w>1?1:.2),tz=(hash(i,3,7,1)-.5)*.7*(w>1?1:.2),h=.005+t*.0085*Math.sqrt(n)*1.35;G.edit(q,p=>[.47+sin(a)*R+p[0],y0+h+p[1]+p[0]*tx+p[2]*tz,.17+cos(a)*R+p[2]],p=>[p[0]-tx,p[1],p[2]-tz])}}
  if(w>=4){lathe(G,[[.05,0],[.03,.015],[.075,.11],[.082,.17],[.045,.225],[.04,.255],[.056,.27],[.04,.27],[.03,.24],[0,.24]],{seg:40,color:w>=5?GOLD:[.62,.3,.16],mat:w>=5?2:4,at:[.53,y0,-.06]})}
  G.pin(ped);
  // the barbell, hidden until he lifts it
  const bar=G.n,big=clamp(o.power);lathe(G,[[0,-.72],[.0125,-.72],[.0125,.72],[0,.72]],{seg:16,axis:'x',color:[.75,.75,.78],mat:2,bone:14});
  const plates=1+Math.round(big*3);for(const s of[1,-1])for(let i=0;i<plates;i++){const x=s*(.5+i*.042),r=i===plates-1&&plates>1?.15:.2;lathe(G,[[.013,x-.017],[r,x-.017],[r+.006,x-.01],[r+.006,x+.01],[r,x+.017],[.013,x+.017]],{seg:44,axis:'x',color:o.wealth>=4?GOLD:[.2,.18,.17],mat:o.wealth>=4?2:1,bone:14})}
  return{...G.done(),bar}}
 // a domed clasp facing forward
 function disc(G,r,at,color,bone){const q=G.n;lathe(G,[[0,r*.4],[r*.6,r*.36],[r*.87,r*.2],[r,0]],{seg:24,color,mat:2,bone});G.edit(q,p=>[at[0]+p[0],at[1]-p[2],at[2]+p[1]],p=>[p[0],-p[2],p[1]])}

 return{build,S,E,W,HS,HY,HZ};
})();
if(typeof document==='undefined'&&typeof importScripts==='function')onmessage=e=>{const g=Sculptor.build(e.data.look);postMessage({g},[g.P,g.N,g.C,g.M,g.B,g.K,g.I].map(a=>a.buffer))};
