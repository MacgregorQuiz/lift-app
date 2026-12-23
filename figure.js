'use strict';
// Poses, lights and spins the 3D figure with WebGL2. No libraries and nothing to download.
// It knows nothing about training data. ascent.js decides what he looks like, figure-mesh.js sculpts him.
const Figure=(()=>{
 const abs=Math.abs, sin=Math.sin, cos=Math.cos, PI=Math.PI, hyp=Math.hypot, {S,E,W,HS,HY,HZ}=Sculptor;
 const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t;
 // ---- poses: joint turns in degrees [x,y,z], for his left side; the right mirrors it ----
 const POSE={
  slump:{hips:[0,0,0],chest:[15,0,0],head:[15,0,0],arm:[-4,0,-17],fore:[-10,0,3],y:-.006},
  stand:{hips:[0,0,0],chest:[-2,0,0],head:[1,0,0],arm:[4,0,-9],fore:[-20,0,4],y:0},
  proud:{hips:[0,0,0],chest:[-5,0,0],head:[-3,0,0],arm:[5,0,-3],fore:[-24,0,6],y:0},
  flex:{hips:[0,0,0],chest:[-5,0,0],head:[2,16,0],arm:[-6,0,72],fore:[-8,0,118],y:0},
  win:{hips:[0,0,0],chest:[-7,0,0],head:[-12,0,0],arm:[-8,0,122],fore:[-4,0,22],y:0}
 };
 const PIV=[[0,.95,0],[0,1.09,-.01],[0,1.54,-.015],[S[0],S[1],S[2]],0,[E[0],E[1],E[2]],0,[.09,.92,0],0,[.104,.49,.004],0,[.112,.08,-.016],0],UP=[-1,0,1,1,1,3,4,0,0,7,8,9,10];
 for(const i of[4,6,8,10,12])PIV[i]=[-PIV[i-1][0],PIV[i-1][1],PIV[i-1][2]];
 const mul=(a,b)=>{const r=new Float32Array(16);for(let c=0;c<4;c++)for(let k=0;k<4;k++){let s=0;for(let i=0;i<4;i++)s+=a[i*4+k]*b[c*4+i];r[c*4+k]=s}return r};
 const rot=([x,y,z],[px,py,pz],t=[0,0,0])=>{x*=PI/180;y*=PI/180;z*=PI/180;const a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z); // z, then x, then y
  const m=[c*e+d*b*f,a*f,-d*e+c*b*f,0,-c*f+d*b*e,a*e,d*f+c*b*e,0,d*a,-b,c*a,0,0,0,0,1];
  for(let i=0;i<3;i++)m[12+i]=[px,py,pz][i]+t[i]-(m[i]*px+m[4+i]*py+m[8+i]*pz);return new Float32Array(m)};
 const blend=(a,b,t)=>{const o={y:mix(a.y,b.y,t)};for(const k of['hips','chest','head','arm','fore'])o[k]=a[k].map((v,i)=>mix(v,b[k][i],t));return o};
 function skeleton(p,bend=0,tilt=0){ // bend: knees, in degrees
  const ang=[p.hips,p.chest,p.head,p.arm,p.arm,p.fore,p.fore,[-bend,0,3],0,[bend*1.94,0,0],0,[-bend*.94,0,-3],0],M=[];
  const drop=.43*(1-cos(bend*PI/180))+.41*(1-cos(bend*.94*PI/180));
  for(let i=0;i<13;i++){let a=ang[i];const right=i>2&&!(i%2);if(right){a=i>6?ang[i-1]:a;a=[a[0],-a[1],-a[2]]}if(i<3&&tilt)a=[a[0],a[1],a[2]+tilt*[1,-1.6,.8][i]];
   const m=rot(a,PIV[i],i?undefined:[tilt*.004,p.y-drop,0]);M[i]=UP[i]<0?m:mul(M[UP[i]],m)}
  return M}
 // arms that hold a bar at a given height, solved in the plane of the shoulders
 function press(h){const hx=.36,L1=.2852,L2=.345,dx=hx-S[0],dy=h-S[1],D=Math.min(L1+L2-.002,Math.hypot(dx,dy)),base=Math.atan2(dy,dx),A=Math.acos(clamp((L1*L1+D*D-L2*L2)/(2*L1*D),-1,1)),a1=base-A,ex=S[0]+cos(a1)*L1,ey=S[1]+sin(a1)*L1,a2=Math.atan2(h-ey,hx-ex);
  const r1=Math.atan2(E[1]-S[1],E[0]-S[0]),r2=Math.atan2(W[1]-E[1],W[0]-E[0]),d=180/PI;let u=(a1-r1)*d,v=(a2-r2)*d-u;return{arm:[-4,0,u],fore:[-2,0,v]}}

 // ---- drawing ----
 const VS=`#version 300 es
 layout(location=0)in vec3 P;layout(location=1)in vec3 N;layout(location=2)in vec4 C;layout(location=3)in float M;layout(location=4)in vec4 B;layout(location=5)in vec4 K;
 uniform mat4 bones[15],VP,LP;uniform mat3 Y;uniform float T,calm;out vec3 p,n,r,w;out vec4 c,s;flat out float m;
 float fall(float lo,float hi,float v){return 1.-smoothstep(lo,hi,v);}
 void main(){mat4 A=bones[int(B.x)]*K.x+bones[int(B.y)]*K.y+bones[int(B.z)]*K.z+bones[int(B.w)]*K.w;vec3 q=P;
  if(M>5.5){float f=fall(.4,1.3,P.y);q.z-=f*(.018+.022*sin(T*1.3+P.x*5.+P.y*4.))*calm;q.x+=f*.012*sin(T*.9+P.y*6.)*calm;}
  vec4 v=A*vec4(q,1.);p=Y*v.xyz;n=Y*(mat3(A)*N);r=P;w=N;c=C;m=M;s=LP*vec4(p+normalize(n)*.006,1.);gl_Position=VP*vec4(p,1.);}`;
 const FS=`#version 300 es
 precision highp float;precision highp sampler2DShadow;in vec3 p,n,r,w;in vec4 c,s;flat in float m;out vec4 O;uniform vec3 eye;uniform sampler2DShadow SM;uniform float looks,glow,T,stub;
 float fall(float lo,float hi,float v){return 1.-smoothstep(lo,hi,v);}
 float h(vec3 v){return fract(sin(dot(v,vec3(127.1,311.7,74.7)))*43758.5453);}
 float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
 float fbm(vec3 v){return noise(v)*.5+noise(v*2.03)*.25+noise(v*4.1)*.125+noise(v*8.2)*.0625;}
 float seg(vec3 v,vec3 a,vec3 b){v-=a;b-=a;return length(v-b*clamp(dot(v,b)/dot(b,b),0.,1.));}
 vec3 sky(vec3 d){float k=smoothstep(.35,.95,dot(d,normalize(vec3(-.5,.6,.62)))),b=smoothstep(.5,.95,dot(d,normalize(vec3(.95,.15,-.25)))),f=smoothstep(.86,.97,dot(d,normalize(vec3(.55,.1,.8))));return mix(vec3(.07,.045,.025),vec3(.55,.43,.3),smoothstep(-.35,.8,d.y))+k*vec3(2.3,1.9,1.3)+b*vec3(.3,.5,.95)+f*vec3(.5,.42,.3);}
 void main(){vec3 N=normalize(n),V=normalize(eye-p),al=c.rgb*c.rgb;float a=c.a,sp=0.,sh=42.,metal=0.,skin=0.;if(dot(N,V)<0.&&m>.5)N=-N;
  if(m<.5){skin=1.;sp=.3;sh=26.;vec3 q=vec3(abs(r.x),r.y,r.z);vec3 f=(q-vec3(0.,${HY},${HZ}))/${HS};al*=.93+.14*noise(r*60.);
   if(r.y>1.55){float lip=fall(.009,.019,min(seg(f,vec3(.006,.5245,.2275),vec3(.05,.516,.213)),seg(f,vec3(0,.496,.2245),vec3(.04,.5045,.2165))));al=mix(al,al*vec3(.95,.52,.5),lip*.75);
    float br=seg(f,vec3(.032,.726,.22),vec3(.112,.731,.168));al=mix(al,vec3(.025,.013,.008),fall(.005,.0135,br)*.7);
    float bag=fall(.0,.045,seg(f,vec3(.05,.628,.21),vec3(.1,.636,.18)));al=mix(al,al*vec3(.62,.5,.6),bag*(1.-looks)*.8);
    al=mix(al,al*vec3(1.12,.8,.74),fall(.0,.09,length(f-vec3(.1,.59,.17)))*.35*looks);
    float jaw=fall(.52,.60,f.y+max(0.,.05-f.z)*1.2)*smoothstep(-.03,.05,f.z)*step(.36,f.y);al=mix(al,al*vec3(.5,.48,.48),jaw*stub);}
   else{al=mix(al,al*vec3(.62,.36,.32),fall(.007,.0115,length(q.xy-vec2(.104,1.314)))*step(.0,r.z)*.75);al*=1.-.55*fall(.004,.011,length(vec2(r.x,(r.y-1.058)*.8)))*step(0.,r.z);}}
  else if(m<1.5||m>5.5){sp=.05;sh=10.;al*=.9+.16*noise(r*vec3(240.,240.,240.));if(c.r>.93&&c.b<.3){metal=1.;}}
  else if(m<2.5)metal=1.;
  else if(m<3.5){sp=.22;sh=14.;al*=.75+.5*noise(r*150.);}
  else if(m<4.5){float v=fbm(r*7.+fbm(r*11.)*2.);al*=1.-.32*fall(.0,.04,abs(v-.46));al*=.88+.2*fbm(r*22.);sp=.2;sh=50.;}
  else{vec3 e=(vec3(abs(r.x),r.y,r.z)-vec3(${(.073*HS).toFixed(5)},${(.664*HS+HY).toFixed(5)},${(.158*HS+HZ).toFixed(5)}))/.0166;float d=length(e.xy-vec2(-.03,-.02));vec3 iris=mix(vec3(.16,.09,.04),vec3(.55,.34,.09),glow);al=mix(iris*(.7+.6*smoothstep(.1,.45,d)),vec3(.50,.45,.40),smoothstep(.5,.56,d));al=mix(vec3(.006),al,smoothstep(.17,.22,d));if(e.z<0.)al=vec3(.3);sp=.9;sh=160.;a=.6;al*=mix(.35,1.,fall(.0,.36,e.y));}
  vec3 L=normalize(vec3(-.55,.75,.68)),R=normalize(vec3(.95,.3,-.55)),F=normalize(vec3(.6,.12,.85));vec3 u=s.xyz/s.w*.5+.5;float sd=0.;
  for(int i=0;i<4;i++)sd+=texture(SM,vec3(u.xy+(vec2(i&1,i>>1)-.5)*.0018,u.z-.0022));sd*=.25;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)sd=1.;
  float nl=dot(N,L),wr=skin*.22;float df=clamp((nl+wr)/(1.+wr),0.,1.);vec3 key=vec3(2.45,2.08,1.6)*df*mix(skin*.10,1.,sd);
  if(skin>0.)key+=vec3(.5,.13,.05)*fall(.0,.32,abs(nl))*mix(.3,1.,sd)*.5;
  vec3 am=mix(vec3(.10,.07,.05),vec3(.30,.27,.27),N.y*.5+.5)+vec3(.30,.23,.16)*max(dot(N,F),0.);float fr=pow(1.-max(dot(N,V),0.),4.);
  vec3 rim=vec3(.42,.62,1.25)*pow(max(dot(N,R),0.),1.6)*(.35+.9*fr);vec3 H=normalize(L+V);vec3 o;
  if(metal>.5){vec3 g=al*1.25;float br=.86+.2*noise(r*90.);o=g*sky(reflect(-V,N))*mix(.3,1.,a)*(.5+.5*sd)*br+g*key*.16+pow(max(dot(N,H),0.),70.)*vec3(2.2,1.8,1.1)*sd;}
  else o=al*(key+am*a*1.25+rim*a)*mix(.7,1.,a)+pow(max(dot(N,H),0.),sh)*sp*vec3(1.2,1.05,.85)*sd*a+fr*a*vec3(.20,.17,.15)*.5;
  o+=glow*vec3(1.,.62,.2)*(fr*.85+(skin*.05))*a;if(m>4.5&&m<5.5)o+=glow*al*.5;
  o=o*(2.51*o+.03)/(o*(2.43*o+.59)+.14);O=vec4(pow(clamp(o,0.,1.),vec3(1./2.2)),1.);}`;
 const DV=VS.replace('gl_Position=VP*vec4(p,1.)','gl_Position=LP*vec4(p,1.)'),DF='#version 300 es\nprecision mediump float;out vec4 O;void main(){O=vec4(1);}';
 // light behind him, and drifting motes
 const HV='#version 300 es\nout vec2 u;void main(){u=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(u,.9999,1.);}';
 const HF=`#version 300 es
 precision highp float;in vec2 u;out vec4 O;uniform float glow,T,asp,lock;uniform vec2 hc;uniform float hr;float fall(float lo,float hi,float v){return 1.-smoothstep(lo,hi,v);}float h(float n){return fract(sin(n)*43758.5);}
 void main(){vec2 q=vec2(u.x*asp,u.y);float d=length(q-vec2(0,.12));vec3 c=vec3(.62,.36,.12)*exp(-d*d*2.6)*(.16+.38*lock+.25*glow);
  vec2 v=q-hc;float r=length(v),an=atan(v.x,v.y);float ray=.5+.5*sin(an*24.+T*.15);ray*=.6+.4*sin(an*10.-T*.22);c+=glow*vec3(1.,.70,.28)*(fall(.0,.014,abs(r-hr))*1.0+fall(hr,hr*2.7,r)*step(hr,r)*(.12+.42*ray)+exp(-r*r/hr/hr)*.28);
  for(int i=0;i<18;i++){float k=float(i);vec2 o=vec2((h(k*3.1)-.5)*2.*asp+.05*sin(T*.4+k),fract(h(k*7.7)+T*(.012+.02*h(k)))*2.2-1.1);c+=vec3(1.,.75,.35)*lock*.55*fall(.0,.009,length(q-o))*(.5+.5*sin(T*1.5+k*2.));}
  float al=clamp(max(c.r,max(c.g,c.b)),0.,1.);O=vec4(c,al);}`;
 let gl=null,cv=null,prog,dep,halo,tex,fb,mesh=null,look=null,yaw=-.42,vel=0,drag=null,act=null,t0=0,raf=0,aim=0,reach=0,failed=false,inView=true;
 const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 function program(v,f){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error(gl.getShaderInfoLog(o));gl.attachShader(p,o)}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw new Error(gl.getProgramInfoLog(p));return{p,u:n=>gl.getUniformLocation(p,n)}}
 function setup(){
  if(gl)return true;if(failed)return false;
  cv=document.createElement('canvas');cv.className='fig';cv.tabIndex=0;cv.setAttribute('role','img');
  gl=cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'default'});if(!gl){failed=true;return false}
  try{ready()}catch(e){console.error(e);gl=null;failed=true;return false}
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf);raf=0;mesh=null;shown='';back||=new Promise(r=>restored=r)});
  cv.addEventListener('webglcontextrestored',()=>{try{ready();restored?.();back=null;if(ask&&!job)show(ask).catch(e=>console.error(e))}catch(e){console.error(e)}});
  new IntersectionObserver(l=>{inView=l.at(-1).isIntersecting;if(inView)wake()}).observe(cv); // off the screen costs nothing
  cv.onpointerdown=e=>{if(drag)return;drag={id:e.pointerId,x:e.clientX,t:e.timeStamp,far:0};vel=0;try{cv.setPointerCapture(e.pointerId)}catch(x){}cv.classList.add('held');wake()};
  cv.onpointermove=e=>{if(drag?.id!==e.pointerId)return;const d=e.clientX-drag.x,dt=Math.max(1,e.timeStamp-drag.t);drag.x=e.clientX;drag.t=e.timeStamp;drag.far+=abs(d);yaw+=d*.011;vel=mix(vel,d*.011/dt*1000,.5);wake()};
  cv.onpointerup=cv.onpointercancel=e=>{if(drag?.id!==e.pointerId)return;const tap=drag.far<6&&e.type==='pointerup';if(e.timeStamp-drag.t>90||e.type==='pointercancel')vel=0;drag=null;cv.classList.remove('held');if(calm())vel=0;if(tap)play('flex');wake()};
  cv.onkeydown=e=>{const d={ArrowLeft:-.3,ArrowRight:.3}[e.key];if(d){yaw+=d;e.preventDefault();wake()}else if(e.key==='Enter'||e.key===' '){e.preventDefault();play('flex')}};
  return true}
 function ready(){prog=program(VS,FS);dep=program(DV,DF);halo=program(HV,HF);tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,1024,1024);
  for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);gl.drawBuffers([gl.NONE]);gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
 // ---- sculpting happens in a worker, or here if that is not possible ----
 // One at a time. Only the latest look asked for is worth finishing, so older requests are dropped.
 const cache=new Map();let worker,doing=null,next=null,ask=null,want='',shown='',job=null,back=null,restored=null;
 function sculpt(o,k){return new Promise((done,fail)=>{next?.done(null);next={o,k,done,fail};pump()})}
 function pump(){
  if(doing||!next)return;doing=next;next=null;const end=(how,v)=>{const d=doing;doing=null;d[how](v);pump()};
  if(worker===undefined)try{worker=new Worker('figure-mesh.js');worker.onmessage=e=>doing&&worker.end('done',e.data.g);worker.onerror=e=>{e.preventDefault?.();worker=null;if(doing)here(end)}}catch(e){worker=null}
  if(worker){worker.end=end;worker.postMessage({look:doing.o})}else here(end)}
 const here=end=>setTimeout(()=>{if(doing.k!==want||!cv.isConnected)return end('done',null);try{end('done',Sculptor.build(doing.o))}catch(e){end('fail',e)}},30);
 // True once this look is on the stage, or null if something newer took its place.
 function show(o){
  ask=o;const k=JSON.stringify(o);if(k===want&&job)return job;want=k;
  if(k===shown&&mesh){look=o;job=null;return Promise.resolve(true)}
  const mine=job=(async()=>{try{
   const g=await(cache.get(k)||sculpt(o,k));if(!g||want!==k)return null;
   cache.set(k,g);if(cache.size>3)cache.delete(cache.keys().next().value);
   while(gl.isContextLost()){await(back||=new Promise(r=>restored=r));if(want!==k)return null}
   look=o;upload(g);shown=k;wake();return true}finally{if(job===mine)job=null}})();
  return mine}
 function upload(g){
  if(mesh){gl.deleteVertexArray(mesh.v);mesh.b.forEach(b=>gl.deleteBuffer(b))}
  const v=gl.createVertexArray(),b=[];gl.bindVertexArray(v);const buf=(i,d,n,t,norm)=>{const x=gl.createBuffer();b.push(x);gl.bindBuffer(gl.ARRAY_BUFFER,x);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,t,norm,0,0)};
  buf(0,g.P,3,gl.FLOAT);buf(1,g.N,3,gl.FLOAT);buf(2,g.C,4,gl.UNSIGNED_BYTE,true);buf(3,g.M,1,gl.FLOAT);buf(4,g.B,4,gl.UNSIGNED_BYTE,false);buf(5,g.K,4,gl.FLOAT);
  const x=gl.createBuffer();b.push(x);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,x);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,g.I,gl.STATIC_DRAW);gl.bindVertexArray(null);
  let cut=g.I.length;for(let i=0;i<g.I.length;i++)if(g.I[i]>=g.bar){cut=i;break}
  mesh={v,b,n:cut,all:g.I.length}}
 const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
 // where he is in the current move
 function posed(t){
  const L=look.lock,still=calm(),idle=blend(L<.5?POSE.slump:POSE.stand,L<.5?POSE.stand:POSE.proud,L<.5?L*2:L*2-1),br=still?0:sin(t*1.5);
  let p={...idle,chest:[idle.chest[0]-br*.9,0,0],head:[idle.head[0]+br*.5,still?0:sin(t*.37)*7,0],arm:[idle.arm[0],0,idle.arm[2]+br*.8]},bend=0,tilt=still?0:sin(t*.43)*1.3,bar=null;
  if(act){const a=still?act.len*.45:t-act.t;if(!still&&a>act.len||still&&t-act.t>1.6)act=null;
   else if(act.name==='lift'){const up=ease(a/.5)*ease((act.len-a)/.5),q=still?.5:a-.7,rep=clamp(q/4.5)*3,ph=rep>=3||q<0?0:.5-.5*cos((rep%1)*2*PI),e=ease(ph*1.05),h=mix(1.46,1.99,still?1:e),z=press(h);bar={h,up};p=blend(p,{...POSE.proud,...z,head:[-6*e,0,0]},up);bend=(still||q<0?0:Math.max(0,sin((rep%1)*2*PI))*8*(rep<3?1:0))*up;tilt*=1-up}
   else{const k=ease(a/.45)*ease((act.len-a)/.6),hold=still?0:sin(a*9)*1.1*(act.name==='flex'?1:.4);const q=POSE[act.name];p=blend(p,{...q,arm:[q.arm[0],0,q.arm[2]+hold],fore:[q.fore[0],0,q.fore[2]+hold*1.6]},k);tilt*=1-k;p.y+=act.name==='win'&&!still?Math.max(0,sin(a*4.2))*.05*k:0;bend=act.name==='win'&&!still?Math.max(0,-sin(a*4.2))*9*k:0}}
  return{M:skeleton(p,bend,tilt),bar}}
 function persp(f,as,n,r){const k=1/Math.tan(f/2);return new Float32Array([k/as,0,0,0,0,k,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0])}
 function draw(t){
  const w=cv.clientWidth||320,h=cv.clientHeight||400,r=Math.min(2,devicePixelRatio||1),pw=Math.round(w*r),ph=Math.round(h*r);if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph}
  const as=pw/ph,close=ease(aim),fov=.36,d=mix(Math.max(6.6,5.6/Math.min(1,as*1.05)),2.7,close)*(1+reach*.13),ey=mix(.835,1.36,close)+reach*.11,{M,bar}=posed(t);
  const id=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);M[13]=id;M[14]=bar?new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,bar.h+mix(-1.1,0,bar.up),mix(.3,.03,bar.up),1]):id;
  const all=new Float32Array(240);M.forEach((m,i)=>all.set(m,i*16));
  const c=cos(yaw),s=sin(yaw),Y=new Float32Array([c,0,-s,0,1,0,s,0,c]),eye=[0,ey+.12,d],V=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,-ey,-d,1]),tl=.12/d;V[5]=V[10]=cos(tl);V[6]=sin(tl);V[9]=-sin(tl);V[13]=-(V[5]*(ey+.12)+V[9]*d);V[14]=-(V[6]*(ey+.12)+V[10]*d);const VP=mul(persp(fov,as,1,12),V);
  // light looks from the upper left, framed on the figure
  const l=[-.55,.75,.68],ll=hyp(...l),f=l.map(v=>v/ll),x=[f[2],0,-f[0]],xl=Math.hypot(x[0],x[2]);x[0]/=xl;x[2]/=xl;const yy=[f[1]*x[2],f[2]*x[0]-f[0]*x[2],-f[1]*x[0]],e=1/1.45,cy=.88;
  const LP=new Float32Array([x[0]*e,yy[0]*e,-f[0]/3,0,x[1]*e,yy[1]*e,-f[1]/3,0,x[2]*e,yy[2]*e,-f[2]/3,0,0,-yy[1]*cy*e,f[1]*cy/3,1]);
  const count=bar?mesh.all:mesh.n;gl.bindVertexArray(mesh.v);
  const common=q=>{gl.useProgram(q.p);gl.uniformMatrix4fv(q.u('bones'),false,all);gl.uniformMatrix4fv(q.u('LP'),false,LP);gl.uniformMatrix4fv(q.u('VP'),false,VP);gl.uniformMatrix3fv(q.u('Y'),false,Y);gl.uniform1f(q.u('T'),t);gl.uniform1f(q.u('calm'),calm()?0:1)};
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,1024,1024);gl.clear(gl.DEPTH_BUFFER_BIT);common(dep);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,pw,ph);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.depthMask(false);gl.useProgram(halo.p);const k=1/Math.tan(fov/2),hd=M[2],hp=[hd[4]*1.70+hd[12],hd[5]*1.70+hd[13]],u=n=>halo.u(n);gl.uniform1f(u('glow'),look.glow);gl.uniform1f(u('lock'),look.lock);gl.uniform1f(u('T'),calm()?0:t);gl.uniform1f(u('asp'),as);gl.uniform2f(u('hc'),hp[0]*c*k/d,(hp[1]-ey)*k/d);gl.uniform1f(u('hr'),.2*k/d);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
  common(prog);gl.uniform3f(prog.u('eye'),...eye);gl.uniform1f(prog.u('looks'),look.looks);gl.uniform1f(prog.u('glow'),look.glow);gl.uniform1f(prog.u('stub'),look.beard>0?.6:look.looks>.3?.12:.4);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(prog.u('SM'),0);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);gl.bindVertexArray(null)}
 function frame(ms){raf=0;const t=ms/1000,dt=Math.min(.05,t-t0);t0=t;
  if(!cv.isConnected||!mesh||!inView||document.hidden)return; // out of sight stops the work
  if(!drag&&vel){yaw+=vel*dt;vel*=Math.exp(-dt*2.2);if(abs(vel)<.02)vel=0}
  const want=cv.dataset.close?1:0;aim=calm()?want:clamp(aim+Math.sign(want-aim)*Math.min(abs(want-aim),dt*1.8));
  const up=act&&act.name!=='flex'?1:0;reach=calm()?up:clamp(reach+Math.sign(up-reach)*Math.min(abs(up-reach),dt*1.6)); // step back so raised arms stay in view
  draw(t);
  if(!calm()||act||drag||aim!==want||reach!==up)raf=requestAnimationFrame(frame)}
 function wake(){if(!raf&&cv?.isConnected){t0=performance.now()/1000;raf=requestAnimationFrame(frame)}}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});
 function play(name){if(!mesh)return;act={name,t:performance.now()/1000,len:{flex:3,lift:6.2,win:3.4}[name]};wake()}
 // Puts him on the page. Resolves true once he is ready, null if a newer look replaced this one, false without 3D.
 function mount(el,o,label){if(!setup())return Promise.resolve(false);el.prepend(cv);cv.setAttribute('aria-label',label);inView=true;wake();return show(o).catch(e=>{console.error(e);cv.remove();return false})}
 function snapshot(w=210,h=262){if(!mesh)return'';const y=yaw,a=act,st=cv.style.cssText;yaw=-.42;act=null;cv.style.cssText=`width:${w}px;height:${h}px;position:absolute`;let out='';try{const g=aim,q=reach;aim=reach=0;draw(performance.now()/1000);out=cv.toDataURL('image/webp',.8);aim=g;reach=q}finally{yaw=y;act=a;cv.style.cssText=st}wake();return out}
 return{mount,play,snapshot,turn:v=>{yaw=v;vel=0;wake()},close:v=>{if(cv){v?cv.dataset.close=1:delete cv.dataset.close;wake()}},get yaw(){return yaw},get shown(){return shown},get moving(){return!!raf},get act(){return act?.name||''}};
})();
