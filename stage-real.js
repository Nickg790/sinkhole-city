/* Real Philadelphia, built from City of Philadelphia open data: every building footprint with its real height,
   city blocks and sidewalks, street centerlines, parks, the two rivers, 34,000 street trees, street lights and the
   90 flags on the Parkway. Landmarks that need more than a box (City Hall tower, the Ben Franklin Bridge, the Linc,
   LOVE, Rocky, the Liberty Bell) are modelled by hand at their real positions.
   index.html runs this as STAGES.philly through window.ENG; the old hand-made map stays as a fallback. */
(function(){
'use strict';
const STG=window.STAGES=window.STAGES||{};
const OLD=STG.philly;
const LON0=-75.16352,LAT0=39.95234,KX=111320*Math.cos(LAT0*Math.PI/180),KZ=110574;
const GEO=(lat,lon)=>({x:(lon-LON0)*KX,z:-(lat-LAT0)*KZ});
const LOW=matchMedia('(pointer:coarse)').matches||Math.min(innerWidth,innerHeight)<500;
const CH=250,CELL=40,GA=Math.atan2(835,5161);  // chunk size, eat-grid cell, Center City street-grid angle
const GE={x:Math.cos(GA),z:Math.sin(GA)},GN={x:Math.sin(GA),z:-Math.cos(GA)};  // grid east / grid north
let E=null,T=null;  // engine bridge, THREE

// ---------- small helpers ----------
function RNG(s){s=(Math.abs(s|0)%2147483646)+1;return()=>(s=s*16807%2147483647)/2147483647}
const dec=a=>{const p=new Array(a.length);let x=0,z=0;for(let i=0;i<a.length;i+=2){x+=a[i];z+=a[i+1];p[i]=x/10;p[i+1]=z/10}return p};
function area(p){let a=0;const n=p.length/2;for(let i=0,j=n-1;i<n;j=i++)a+=p[j*2]*p[i*2+1]-p[i*2]*p[j*2+1];return a/2}
function rev(p){const q=[];for(let i=p.length-2;i>=0;i-=2)q.push(p[i],p[i+1]);return q}
function cen(p){let x=0,z=0;const n=p.length/2;for(let i=0;i<p.length;i+=2){x+=p[i];z+=p[i+1]}return{x:x/n,z:z/n}}
function inside(x,z,p){let c=false;const n=p.length/2;for(let i=0,j=n-1;i<n;j=i++){const xi=p[i*2],zi=p[i*2+1],xj=p[j*2],zj=p[j*2+1];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c}return c}
const scaleRing=(p,c,k)=>{const q=new Array(p.length);for(let i=0;i<p.length;i+=2){q[i]=c.x+(p[i]-c.x)*k;q[i+1]=c.z+(p[i+1]-c.z)*k}return q};
const C3=new (window.THREE?THREE.Color:Object)();
function lc(hex){C3.set(hex).convertSRGBToLinear();return[C3.r,C3.g,C3.b]}
const gkey=(x,z)=>(Math.floor(x/CELL)+600)*4096+(Math.floor(z/CELL)+600);
const tick=()=>new Promise(r=>setTimeout(r,0));

// ---------- geometry writer: indexed, vertex colour (bytes) + building kind ----------
class GB{constructor(){this.p=[];this.c=[];this.k=[];this.i=[];this.n=0}
  v(x,y,z,c,k,vr){this.p.push(x,y,z);this.c.push(c[0]*255|0,c[1]*255|0,c[2]*255|0);this.k.push(k,vr);return this.n++}
  geo(){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.p),3));
    g.setAttribute('color',new T.BufferAttribute(new Uint8Array(this.c),3,true));g.setAttribute('bk',new T.BufferAttribute(new Uint8Array(this.k),2,false));
    g.setIndex(new T.BufferAttribute(this.n>65535?new Uint32Array(this.i):new Uint16Array(this.i),1));g.computeBoundingSphere();return g}}
// walls of a ring (outer rings clockwise in x,z = negative area, holes positive) so every wall faces out of the solid
function walls(gb,r,y0,y1,c,k,vr,dark){const n=r.length/2,cb=dark?[c[0]*dark,c[1]*dark,c[2]*dark]:c;
  for(let i=0;i<n;i++){const j=(i+1)%n,ax=r[i*2],az=r[i*2+1],bx=r[j*2],bz=r[j*2+1];
    const a=gb.v(ax,y0,az,cb,k,vr),b=gb.v(bx,y0,bz,cb,k,vr),cc=gb.v(bx,y1,bz,c,k,vr),d=gb.v(ax,y1,az,c,k,vr);gb.i.push(a,b,cc,a,cc,d)}}
// a flat cap facing up (or down) — earcut through THREE.ShapeUtils, triangles re-wound so they face the right way
const V2=(p)=>{const a=[];for(let i=0;i<p.length;i+=2)a.push(new T.Vector2(p[i],p[i+1]));return a};
function cap(gb,r,holes,y,c,k,vr,down){let tris;try{tris=T.ShapeUtils.triangulateShape(V2(r),holes.map(V2))}catch(e){return}
  const all=r.concat(...holes),base=gb.n;for(let i=0;i<all.length;i+=2)gb.v(all[i],y,all[i+1],c,k,vr);
  for(const t of tris){const ax=all[t[0]*2],az=all[t[0]*2+1],bx=all[t[1]*2],bz=all[t[1]*2+1],cx=all[t[2]*2],cz=all[t[2]*2+1];
    const a2=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);if((a2>0)!==!!down)gb.i.push(base+t[0],base+t[2],base+t[1]);else gb.i.push(base+t[0],base+t[1],base+t[2])}}
function pyramid(gb,cx,cz,hw,y0,y1,c,k,vr,rot=0){const s=Math.sin(rot),co=Math.cos(rot),q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[cx+(a*co-b*s)*hw,cz+(a*s+b*co)*hw]);
  const top=gb.v(cx,y1,cz,c,k,vr);for(let i=0;i<4;i++){const p=q[i],n=q[(i+1)%4];const a=gb.v(p[0],y0,p[1],c,k,vr),b=gb.v(n[0],y0,n[1],c,k,vr);gb.i.push(a,top,b)}}
function boxRing(cx,cz,hw,hd,rot){const s=Math.sin(rot),c=Math.cos(rot);return[[-hw,-hd],[-hw,hd],[hw,hd],[hw,-hd]].flatMap(([a,b])=>[cx+a*c-b*s,cz+a*s+b*c])}
function prism(gb,r,y0,y1,wc,rc,k,vr){walls(gb,r,y0,y1,wc,k,vr,.82);cap(gb,r,[],y1,rc,3,vr)}

// ---------- the look of Philadelphia's buildings ----------
const PAL={
  brick:['#8e3b2a','#9a4632','#7d3426','#a0513a','#874030','#6f3a2c','#94503c','#a85a42'],
  paint:['#d8d0c4','#b9a48a','#e7dfcf','#c9c2b3','#8f9a8c','#a3b4c0'],
  brown:['#6e4a3a','#7a5a48','#5f4436'],
  stone:['#c9bba4','#b5a58e','#d8cdb8','#c2b49c','#d2c6ad','#aba08c'],
  conc:['#a9a59c','#b9b4aa','#9c988f','#c4beb2'],
  glass:['#5f7e96','#6f8ea6','#4f6b80','#7d97aa','#5d7f86','#8aa3b5','#6b7f92'],
  roofS:['#c9ccce','#b9bcbf','#d6d6d2'],roofT:['#3b3b3d','#4a4a4c','#55524e'],roofG:['#8b8580','#7c7873','#96918a']};
const NAMED=[[/Comcast Center/i,'#8fa7b8',2],[/Comcast Innovation/i,'#a3b6c3',2],[/Liberty Place$/i,'#6f8ca5',2],[/BNY Mellon/i,'#9a8d80',1],[/FMC Tower/i,'#9fb4c3',2],
  [/Cira Cent/i,'#7da0b6',2],[/Logan Square/i,'#7d8b98',2],[/Loews/i,'#3f4247',1],[/Centre Square/i,'#a8a399',1],[/Museum of Art$|Museum of Art \(PMA\)/i,'#d9b77e',6,'#4f7fa8'],
  [/30th Street Station/i,'#d8cdb4',5],[/Independence Hall|Old City Hall|Congress Hall/i,'#9a4a34',5],[/Boat ?Club|Barge Club|Rowing|Boathouse/i,null,0],
  [/Eastern State/i,'#9e968a',4],[/Franklin Institute/i,'#d2c7b2',5],[/Cathedral|Basilica|Church/i,'#9a8a78',5],[/Wanamaker/i,'#cfc5ae',1],[/Masonic Temple/i,'#c5b79a',5],
  [/Academy of Music/i,'#9a4a36',5],[/Kimmel Center/i,'#8a5a44',1],[/Constitution Center/i,'#c9c3b8',1],[/Bourse/i,'#b2683f',1],[/Christ Church/i,'#8e4130',5],
  [/Convention Center/i,'#b9b4a8',1],[/Wells Fargo Center/i,'#5d6670',2],[/Aramark/i,'#6f8ea6',2],[/Two Commerce|One Commerce/i,'#8b9aa8',2]];
function style(h,A,name,r){
  if(name)for(const [re,col,k,roof] of NAMED)if(re.test(name)){
    if(k===0)return{k:0,w:lc(['#f2efe6','#e9e2d2','#d9cbb1'][r()*3|0]),r:lc('#6b5a4c')};  // the boathouses: pale stone and wood
    return{k,w:lc(col),r:lc(roof||(k===2?pick(PAL.roofG,r):pick(PAL.roofT,r)))}}
  if(h<14&&A<320){const q=r();const w=q<.68?pick(PAL.brick,r):q<.86?pick(PAL.paint,r):pick(PAL.brown,r);const rq=r();
    return{k:0,w:lc(w),r:lc(rq<.48?pick(PAL.roofS,r):rq<.82?pick(PAL.roofT,r):pick(PAL.roofG,r))}}
  if(A>2800&&h<22){const q=r();return{k:4,w:lc(q<.4?pick(PAL.conc,r):q<.7?pick(PAL.stone,r):pick(PAL.brick,r)),r:lc(pick(PAL.roofS,r))}}
  if(h<45){const q=r();return{k:q<.12?0:1,w:lc(q<.45?pick(PAL.brick,r):q<.8?pick(PAL.stone,r):pick(PAL.conc,r)),r:lc(r()<.5?pick(PAL.roofG,r):pick(PAL.roofT,r))}}
  const q=r();return q<.62?{k:2,w:lc(pick(PAL.glass,r)),r:lc(pick(PAL.roofG,r))}:{k:1,w:lc(q<.85?pick(PAL.stone,r):pick(PAL.conc,r)),r:lc(pick(PAL.roofG,r))}}
const pick=(a,r)=>a[Math.floor(r()*a.length)];
function genericName(h,A,k,spire){if(spire&&A<1500&&h<30)return'Church';if(k===0&&A<320)return h<7?'Garage':'Rowhouse';if(A>2800&&h<22)return'Warehouse';
  if(h<14)return'Shop';if(h<30)return'Apartment building';if(h<80)return'Office building';if(h<150)return'Office tower';return'Skyscraper'}
// how big a hole a building needs: its area, but a very long building needs a longer hole, and a tall one a bit more
const sizeOf=(A,h,br)=>Math.max(1.5,Math.max(Math.sqrt(A/Math.PI)*.85,(br||0)*.45)+Math.min(h,300)*.04);

// one building into a writer: walls, roof, crown/spire from the real maximum height, a rooftop plant room on big flat roofs
function building(gb,outer,holes,h,mh,st,vr){
  walls(gb,outer,0,h,st.w,st.k,vr);for(const r of holes)walls(gb,r,0,h,st.w,st.k,vr);
  cap(gb,outer,holes,h,st.r,3,vr);
  const A=-area(outer),c=cen(outer);
  if(mh>h+6){
    if(A>800){const y1=h+(mh-h)*.34,y2=h+(mh-h)*.6;const r1=scaleRing(outer,c,.74),r2=scaleRing(outer,c,.48);
      prism(gb,r1,h,y1,st.w,st.r,st.k,vr);prism(gb,r2,y1,y2,st.w,st.r,st.k,vr);pyramid(gb,c.x,c.z,Math.min(5,Math.sqrt(A)*.07),y2,mh,st.k===2?lc('#c6ccd2'):st.w,4,vr,GA)}
    else{const hw=Math.max(1.6,Math.sqrt(A)*.18),y1=h+(mh-h)*.45,r1=boxRing(c.x,c.z,hw,hw,GA);
      prism(gb,r1,h*.5,y1,st.w,st.r,st.k===0?1:st.k,vr);pyramid(gb,c.x,c.z,hw*1.05,y1,mh,lc('#4e5a5c'),4,vr,GA)}}
  else if(h>12&&A>500){const s=Math.min(14,Math.sqrt(A)*.22),y=h+2+(vr%3);prism(gb,boxRing(c.x,c.z,s*.5,s*.36,GA+(vr%2)*.0),h,y,lc('#8d8f91'),lc('#9a9c9e'),4,vr)}}

// ---------- materials ----------
const U={night:{value:0},seeH:{value:null}};
const NOISE=`float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.5+vn(p*2.13)*.3+vn(p*4.7)*.2;}
vec3 L(vec3 c){return c*c*(c*.3+.7);}
vec2 grd(vec2 p){return vec2(dot(p,vec2(${GE.x.toFixed(5)},${GE.z.toFixed(5)})),dot(p,vec2(${GN.x.toFixed(5)},${GN.z.toFixed(5)})));}
`;
// patch a MeshStandardMaterial: world position varying, hole discard + rim shade, optional see-through cut, custom colour code
function patch(m,o){m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,E.gu,U);
  sh.vertexShader='varying vec3 vWP;\n'+(o.vdecl||'')+'\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+(o.vbody||''))
    .replace('#include <project_vertex>','#include <project_vertex>\n{vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWP=(modelMatrix*wq).xyz;}');
  sh.fragmentShader='uniform vec2 hp,hp2;uniform float hr,hr2,tm,night;uniform vec4 seeH;varying vec3 vWP;\n'+(o.fdecl||'')+'\n'+NOISE+sh.fragmentShader
    .replace('vec4 diffuseColor = vec4( diffuse, opacity );',`
      float rough=roughness,met=metalness;vec3 emi=vec3(0.);
      ${o.hole!==false?`{float d=distance(vWP.xz,hp);if(d<hr&&vWP.y<.6)discard;if(hr2>0.&&distance(vWP.xz,hp2)<hr2&&vWP.y<.6)discard;}`:''}
      bool cap=false;
      ${o.see?`{bool inC=false;if(seeH.w>.5){vec3 H=vec3(seeH.x,min(seeH.z*.3,6.),seeH.y),V=H-cameraPosition;float t=dot(vWP-cameraPosition,V)/dot(V,V);
        float rad=max(seeH.z*1.25+3.,length(V)*.09)*smoothstep(0.,.5,t)+.5,dd=length(vWP-cameraPosition-V*t);inC=t>0.&&t<.985&&dd<rad;}
        ${o.ghost?'if(!inC)discard;':'if(inC)discard;'}}`:''}
      vec3 col=${o.vc?'vColor':'diffuse'};vec3 base=col;
      if(!cap){
      ${o.code||''}
      }else{col=vec3(0.);rough=1.;met=0.;emi=(base*.16+vec3(.025,.026,.03))*(1.-night*.6);}
      ${o.hole!==false?`{float d=distance(vWP.xz,hp);col*=mix(.3,1.,smoothstep(hr,hr*1.16+.5,d));if(hr2>0.)col*=mix(.3,1.,smoothstep(hr2,hr2*1.16+.5,distance(vWP.xz,hp2)));}`:''}
      float ga=opacity;
      ${o.ghost?`{vec3 H=vec3(seeH.x,min(seeH.z*.3,6.),seeH.y),V=H-cameraPosition;float t=clamp(dot(vWP-cameraPosition,V)/dot(V,V),0.,1.);
        float rad=max(seeH.z*1.35+4.,9.),dd=length(vWP-cameraPosition-V*t),gf=smoothstep(rad,rad*2.3,dd);
        col=mix(mix(col,vec3(.78,.88,1.),.35),col,gf);ga=mix(.2,.93,gf);}`:''}
      vec4 diffuseColor=vec4(col,ga);`)
    .replace('#include <color_fragment>',o.vc?'':'#include <color_fragment>')
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=rough;')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=met;')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=emi;')};
  m.customProgramCacheKey=()=>o.key;return m}
const BCODE=`
  vec3 wn=normalize(cross(dFdx(vWP),dFdy(vWP)));float k=floor(vBK.x+.5),vr=vBK.y;
  float y=vWP.y;
  if(k>2.5&&k<3.5){col*=.86+.22*fb(vWP.xz*.9+vr);float sm=hs(floor(grd(vWP.xz)/1.2));col*=.97+.05*sm;}
  else if(abs(wn.y)<.5&&k<4.5||k>4.5&&abs(wn.y)<.5){
    vec2 tg=normalize(vec2(-wn.z,wn.x));float u=dot(vWP.xz,tg)+vr*.73;
    float fh=k<.5?3.3:k<1.5?3.7:k<2.5?3.9:5.4,pw=k<.5?2.2:k<1.5?2.8:k<2.5?1.55:4.2;
    vec2 g=vec2(u/pw,y/fh),f=fract(g),id=floor(g),fw=max(fwidth(g),vec2(.002));float win=0.;
    // window edges are filtered over a pixel so walls do not shimmer into stripes
#define WX(a,b) (smoothstep(a-fw.x,a+fw.x,f.x)*(1.-smoothstep(b-fw.x,b+fw.x,f.x)))
#define WY(a,b) (smoothstep(a-fw.y,a+fw.y,f.y)*(1.-smoothstep(b-fw.y,b+fw.y,f.y)))
    if(k<.5)win=WX(.24,.76)*WY(.3,.86);
    else if(k<1.5){win=WX(.16,.84)*WY(.26,.86);if(id.y<.5)win=WX(.06,.94)*WY(.04,.82);}
    else if(k<2.5){win=smoothstep(.17-fw.y,.17+fw.y,f.y)*smoothstep(.045-fw.x,.045+fw.x,f.x);col=col*.9;}
    else win=WX(.3,.7)*WY(.18,.8);
    win*=step(.6,y);if(k>5.5){win=0.;col*=.95+.05*mix(.9,step(.1,fract(y/1.35)),clamp(1.-fwidth(y/1.35)*3.,0.,1.));}
    float fa=clamp(1.3-max(fw.x,fw.y)*2.6,0.,1.);win=mix(.32,win,fa);
    float h1=hs(id+vec2(vr*.91,vr*.37));
    vec3 gl=k>1.5&&k<2.5?mix(col*.55,col*1.08,h1*.55+.2*fb(vWP.xz*.02+y*.01)):L(mix(vec3(.12,.15,.18),vec3(.32,.36,.42),mix(.45,h1,fa)));
    col=mix(col*(.9+.1*vn(vec2(u*.7,y*1.3))),gl,win);
    rough=mix(.86,.1,win);met=mix(0.,.75,win);
    emi=vec3(1.,.8,.5)*win*step(.55,hs(id*1.31+vr))*night*1.2;}
  col*=.66+.34*smoothstep(0.,7.,y);`;
