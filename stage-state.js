// Sinkhole City - state stage: the metro area you just ate is now one grey sprawl in the middle of a whole state
(function(){
window.STAGES=window.STAGES||{};
window.STAGES.state={
  name:'State',ground:7,startAt:{x:0,z:38},
  look:{fog:'#b9d3e6',hemi:.62,sun:1.2,wall:['#5a3f2a','#6e4d33','#4a3424','#7a5a3a'],ring:'#ff3d7f'},
  unlocks:[{s:1.3,n:'wind farms'},{s:1.6,n:'forests'},{s:2.2,n:'lakes'},{s:3,n:'hills'},{s:4,n:'cities'},
    {s:5.8,n:'national parks'},{s:7,n:'mountain ridges'},{s:9,n:'metro areas'},{s:15,n:'the big metro'}],
  build(api){
    const P=api.P,r=api.rnd,pick=api.pick,B=api.bounds,PI=Math.PI,cos=Math.cos,sin=Math.sin,hyp=Math.hypot;
    const R=(a,b)=>a+r()*(b-a),ri=n=>Math.floor(r()*n);
    const WALL=['#e9dcc6','#d9b99b','#efe7da','#e3c9b0','#d6a88a','#f2ede2'],ROOF=['#8b3a2e','#9a4b32','#5a4a48','#3d4f5c','#7a5236','#a0553a'];
    const LEAF=[['#355f2e','#4f8a3c'],['#3c6b33','#5a9443'],['#2f5a36','#47804a'],['#46703a','#6b9a4c'],['#5d7f2e','#7fa33f']],PINE=['#24432c','#2c5034','#1f3d2a'];
    const OFF=['#d8d2c6','#c9c3b8','#c3cad0','#e6e2da','#b4b6b4','#d0c2b2'],GLS=['#8bb0c9','#7f9db5','#a6c1d4','#6d8aa3','#b5cad8'];
    const CROP=[['#d8b65a','#c49c42'],['#79a84a','#5d8d36'],['#7b5a3b','#664a30'],['#a8bf6a','#93ab58'],['#c9c25a','#b3ab47']];
    const flat=(o,c,w,d,x,z,y=0,h=.03,a=0)=>o.push(P('box',c,w,h,d,x,y+h/2,z,a));
    const disc=(o,c,ax,az,x,z,y=0,h=.03)=>o.push(P('cyl',c,ax*2,h,az*2,x,y+h/2,z));
    const gable=(o,x,z,a,W,L,H,wc,rc)=>o.push(P('box',wc,W,H,L,x,H/2,z,a),P('box',rc,W*.74,W*.74,L*1.06,x,H,z,a,0,PI/4));
    const house=(o,x,z,a,k=1)=>gable(o,x,z,a,.2*k,.28*k,.14*k,pick(WALL),pick(ROOF));
    const tree=(o,x,z,k=1,y=0)=>{const c=pick(LEAF);o.push(P('cyl','#5b4330',.04*k,.16*k,.04*k,x,y+.08*k,z),
      P('ico',c[0],.15*k,.15*k,.15*k,x,y+.25*k,z),P('ico',c[1],.1*k,.1*k,.1*k,x+.04*k,y+.33*k,z-.03*k))};
    const pine=(o,x,z,k=1,y=0)=>{const c=pick(PINE);o.push(P('cyl','#4e3a2a',.05*k,.14*k,.05*k,x,y+.07*k,z),P('cone',c,.34*k,.5*k,.34*k,x,y+.36*k,z),P('cone',c,.24*k,.36*k,.24*k,x,y+.56*k,z))};
    const bld=(o,x,z,w,d,h,c)=>o.push(P('box',c,w,h,d,x,h/2,z),P('box','#7d7a75',w*.7,h*.04+.01,d*.7,x,h+.005,z));
    const spire=(o,x,z,w,h,c)=>o.push(P('box',c,w,h*.75,w,x,h*.375,z),P('box',c,w*.7,h*.25,w*.7,x,h*.875,z),P('cyl','#e6e9ec',w*.08,h*.15,w*.08,x,h*1.07,z));
    // ---- urban sprawl: grey patch, road grid, buildings that rise towards the middle ----
    const urban=(Rad,st,hmax,patch,sub)=>()=>{const o=[],rw=st*.12;if(sub)disc(o,'#a9b49a',Rad*1.0,Rad*1.0,0,0,0,.02);disc(o,patch,Rad*(sub?.8:1),Rad*(sub?.8:1),0,0,0,.03);
      for(let g=-Rad+st/2;g<Rad;g+=st*2){const L=2*Math.sqrt(Math.max(0,Rad*Rad-g*g))*.95;flat(o,'#5d5e62',rw,L,g,0,.03,.012);flat(o,'#5d5e62',L,rw,0,g,.03,.012)}
      for(let cx=-Rad+st;cx<Rad;cx+=st)for(let cz=-Rad+st;cz<Rad;cz+=st){const d=hyp(cx,cz)+R(-.5,.5)*st;if(d>Rad-st*.5)continue;const f=1-d/Rad;
        if(sub&&f<.2){if(r()<.5)house(o,cx,cz,PI/2*ri(4),st*2.4);else if(r()<.3)tree(o,cx,cz,st*2);continue}
        if(r()<.05){flat(o,'#6f9a4a',st*.8,st*.8,cx,cz,.03,.02);tree(o,cx,cz,st*2.2);continue}
        const h=Math.max(.15,(.15+hmax*f*f*f*R(.4,1.2))*st),w=st*R(.45,.75),dd=st*R(.45,.75);h>2.2*st?spire(o,cx,cz,w,h,pick(GLS)):bld(o,cx,cz,w,dd,h,h>1.2*st?pick(GLS):pick(OFF))}
      return o};
    const bigMetro=()=>{const o=urban(15,.75,13,'#a3a5a9',1)();for(const[x,z,h]of[[0,0,15],[.9,-.7,12.5],[-.8,.8,11],[-.9,-.9,9.5],[1,1,8.5]])spire(o,x,z,.55,h,pick(GLS));return o};
    const town=()=>{const o=[];disc(o,'#a6a69e',.62,.62,0,0,0,.02);flat(o,'#6d6e70',1.2,.05,0,0,.02,.01);flat(o,'#6d6e70',.05,1.2,0,0,.02,.01);
      for(let i=0;i<16;i++){const a=r()*PI*2,d=Math.sqrt(r())*.5,x=cos(a)*d,z=sin(a)*d;if(Math.abs(x)<.06||Math.abs(z)<.06)continue;
        d<.25&&r()<.6?bld(o,x,z,.1,.1,R(.08,.2),pick(OFF)):house(o,x,z,PI/2*ri(4),.45)}
      o.push(P('box','#cfc6b4',.06,.24,.06,.1,.12,.1),P('cone','#4b4b52',.07,.1,.07,.1,.29,.1));for(let i=0;i<6;i++){const a=r()*PI*2;tree(o,cos(a)*.55,sin(a)*.55,.55)}return o};
    const village=()=>{const o=[];disc(o,'#8faa62',.4,.4,0,0,0,.015);flat(o,'#b7ab8f',.78,.04,0,0,.015,.01);
      for(let i=0;i<6;i++)house(o,-.3+i*.12,i%2?.09:-.09,i%2?0:PI,.42);for(let i=0;i<5;i++){const a=r()*PI*2;tree(o,cos(a)*.3,sin(a)*.3,.5)}return o};
    const forest=()=>{const o=[P('ico','#36552f',2.25,.14,1.95,0,-.08,0)];for(let i=0;i<26;i++){const a=r()*PI*2,d=Math.sqrt(r())*.88,x=cos(a)*d*2.2,z=sin(a)*d*1.9;
      r()<.7?pine(o,x,z,R(1,1.6)):tree(o,x,z,R(1.1,1.6))}return o};
    const lake=()=>{const o=[],a=R(2.1,2.4),b=R(1.3,1.8),lx=R(-.6,.6),lz=R(-.4,.4);disc(o,'#cdbf92',a+.16,b+.16,0,0,0,.02);disc(o,'#cdbf92',a*.6+.16,b*.7+.16,lx,lz+b*.5,0,.02);
      disc(o,'#3f7fb0',a,b,0,0,0,.035);disc(o,'#3f7fb0',a*.6,b*.7,lx,lz+b*.5,0,.035);disc(o,'#336c9c',a*.6,b*.55,0,-.1,0,.04);o.push(P('box','#f2f2f2',.08,.06,.2,R(-.8,.8),.07,R(-.4,.4)));
      for(let i=0;i<12;i++){const t=r()*PI*2;r()<.6?tree(o,cos(t)*(a+.3),sin(t)*(b+.3),R(.9,1.3)):pine(o,cos(t)*(a+.3),sin(t)*(b+.3),1)}return o};
    const hill=()=>{const o=[P('ico','#6f9a4a',3.0,1.3,2.7,0,-.25,0),P('ico','#80aa56',1.9,1.05,1.6,.4,.1,-.2),P('ico','#8e8a7c',.35,.25,.3,-.5,1.0,.3)];
      for(let i=0;i<16;i++){const t=r()*PI*2,f=R(.35,.88),x=cos(t)*f*3.0,z=sin(t)*f*2.7,y=-.25+1.3*Math.sqrt(1-f*f)-.08;r()<.6?tree(o,x,z,R(1.1,1.5),y):pine(o,x,z,1.2,y)}return o};
    const peak=(o,x,z,k,snow)=>{const H=5*k;o.push(P('cone','#7b7064',3.6*k,H,3.6*k,x,H/2,z,R(0,PI)),P('cone','#6c6258',2.4*k,H*.6,2.4*k,x+1.1*k,H*.3,z+.6*k,R(0,PI)));
      if(snow)o.push(P('cone','#f4f6f8',1.25*k,H*.34,1.25*k,x,H*.83+.02,z))};
    const ridge=()=>{const o=[P('ico','#5f7f45',8.2,.8,2.9,0,-.25,0)];for(let i=0;i<7;i++){const x=-6.2+i*2.05+R(-.3,.3),k=R(.65,.95)*(i>1&&i<5?1.15:1);peak(o,x,R(-.7,.7),k,k>.8)}
      for(let i=0;i<30;i++){const x=R(-7.5,7.5),z=(r()<.5?1:-1)*R(1.6,2.6);if(Math.abs(z)*8.2<2.9*Math.sqrt(Math.max(0,67-x*x)))pine(o,x,z,R(1.2,1.8))}return o};
    const park=()=>{const o=[];disc(o,'#3e6236',6,5.6,0,0,0,.04);disc(o,'#3f7fb0',1.6,1.1,1.8,1.6,0,.06);peak(o,-2,-1.5,.75,1);peak(o,-.4,-2.8,.55,0);
      for(let i=0;i<90;i++){const a=r()*PI*2,d=Math.sqrt(r())*5.4,x=cos(a)*d,z=sin(a)*d*.93;if(hyp(x-1.8,(z-1.6)*1.4)<2||hyp(x+2,z+1.5)<1.8)continue;r()<.7?pine(o,x,z,R(1.2,2)):tree(o,x,z,R(1.4,2))}
      flat(o,'#8a6a45',.4,.25,3.2,.4,.04,.15);return o};
    const windfarm=()=>{const o=[];flat(o,'#a8bf6a',2.2,1.7,0,0,0,.02);for(let i=0;i<8;i++){const x=-.85+(i%4)*.56,z=i<4?-.45:.45,f=R(0,PI);
      o.push(P('cyl','#f1f1ee',.05,1.3,.05,x,.65,z),P('box','#e6e6e2',.07,.07,.15,x,1.32,z));for(let j=0;j<3;j++){const g=f+j*PI*2/3;o.push(P('box','#f4f4f2',.03,.55,.012,x-.27*sin(g),1.32+.27*cos(g),z+.08,0,0,g))}}return o};
    const farm=()=>{const o=[],c=pick(CROP),c2=pick(CROP);flat(o,c[0],.22,.2,-.05,0);flat(o,c2[0],.12,.2,.12,0);for(let i=0;i<4;i++)flat(o,c[1],.2,.015,-.05,-.075+i*.05,.03,.006);
      gable(o,.1,-.05,0,.05,.08,.05,pick(['#9c2f24','#8a3a2a','#6d7f8c']),'#4a4a4a');o.push(P('cyl','#c9c9c4',.035,.1,.035,.14,.05,.06));return o};
    const homes=()=>{const o=[];flat(o,'#7fa356',.22,.22,0,0,0,.012);house(o,-.04,0,0,.5);house(o,.06,.04,PI/2,.45);tree(o,.06,-.07,.4);return o};
    const grove=()=>{const o=[],n=4+ri(4);for(let i=0;i<n;i++){const a=r()*PI*2,d=R(0,.14);r()<.4?pine(o,cos(a)*d,sin(a)*d,.6):tree(o,cos(a)*d,sin(a)*d,R(.6,.9))}return o};
    // ---- placement with a spatial hash so nothing big overlaps ----
    const G=new Map(),CS=12,lo=B.min+1,hi=B.max-1,cell=v=>Math.floor(v/CS);
    const add=(x,z,s)=>{const p={x,z,s};for(let i=cell(x-s);i<=cell(x+s);i++)for(let j=cell(z-s);j<=cell(z+s);j++){const k=i*4096+j;G.has(k)?G.get(k).push(p):G.set(k,[p])}};
    const fits=(x,z,s)=>{if(x<lo+s||x>hi-s||z<lo+s||z>hi-s)return false;for(let i=cell(x-s-.3);i<=cell(x+s+.3);i++)for(let j=cell(z-s-.3);j<=cell(z+s+.3);j++){const L=G.get(i*4096+j);
      if(L)for(const p of L)if((p.x-x)**2+(p.z-z)**2<(p.s+s+.25)**2)return false}return true};
    const spot=(s,d0=0,d1=600)=>{for(let t=0;t<50;t++){const x=R(lo,hi),z=R(lo,hi),d=hyp(x,z);if(d>=d0&&d<=d1&&fits(x,z,s)){add(x,z,s);return[x,z]}}return null};
    const T=(name,s,h,key,parts,x,z,o)=>api.TH(name,s,h,key,parts,x,z,o);
    const put=(n,s0,s1,d0,fn)=>{for(let i=0;i<n;i++){const s=R(s0,s1),p=spot(s,d0);if(p)fn(p[0],p[1],s)}};
    const rot=()=>r()*PI*2;
    add(0,0,15);T('Metro area',15,16,'smetro',bigMetro,0,0,{ry:0});
    put(4,9,12,110,(x,z,s)=>T('Metro area',s,8*s/10.5,'smet'+ri(4),urban(10.5,.7,8,'#a7a9ac',1),x,z,{ry:rot(),sc:s/10.5}));
    put(6,7,9,40,(x,z,s)=>T('Mountain ridge',s,5.5*s/8,'sridge'+ri(4),ridge,x,z,{ry:rot(),sc:s/8.2}));
    put(7,5.8,6.4,40,(x,z,s)=>T('National park',s,3*s/6,'spark'+ri(4),park,x,z,{ry:rot(),sc:s/6}));
    put(38,4,6,30,(x,z,s)=>T('City',s,3*s/5,'scity'+ri(5),urban(5,.6,5,'#a9aaa8',1),x,z,{ry:rot(),sc:s/5}));
    put(60,2.8,3.2,25,(x,z,s)=>T('Hills',s,1.3*s/3,'shill'+ri(5),hill,x,z,{ry:rot(),sc:s/3}));
    put(40,2,3,25,(x,z,s)=>T('Lake',s,.1,'slake'+ri(5),lake,x,z,{ry:rot(),sc:s/2.55}));
    put(165,1.5,2.5,20,(x,z,s)=>T('Forest',s,1.1*s/2.25,'sforest'+ri(6),forest,x,z,{ry:rot(),sc:s/2.25}));
    put(32,1.3,1.4,25,(x,z,s)=>T('Wind farm',s,1.6*s/1.4,'swind'+ri(3),windfarm,x,z,{ry:rot(),sc:s/1.4}));
    put(220,.5,.8,18,(x,z,s)=>T('Small town',s,.3*s/.65,'stown'+ri(6),town,x,z,{ry:rot(),sc:s/.65}));
    put(280,.38,.45,17,(x,z,s)=>T('Village',s,.12,'svil'+ri(5),village,x,z,{ry:rot(),sc:s/.4}));
    put(900,.22,.3,16,(x,z,s)=>T('Trees',s,.4*s/.25,'sgrove'+ri(6),grove,x,z,{ry:rot(),sc:s/.25}));
    put(680,.14,.16,16,(x,z,s)=>T('Farm',s,.08,'sfarm'+ri(6),farm,x,z,{ry:PI/2*ri(4),sc:s/.15}));
    put(560,.14,.16,16,(x,z,s)=>T('Houses',s,.1,'shome'+ri(6),homes,x,z,{ry:rot(),sc:s/.15}));
    // freight trains rolling along straight lines across the state
    const train=(x,z,ax,dir)=>{const c=pick(['#7a3b2a','#3d5a80','#c9a227','#2f6b4f']);T('Freight train',.3,.06,'strain'+ri(4),()=>{const o=[P('box','#c0392b',.06,.06,.1,0,.03,.24)];
      for(let i=0;i<5;i++)o.push(P('box',r()<.6?c:pick(['#7a3b2a','#3d5a80','#c9a227','#2f6b4f']),.055,.05,.08,0,.025,.14-i*.095));return o},x,z,
      {ry:ax=='z'?(dir>0?0:PI):(dir>0?PI/2:-PI/2),mv:{k:'c',ax,dir,sp:R(2,3)}})};
    for(let i=0;i<36;i++){const L=pick([-130,90,240]),dir=r()<.5?1:-1,t=R(B.min+2,B.max-2);i%2?train(L+dir*.4,t,'z',dir):train(t,L+dir*.4,'x',dir)}
    // the edge of the big metro and the start: lots of little things right away
    const st=api.start||{x:0,z:38},near=[['Trees',.25,'sgrove',grove,.4],['Farm',.15,'sfarm',farm,.08],['Houses',.15,'shome',homes,.1],['Village',.4,'svil',village,.12]];
    for(let i=0;i<60;i++){const a=r()*PI*2,d=R(3,13),x=st.x+cos(a)*d,z=st.z+sin(a)*d,q=near[i%4];if(fits(x,z,q[1])){add(x,z,q[1]);T(q[0],q[1],q[4],q[2]+ri(4),q[3],x,z,{ry:rot()})}}
  }
};
})();
