// Sinkhole City - metro stage: the city block grid you just ate is now one block of a whole metropolitan area
(function(){
window.STAGES=window.STAGES||{};
window.STAGES.metro={
  name:'Metro area',ground:6,startAt:{x:0,z:70},
  look:{fog:'#b4d2e6',hemi:.62,sun:1.2,wall:['#5a3f2a','#6e4d33','#4a3424','#7a5a3a'],ring:'#ff3d7f'},
  unlocks:[{s:1.3,n:'villages'},{s:1.5,n:'schools and malls'},{s:1.8,n:'neighbourhoods'},{s:2.5,n:'stadiums and train yards'},
    {s:3,n:'harbours and industrial zones'},{s:3.6,n:'office districts'},{s:4.5,n:'airports'},{s:5.5,n:'edge cities'},
    {s:7.5,n:'downtowns'},{s:15,n:'the downtown core'}],
  build(api){
    const P=api.P,r=api.rnd,pick=api.pick,B=api.bounds,PI=Math.PI,cos=Math.cos,sin=Math.sin,hyp=Math.hypot;
    const R=(a,b)=>a+r()*(b-a),ri=n=>Math.floor(r()*n);
    const WALL=['#e9dcc6','#d9b99b','#efe7da','#e3c9b0','#d6a88a','#cfc2b2','#f2ede2','#c9b08e'];
    const ROOF=['#8b3a2e','#9a4b32','#5a4a48','#3d4f5c','#7a5236','#6e6e6e','#a0553a'];
    const LEAF=[['#355f2e','#4f8a3c'],['#3c6b33','#5a9443'],['#2f5a36','#47804a'],['#46703a','#6b9a4c']],PINE=['#24432c','#2c5034','#1f3d2a'];
    const OFF=['#d8c8b0','#c9b79c','#b9c3c9','#e6e0d6','#a7a9a6','#cdb5a0','#bfb3a5','#b8a48c'];
    const GLS=['#7f9db5','#6d8aa3','#a6b8c6','#5f7d96','#8bb0c9','#4f6b84','#9fc3d8','#3f5f7a'];
    const CARC=['#c0392b','#2e5fa8','#f2f2f2','#222326','#e1b12c','#8a9499','#2f8a4f','#d35400'];
    const CROP=[['#d8b65a','#c49c42'],['#79a84a','#5d8d36'],['#7b5a3b','#664a30'],['#a8bf6a','#93ab58'],['#c9c25a','#b3ab47']];
    const rv=(dx,dz,a)=>[dx*cos(a)+dz*sin(a),-dx*sin(a)+dz*cos(a)];
    const flat=(o,c,w,d,x,z,y=0,h=.03,a=0)=>o.push(P('box',c,w,h,d,x,y+h/2,z,a));
    const disc=(o,c,ax,az,x,z,y=0,h=.03)=>o.push(P('cyl',c,ax*2,h,az*2,x,y+h/2,z));
    const gable=(o,x,z,a,W,L,H,wc,rc)=>o.push(P('box',wc,W,H,L,x,H/2,z,a),P('box',rc,W*.74,W*.74,L*1.06,x,H,z,a,0,PI/4));
    const house=(o,x,z,a,k=1)=>gable(o,x,z,a,.2*k,.28*k,.14*k,pick(WALL),pick(ROOF));
    const tree=(o,x,z,k=1,y=0)=>{const c=pick(LEAF);o.push(P('cyl','#5b4330',.04*k,.16*k,.04*k,x,y+.08*k,z),
      P('ico',c[0],.15*k,.15*k,.15*k,x,y+.25*k,z),P('ico',c[1],.1*k,.1*k,.1*k,x+.04*k,y+.33*k,z-.03*k))};
    const pine=(o,x,z,k=1)=>{const c=pick(PINE);o.push(P('cyl','#4e3a2a',.05*k,.14*k,.05*k,x,.07*k,z),P('cone',c,.34*k,.5*k,.34*k,x,.36*k,z),P('cone',c,.24*k,.36*k,.24*k,x,.56*k,z))};
    const bld=(o,x,z,w,d,h,c,a=0)=>o.push(P('box',c,w,h,d,x,h/2,z,a),P('box','#77736d',w*.75,.04,d*.75,x,h+.02,z,a));
    // glass tower with a crown (setback, cylinder + spire, or antenna) and dark window bands
    const tower=(o,x,z,w,d,h,c)=>{const t=r();o.push(P('box',c,w,h*.72,d,x,h*.36,z));
      if(t<.4)o.push(P('box',c,w*.72,h*.28,d*.72,x,h*.86,z),P('box','#c9cdd1',w*.34,h*.05,d*.34,x,h*1.02,z));
      else if(t<.7)o.push(P('cyl',c,w*.82,h*.28,d*.82,x,h*.86,z),P('cone','#dfe4e8',w*.5,h*.22,d*.5,x,h*1.1,z));
      else o.push(P('box',pick(GLS),w*.86,h*.28,d*.86,x,h*.86,z),P('cyl','#e6e9ec',w*.07,h*.24,w*.07,x,h*1.12,z));
      if(h>3)for(let y=h*.14;y<h*.7;y+=h*.17)o.push(P('box','#2b3a48',w*1.01,h*.018,d*1.01,x,y,z))};
    const car=c=>[P('box',c,.1,.045,.22,0,.035,0),P('box','#2a333c',.086,.04,.11,0,.077,-.01),P('box',c,.09,.008,.1,0,.1,-.01)];
    const parkLot=(o,x,z,w,d)=>{flat(o,'#5d5e62',w,d,x,z,0,.025);for(let i=0;i<w/.13-1;i++)for(let j=0;j<2;j++)if(r()<.7)
      o.push(P('box',pick(CARC),.07,.04,.11,x-w/2+.13*(i+.8),.045,z+(j?.2:-.2)*d))};
    // ---- clusters ----
    const urban=(Rad,st,hmax,per,patch,riv)=>()=>{const o=[],rw=st*.14,rz=-Rad+st/2+st*Math.round(R(.35,.65)*2*Rad/st);disc(o,patch,Rad,Rad,0,0,0,.03);
      for(let g=-Rad+st/2;g<Rad;g+=st){const L=2*Math.sqrt(Math.max(0,Rad*Rad-g*g))*.96;flat(o,'#56575b',rw,L,g,0,.03,.012);flat(o,'#56575b',L,rw,0,g,.03,.012)}
      if(riv){const L=2*Math.sqrt(Math.max(0,Rad*Rad-rz*rz));flat(o,'#7fa35a',L,st*1.5,0,rz,.03,.02);flat(o,'#3f7fae',L*1.02,st*.9,0,rz,.03,.035);
        for(let i=0;i<4;i++)flat(o,'#8d8a84',st*.25,st*1.6,R(-.6,.6)*Rad,rz,.06,.04)}
      for(let cx=-Rad+st;cx<Rad;cx+=st)for(let cz=-Rad+st;cz<Rad;cz+=st){const d=hyp(cx,cz);if(d>Rad-st*.6||(riv&&Math.abs(cz-rz)<st))continue;
        const f=1-d/Rad,in_=st-rw*1.6;if(r()<.06){flat(o,'#6f9a4a',in_,in_,cx,cz,.03,.02);for(let k=0;k<3;k++)tree(o,cx+R(-.3,.3)*in_,cz+R(-.3,.3)*in_,st*.9);continue}
        const n=r()<per?2:1;for(let k=0;k<n;k++){const w=in_*(n==2?R(.35,.45):R(.55,.85)),dd=in_*R(.5,.85),h=Math.max(.12,(.1+hmax*f*f*f*R(.45,1.15))*st);
          const x=cx+(n==2?(k?.25:-.25)*in_:0),z=cz+R(-.05,.05)*in_;h>1.4*st?tower(o,x,z,w,dd,h,pick(GLS)):bld(o,x,z,w,dd,h,h>.6*st?pick(GLS):pick(OFF))}}
      return o};
    const core=()=>{const o=urban(15,1.3,10,.08,'#8a8b8f',1)();const lm=[[0,0,23,1.1,'#8bb0c9'],[1.4,-1.3,19,.9,'#4f6b84'],[-1.5,1.2,17,1,'#a6b8c6'],[-1.3,-1.6,14,.9,'#6d8aa3']];
      for(const[x,z,h,w,c]of lm){o.push(P('box','#5d5e62',w*1.5,.1,w*1.5,x,.05,z));tower(o,x,z,w,w,h,c)}
      o.push(P('cyl','#e8ecef',.08,5,.08,0,25,0),P('sph','#ff5544',.18,.18,.18,0,27.5,0));return o};
    const downtown=()=>{const o=urban(8,1.15,6.5,.1,'#8c8d90',r()<.6)();const h=R(9,13);tower(o,R(-.6,.6),R(-.6,.6),.9,.9,h,pick(GLS));return o};
    const block=()=>{const o=[],n=2+ri(2),m=2+ri(2),cw=1.24/n,cd=1.24/m;flat(o,'#8f8f8d',1.4,1.4,0,0,0,.035);
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){const x=-.62+cw*(i+.5),z=-.62+cd*(j+.5);if(r()<.08){tree(o,x,z,.9);continue}
        const w=cw*R(.68,.88),d=cd*R(.68,.88),h=R(.15,.8)*(r()<.25?2:1);h>.9?tower(o,x,z,w,d,h,pick(GLS)):bld(o,x,z,w,d,h,pick(OFF))}return o};
    const shop=()=>{const o=[];flat(o,'#a9a7a0',.42,.42,0,0,0,.02);if(r()<.5){bld(o,0,0,.28,.22,R(.28,.5),pick(OFF));o.push(P('box','#4a5866',.285,.015,.225,0,.12,0))}
      else{bld(o,0,.04,.34,.24,.13,pick(WALL));o.push(P('box',pick(['#c0392b','#2e7d5b','#2e5fa8','#d68a1c']),.36,.02,.06,0,.09,-.11),P('box','#f2f2e8',.14,.06,.02,0,.17,-.12))}return o};
    const school=()=>{const o=[];flat(o,'#86ab5e',2.4,1.6,0,0,0,.02);const bc=pick(['#b5654a','#c48a5a','#a9574a']);
      bld(o,-.65,-.35,.95,.35,.26,bc);bld(o,-.95,.1,.35,.6,.26,bc);disc(o,'#b0523d',.55,.38,.55,.15,.02,.02);disc(o,'#5aa04c',.42,.26,.55,.15,.02,.025);
      parkLot(o,-.55,.55,1.0,.4);for(let i=0;i<3;i++)o.push(P('box','#f2c21b',.08,.07,.26,-.3+i*.12,.055,-.7+.13));for(let i=0;i<5;i++)tree(o,1.05,-.7+i*.35,.8);return o};
    const mall=()=>{const o=[];flat(o,'#7d7e82',2.4,1.6,0,0,0,.02);bld(o,0,-.35,1.5,.75,.3,pick(['#d9d4c8','#e2ddd2','#cfc8bb']));
      for(let i=0;i<4;i++)o.push(P('box','#9fc3d8',.18,.05,.3,-.5+i*.33,.33,-.35));o.push(P('box',pick(['#c0392b','#2e5fa8']),.3,.08,.05,0,.26,.04));
      parkLot(o,0,.42,2.2,.32);parkLot(o,0,.72,2.2,.25);for(let i=0;i<6;i++)tree(o,-1.1+i*.44,-.78,.6);return o};
    const stadium=()=>{const o=[],seat=pick(['#2d5fa0','#a03030','#3b7d3b','#c9a227']);disc(o,'#8d8d8d',2.05,1.65,0,0,0,.02);
      flat(o,'#4f9a45',1.6,1.0,0,0,.04,.015);for(let i=0;i<8;i+=2)flat(o,'#5cab50',.2,1.0,-.7+i*.2,0,.04,.018);
      for(let t=0;t<3;t++){const ax=1.45+t*.18,az=1.05+t*.18,h=.12+t*.12,n=22;for(let i=0;i<n;i++){const f=i/n*PI*2,tx=-ax*sin(f),tz=az*cos(f);
        o.push(P('box',t==1?seat:'#cfcfcf',hyp(tx,tz)*PI*2/n*1.05,h,.2,ax*cos(f),h/2,az*sin(f),-Math.atan2(tz,tx)))}}
      for(const[x,z]of[[1.5,1.1],[-1.5,1.1],[1.5,-1.1],[-1.5,-1.1]])o.push(P('cyl','#9a9a9a',.04,.8,.04,x,.4,z),P('box','#f2f2e6',.14,.06,.06,x,.82,z));return o};
    const yard=()=>{const o=[],TC=['#7a3b2a','#3d5a80','#c9a227','#4a4a4a','#2f6b4f','#a0a0a0'];flat(o,'#7d736a',4.6,1.6,0,0,0,.03);
      for(let i=0;i<8;i++){const z=-.66+i*.19;flat(o,'#4a4038',4.2,.05,-.2,z,.03,.012);if(r()<.8){let x=R(-2.3,-1.2);const c=pick(TC),n=4+ri(10);
        for(let k=0;k<n&&x<1.4;k++,x+=.27)o.push(P('box',r()<.6?c:pick(TC),.24,.09,.11,x+.12,.08,z))}}
      bld(o,2.0,0,.5,1.4,.35,'#9a8f84');o.push(P('box','#5a5550',.52,.05,1.42,2.0,.37,0));return o};
    const port=()=>{const o=[],CC=['#c0392b','#2e5fa8','#e1b12c','#2f8a4f','#d35400','#8a9499'];flat(o,'#3d7fb0',5.2,1.4,0,-.8,0,.03);flat(o,'#a7a49c',5.2,1.6,0,.7,0,.05);
      for(let i=0;i<3;i++)flat(o,'#a7a49c',.3,.9,-1.8+i*1.8,-.6,0,.05);
      for(let i=0;i<10;i++)for(let j=0;j<3;j++)if(r()<.8){const h=.06*(1+ri(3));o.push(P('box',pick(CC),.32,h,.1,-2.2+i*.42,.05+h/2,.45+j*.16))}
      for(let i=0;i<4;i++){const x=-1.8+i*1.2;o.push(P('box','#d35400',.05,.6,.05,x-.1,.35,.05),P('box','#d35400',.05,.6,.05,x+.1,.35,.05),P('box','#d35400',.08,.06,.9,x,.66,-.15))}
      for(let i=0;i<5;i++){const x=-2.2+i*1.05+R(-.1,.1),z=R(-1.3,-.95),L=R(.5,.9);o.push(P('box',pick(['#2b2b2b','#8b2e2e','#1f3d5c']),.18,.08,L,x,.04,z,PI/2),
        P('box','#f2f2f2',.14,.1,.12,x+L*.35,.12,z),P('box',pick(CC),.12,.06,L*.4,x-L*.05,.11,z,PI/2))}
      for(let i=0;i<3;i++)bld(o,-1.6+i*1.6,1.3,1.0,.35,.22,'#b9c3c9');return o};
    const plane=(o,x,z,a,k=1)=>{const[tx,tz]=rv(0,-.2*k,a);o.push(P('box','#f4f4f4',.07*k,.06*k,.5*k,x,.06,z,a),P('box','#e6e6e6',.5*k,.015*k,.1*k,x,.05,z,a),
      P('box','#e6e6e6',.18*k,.012*k,.06*k,x+tx,.08,z+tz,a),P('box','#2f5fa0',.015*k,.12*k,.08*k,x+tx,.12,z+tz,a))};
    const airport=()=>{const o=[];flat(o,'#8aa868',8.6,3.0,0,.1,0,.02);flat(o,'#3d3d40',8.0,.45,0,-.7,.02,.015);for(let i=0;i<14;i++)flat(o,'#f0f0f0',.25,.03,-3.4+i*.52,-.7,.035,.005);
      flat(o,'#55555a',7.0,.16,0,-.1,.02,.014);flat(o,'#8d8d8d',3.6,1.0,-.3,.55,.02,.015);flat(o,'#d9d9d4',2.6,.32,-.3,1.25,0,.35);flat(o,'#6d8aa3',2.62,.1,-.3,1.25,.18,.08);
      o.push(P('cyl','#d0d0cb',.12,1.0,.12,2.3,.5,1.1),P('cyl','#5f7d96',.3,.14,.3,2.3,1.07,1.1));parkLot(o,2.9,.45,1.4,.5);
      for(let i=0;i<5;i++)plane(o,-1.6+i*.65,.55,PI);plane(o,-2.5,-.7,PI/2,1.1);plane(o,1.8,-.7,PI/2,1.1);return o};
    const industry=()=>{const o=[];flat(o,'#9b978e',4.4,3.2,0,0,0,.03);
      for(let i=0;i<4;i++)bld(o,-1.5+i*1.0,-.9,.85,1.0,R(.25,.4),pick(['#b9c3c9','#a7a9a6','#c9b79c','#8f9ba3']));
      for(let i=0;i<5;i++){const x=-1.6+i*.42;o.push(P('cyl','#d8d8d2',.36,.32,.36,x,.16,.55),P('cyl','#bdbdb6',.37,.03,.37,x,.33,.55))}
      for(let i=0;i<3;i++){const x=.6+i*.5,h=R(1.3,2.0);o.push(P('cyl','#8a5a4a',.14,h,.14,x,h/2,.9),P('cyl','#e8e8e4',.15,.15,.15,x,h*.85,.9),P('cyl','#c0392b',.15,.08,.15,x,h*.95,.9),
        P('sph','#e4e6e8',.4,.3,.4,x+.1,h+.15,.9),P('sph','#d4d7da',.5,.35,.5,x+.4,h+.35,.85))}
      flat(o,'#4a4038',4.2,.05,0,1.45,.03,.012);parkLot(o,1.4,.1,1.2,.5);return o};
    const hood=()=>{const o=[],sp=[];disc(o,'#8fb26a',1.75,1.75,0,0,0,.02);flat(o,'#9a9a96',3.3,.12,0,0,.02,.012);flat(o,'#9a9a96',.12,3.3,0,0,.02,.012);
      const ok=(x,z)=>hyp(x,z)<1.55&&sp.every(p=>hyp(p[0]-x,p[1]-z)>.3)&&(sp.push([x,z]),1);
      for(let i=0;i<70&&sp.length<18;i++){const t=R(-1.5,1.5),sd=r()<.5?-.26:.26;if(Math.abs(t)<.3)continue;if(r()<.5){if(ok(t,sd))house(o,t,sd,sd>0?0:PI)}else if(ok(sd,t))house(o,sd,t,sd>0?PI/2:-PI/2)}
      flat(o,'#5aa04c',.5,.5,.7,.7,.02,.02);flat(o,'#5fb4d6',.2,.12,.7,.7,.04,.01);
      for(let i=0;i<16;i++){const x=R(-1.6,1.6),z=R(-1.6,1.6);if(hyp(x,z)<1.65&&Math.abs(x)>.15&&Math.abs(z)>.15&&sp.every(p=>hyp(p[0]-x,p[1]-z)>.18))tree(o,x,z,R(.8,1.2))}return o};
    const farm=()=>{const o=[];for(let i=0;i<2;i++)for(let j=0;j<2;j++){const c=pick(CROP);flat(o,c[0],.72,.72,-.37+i*.74,-.37+j*.74);for(let k=0;k<6;k++)flat(o,c[1],.7,.03,-.37+i*.74,-.67+j*.74+k*.12,.03,.01)}
      gable(o,.1,.1,0,.18,.3,.15,pick(['#9c2f24','#8a3a2a','#6d7f8c']),'#4a4a4a');o.push(P('cyl','#c9c9c4',.12,.36,.12,-.15,.18,.15));house(o,.25,-.15,PI/2,.8);
      for(let i=0;i<4;i++)tree(o,-.75+i*.5,.82,.9);return o};
    const village=()=>{const o=[];disc(o,'#93a866',1.3,1.3,0,0,0,.02);flat(o,'#b7ab8f',2.4,.1,0,0,.02,.012);gable(o,.3,-.35,0,.2,.45,.18,'#cfc6b4','#5b5b5b');
      o.push(P('box','#c4baa6',.13,.38,.13,.3,.19,-.6),P('roof','#4b4b52',.13,.3,.13,.3,.53,-.6,PI/4));
      for(let i=0;i<10;i++){const t=-1+i*.22,sd=i%2?.25:-.25;if(Math.abs(t-.3)>.2||sd>0)house(o,t,sd,sd>0?0:PI)}for(let i=0;i<10;i++){const a=r()*PI*2,d=R(.6,1.2);tree(o,cos(a)*d,sin(a)*d*.9+(sin(a)>0?.2:-.2))}return o};
    // ---- placement: spatial hash so nothing big overlaps ----
    const G=new Map(),CS=12,lo=B.min+1,hi=B.max-1,cell=v=>Math.floor(v/CS);
    const add=(x,z,s)=>{const p={x,z,s};for(let i=cell(x-s);i<=cell(x+s);i++)for(let j=cell(z-s);j<=cell(z+s);j++){const k=i*4096+j;G.has(k)?G.get(k).push(p):G.set(k,[p])}};
    const fits=(x,z,s)=>{if(x<lo+s||x>hi-s||z<lo+s||z>hi-s)return false;for(let i=cell(x-s-.3);i<=cell(x+s+.3);i++)for(let j=cell(z-s-.3);j<=cell(z+s+.3);j++){const L=G.get(i*4096+j);
      if(L)for(const p of L)if((p.x-x)**2+(p.z-z)**2<(p.s+s+.25)**2)return false}return true};
    const spot=(s,d0,d1,pw=1)=>{for(let t=0;t<50;t++){const a=r()*PI*2,d=d0+(d1-d0)*Math.pow(r(),pw),x=cos(a)*d,z=sin(a)*d;if(fits(x,z,s)){add(x,z,s);return[x,z]}}return null};
    const T=(name,s,h,key,parts,x,z,o)=>api.TH(name,s,h,key,parts,x,z,o);
    const put=(n,s0,s1,d0,d1,pw,fn)=>{for(let i=0;i<n;i++){const s=R(s0,s1),p=spot(s,d0,d1,pw);if(p)fn(p[0],p[1],s)}};
    const rot=()=>r()*PI*2,quad=()=>PI/2*ri(4);
    add(0,0,15);T('Downtown core',15,25,'mcore',core,0,0,{ry:0});
    [.3,2.6,3.75,5.2].forEach(a=>{const d=R(115,150),x=cos(a)*d,z=sin(a)*d,s=R(7.6,9);add(x,z,s);T('Downtown',s,13*s/8,'mdown'+ri(4),downtown,x,z,{ry:quad(),sc:s/8})});
    put(9,5.2,6.2,90,330,1,(x,z,s)=>T('Edge city',s,3*s/5.5,'medge'+ri(3),urban(5.5,1.1,2.4,.25,'#9a9a95'),x,z,{ry:quad(),sc:s/5.5}));
    put(4,4.5,4.5,180,340,1,(x,z)=>T('Airport',4.5,1.2,'mair'+ri(2),airport,x,z,{ry:rot()}));
    put(40,3.1,4,25,220,1.3,(x,z,s)=>T('Office district',s,3*s/3.4,'moff'+ri(4),urban(3.4,.85,3.4,.3,'#8c8d90'),x,z,{ry:quad(),sc:s/3.4}));
    put(28,2.7,3.1,60,320,1,(x,z,s)=>T('Industrial zone',s,2*s/2.7,'mind'+ri(4),industry,x,z,{ry:rot(),sc:s/2.7}));
    put(9,3,3,120,350,1,(x,z)=>T('Harbour',3,.7,'mport'+ri(3),port,x,z,{ry:rot()}));
    put(12,2.5,2.5,40,260,1,(x,z)=>T('Stadium',2.5,.95,'mstad'+ri(3),stadium,x,z,{ry:quad(),sc:2.5/2.05}));
    put(12,2.45,2.45,40,280,1,(x,z)=>T('Train yard',2.45,.4,'myard'+ri(3),yard,x,z,{ry:quad()}));
    put(230,1.5,2,80,400,1,(x,z,s)=>T('Neighbourhood',s,.35*s/1.75,'mhood'+ri(6),hood,x,z,{ry:rot(),sc:s/1.75}));
    put(45,1.45,1.5,60,340,1,(x,z,s)=>T('School',s,.3,'msch'+ri(3),school,x,z,{ry:quad(),sc:s/1.44}));
    put(45,1.45,1.5,40,320,1,(x,z,s)=>T('Mall',s,.35,'mmall'+ri(3),mall,x,z,{ry:quad(),sc:s/1.44}));
    put(60,1.25,1.4,230,520,1,(x,z,s)=>T('Village',s,.6*s/1.3,'mvil'+ri(4),village,x,z,{ry:rot(),sc:s/1.3}));
    put(130,1,1.2,220,540,1,(x,z,s)=>T('Farm',s,.25,'mfarm'+ri(6),farm,x,z,{ry:quad()+R(-.2,.2),sc:s/1.06}));
    put(650,.85,1.2,17,180,1.7,(x,z,s)=>T('City block',s,1.5*s,'mblk'+ri(6),block,x,z,{ry:quad(),sc:s}));
    // small stuff
    const shopT=(x,z)=>{const s=R(.28,.33);add(x,z,s);T(r()<.5?'Shops':'Apartments',s,.5*s/.3,'mshop'+ri(6),shop,x,z,{ry:quad(),sc:s/.3})};
    const homeT=(x,z,a)=>{const s=R(.18,.25);add(x,z,s);T('House',s,.2*s/.22,'mhouse'+ri(6),()=>{const o=[];flat(o,'#7fa356',.32,.32,0,0,0,.015);house(o,0,.02,0);
      if(r()<.6)tree(o,.11,-.11,.6);return o},x,z,{ry:a,sc:s/.22})};
    const treeT=(x,z)=>{const s=R(.2,.3);add(x,z,s);T('Trees',s,.4*s/.25,'mtree'+ri(6),()=>{const o=[],n=3+ri(3);for(let i=0;i<n;i++){const a=r()*PI*2,d=R(0,.12);
      r()<.25?pine(o,cos(a)*d,sin(a)*d,.7):tree(o,cos(a)*d,sin(a)*d,R(.7,1))}return o},x,z,{ry:rot(),sc:s/.25})};
    for(let i=0;i<520;i++){const p=spot(.3,16,260,1.4);if(p)shopT(p[0],p[1])}
    for(let i=0;i<420;i++){const p=spot(.25,20,540,1);if(p)treeT(p[0],p[1])}
    // suburban rows: houses on both sides of a street
    for(let k=0;k<105;k++){const a=r()*PI*2,d=R(70,470),x0=cos(a)*d,z0=sin(a)*d,ra=quad()+R(-.15,.15),n=5+ri(6);
      for(let i=0;i<n;i++)for(const sd of[-.36,.36]){const[dx,dz]=rv(sd,(i-n/2)*.55,ra);if(fits(x0+dx,z0+dz,.25))homeT(x0+dx,z0+dz,ra+(sd>0?PI/2:-PI/2))}}
    // traffic: highways along the axes through the centre and square ring roads
    const carT=(x,z,ax,dir)=>{const c=ri(8),truck=r()<.2,mv={k:'c',ax,dir,sp:truck?R(2,3):R(3,5)},ry=ax=='z'?(dir>0?0:PI):(dir>0?PI/2:-PI/2);
      if(truck)T('Truck',.2,.18,'mtruck'+(c%4),()=>[P('box',CARC[c],.12,.11,.1,0,.065,.17),P('box','#e8e8e4',.13,.15,.31,0,.09,-.05),P('box','#2a333c',.11,.03,.02,0,.1,.22)],x,z,{ry,mv});
      else T('Car',.12,.1,'mcar'+c,()=>car(CARC[c]),x,z,{ry,mv})};
    const roads=[0,-160,160,-300,300];
    for(let i=0;i<520;i++){const L=pick(roads),dir=r()<.5?1:-1,off=L+dir*R(.5,1.1),t=R(B.min+2,B.max-2);r()<.5?carT(off,t,'z',dir):carT(t,off,'x',dir)}
    // a busy patch around the start so the first seconds are full
    const st=api.start||{x:0,z:70},near=[shopT,treeT,shopT,treeT,(x,z)=>homeT(x,z,rot())];
    for(let i=0;i<60;i++){const a=r()*PI*2,d=R(3,12),x=st.x+cos(a)*d,z=st.z+sin(a)*d;if(fits(x,z,.3))near[i%near.length](x,z)}
  }
};
})();