let GHOSTZ,LOTM,CARG=null,GHOST,BMAT,BMATF,SWM,PKM,WTM,MKM,TRM,TRMF,LTM,CARM,FLM,mats=false;
function makeMats(){if(mats)return;mats=true;
  U.seeH.value=new T.Vector4(0,0,1,0);
  const bm=(fade,key)=>patch(new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.86,metalness:0,envMapIntensity:1.1}),
    {key,vc:true,vdecl:'attribute vec2 bk;attribute float fd;varying vec2 vBK;varying float vFD;',vbody:'vBK=bk;vFD=fd;',fdecl:'varying vec2 vBK;varying float vFD;',
     code:(fade?'if(vFD>.5)discard;':'')+BCODE,hole:false});
  BMAT=bm(true,'bld');BMATF=bm(false,'bldf');
  GHOST=patch(new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.3,metalness:0,transparent:true,opacity:.24,depthWrite:false,depthFunc:T.LessEqualDepth}),
    {key:'ghost',ghost:true,vc:true,vdecl:'attribute vec2 bk;attribute float fd;varying vec2 vBK;varying float vFD;',vbody:'vBK=bk;vFD=fd;',fdecl:'varying vec2 vBK;varying float vFD;',code:'if(vFD<.5)discard;'+BCODE,hole:false});
  // depth-only pass so only the front face of a see-through building is tinted (no milky stacking)
  GHOSTZ=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true,transparent:true});
  SWM=patch(new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.92,metalness:0}),{key:'sw',vc:true,code:`
    vec2 r=grd(vWP.xz);vec2 g=fract(r/1.55);float j=min(min(g.x,1.-g.x),min(g.y,1.-g.y));
    float aa=clamp(1.-length(fwidth(r))*3.,0.,1.),ab=clamp(1.-length(fwidth(r))*14.,0.,1.);
    vec3 cc=L(vec3(.66,.65,.62))*(.88+.14*fb(vWP.xz*.6));if(j<.035)cc*=mix(1.,.8,aa);
    float oc=step(560.,vWP.x)*step(-480.,vWP.z)*step(vWP.z,1150.)*step(.35,hs(floor(vWP.xz/70.)));
    vec2 bq=fract(r*vec2(4.5,9.));vec3 br=L(vec3(.56,.3,.24))*(.8+.3*hs(floor(r*vec2(4.5,9.))));br=mix(L(vec3(.53,.31,.25)),br,ab);if(bq.x<.08||bq.y<.1)br=mix(br,L(vec3(.6,.57,.53)),ab);
    col=mix(cc,br,oc)*col;`});
  PKM=patch(new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.95,metalness:0}),{key:'pk',vc:true,code:`
    vec2 r=grd(vWP.xz);float n=fb(vWP.xz*.12),n2=vn(vWP.xz*1.7);
    vec3 gr=L(mix(vec3(.3,.45,.19),vec3(.43,.57,.27),n))*(.92+.08*n2);gr*=mod(floor(r.x/4.),2.)<.5?1.:.94;
    float path=fb(vWP.xz*.018+3.);if(abs(path-.5)<.012)gr=L(vec3(.66,.62,.54));
    col=gr*col;`});
  WTM=patch(new T.MeshStandardMaterial({color:0xffffff,flatShading:true,roughness:.16,metalness:.1,envMapIntensity:1.3}),{key:'wt',code:`
    float w=fb(vWP.xz*.035+vec2(tm*.03,tm*.02)),w2=fb(vWP.xz*.21+vec2(-tm*.12,tm*.08));
    col=L(mix(vec3(.16,.3,.36),vec3(.25,.42,.47),w))*(.9+.2*w2);rough=.08+.22*w2;
    col+=vec3(.05)*smoothstep(.78,.95,w2);`});
  MKM=patch(new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.7,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),
    {key:'mk',vc:true,vdecl:'attribute vec2 md;varying vec2 vMD;',vbody:'vMD=md;',fdecl:'varying vec2 vMD;',code:`
    if(vMD.y>0.&&fract(vMD.x/vMD.y)>.5)discard;col*=.8+.25*vn(vWP.xz*2.3);`});
  LOTM=patch(new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.9,metalness:0}),{key:'lot',vc:true,code:`
    vec2 g=grd(vWP.xz);float ny=mod(g.y,18.),ex=mod(g.x,2.7),fe=max(fwidth(g.x),.02),ln=0.;
    vec3 a=L(vec3(.29,.295,.305))*(.82+.16*fb(vWP.xz*.07)+.08*fb(vWP.xz*.6)+.05*vn(vWP.xz*3.));
    if(ny<11.){ln=max(ln,1.-smoothstep(.06,.06+fe*1.5,min(ex,2.7-ex)));ln=max(ln,1.-smoothstep(.06,.06+fe*1.5,abs(ny-5.5)));}
    ln=max(ln,1.-smoothstep(.06,.06+fe*1.5,min(abs(ny),abs(ny-11.))));
    ln=mix(.09,ln,clamp(1.-fe*4.,0.,1.));col=mix(a,L(vec3(.86,.85,.8)),ln*.85)*col;`});
  TRM=patch(new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.9,metalness:0}),{key:'tr',vc:true,hole:false,code:'col*=.9+.2*vn(vWP.xz*.5+vWP.y);'});
  TRMF=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.9});
  LTM=patch(new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.5,metalness:.3}),{key:'lt',vc:true,hole:false,code:'if(vWP.y>3.8&&col.r>.6)emi=vec3(1.,.85,.6)*night*1.6;'});
  // parked cars have per-car colours: three r128 cannot share one material between instanced meshes with and without them
  CARM=patch(new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.5,metalness:.3}),{key:'car',vc:true,hole:false});}

// a faint glass copy of a building mesh: draws only the parts cut away between the camera and the hole
const GHOSTS=[];let fdT=0;
// buildings between the camera and the hole turn to glass, whole, instead of being cut open
let FM,FQ,FV,FS,FY;
function setFade(w,it,on){if(it.t===1){if(!FM){FM=new T.Matrix4();FQ=new T.Quaternion();FV=new T.Vector3();FS=new T.Vector3();FY=new T.Vector3(0,1,0)}if(it.eaten&&!on)return;FQ.setFromAxisAngle(FY,it.ry);const k=on?0:1;FM.compose(FV.set(it.x,0,it.z),FQ,FS.set(it.sx*k+1e-4,it.sy*k+1e-4,it.sx*k+1e-4));
    it.mesh.setMatrixAt(it.ii,FM);it.mesh.instanceMatrix.needsUpdate=true;return}
  const ch=w.chunks[it.ch];if(!ch||!ch.bmesh)return;const a=ch.bmesh.geometry.attributes.fd;if(!a)return;a.array.fill(on?255:0,it.v0,it.v0+it.vn);a.needsUpdate=true;
  ch.nfd=(ch.nfd||0)+(on?1:-1);ch.ghost.visible=ch.nfd>0}
function inTheWay(w,hole,R,state){const now=new Set();
  if(state==='play'||state==='menu'){const cp=E.camera.position,dx=cp.x-hole.x,dz=cp.z-hole.z,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L,y0=Math.min(R*.3,4),pad=R*.85+1;
    const x0=Math.min(hole.x,cp.x)-90,x1=Math.max(hole.x,cp.x)+90,z0=Math.min(hole.z,cp.z)-90,z1=Math.max(hole.z,cp.z)+90;
    for(let gx=Math.floor(x0/CELL);gx<=Math.floor(x1/CELL);gx++)for(let gz=Math.floor(z0/CELL);gz<=Math.floor(z1/CELL);gz++){const a=w.grid.get((gx+600)*4096+(gz+600));if(!a)continue;
      for(const idx of a){const it=w.items[idx];if(it.eaten||!(it.ring||it.t===1))continue;if(it.t===1&&!it.br)it.br=(it.s-.2)/.62;const ex=it.x-hole.x,ez=it.z-hole.z,al=ex*ux+ez*uz,lat=Math.abs(ex*uz-ez*ux);
        if(lat>it.br+pad||al<-it.br-pad||al>L+it.br)continue;
        const sA=Math.max(0,al-it.br-pad),sB=Math.min(L,al+it.br+pad);let hit=false;
        for(let sd=sA;sd<=sB&&!hit;sd+=2){const yl=y0+(cp.y-y0)*(sd/L);if(it.h<yl)continue;const px=hole.x+ux*sd,pz=hole.z+uz*sd;
          if(it.t===1?Math.hypot(px-it.x,pz-it.z)<it.br+(sd<R*2?pad:.5):inside(px,pz,it.ring)||ringDist(px,pz,it.ring)<(sd<R*2?pad:1.2))hit=true}
        if(hit)now.add(idx)}}}
  const was=w.faded||(w.faded=new Set());for(const idx of was)if(!now.has(idx))setFade(w,w.items[idx],false);for(const idx of now)if(!was.has(idx))setFade(w,w.items[idx],true);w.faded=now}
function ringDist(x,z,r){const n=r.length/2;let b=1e9;for(let i=0,j=n-1;i<n;j=i++){const ax=r[j*2],az=r[j*2+1],ex=r[i*2]-ax,ez=r[i*2+1]-az,L=ex*ex+ez*ez||1;let t=((x-ax)*ex+(z-az)*ez)/L;t=t<0?0:t>1?1:t;
  const d=(x-ax-ex*t)**2+(z-az-ez*t)**2;if(d<b)b=d}return Math.sqrt(b)}
function ghostOf(m,cx,cz){const g=new T.Mesh(m.geometry,GHOST);g.renderOrder=5;{const z=new T.Mesh(m.geometry,GHOSTZ);z.renderOrder=4;z.matrixAutoUpdate=false;z.castShadow=z.receiveShadow=false;g.add(z)}g.matrixAutoUpdate=false;g.castShadow=g.receiveShadow=false;g.visible=false;m.add(g);GHOSTS.push({g,m,cx,cz});return g}
// ---------- instanced street trees and lights ----------
let TREEG=null,LIGHTG=null,ACORNG=null,LOTLG=null;
function vcGeo(parts){const geos=[];for(const [g,c] of parts){const q=g.index?g:g;const col=lc(c),n=q.attributes.position.count,a=new Float32Array(n*3);
    for(let i=0;i<n;i++){a[i*3]=col[0];a[i*3+1]=col[1];a[i*3+2]=col[2]}q.setAttribute('color',new T.BufferAttribute(a,3));q.deleteAttribute('uv');q.deleteAttribute('normal');geos.push(q)}
  // merge indexed geometries
  let nv=0,ni=0;for(const g of geos){nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}
  const P=new Float32Array(nv*3),C=new Float32Array(nv*3),I=new Uint16Array(ni);let ov=0,oi=0;
  for(const g of geos){P.set(g.attributes.position.array,ov*3);C.set(g.attributes.color.array,ov*3);
    if(g.index)for(let i=0;i<g.index.count;i++)I[oi++]=g.index.array[i]+ov;else for(let i=0;i<g.attributes.position.count;i++)I[oi++]=i+ov;ov+=g.attributes.position.count}
  const bg=new T.BufferGeometry();bg.setAttribute('position',new T.BufferAttribute(P,3));bg.setAttribute('color',new T.BufferAttribute(C,3));bg.setIndex(new T.BufferAttribute(I,1));bg.computeBoundingSphere();return bg}
function unitGeos(){if(!CARG){const b=(w,h,d,x,y,z)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y,z);return g};
    CARG=vcGeo([[b(1.8,.75,4.4,0,.57,0),'#ffffff'],[b(1.62,.55,2.3,0,1.2,-.25),'#2b3138']])}
  if(TREEG)return;
  const sp=(r,x,y,z,sy,seg)=>{const g=new T.SphereGeometry(r,seg||7,LOW?4:5);g.scale(1,sy,1);g.translate(x,y,z);return g};
  const cy=(r0,r1,h,y,seg)=>{const g=new T.CylinderGeometry(r0,r1,h,seg||5,1);g.translate(0,y,0);return g};
  TREEG=vcGeo([[cy(.026,.04,.52,.26),'#5e4636'],[sp(.5,0,.64,0,.66),'#4f7d36'],[sp(.32,.2,.8,.12,.8),'#5f9142'],[sp(.3,-.18,.76,-.16,.8),'#45722f']]);
  const pole='#2a2f2d';
  LIGHTG=vcGeo([[cy(.09,.13,8.6,4.3,6),pole],[(()=>{const g=new T.BoxGeometry(2.2,.12,.12);g.translate(1.05,8.45,0);return g})(),pole],
    [(()=>{const g=new T.BoxGeometry(.75,.22,.38);g.translate(2.1,8.36,0);return g})(),'#3c4246'],[(()=>{const g=new T.BoxGeometry(.6,.06,.3);g.translate(2.1,8.23,0);return g})(),'#fff5d8']]);
  {const bx=(w,h,d,x,y)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y,0);return g};
   LOTLG=vcGeo([[cy(.16,.26,16,8,6),'#8d9296'],[bx(3.6,.18,.18,0,15.85),'#8d9296'],[bx(.95,.32,.6,-1.45,15.65),'#3c4246'],[bx(.95,.32,.6,1.45,15.65),'#3c4246'],[bx(.8,.06,.5,-1.45,15.46),'#fff5d8'],[bx(.8,.06,.5,1.45,15.46),'#fff5d8']])}
  ACORNG=vcGeo([[cy(.08,.12,4.2,2.1,6),'#1d2021'],[cy(.15,.15,.3,.15,8),'#1d2021'],[sp(.27,0,4.55,0,1.35,8),'#fff4d6'],[(()=>{const g=new T.ConeGeometry(.24,.3,8);g.translate(0,4.98,0);return g})(),'#1d2021']])}

