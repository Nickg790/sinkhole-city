// Sinkhole City - stage: Planet (ships, clouds, islands, hurricanes and whole continents are now the food)
(function(){
window.STAGES=window.STAGES||{};
window.STAGES.planet={
  name:'Planet',ground:2,
  look:{fog:'#0e2238',hemi:.6,sun:1.3,wall:['#0b2a44','#0e3557','#082036','#123d60'],ring:'#ff3d7f'},
  startAt:{x:22,z:-9},
  unlocks:[{s:.6,n:'atolls'},{s:1.1,n:'islands'},{s:1.6,n:'big clouds'},{s:2,n:'hurricanes'},{s:3.5,n:'archipelagos'},
    {s:4.5,n:'big islands'},{s:6,n:'island nations'},{s:8,n:'small continents'},{s:9,n:'ice caps'},{s:12,n:'continents'}],
  build(api){
    const P=api.P,r=api.rnd,pick=api.pick,B=api.bounds,T=api.TH,PI=Math.PI,cos=Math.cos,sin=Math.sin,hyp=Math.hypot;
    const R=(a,b)=>a+r()*(b-a),ri=n=>Math.floor(r()*n),ang=()=>r()*PI*2;
    const SAND=['#e3d3a0','#d9c58f','#ead9a8'],FOR=['#2f6a35','#3a7438','#285d30','#22552b'],PLAIN=['#7ea64d','#8fb35a','#6f9a45','#9bb862'],
      DES=['#d2ae6b','#c79c5a','#dcbb7e','#c98f55'],SCRUB=['#a39a5c','#8f8a52'],ROCK=['#7b7670','#8a847c','#6e6962'],SNOW='#f3f6f9',
      SHALLOW='#4fa3b8',REEF='#6fd0cf',LAKE='#2f6f9f',CITY=['#b9b6ae','#a3a19b','#cfcbc2'];
    const CONT=['#b5432f','#2f5f8f','#c9a227','#3d7a4a','#d9d9d4','#8a5a2a','#5a7d9a'];
    // ---- land helpers (flattened icos centred a little below sea level so they look embedded) ----
    const shelf=(o,x,z,rx,rz)=>o.push(P('cyl',SHALLOW,rx*3.6,.02,rz*3.6,x,.005,z));
    const peak=(o,x,z,rr,h,c)=>{o.push(P('cone',c||pick(ROCK),rr*2,h,rr*2,x,h/2,z,R(0,PI)));if(h>.9)o.push(P('cone',SNOW,rr*.7,h*.35,rr*.7,x,h*.825+.01,z))};
    const palm=(o,x,z,k=1)=>{const lean=R(.15,.35),tx=x+.15*k*sin(lean),ty=.29*k;o.push(P('cyl','#7a5a3a',.025*k,.3*k,.025*k,x,.15*k,z,0,0,-lean));
      for(let i=0;i<5;i++){const a=i*PI*2/5;o.push(P('box',i%2?'#2f7a35':'#3f8f3a',.16*k,.012*k,.04*k,tx+.07*k*cos(a),ty-.02*k,z-.07*k*sin(a),a,0,-.35))}};
    const isle=(o,x,z,k,ry=0)=>{const e=R(.7,1);o.push(P('ico',pick(SAND),1.3*k,.16*k,1.3*k*e,x,-.06*k,z,ry),P('ico',pick(PLAIN),1.05*k,.3*k,1.0*k*e,x,-.08*k,z,ry),
      P('ico',pick(FOR),.6*k,.42*k,.55*k*e,x+.15*k,-.06*k,z-.1*k,ry));if(r()<.5)o.push(P('ico',pick(FOR),.4*k,.36*k,.35*k,x-.45*k,-.08*k,z+.2*k*e))};
    // blob-walk landmass: n blobs inside radius Rad, biomes by region, a snowy mountain chain, cities and lakes
    const land=(n,Rad,fmin,fmax,mtn,biomes,cit=0)=>()=>{const o=[],bl=[],da=r()*PI*2,ma=r()*PI;
      for(let i=0;bl.length<n&&i<n*40;i++){const rr=Rad*R(fmin,fmax),b=bl.length?pick(bl):null,a=r()*PI*2,d=b?(b.rr+rr)*R(.45,.75):0;
        const x=b?b.x+cos(a)*d:0,z=b?b.z+sin(a)*d:0;if(hyp(x,z)+rr*1.25<Rad*.97)bl.push({x,z,rr,e:R(.65,1),ry:r()*PI})}
      for(const b of bl)shelf(o,b.x,b.z,b.rr*.7,b.rr*.7*b.e);
      for(const b of bl)o.push(P('ico',pick(SAND),b.rr*1.15,.14*b.rr+.05,b.rr*1.15*b.e,b.x,-.04,b.z,b.ry));
      for(const b of bl){const an=Math.atan2(b.z,b.x),f=hyp(b.x,b.z)/Rad,dd=Math.abs(((an-da+PI*3)%(PI*2))-PI);
        let bi=biomes&&f>.25&&dd>PI*.65?'d':f<.35?'f':r()<.5?'p':'f';if(biomes&&bi=='d'&&r()<.3)bi='s';b.bi=bi;b.top=.22*b.rr+.03;
        const c=bi=='d'?pick(DES):bi=='s'?pick(SCRUB):bi=='f'?pick(FOR):pick(PLAIN);
        o.push(P('ico',c,b.rr,.22*b.rr+.08,b.rr*b.e,b.x,-.05,b.z,b.ry));
        if(bi=='f')for(let k=0;k<3;k++)o.push(P('ico',pick(FOR),b.rr*R(.2,.35),b.rr*.28,b.rr*R(.2,.35),b.x+R(-.5,.5)*b.rr,.02,b.z+R(-.5,.5)*b.rr*b.e));
        if(bi=='d'&&r()<.6)o.push(P('sph',pick(DES),b.rr*.7,b.rr*.08,b.rr*.2,b.x,b.top,b.z,b.ry))}
      if(mtn){const c0=pick(bl);let made=0;for(let t=-1;t<=1.001&&made<mtn;t+=2/(mtn*1.5)){const x=c0.x+cos(ma)*t*Rad*.55,z=c0.z+sin(ma)*t*Rad*.55;
        if(!bl.some(b=>hyp(b.x-x,b.z-z)<b.rr*.6))continue;made++;const sz=Rad*R(.05,.08);
        peak(o,x,z,sz,sz*R(1.6,2.4));peak(o,x+R(-1,1)*sz,z+R(-1,1)*sz,sz*.7,sz*R(1.1,1.6))}}
      const green=bl.filter(b=>b.bi=='p'||b.bi=='f');
      for(let i=0;i<cit&&green.length;i++){const b=pick(green),x=b.x+R(-.4,.4)*b.rr,z=b.z+R(-.4,.4)*b.rr*b.e,k=Rad*.012;
        o.push(P('cyl','#8e8c86',k*5,.02,k*5,x,b.top,z));for(let j=0;j<4;j++){const h=k*R(1,3.5);o.push(P('box',pick(CITY),k*1.2,h,k*1.2,x+R(-1.6,1.6)*k,b.top+h/2,z+R(-1.6,1.6)*k))}}
      for(let i=0;i<Math.ceil(cit/3)&&green.length;i++){const b=pick(green);o.push(P('ico',LAKE,b.rr*.25,.03,b.rr*.18,b.x,b.top+.01,b.z,ang()))}
      return o};
    // ---- small things on the water ----
    const cargo=()=>{const o=[],h=pick(['#7a2a22','#24364a','#2f4f3a','#3a3a3a']);o.push(P('box',h,.09,.05,.34,0,.025,-.02),P('box',h,.064,.05,.064,0,.025,.15,PI/4),
      P('box','#9b3328',.092,.012,.35,0,.006,-.02),P('box','#f0f0ec',.08,.07,.05,0,.08,-.16),P('box','#3a3a3a',.02,.04,.02,0,.13,-.17));
      for(let i=0;i<5;i++)for(let j=0;j<2;j++)if(r()<.88)o.push(P('box',pick(CONT),.036,.03+.02*ri(2),.048,-.02+j*.04,.065,-.1+i*.05));return o};
    const tanker=()=>[P('box','#2b2f36',.1,.05,.4,0,.025,0),P('box','#2b2f36',.07,.05,.07,0,.025,.2,PI/4),P('box','#8f2b22',.102,.012,.41,0,.006,0),
      P('box','#6f7a5a',.08,.006,.3,0,.053,.03),P('box','#c9c9c2',.012,.01,.3,0,.06,.03),P('box','#f0f0ec',.08,.07,.06,0,.085,-.17),P('cyl','#2b2f36',.02,.05,.02,0,.14,-.19)];
    const cruise=()=>{const o=[P('box','#f4f4f2',.14,.07,.62,0,.035,0),P('box','#f4f4f2',.098,.098,.098,0,.035,.3,PI/4),P('box','#1d2a3a',.142,.015,.63,0,.012,0)];
      for(let d=0;d<3;d++)o.push(P('box',d==1?'#3b5f86':'#ecebe6',.12-d*.02,.03,.46-d*.08,0,.085+d*.03,-.04));
      o.push(P('box','#46a7c9',.05,.01,.07,0,.17,.05),P('cyl',pick(['#c0392b','#1f4e8c','#e0b23a']),.04,.07,.06,0,.2,-.14));return o};
    const sail=()=>[P('box','#f4f1ea',.06,.03,.2,0,.015,0),P('box',pick(['#1f4e8c','#c0392b','#2f6a35']),.062,.008,.2,0,.004,0),P('cyl','#8a8a8a',.008,.24,.008,0,.15,.01),
      P('cone','#ffffff',.012,.22,.11,0,.15,-.04),P('cone','#f2efe6',.01,.15,.07,0,.12,.07)];
    const trawler=()=>[P('box','#b5432f',.07,.04,.18,0,.02,0),P('box','#f0f0ec',.05,.05,.05,0,.065,.04),P('cyl','#555555',.008,.16,.008,0,.1,-.05),
      P('box','#555555',.006,.006,.14,0,.15,-.05,0,.6),P('box','#d9a227',.03,.01,.05,0,.045,-.06)];
    const whale=()=>[P('sph','#3e4a57',.09,.06,.24,0,.0,0),P('sph','#53606e',.06,.04,.1,0,.02,.07),P('box','#3e4a57',.12,.012,.04,0,.01,-.14),
      P('sph','#ffffff',.04,.09,.04,0,.08,.08),P('sph','#e8f4fb',.07,.03,.07,0,.12,.08)];
    const iceberg=()=>{const o=[];for(let i=0;i<3;i++)o.push(P('ico',i?'#dfeef5':SNOW,R(.12,.2),R(.1,.2),R(.1,.16),R(-.08,.08),.02,R(-.08,.08),R(0,PI)));
      o.push(P('cyl','#8fd3e0',.5,.01,.42,0,.005,0));return o};
    const islet=()=>{const o=[P('cyl',SHALLOW,.7,.01,.6,0,.005,0),P('ico',pick(SAND),.3,.07,.25,0,-.02,0),P('ico','#5e9447',.13,.07,.1,-.05,0,.04)];
      palm(o,.04,0);if(r()<.5)palm(o,-.08,-.05,.7);return o};
    const rig=()=>{const o=[];for(const[x,z]of[[-.08,-.08],[.08,-.08],[-.08,.08],[.08,.08]])o.push(P('cyl','#c9a227',.03,.2,.03,x,.1,z));
      o.push(P('box','#8a8f94',.26,.05,.26,0,.22,0),P('box','#d9d9d4',.1,.06,.08,-.06,.28,.06),P('box','#b5432f',.05,.004,.05,.07,.25,.07),
        P('cone','#c0392b',.08,.3,.08,.05,.4,-.05),P('cyl','#7a7a7a',.012,.18,.012,-.12,.32,-.12,0,0,.6),P('sph','#ff8a2a',.04,.06,.04,-.17,.42,-.12));return o};
    // unit footprint (radius ~1) things, placed with sc = s
    const atoll=()=>{const o=[P('cyl',SHALLOW,2,.01,2,0,.005,0),P('cyl',REEF,1.5,.012,1.5,0,.008,0)];
      for(let i=0;i<11;i++){const a=i*PI*2/11+R(-.15,.15);if(r()<.15)continue;o.push(P('ico',pick(SAND),R(.14,.22),.05,R(.1,.16),cos(a)*.66,0,sin(a)*.66,-a))}
      for(let i=0;i<4;i++){const a=ang();palm(o,cos(a)*.66,sin(a)*.66,R(.8,1.1))}return o};
    const cloud=()=>{const o=[];for(let i=0,n=4+ri(4);i<n;i++){const k=R(.3,.5);
      o.push(P('ico',i%2?'#ffffff':'#eef2f6',k,k*.35,k*.8,R(-.55,.55),1.1+R(0,.1),R(-.3,.3),ang()))}return o};
    const storm=()=>{const o=[P('sph','#ffffff',.3,.1,.3,0,.8,0),P('sph','#dfe7ee',.12,.12,.12,0,.82,0)];
      for(let arm=0;arm<3;arm++)for(let i=0;i<9;i++){const t=i/8,a=arm*PI*2/3+t*PI*1.4,d=.15+t*.78,w=.27-t*.13;
        o.push(P('sph',i%2?'#f4f7fa':'#e4ebf1',w,.07+.05*(1-t),w*.6,cos(a)*d,.7+.05*(1-t),sin(a)*d,-a-PI/2))}return o};
    const archi=()=>{const o=[];for(let i=0;i<8;i++){const a=i*PI*2/7+R(-.3,.3),d=i?R(1.4,2.5):0;isle(o,cos(a)*d,sin(a)*d,R(.35,.62),r()*PI)}
      for(let i=0;i<3;i++){const a=ang();palm(o,cos(a)*1.9,sin(a)*1.9,1.4)}return o};
    const bigIsle=()=>{const o=land(9,4.4,.2,.3,0,false,1)();peak(o,R(-.6,.6),R(-.6,.6),.9,R(1.6,2.1));peak(o,R(-1.2,1.2),R(-1.2,1.2),.6,1.1,'#6b6f5a');return o};
    const icecap=()=>{const o=[];for(let i=0;i<18;i++){const x=R(-6.3,6.3),z=R(-3.2,3.2)*(1-Math.abs(x)/10);
      o.push(P('ico',i%3?SNOW:'#e2edf3',R(1.6,2.6),R(.25,.5),R(1.2,1.9),x,-.05,z,r()*PI))}
      for(let i=0;i<6;i++)o.push(P('box','#b9d4e2',R(.8,1.6),.02,.06,R(-6,6),.38,R(-2,2),r()*PI));
      for(let i=0;i<8;i++)o.push(P('ico','#f8fbfd',R(.3,.6),R(.2,.4),R(.3,.5),R(-7,7),.05,R(-4.5,4.5),ang()));return o};
    // ---- placement ----
    const lo=B.min+1,hi=B.max-1,placed=[{x:0,z:0,s:14}],st=api.start;
    const uni=s=>[R(lo+s,hi-s),R(lo+s,hi-s)];
    const near=(cx,cz,rad)=>()=>{const a=ang(),d=Math.sqrt(r())*rad;return[cx+d*cos(a),cz+d*sin(a)]};
    const edgeZ=band=>s=>[R(lo+s,hi-s),r()<.5?R(lo+s,lo+s+band):R(hi-s-band,hi-s)];
    const spot=(s,gen)=>{for(let t=0;t<40;t++){const[x,z]=gen(s);if(x<lo+s||x>hi-s||z<lo+s||z>hi-s)continue;let ok=true;
      for(const p of placed)if((p.x-x)**2+(p.z-z)**2<(p.s+s+.5)**2){ok=false;break}
      if(ok){if(s>.9)placed.push({x,z,s});return[x,z]}}return null};
    // n objects sized a..b; u = unit footprint of the geometry (sc = s/u), hu = height per unit of s
    const put=(n,a,b,name,key,nv,fn,u,hu,gen=uni,ex)=>{for(let i=0;i<n;i++){const s=typeof a=='function'?a():R(a,b),p=spot(s,gen);
      if(p)T(name,s,hu*s,key+ri(nv),fn,p[0],p[1],Object.assign({ry:ang(),sc:s/u},ex?ex():null))}};
    const drift=sp=>()=>{const ax=r()<.5?'x':'z',dir=r()<.5?1:-1;return{mv:{k:'c',ax,dir,sp:R(sp*.6,sp)},ry:ax=='z'?(dir>0?0:PI):(dir>0?PI/2:-PI/2)}};
    T('Home continent',14,14*.2,'phome',land(28,14,.13,.2,6,true,8),0,0,{ry:0});
    put(6,12,16,'Continent','pcont',4,land(28,14,.13,.2,6,true,7),14,.2);
    put(4,9,9.4,'Ice cap','picecap',3,icecap,9,.06,edgeZ(8));
    put(8,8,10,'Small continent','psmall',4,land(16,9,.16,.25,4,true,4),9,.22);
    put(12,5.6,6.4,'Island nation','pnation',4,land(11,6,.2,.3,2,false,3),6,.25);
    put(24,4.3,4.8,'Big island','pbig',5,bigIsle,4.4,.45);
    put(28,3.3,3.7,'Archipelago','parch',5,archi,3.4,.1);
    put(30,2,3,'Hurricane','pstorm',4,storm,1,.9,uni,()=>({rs:R(.15,.3)*(r()<.5?-1:1),mv:drift(.35)().mv}));
    put(150,1,1.6,'Island','pisle',6,()=>{const o=[];isle(o,0,0,1);if(r()<.4)isle(o,R(.5,.8),R(-.6,.6),.35);if(r()<.5)palm(o,-.3,.3,1.5);return o},1.3,.3);
    put(140,.5,.8,'Atoll','patoll',5,atoll,1,.35);put(50,.5,.8,'Atoll','patoll',5,atoll,1,.35,near(0,0,140));
    const cs=()=>.5+1.5*r()*r();put(220,cs,0,'Cloud','pcloud',6,cloud,1,1.3,uni,drift(.25));put(100,cs,0,'Cloud','pcloud',6,cloud,1,1.3,near(0,0,150),drift(.25));
    put(260,.2,.35,'Iceberg','pberg',4,iceberg,.28,.7,edgeZ(70));
    put(300,.28,.34,'Islet','pislet',5,islet,.36,.9);put(160,.28,.34,'Islet','pislet',5,islet,.36,.9,near(0,0,140));
    put(90,.23,.26,'Oil rig','prig',1,rig,.25,1.8);put(40,.23,.26,'Oil rig','prig',1,rig,.25,1.8,near(0,0,140));
    const fleet=(n,gen)=>{put(n*.4,.19,.22,'Cargo ship','pcargo',4,cargo,.2,.75,gen,drift(.8));put(n*.15,.22,.25,'Tanker','ptank',2,tanker,.22,.7,gen,drift(.6));
      put(n*.1,.23,.25,'Cruise ship','pcruise',3,cruise,.35,.85,gen,drift(.7));put(n*.15,.15,.17,'Sailboat','psail',3,sail,.12,1.6,gen,drift(.5));
      put(n*.12,.15,.17,'Trawler','ptrawl',2,trawler,.1,1,gen,drift(.4));put(n*.08,.18,.22,'Whale','pwhale',2,whale,.15,.7,gen,drift(.25))};
    fleet(650,uni);fleet(350,near(0,0,150));
    // a little harbour scene right by the start
    fleet(60,near(st.x,st.z,12));put(12,.28,.34,'Islet','pislet',5,islet,.36,.9,near(st.x,st.z,12));
    put(8,.23,.26,'Oil rig','prig',1,rig,.25,1.8,near(st.x,st.z,12));put(5,.5,.7,'Atoll','patoll',5,atoll,1,.35,near(st.x,st.z,14));
  }
};
})();
