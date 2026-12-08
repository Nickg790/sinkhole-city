// Sinkhole City - stage: Country (towns, metro areas, mountain ranges and whole states are now the food)
(function(){
window.STAGES=window.STAGES||{};
window.STAGES.country={
  name:'Country',ground:8,
  look:{fog:'#a9c9e0',hemi:.62,sun:1.2,wall:['#5a3f2a','#6e4d33','#4a3424','#7a5a3a'],ring:'#ff3d7f'},
  startAt:{x:23,z:12},
  unlocks:[{s:1.2,n:'cities'},{s:1.5,n:'mountain peaks'},{s:2,n:'metro areas'},{s:3,n:'deserts'},{s:4,n:'great lakes'},
    {s:5,n:'national forests'},{s:6,n:'mountain ranges'},{s:10,n:'states'},{s:15,n:'your home state'}],
  build(api){
    const P=api.P,r=api.rnd,pick=api.pick,B=api.bounds,T=api.TH,PI=Math.PI,cos=Math.cos,sin=Math.sin,hyp=Math.hypot;
    const R=(a,b)=>a+r()*(b-a),ri=n=>Math.floor(r()*n),ang=()=>r()*PI*2;
    const GRN=['#4f8a3c','#5d9644','#6fa04c','#447f38'],FOR=['#2c5e2e','#24522a','#356b33','#1f4a28'],FARM=['#a8a256','#b9ae62','#8f9a4a','#c2b36e'],
      BRN=['#8a6a44','#9a7a50','#7a5c3a'],DES=['#d8b874','#cfa964','#e2c48a'],ROCK=['#7d776f','#8c857b','#6c665f','#746a60'],SNOW='#f4f7fa',
      WAT=['#3b7fb4','#3576aa','#4a8ec0'],GREY=['#a9a9a6','#8f8f8c','#bdbdb8','#7d7f82','#cfcac0'],GLASS=['#5d7fa3','#7c9cbf','#4a6a8a','#9fb4c8'],
      ROOF=['#a8553c','#8c4a36','#6e5a4a'];
    const PALS=[[GRN,FARM],[FARM,BRN],[DES,BRN,FARM],[GRN,FOR,FARM],[BRN,ROCK,DES],[GRN,GRN,FOR]];
    // ---- part helpers (all builders use a unit footprint: radius ~1, base y=0; placed with opts.sc = s) ----
    const tree=(o,x,z,k,y=0)=>r()<.5?o.push(P('cone',pick(FOR),k,k*1.6,k,x,y+k*.8,z)):o.push(P('ico',pick(FOR),k*.55,k*.6,k*.55,x,y+k*.5,z));
    const bld=(o,x,z,w,h,c,y=0)=>o.push(P('box',c||pick(GREY),w,h,w*R(.7,1.3),x,y+h/2,z,r()*PI));
    const disc=(o,c,rx,rz,y,t=.04)=>o.push(P('cyl',c,rx*2,t,rz*2,0,y,0));
    const peakAt=(o,x,z,rr,h,snow,y=0)=>{o.push(P('cone',pick(ROCK),rr*2,h,rr*2,x,y+h/2,z,ang()));
      if(snow)o.push(P('cone',SNOW,rr*.95,h*.45,rr*.95,x,y+h*.775+.004,z))};
    const town=()=>{const o=[];disc(o,'#cfc7ad',.95,.95,.02);o.push(P('box','#5b5b5b',1.8,.02,.1,0,.05,0,ang()));
      for(let i=0,n=5+ri(5);i<n;i++){const a=ang(),d=R(0,.62);bld(o,cos(a)*d,sin(a)*d,R(.18,.3),R(.15,.45),r()<.3?pick(ROOF):null)}
      if(r()<.6)tree(o,R(-.6,.6),R(-.6,.6),.25);return o};
    const forest=()=>{const o=[P('ico','#2d4f26',.95,.05,.85,0,-.01,0,ang())];
      for(let i=0,n=7+ri(5);i<n;i++){const a=ang(),d=R(0,.7);tree(o,cos(a)*d,sin(a)*d,R(.25,.42))}return o};
    const lake=()=>{const o=[P('ico','#6d9a4b',1,.04,.8,0,-.01,0)],e=R(.62,.78);o.push(P('ico',pick(WAT),.86,.04,.86*e,0,.012,0));
      for(let i=0;i<4;i++){const a=ang();tree(o,cos(a)*.88,sin(a)*.7,R(.12,.18))}
      o.push(P('box','#f2f2ee',.08,.04,.18,R(-.3,.3),.06,R(-.2,.2),ang()),P('box','#7a5a3a',.3,.03,.05,.7,.05,0));return o};
    const river=()=>{const o=[];let x=-.95,z=R(-.3,.3),a=R(-.4,.4);
      for(let i=0;i<7;i++){const L=.32,nx=x+cos(a)*L,nz=z+sin(a)*L,mx=(x+nx)/2,mz=(z+nz)/2;
        o.push(P('box','#5f9446',L+.1,.03,.28,mx,.015,mz,-a),P('box',pick(WAT),L+.06,.045,.11,mx,.022,mz,-a));
        if(r()<.5)tree(o,mx+R(-.05,.05),mz+(r()<.5?.2:-.2),.12);x=nx;z=nz;a+=R(-.6,.6)-z*.9;a=Math.max(-1,Math.min(1,a))}return o};
    const city=()=>{const o=[];disc(o,'#9c9a94',.92,.92,.02);o.push(P('box','#4e4e4e',1.8,.02,.08,0,.05,0),P('box','#4e4e4e',.08,.02,1.8,0,.05,0));
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const x=i*.3+R(-.04,.04),z=j*.3+R(-.04,.04),d=hyp(x,z);if(d>.8||!i||!j)continue;
        if(r()<.12){o.push(P('ico','#4f8a3c',.12,.05,.12,x,.04,z));continue}
        const h=R(.12,.35)+(1-d)*R(.3,.9);bld(o,x,z,R(.13,.2),h,h>.5?pick(GLASS):null,.04)}return o};
    const peak=()=>{const o=[P('ico',pick(BRN),1,.06,.9,0,-.01,0,ang())];
      peakAt(o,0,0,.55,1.35,1);peakAt(o,R(.35,.5),R(-.3,.3),.35,.75,r()<.6);peakAt(o,R(-.5,-.35),R(-.3,.3),.32,.6,0);
      for(let i=0;i<5;i++){const a=ang();tree(o,cos(a)*.8,sin(a)*.7,R(.1,.16))}return o};
    const metro=()=>{const o=[P('ico','#b9b4a2',1,.05,.95,0,-.015,0,ang()),P('cyl','#8f8e8a',1.2,.05,1.2,0,.02,0),P('ring','#555555',.62,1,.62,0,.05,0)];
      for(let k=0;k<3;k++)o.push(P('box','#4a4a4a',1.95,.02,.05,0,.05,0,k*PI/3+R(-.2,.2)));
      for(let i=0;i<14;i++){const a=ang(),d=R(0,.3);bld(o,cos(a)*d,sin(a)*d,R(.06,.1),R(.12,.5)*(1-d*1.6),pick(GLASS),.04)}
      for(let i=0;i<16;i++){const a=ang(),d=R(.4,.88);bld(o,cos(a)*d,sin(a)*d,R(.08,.14),R(.03,.07))}
      for(let i=0;i<3;i++){const a=ang(),d=R(.4,.8);o.push(P('ico','#4f8a3c',.1,.04,.1,cos(a)*d,0,sin(a)*d))}return o};
    const desert=()=>{const o=[P('ico','#d6b676',1,.06,.85,0,-.02,0,ang())],da=R(0,PI);
      for(let i=0;i<12;i++){const x=R(-.65,.65),z=R(-.5,.5);if(hyp(x,z)>.75)continue;
        o.push(P('sph',pick(DES),R(.35,.6),R(.07,.12),R(.1,.15),x,.02,z,da+R(-.2,.2)))}
      for(let i=0,n=2+ri(2);i<n;i++){const a=ang(),d=R(.2,.6),rr=R(.08,.14),h=R(.12,.22),x=cos(a)*d,z=sin(a)*d;
        o.push(P('cyl','#b8673d',rr*2,h,rr*2,x,h/2,z),P('cyl','#c98a5a',rr*2.05,.015,rr*2.05,x,h,z))}
      if(r()<.6)o.push(P('ico','#4f8a3c',.08,.04,.08,R(-.4,.4),.01,R(-.4,.4)),P('ico',WAT[0],.04,.02,.04,0,.03,0));return o};
    const bigLake=()=>{const o=[P('ico','#6a9748',1,.04,.86,0,-.01,0,ang())],e=R(.62,.78);o.push(P('ico',pick(WAT),.9,.04,.9*e*.95,0,.012,0));
      for(let i=0;i<2;i++){const x=R(-.4,.4),z=R(-.2,.2)*e;o.push(P('ico','#5d9644',.1,.05,.08,x,.02,z));tree(o,x,z,.06,.04)}
      for(let i=0;i<5;i++){const a=ang(),x=cos(a)*.93,z=sin(a)*.8;bld(o,x,z,.06,.06);bld(o,x+.06,z+.03,.05,.04)}
      for(let i=0;i<3;i++)o.push(P('cone','#f4f4f0',.03,.06,.01,R(-.5,.5),.06,R(-.25,.25)));
      for(let i=0;i<8;i++){const a=ang();tree(o,cos(a)*.95,sin(a)*.82,R(.05,.08))}return o};
    const natForest=()=>{const o=[P('ico','#2a4a24',1,.06,.9,0,-.02,0,ang())];
      for(let i=0;i<26;i++){const a=ang(),d=Math.sqrt(r())*.82;tree(o,cos(a)*d,sin(a)*d,R(.14,.24))}
      o.push(P('ico',pick(WAT),.18,.03,.12,R(-.3,.3),.03,R(-.3,.3)));peakAt(o,R(-.4,.4),R(-.4,.4),.2,.42,0);return o};
    const range=()=>{const o=[],n=8+ri(3),bend=R(-.3,.3);
      for(let i=0;i<n;i++){const t=i/(n-1)*2-1,x=t*.82,z=bend*(1-t*t)+R(-.1,.1),rr=R(.16,.25)*(1-Math.abs(t)*.35),h=rr*R(2.4,3.4);
        o.push(P('ico',pick(BRN),rr*1.7,.06,rr*1.4,x,-.01,z,ang()));peakAt(o,x,z,rr,h,1);
        if(r()<.7)peakAt(o,x+R(-.1,.1),z+(r()<.5?1:-1)*rr*R(.8,1.1),rr*.6,h*R(.45,.65),r()<.5);
        if(r()<.5)tree(o,x+R(-.1,.1),z+(r()<.5?1:-1)*rr*1.3,.06)}return o};
    // a state: blob-walk of coloured terrain patches with a pale border, a ridge, forests, lakes, a river and tiny grey cities
    const state=home=>()=>{const o=[],bl=[],pal=home?PALS[0]:pick(PALS),top=.055;
      for(let i=0;bl.length<22&&i<900;i++){const rr=R(.2,.34),b=bl.length?pick(bl):null,a=ang(),d=b?(b.rr+rr)*R(.4,.7):0,
        x=b?b.x+cos(a)*d:0,z=b?b.z+sin(a)*d:0;if(hyp(x,z)+rr<.98)bl.push({x,z,rr,e:R(.7,1),ry:ang()})}
      for(const b of bl)o.push(P('ico','#ece2bd',b.rr*1.08,.04,b.rr*1.08*b.e,b.x,-.006,b.z,b.ry));
      for(const b of bl)o.push(P('ico',pick(pick(pal)),b.rr,.065,b.rr*b.e,b.x,-.01,b.z,b.ry));
      const at=()=>{const b=pick(bl);return[b.x+R(-.45,.45)*b.rr,b.z+R(-.45,.45)*b.rr*b.e]};
      const ma=ang(),c0=pick(bl);for(let i=0;i<6;i++){const t=i/5*2-1,x=c0.x+cos(ma)*t*.38,z=c0.z+sin(ma)*t*.38;
        if(hyp(x,z)<.85)peakAt(o,x,z,R(.05,.075),R(.12,.2),1,.02)}
      for(let i=0;i<8;i++){const[x,z]=at();o.push(P('ico',pick(FOR),R(.05,.09),.04,R(.05,.09),x,top,z))}
      for(let i=0;i<2;i++){const[x,z]=at();o.push(P('ico',pick(WAT),R(.05,.08),.02,R(.04,.06),x,top+.005,z,ang()))}
      let rx=bl[0].x,rz=bl[0].z,ra=ang();for(let i=0;i<7;i++){const nx=rx+cos(ra)*.12,nz=rz+sin(ra)*.12;if(hyp(nx,nz)>.9)break;
        o.push(P('box',WAT[1],.13,.012,.025,(rx+nx)/2,top+.004,(rz+nz)/2,-ra));rx=nx;rz=nz;ra+=R(-.6,.6)}
      for(let i=0;i<(home?8:5);i++){const[x,z]=at();for(let k=0;k<3;k++)bld(o,x+R(-.03,.03),z+R(-.03,.03),R(.02,.035),R(.03,.07),null,top-.01)}
      if(home){o.push(P('cyl','#8f8e8a',.34,.02,.34,0,top+.005,0));for(let i=0;i<10;i++){const a=ang(),d=R(0,.12);bld(o,cos(a)*d,sin(a)*d,.025,R(.05,.14),pick(GLASS),top)}}
      return o};
    // ---- placement ----
    const lo=B.min+10,hi=B.max-10,placed=[{x:0,z:0,s:15}],st=api.start;let cnt=0;
    const uni=s=>[R(lo+s,hi-s),R(lo+s,hi-s)];
    const near=(cx,cz,rad)=>()=>{const a=ang(),d=Math.sqrt(r())*rad;return[cx+d*cos(a),cz+d*sin(a)]};
    const spot=(s,gen)=>{for(let t=0;t<40;t++){const[x,z]=gen(s);if(x<lo+s||x>hi-s||z<lo+s||z>hi-s)continue;let ok=true;
      for(const p of placed)if((p.x-x)**2+(p.z-z)**2<(p.s+s+.4)**2){ok=false;break}
      if(ok){if(s>.9)placed.push({x,z,s});return[x,z]}}return null};
    const put=(n,a,b,name,key,nv,fn,hu,gen=uni)=>{for(let i=0;i<n;i++){const s=R(a,b),p=spot(s,gen);
      if(p&&T(name,s,hu*s,key+ri(nv),fn,p[0],p[1],{ry:ang(),sc:s}))cnt++}};
    if(T('Home state',15,15*.25,'chome',state(true),0,0,{ry:0,sc:15}))cnt++;
    put(9,10,13,'State','cstate',6,state(false),.25);
    put(10,6,9,'Mountain range','crange',5,range,.8);
    put(12,4.6,5.4,'National forest','cnatf',4,natForest,.4);
    put(13,3.6,4.4,'Great lake','cblake',4,bigLake,.12);
    put(14,3,5,'Desert','cdes',5,desert,.22);
    put(40,2,4,'Metro area','cmetro',5,metro,.5);
    put(60,1.5,3,'Mountain peak','cpeak',5,peak,1.35);
    put(130,.8,1.5,'City','ccity',6,city,1);put(40,.8,1.5,'City','ccity',6,city,1,near(0,0,120));
    put(90,.6,1,'River','criver',5,river,.1);
    put(140,.5,1,'Lake','clake',5,lake,.12);put(80,.5,1,'Lake','clake',5,lake,.12,near(0,0,120));
    put(450,.3,.6,'Forest','cforest',5,forest,.7);put(250,.3,.6,'Forest','cforest',5,forest,.7,near(0,0,130));
    put(1000,.15,.3,'Town','ctown',6,town,.5);put(500,.15,.3,'Town','ctown',6,town,.5,near(0,0,130));
    // a busy patch around the start so the first seconds are full of food
    put(70,.15,.3,'Town','ctown',6,town,.5,near(st.x,st.z,14));put(35,.3,.6,'Forest','cforest',5,forest,.7,near(st.x,st.z,14));
    put(10,.5,.9,'Lake','clake',5,lake,.12,near(st.x,st.z,16));
  }
};
})();