// ---------- flags of the world on the Benjamin Franklin Parkway ----------
const FL={ALBANIA:[['b','#e41e20'],['e','#111',.5,.5,.3]],ALGERIA:[['v','#006233','#fff'],['c','#d21034',.5,.5,.24],['c','#fff',.555,.5,.195],['s','#d21034',.6,.5,.09]],
ARGENTINA:[['h','#74acdf','#fff','#74acdf'],['c','#f6b40e',.5,.5,.09]],ARMENIA:[['h','#d90012','#0033a0','#f2a800']],VENEZUELA:[['h','#ffcc00','#00247d','#cf142b'],['arc','#fff']],
WALES:[['h','#fff','#00ab39'],['e','#d30731',.5,.5,.32]],ISRAEL:[['b','#fff'],['r','#0038b8',0,.1,1,.13],['r','#0038b8',0,.77,1,.13],['s6','#0038b8',.5,.5,.17]],
URUGUAY:[['h','#fff','#0038a8','#fff','#0038a8','#fff','#0038a8','#fff','#0038a8','#fff'],['r','#fff',0,0,.38,.56],['c','#fcd116',.19,.28,.12]],
AUSTRALIA:[['b','#012169'],['uj',0,0,.5,.5],['s','#fff',.25,.75,.12],['s','#fff',.75,.25,.06],['s','#fff',.7,.6,.06],['s','#fff',.85,.45,.06],['s','#fff',.75,.82,.06]],
AUSTRIA:[['h','#ed2939','#fff','#ed2939']],'UNITED KINGDOM':[['uj',0,0,1,1]],'UNITED ARAB EMIRATES':[['h','#00732f','#fff','#000'],['r','#ff0000',0,0,.25,1]],
BAHAMAS:[['h','#00abc9','#fae042','#00abc9'],['t','#000',.4]],BARBADOS:[['v','#00267f','#ffc726','#00267f'],['e','#000',.5,.5,.2]],UKRAINE:[['h','#0057b7','#ffd700']],
BELGIUM:[['v','#000','#fdda24','#ef3340']],TURKEY:[['b','#e30a17'],['c','#fff',.38,.5,.25],['c','#e30a17',.42,.5,.2],['s','#fff',.6,.5,.09]],
THAILAND:[['hw',[1,1,2,1,1],'#a51931','#f4f5f8','#2d2a4a','#f4f5f8','#a51931']],BOLIVIA:[['h','#d52b1e','#f9e300','#007934']],
SWITZERLAND:[['b','#da291c'],['r','#fff',.42,.2,.16,.6],['r','#fff',.3,.42,.4,.16]],BRAZIL:[['b','#009c3b'],['dia','#ffdf00'],['c','#002776',.5,.5,.25]],
CAMEROON:[['v','#007a5e','#ce1126','#fcd116'],['s','#fcd116',.5,.5,.12]],SWEDEN:[['b','#006aa7'],['n','#fecc00',.16]],
SWAZILAND:[['hw',[3,1,8,1,3],'#3e5eb9','#ffd900','#b10c0c','#ffd900','#3e5eb9'],['e','#fff',.5,.5,.2]],POLAND:[['h','#fff','#dc143c']],
'VATICAN CITY':[['v','#ffe000','#fff'],['e','#c9a227',.75,.5,.18]],'SRI LANKA':[['b','#ffbe29'],['r','#00534e',.04,.07,.12,.86],['r','#eb7400',.17,.07,.12,.86],['r','#8d153a',.32,.07,.64,.86],['e','#ffbe29',.64,.5,.2]],
ITALY:[['v','#009246','#fff','#ce2b37']],CANADA:[['vw',[1,2,1],'#d52b1e','#fff','#d52b1e'],['leaf','#d52b1e']],SPAIN:[['hw',[1,2,1],'#aa151b','#f1bf00','#aa151b'],['e','#aa151b',.33,.5,.16]],
'SOUTH KOREA':[['b','#fff'],['c','#cd2e3a',.5,.47,.2],['r','#0047a0',.3,.5,.4,.17],['c','#0047a0',.5,.53,.18],['bars','#000']],
CHILE:[['h','#fff','#d52b1e'],['r','#0039a6',0,0,.34,.5],['s','#fff',.17,.25,.11]],CHINA:[['b','#de2910'],['s','#ffde00',.17,.27,.15],['s','#ffde00',.33,.1,.05],['s','#ffde00',.4,.2,.05],['s','#ffde00',.4,.35,.05],['s','#ffde00',.33,.45,.05]],
'SOUTH AFRICA':[['h','#e03c31','#002395'],['r','#fff',0,.38,1,.24],['r','#007749',0,.42,1,.16],['t','#fff',.42],['t','#ffb612',.38],['t','#000',.32]],SOMALIA:[['b','#4189dd'],['s','#fff',.5,.5,.2]],
COLOMBIA:[['hw',[2,1,1],'#fcd116','#003893','#ce1126']],'COSTA RICA':[['hw',[1,1,2,1,1],'#002b7f','#fff','#ce1126','#fff','#002b7f']],
SLOVENIA:[['h','#fff','#0000ff','#ff0000'],['e','#0000ff',.3,.38,.13]],'SLOVKA REPUBLIC':[['h','#fff','#0b4ea2','#ee1c25'],['e','#ee1c25',.33,.5,.18]],
CYPRUS:[['b','#fff'],['e','#d57800',.5,.42,.22],['r','#4e5b31',.36,.68,.28,.05]],'CZECH REPUBLIC':[['h','#fff','#d7141a'],['t','#11457e',.5]],
SIGNAPORE:[['h','#ef3340','#fff'],['c','#fff',.17,.25,.12],['c','#ef3340',.21,.25,.11]],SCOTLAND:[['b','#0065bd'],['x','#fff',.1]],DENMARK:[['b','#c8102e'],['n','#fff',.12]],
'DOMINICAN REPUBLIC':[['r','#002d62',0,0,.5,.5],['r','#ce1126',.5,0,.5,.5],['r','#ce1126',0,.5,.5,.5],['r','#002d62',.5,.5,.5,.5],['p','#fff',.12],['e','#00843d',.5,.5,.08]],
'RUSSIAN FEDERATION':[['h','#fff','#0039a6','#d52b1e']],ROMANIA:[['v','#002b7f','#fcd116','#ce1126']],ECUADOR:[['hw',[2,1,1],'#ffdd00','#034ea2','#ed1c24'],['e','#7a5c2e',.5,.5,.14]],
EGYPT:[['h','#ce1126','#fff','#000'],['e','#c09300',.5,.5,.1]],'PUERTO RICO':[['h','#ed0000','#fff','#ed0000','#fff','#ed0000'],['t','#0050f0',.45],['s','#fff',.15,.5,.1]],
PORTUGAL:[['vw',[2,3],'#006600','#ff0000'],['c','#ffe900',.4,.5,.17],['c','#ff0000',.4,.5,.1]],ERITREA:[['h','#12ad2b','#4189dd'],['t','#ea0437',1],['e','#ffc726',.25,.5,.12]],
ESTONIA:[['h','#0072ce','#000','#fff']],PHILIPPINES:[['h','#0038a8','#ce1126'],['t','#fff',.45],['c','#fcd116',.15,.5,.07]],PERU:[['v','#d91023','#fff','#d91023']],
ETHIOPIA:[['h','#078930','#fcdd09','#da121a'],['c','#0f47af',.5,.5,.2],['s','#fcdd09',.5,.5,.13]],FINLAND:[['b','#fff'],['n','#002f6c',.18]],
PANAMA:[['r','#fff',0,0,.5,.5],['r','#d21034',.5,0,.5,.5],['r','#005293',0,.5,.5,.5],['r','#fff',.5,.5,.5,.5],['s','#005293',.25,.25,.1],['s','#d21034',.75,.75,.1]],
PAKISTAN:[['vw',[1,3],'#fff','#01411c'],['c','#fff',.6,.5,.22],['c','#01411c',.64,.45,.2],['s','#fff',.7,.35,.07]],FRANCE:[['v','#002395','#fff','#ed2939']],
GERMANY:[['h','#000','#dd0000','#ffce00']],NORWAY:[['b','#ba0c2f'],['n','#fff',.24],['n','#00205b',.12]],NIGERIA:[['v','#008751','#fff','#008751']],
GHANA:[['h','#ce1126','#fcd116','#006b3f'],['s','#000',.5,.5,.12]],GREECE:[['h','#0d5eaf','#fff','#0d5eaf','#fff','#0d5eaf','#fff','#0d5eaf','#fff','#0d5eaf'],['r','#0d5eaf',0,0,.4,.556],['r','#fff',.16,0,.08,.556],['r','#fff',0,.24,.4,.08]],
NICARAGUA:[['h','#0067c6','#fff','#0067c6'],['e','#c9a227',.5,.5,.08]],'NEW ZEALAND':[['b','#012169'],['uj',0,0,.5,.5],['s','#cc142b',.75,.3,.06],['s','#cc142b',.68,.5,.06],['s','#cc142b',.82,.48,.06],['s','#cc142b',.75,.72,.07]],
GUATEMALA:[['v','#4997d0','#fff','#4997d0'],['e','#6c8a3a',.5,.5,.1]],HAITI:[['h','#00209f','#d21034'],['r','#fff',.38,.36,.24,.28]],NETHERLANDS:[['h','#ae1c28','#fff','#21468b']],
MOROCCO:[['b','#c1272d'],['s','#006233',.5,.5,.2]],HONDURAS:[['h','#00bce4','#fff','#00bce4'],['s','#00bce4',.5,.5,.06],['s','#00bce4',.38,.42,.05],['s','#00bce4',.62,.42,.05],['s','#00bce4',.38,.58,.05],['s','#00bce4',.62,.58,.05]],
HUNGARY:[['h','#ce2939','#fff','#477050']],MONACO:[['h','#ce1126','#fff']],MEXICO:[['v','#006847','#fff','#ce1126'],['e','#8c6c3e',.5,.5,.12]],
ICELAND:[['b','#02529c'],['n','#fff',.24],['n','#dc1e35',.12]],INDIA:[['h','#ff9933','#fff','#138808'],['c','#000080',.5,.5,.12],['c','#fff',.5,.5,.1]],
MALAYSIA:[['h','#cc0001','#fff','#cc0001','#fff','#cc0001','#fff','#cc0001','#fff','#cc0001','#fff','#cc0001','#fff','#cc0001','#fff'],['r','#010066',0,0,.5,.57],['c','#ffcc00',.2,.28,.16],['c','#010066',.24,.28,.14],['s','#ffcc00',.36,.28,.09]],
MALAWAI:[['h','#000','#ce1126','#339e35'],['c','#ce1126',.5,.2,.14]],IRELAND:[['v','#169b62','#fff','#ff883e']],'IVORY COAST':[['v','#f77f00','#fff','#009e60']],
LUXEMBOURG:[['h','#ed2939','#fff','#00a1de']],LITHUANIA:[['h','#fdb913','#006a44','#c1272d']],JAMAICA:[['b','#009b3a'],['t','#000',.45],['tf','#000',.45],['x','#fed100',.09]],
JAPAN:[['b','#fff'],['c','#bc002d',.5,.5,.3]],LIBERIA:[['h','#bf0a30','#fff','#bf0a30','#fff','#bf0a30','#fff','#bf0a30','#fff','#bf0a30','#fff','#bf0a30'],['r','#002868',0,0,.4,.455],['s','#fff',.2,.23,.12]],
JORDAN:[['h','#000','#fff','#007a3d'],['t','#ce1126',.5],['s','#fff',.17,.5,.05]],KENYA:[['hw',[6,1,6,1,6],'#000','#fff','#bb0000','#fff','#006600'],['e','#bb0000',.5,.5,.18],['r','#000',.47,.3,.06,.4]],
LATIVA:[['hw',[2,1,2],'#9e3039','#fff','#9e3039']],LEBANON:[['hw',[1,2,1],'#ee161f','#fff','#ee161f'],['tree','#00a850']],
US:[['h','#b22234','#fff','#b22234','#fff','#b22234','#fff','#b22234','#fff','#b22234','#fff','#b22234','#fff','#b22234'],['r','#3c3b6e',0,0,.4,.54],['dots','#fff']],
PA:[['b','#002868'],['e','#c9a227',.5,.5,.26],['r','#7a5c2e',.3,.42,.4,.12]],PHILLY:[['vw',[1,1,1],'#4f86c6','#ffd100','#4f86c6'],['e','#ffd100',.5,.48,.16],['e','#4f86c6',.5,.52,.08]]};
let FLAGTEX=null;const FLIDX={};
function flagAtlas(){if(FLAGTEX)return;const keys=Object.keys(FL),cols=10,W=120,H=80;const cv=document.createElement('canvas');cv.width=cols*W;cv.height=Math.ceil(keys.length/cols)*H;const x=cv.getContext('2d');
  keys.forEach((k,i)=>{FLIDX[k]=i;const ox=(i%cols)*W,oy=Math.floor(i/cols)*H;x.save();x.translate(ox,oy);x.beginPath();x.rect(0,0,W,H);x.clip();
    for(const op of FL[k]){const t=op[0];
      if(t==='b'){x.fillStyle=op[1];x.fillRect(0,0,W,H)}
      else if(t==='h'||t==='v'||t==='hw'||t==='vw'){const w=t.endsWith('w')?op[1]:null,cs=op.slice(w?2:1),tot=w?w.reduce((a,b)=>a+b,0):cs.length;let acc=0;
        cs.forEach((c,j)=>{const f=(w?w[j]:1)/tot;x.fillStyle=c;if(t[0]==='h')x.fillRect(0,Math.floor(acc*H),W,Math.ceil(f*H)+1);else x.fillRect(Math.floor(acc*W),0,Math.ceil(f*W)+1,H);acc+=f})}
      else if(t==='r'){x.fillStyle=op[1];x.fillRect(op[2]*W,op[3]*H,op[4]*W,op[5]*H)}
      else if(t==='c'){x.fillStyle=op[1];x.beginPath();x.arc(op[2]*W,op[3]*H,op[4]*H,0,7);x.fill()}
      else if(t==='e'){x.fillStyle=op[1];x.beginPath();x.ellipse(op[2]*W,op[3]*H,op[4]*H*.8,op[4]*H,0,0,7);x.fill()}
      else if(t==='s'||t==='s6'){const n=t==='s6'?6:5,r=op[4]*H;x.fillStyle=op[1];x.beginPath();for(let q=0;q<n*2;q++){const a=q*Math.PI/n-Math.PI/2,rr=q%2?r*.42:r;x.lineTo(op[2]*W+Math.cos(a)*rr,op[3]*H+Math.sin(a)*rr)}x.fill()}
      else if(t==='t'){x.fillStyle=op[1];x.beginPath();x.moveTo(0,0);x.lineTo(op[2]*W,H/2);x.lineTo(0,H);x.fill()}
      else if(t==='tf'){x.fillStyle=op[1];x.beginPath();x.moveTo(W,0);x.lineTo(W-op[2]*W,H/2);x.lineTo(W,H);x.fill()}
      else if(t==='n'){const th=op[2]*H;x.fillStyle=op[1];x.fillRect(W*.36-th/2,0,th,H);x.fillRect(0,H/2-th/2,W,th)}
      else if(t==='p'){const th=op[2]*H;x.fillStyle=op[1];x.fillRect(W/2-th/2,0,th,H);x.fillRect(0,H/2-th/2,W,th)}
      else if(t==='x'){x.strokeStyle=op[1];x.lineWidth=op[2]*H*2;x.beginPath();x.moveTo(0,0);x.lineTo(W,H);x.moveTo(W,0);x.lineTo(0,H);x.stroke()}
      else if(t==='dia'){x.fillStyle=op[1];x.beginPath();x.moveTo(W*.08,H/2);x.lineTo(W/2,H*.1);x.lineTo(W*.92,H/2);x.lineTo(W/2,H*.9);x.fill()}
      else if(t==='uj'){const X=op[1]*W,Y=op[2]*H,w=op[3]*W,h=op[4]*H;x.save();x.beginPath();x.rect(X,Y,w,h);x.clip();x.fillStyle='#012169';x.fillRect(X,Y,w,h);
        x.lineCap='butt';x.strokeStyle='#fff';x.lineWidth=h*.2;x.beginPath();x.moveTo(X,Y);x.lineTo(X+w,Y+h);x.moveTo(X+w,Y);x.lineTo(X,Y+h);x.stroke();
        x.strokeStyle='#c8102e';x.lineWidth=h*.07;x.stroke();x.fillStyle='#fff';x.fillRect(X+w/2-h*.17,Y,h*.34,h);x.fillRect(X,Y+h/2-h*.17,w,h*.34);
        x.fillStyle='#c8102e';x.fillRect(X+w/2-h*.1,Y,h*.2,h);x.fillRect(X,Y+h/2-h*.1,w,h*.2);x.restore()}
      else if(t==='arc'){x.fillStyle=op[1];for(let q=0;q<8;q++){const a=Math.PI*(1.15+q*.1);x.beginPath();x.arc(W/2+Math.cos(a)*H*.22,H*.55+Math.sin(a)*H*.22,2.4,0,7);x.fill()}}
      else if(t==='bars'){x.fillStyle=op[1];[[.18,.2,-.6],[.82,.2,.6],[.18,.8,.6],[.82,.8,-.6]].forEach(([a,b,r])=>{x.save();x.translate(a*W,b*H);x.rotate(r);for(let q=0;q<3;q++)x.fillRect(-9,-7+q*5,18,3);x.restore()})}
      else if(t==='leaf'){x.fillStyle=op[1];x.beginPath();const cx=W/2,cy=H/2,s=H*.3;x.moveTo(cx,cy-s);for(let q=0;q<=10;q++){const a=-Math.PI/2+q*Math.PI*2/10,rr=q%2?s*.5:s;x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*.9)}x.fill();x.fillRect(cx-2,cy,4,s*1.1)}
      else if(t==='tree'){x.fillStyle=op[1];x.beginPath();x.moveTo(W/2,H*.27);x.lineTo(W*.36,H*.72);x.lineTo(W*.64,H*.72);x.fill()}
      else if(t==='dots'){x.fillStyle=op[1];for(let a=0;a<5;a++)for(let b=0;b<6;b++){x.beginPath();x.arc(4+b*8+(a%2)*4,4+a*8.5,1.6,0,7);x.fill()}}}
    x.restore()});
  FLAGTEX=new T.CanvasTexture(cv);FLAGTEX.encoding=T.sRGBEncoding;FLAGTEX.anisotropy=4;FLAGTEX.userData={cols,rows:Math.ceil(keys.length/cols)};
  FLM=patch(new T.MeshStandardMaterial({map:FLAGTEX,side:T.DoubleSide,roughness:.8}),{key:'fl',hole:false,vdecl:'uniform float tm;',
    vbody:'transformed.z+=sin(position.x*2.4-tm*5.+position.y)*.16*position.x/2.7;transformed.y-=position.x*position.x*.012;',code:''})}
function flagMesh(key){const i=FLIDX[key]!=null?FLIDX[key]:FLIDX.US,{cols,rows}=FLAGTEX.userData,u0=(i%cols)/cols,v1=1-Math.floor(i/cols)/rows,du=1/cols,dv=1/rows;
  const g=new T.PlaneGeometry(2.7,1.8,6,2);g.translate(1.35,0,0);const uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,u0+uv.getX(k)*du,v1-dv+uv.getY(k)*dv);
  const m=new T.Mesh(g,FLM);m.castShadow=true;return m}

// ---------- the worlds ----------
const MAPS={cc:{file:'data/philly-cc.json',name:'Philadelphia'},sports:{file:'data/philly-sports.json',name:'South Philly sports complex'}};
let W=null;  // the world being played
const worlds={};
async function loadMap(key,prog){
  if(worlds[key]&&worlds[key].ready)return worlds[key];
  if(worlds[key]&&worlds[key].p)return worlds[key].p;
  const w=worlds[key]={key,ready:false};
  w.p=(async()=>{prog&&prog(.02);const r=await fetch(MAPS[key].file);if(!r.ok)throw new Error('map '+r.status);const d=await r.json();prog&&prog(.25);await build(w,d,f=>prog&&prog(.25+f*.75));w.ready=true;return w})();
  try{return await w.p}catch(e){delete worlds[key];throw e}}

async function build(w,d,prog){
  E=window.ENG;T=window.THREE;makeMats();unitGeos();flagAtlas();
  const N=d.names,[bx0,bz0,bx1,bz1]=d.bbox;w.d=d;w.bbox={x0:bx0,z0:bz0,x1:bx1,z1:bz1};
  w.x0=bx0-CH;w.z0=bz0-CH;w.nx=Math.ceil((bx1-bx0)/CH)+3;w.nz=Math.ceil((bz1-bz0)/CH)+3;
  w.chunks=[];for(let i=0;i<w.nx*w.nz;i++)w.chunks.push({i,cx:w.x0+(Math.floor(i/w.nz)+.5)*CH,cz:w.z0+(i%w.nz+.5)*CH,gb:null,curbs:[],items:[],trees:[],lights:[]});
  const chunkAt=(x,z)=>{const cx=Math.max(0,Math.min(w.nx-1,Math.floor((x-w.x0)/CH))),cz=Math.max(0,Math.min(w.nz-1,Math.floor((z-w.z0)/CH)));return w.chunks[cx*w.nz+cz]};
  w.chunkAt=chunkAt;w.items=[];w.grid=new Map();w.group=new T.Group();w.group.name='real-'+w.key;w.names={};w.lm=[];w.custom=[];
  const addItem=it=>{it.idx=w.items.length;w.items.push(it);const k=gkey(it.x,it.z);let a=w.grid.get(k);if(!a)w.grid.set(k,a=[]);a.push(it.idx);if(it.name)(w.names[it.name]||(w.names[it.name]=[])).push(it.idx);return it};
  w.addItem=addItem;

  // ---- buildings ----
  const skip=new Set(),gone=new Set();const special={};
  const CBP=GEO(39.90610,-75.16650);
  d.b.forEach((b,bi)=>{const nm=b[2]>=0?N[b[2]]:'';if(nm==='City Hall'||nm==='Lincoln Financial Field'||nm==='Wells Fargo Center'&&w.key==='sports'){skip.add(bi);(special[nm]||(special[nm]=[])).push(bi)}else if(nm==='Liberty Bell Pavilion')gone.add(bi);
    // the ballpark comes in the data as a blob and a dozen 41 m columns: it is modelled by hand instead
    else if(w.key==='sports'&&b[0]===411&&b[1]===740){const r0=dec(b[3]);if(r0.length>=6){const c0=cen(r0);if(Math.hypot(c0.x-CBP.x,c0.z-CBP.z)<240){skip.add(bi);(special.CBP||(special.CBP=[])).push(bi)}}}});  // the 1976 pavilion was torn down in 2006: the bell stands in the open here
  // buildings the data leaves unnamed but everybody knows
  const nameAt=[[GEO(39.95330,-75.15905),'Reading Terminal Market'],[GEO(39.95190,-75.14200),"Elfreth's Alley"],[GEO(39.95055,-75.14620),'Betsy Ross House']];
  const renamed={};
  for(const [p,nm] of nameAt){let best=-1,ba=1e9;d.b.forEach((b,bi)=>{if(Math.abs(b[3][0]/10-p.x)>250||Math.abs(b[3][1]/10-p.z)>250)return;const r=dec(b[3]);if(inside(p.x,p.z,r)){const a=Math.abs(area(r));if(a<ba){ba=a;best=bi}}});if(best>=0)renamed[best]=nm}
  const t0=performance.now(),bfp=new Map(),addFp=(x,z,A)=>{const k=gkey(x,z);let a=bfp.get(k);if(!a)bfp.set(k,a=[]);a.push(x,z,A)};
  for(let bi=0;bi<d.b.length;bi++){
    if(bi%2500===0){prog(bi/d.b.length*.7);await tick()}
    if(gone.has(bi))continue;
    if(skip.has(bi)){const r0=dec(d.b[bi][3]);if(r0.length>=6){const c0=cen(r0);addFp(c0.x,c0.z,(w.key==='sports'?-1:1)*Math.abs(area(r0)))}continue}const b=d.b[bi];
    let outer=dec(b[3]);if(outer.length<6)continue;let A=area(outer);if(A>0)outer=rev(outer);A=Math.abs(A);
    const holes=[];for(let k=4;k<b.length;k++){let hr=dec(b[k]);if(hr.length<6)continue;if(area(hr)<0)hr=rev(hr);holes.push(hr)}
    let h=b[0]/10,mh=b[1]/10;let name=renamed[bi]||(b[2]>=0?N[b[2]]:'');
    if(/Eastern State Penitentiary/i.test(name))name='Eastern State Penitentiary';if(/Museum of Art \(PMA\)/.test(name))name='Philadelphia Museum of Art';
    const c=cen(outer),ch=chunkAt(c.x,c.z);if(!ch.gb)ch.gb=new GB();addFp(c.x,c.z,A);
    const r=RNG(bi*7919+13),st=style(h,A,name,r),vr=(r()*250)|0;
    if(name==='Independence Hall'){mh=h}  // its steeple is modelled by hand
    const gb=ch.gb,v0=gb.n,i0=gb.i.length;
    if(name==='Philadelphia Museum of Art'){const up=9,ring=outer.map((v,i)=>v),lift=r=>{const q=r.slice();return q};
      // the stone terrace the museum stands on, and the 72 Rocky Steps down to Eakins Oval
      const tc=cen(outer),toCH={x:-tc.x,z:-tc.z},tl=Math.hypot(toCH.x,toCH.z);toCH.x/=tl;toCH.z/=tl;
      prism(gb,scaleRing(outer,tc,1.22),0,up,lc('#cdb68c'),lc('#d8c9a8'),4,vr);
      let edge=0;for(let i=0;i<outer.length;i+=2)edge=Math.max(edge,(outer[i]-tc.x)*toCH.x+(outer[i+1]-tc.z)*toCH.z);edge*=1.22;
      const sr=Math.atan2(toCH.z,toCH.x);for(let k=0;k<12;k++){const d=edge+k*3.4+1.7,cx=tc.x+toCH.x*d,cz=tc.z+toCH.z*d,y1=up*(1-(k+1)/13);
        prism(gb,boxRing(cx,cz,1.7,k<6?34:30,-sr),0,Math.max(.4,y1+.7),lc('#cbbf9f'),lc(k%3?'#d6cbb0':'#bfb294'),4,vr)}
      const top=outer.slice();for(let i=1;i<top.length;i+=2);
      walls(gb,outer,up,up+h,st.w,st.k,vr);for(const r of holes)walls(gb,r,up,up+h,st.w,st.k,vr);cap(gb,outer,holes,up+h,st.r,3,vr);h+=up}
    else building(gb,outer,holes,h,mh,st,vr);
    let br=0;for(let i=0;i<outer.length;i+=2)br=Math.max(br,Math.hypot(outer[i]-c.x,outer[i+1]-c.z));
    const s=name==='Reading Terminal Market'?44:sizeOf(A,h,br);
    const it=addItem({t:0,ch:ch.i,x:c.x,z:c.z,s,h:Math.max(h,mh*.6),name:name||genericName(h,A,st.k,mh>h+6),named:!!name,v0,vn:gb.n-v0,i0,in:gb.i.length-i0});
    it.ring=outer;it.br=br;
    if(/Boat ?Club|Barge Club|Rowing Association|Boathouse Row/i.test(name))it.group='Boathouse Row'}
  prog(.72);await tick();
  for(const ch of w.chunks){if(!ch.gb)continue;const g=ch.gb.geo();ch.gb=null;{const a=new T.BufferAttribute(new Uint8Array(g.attributes.position.count),1,true);a.usage=T.DynamicDrawUsage;g.setAttribute('fd',a)}const m=new T.Mesh(g,BMAT);m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;w.group.add(m);ch.bmesh=m;ch.ghost=ghostOf(m,ch.cx,ch.cz)}
  console.log('buildings',d.b.length,(performance.now()-t0|0)+'ms');

  // ---- ground: blocks (sidewalks), parks, rivers, street paint, street mask ----
  const sw=new GB(),swc=lc('#ffffff'),swe=lc('#c9c4ba');
  for(const cb of d.curbs){let r=dec(cb[0]);if(r.length<6)continue;if(area(r)>0)r=rev(r);walls(sw,r,0,.16,swe,0,0);cap(sw,r,[],.16,swc,0,0);
    const c=cen(r);chunkAt(c.x,c.z).curbs.push(r)}
  const gm=(gb,mat,name)=>{const g=gb.geo();g.deleteAttribute('bk');const m=new T.Mesh(g,mat);m.receiveShadow=true;m.name=name;m.matrixAutoUpdate=false;w.group.add(m);return m};
  gm(sw,SWM,'sidewalks');prog(.78);await tick();
  const pk=new GB(),pkc=lc('#ffffff');w.parks=[];
  for(const p of d.parks){let r=dec(p[1]);if(r.length<6)continue;if(area(r)>0)r=rev(r);const holes=p.slice(2).map(dec).filter(x=>x.length>=6).map(x=>area(x)<0?rev(x):x);
    cap(pk,r,holes,.18,pkc,0,0);w.parks.push({name:p[0]>=0?N[p[0]]:'',r,c:cen(r),A:-area(r)})}
  gm(pk,PKM,'parks');
  // ---- open blocks (Independence Mall, plazas, empty lots): a lawn inside the sidewalk, with trees ----
  {const lw=new GB(),lwc=lc('#ffffff'),lotG=new GB(),LOTS=w.key==='sports',lawnR=[];let nl=0,nt=0,ncar=0;const R2=RNG(4242);
    const VEN=LOTS?[GEO(39.90080,-75.16750),GEO(39.90610,-75.16650),GEO(39.90120,-75.17200)]:[];w.ven=VEN;
    for(const ch of w.chunks)for(const r of ch.curbs){const Ab=-area(r);if(Ab<1800||Ab>(LOTS?8e5:2.5e5))continue;
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<r.length;i+=2){x0=Math.min(x0,r[i]);x1=Math.max(x1,r[i]);z0=Math.min(z0,r[i+1]);z1=Math.max(z1,r[i+1])}
      const near=[];let cov=0;
      for(let gx=Math.floor(x0/CELL)-1;gx<=Math.floor(x1/CELL)+1;gx++)for(let gz=Math.floor(z0/CELL)-1;gz<=Math.floor(z1/CELL)+1;gz++){const a=bfp.get((gx+600)*4096+(gz+600));if(!a)continue;
        for(let i=0;i<a.length;i+=3){near.push(a[i],a[i+1],Math.abs(a[i+2]));if(inside(a[i],a[i+1],r))cov+=Math.max(0,a[i+2])}}
      cov/=Ab;if(cov>.42)continue;
      const c=cen(r);if(w.parks.some(p=>inside(c.x,c.z,p.r)))continue;
      const k=Math.max(.55,1-6/Math.sqrt(Ab/Math.PI));let inr=scaleRing(r,c,k),ok=true;for(let i=0;i<inr.length;i+=2)if(!inside(inr[i],inr[i+1],r)){ok=false;break}
      if(!ok&&LOTS){inr=r;ok=true}
      if(!ok)continue;const clear=(x,z,m)=>{for(let i=0;i<near.length;i+=3){const rr=Math.sqrt(near[i+2]/Math.PI)*1.15+m;if((x-near[i])**2+(z-near[i+1])**2<rr*rr)return false}return true};
      if(LOTS){cap(lotG,inr,[],.175,lwc,0,0);nl++;lawnR.push({name:'',r:inr,c,A:Ab,lot:true});
        // a planting strip with trees round the edge of the lot
        const n0r=inr.length/2,planted=[];for(let i=0;i<n0r;i++){const j=(i+1)%n0r,ax=inr[i*2],az=inr[i*2+1],ex=inr[j*2]-ax,ez=inr[j*2+1]-az,el=Math.hypot(ex,ez);if(el<20)continue;const qx=ex/el,qz=ez/el;
          for(let t=8;t<el-8;t+=14+R2()*6){let px=ax+qx*t-qz*2.4,pz=az+qz*t+qx*2.4;if(!inside(px,pz,inr)){px=ax+qx*t+qz*2.4;pz=az+qz*t-qx*2.4}if(!inside(px,pz,inr)||!clear(px,pz,3))continue;chunkAt(px,pz).trees.push(px,pz,12+(R2()*14|0));planted.push(px,pz);nt++}}
        // parking spaces on the same grid the lot paint uses (2.7 m wide, two rows per 18 m), about two-thirds full on game day
        let e0=1e9,e1=-1e9,n0=1e9,n1=-1e9;for(let i=0;i<inr.length;i+=2){const e=inr[i]*GE.x+inr[i+1]*GE.z,n=inr[i]*GN.x+inr[i+1]*GN.z;e0=Math.min(e0,e);e1=Math.max(e1,e);n0=Math.min(n0,n);n1=Math.max(n1,n)}
        const ryA=Math.atan2(GN.x,GN.z);
        // tall lot lights between back-to-back rows, every third row, 45 m apart
        for(let rb=Math.floor(n0/18)*18;rb<n1;rb+=18){if(Math.round(rb/18)%3)continue;for(let e=Math.floor(e0/45)*45+22.5;e<e1;e+=45){const n=rb+5.5,x=e*GE.x+n*GN.x,z=e*GE.z+n*GN.z;
          if(!inside(x,z,inr)||!clear(x,z,3)||ringDist(x,z,inr)<6)continue;const ch2=chunkAt(x,z);(ch2.plights||(ch2.plights=[])).push(x,z)}}
        // game day: the lots next to the stadiums are busy, the far ones mostly empty
        for(let rb=Math.floor(n0/18)*18;rb<n1;rb+=18)for(const [dn,ry] of [[2.75,ryA],[8.25,ryA+Math.PI]])for(let e=Math.floor(e0/2.7)*2.7+1.35;e<e1;e+=2.7){
          const n=rb+dn,x=e*GE.x+n*GN.x,z=e*GE.z+n*GN.z;let dv=1e9;for(const v of VEN)dv=Math.min(dv,Math.hypot(x-v.x,z-v.z));
          if(R2()>Math.max(.02,Math.min(.36,.5-dv/650))*(LOW?.8:1))continue;
          if(Math.round(rb/18)%3===0){const pe=((e-22.5)%45+45)%45;if(pe<2.8||pe>42.2)continue}
          if(!inside(x,z,inr)||!clear(x,z,2.5)||ringDist(x,z,inr)<(inr===r?5:4.6))continue;const ch2=chunkAt(x,z);(ch2.cars||(ch2.cars=[])).push(x,z,ry+(R2()-.5)*.06);ncar++}
        continue}
      cap(lw,inr,[],.175,lwc,0,0);nl++;lawnR.push({name:'',r:inr,c,A:Ab});
      const want=Math.min(70,Math.round(Ab*(1-cov*1.8)/420));let tries=0,got=0;
      while(got<want&&tries++<want*6){const x=x0+R2()*(x1-x0),z=z0+R2()*(z1-z0);if(!inside(x,z,inr)||!clear(x,z,4))continue;
        if(R2()<.3&&Math.abs(((x-c.x)*Math.cos(GA)-(z-c.z)*Math.sin(GA)))<4)continue;  // leave a path through the middle
        chunkAt(x,z).trees.push(x,z,14+(R2()*26|0));got++;nt++}}
    if(nl&&!LOTS){const g=lw.geo();g.deleteAttribute('bk');const m=new T.Mesh(g,PKM);m.receiveShadow=true;m.name='lawns';m.matrixAutoUpdate=false;w.group.add(m)}
    if(nl&&LOTS){const g=lotG.geo();g.deleteAttribute('bk');const m=new T.Mesh(g,LOTM);m.receiveShadow=true;m.name='lots';m.matrixAutoUpdate=false;w.group.add(m)}
    for(const q of lawnR)w.parks.push(q);
    console.log('open blocks',nl,'extra trees',nt,'parked cars',ncar)}
  const wt=new GB(),wc=lc('#ffffff');for(const p of d.water){let r=dec(p[1]);if(r.length<6)continue;if(area(r)>0)r=rev(r);const holes=p.slice(2).map(dec).filter(x=>x.length>=6).map(x=>area(x)<0?rev(x):x);cap(wt,r,holes,.2,wc,0,0)}
  {const g=wt.geo();g.deleteAttribute('color');g.deleteAttribute('bk');const m=new T.Mesh(g,WTM);m.receiveShadow=true;m.matrixAutoUpdate=false;w.group.add(m)}
  prog(.82);await tick();
  streets(w,d,chunkAt);prog(.88);await tick();

  // ---- street trees and lights (instanced per chunk) ----
  const tr=d.trees;for(let i=0;i<tr.length;i+=3){const x=tr[i]/10,z=tr[i+1]/10;chunkAt(x,z).trees.push(x,z,tr[i+2])}
  const lt=d.lights;for(let i=0;i<lt.length;i+=2){const x=lt[i]/10,z=lt[i+1]/10;chunkAt(x,z).lights.push(x,z)}
  const M4=new T.Matrix4(),Q=new T.Quaternion(),V=new T.Vector3(),S=new T.Vector3(),Y=new T.Vector3(0,1,0),CL=new T.Color();
  const TINT=['#ffffff','#e8f2d8','#f4ffe6','#dfe9c9','#fff6dc','#d5e6c4'].map(c=>new T.Color(c));
  for(const ch of w.chunks){
    if(ch.trees.length){const n=ch.trees.length/3,im=new T.InstancedMesh(TREEG,TRM,n);im.castShadow=true;im.receiveShadow=false;im.frustumCulled=true;
      const r=RNG(ch.i*31+7);
      for(let k=0;k<n;k++){const x=ch.trees[k*3],z=ch.trees[k*3+1];let dbh=ch.trees[k*3+2]||8+r()*6;const cr=Math.min(7.5,1.1+dbh*.11),ht=Math.min(25,3.8+dbh*.37);
        const ry=r()*6.28;Q.setFromAxisAngle(Y,ry);M4.compose(V.set(x,0,z),Q,S.set(cr*2,ht,cr*2));im.setMatrixAt(k,M4);im.setColorAt(k,TINT[(r()*TINT.length)|0]);
        addItem({t:1,ch:ch.i,x,z,s:cr*.62+.2,h:ht,name:'Tree',mesh:im,ii:k,ry,sx:cr*2,sy:ht})}
      im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;
      im.geometry.boundingSphere=null;computeInstBounds(im,ch);w.group.add(im);ch.tmesh=im}
    if(ch.lights.length){const n=ch.lights.length/2,r=RNG(ch.i*17+3);const ac=[],cb=[];
      for(let k=0;k<n;k++){const x=ch.lights[k*2],z=ch.lights[k*2+1];(Math.hypot(x,z)<1500?ac:cb).push(x,z)}
      for(const [arr,geo,nm,hh,s] of [[ac,ACORNG,'Street lamp',4.8,.45],[cb,LIGHTG,'Street light',8.6,.5]]){if(!arr.length)continue;const m=arr.length/2,im=new T.InstancedMesh(geo,LTM,m);im.castShadow=!LOW;
        for(let k=0;k<m;k++){const x=arr[k*2],z=arr[k*2+1],ry=Math.round(r()*4)*Math.PI/2+GA;Q.setFromAxisAngle(Y,ry);M4.compose(V.set(x,0,z),Q,S.set(1,1,1));im.setMatrixAt(k,M4);
          addItem({t:2,ch:ch.i,x,z,s,h:hh,name:nm,mesh:im,ii:k,ry,sx:1,sy:1})}
        im.instanceMatrix.needsUpdate=true;computeInstBounds(im,ch);w.group.add(im);(ch.lmesh||(ch.lmesh=[])).push(im)}}
    if(ch.plights&&ch.plights.length){const m=ch.plights.length/2,im=new T.InstancedMesh(LOTLG,LTM,m),r=RNG(ch.i*29+5);im.castShadow=!LOW;
      for(let k=0;k<m;k++){const x=ch.plights[k*2],z=ch.plights[k*2+1],ry=GA+Math.atan2(GN.x,GN.z)*0;Q.setFromAxisAngle(Y,Math.atan2(GE.x,GE.z));M4.compose(V.set(x,0,z),Q,S.set(1,1,1));im.setMatrixAt(k,M4);
        addItem({t:2,ch:ch.i,x,z,s:.6,h:16,name:'Lot light',mesh:im,ii:k,ry:Math.atan2(GE.x,GE.z),sx:1,sy:1})}
      im.instanceMatrix.needsUpdate=true;computeInstBounds(im,ch);w.group.add(im);(ch.lmesh||(ch.lmesh=[])).push(im)}
    if(ch.cars&&ch.cars.length){const n=ch.cars.length/3,im=new T.InstancedMesh(CARG,CARM,n),r=RNG(ch.i*53+11);im.castShadow=false;
      const CC=['#f2f2f2','#1d1f22','#9ea4aa','#5b6066','#b8202a','#1f4e8c','#004c54','#e8e2d0','#3c5a3a','#c9c2b5'].map(c=>new T.Color(c));
      for(let k=0;k<n;k++){const x=ch.cars[k*3],z=ch.cars[k*3+1],ry=ch.cars[k*3+2];Q.setFromAxisAngle(Y,ry);M4.compose(V.set(x,0,z),Q,S.set(1,1,1));im.setMatrixAt(k,M4);im.setColorAt(k,CC[(r()*CC.length)|0]);
        addItem({t:2,ch:ch.i,x,z,s:1.95,h:1.5,name:'Parked car',mesh:im,ii:k,ry,sx:1,sy:1})}
      im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;computeInstBounds(im,ch);w.group.add(im);ch.cmesh=im}}
  prog(.94);await tick();

  // ---- hand-made landmarks ----
  landmarks(w,d,special);
  border(w);
  w.items.forEach(it=>{if(it.t===0&&it.group){(w.groups||(w.groups={}))[it.group]=(w.groups[it.group]||[]).concat(it.idx)}});
  prog(1)}

// the edge of the map: a striped jersey barrier all the way round
function border(w){const b=w.bbox,cv=document.createElement('canvas');cv.width=64;cv.height=16;const x=cv.getContext('2d');
  x.fillStyle='#f4f1ea';x.fillRect(0,0,64,16);x.fillStyle='#e0552b';for(let i=-16;i<64;i+=16){x.beginPath();x.moveTo(i,16);x.lineTo(i+8,0);x.lineTo(i+16,0);x.lineTo(i+8,16);x.fill()}
  const tx=new T.CanvasTexture(cv);tx.wrapS=T.RepeatWrapping;tx.encoding=T.sRGBEncoding;
  const sides=[[b.x0,b.z0,b.x1,b.z0],[b.x1,b.z0,b.x1,b.z1],[b.x1,b.z1,b.x0,b.z1],[b.x0,b.z1,b.x0,b.z0]];
  for(const [ax,az,bx,bz] of sides){const L=Math.hypot(bx-ax,bz-az),t=tx.clone();t.needsUpdate=true;t.repeat.set(L/3,1);
    const m=new T.Mesh(new T.BoxGeometry(L,1.2,.7),new T.MeshStandardMaterial({map:t,roughness:.7}));m.position.set((ax+bx)/2,.6,(az+bz)/2);m.rotation.y=-Math.atan2(bz-az,bx-ax);m.receiveShadow=true;w.group.add(m)}}
function computeInstBounds(im,ch){const g=im.geometry;im.boundingSphere=null;
  // InstancedMesh frustum culling uses the geometry's sphere; give each chunk its own copy covering the chunk
  const s=new T.Sphere(new T.Vector3(ch.cx,10,ch.cz),CH*.75+30);im.geometry=g.clone();im.geometry.boundingSphere=s}

// streets: a mask texture for the ground shader (asphalt where the streets are), paint, crosswalks, and a graph for traffic
function streets(w,d,chunkAt){
  const N=d.names,WD={1:22,2:15,3:12,4:10,5:7.5,6:6,9:9,10:9,12:4,13:5,14:5,15:3,18:6};
  const segs=w.segs=[],nodes=w.nodes=new Map(),nk=(x,z)=>Math.round(x/2)*100003+Math.round(z/2);
  for(const s of d.streets){const p=dec(s[2]);if(p.length<4)continue;const cls=s[0],len=[0];for(let i=2;i<p.length;i+=2)len.push(len[len.length-1]+Math.hypot(p[i]-p[i-2],p[i+1]-p[i-3]));
    const seg={p,cls,name:s[1]>=0?N[s[1]]:'',ow:s[3]||0,len,L:len[len.length-1],w:WD[cls]||7};if(seg.L<1)continue;seg.i=segs.length;segs.push(seg);
    for(const e of [0,1]){const x=e?p[p.length-2]:p[0],z=e?p[p.length-1]:p[1],k=nk(x,z);let a=nodes.get(k);if(!a)nodes.set(k,a=[]);a.push({s:seg.i,e})}
    const m=pointAt(seg,seg.L/2);seg.mx=m.x;seg.mz=m.z;const ch=chunkAt(m.x,m.z);(ch.segs||(ch.segs=[])).push(seg.i)}
  w.nk=nk;
  // mask texture
  const S=LOW?2048:4096,bb=w.bbox,mw=bb.x1-bb.x0+600,mhh=bb.z1-bb.z0+600,ox=bb.x0-300,oz=bb.z0-300,sc=S/Math.max(mw,mhh);
  const cv=document.createElement('canvas');cv.width=cv.height=S;const x=cv.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,S,S);x.strokeStyle='#fff';x.lineCap='round';x.lineJoin='round';
  for(const s of segs){if(s.cls===12||s.cls===15)continue;x.lineWidth=Math.max(1.5,s.w*sc*(s.cls<=3?2.2:1.7));x.beginPath();for(let i=0;i<s.p.length;i+=2){const X=(s.p[i]-ox)*sc,Y=(s.p[i+1]-oz)*sc;i?x.lineTo(X,Y):x.moveTo(X,Y)}x.stroke()}
  if(w.mask)w.mask.dispose();w.mask=new T.CanvasTexture(cv);w.mask.minFilter=T.LinearMipmapLinearFilter;w.mask.anisotropy=4;w.maskB=[ox,oz,S/sc,S/sc];
  // paint
  const gb=new GB(),Y=lc('#e8b923'),Wt=lc('#efefea'),MD=[];
  const quad=(ax,az,bx,bz,hw,c,d0,d1,dash)=>{const dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz)||1,nx=-dz/L*hw,nz=dx/L*hw,y=.03;
    const a=gb.v(ax+nx,y,az+nz,c,0,0),b=gb.v(ax-nx,y,az-nz,c,0,0),cc=gb.v(bx-nx,y,bz-nz,c,0,0),dd=gb.v(bx+nx,y,bz+nz,c,0,0);MD.push(d0,dash,d0,dash,d1,dash,d1,dash);gb.i.push(a,cc,b,a,dd,cc)};
  const line=(s,off,hw,c,dash,trim)=>{const p=s.p;for(let i=2;i<p.length;i+=2){let ax=p[i-2],az=p[i-1],bx=p[i],bz=p[i+1];const dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);if(L<.5)continue;
      const ux=dx/L,uz=dz/L,d0=s.len[i/2-1],d1=s.len[i/2];let t0=0,t1=L;if(d0<trim)t0=trim-d0;if(s.L-d1<trim)t1=L-(trim-(s.L-d1));if(t1<=t0)continue;
      ax+=ux*t0;az+=uz*t0;const ex=p[i-2]+ux*t1,ez=p[i-1]+uz*t1;quad(ax-uz*off,az+ux*off,ex-uz*off,ez+ux*off,hw,c,d0+t0,d0+t1,dash)}};
  for(const s of segs){if(s.cls===12||s.cls===15||s.cls===18)continue;const trim=7;
    if(s.cls<=4&&!s.ow){line(s,.16,.07,Y,0,trim);line(s,-.16,.07,Y,0,trim);if(s.cls<=3){line(s,s.w*.25,.06,Wt,6,trim);line(s,-s.w*.25,.06,Wt,6,trim)}}
    else if(s.cls<=4){line(s,s.w*.18,.06,Wt,6,trim);line(s,-s.w*.18,.06,Wt,6,trim)}
    else if(s.cls===1||s.cls===9||s.cls===10){line(s,0,.08,Wt,7,0)}
    // crosswalks at both ends when the end is an intersection of 3+ streets
    for(const e of [0,1]){const p=s.p,x0=e?p[p.length-2]:p[0],z0=e?p[p.length-1]:p[1],k=nk(x0,z0),deg=(nodes.get(k)||[]).length;if(deg<3||s.cls>5||s.L<16)continue;
      const x1=e?p[p.length-4]:p[2],z1=e?p[p.length-3]:p[3],dx=x1-x0,dz=z1-z0,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L,hw=s.w/2;let mw=0;for(const q of nodes.get(k))if(q.s!==s.i)mw=Math.max(mw,segs[q.s].w);const o=mw/2+2.2;if(o>s.L*.4)continue;
      const cx=x0+ux*o,cz=z0+uz*o;quad(cx-uz*hw,cz+ux*hw,cx+uz*hw,cz-ux*hw,1.4,Wt,0,s.w,1.1)}}
  const g=gb.geo();g.deleteAttribute('bk');g.setAttribute('md',new T.BufferAttribute(new Float32Array(MD),2));const m=new T.Mesh(g,MKM);m.receiveShadow=true;m.matrixAutoUpdate=false;w.group.add(m)}
function pointAt(s,d){const L=s.len;let i=1;while(i<L.length-1&&L[i]<d)i++;const a=L[i-1],b=L[i],t=b>a?(d-a)/(b-a):0,p=s.p;
  const ax=p[(i-1)*2],az=p[(i-1)*2+1],bx=p[i*2],bz=p[i*2+1];return{x:ax+(bx-ax)*t,z:az+(bz-az)*t,dx:bx-ax,dz:bz-az}}

// ---------- hand-made landmarks ----------
function PM(g,c,m){return{g,c,m}}
function mtx(x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,order){const e=new T.Euler(rx,ry,rz,order||'YXZ');return new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(e),new T.Vector3(sx,sy,sz))}
const bx_=(c,sx,sy,sz,x,y,z,ry=0,rx=0,rz=0)=>PM('box',c,mtx(x,y,z,sx,sy,sz,ry,rx,rz));
const cy_=(c,r,h,x,y,z,ry=0,rx=0,rz=0,r2)=>PM('cyl',c,mtx(x,y,z,r*2,h,(r2||r)*2,ry,rx,rz));
const sp_=(c,r,x,y,z,sy=1)=>PM('sph',c,mtx(x,y,z,r*2,r*2*sy,r*2));
const co_=(c,r,h,x,y,z,ry=0)=>PM('cone',c,mtx(x,y,z,r*2,h,r*2,ry));
// a beam from a to b
function beam(c,ax,ay,az,bx,by,bz,t){const dx=bx-ax,dy=by-ay,dz=bz-az,L=Math.hypot(dx,dy,dz),h=Math.hypot(dx,dz);return PM('box',c,mtx((ax+bx)/2,(ay+by)/2,(az+bz)/2,t,t,L,Math.atan2(dx,dz),-Math.atan2(dy,h),0))}
function custom(w,{name,x,z,s,h,make,goal,group}){const it=w.addItem({t:3,ch:-1,x,z,s,h,name,make,group});it.mesh=make();it.mesh.position.set(x,0,z);w.group.add(it.mesh);if(goal)it.goal=1;return it}
function meshOf(parts,key,mat){const g=E.merge(key,parts);const m=new T.Mesh(g,mat||E.VM);m.castShadow=m.receiveShadow=true;return m}

function landmarks(w,d,special){
  // City Hall: the real footprint (with its courtyard), a slate mansard, the tower on the north side and William Penn on top
  if(special['City Hall']){const parts=special['City Hall'].map(bi=>d.b[bi]);let best=parts[0];for(const b of parts)if(dec(b[3]).length>dec(best[3]).length)best=b;
    let outer=dec(best[3]);if(area(outer)>0)outer=rev(outer);const holes=best.slice(4).map(dec).filter(r=>r.length>=6).map(r=>area(r)<0?rev(r):r);
    const c=cen(outer);let nmax=-1e9;for(let i=0;i<outer.length;i+=2)nmax=Math.max(nmax,(outer[i]-c.x)*GN.x+(outer[i+1]-c.z)*GN.z);
    const tx=c.x+GN.x*(nmax-17),tz=c.z+GN.z*(nmax-17);
    const chIt=custom(w,{name:'City Hall',x:c.x,z:c.z,s:95,h:167,goal:1,make:()=>{
      const gb=new GB(),stone=lc('#d8ccb4'),slate=lc('#59616b'),loc=r=>{const q=r.slice();for(let i=0;i<q.length;i+=2){q[i]-=c.x;q[i+1]-=c.z}return q};
      const o=loc(outer),hs=holes.map(loc),O={x:0,z:0};
      walls(gb,o,0,36,stone,5,40);for(const r of hs)walls(gb,r,0,36,stone,5,40);
      const o2=scaleRing(o,O,.965),h2=hs.map(r=>scaleRing(r,O,1.05));walls(gb,o2,36,47,slate,4,40);for(const r of h2)walls(gb,r,36,47,slate,4,40);
      cap(gb,o,hs,36,lc('#cfc3ab'),3,40);cap(gb,o2,h2,47,slate,3,40);
      const lx=tx-c.x,lz=tz-c.z,TB=new T.Group();
      // tower in stone up to the clocks, then the painted iron upper tower, dome and statue
      prism(gb,boxRing(lx,lz,14,14,GA),0,84,stone,stone,5,41);prism(gb,boxRing(lx,lz,12.5,12.5,GA),84,104,stone,stone,5,41);
      const bm=new T.Mesh(gb.geo(),BMAT);bm.castShadow=bm.receiveShadow=true;TB.add(bm);
      const iv='#d9cba7',dm='#c8b88a',br='#4d3d2b';
      const P=[cy_(iv,10.5,14,lx,111,lz,GA,0,0),cy_('#e9e4d4',10.7,1.2,lx,104.6,lz),...[0,1,2,3].map(q=>{const a=GA+q*Math.PI/2,ux=Math.sin(a),uz=Math.cos(a);return cy_('#f4f1e6',4.1,.4,lx+ux*12.6,97,lz+uz*12.6,a,Math.PI/2,0)}),
        ...[0,1,2,3].map(q=>{const a=GA+q*Math.PI/2,ux=Math.sin(a),uz=Math.cos(a);return bx_('#20242a',.35,3.4,.2,lx+ux*12.85,97.8,lz+uz*12.85,a,0,.5)}),
        cy_(iv,9,10,lx,123,lz),sp_(dm,9,lx,128,lz,.95),cy_(iv,3,6,lx,139,lz),sp_(dm,3.2,lx,142.5,lz,.9),cy_('#6e6249',1.2,3,lx,146,lz),
        // William Penn: hat, coat, arm stretched over the city
        cy_(br,1.15,5,lx,150.5,lz),cy_(br,.8,3.2,lx,154.3,lz),sp_(br,.75,lx,156.6,lz),cy_(br,1.05,.15,lx,157.3,lz),cy_(br,.6,.6,lx,157.6,lz),
        beam(br,lx+.3,154.5,lz,lx+GE.x*2.4+GN.x*.6,154.8,lz+GE.z*2.4+GN.z*.6,.4)];
      const tm=meshOf(P,'cityhall-top');TB.add(tm);
      // the four corner pavilions of the mansard
      return TB}});solid(chIt,outer)}

  // Independence Hall's steeple, the Liberty Bell in its pavilion
  const ih=w.names['Independence Hall'];if(ih){const it=w.items[ih[0]],sx=it.x-GN.x*14,sz=it.z-GN.z*14;
    custom(w,{name:'Independence Hall tower',x:sx,z:sz,s:6,h:51,make:()=>meshOf([bx_('#9a4a34',9,31,9,0,15.5,0,GA),bx_('#efece3',7,6,7,0,34,0,GA),cy_('#efece3',3.2,7,0,40.5,0),sp_('#e6dfcc',2.6,0,45,0,1.2),co_('#efece3',1.2,4,0,49,0),cy_('#33302b',3.3,1.2,0,32,0)],'ih-tower')})}
  const add=(name,s,h,key,parts,p,ry,id)=>({name,s,h,key,parts,p,ry,id});
  w.small=[];  // engine objects made fresh on every game: flags, statues, sculptures
  const L=(lat,lon)=>GEO(lat,lon);
  w.small.push(add('Liberty Bell',1.4,2.6,'bell',[bx_('#6b4a2c',3,.25,.5,0,2.45,0),bx_('#5a3e24',.25,2.5,.4,-1.35,1.25,0),bx_('#5a3e24',.25,2.5,.4,1.35,1.25,0),
    bx_('#5c4630',.7,.35,.5,0,2.15,0),co_('#7a5a32',.62,1.15,0,1.5,0),cy_('#7a5a32',.78,.22,0,.98,0),sp_('#7a5a32',.42,0,1.95,0,.7),bx_('#111',.05,.75,.02,.12,1.35,.66,0,0,.06),bx_('#565656',1.8,.16,1.2,0,.08,0)],
    L(39.94955,-75.15025),GA));
  w.small.push(add('Rocky statue',2.6,4.4,'rocky',[bx_('#8d8a84',1.7,1.3,1.7,0,.65,0),bx_('#77736d',1.9,.15,1.9,0,1.37,0),
    bx_('#3f3124',.28,1.15,.32,-.2,2.05,0,0,0,.08),bx_('#3f3124',.28,1.15,.32,.2,2.05,0,0,0,-.08),bx_('#4a3a2a',.62,.85,.36,0,3.0,0),
    bx_('#3f3124',.2,.9,.22,-.52,3.65,0,0,0,.55),bx_('#3f3124',.2,.9,.22,.52,3.65,0,0,0,-.55),sp_('#3f3124',.17,-.78,4.1,0),sp_('#3f3124',.17,.78,4.1,0),
    sp_('#4a3a2a',.2,0,3.62,0),bx_('#2b211a',.6,.28,.38,0,2.55,0)],L(39.96472,-75.17861),GA+Math.PI*.5));
  w.small.push(add('LOVE sculpture',3.2,4.6,'love',[bx_('#8a8780',3.8,.5,1.3,0,.25,0),
    // L and O on top, V and E below
    bx_('#d42426',.4,1.6,.9,-1.35,3.55,0),bx_('#d42426',1.2,.4,.9,-.95,2.95,0),bx_('#d42426',.4,1.7,.9,-.9,1.4,0,0,0,.25),bx_('#d42426',.4,1.7,.9,-.25,1.4,0,0,0,-.25),
    bx_('#d42426',.4,1.6,.9,.35,1.35,0),bx_('#d42426',1.2,.35,.9,.75,2.0,0),bx_('#d42426',1.2,.35,.9,.75,1.35,0),bx_('#d42426',1.2,.35,.9,.75,.72,0),
    PM('torus','#d42426',mtx(.55,3.55,0,.62,.8,.75,0,0,.5,'XYZ')),bx_('#2f6b3d',.05,1.6,.9,-1.57,3.55,0),bx_('#2a4f9c',.05,1.3,.9,1.36,1.35,0)],L(39.95405,-75.16590),GA));
  w.small.push(add('Clothespin',3,14,'clothespin',[bx_('#3a3d42',.7,13.7,1.3,-.55,6.85,0,0,0,.04),bx_('#3a3d42',.7,13.7,1.3,.55,6.85,0,0,0,-.04),
    cy_('#2c2f33',.55,1.6,0,5.6,0,0,0,Math.PI/2),bx_('#24272a',.4,2.6,.5,0,5.6,0)],L(39.95210,-75.16550),GA));
  w.small.push(add('Swann Memorial Fountain',13,6,'swann',[cy_('#c9c3b6',15,.9,0,.45,0),cy_('#3c7f99',14.3,.95,0,.47,0),cy_('#c9c3b6',3,2.2,0,1.1,0),
    ...[0,1,2].map(q=>{const a=q*2.094;return bx_('#4b4a3f',1.2,2.6,2.2,Math.cos(a)*6,1.3,Math.sin(a)*6,a)}),cy_('#eaf6ff',.35,6,0,3.6,0),
    ...[0,1,2,3,4,5,6,7].map(q=>{const a=q*.785;return cy_('#eaf6ff',.12,2.4,Math.cos(a)*10,1.6,Math.sin(a)*10,0,Math.cos(a)*.5,Math.sin(a)*.5)})],L(39.95800,-75.17100),0));
  // flags along the Parkway (real positions from the city's data) and the three over Independence Mall
  const N=d.names;d.flags.forEach((f,i)=>{const nm=f[2]>=0?N[f[2]]:'US';w.small.push({name:'Flag of '+title(nm),s:.9,h:10.5,flag:nm,p:{x:f[0]/10,z:f[1]/10},ry:GA+Math.PI*.6})});
  [['US',0],['PA',8],['PHILLY',16]].forEach(([k,o])=>{const p=L(39.95020,-75.14980);w.small.push({name:k==='US'?'American flag':k==='PA'?'Pennsylvania flag':'Philadelphia flag',s:.9,h:10.5,flag:k,p:{x:p.x+GE.x*o,z:p.z+GE.z*o},ry:GA})});

  if(w.key==='cc')bridge(w);
  if(special['Lincoln Financial Field'])linc(w,d,special['Lincoln Financial Field']);
  if(special['Wells Fargo Center'])arena(w,d,special['Wells Fargo Center']);
  if(special.CBP)ballpark(w,d,special.CBP);
  // landmarks for sightseeing
  const nameC=n=>{const a=w.names[n];if(!a)return null;const it=w.items[a[0]];return{x:it.x,z:it.z}};
  const parkC=n=>{const p=w.parks.filter(q=>q.name===n).sort((a,b)=>b.A-a.A)[0];return p?p.c:null};
  const lm=(name,p,dist,tilt)=>{if(p)w.lm.push({name,x:p.x,z:p.z,dist:dist||1,tilt})};
  if(w.key==='cc'){lm('City Hall',nameC('City Hall'),2.4);lm('LOVE Park',L(39.95405,-75.16590),1.2);lm('Liberty Bell',L(39.94955,-75.15025),.8);lm('Independence Hall',nameC('Independence Hall'),1.2);
    lm('Art Museum & Rocky Steps',nameC('Philadelphia Museum of Art'),2.2);lm('Boathouse Row',L(39.96890,-75.18680),1.8);lm('Eastern State Penitentiary',nameC('Eastern State Penitentiary'),2);
    lm('Reading Terminal Market',nameC('Reading Terminal Market'),1.4);lm('Ben Franklin Bridge',L(39.95280,-75.13470),3.2);lm('Comcast towers',nameC('Comcast Center'),3.2);
    lm('Rittenhouse Square',parkC('Rittenhouse Square'),1.6);lm('Washington Square',parkC('Washington Square'),1.6);lm('Logan Circle & Parkway flags',L(39.95800,-75.17100),1.8);
    lm('30th Street Station',nameC('30th Street Station'),2);lm("Elfreth's Alley",L(39.95270,-75.14250),.8);lm("Penn's Landing",L(39.94660,-75.14140),2);
    lm('Philadelphia Zoo',parkC('Philadelphia Zoo'),2.2);lm('Franklin Institute',nameC('Franklin Institute'),1.8);lm('Fairmount Water Works',L(39.96610,-75.18320),1.4)}
  else{lm('Lincoln Financial Field',nameC('Lincoln Financial Field'),3);lm('Wells Fargo Center',nameC('Wells Fargo Center'),2.4);lm('Citizens Bank Park',L(39.90610,-75.16650),2.6);lm('FDR Park',L(39.90200,-75.18000),2.6)}}
const title=s=>s.toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase()).replace('Slovka Republic','Slovakia').replace('Signapore','Singapore').replace('Malawai','Malawi').replace('Lativa','Latvia').replace('Swaziland','Eswatini');

// the Ben Franklin Bridge: anchorages, blue towers, main cables with suspenders, and the long approach from 5th Street
function bridge(w){
  const C=GEO(39.95280,-75.13470),A=GEO(39.95510,-75.14610),dir={x:C.x-A.x,z:C.z-A.z},Ld=Math.hypot(dir.x,dir.z);dir.x/=Ld;dir.z/=Ld;const pp={x:-dir.z,z:dir.x};
  const at=s=>({x:C.x+dir.x*s,z:C.z+dir.z*s});const ry=Math.atan2(dir.x,dir.z);const sA=-Ld,sAN1=-266-218,sT1=-266,sT2=266,sAN2=266+218,sE=1250;
  const deckY=s=>s<sAN1?2+(s-sA)/(sAN1-sA)*38:s>sAN2?Math.max(14,40-(s-sAN2)*.04):40+5*(1-Math.pow(s/sAN2,2));
  const cabY=s=>Math.abs(s)<=266?52+63*Math.pow(s/266,2):s<0?115-(s-sT1)/(sAN1-sT1)*(115-46):115-(s-sT2)/(sAN2-sT2)*(115-46);
  const blue='#3d6fb0',steel='#4f6680',stoneC='#b7ab95',road='#33373b';
  const piece=(name,s0,s1,extra,s)=>{const m=at((s0+s1)/2);const loc=(s,y,o)=>{const p=at(s);return[p.x+pp.x*o-m.x,y,p.z+pp.z*o-m.z]};
    custom(w,{name,x:m.x,z:m.z,s:s||Math.min(34,(s1-s0)*.42),h:60,goal:name==='Ben Franklin Bridge',make:()=>{const P=[];
      for(let q=s0;q<s1-.1;q+=Math.min(30,s1-s0)){const e=Math.min(q+30,s1),y0=deckY(q),y1=deckY(e);const a=loc(q,y0,0),b=loc(e,y1,0);
        const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],L=Math.hypot(b[0]-a[0],b[2]-a[2]),pitch=-Math.atan2(y1-y0,L);
        P.push(PM('box',steel,mtx(mid[0],mid[1]-2.2,mid[2],39,4.2,L+.4,ry,pitch,0)),PM('box',road,mtx(mid[0],mid[1]+.05,mid[2],34,.3,L+.4,ry,pitch,0)));
        for(const o of [-19.5,19.5]){const c0=loc(q,y0+2,o),c1=loc(e,y1+2,o);P.push(beam('#6a7f96',c0[0],c0[1],c0[2],c1[0],c1[1],c1[2],1))}
        if(q<sAN1||q>sAN2){const pr=loc(q,0,0);P.push(PM('box',stoneC,mtx(pr[0],(y0-4)/2,pr[2],30,Math.max(1,y0-4),6,ry)))}
        if(q>=sAN1&&q<=sAN2)for(const o of [-21,21]){const c0=loc(q,cabY(q),o),c1=loc(e,cabY(e),o);P.push(beam(blue,c0[0],c0[1],c0[2],c1[0],c1[1],c1[2],1.3));
          for(let t=q;t<e;t+=15){const ca=loc(t,cabY(t),o),dk=loc(t,deckY(t)+1,o);if(cabY(t)-deckY(t)>3)P.push(beam('#5b82b8',dk[0],dk[1],dk[2],ca[0],ca[1],ca[2],.35))}}}
      if(extra)extra(P,loc);return meshOf(P,'bfb-'+name+s0)}})};
  const tower=(P,loc,s)=>{for(const o of [-21,21]){const b=loc(s,0,o);P.push(PM('box',blue,mtx(b[0],58.5,b[2],7,117,9,ry)))}
    for(const y of [52,88,112]){const b=loc(s,y,0);P.push(PM('box',blue,mtx(b[0],y,b[2],48,5,6,ry)))}
    const b=loc(s,0,0);P.push(PM('box','#8f8a80',mtx(b[0],2,b[2],56,4,18,ry)))};
  const anch=(P,loc,s)=>{const b=loc(s,0,0);P.push(PM('box',stoneC,mtx(b[0],22,b[2],52,44,46,ry)),PM('box','#a89c86',mtx(b[0],45,b[2],48,3,42,ry)))};
  piece('Ben Franklin Bridge approach',sA,sAN1-30,null,24);
  piece('Ben Franklin Bridge anchorage',sAN1-30,sAN1+30,(P,l)=>anch(P,l,sAN1),28);
  piece('Ben Franklin Bridge side span',sAN1+30,sT1-12,null,26);
  piece('Ben Franklin Bridge',sT1-12,sT1+12,(P,l)=>tower(P,l,sT1),30);
  piece('Ben Franklin Bridge main span',sT1+12,0,null,32);
  piece('Ben Franklin Bridge main span (east)',0,sT2-12,null,32);
  piece('Ben Franklin Bridge east tower',sT2-12,sT2+12,(P,l)=>tower(P,l,sT2),30);
  piece('Ben Franklin Bridge Camden side span',sT2+12,sAN2-30,null,26);
  piece('Ben Franklin Bridge Camden anchorage',sAN2-30,sAN2+30,(P,l)=>anch(P,l,sAN2),28);
  piece('Ben Franklin Bridge Camden approach',sAN2+30,sE,null,26)}

// Lincoln Financial Field: midnight green bowl, silver facade, the wing-shaped canopies over both sidelines, EAGLES end zones
let FIELDTEX=null;
function fieldTex(){if(FIELDTEX)return FIELDTEX;const cv=document.createElement('canvas');cv.width=1024;cv.height=512;const x=cv.getContext('2d');
  // 120 yd x 53.3 yd, laid out along the long side
  const S=1024/130,ox=5*S,oy=(512-53.3*S)/2;x.fillStyle='#2f6d2a';x.fillRect(0,0,1024,512);
  for(let i=0;i<24;i++){x.fillStyle=i%2?'#357631':'#2f6d2a';x.fillRect(ox+10*S+i*5*S,oy,5*S,53.3*S)}
  x.fillStyle='#004c54';x.fillRect(ox,oy,10*S,53.3*S);x.fillRect(ox+110*S,oy,10*S,53.3*S);
  x.fillStyle='#fff';x.font='bold '+(7*S)+'px Arial Black,Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';
  for(const [cx,rot] of [[ox+5*S,-Math.PI/2],[ox+115*S,Math.PI/2]]){x.save();x.translate(cx,256);x.rotate(rot);x.fillStyle='#fff';x.fillText('EAGLES',0,0);x.strokeStyle='#a5acaf';x.lineWidth=3;x.strokeText('EAGLES',0,0);x.restore()}
  x.strokeStyle='#fff';x.lineWidth=2;x.strokeRect(ox,oy,120*S,53.3*S);
  for(let yd=0;yd<=100;yd+=5){const X=ox+10*S+yd*S;x.lineWidth=yd%10?1.5:2.5;x.beginPath();x.moveTo(X,oy);x.lineTo(X,oy+53.3*S);x.stroke()}
  x.font='bold '+(3*S)+'px Arial,sans-serif';for(let yd=10;yd<100;yd+=10){const n=yd<=50?yd:100-yd,X=ox+10*S+yd*S;x.fillText(String(n),X,oy+9*S);x.save();x.translate(X,oy+44*S);x.rotate(Math.PI);x.fillText(String(n),0,0);x.restore()}
  // midfield: a green and silver wing in a circle
  x.fillStyle='#004c54';x.beginPath();x.arc(ox+60*S,256,8*S,0,7);x.fill();x.fillStyle='#a5acaf';x.beginPath();x.moveTo(ox+53*S,256+2*S);x.quadraticCurveTo(ox+60*S,256-9*S,ox+67*S,256-4*S);x.quadraticCurveTo(ox+61*S,256-1*S,ox+59*S,256+4*S);x.fill();
  x.fillStyle='#fff';x.beginPath();x.arc(ox+63.5*S,256-4.5*S,1.1*S,0,7);x.fill();
  FIELDTEX=new T.CanvasTexture(cv);FIELDTEX.encoding=T.sRGBEncoding;FIELDTEX.anisotropy=8;return FIELDTEX}
function linc(w,d,ids){
  let pts=[];for(const bi of ids){const r=dec(d.b[bi][3]);pts=pts.concat(r)}let mx=0,mz=0;const n=pts.length/2;for(let i=0;i<pts.length;i+=2){mx+=pts[i];mz+=pts[i+1]}mx/=n;mz/=n;
  let sxx=0,szz=0,sxz=0;for(let i=0;i<pts.length;i+=2){const dx=pts[i]-mx,dz=pts[i+1]-mz;sxx+=dx*dx;szz+=dz*dz;sxz+=dx*dz}
  const ang=.5*Math.atan2(2*sxz,sxx-szz),ux=Math.cos(ang),uz=Math.sin(ang);let hu=0,hv=0;for(let i=0;i<pts.length;i+=2){const dx=pts[i]-mx,dz=pts[i+1]-mz;hu=Math.max(hu,Math.abs(dx*ux+dz*uz));hv=Math.max(hv,Math.abs(-dx*uz+dz*ux))}
  let lx=ux,lz=uz;if(hv>hu){const t=hu;hu=hv;hv=t;lx=-uz;lz=ux}
  const rot=Math.atan2(-lz,lx);  // turns the model's long (x) axis onto the stadium's long axis
  const lincIt=custom(w,{name:'Lincoln Financial Field',x:mx,z:mz,s:100,h:60,goal:1,make:()=>{
    const G=new T.Group();G.rotation.y=rot;
    const gb=new GB(),green=lc('#0b5560'),green2=lc('#09474f'),silver=lc('#b9c0c4'),glass=lc('#7f9aa6'),conc=lc('#a9a49a');
    const rr=(a,b,r)=>{const q=[];const seg=6;const cs=[[a-r,b-r,0],[-(a-r),b-r,Math.PI/2],[-(a-r),-(b-r),Math.PI],[a-r,-(b-r),Math.PI*1.5]];for(const [cx,cz,a0] of cs)for(let i=0;i<=seg;i++){const t=a0+i/seg*Math.PI/2;q.push(cx+Math.cos(t)*r,cz+Math.sin(t)*r)}return q};
    const A0=hu*.97,B0=hv*.97;
    // outer facade (silver with glass bands), concourse roof
    let o=rr(A0,B0,40);if(area(o)>0)o=rev(o);walls(gb,o,0,46,silver,2,7);walls(gb,scaleRing(o,{x:0,z:0},1.002),18,24,glass,2,9);
    // seating bowl: rings from the field up and out
    const tiers=[[64,38,10,0],[74,48,16,6],[86,58,22,13],[96,70,26,20],[104,80,30,30],[112,88,34,42]];
    for(let i=0;i<tiers.length-1;i++){const [a1,b1,r1,y1]=tiers[i],[a2,b2,r2,y2]=tiers[i+1];let i1=rr(Math.min(a1,A0-4),Math.min(b1,B0-4),r1),i2=rr(Math.min(a2,A0-2),Math.min(b2,B0-2),r2);
      if(area(i1)>0)i1=rev(i1);if(area(i2)>0)i2=rev(i2);const n1=i1.length/2;const c1=i%2?green:green2;
      for(let k=0;k<n1;k++){const j=(k+1)%n1;const a=gb.v(i1[k*2],y1,i1[k*2+1],c1,4,0),b=gb.v(i1[j*2],y1,i1[j*2+1],c1,4,0),c=gb.v(i2[j*2],y2,i2[j*2+1],c1,4,0),dd=gb.v(i2[k*2],y2,i2[k*2+1],c1,4,0);gb.i.push(a,dd,c,a,c,b)}}
    // top rim
    {let i2=rr(Math.min(112,A0-2),Math.min(88,B0-2),34);if(area(i2)>0)i2=rev(i2);cap(gb,o,[rev(i2)],46,conc,3,0)}
    const bm=new T.Mesh(gb.geo(),BMAT);bm.castShadow=bm.receiveShadow=true;G.add(bm);
    // field
    const f=new T.Mesh(new T.PlaneGeometry(130*.9144,65*.9144),patch(new T.MeshStandardMaterial({map:fieldTex(),roughness:.9}),{key:'field'}));f.rotation.x=-Math.PI/2;f.position.y=.4;f.receiveShadow=true;G.add(f);
    const apron=new T.Mesh(new T.PlaneGeometry(136,80),patch(new T.MeshStandardMaterial({color:0x2a5e27,roughness:1}),{key:'apron'}));apron.rotation.x=-Math.PI/2;apron.position.y=.35;G.add(apron);
    // the wing canopies over both sidelines, curling up toward the end zones
    const P=[];for(const sgn of [-1,1])for(let u=-100;u<100;u+=10){const y0=50+10*Math.pow(Math.abs(u)/100,2),y1=50+10*Math.pow(Math.abs(u+10)/100,2);
      P.push(PM('box','#e7ecef',mtx(u+5,(y0+y1)/2,sgn*(B0-22),10.6,1.2,40,0,0,Math.atan2(y1-y0,10))));
      if(u%20===0)P.push(beam('#c3c9cd',u,y0,sgn*(B0-2),u,y0-6,sgn*(B0-40),1.2))}
    // end-zone video boards and light rings
    for(const sgn of [-1,1]){P.push(bx_('#1a1d20',3,16,46,sgn*(A0-30),40,0),bx_('#004c54',.6,12,42,sgn*(A0-31.8),40,0),bx_('#a5acaf',4,26,4,sgn*(A0-30),13,-18),bx_('#a5acaf',4,26,4,sgn*(A0-30),13,18))}
    G.add(meshOf(P,'linc-roof'));return G}});
  w.names['Lincoln Financial Field']=[w.items.length-1];
  {const rr0=(a,b,r)=>{const q=[];const cs=[[a-r,b-r,0],[-(a-r),b-r,Math.PI/2],[-(a-r),-(b-r),Math.PI],[a-r,-(b-r),Math.PI*1.5]];for(const [cx,cz,a0] of cs)for(let i=0;i<=6;i++){const t=a0+i/6*Math.PI/2;q.push(cx+Math.cos(t)*r,cz+Math.sin(t)*r)}return q};
   const o=rr0(hu*.97,hv*.97,40),cr=Math.cos(rot),sr=Math.sin(rot),wr=[];for(let i=0;i<o.length;i+=2)wr.push(mx+o[i]*cr+o[i+1]*sr,mz-o[i]*sr+o[i+1]*cr);solid(lincIt,wr)}}
// a hand-made landmark is solid (the hole slides along its walls) until the hole can swallow it
function solid(it,ring){if(!it||!ring||ring.length<6)return;let r=ring;if(area(r)>0)r=rev(r);let br=0;for(let i=0;i<r.length;i+=2)br=Math.max(br,Math.hypot(r[i]-it.x,r[i+1]-it.z));it.ring=r;it.br=br}

// Wells Fargo Center: dark glass at street level, pale panels above with a dark band, a stepped flat roof
function arena(w,d,ids){let best=null,ba=0;for(const bi of ids){const r=dec(d.b[bi][3]);if(r.length<6)continue;const a=Math.abs(area(r));if(a>ba){ba=a;best=r}}if(!best)return;
  let outer=best;if(area(outer)>0)outer=rev(outer);const c=cen(outer),loc=outer.map((v,i)=>i%2?v-c.z:v-c.x),O={x:0,z:0};
  const it=custom(w,{name:'Wells Fargo Center',x:c.x,z:c.z,s:72,h:32,make:()=>{const gb=new GB();
    walls(gb,loc,0,9,lc('#3a5563'),2,11);
    const up=scaleRing(loc,O,.985);walls(gb,up,9,27,lc('#d9dcde'),6,11);
    walls(gb,scaleRing(loc,O,.99),17.5,20.5,lc('#26303a'),6,12);
    const rf=scaleRing(loc,O,.93);cap(gb,up,[],27,lc('#a7acaf'),3,11);walls(gb,rf,27,31,lc('#c9cdd0'),6,11);cap(gb,rf,[],31,lc('#80878c'),3,11);
    const m=new T.Mesh(gb.geo(),BMAT);m.castShadow=m.receiveShadow=true;return m}});
  solid(it,outer)}

// Citizens Bank Park: green seats in a brick and stone bowl around the infield, low outfield stands, the big board in left,
// the Liberty Bell sign in right-center, light towers, and the Center City skyline beyond center field
let BPTEX=null;
function ballparkTex(){if(BPTEX)return BPTEX;const S=1024,cv=document.createElement('canvas');cv.width=cv.height=S;const x=cv.getContext('2d');
  // the canvas covers local a in [-135,135] (toward right field +) and b in [-40,230] (toward center field +)
  const px=(a,b)=>[(a+135)/270*S,(230-b)/270*S],sc=S/270;
  const fence=[];for(let i=0;i<=40;i++){const f=-Math.PI/4+i/40*Math.PI/2,r=101+21*Math.pow(Math.cos(f*2),1.4);fence.push([Math.sin(f)*r,Math.cos(f)*r])}
  const field=[...fence,[71+10,71-24],[14,-14-8],[0,-22],[-14,-14-8],[-71-10,71-24]];
  x.clearRect(0,0,S,S);x.beginPath();field.forEach((q,i)=>{const p=px(q[0],q[1]);i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1])});x.closePath();
  x.fillStyle='#3d7a30';x.fill();x.save();x.clip();
  for(let i=-12;i<30;i++){x.fillStyle=i%2?'rgba(255,255,255,.06)':'rgba(0,0,0,.05)';const p=px(-140,i*9),q=px(140,i*9+9);x.fillRect(0,q[1],S,p[1]-q[1])}
  // warning track
  x.strokeStyle='#a56f45';x.lineWidth=4.5*sc;x.beginPath();fence.forEach((q,i)=>{const p=px(q[0]*.975,q[1]*.975);i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1])});x.stroke();
  // infield dirt: the arc behind the bases, the base paths, home circle, mound
  const dirt='#b07a4c';x.fillStyle=dirt;x.beginPath();{const c=px(0,18.4);x.moveTo(...px(0,0));for(let i=0;i<=24;i++){const f=-Math.PI/4+i/24*Math.PI/2;x.lineTo(...px(Math.sin(f)*29,Math.cos(f)*29))}x.closePath();x.fill()}
  x.fillStyle='#3d7a30';x.beginPath();x.moveTo(...px(0,1.5));x.lineTo(...px(17.5,19.4));x.lineTo(...px(0,37.3));x.lineTo(...px(-17.5,19.4));x.closePath();x.fill();
  x.fillStyle=dirt;for(const [a,b,r] of [[0,0,4],[0,18.4,2.8],[19.4,19.4,1.8],[-19.4,19.4,1.8],[0,38.8,1.8]]){const p=px(a,b);x.beginPath();x.arc(p[0],p[1],r*sc,0,7);x.fill()}
  x.fillStyle='#fff';for(const [a,b] of [[19.4,19.4],[-19.4,19.4],[0,38.8]]){const p=px(a,b);x.fillRect(p[0]-.5*sc,p[1]-.5*sc,sc,sc)}
  x.strokeStyle='#fff';x.lineWidth=.35*sc;for(const s of [-1,1]){x.beginPath();x.moveTo(...px(0,0));x.lineTo(...px(s*80,80));x.stroke()}
  x.restore();BPTEX=new T.CanvasTexture(cv);BPTEX.encoding=T.sRGBEncoding;BPTEX.anisotropy=8;return BPTEX}
function ballpark(w,d,ids){
  const P0=GEO(39.90610,-75.16650);let best=null,bn=0;for(const bi of ids){const r=dec(d.b[bi][3]);if(r.length>bn){bn=r.length;best=r}}
  let hx=0,hz=1;if(best){const c=cen(best),l=Math.hypot(c.x-P0.x,c.z-P0.z);if(l>5){hx=(c.x-P0.x)/l;hz=(c.z-P0.z)/l}}
  const fx=-hx,fz=-hz,ux=-fz,uz=fx;  // f: home plate to center field; u: toward right field
  const H={x:P0.x+hx*52,z:P0.z+hz*52},cx=H.x+fx*70,cz=H.z+fz*70;
  const W=(a,b)=>({x:H.x+ux*a+fx*b,z:H.z+uz*a+fz*b}),Lc=(a,b)=>{const p=W(a,b);return[p.x-cx,p.z-cz]};
  // the seating bowl follows the foul lines 14 m out and wraps behind home plate
  const path=[],s2=Math.SQRT1_2;
  for(let t=100;t>=0;t-=10)path.push([-t*s2-14*s2,t*s2-14*s2,-s2,-s2,t]);
  for(let i=1;i<8;i++){const th=-Math.PI*.75+i/8*Math.PI/2;path.push([Math.cos(th)*14,Math.sin(th)*14,Math.cos(th),Math.sin(th),0])}
  for(let t=0;t<=100;t+=10)path.push([t*s2+14*s2,t*s2-14*s2,s2,-s2,t]);
  const fenceR=f=>101+21*Math.pow(Math.cos(f*2),1.4);
  const ring=[];for(let i=path.length-1;i>=0;i--){const q=path[i],o=q[4]>85?26:40;const p=W(q[0]+q[2]*o,q[1]+q[3]*o);ring.push(p.x,p.z)}
  for(let i=0;i<=12;i++){const f=-Math.PI/4+i/12*Math.PI/2,r=fenceR(f)+16;const p=W(Math.sin(f)*r,Math.cos(f)*r);ring.push(p.x,p.z)}
  const it=custom(w,{name:'Citizens Bank Park',x:cx,z:cz,s:78,h:40,make:()=>{
    const G=new T.Group(),gb=new GB(),seat=lc('#1f4a3c'),seat2=lc('#245746'),brick=lc('#8e3b2a'),stone=lc('#cbbd9f'),conc=lc('#b9b4aa'),glass=lc('#33424c');
    const V=(a,b,y,c)=>{const q=Lc(a,b);return gb.v(q[0],y,q[1],c,6,0)};
    const band=(o0,y0,o1,y1,c,c2,cut)=>{for(let i=0;i<path.length-1;i++){const A=path[i],B=path[i+1];if(cut&&(A[4]>cut||B[4]>cut))continue;const col=i%2?c:c2;
      const a=V(A[0]+A[2]*o0,A[1]+A[3]*o0,y0,col),b=V(B[0]+B[2]*o0,B[1]+B[3]*o0,y0,col),e=V(B[0]+B[2]*o1,B[1]+B[3]*o1,y1,col),f=V(A[0]+A[2]*o1,A[1]+A[3]*o1,y1,col);gb.i.push(a,b,e,a,e,f,a,e,b,a,f,e)}};
    band(0,1.2,20,11,seat,seat2);band(20,11,20.5,15,glass,glass,92);band(20.5,15,38,27,seat,seat2,86);band(38,27,40,27.5,stone,stone,86);
    // facade: brick with a stone base, all the way round the back of the bowl
    for(let i=0;i<path.length-1;i++){const A=path[i],B=path[i+1],o=Math.max(A[4],B[4])>86?20.5:40,top=o>30?27.5:15;
      for(const [y0,y1,c] of [[0,4,stone],[4,top,brick]]){const a=V(A[0]+A[2]*o,A[1]+A[3]*o,y0,c),b=V(B[0]+B[2]*o,B[1]+B[3]*o,y0,c),e=V(B[0]+B[2]*o,B[1]+B[3]*o,y1,c),f=V(A[0]+A[2]*o,A[1]+A[3]*o,y1,c);gb.i.push(a,e,b,a,f,e,a,b,e,a,e,f)}}
    // outfield: low stands in left and right, the wall all the way round
    for(let i=0;i<24;i++){const f0=-Math.PI/4+i/24*Math.PI/2,f1=f0+Math.PI/48,r0=fenceR(f0),r1=fenceR(f1);const lf=f0<-.25,rf=f0>.3;
      const P=(f,r,y,c)=>V(Math.sin(f)*r,Math.cos(f)*r,y,c);const wl=lc('#1d3b30');
      let a=P(f0,r0,0,wl),b=P(f1,r1,0,wl),e=P(f1,r1,3.2,wl),g=P(f0,r0,3.2,wl);gb.i.push(a,b,e,a,e,g,a,e,b,a,g,e);
      if(lf||rf){const c=i%2?seat:seat2;a=P(f0,r0+1,3.2,c);b=P(f1,r1+1,3.2,c);e=P(f1,r1+15,11,c);g=P(f0,r0+15,11,c);gb.i.push(a,b,e,a,e,g,a,e,b,a,g,e);
        a=P(f0,r0+15,0,brick);b=P(f1,r1+15,0,brick);e=P(f1,r1+15,11,brick);g=P(f0,r0+15,11,brick);gb.i.push(a,e,b,a,g,e,a,b,e,a,e,g)}}
    const bm=new T.Mesh(gb.geo(),BMAT);bm.castShadow=bm.receiveShadow=true;G.add(bm);
    // the field (the hole shows through it)
    {const pl=new T.PlaneGeometry(270,270);pl.rotateX(-Math.PI/2);const q=Lc(0,95),ang=Math.atan2(ux,uz);const m=new T.Mesh(pl,patch(new T.MeshStandardMaterial({map:ballparkTex(),alphaTest:.5,roughness:.95}),{key:'bpfield'}));
      m.rotation.y=ang-Math.PI/2;m.position.set(q[0],.3,q[1]);m.receiveShadow=true;G.add(m)}
    // scoreboard in left, the Liberty Bell in right-center, light towers, foul poles
    const parts=[],at=(a,b)=>Lc(a,b),yaw=(a,b)=>{const q=Lc(a,b),h=Lc(0,0);return Math.atan2(h[0]-q[0],h[1]-q[1])};
    {const f=-.55,r=fenceR(f)+22,a=Math.sin(f)*r,b=Math.cos(f)*r,q=at(a,b),ry=yaw(a,b);parts.push(bx_('#2b2f33',30,15,2,q[0],21,q[1],ry),bx_('#11161b',28,12,.4,q[0]+Math.sin(ry)*1.1,21,q[1]+Math.cos(ry)*1.1,ry),bx_('#8e3b2a',4,14,3,q[0],7,q[1],ry))}
    {const f=.5,r=fenceR(f)+20,a=Math.sin(f)*r,b=Math.cos(f)*r,q=at(a,b);parts.push(cy_('#5b6066',.6,22,q[0],11,q[1]),co_('#e0b23a',3.2,5.5,q[0],25,q[1]),cy_('#e0b23a',3.6,.8,q[0],22.4,q[1]),sp_('#e0b23a',1.6,q[0],27.6,q[1]))}
    for(const [a,b] of [[-58,10],[58,10],[-96,62],[96,62],[-60,128],[60,128]]){const q=at(a,b);parts.push(cy_('#9aa0a5',.55,44,q[0],22,q[1]),bx_('#4a4f54',9,5,1,q[0],45,q[1],yaw(a,b)),bx_('#fff5d8',8,4,.2,q[0]-Math.sin(yaw(a,b))*-.6,45,q[1]-Math.cos(yaw(a,b))*-.6,yaw(a,b)))}
    for(const s of [-1,1]){const q=at(s*71.4,71.4);parts.push(cy_('#f2c230',.25,16,q[0],8,q[1]))}
    G.add(meshOf(parts,'cbp-parts'));return G}});
  solid(it,ring)}

// ---------- population: people, cars, hydrants... along every real sidewalk near the hole ----------
const lib=()=>E.api.lib;
const SEPTA=P=>[P('box','#f2f2f2',2.6,2.4,11.5,0,1.75,0),P('box','#1f2a35',2.62,.9,11.3,0,2.15,0),P('box','#c8102e',2.64,.25,11.5,0,1.2,0),P('box','#1d4f91',2.64,.2,11.5,0,.95,0),P('box','#e8e8e8',2.4,.15,11,0,2.98,0),...[-4,3.6].flatMap(z=>[P('cyl','#1b1b1f',.95,.35,.95,-1.2,.45,z,0,0,Math.PI/2),P('cyl','#1b1b1f',.95,.35,.95,1.2,.45,z,0,0,Math.PI/2)])];
const TENT=(P,c)=>[...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>P('box','#e6e6e6',.07,2.4,.07,a*1.45,1.2,b*1.45)),P('box',c,3.1,.3,3.1,0,2.42,0),P('roof',c,2.9,.7,2.9,0,2.9,0,Math.PI/4)];
const GRILL=P=>[P('cyl','#1d1f22',.6,.32,.6,0,.86,0),P('sph','#1d1f22',.6,.36,.6,0,1.03,0),P('box','#4a4a4a',.05,.75,.05,-.2,.37,0),P('box','#4a4a4a',.05,.75,.05,.2,.37,0),P('box','#4a4a4a',.05,.75,.05,0,.37,.22)];
function populate(w,ch){if(ch.pop)return;ch.pop=1;const r=RNG(ch.i*977+5),L=lib(),api=E.api;let k=0;const base=2e6+ch.i*1000;
  const put=o=>{const id=base+k++;if(!o)return;if(w.pre.has(id)){E.kill(o);return}E.reId(o,id)};
  const P=api.P,TH=api.TH;
  for(const ring of ch.curbs){const n=ring.length/2;
    for(let i=0;i<n&&k<960;i++){const j=(i+1)%n,ax=ring[i*2],az=ring[i*2+1],bx=ring[j*2],bz=ring[j*2+1],dx=bx-ax,dz=bz-az,Lr=Math.hypot(dx,dz);if(Lr<8)continue;
      const ux=dx/Lr,uz=dz/Lr,ox=-uz,oz=ux; // outward (into the street)
      const ry=Math.atan2(ux,uz);
      for(let t=4;t<Lr-4&&k<960;t+=6.2){const px=ax+ux*t,pz=az+uz*t,q=r();
        if(q<.36&&t>7&&t<Lr-7&&Lr>16){put(L.car(px+ox*1.25,pz+oz*1.25,ry+(r()<.5?0:Math.PI)))}
        else if(q<.38&&t>7&&t<Lr-7&&Lr>30){put(TH('SEPTA bus',5,3.2,'septa',SEPTA(P),px+ox*1.5,pz+oz*1.5,{ry}))}
        else if(q<.415&&t>7&&t<Lr-7&&Lr>24){put((r()<.6?L.van:L.truck)(px+ox*1.35,pz+oz*1.35,ry+(r()<.5?0:Math.PI)))}
        const iq=r(),sx=px-ox*(1.2+r()*1.3),sz=pz-oz*(1.2+r()*1.3);
        if(iq<.34)put(L.person(sx,sz));
        else if(iq<.37)put(L.hydrant(px-ox*.55,pz-oz*.55));
        else if(iq<.40)put(TH('Trash can',.4,1.2,'bigbelly',[P('box','#2f5d8a',.66,1.2,.6,0,.6,0),P('box','#d9dde0',.5,.3,.05,0,.95,.31),P('box','#1f3f60',.7,.06,.64,0,1.22,0)],px-ox*.7,pz-oz*.7,{ry}));
        else if(iq<.42)put(L.bike(sx,sz,ry));
        else if(iq<.43)put(L.bench(px-ox*.8,pz-oz*.8,ry+Math.PI/2));
        else if(iq<.445)put(L.mailbox(px-ox*.6,pz-oz*.6));
        else if(iq<.46){for(let b=0;b<3;b++)put(TH('Pigeon',.16,.3,'pigeon',[P('sph','#7d8590',.22,.18,.3,0,.14,0),P('sph','#5d6670',.12,.12,.12,0,.27,.14),P('box','#d47a3a',.03,.03,.06,0,.27,.22),P('sph','#9aa3ad',.12,.1,.2,0,.17,-.14)],sx+(r()-.5)*1.6,sz+(r()-.5)*1.6,{}))}
        else if(iq<.465){const o=L.cart(sx,sz);if(o)o.name=r()<.6?'Soft pretzel cart':'Water ice stand';put(o)}
        else if(iq<.475)put(L.dog(sx,sz));
        else if(iq<.48)put(TH('Newspaper box',.3,1.1,'news',[P('box','#1d4f91',.5,1.05,.45,0,.52,0),P('box','#c9d3dc',.4,.3,.04,0,.8,.23)],px-ox*.5,pz-oz*.5,{ry}));
        else if(iq<.483)put(L.busStop(px-ox*1.3,pz-oz*1.3,ry))}}}
  // parks and plazas: people out walking, tourists, pigeons, benches, carts (the Mall and the Parkway are never empty)
  const bx0=ch.cx-CH/2,bz0=ch.cz-CH/2,inBld=(x,z)=>{for(let gx=-1;gx<=1;gx++)for(let gz=-1;gz<=1;gz++){const a=w.grid.get((Math.floor(x/40)+gx+600)*4096+(Math.floor(z/40)+gz+600));if(a)for(const idx of a){const it=w.items[idx];if(it.t===0&&it.ring&&(inside(x,z,it.ring)||ringDist(x,z,it.ring)<1.5))return true}}return false};
  let kp=0;for(const pk of w.parks){if(!pk.bb){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<pk.r.length;i+=2){a=Math.min(a,pk.r[i]);b=Math.min(b,pk.r[i+1]);c=Math.max(c,pk.r[i]);d=Math.max(d,pk.r[i+1])}pk.bb=[a,b,c,d]}
    const bb=pk.bb;if(bb[2]<bx0||bb[0]>bx0+CH||bb[3]<bz0||bb[1]>bz0+CH)continue;
    const ia=Math.max(0,(Math.min(bb[2],bx0+CH)-Math.max(bb[0],bx0))*(Math.min(bb[3],bz0+CH)-Math.max(bb[1],bz0))),v0=w.ven&&w.ven[0],dpk=v0?Math.hypot(pk.c.x-v0.x,pk.c.z-v0.z):1e9,n=Math.min(260-kp,Math.round(ia/(pk.lot?(dpk<500?300:650):170)));
    for(let t=0;t<n*2&&kp<260&&k<990;t++){const x=Math.max(bb[0],bx0)+r()*(Math.min(bb[2],bx0+CH)-Math.max(bb[0],bx0)),z=Math.max(bb[1],bz0)+r()*(Math.min(bb[3],bz0+CH)-Math.max(bb[1],bz0));
      if(!inside(x,z,pk.r)||ringDist(x,z,pk.r)<1.2||inBld(x,z))continue;kp++;const q=r(),ry=r()*6.283;
      if(pk.lot){const dl=v0?Math.hypot(x-v0.x,z-v0.z):1e9;
        if(dl<480&&q<.34){const c=pick(['#004c54','#f2f2f2','#a5acaf','#004c54','#1d1f22','#004c54'],r);put(TH('Tailgate tent',1.7,2.9,'tent'+c,TENT(P,c),x,z,{ry}));put(TH('Grill',.45,1.1,'grill',GRILL(P),x+Math.cos(ry)*2.6,z+Math.sin(ry)*2.6,{ry}));for(let b=0;b<3;b++)put(L.person(x+(r()-.5)*4,z+(r()-.5)*4));continue}
        if(q<.55)put(L.person(x,z));else if(q<.7)put(TH('Trash can',.4,1.2,'bigbelly',[P('box','#2f5d8a',.66,1.2,.6,0,.6,0),P('box','#d9dde0',.5,.3,.05,0,.95,.31),P('box','#1f3f60',.7,.06,.64,0,1.22,0)],x,z,{ry}));else if(q<.78){const o=L.cart(x,z);if(o)o.name='Cheesesteak stand';put(o)}else{for(let b=0;b<4;b++)put(L.person(x+(r()-.5)*3,z+(r()-.5)*3))}continue}
      if(q<.42)put(L.person(x,z));
      else if(q<.58){for(let b=0;b<4;b++)put(TH('Pigeon',.16,.3,'pigeon',[P('sph','#7d8590',.22,.18,.3,0,.14,0),P('sph','#5d6670',.12,.12,.12,0,.27,.14),P('box','#d47a3a',.03,.03,.06,0,.27,.22),P('sph','#9aa3ad',.12,.1,.2,0,.17,-.14)],x+(r()-.5)*2,z+(r()-.5)*2,{}))}
      else if(q<.68)put(L.bench(x,z,ry));
      else if(q<.75)put(TH('Trash can',.4,1.2,'bigbelly',[P('box','#2f5d8a',.66,1.2,.6,0,.6,0),P('box','#d9dde0',.5,.3,.05,0,.95,.31),P('box','#1f3f60',.7,.06,.64,0,1.22,0)],x,z,{ry}));
      else if(q<.83)put(L.dog(x,z));
      else if(q<.89)put(L.bike(x,z,ry));
      else if(q<.93){const o=L.cart(x,z);if(o)o.name=r()<.6?'Soft pretzel cart':'Water ice stand';put(o)}
      else{for(let b=0;b<3;b++)put(L.person(x+(r()-.5)*3,z+(r()-.5)*3))}}}}

// moving traffic and walkers around the hole
function movers(w,dt,hole,R){
  const ST=w.mv||(w.mv={cars:[],walk:[],n:0}),maxC=LOW?12:22,maxW=LOW?14:26,rad=90+R*9,L=lib();
  // cars
  ST.cars=ST.cars.filter(c=>{if(c.o.fall||c.o.dead)return false;const p=c.o.m.position;if(Math.hypot(p.x-hole.x,p.z-hole.z)>rad*1.6){E.kill(c.o);return false}return true});
  let tries=0;while(ST.cars.length<maxC&&tries++<6){const a=Math.random()*6.283,d=rad*(.3+Math.random()*.7),ch=w.chunkAt(hole.x+Math.cos(a)*d,hole.z+Math.sin(a)*d);if(!ch.segs||!ch.segs.length)continue;
    const s=w.segs[ch.segs[(Math.random()*ch.segs.length)|0]];if(s.cls>5||s.cls===1)continue;const dir=s.ow===1?1:s.ow===2?-1:(Math.random()<.5?1:-1),dd=Math.random()*s.L,p=pointAt(s,dd);
    const bus=Math.random()<.06;const o=bus?E.api.TH('SEPTA bus',5,3.2,'septa',SEPTA(E.api.P),p.x,p.z,{ry:0}):L.car(p.x,p.z,0);if(!o)continue;E.reId(o,4e6+(ST.n++));ST.cars.push({o,s,dir,d:dd,sp:7+Math.random()*6,lane:s.ow?(Math.random()-.5)*2:Math.min(3.4,s.w*.25)})}
  for(const c of ST.cars){c.d+=c.sp*dt*c.dir;let s=c.s;
    if(c.d<0||c.d>s.L){const end=c.d>s.L?1:0,p=s.p,x=end?p[p.length-2]:p[0],z=end?p[p.length-1]:p[1],opts=(w.nodes.get(w.nk(x,z))||[]).filter(e=>e.s!==s.i&&w.segs[e.s].cls<=5&&w.segs[e.s].cls!==1&&(w.segs[e.s].ow===0||(w.segs[e.s].ow===1)===(e.e===0)));
      if(opts.length){const e=opts[(Math.random()*opts.length)|0],ns=w.segs[e.s];c.s=ns;c.dir=e.e===0?1:-1;c.d=e.e===0?0:ns.L;c.lane=ns.ow?(Math.random()-.5)*2:Math.min(3.4,ns.w*.25)}
      else{c.dir*=-1;c.d=Math.max(0,Math.min(s.L,c.d))}s=c.s}
    const p=pointAt(s,c.d),L2=Math.hypot(p.dx,p.dz)||1,tx=p.dx/L2*c.dir,tz=p.dz/L2*c.dir,m=c.o.m;
    m.position.x=p.x-tz*c.lane;m.position.z=p.z+tx*c.lane;const ry=Math.atan2(tx,tz);let dr=ry-m.rotation.y;dr=Math.atan2(Math.sin(dr),Math.cos(dr));m.rotation.y+=dr*Math.min(1,dt*8)}
  // walkers on the sidewalks, all the way round their block
  ST.walk=ST.walk.filter(c=>{if(c.o.fall||c.o.dead)return false;const p=c.o.m.position;if(Math.hypot(p.x-hole.x,p.z-hole.z)>rad*1.4){E.kill(c.o);return false}return true});
  tries=0;while(ST.walk.length<maxW&&tries++<6){const a=Math.random()*6.283,d=rad*(.2+Math.random()*.6),ch=w.chunkAt(hole.x+Math.cos(a)*d,hole.z+Math.sin(a)*d);if(!ch.curbs.length)continue;
    const ring=ch.curbs[(Math.random()*ch.curbs.length)|0],per=[0];for(let i=0;i<ring.length/2;i++){const j=(i+1)%(ring.length/2);per.push(per[i]+Math.hypot(ring[j*2]-ring[i*2],ring[j*2+1]-ring[i*2+1]))}
    const o=L.person(ring[0],ring[1]);if(!o)continue;E.reId(o,4e6+(ST.n++));ST.walk.push({o,ring,per,d:Math.random()*per[per.length-1],sp:(1.1+Math.random()*.6)*(Math.random()<.5?1:-1),off:1.6+Math.random()*1.2,ph:Math.random()*6})}
  for(const c of ST.walk){const per=c.per,P=per[per.length-1];c.d=(c.d+c.sp*dt+P)%P;let i=1;while(i<per.length-1&&per[i]<c.d)i++;const n=c.ring.length/2,a=(i-1)%n,b=i%n,t=(c.d-per[i-1])/((per[i]-per[i-1])||1);
    const ax=c.ring[a*2],az=c.ring[a*2+1],bx=c.ring[b*2],bz=c.ring[b*2+1],dx=bx-ax,dz=bz-az,L2=Math.hypot(dx,dz)||1,m=c.o.m;
    m.position.x=ax+dx*t+dz/L2*c.off;m.position.z=az+dz*t-dx/L2*c.off;m.rotation.y=Math.atan2(dx*Math.sign(c.sp),dz*Math.sign(c.sp));c.ph+=dt*8;m.position.y=Math.abs(Math.sin(c.ph))*.05}}

// ---------- start spots ----------
// a size-1 hole has to start out in the open: inside a footprint or boxed into a courtyard it could never get out
function blockedAt(w,x,z){const gx=Math.floor(x/40),gz=Math.floor(z/40);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const L=w.grid.get((gx+a+600)*4096+(gz+b+600));if(!L)continue;
  for(const i of L){const it=w.items[i];if(!it.ring||it.eaten||it.s<2||Math.hypot(x-it.x,z-it.z)>it.br+2)continue;if(inside(x,z,it.ring)||ringDist(x,z,it.ring)<1.5)return true}}return false}
function openness(w,x,z){const st=5,R=70;if(blockedAt(w,x,z))return 0;const seen=new Set([0]),q=[0,0];let n=0,h=0;
  while(h<q.length){const a=q[h++],b=q[h++];n++;for(const [da,db] of [[1,0],[-1,0],[0,1],[0,-1]]){const A=a+da,B=b+db,k=A*1e4+B;if(seen.has(k))continue;seen.add(k);if(Math.hypot(A,B)*st>R||blockedAt(w,x+A*st,z+B*st))continue;q.push(A,B)}}return n}
function openStart(w,x,z){const full=Math.PI*14*14*.5;let best={x,z},bn=openness(w,x,z),tries=0;if(bn>=full)return best;
  for(let r=8;r<=160&&tries<160;r+=8){const m=Math.max(8,Math.round(r/4));for(let i=0;i<m;i++){const a=i/m*6.283,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;if(blockedAt(w,px,pz))continue;tries++;
    const n=openness(w,px,pz);if(n>bn){bn=n;best={x:px,z:pz}}if(n>=full)return best}}return best}

// ---------- eating the city ----------
function makeFall(w,it,proxy){
  if(it.eaten)return null;it.eaten=1;const id=1e6+it.idx;let m,own=null;
  if(it.t===0){const ch=w.chunks[it.ch],g=ch.bmesh.geometry,pa=g.attributes.position,ca=g.attributes.color,ka=g.attributes.bk,ix=g.index.array;
    if(!ch.orig)ch.orig=pa.array.slice();
    const P=new Float32Array(it.vn*3),Cc=new Uint8Array(it.vn*3),K=new Uint8Array(it.vn*2),I=new (it.vn>65535?Uint32Array:Uint16Array)(it.in);
    for(let v=0;v<it.vn;v++){const s=(it.v0+v)*3;P[v*3]=pa.array[s]-it.x;P[v*3+1]=pa.array[s+1];P[v*3+2]=pa.array[s+2]-it.z;Cc[v*3]=ca.array[s];Cc[v*3+1]=ca.array[s+1];Cc[v*3+2]=ca.array[s+2];K[v*2]=ka.array[(it.v0+v)*2];K[v*2+1]=ka.array[(it.v0+v)*2+1];
      pa.array[s]=it.x;pa.array[s+1]=-300;pa.array[s+2]=it.z}
    for(let q=0;q<it.in;q++)I[q]=ix[it.i0+q]-it.v0;pa.needsUpdate=true;
    own=new T.BufferGeometry();own.setAttribute('position',new T.BufferAttribute(P,3));own.setAttribute('color',new T.BufferAttribute(Cc,3,true));own.setAttribute('bk',new T.BufferAttribute(K,2));own.setIndex(new T.BufferAttribute(I,1));own.computeBoundingSphere();
    m=new T.Mesh(own,BMATF);m.position.set(it.x,0,it.z)}
  else if(it.t===1||it.t===2){const M=new T.Matrix4();it.mesh.getMatrixAt(it.ii,M);M.decompose(V0,Q0,S0);
    m=new T.Mesh(it.t===1?TREEG:it.mesh.geometry,it.t===1?TRMF:it.mesh.material);m.position.copy(V0);m.quaternion.copy(Q0);m.scale.copy(S0);
    M.makeScale(0,0,0);M.setPosition(V0.x,-300,V0.z);it.mesh.setMatrixAt(it.ii,M);it.mesh.instanceMatrix.needsUpdate=true}
  else{m=it.mesh;w.group.remove(m);it.mesh=null}
  m.castShadow=true;
  const o=proxy||{};Object.assign(o,{id,m,name:it.name,s:it.s,h:it.h,pts:Math.max(1,Math.round(it.s*it.s*5)),fall:0,own});
  E.adopt(o);return o}
const V0=new (window.THREE?THREE.Vector3:Object)(),Q0=new (window.THREE?THREE.Quaternion:Object)(),S0=new (window.THREE?THREE.Vector3:Object)();

function restore(w){
  for(const ch of w.chunks){if(ch.orig){const pa=ch.bmesh.geometry.attributes.position;pa.array.set(ch.orig);pa.needsUpdate=true;ch.orig=null}ch.pop=0}
  const M=new T.Matrix4(),Q=new T.Quaternion(),Y=new T.Vector3(0,1,0);
  for(const it of w.items){if(!it.eaten)continue;it.eaten=0;
    if(it.t===1||it.t===2){Q.setFromAxisAngle(Y,it.ry);M.compose(V0.set(it.x,0,it.z),Q,S0.set(it.sx,it.sy,it.sx));it.mesh.setMatrixAt(it.ii,M);it.mesh.instanceMatrix.needsUpdate=true}
    else if(it.t===3){it.mesh=it.make();it.mesh.position.set(it.x,0,it.z);w.group.add(it.mesh)}}
  w.pre=new Set();w.mv=null;w.proxies={}}

// ---------- the stage the engine sees ----------
const LV=[
  {id:'bell',name:'Liberty Bell',goal:'Liberty Bell',at:[39.95050,-75.15015],size:1,time:120,blurb:'Start on Independence Mall and crack the most famous bell in America.'},
  {id:'rocky',name:'Rocky Steps',goal:'Rocky statue',at:[39.96390,-75.17640],size:1,time:150,blurb:'Run up the Parkway like Rocky and swallow the champ at the foot of the Art Museum steps.'},
  {id:'love',name:'LOVE Park',goal:'LOVE sculpture',at:[39.95330,-75.16850],size:1,time:180,blurb:'From Suburban Station, eat your way to the most famous sign in Philly.'},
  {id:'boathouse',name:'Boathouse Row',goal:'Boathouse Row',at:[39.96700,-75.18240],size:1,time:240,blurb:'Grow along Kelly Drive and gulp down every boathouse on the Schuylkill.'},
  {id:'rtm',name:'Reading Terminal Market',goal:'Reading Terminal Market',at:[39.95520,-75.15520],size:1,time:330,blurb:'Eat through Chinatown and swallow the whole market under the old train shed.'},
  {id:'bfb',name:'Ben Franklin Bridge',goal:'Ben Franklin Bridge',at:[39.95180,-75.14350],size:1,time:240,blurb:'From Old City, grow big enough to swallow the blue tower of the bridge to Jersey.'},
  {id:'pma',name:'Art Museum',goal:'Philadelphia Museum of Art',at:[39.96150,-75.17300],size:1,time:330,blurb:'Climb the Parkway and swallow the whole Philadelphia Museum of Art.'},
  {id:'esp',name:'Eastern State',goal:'Eastern State Penitentiary',at:[39.96825,-75.16787],size:1,time:270,blurb:'Break into the castle-like prison of Fairmount, all of it.'},
  {id:'linc',name:'The Linc',goal:'Lincoln Financial Field',map:'sports',at:[39.90330,-75.17300],size:1,time:360,blurb:'Crash the tailgate in the South Philly lots and swallow the Eagles\' stadium.'},
  {id:'cityhall',name:'City Hall',goal:'City Hall',at:[39.95405,-75.16590],size:1,time:480,blurb:'From LOVE Park, eat Center City and take down William Penn himself.'}];
LV.forEach(L=>{L.start=GEO(L.at[0],L.at[1])});

const REAL={name:'Philadelphia',ground:10,big:true,ringY:.22,levels:LV,startAt:GEO(39.95262,-75.16505),
  look:{fog:'#c4d8e6',hemi:.66,sun:1.25,wall:['#5a3f2a','#6e4d33','#4a3424','#7a5a3a','#3d2b1f'],ring:'#ff3d7f'},
  unlocks:[{s:.9,n:'small street trees'},{s:1.95,n:'cars'},{s:3.2,n:'big street trees'},{s:4.6,n:'rowhouses'},{s:5.1,n:'SEPTA buses'},{s:9,n:'corner stores and churches'},{s:18,n:'apartment buildings'},{s:32,n:'office towers'},{s:46,n:'skyscrapers'},{s:72,n:'Eastern State'},{s:94,n:'City Hall'}],
  mapOf:L=>L&&L.map||'cc',
  ready(L){const w=worlds[this.mapOf(L)];return!!(w&&w.ready)},
  load(L,prog){return loadMap(this.mapOf(L),prog)},
  build(api){const L=api.level,w=worlds[this.mapOf(L)];if(!w||!w.ready)throw new Error('map not loaded');
    E=window.ENG;
    for(const k in worlds){const o=worlds[k];if(o.group&&o!==w&&o.group.parent)o.group.parent.remove(o.group)}
    if(W!==w||!w.group.parent)E.scene.add(w.group);W=w;restore(w);
    this.name=MAPS[w.key].name;
    E.gu.mt.value=w.mask;E.gu.mb.value.set(w.maskB[0],w.maskB[1],w.maskB[2],w.maskB[3]);if(E.gu.bb){E.gu.bb.value.set(w.bbox.x0,w.bbox.z0,w.bbox.x1,w.bbox.z1);E.gu.pl.value=w.key==='sports'?1:0}
    this.area={x0:w.bbox.x0,x1:w.bbox.x1,z0:w.bbox.z0,z1:w.bbox.z1};
    // statues, sculptures and flags
    w.small.forEach((s,i)=>{let o;
      if(s.flag){const pole=api.merge('flagpole',[api.P('cyl','#d9dcdf',.16,10.5,.16,0,5.25,0),api.P('sph','#c9a227',.3,.3,.3,0,10.6,0),api.P('cyl','#8a8f93',.6,.3,.6,0,.15,0)]);
        o=api.add(s.name,s.s,s.h,pole,s.p.x,s.p.z,s.ry,null,true);if(o){const f=flagMesh(s.flag);f.position.set(.08,9.4,0);o.m.add(f)}}
      else o=api.TH(s.name,s.s,s.h,s.key,s.parts,s.p.x,s.p.z,{ry:s.ry,mv:null});
      if(o)E.reId(o,3e6+i)});
    const st=L&&L.start?L.start:this.startAt,os=openStart(w,st.x,st.z);api.start.x=os.x;api.start.z=os.z},
  update(dt){const w=W;if(!w)return;const hole=E.hole,R=E.R,state=E.state;
    U.seeH.value.set(hole.x,hole.z,R,state==='tour'?0:1);
    if((fdT-=dt)<=0){fdT=.1;inTheWay(w,hole,R,state)}
    // chunk visibility
    const far=E.fogFar+CH,tf=Math.min(far,LOW?650:1000),lf=Math.min(far,LOW?380:600);const cx=E.camera.position.x,cz=E.camera.position.z,fx=(hole.x+cx)/2,fz=(hole.z+cz)/2;
    for(const ch of w.chunks){const d=Math.hypot(ch.cx-fx,ch.cz-fz);if(ch.bmesh)ch.bmesh.visible=d<far;if(ch.tmesh)ch.tmesh.visible=d<tf;if(ch.cmesh)ch.cmesh.visible=d<tf;if(ch.lmesh)for(const m of ch.lmesh)m.visible=d<lf}
    if(state!=='play'&&state!=='menu'&&state!=='tour')return;
    // people and cars on the real sidewalks near the hole
    if(R<45){const pr=120+R*10;for(const ch of w.chunks){if(ch.pop||!ch.curbs.length)continue;if(Math.abs(ch.cx-hole.x)<pr+CH/2&&Math.abs(ch.cz-hole.z)<pr+CH/2){populate(w,ch);break}}}
    movers(w,dt,hole,state==='tour'?3:R);
    if(state!=='play')return;
    // walls are solid, but a hole that is pushing and not moving (grew inside a courtyard, wedged in an alley) gets to squeeze out
    {const mv=Math.hypot(hole.x-stk.x,hole.z-stk.z);if((E.inMag||0)>.3&&mv<dt*(1+R*.15))stk.t+=dt;else stk.t=Math.max(0,stk.t-dt*1.5)}
    blockHole(w,hole,R,Math.max(0,1-Math.max(0,stk.t-.5)/1));stk.x=hole.x;stk.z=hole.z;
    // swallow what fits
    const r=R,x0=Math.floor((hole.x-r)/CELL),x1=Math.floor((hole.x+r)/CELL),z0=Math.floor((hole.z-r)/CELL),z1=Math.floor((hole.z+r)/CELL);let n=0;
    for(let gx=x0;gx<=x1;gx++)for(let gz=z0;gz<=z1;gz++){const a=w.grid.get((gx+600)*4096+(gz+600));if(!a)continue;
      for(const idx of a){const it=w.items[idx];if(it.eaten||it.s>=R*.92)continue;const dx=it.x-hole.x,dz=it.z-hole.z,lim=R-it.s*.25;if(dx*dx+dz*dz>lim*lim)continue;
        const o=makeFall(w,it,w.proxies[it.name]&&!it.group?w.proxies[it.name]:null);if(!o)continue;E.eat(o);
        if(it.group){const g=w.groups[it.group];if(g&&g.every(i=>w.items[i].eaten)&&w.proxies[it.group])E.goalDone(w.proxies[it.group])}
        if(++n>6)return}}},
  findGoal(name){const w=W;if(!w)return null;const ids=w.groups&&w.groups[name]||w.names[name];if(!ids||!ids.length)return null;
    let x=0,z=0,s=0;for(const i of ids){const it=w.items[i];x+=it.x;z+=it.z;s=Math.max(s,it.s)}x/=ids.length;z/=ids.length;
    const p={id:-1,name,s,h:20,m:{position:new T.Vector3(x,0,z)},fall:0,proxy:1};w.proxies[name]=p;return p},
  remoteObj(id){const w=W;if(!w)return null;if(id>=1e6&&id<2e6){const it=w.items[id-1e6];if(!it||it.eaten)return null;return makeFall(w,it,null)}if(id>=2e6&&id<3e6)w.pre.add(id);return null},
  landmarks(){return W?W.lm:[]},
  minTilt(){return 0},
  _w(){return W},
  setNight(k){U.night.value=k},
  curMap(){return W?W.key:'cc'},
  growK(){return W&&W.key==='sports'?2:1}};
// how steeply the camera must look down to see the hole over the buildings on the camera's side
let mt=0,mtT=0;const stk={x:0,z:0,t:0};
function needTilt(w,hole,R){const cp=E.camera.position,vx=cp.x-hole.x,vz=cp.z-hole.z,vl=Math.hypot(vx,vz)||1,ux=vx/vl,uz=vz/vl,reach=Math.min(vl+40,260);let best=0;
  const g0x=Math.floor(hole.x/CELL),g0z=Math.floor(hole.z/CELL),gr=Math.ceil(reach/CELL)+2;
  for(let gx=g0x-gr;gx<=g0x+gr;gx++)for(let gz=g0z-gr;gz<=g0z+gr;gz++){const a=w.grid.get((gx+600)*4096+(gz+600));if(!a)continue;
    for(const idx of a){const it=w.items[idx];if(!it.ring||it.eaten||it.h<Math.max(R*1.2+6,12))continue;const dx=it.x-hole.x,dz=it.z-hole.z,al=dx*ux+dz*uz;if(al<-it.br||al>reach+it.br)continue;
      const lat=Math.abs(dx*uz-dz*ux);if(lat>it.br*.8+R+3)continue;const near=Math.max(R+2,al-it.br*.75);const ang=Math.atan2(it.h-R*.3,near);if(ang>best)best=ang}}
  return Math.min(1.2,best*.88)}
// buildings too big to swallow are solid: the hole slides along their walls instead of opening up inside them
function blockHole(w,hole,R,k=1){const m=Math.max(.6,R*.38)*k,g0x=Math.floor(hole.x/CELL),g0z=Math.floor(hole.z/CELL);
  for(let pass=0;pass<2;pass++)for(let gx=g0x-4;gx<=g0x+4;gx++)for(let gz=g0z-4;gz<=g0z+4;gz++){const a=w.grid.get((gx+600)*4096+(gz+600));if(!a)continue;
    for(const idx of a){const it=w.items[idx];if(!it.ring||it.eaten||it.s<R*.92)continue;
      const dx=hole.x-it.x,dz=hole.z-it.z;if(dx*dx+dz*dz>(it.br+m)*(it.br+m))continue;
      const r=it.ring,n=r.length/2;let best=1e9,qx=0,qz=0;
      for(let i=0,j=n-1;i<n;j=i++){const ax=r[j*2],az=r[j*2+1],bx=r[i*2],bz=r[i*2+1],ex=bx-ax,ez=bz-az,L=ex*ex+ez*ez||1;
        let t=((hole.x-ax)*ex+(hole.z-az)*ez)/L;t=t<0?0:t>1?1:t;const px=ax+ex*t,pz=az+ez*t,d=(hole.x-px)**2+(hole.z-pz)**2;if(d<best){best=d;qx=px;qz=pz}}
      const ins=inside(hole.x,hole.z,r),d=Math.sqrt(best);if(!ins&&d>=m)continue;if(pass===0&&E.bump)E.bump(qx,Math.min(it.h,4),qz,it.s);
      let nx=hole.x-qx,nz=hole.z-qz,nl=Math.hypot(nx,nz);if(nl<1e-6){nx=dx;nz=dz;nl=Math.hypot(nx,nz)||1}nx/=nl;nz/=nl;if(ins){nx=-nx;nz=-nz}
      hole.x=qx+nx*m;hole.z=qz+nz*m}}}
STG.philly=REAL;REAL.fallback=OLD;
})();
