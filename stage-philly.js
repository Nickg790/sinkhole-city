// Sinkhole City - Philadelphia: the whole game is one big, hand-placed miniature of Philly on a 28x28 block grid.
// West Philly / University City | Schuylkill | Center City | Old City | Delaware, Fairmount Park NW, sports complex south.
// The layout and landmarks are fixed; only small filler (people, cars, pigeons...) uses api.rnd().
(function(){
const cc=(i,j,dx,dz)=>({x:-643+48*i+(dx||0),z:-643+48*j+(dz||0)}); // cell centre (same formula as api.cell), for level starts
const LEVELS=[
    {id:'bell',name:'Liberty Bell',goal:'Liberty Bell',start:cc(19,14,0,4),blurb:'Start in Washington Square and crack the most famous bell in America.'},
    {id:'rocky',name:'Rocky Steps',goal:'Boxer statue',start:cc(10,9,9,-9),blurb:'Run the Parkway like Rocky and swallow the champ at the foot of the Art Museum steps.'},
    {id:'rtm',name:'Reading Terminal Market',goal:'Reading Terminal Market',start:cc(16,11,0,0),blurb:'Eat your way through Chinatown to the old train-shed market.'},
    {id:'boathouse',name:'Boathouse Row',goal:'Boathouse Row',start:cc(9,7,4,0),blurb:'Grow through Fairmount and gulp down the glowing boathouses on the Schuylkill.'},
    {id:'esp',name:'Eastern State',goal:'Eastern State Penitentiary',start:cc(13,8,0,0),blurb:'Break into the castle-like prison of Fairmount.'},
    {id:'bfb',name:'Ben Franklin Bridge',goal:'Ben Franklin Bridge',start:cc(25,10,0,0),blurb:'From the Race Street Pier, grow big enough to swallow the blue bridge to Jersey.'},
    {id:'linc',name:'Sports Complex',goal:'Football stadium',start:cc(15,24,0,0),blurb:'Crash the tailgate in South Philly and swallow the football stadium.'},
    {id:'cityhall',name:'City Hall',goal:'City Hall',start:cc(13,12,-6,6),blurb:'From LOVE Park, eat Center City and take down William Penn himself.'}];
window.STAGES=window.STAGES||{};
window.STAGES.philly={
  name:'Philadelphia',ground:0,startAt:LEVELS[0].start,
  look:{fog:'#a9d6ec',hemi:.6,sun:1.2,wall:['#5a3f2a','#6e4d33','#4a3424','#7a5a3a','#3d2b1f'],ring:'#ff3d7f'},
  levels:LEVELS,
  unlocks:[{s:1.5,n:'the Liberty Bell'},{s:1.9,n:'row homes'},{s:2.2,n:'cars and taxis'},{s:2.5,n:'the Rocky statue'},
    {s:4,n:'SEPTA buses, trolleys and trains'},{s:6,n:'museums'},{s:10,n:'Reading Terminal and skyscrapers'},{s:12,n:'Boathouse Row'},
    {s:16,n:'Eastern State'},{s:18,n:'the Art Museum and the Ben Franklin Bridge'},{s:22,n:'the stadiums'},{s:28,n:'City Hall'}],
  build(api){
    const P=api.P,M=api.merge,TH=api.TH,L=api.lib||{},r=api.rnd,pick=api.pick,PI=Math.PI,hyp=Math.hypot,cos=Math.cos,sin=Math.sin;
    const R=(a,b)=>a+r()*(b-a),ri=n=>Math.floor(r()*n);
    const N=28,cell=api.cell||((i,j)=>[-643+i*48,-643+j*48]);
    const b=(c,sx,sy,sz,x,y,z,ry,rx,rz)=>P('box',c,sx,sy,sz,x,y,z,ry||0,rx||0,rz||0);
    const cyl=(c,d,h,x,y,z,rx,rz)=>P('cyl',c,d,h,d,x,y,z,0,rx||0,rz||0);
    const lib=(n,...a)=>L[n]?L[n](...a):null;
    const rot=(lx,lz,ry)=>[lx*cos(ry)+lz*sin(ry),-lx*sin(ry)+lz*cos(ry)];
    const SKIN=['#eac39b','#c68642','#8d5524','#f5d5b8'],PANTS=['#2b2d42','#3d4a5c','#5b4a3a','#1e2430'];
    const GREEN='#004c54',PRED='#e81828';
    const walk=(x,z,ax,rr)=>({k:'w',bx:x,bz:z,ax,r:rr,sp:R(.25,.55),ph:r()*6.3});
    const SL=cell(0,0)[0]-24,SP=48; // street centre lines: SL+SP*k (k=0..28)

    // ---------------- the map (j = north→south rows, i = west→east) ----------------
    // R rows  D downtown  O office  P park  W river  Z plaza  L lake  B industry
    const OV={};const ov=(t,list)=>list.forEach(k=>OV[k]=t);
    ov('Z',['2,3','9,8','12,7','11,9','11,11','12,10','6,13','6,15','14,13','20,12','25,12','25,13','18,19','18,21']);
    ov('P',['5,4','6,4','5,5','6,5','8,8','10,9','10,10','11,10','12,11','13,12','12,14','19,11','19,14','20,13','20,14','25,7','25,10','25,14','3,17','5,22','8,17','8,18']);
    ov('O',['13,10','14,10','13,11','10,11','6,12','6,14','5,12','5,13','5,14','5,15','4,14','4,15','6,16','14,15','13,15','16,14','16,15','18,13','19,13','8,12','8,13','8,14','8,15']);
    ov('R',['12,15','16,11','17,11','8,16']);ov('B',['5,25','6,25','5,26','6,26','5,27','6,27']);ov('L',['10,26']);
    const kindOf=(i,j)=>{if(i===7||i>=26)return 'W';const o=OV[i+','+j];if(o)return o;
      if(i<=6&&j<=3)return 'P';if(i<=1&&j<=6)return 'P';if(i===8&&(j<=7||j>=25))return 'P';
      if(j>=24&&i>=9&&i<=11)return 'P';if(j>=24&&i>=23&&i<=25)return 'O';if(j>=24&&i>=12&&i<=22)return 'D';
      if(i>=9&&i<=10&&j>=12&&j<=16)return 'O';if(i>=11&&i<=16&&j>=11&&j<=15)return 'D';if(i>=17&&i<=19&&j>=12&&j<=13)return 'D';return 'R'};
    const MAP=[];for(let j=0;j<N;j++){let s='';for(let i=0;i<N;i++)s+=kindOf(i,j);MAP.push(s)}
    const KIND={R:'rows',D:'down',O:'office',P:'park',W:'river',Z:'plaza',L:'lake',B:'build'};
    if(api.cells)api.cells((i,j)=>KIND[MAP[j]&&MAP[j][i]]||'rows');
    const [hx,hz]=cell(14,13),[mx,mz]=cell(9,8);
    const A0=[hx-19,hz-19],A1=[mx+15,mz+15];
    if(api.avenue)api.avenue(A0[0],A0[1],A1[0],A1[1],14);
    const aveD=(x,z)=>{const dx=A1[0]-A0[0],dz=A1[1]-A0[1],t=Math.max(0,Math.min(1,((x-A0[0])*dx+(z-A0[1])*dz)/(dx*dx+dz*dz)));return hyp(x-A0[0]-t*dx,z-A0[1]-t*dz)};
    const EX=[];const exC=(x,z,rr)=>EX.push((px,pz)=>hyp(px-x,pz-z)<rr);const exR=(x0,z0,x1,z1)=>EX.push((px,pz)=>px>x0&&px<x1&&pz>z0&&pz<z1);
    const free=(x,z)=>aveD(x,z)>8.5&&!EX.some(f=>f(x,z));

    // ================= small things =================
    const pigeon=(x,z)=>{const v=ri(3),c=['#8c9096','#6f747b','#b9b4ad'][v];return TH('Pigeon',.15,.3,'pig'+v,()=>[P('sph',c,.2,.16,.32,0,.13,0),P('sph',c,.12,.12,.12,0,.24,.13),P('sph','#5f7d6c',.13,.06,.1,0,.2,.08),b('#d9a441',.03,.03,.06,0,.24,.2),b(c,.14,.03,.14,0,.14,-.2,0,.3),b('#d55',.02,.1,.02,-.04,.05,0),b('#d55',.02,.1,.02,.04,.05,0)],x,z)};
    const squirrel=(x,z)=>{const v=ri(2),c=['#8a8680','#9a6a40'][v];return TH('Squirrel',.15,.35,'sq'+v,()=>[P('sph',c,.16,.16,.3,0,.12,0),P('sph',c,.12,.12,.12,0,.22,.14),P('sph',c,.12,.3,.12,0,.28,-.17,0,-.3),b('#222',.02,.02,.02,.04,.24,.2)],x,z)};
    const cat=(x,z)=>{const v=ri(3),c=['#2b2b2b','#d98a3a','#e8e2d6'][v];return TH('Cat',.15,.35,'cat'+v,()=>[b(c,.14,.14,.34,0,.15,0),b(c,.13,.13,.13,0,.27,.17),b(c,.04,.05,.03,-.04,.36,.17),b(c,.04,.05,.03,.04,.36,.17),b(c,.03,.03,.26,0,.2,-.26,0,-.6)],x,z)};
    const pretzel=(x,z)=>TH('Soft pretzel',.15,.12,'pretz',()=>[b('#f2efe6',.36,.02,.36,0,.01,0),P('ring','#b5733a',.13,1,.13,-.05,.05,0),P('ring','#b5733a',.13,1,.13,.05,.05,0),b('#a5652f',.2,.05,.05,0,.05,.07),P('sph','#a5652f',.08,.06,.08,0,.06,-.08)],x,z);
    const newsbox=(x,z,ry)=>{const v=ri(3),c=['#2a5fa8','#c0392b','#e0b23a'][v];return TH('Newspaper box',.25,1,'nb'+v,()=>[b('#333',.08,.35,.08,0,.17,0),b(c,.45,.6,.4,0,.65,0),b('#cfe0ea',.35,.25,.02,0,.72,.21)],x,z,{ry})};
    const bigbelly=(x,z,ry)=>TH('Big Belly bin',.35,1.2,'bb',()=>[b('#2b5f8a',.55,1,.55,0,.5,0),b('#1d2b38',.58,.08,.62,0,1.06,0,0,-.25),b('#5a7f9f',.4,.3,.02,0,.7,.28)],x,z,{ry});
    const scooter=(x,z,ry)=>TH('Scooter',.3,1.1,'scoot',()=>[b('#2a2a2a',.16,.06,.9,0,.12,0),b('#2a2a2a',.05,1,.05,0,.6,.4),b('#2a2a2a',.45,.05,.05,0,1.08,.4),P('cyl','#111',.18,.06,.18,0,.09,.42,0,0,PI/2),P('cyl','#111',.18,.06,.18,0,.09,-.42,0,0,PI/2),b('#2ec06a',.17,.1,.3,0,.2,-.1)],x,z,{ry});
    const planter=(x,z)=>{const v=ri(3),c=['#d94a6a','#f2c14e','#8e5bd1'][v];return TH('Planter',.5,.9,'pl'+v,()=>[b('#6f6a63',.9,.5,.9,0,.25,0),P('ico','#3f7a33',.42,.3,.42,0,.6,0),P('ico',c,.18,.12,.18,.15,.78,.1),P('ico',c,.16,.12,.16,-.15,.76,-.1)],x,z)};
    const FLAGS=[['#b22234','#fff','#3c3b6e'],['#4f86c6','#f2c14e','#4f86c6'],[GREEN,'#a5acaf',GREEN],['#e81828','#fff','#002d72'],['#008c45','#f4f5f0','#cd212a'],['#002395','#fff','#ed2939']];
    const flagParts=v=>()=>{const f=FLAGS[v];return [cyl('#cfd3d6',.14,6,0,3,0),P('sph','#d4aa3a',.22,.22,.22,0,6.1,0),b(f[0],.04,.45,1.8,0,5.55,.95),b(f[1],.04,.45,1.8,0,5.1,.95),b(f[2],.04,.45,1.8,0,4.65,.95),b('#8a8a8a',.4,.2,.4,0,.1,0)]};
    const flag=(x,z,v)=>TH('Flag',.4,6.2,'flag'+v,flagParts(v),x,z,{ry:R(0,.5)});
    const fanParts=(t,v)=>()=>{const sk=SKIN[v%4],pa=PANTS[v%4],sh=t?GREEN:PRED,tr=t?'#a5acaf':'#ffffff',hat=t?GREEN:'#002d72';
      return [b(pa,.11,.44,.14,-.07,.22,0),b(pa,.11,.44,.14,.07,.22,0),b(sh,.32,.42,.21,0,.64,0),b(tr,.14,.18,.02,0,.66,-.11),b(tr,.14,.14,.02,0,.68,.11),b(sh,.09,.34,.1,-.2,.65,0),b(sh,.09,.34,.1,.2,.65,0),b(tr,.1,.04,.11,-.2,.5,0),b(tr,.1,.04,.11,.2,.5,0),b(sk,.2,.2,.2,0,.95,0),b(hat,.23,.08,.23,0,1.07,0),b(hat,.2,.03,.14,0,1.05,.15)]};
    const fan=(x,z,mv)=>{const t=r()<.6,v=ri(4);return TH(t?'Eagles fan':'Phillies fan',.3,1.1,'fan'+(t?1:0)+v,fanParts(t,v),x,z,mv?{mv}:{})};
    const human=(x,z,mv)=>r()<.35?fan(x,z,mv):lib('person',x,z,mv);
    const mummer=(x,z,mv)=>{const v=ri(5),c=[['#ff3d7f','#ffd84d'],['#2fd0ff','#ffffff'],['#ffb02e','#ff4d2e'],['#8e5bd1','#2fe08a'],['#ffe14d','#e8183a']][v];
      return TH('Mummer',.6,2.6,'mum'+v,()=>{const ps=[b(c[0],.13,.5,.16,-.08,.25,0),b(c[0],.13,.5,.16,.08,.25,0),b(c[1],.42,.5,.26,0,.75,0),b(c[0],.6,.12,.3,0,1,0),b('#f5d5b8',.2,.2,.2,0,1.12,0),b(c[1],.3,.2,.3,0,1.3,0),P('sph','#f2f2f2',.24,.12,.08,0,1.12,.11)];
        for(let k=0;k<7;k++){const a=(k-3)*.32;ps.push(b(k%2?c[0]:c[1],.18,1.5,.05,sin(a)*.6,1.6+cos(a)*.55,-.2,0,0,-a))}
        ps.push(b(c[1],.06,.6,.06,.32,.9,.1,0,0,-.6),b(c[0],.3,.3,.05,.5,1.2,.1,0,0,.4));return ps},x,z,mv?{mv}:{})};
    const pretzelCart=(x,z)=>TH('Pretzel cart',.8,2.2,'pcart',()=>[b('#c9c9c9',1.4,.9,.8,0,.75,0),b('#e0b23a',1.5,.1,.9,0,1.25,0),P('sph','#b5733a',.3,.1,.3,-.4,1.33,0),P('sph','#b5733a',.3,.1,.3,0,1.33,.1),P('sph','#b5733a',.3,.1,.3,.4,1.33,0),b('#c0392b',1.6,.06,1.1,0,2.15,0),b('#eee',.05,.9,.05,-.7,1.7,.4),b('#eee',.05,.9,.05,.7,1.7,.4),P('cyl','#222',.5,.1,.5,-.45,.25,.42,0,PI/2),P('cyl','#222',.5,.1,.5,.45,.25,.42,0,PI/2),b('#2a5fa8',.9,.3,.02,0,.9,.41)],x,z);
    const waterIce=(x,z,ry)=>TH('Water ice stand',1.1,2.6,'wice',()=>[b('#ffffff',2,2,1.6,0,1,0),b('#d6202f',2.1,.4,1.7,0,2.2,0),b('#d6202f',2.2,.12,.8,0,1.9,1.1,0,-.3),b('#36576e',1.4,.8,.05,0,1.3,.81),b('#5aa63a',.4,.4,.4,-.5,2.6,0),b('#f2c14e',.4,.4,.4,0,2.6,0),b('#e8183a',.4,.4,.4,.5,2.6,0),b('#ffffff',1.6,.1,.4,0,.95,.95)],x,z,{ry});
    const foodTruck=(x,z,ry)=>{const v=ri(4),c=['#e8743b','#2e6fbf','#3c8c5a','#d94a6a'][v];return TH('Food truck',2.2,3,'ftk'+v,()=>[b(c,2.2,2.4,4.6,0,1.6,0),b('#1f2a35',2,.7,.06,0,2.2,2.31),b('#eeeeee',.06,1,2.4,1.11,1.9,-.5),b('#f4f1ea',.8,.08,2.6,1.5,2.5,-.5,0,0,-.3),b('#f2c14e',.06,.5,3,1.12,2.85,-.3),b('#2a2a2a',2.24,.25,4.64,0,.5,0),...wheels(1.05,1.5)],x,z,{ry})};
    function wheels(x,z,s=1){return [[-1,-1],[1,-1],[-1,1],[1,1]].flatMap(([a,c])=>[P('cyl','#1b1b1f',.7*s,.3*s,.7*s,a*x,.35*s,c*z,0,0,PI/2),P('cyl','#b9bec4',.38*s,.32*s,.38*s,a*x,.35*s,c*z,0,0,PI/2)])}
    const indego=(x,z,ry)=>TH('Indego bike station',1.6,1.3,'indego',()=>{const ps=[b('#9aa0a6',3.2,.1,.6,0,.05,0),b('#1f6fb2',.4,1.6,.3,-1.7,.8,0)];
      for(let k=0;k<4;k++){const x=-1.1+k*.75;ps.push(P('cyl','#222',.6,.05,.6,x,.32,.45,0,0,PI/2),P('cyl','#222',.6,.05,.6,x,.32,-.45,0,0,PI/2),b('#1f6fb2',.05,.06,.9,x,.55,0,0,.2),b('#1f6fb2',.05,.4,.05,x,.5,-.2))}
      return ps},x,z,{ry});
    const carriage=(x,z,ry,mv)=>TH('Horse carriage',1.6,2.4,'carr',()=>[b('#e8e2d6',.5,.9,1.4,0,1.05,1.6),b('#e8e2d6',.4,.4,.6,0,1.5,2.4),b('#e8e2d6',.1,.8,.1,-.15,.4,1.2),b('#e8e2d6',.1,.8,.1,.15,.4,1.2),b('#e8e2d6',.1,.8,.1,-.15,.4,2),b('#e8e2d6',.1,.8,.1,.15,.4,2),
      b('#1a1a1a',1.4,.8,1.8,0,1.1,-.8),b('#7a1f1f',1.3,.1,1.4,0,1.55,-.8),b('#1a1a1a',1.4,.8,.1,0,1.9,-1.6),P('cyl','#7a5a3a',1.4,.08,1.4,-.75,.7,-1.4,0,0,PI/2),P('cyl','#7a5a3a',1.4,.08,1.4,.75,.7,-1.4,0,0,PI/2),b('#5a3a22',.06,.06,1.4,-.3,.9,.6),b('#5a3a22',.06,.06,1.4,.3,.9,.6),b('#222',.3,.6,.3,0,2,-.3),b('#111',.36,.3,.36,0,2.4,-.3)],x,z,mv?{ry,mv}:{ry});

    // ================= vehicles =================
    const carPartsC=(c,taxi)=>()=>[b(c,1.9,.62,4.1,0,.58,0),b('#1f2a35',1.62,.58,2.1,0,1.16,-.15),b(c,1.66,.08,1.9,0,1.48,-.2),b(c,.12,.5,2,-.8,1.15,-.15),b(c,.12,.5,2,.8,1.15,-.15),b('#2a2a2a',1.96,.22,.16,0,.36,2.05),b('#2a2a2a',1.96,.22,.16,0,.36,-2.05),b('#fff7d1',.38,.16,.04,-.62,.66,2.06),b('#fff7d1',.38,.16,.04,.62,.66,2.06),b('#b51d1d',.36,.14,.04,-.64,.72,-2.07),b('#b51d1d',.36,.14,.04,.64,.72,-2.07),...(taxi?[b('#f4f4f4',.8,.3,.3,0,1.67,-.2),b('#222',1.92,.12,1.6,0,.75,0)]:[]),...wheels(.93,1.3)];
    const taxi=(x,z,ry,mv)=>TH('Taxi',2.1,1.8,'taxi',carPartsC('#f2c230',1),x,z,mv?{ry,mv}:{ry});
    const septa=(x,z,ry,mv)=>TH('SEPTA bus',4.5,3.4,'septa',()=>[b('#f1f1ee',2.5,2.6,9.6,0,1.75,0),b('#1f2a35',2.54,.9,8,0,2.4,-.5),b('#1f2a35',2.3,1.1,.06,0,2.3,4.81),b('#1f4e9c',2.56,.35,9.64,0,1.35,0),b('#d22630',2.56,.18,9.64,0,1.06,0),b('#2a2a2a',2.56,.3,9.64,0,.55,0),b('#d8d8d8',1.4,.35,2.6,0,3.2,-2),b('#ffd34d',1.4,.25,.05,0,2.95,4.82),b('#333',1.6,.6,.3,0,.6,5),...wheels(1.2,3.3,1.35)],x,z,mv?{ry,mv}:{ry});
    const trolley=(x,z,ry,mv)=>TH('Trolley',3.8,3.4,'pcc',()=>[b('#efe4c4',2.5,1.3,7.6,0,2.35,0),b('#2f6b3a',2.5,1.3,7.6,0,1.05,0),b('#1f2a35',2.54,.75,6.6,0,2.35,0),P('cyl','#efe4c4',2.5,1.3,1.8,0,2.35,3.8),P('cyl','#2f6b3a',2.5,1.3,1.8,0,1.05,3.8),P('cyl','#efe4c4',2.5,1.3,1.8,0,2.35,-3.8),P('cyl','#2f6b3a',2.5,1.3,1.8,0,1.05,-3.8),
      b('#d9d2bc',2.3,.25,7.6,0,3.1,0),b('#222',.06,.06,4.2,0,4.2,-1.2,0,.5),b('#c0392b',2.52,.12,7.62,0,1.75,0),b('#2a2a2a',2.3,.4,7,0,.3,0)],x,z,mv?{ry,mv}:{ry});

    // ================= row homes =================
    const BRICK=['#8e3b2b','#9c4a32','#7a3426','#a85b3f','#93412e','#b0654a'];
    const PAINT=['#d8cdb8','#6f8fa8','#e2d3a3','#9bb59a','#c98a7a','#ece6da'];
    const DOOR=['#1f3a2a','#202020','#7a1f1f','#2a3a5a','#5a3a22','#e0b23a'];
    const TRIM=['#f2efe8','#ffffff','#e9e2cf','#1f3a2a','#f2efe8','#7a1f1f'];
    const AW=['#9b2c2c','#2c5f8a','#2e6b46','#b8862b','#5a3f73','#d94a3a'];
    // kind 0 house, 1 house with mural on its local +x wall, 2 shop (ground floor storefront), 3 Chinatown shop, 4 Italian Market shop
    function rowParts(v,kind){return ()=>{
      const painted=kind===0&&v>=4,c=painted?PAINT[v]:BRICK[v],fl=(v===1||v===4)?2:3,H=fl===3?8.2:5.7,W=3.3,D=4.6,fz=D/2,dx=v%2?-.8:.8;
      const tr=TRIM[v],gl='#46596a',ps=[b(c,W,H,D,0,H/2,0),b('#3b3a38',W-.3,.15,D-.5,0,H+.07,-.15),b(kind===3?'#c0392b':(v===3?'#2a2a2a':tr),W+.06,.55,.5,0,H-.12,fz+.12),b(tr,W+.06,.12,.6,0,H-.42,fz+.15),
        b('#6e2a1e',.12,H,.06,-W/2+.06,H/2,fz+.03),b('#6e2a1e',.12,H,.06,W/2-.06,H/2,fz+.03),b('#7d7a74',.6,.5,.6,W/2-.6,H+.3,-1.2)];
      const win=(x,y,w,h)=>ps.push(b(tr,w+.16,h+.16,.05,x,y,fz+.02),b(gl,w,h,.07,x,y,fz+.04),b('#f4f2ec',w+.3,.18,.1,x,y+h/2+.15,fz+.05),b('#f4f2ec',w+.24,.1,.18,x,y-h/2-.08,fz+.08));
      for(let f=1;f<fl;f++){const y=1.9+f*2.5;win(-.75,y,.8,1.4);win(.75,y,.8,1.4)}
      if(kind>=2){const aw=kind===4?'#2e8b57':kind===3?'#c0392b':AW[v],sg=kind===3?'#e0b23a':kind===4?'#cd212a':pick(['#f2c14e','#f4f1ea','#2fd0ff','#ff3d7f']);
        ps.push(b('#2f3e4a',W-.5,1.9,.08,0,1.35,fz+.04),b(tr,W-.3,.12,.1,0,2.35,fz+.05),b(aw,W-.1,.1,1.2,0,2.75,fz+.6,0,-.35),b(aw,W-.1,.35,.05,0,2.45,fz+1.15),b(sg,W-.6,.5,.12,0,3.2,fz+.08),b('#f2efe8',.9,.2,.5,0,.1,fz+.3));
        if(kind===3)ps.push(P('sph','#e8183a',.4,.5,.4,-1,2.2,fz+1.1),P('sph','#e8183a',.4,.5,.4,1,2.2,fz+1.1));
        if(kind===4)ps.push(b('#f4f5f0',W-.1,.1,.4,0,2.62,fz+1),b('#cd212a',W-.1,.1,.3,0,2.5,fz+1.2));
      }else{
        ps.push(b('#efeee9',1.15,.66,.45,dx,.33,fz+.22),b('#e6e5df',1.15,.44,.4,dx,.22,fz+.62),b('#dcdad3',1.15,.22,.4,dx,.11,fz+1.02),
          b(tr,1.02,2.5,.06,dx,1.95,fz+.02),b(DOOR[v],.8,2.0,.08,dx,1.66,fz+.04),b('#b9d4e4',.8,.3,.08,dx,2.9,fz+.04),b('#f4f2ec',1.3,.18,.12,dx,3.15,fz+.06));
        win(-dx,1.95,.9,1.4);
        if(v===2)ps.push(b('#cfd3d6',.05,.05,1.6,dx+.7,3.7,fz+.6,0,-.55),b(GREEN,.04,.7,1,dx+.7,3.65,fz+1.3),b('#a5acaf',.045,.12,1,dx+.7,3.8,fz+1.3));
        if(v===5)ps.push(b('#cfd3d6',.05,.05,1.6,dx+.7,3.7,fz+.6,0,-.55),b('#b22234',.04,.7,1,dx+.7,3.65,fz+1.3),b('#3c3b6e',.045,.35,.45,dx+.7,3.82,fz+1.05),b('#fff',.045,.1,1,dx+.7,3.6,fz+1.3));
        if(v===0)ps.push(b('#3a3f48',.08,.9,1.1,0,.45,fz+.95),P('ico','#3f7a33',.3,.28,.3,-dx,.5,fz+.55));
      }
      if(kind===1){const MC=['#ff3d7f','#ffd84d','#2fd0ff','#2fe08a','#ff8a2e','#8e5bd1','#ffffff','#1f4e9c',GREEN];
        ps.push(b(pick(['#2f6fb5','#f2c14e','#e8743b','#3c8c5a']),.05,H-.8,D-.4,W/2+.03,(H-.8)/2+.3,0));
        for(let k=0;k<11;k++){const w=R(.6,2),h=R(.6,2.5);ps.push(b(pick(MC),.05,h,w,W/2+.06,R(.6+h/2,H-.6-h/2),R(-D/2+.3+w/2,D/2-.3-w/2)))}
        ps.push(P('sph','#f5d5b8',.06,1.4,1.2,W/2+.07,H*.6,0),b(pick(MC),.06,2.2,1.6,W/2+.08,H*.6-1.7,0));}
      return ps}}
    const rowHome=(x,z,ry,kind,v,nm)=>{v=v==null?ri(6):v;const fl=(v===1||v===4)?2:3;
      return TH(nm||(kind>=2?(kind===3?'Chinatown shop':kind===4?'Italian Market shop':'Corner store'):kind===1?'Mural row home':'Row home'),fl===3?1.85:1.65,fl===3?8.8:6.3,'rh'+kind+'_'+v,rowParts(v,kind),x,z,{ry})};
    const trinity=(x,z,ry)=>{const v=ri(4);return TH('Trinity house',1.7,7.8,'tri'+v,()=>{const c=['#8e3b2b','#a85b3f','#ece6da','#7a3426'][v],H=7.4,fz=1.6,ps=[b(c,2.6,H,3.2,0,H/2,0),b('#f2efe8',2.66,.35,.4,0,H-.1,fz+.1),b('#3b3a38',2.4,.12,2.8,0,H+.06,0),
      b(DOOR[v],.7,1.9,.08,-.6,.95,fz+.04),b('#efeee9',.9,.2,.4,-.6,.1,fz+.2)];for(const y of[1.8,4.2,6.4])ps.push(b('#f2efe8',.9,1.2,.05,.45,y,fz+.02),b('#46596a',.7,1,.07,.45,y,fz+.04));return ps},x,z,{ry})};
    const colonial=(x,z,ry)=>{const v=ri(6);return TH("Elfreth's Alley house",1.8,7.2,'elf'+v,()=>{const c=['#8e3b2b','#9c4a32','#d8b36a','#7aa0b8','#c96a5a','#9bb59a'][v],dc=['#1f3a2a','#2a5fa8','#c0392b','#f2c14e','#1f3a2a','#5a3f73'][v],sh=['#1f3a2a','#2a2a2a','#2a5fa8','#1f3a2a','#3c6e47','#2a2a2a'][v],ps=[b(c,3,5,4,0,2.5,0),b('#4a3a32',3.1,2.4,2.4,0,5,0,0,PI/4),b('#f2efe8',3.1,.2,4.1,0,5.05,0),
      b(dc,.75,1.8,.08,-.7,.9,2.04),b('#f2efe8',.9,.2,.3,-.7,1.9,2.08),b('#e6e5df',1,.2,.5,-.7,.1,2.25),b('#f2efe8',.6,.9,.5,.6,6,1),b('#46596a',.4,.5,.05,.6,6,1.26),b('#6e2a1e',.5,1.2,.5,1.1,6.3,-.8)];
      for(const [x,y] of [[.65,1.4],[-.7,3.6],[.65,3.6]])ps.push(b('#f2efe8',.75,1.1,.05,x,y,2.02),b('#46596a',.6,.9,.07,x,y,2.04),b(sh,.25,1.1,.05,x-.55,y,2.04),b(sh,.25,1.1,.05,x+.55,y,2.04));return ps},x,z,{ry})};
    const church=(x,z,ry)=>TH('Church',4,18,'church',()=>[b('#8a6a55',8,8,13,0,4,0),b('#5a4a48',8.4,4,4,0,8,0,0,PI/4),b('#8a6a55',3.4,13,3.4,0,6.5,7.5),P('roof','#5a4a48',3.6,5,3.6,0,15.5,7.5,PI/4),b('#3a2a22',1.4,2.6,.1,0,1.3,9.25),P('cyl','#c9a23a',1.6,.08,1.6,0,6,9.25,0,PI/2),b('#c9a23a',.1,1.2,.1,0,18.6,7.5),b('#c9a23a',.6,.1,.1,0,18.8,7.5)],x,z,{ry});

    // ================= landmarks =================
    function cityHallParts(){const g='#ddd5c3',g2='#cbc2ae',t='#efe9db',sl='#59615c',dw='#3f4a55',br='#6f5a38',ps=[];
      ps.push(b(g2,30,1,30,0,.5,0),b('#bdb6a6',15.6,.1,15.6,0,1.02,0));
      for(const s of[-1,1]){ps.push(b(g,28,12,6,0,6,s*11),b(g,6,12,16,s*11,6,0),b(sl,27,3.4,5,0,13.7,s*11),b(sl,5,3.4,15,s*11,13.7,0))}
      const band=(y,h,c,S)=>ps.push(b(c,S,h,.5,0,y,S/2-.25),b(c,S,h,.5,0,y,-S/2+.25),b(c,.5,h,S,S/2-.25,y,0),b(c,.5,h,S,-S/2+.25,y,0));
      band(4.2,.35,t,28.4);band(8.1,.35,t,28.4);band(12,.6,t,28.4);
      for(const y of[2.6,6.2,10])for(let k=-4;k<=4;k++){if(!k)continue;const x=k*2.9,h=y<3?2:2.4;ps.push(b(dw,1.1,h,.12,x,y,14.02),b(dw,1.1,h,.12,x,y,-14.02),b(dw,.12,h,1.1,14.02,y,x),b(dw,.12,h,1.1,-14.02,y,x))}
      for(let k=-4;k<=4;k++){if(Math.abs(k)<2)continue;const x=k*2.9;for(const s of[-1,1])ps.push(b(t,1,1.3,.5,x,13.9,s*13.6),b(t,.5,1.3,1,s*13.6,13.9,x))}
      for(const sx of[-1,1])for(const sz of[-1,1]){const x=sx*11.5,z=sz*11.5;ps.push(b(g,7,15,7,x,7.5,z),b(t,7.4,.6,7.4,x,15,z),P('roof',sl,6.6,4.5,6.6,x,17.5,z,PI/4),b(t,1.4,1.4,1.4,x,20.2,z),b(dw,1.2,2.4,.12,x,12.5,z+sz*3.52),b(dw,.12,2.4,1.2,x+sx*3.52,12.5,z))}
      const pav=(x,z,ax)=>{const sx=ax?8:3.2,sz=ax?3.2:8,sg=ax?Math.sign(z):Math.sign(x);ps.push(b(g,sx,16,sz,x,8,z),b(t,sx+.4,.6,sz+.4,x,16,z),b(sl,sx-.6,3,sz-.6,x,17.8,z),b(t,ax?2:1,1.6,ax?1:2,x,20,z));
        ps.push(ax?b('#2c2a28',3.2,4.5,.2,x,2.25,z+sg*1.61):b('#2c2a28',.2,4.5,3.2,x+sg*1.61,2.25,z));
        for(const k of[-3,-1.6,1.6,3])ps.push(ax?cyl(t,.6,9,x+k,5.5,z+sg*1.9):cyl(t,.6,9,x+sg*1.9,5.5,z+k))};
      pav(0,14.4,1);pav(14.4,0,0);pav(-14.4,0,0);pav(0,-14.4,1);
      const tz=-11;ps.push(b(g,9,38,9,0,19,tz));
      for(const sx of[-1,1])for(const sz of[-1,1])ps.push(b(t,1.1,38,1.1,sx*4.4,19,tz+sz*4.4));
      for(const y of[20,26,32])ps.push(b(dw,1.4,3.2,.12,0,y,tz-4.56),b(dw,1.4,3.2,.12,0,y,tz+4.56),b(dw,.12,3.2,1.4,4.56,y,tz),b(dw,.12,3.2,1.4,-4.56,y,tz));
      ps.push(b(t,9.6,.8,9.6,0,38.2,tz),b('#e3dccb',8.2,8.6,8.2,0,42.9,tz));
      for(const [dx,dz] of [[0,-1],[0,1],[1,0],[-1,0]]){const x=dx*4.15,z=tz+dz*4.15,ax=dx!==0;
        ps.push(ax?P('cyl','#8a6a3e',5.9,.15,5.9,x-dx*.06,43,z,0,0,PI/2):P('cyl','#8a6a3e',5.9,.15,5.9,x,43,z-dz*.06,0,PI/2,0));
        ps.push(ax?P('cyl','#f6f1de',5.4,.22,5.4,x,43,z,0,0,PI/2):P('cyl','#f6f1de',5.4,.22,5.4,x,43,z,0,PI/2,0));
        ps.push(ax?b('#222',.1,1.9,.18,x+dx*.15,43.8,z):b('#222',.18,1.9,.1,x,43.8,z+dz*.15),ax?b('#222',.1,.18,1.4,x+dx*.15,43,z+.6):b('#222',1.4,.18,.1,x+.6,43,z+dz*.15))}
      ps.push(b(t,8.8,.7,8.8,0,47.5,tz),b(g,7,4,7,0,49.8,tz));
      for(const sx of[-1,1])for(const sz of[-1,1])ps.push(cyl(t,.7,1.6,sx*3.9,48.6,tz+sz*3.9),P('sph',t,.8,.8,.8,sx*3.9,49.7,tz+sz*3.9));
      ps.push(cyl(g,6.2,8,0,55.8,tz));for(let k=0;k<8;k++){const a=k/8*2*PI;ps.push(cyl(t,.55,7.6,cos(a)*3.25,55.8,tz+sin(a)*3.25))}
      ps.push(cyl(t,7,.8,0,60.1,tz),cyl('#c9bfa8',5.8,1.6,0,61.3,tz),P('sph','#d6cdb7',6,10,6,0,66.5,tz));
      for(let k=0;k<4;k++){const a=k/4*2*PI;ps.push(b('#3f4a55',.6,.9,.6,cos(a)*2.5,65.5,tz+sin(a)*2.5))}
      ps.push(cyl(t,2.2,2.6,0,72.3,tz),P('sph','#cfc5ae',2.4,1.6,2.4,0,73.6,tz),cyl(br,1.3,1,0,74.8,tz));
      ps.push(b(br,.45,2.2,.45,-.26,76.4,tz),b(br,.45,2.2,.45,.26,76.4,tz),P('cone',br,1.8,2.4,1.8,0,77.6,tz),b(br,1.15,1.9,.85,0,79.3,tz),b(br,.32,1.6,.32,-.75,79,tz),b(br,.32,.32,1.5,.62,79.8,tz-.7),P('sph',br,.72,.8,.72,0,80.6,tz),cyl(br,1.2,.12,0,81.05,tz),cyl(br,.65,.55,0,81.35,tz));
      return ps}
    function pmaParts(){const sa='#d8b277',sb='#c9a066',col='#ead0a0',rf='#4c7f88',gd='#d4aa3a',st='#cdb08a',dw='#5a4a3a',ps=[];
      ps.push(b(st,36,2.5,24,0,1.25,-2),b('#bfa37b',36.4,.3,24.4,0,2.55,-2));
      ps.push(b(sa,19,12,8,0,8.5,-9),b(sa,19.6,1,8.6,0,14.4,-9),b(rf,19.4,5,5,0,14.6,-9,0,PI/4));
      for(let k=0;k<8;k++)ps.push(cyl(col,.95,10,-7+k*2,7.5,-4));
      ps.push(b(sa,17,1.6,2.8,0,13.3,-4.3),P('roof',sb,11.4,3,1.9,0,15.6,-4.4),b(gd,.6,.6,.6,0,17.3,-4.4));
      for(const s of[-1,1]){const x=s*13;ps.push(b(sa,7,10,18,x,7.5,0),b(sa,7.6,.9,18.6,x,12.6,0),b(rf,4,4,18.4,x,12.9,0,0,0,PI/4));
        for(let k=0;k<4;k++)ps.push(cyl(col,.85,8.5,x-2.7+k*1.8,6.85,9.5));
        ps.push(b(sa,7,1.3,1.8,x,11.75,9.5),P('roof',sb,5,2.4,1.3,x,13.6,9.6),b(gd,.5,1.2,.5,x-3.3,14,9.4),b(gd,.5,1.2,.5,x+3.3,14,9.4));
        for(const y of[6,9.5])for(const z of[-7,-3,1,5])ps.push(b(dw,.12,2,1,x+s*3.52,y,z))}
      for(let k=0;k<7;k++){const h=2.5-k*.34;ps.push(b(k%2?'#d3b98f':'#c9ae84',15,h,1.05,0,h/2,10.5+k*1.05))}
      ps.push(b(sb,.8,1.4,7.4,-7.9,.7,13.7),b(sb,.8,1.4,7.4,7.9,.7,13.7));
      return ps}
    function esParts(){const st='#8e8576',s2='#7b7365',tw='#6f6759',ps=[],H=8,S=28;
      ps.push(b(st,S,H,1.6,0,H/2,S/2-.8),b(st,S,H,1.6,0,H/2,-S/2+.8),b(st,1.6,H,S,S/2-.8,H/2,0),b(st,1.6,H,S,-S/2+.8,H/2,0),b('#9b9282',S-3,.1,S-3,0,.05,0));
      for(let k=-8;k<=8;k+=2){const x=k*1.55;ps.push(b(s2,.8,.7,1.7,x,H+.35,-S/2+.8),b(s2,1.7,.7,.8,S/2-.8,H+.35,x),b(s2,1.7,.7,.8,-S/2+.8,H+.35,x));if(Math.abs(x)>6)ps.push(b(s2,.8,.7,1.7,x,H+.35,S/2-.8))}
      for(const sx of[-1,1])for(const sz of[-1,1])ps.push(cyl(tw,3,11,sx*(S/2-1),5.5,sz*(S/2-1)),cyl(s2,3.5,.8,sx*(S/2-1),11.3,sz*(S/2-1)));
      ps.push(b(tw,10,12,4,0,6,S/2-1),b('#2a2622',2.4,4,.2,0,2,S/2+1.05),b(tw,2.6,16,2.6,-3.7,8,S/2-.6),b(tw,2.6,16,2.6,3.7,8,S/2-.6),b(s2,3,.8,3,-3.7,16.4,S/2-.6),b(s2,3,.8,3,3.7,16.4,S/2-.6));
      for(const x of[-3.7,3.7])for(const y of[6,10,13])ps.push(b('#2a2622',.35,1.2,.1,x,y,S/2+.72));
      ps.push(cyl('#9d9484',4.4,5,0,2.5,0),P('cone','#6b6458',5,2.4,5,0,6.2,0));
      for(let k=0;k<8;k++){const a=PI/8+k*PI/4;if(k===2)continue;const rr=7.3;ps.push(b('#a39a89',2.4,4,10,sin(a)*rr,2,cos(a)*rr,a),b('#6b6458',1.9,1.9,10,sin(a)*rr,4,cos(a)*rr,a,0,PI/4),b('#cfd6da',.5,.12,9,sin(a)*rr,5.35,cos(a)*rr,a))}
      for(const [x,z] of[[-9,-9],[9,-8],[-8,9],[8,9],[0,-10]])ps.push(P('ico','#4f7a3a',1.6,1.3,1.6,x,1.8,z),cyl('#5a3e28',.3,1.2,x,.6,z));
      return ps}
    function bridgeParts(){const bl='#3f7cc0',b2='#336aa6',ps=[],H=48,T1=-36,T2=34,TOP=46;
      ps.push(b(b2,96,2,11,0,10.2,0),b(bl,96,1,12,0,11.7,0),b('#4a4d52',96,.2,10,0,12.3,0),b('#e8e8e8',96,.05,.2,0,12.42,0),b(bl,96,.8,.3,0,12.7,6),b(bl,96,.8,.3,0,12.7,-6),b('#2a2a2a',96,.4,1.6,0,12.5,0));
      for(const tx of[T1,T2]){ps.push(b('#8b8478',5,9,15,tx,4.5,0));for(const s of[-1,1])ps.push(b(bl,2.4,TOP,2.4,tx,TOP/2,s*5.8));for(const y of[18,30,40])ps.push(b(bl,1.6,1.6,11.6,tx,y,0));
        ps.push(b(bl,3.2,1.6,14,tx,TOP+.6,0),P('sph','#f2e6b0',.9,.9,.9,tx,TOP+1.9,5.8),P('sph','#f2e6b0',.9,.9,.9,tx,TOP+1.9,-5.8),b(b2,.6,8,.6,tx,TOP-6,0))}
      const mid=(T1+T2)/2,half=(T2-T1)/2,cy=x=>x<T1?TOP-(TOP-15)*(T1-x)/12:x>T2?TOP-(TOP-30)*(x-T2)/14:15+(TOP-15)*Math.pow((x-mid)/half,2);
      for(const z of[-5.8,5.8]){for(let x=-H;x<H;x+=3){const y1=cy(x),y2=cy(x+3),a=Math.atan2(y2-y1,3);ps.push(b(b2,Math.hypot(3,y2-y1)+.15,.45,.45,x+1.5,(y1+y2)/2,z,0,0,a));
        if(x>T1&&x<T2&&y1>13.5)ps.push(b('#9fb5c9',.1,y1-12.6,.1,x,(y1+12.6)/2,z))}}
      const CC=['#c0392b','#f4f4f4','#2b2b2b','#f2c230','#1f4e8c','#8a9099'];
      for(let k=0;k<16;k++){const x=-44+k*5.9,z=k%2?2.4:-2.4,c=CC[k%6];ps.push(b(c,4,.65,1.9,x,12.75,z),b('#1f2a35',2,.55,1.6,x,13.3,z))}
      return ps}
    function rampParts(){const st='#8b8478',bl='#3f7cc0',ps=[],a=Math.atan2(12.2,96);
      ps.push(b(bl,96.8,1,12,0,6.3,0,0,0,a),b('#4a4d52',96.8,.2,10,0,6.9,0,0,0,a),b(bl,96.8,.8,.3,0,7.6,6,0,0,a),b(bl,96.8,.8,.3,0,7.6,-6,0,0,a));
      for(let x=-36;x<=44;x+=10){const y=6.1+x*12.2/96;ps.push(b(st,1.8,y,9,x,y/2,0))}
      for(let k=0;k<7;k++){const x=-40+k*13;ps.push(b(['#c0392b','#f4f4f4','#2b2b2b','#1f4e8c'][k%4],4,.7,1.9,x,7.4+x*12.2/96,k%2?2.4:-2.4,0,0,a))}
      return ps}
    function anchorParts(){const st='#8b8478',bl='#3f7cc0';return [b(st,9,16,15,-6,8,0),b('#7c7568',9.4,.8,15.4,-6,16.2,0),b(bl,46,1,12,0,11.9,0),b('#4a4d52',46,.2,10,0,12.5,0),b(bl,46,.8,.3,0,13.1,6),b(bl,46,.8,.3,0,13.1,-6),b('#f2e6b0',1,1,1,-6,17.1,6.5),b('#f2e6b0',1,1,1,-6,17.1,-6.5)]}
    // ================= place landmarks =================
    const C=(i,j)=>cell(i,j);
    // City Hall with Penn on top
    {const [x,z]=C(14,13);TH('City Hall',28,103,'cityhall',cityHallParts,x,z,{ry:0,sc:1.25});exC(x,z,23)}
    // Art Museum + Rocky + Boxer
    {const [x,z]=C(9,8),ox=x-4,oz=z-4,ry=PI/4;TH('Philadelphia Museum of Art',18,23,'pma',pmaParts,ox,oz,{ry,sc:1.25});exC(ox,oz,30);
      const [bx,bz]=rot(7.5,25,ry);TH('Boxer statue',2.5,5.2,'rocky',()=>[b('#9a9488',1,.8,1,0,.4,0),b('#6b4f32',.18,.8,.2,-.14,1.2,0),b('#6b4f32',.18,.8,.2,.14,1.2,0),b('#6b4f32',.5,.7,.3,0,1.9,0),b('#6b4f32',.14,.7,.14,-.38,2.5,0,0,0,.45),b('#6b4f32',.14,.7,.14,.38,2.5,0,0,0,-.45),P('sph','#6b4f32',.24,.28,.24,0,2.4,0),P('sph','#c0392b',.2,.2,.2,-.55,2.85,0),P('sph','#c0392b',.2,.2,.2,.55,2.85,0)],ox+bx,oz+bz,{ry:ry+PI,sc:2});
      for(let k=0;k<10;k++){const [px,pz]=rot(R(-8,8),R(18,27),ry);human(ox+px,oz+pz,null)}}
    // Eastern State Penitentiary
    {const [x,z]=C(12,7);TH('Eastern State Penitentiary',16,22,'esp',esParts,x,z,{ry:0,sc:1.3});exC(x,z,21)}
    // 30th Street Station
    {const [x,z]=C(6,13);TH('30th Street Station',12,22,'30th',()=>{const lm='#d8d0bc',ps=[b(lm,28,15,18,0,7.5,0),b('#a79f8c',27,1,17,0,15.5,0),b('#cfc6b0',28.6,1,18.6,0,14.6,0)];
      for(const s of[-1,1]){for(let k=0;k<8;k++){const xx=-10.5+k*3;ps.push(cyl('#ece6d6',1.2,12,xx,7,s*9.7));if(k<7)ps.push(b('#3f4a55',1.6,8,.1,xx+1.5,6,s*9.02))}ps.push(b(lm,24,1.6,2,0,13.4,s*9.6))}
      ps.push(b('#c9a23a',8,.8,.1,0,12.2,10.62),b('#3f4a55',.1,8,12,14.02,6,0),b('#3f4a55',.1,8,12,-14.02,6,0));return ps},x+1,z,{ry:PI/2,sc:1.3});exC(x+1,z,20)}
    // Cira Centre, FMC, Drexel, Penn, Franklin Field
    {const [x,z]=C(6,12);TH('Cira Centre',8,68,'cira',()=>{const ps=[b('#6f93b0',11,44,9,0,22,0),b('#8fb0c8',11.1,8,6,0,48,1.5,0,-.35),b('#5d7e99',11.1,8,4,0,46,-2.6,0,.4)];for(let y=3;y<44;y+=3)ps.push(b('#c9d7e2',11.1,.15,9.1,0,y,0));return ps},x+2,z-2,{ry:.2,sc:1.3});
      if(L.building)L.building(x-9,z+9,8,8,18,'#9a4a33','Apartment tower');}
    {const [x,z]=C(6,14);TH('FMC Tower',8,80,'fmc',()=>{const ps=[b('#8fa6b8',10,56,10,0,28,0),b('#c9d7e2',10.2,4,10.2,0,58,0)];for(let y=4;y<56;y+=4)ps.push(b('#dfe6ea',10.1,.2,10.1,0,y,0));return ps},x-7,z-6,{ry:0,sc:1.3});
      TH('Drexel Main Building',5,13,'drexel',()=>[b('#c8b79a',14,11,9,0,5.5,0),b('#9a4a33',14.4,.8,9.4,0,11.3,0),b('#4a3a32',13,2,8,0,12.6,0),b('#f2c14e',4,1,.1,0,9.5,4.56),b('#3f4a55',2.4,3.4,.1,0,1.7,4.56),...[-5,-2.5,2.5,5].flatMap(xx=>[b('#3f4a55',1,2,.1,xx,4,4.56),b('#3f4a55',1,2,.1,xx,7.5,4.56)])],x+6,z+6,{ry:PI/2});}
    {const [x,z]=C(5,14);TH('College Hall',5,16,'colhall',()=>[b('#7c8a64',16,10,8,0,5,0),b('#4d5650',16.4,3.4,3.4,0,10,0,0,PI/4),b('#7c8a64',3,15,3,-6,7.5,4),P('roof','#4d5650',3,3,3,-6,16.5,4,PI/4),b('#7c8a64',3,13,3,6,6.5,4),P('roof','#4d5650',3,2.6,3,6,14.3,4,PI/4),...[-3,0,3].flatMap(xx=>[b('#3f4a55',1,2.4,.1,xx,4,4.05),b('#3f4a55',1,2.4,.1,xx,7.5,4.05)])],x,z-6,{ry:0});
      TH('Fisher Fine Arts Library',4.5,13,'fisher',()=>[b('#a0412d',12,9,8,0,4.5,0),b('#6e2a1e',12.4,3,3,0,9,0,0,PI/4),b('#a0412d',3,13,3,4,6.5,-2),P('roof','#6e2a1e',3.2,3,3.2,4,14.5,-2,PI/4),b('#3f4a55',6,3,.1,-2,4,4.05)],x-5,z+8,{ry:0});
      TH('Split Button',.6,1.2,'button',()=>[cyl('#f4f4f4',1.6,.4,-.45,.6,0,0,PI/2),cyl('#f4f4f4',1.6,.4,.45,.6,0,0,PI/2),b('#cfcfcf',.2,.2,.2,-.45,.9,.21)],x+8,z+3,{ry:0});
      foodTruck(x+15,z-3,0);foodTruck(x+15,z+4,0);}
    {const [x,z]=C(5,15);for(const [dx,dz,w,d] of[[-10,0,5,24],[10,0,5,24],[0,-10,15,5],[0,10,15,5]])TH('Penn Quad dorm',3.6,9,'quad'+w,()=>[b('#9a4a33',w,7,d,0,3.5,0),w>d?b('#5a4a48',w+.3,2.6,2.6,0,7,0,0,PI/4):b('#5a4a48',2.6,2.6,d+.3,0,7,0,0,0,PI/4),b('#d8d0bc',w+.1,.3,d+.1,0,4,0)],x+dx,z+dz,{ry:0});
      for(let k=0;k<6;k++)lib('tree',x+R(-5,5),z+R(-5,5),R(.6,.8));for(let k=0;k<8;k++)human(x+R(-6,6),z+R(-6,6),walk(x,z+R(-5,5),true,4))}
    {const [x,z]=C(6,15);TH('Franklin Field',10,10,'ffield',()=>{const ps=[b('#3f8a3c',14,.1,24,0,.05,0),b('#a8453a',18,.08,28,0,.04,0)];for(let k=0;k<6;k++)ps.push(b('#f4f4f4',14,.02,.15,0,.11,-10+k*4));
      for(let k=0;k<26;k++){const a=k/26*2*PI;if(Math.abs(Math.cos(a)-1)<.3)continue;const ex=12*sin(a),ez=16*cos(a);ps.push(b('#9a4a33',4.6,8,4,ex,4,-ez,a),b('#7a3426',4.8,.6,4.2,ex,8.2,-ez,a),b('#c9c2b2',2.6,3,3.6,ex*.85,2.5,-ez*.85,a,-.5))}return ps},x,z,{ry:0,sc:1.1});exC(x,z,19)}
    // Comcast Center & CTC & Liberty Place & BNY Mellon
    const glassTower=(name,s,key,o)=>()=>{const ps=[b(o.base||'#5d6b78',o.w+3,5,o.w+3,0,2.5,0)];let y=0;
      for(const [w,h] of o.tiers){ps.push(b(o.c,w,h,w,0,y+h/2,0));for(let yy=y+3;yy<y+h;yy+=3.5)ps.push(b(o.band,w+.08,.16,w+.08,0,yy,0));for(const s2 of[-1,1])ps.push(b(o.band,.3,h,.1,s2*w/4,y+h/2,w/2+.03),b(o.band,.3,h,.1,s2*w/4,y+h/2,-w/2-.03),b(o.band,.1,h,.3,w/2+.03,y+h/2,s2*w/4),b(o.band,.1,h,.3,-w/2-.03,y+h/2,s2*w/4));y+=h}
      return ps.concat(o.top(y))};
    {const [x,z]=C(12,12);TH('Comcast Center',13,138,'comcast',glassTower('Comcast Center',8,'',{w:12,c:'#93abbe',band:'#d9e2e8',tiers:[[12,80],[11.4,12],[10.4,6]],top:y=>[b('#7d93a6',9,4,9,0,y+2,0),b('#e6ecef',9.2,.4,9.2,0,y+4.1,0),...[-1,1].flatMap(s=>[b('#7d93a6',.6,y,.6,s*5.8,y/2,5.8),b('#7d93a6',.6,y,.6,s*5.8,y/2,-5.8)])]}),x+2,z+3,{ry:0,sc:1.3});
      if(L.building)L.building(x-11,z-11,9,9,50,'#c9b79c','Three Logan Square');exC(x+2,z+3,10)}
    {const [x,z]=C(11,12);TH('Comcast Technology Center',14,164,'ctc',glassTower('',0,'',{w:13,c:'#86a2b8',band:'#e3eaee',tiers:[[13,72],[11.6,36]],top:y=>[b('#86a2b8',11.6,5,11.6,0,y+2.5,0),b('#2a3440',10.6,3,10.6,0,y+6.5,0),b('#a9c0d0',11.6,8,11.6,0,y+12,0),b('#e3eaee',11.8,.5,11.8,0,y+16.2,0)]}),x+3,z+2,{ry:0,sc:1.3});
      if(L.building)L.building(x-11,z+11,8,8,30,'#b9c3c9','Office tower');exC(x+3,z+2,10)}
    const libTop=(sp,h)=>y=>[b('#4f6f94',9,6,9,0,y+3,0),P('roof','#4f6f94',8.2,6,8.2,0,y+9,0,PI/4),b('#e3eaee',7,.4,7,0,y+7,0),P('roof','#6d8fb3',5.5,6,5.5,0,y+13,0,PI/4),b('#e3eaee',4.6,.4,4.6,0,y+11,0),cyl('#c8ccd0',.35,sp,0,y+12+sp/2,0),P('cone','#c8ccd0',.7,3,.7,0,y+13.5+sp,0),b('#4f6f94',2.6,h,2.6,0,y+h/2+6,0)];
    {const [x,z]=C(13,13);TH('One Liberty Place',12,140,'lib1',glassTower('',0,'',{w:12,c:'#4f6f94',band:'#e3eaee',tiers:[[12,62],[10.4,10]],top:libTop(22,4)}),x-8,z-7,{ry:0,sc:1.25});
      TH('Two Liberty Place',11,118,'lib2',glassTower('',0,'',{w:10.5,c:'#56769a',band:'#e3eaee',tiers:[[10.5,56],[9.4,8]],top:libTop(12,3)}),x+9,z+8,{ry:0,sc:1.2});
      TH('Clothespin sculpture',.8,14,'clothespin',()=>[b('#3d3d3d',.8,13,.5,-.35,6.5,0,0,0,.05),b('#3d3d3d',.8,13,.5,.35,6.5,0,0,0,-.05),b('#a0a4a8',1.6,1,1,0,6,0),b('#a0a4a8',.9,2,.9,0,7.2,0)],x+15,z+16,{ry:.3})}
    {const [x,z]=C(12,13);TH('BNY Mellon Center',10,108,'mellon',glassTower('',0,'',{w:11,c:'#b9a58a',band:'#3f4a55',tiers:[[11,64],[9.4,10]],top:y=>[b('#b9a58a',8,6,8,0,y+3,0),P('roof','#8a8f96',7.4,10,7.4,0,y+11,0,PI/4)]}),x+6,z-5,{ry:0,sc:1.2});
      if(L.building)L.building(x-8,z+8,10,9,48,'#7f9db5','Office tower')}
    // Liberty Place area other towers + generic downtown
    // PSFS, Wanamaker, Masonic, Reading Terminal, Chinatown gate, Convention Center, Kimmel, Cathedral
    {const [x,z]=C(16,13);TH('PSFS Building',8,77,'psfs',()=>{const ps=[cyl('#1d1d1f',12,6,0,3,0),b('#8e8a84',10,52,8,0,32,0),b('#d9d7d0',6,48,5,3.5,30,-3)];for(let y=9;y<58;y+=2.6)ps.push(b('#d9d7d0',10.1,.5,8.1,0,y,0));
      ps.push(b('#5a5a5a',8,4,6,0,60,0));const LT={P:[[0,0,.4,2.6],[0,2.2,1.4,.4],[0,1.2,1.4,.4],[1.1,1.2,.4,1.4]],S:[[0,2.2,1.4,.4],[0,1.2,.4,1.4],[0,1.2,1.4,.4],[1,0,.4,1.4],[0,0,1.4,.4]],F:[[0,0,.4,2.6],[0,2.2,1.4,.4],[0,1.2,1.1,.4]]};
      'PSFS'.split('').forEach((ch,k)=>{for(const [lx,ly,w,h] of LT[ch])ps.push(b('#e8202a',w,h,.3,-3.4+k*1.8+lx+w/2,62+ly+h/2,0))});return ps},x-4,z+3,{ry:0,sc:1.2});
      if(L.building)L.building(x+9,z-9,9,9,26,'#d8c8b0','Office')}
    {const [x,z]=C(15,13);TH('Wanamaker Building',10,36,'wana',()=>{const ps=[b('#d8d0c0',17,28,17,0,14,0),b('#cfc6b3',17.6,1.2,17.6,0,28.4,0),b('#cfc6b3',17.4,1,17.4,0,4,0)];for(let y=7;y<27;y+=3.3)for(let k=-3;k<=3;k++)ps.push(b('#3f4a55',1.2,2,.1,k*2.2,y,8.55),b('#3f4a55',1.2,2,.1,k*2.2,y,-8.55),b('#3f4a55',.1,2,1.2,8.55,y,k*2.2),b('#3f4a55',.1,2,1.2,-8.55,y,k*2.2));return ps},x-3,z-3,{ry:0,sc:1.2});
      lib('building',x+11,z+11,7,7,40,'#8a6a55','Centre Square')}
    {const [x,z]=C(14,12);TH('Masonic Temple',6,26,'masonic',()=>[b('#c9bda4',14,13,14,0,6.5,0),b('#5a4a48',14.4,3,3,0,13,0,0,PI/4),b('#c9bda4',3.6,24,3.6,-4.5,12,6),P('roof','#5a4a48',3.8,4,3.8,-4.5,26,6,PI/4),b('#c9bda4',3,17,3,4.5,8.5,6),b('#2c2a28',3,4.5,.2,0,2.25,7.05),cyl('#2c2a28',3,.2,0,4.5,7.05,PI/2)],x-6,z-5,{ry:0});
      TH('Academy of the Fine Arts',5,12,'pafa',()=>[b('#a0553a',12,9,9,0,4.5,0),b('#d8c8b0',12.2,1,9.2,0,6,0),b('#4a5560',12.4,3,3,0,9.4,0,0,PI/4),b('#d8c8b0',3,4,.3,0,2,4.6),b('#2e4a6a',2,.6,.1,0,7.5,4.7)],x+7,z+6,{ry:0})}
    {const [x,z]=C(15,12);TH('Reading Terminal Market',10,17,'rtm',()=>{const br='#9d4a33',ps=[b(br,22,14,7,0,7,12.5),b('#d8c8b0',22.4,1,7.4,0,14.3,12.5),b('#e8d9a8',14,1.2,.2,0,11.8,16.1),b('#7a1f1f',12,.6,.22,0,11.8,16.15),b('#2c2a28',3,4.5,.2,0,2.25,16.05)];
      for(let k=-3;k<=3;k++){if(k)ps.push(b('#3f4a55',1.6,3.6,.12,k*2.8,3,16.05));ps.push(b('#3f4a55',1.4,2.6,.12,k*2.8,8,16.05))}
      ps.push(b(br,22,7,24,0,3.5,-3),P('cyl','#6b6f73',22,24,12,0,7,-3,0,PI/2,0),b('#cfd6da',2,.3,23,0,13,-3));return ps},x,z-1,{ry:0,sc:1.15});
      for(let k=0;k<4;k++)TH('Market stall',1.2,2.3,'mst'+(k%3),()=>[b('#7a5a3a',2,.9,1.2,0,.45,0),b(['#c0392b','#e0b23a','#2e8b57'][k%3],2.2,.1,1.5,0,2.2,0),b('#ddd',.06,1.3,.06,-1,1.55,.6),b('#ddd',.06,1.3,.06,1,1.55,.6),P('ico','#e8742b',.25,.2,.25,-.5,1,0),P('ico','#5aa63a',.25,.2,.25,0,1,0),P('ico','#d63a3a',.25,.2,.25,.5,1,0)],x+17.5,z-12+k*4,{ry:-PI/2});exC(x,z,19)}
    {const [x0,z0]=C(16,12),x=SL+SP*16,z=z0-12;TH('Friendship Gate',4.5,13.5,'cgate',()=>{const rd='#c0392b',gr='#2e7d4f',gd='#e0b23a',ps=[];for(const s of[-1,1])ps.push(b(rd,1,9,1,s*6.6,4.5,0),b(rd,.8,7,.8,s*3.6,3.5,0),b('#8a8478',1.6,.6,1.6,s*6.6,.3,0));
      ps.push(b(rd,15,.8,1.2,0,8,0),b('#2e6fbf',14.6,.4,1.26,0,8.6,0),b(gd,4,1.4,.3,0,9.4,.6),b(gr,16.4,.5,3,0,10,0),b(gr,2,.4,3,-8.6,10.4,0,0,0,.35),b(gr,2,.4,3,8.6,10.4,0,0,0,-.35),b(rd,8,2,1,0,11.2,0),b(gr,10.4,.5,2.6,0,12.4,0),b(gr,1.6,.4,2.6,-5.6,12.7,0,0,0,.35),b(gr,1.6,.4,2.6,5.6,12.7,0,0,0,-.35),b(gd,8,.4,.4,0,12.9,0),P('sph',gd,.6,.6,.6,0,13.3,0));return ps},x,z,{ry:0});
      for(let k=0;k<6;k++)TH('Lantern post',.3,4.2,'lant',()=>[cyl('#3a3a3a',.12,3.6,0,1.8,0),P('sph','#e8183a',.6,.7,.6,0,3.8,0),b('#e0b23a',.3,.1,.3,0,4.2,0)],x0-17+k*7,z0+17.5,{ry:0})}
    {const [x,z]=C(15,11);TH('Convention Center',10,16,'conv',()=>{const ps=[b('#b9b2a6',30,9,22,0,4.5,0),b('#8fb0c8',12,6,.2,0,3,11.1)];for(let k=0;k<4;k++)ps.push(P('cyl','#8a9198',7,22,4,-11.25+k*7.5,9,0,0,PI/2,0));return ps},x,z,{ry:0,sc:1.2});exC(x,z,19)}
    {const [x,z]=C(14,15);TH('Kimmel Center',6,19,'kimmel',()=>[b('#9a4a33',18,12,16,0,6,0),P('cyl','#a9c8d8',18,16,14,0,12,0,0,PI/2,0),b('#3f4a55',6,4,.1,0,2,8.05)],x+4,z-6,{ry:0});
      TH('Academy of Music',5,13,'aom',()=>[b('#a0553a',10,11,12,0,5.5,0),b('#4a4440',10.4,3,3,0,11,0,0,PI/4),...[-3,-1,1,3].map(xx=>b('#f4e3a0',.4,1.2,.2,xx,3,6.1)),b('#d8c8b0',8,.8,.2,0,8,6.05)],x-9,z+8,{ry:0})}
    {const [x,z]=C(13,11);TH('Cathedral Basilica',6,24,'cathedral',()=>[b('#8a6a55',12,12,18,0,6,0),b('#4a4440',12.4,3,3,0,12,0,0,0,0),cyl('#8a6a55',7,4,0,14,-2),P('sph','#5e9a86',7,8,7,0,17.5,-2),b('#c9a23a',.2,2,.2,0,22.5,-2),b('#c9a23a',1,.2,.2,0,22.8,-2),...[-3,-1,1,3].map(xx=>cyl('#e6dcc8',.8,8,xx,4,9.4)),P('roof','#8a6a55',9,3,1.4,0,9.5,9.3)],x-6,z,{ry:-PI/2});
      if(L.building)L.building(x+9,z+9,8,8,34,'#d8c8b0','Office tower')}
    // Parkway museums
    {const [x,z]=C(11,11),ry=3*PI/4;TH('Franklin Institute',8,15,'fi',()=>{const ps=[b('#ded6c4',24,12,14,0,6,0),b('#cfc6b3',24.4,1,14.4,0,12.2,0),P('roof','#cfc6b3',12,3,1.6,0,14,7.6),cyl('#b9c3c9',7,3,0,13.5,-3),P('sph','#b9c3c9',7,4,7,0,15,-3)];for(let k=0;k<6;k++)ps.push(cyl('#f0ebe0',1,10,-6+k*2.4,6,7.6));ps.push(b('#3f4a55',3,4,.1,0,2,7.05));return ps},x,z,{ry});exC(x,z,15)}
    {const [x,z]=C(12,10);TH('Free Library',7,14,'freelib',()=>{const ps=[b('#ddd5c3',24,11,11,0,5.5,0),b('#cfc6b3',24.4,1,11.4,0,11.2,0),P('roof','#cfc6b3',4.5,2.6,1.2,-9,12.6,5.9),P('roof','#cfc6b3',4.5,2.6,1.2,9,12.6,5.9)];for(let k=0;k<10;k++)ps.push(cyl('#f0ebe0',.8,9,-8.1+k*1.8,5.5,5.9));return ps},x,z,{ry:-PI/4});exC(x,z,15)}
    {const [x,z]=C(11,9);TH('Barnes Foundation',6,11,'barnes',()=>[b('#cfc7b4',22,7,10,0,3.5,0),b('#ece8d6',16,3,6,0,8.5,0),b('#3d8fb5',14,.15,2,0,.08,6.5),b('#3f4a55',4,3,.1,-6,1.5,5.05)],x,z,{ry:-PI/4});exC(x,z,13)}
    {const [x,z]=C(10,10),ry=3*PI/4;TH('Rodin Museum',4,7,'rodin',()=>[b('#e2dccd',12,6,7,0,3,-4),b('#e2dccd',6,6,1.5,0,3,4),b('#2c2a28',2.4,3.6,.2,0,1.8,4.8),b('#2f5a36',10,1,1,0,.5,1),b('#2f5a36',1,1,6,-5,.5,0),b('#2f5a36',1,1,6,5,.5,0)],x,z,{ry});
      const [tx,tz]=rot(0,7.5,ry);TH('The Thinker',.5,2.4,'thinker',()=>[b('#9a948a',.9,1,.9,0,.5,0),b('#3d4a3a',.5,.5,.6,0,1.25,0),b('#3d4a3a',.45,.6,.35,0,1.8,-.05,0,.4),P('sph','#3d4a3a',.3,.3,.3,0,2.2,.15),b('#3d4a3a',.12,.5,.12,.15,1.9,.2,0,-.6)],x+tx,z+tz,{ry})}
    // Water Works + Boathouse Row
    {const [x,z]=C(8,8);TH('Water Works',4,7,'ww',()=>{const ps=[b('#f0ece0',10,4.5,6,0,2.25,0),b('#d9d2c2',10.4,.5,6.4,0,4.6,0),b('#4f6f6a',10.2,2.4,2.4,0,5,0,0,PI/4)];for(let k=0;k<6;k++)ps.push(cyl('#ffffff',.6,4,-4+k*1.6,2,3.3));return ps},x-8,z-4,{ry:-PI/2});
      TH('Water Works gazebo',1.4,4.5,'wwg',()=>[cyl('#f0ece0',2.6,.3,0,.15,0),...[0,1,2,3,4,5].map(k=>cyl('#fff',.2,2.6,cos(k*PI/3)*1.1,1.6,sin(k*PI/3)*1.1)),P('cone','#4f6f6a',3,1.4,3,0,3.6,0)],x-9,z+8,{ry:0})}
    const BH=[['#f2efe8','#3f6b4a'],['#e8dcc0','#7a2e2e'],['#cfd6da','#3a4f5e'],['#a0553a','#3f3f3f'],['#e0c98a','#2f5a36'],['#f2efe8','#5a3a5a']];
    const bhParts=(v,o)=>{const [w,rc]=BH[v];return [b(w,6,4.5,8,o,2.25,0),b(rc,4.3,4.3,8.4,o,4.5,0,0,0,PI/4),b('#3a2a1e',3.6,2.6,.1,o,1.3,4.02),b('#f4f1ea',6.4,.2,1.4,o,3,4.6),b(w,1.2,1.6,1.2,o+1.6,7,-1.6),P('roof',rc,1.4,1.4,1.4,o+1.6,8.4,-1.6,PI/4),b('#46596a',1,1.2,.08,o,5.2,4.25)]};
    const bhlParts=o=>{const Lc='#fff4c2',t=.12;return [b(Lc,t,t,8.4,o,7.56,0),b(Lc,t,t,8.4,o+3.04,4.5,0),b(Lc,t,t,8.4,o-3.04,4.5,0),b(Lc,4.3,t,t,o+1.52,6.02,4.25,0,0,-PI/4),b(Lc,4.3,t,t,o-1.52,6.02,4.25,0,0,PI/4),b(Lc,4.3,t,t,o+1.52,6.02,-4.25,0,0,-PI/4),b(Lc,4.3,t,t,o-1.52,6.02,-4.25,0,0,PI/4),b(Lc,t,4.5,t,o+3.03,2.25,4.03),b(Lc,t,4.5,t,o-3.03,2.25,4.03),b(Lc,6,t,t,o,.1,4.05)]};
    const boathouse=(x,z,v)=>{TH('Boathouse',2.6,8.5,'bh'+v,()=>bhParts(v,0),x,z,{ry:-PI/2});TH('Boathouse lights',2.5,8.5,'bhl',()=>bhlParts(0),x,z,{ry:-PI/2,glow:true})};
    {const [x7,z7]=C(8,7),bx=x7-10;const O=[-10.5,-3.5,3.5,10.5];
      TH('Boathouse Row',12,8.5,'bhrow',()=>O.flatMap((o,k)=>bhParts((k*2+1)%6,o)),bx,z7,{ry:-PI/2});
      TH('Boathouse Row lights',11.9,8.5,'bhrowl',()=>O.flatMap(o=>bhlParts(o)),bx,z7,{ry:-PI/2,glow:true});exR(bx-6,z7-16,bx+6,z7+16);
      let k=0;for(const j of[4,5,6]){const [x,z]=C(8,j);for(let n=0;n<4;n++){boathouse(x-10,z-14+n*9.3,k%6);k++}}
      for(const j of[3,4,5,6,7]){const [x,z]=C(8,j);for(let n=0;n<5;n++)lib('tree',x+R(-4,10),z+R(-17,17),R(.8,1.1));for(let n=0;n<6;n++)human(x+R(-4,8),z+R(-16,16),walk(x+R(-3,5),z,false,10))}}
    // Independence Mall, Old City, Penn's Landing, bridge
    {const [x,z]=C(20,13);TH('Independence Hall',6,28,'ihall',()=>{const brk='#9a3f2c',w='#f2efe6',ps=[b(brk,18,8,8,0,4,0),b('#4a4440',18.4,3.6,3.6,0,8,0,0,PI/4),b(w,6,.6,.6,0,10.6,0),b(w,18.2,.4,8.2,0,7.9,0),
        b(brk,5,12,5,0,6,-5.5),b(w,4.2,4,4.2,0,14,-5.5),cyl(w,3.4,4,0,18,-5.5),cyl(w,2.6,3,0,21.5,-5.5),P('cone','#e9e4d6',2,4,2,0,25,-5.5),P('cyl','#f6f1de',1.6,.15,1.6,0,14,-3.32,0,PI/2,0),
        b(brk,5,6,6,-13.5,3,0),b(brk,5,6,6,13.5,3,0),b(brk,3,4,4,-9.8,2,0),b(brk,3,4,4,9.8,2,0)];
        for(const y of[2.5,6])for(let k=-3;k<=3;k++)ps.push(b(w,1.1,1.8,.06,k*2.3,y,4.02),b('#46596a',.85,1.5,.08,k*2.3,y,4.04));ps.push(b('#3a2a22',1.2,2.2,.1,0,1.1,4.06));return ps},x,z+8,{ry:PI});
      TH('Liberty Bell Center',4.5,5.5,'lbc',()=>[b('#d8d4c8',6,1,16,0,.5,0),b('#a9c6d4',5.4,4,15,0,3,0),b('#3f4a55',6,.4,16,0,5.2,0),b('#3f4a55',.3,4,.3,2.8,3,7.6),b('#3f4a55',.3,4,.3,-2.8,3,7.6)],x,z-8,{ry:0});
      TH('Liberty Bell',1.5,3,'bell',()=>[b('#5a3a22',1.2,.15,.3,0,1.75,0),b('#5a3a22',.12,1.8,.12,-.5,.9,0),b('#5a3a22',.12,1.8,.12,.5,.9,0),P('cone','#7a5a32',.8,.9,.8,0,1.15,0),P('cyl','#6b4c2a',.82,.1,.82,0,.72,0),b('#2a1a10',.03,.4,.04,.1,1,.4)],x,z+2.2,{ry:0,sc:1.6});
      for(let k=0;k<14;k++)human(x+R(-15,15),z+R(-3,3),walk(x+R(-12,12),z,true,3))}
    {const [x,z]=C(20,12);TH('Constitution Center',7,10,'ncc',()=>[b('#d8d4c8',26,9,12,0,4.5,-4),b('#a9c6d4',24,6,.2,0,4,2.1),b('#3f4a55',26.4,.6,12.4,0,9.3,-4),b('#2a2a2a',18,.9,.1,0,7.6,2.22)],x,z,{ry:0});
      for(let k=0;k<5;k++)lib('tree',x+R(-15,15),z+R(9,15),R(.7,.9));carriage(x-18,z+14,PI/2,walk(x,z+20.5,true,14))}
    {const [x,z]=C(22,12);TH('Christ Church',3.5,30,'christ',()=>[b('#9a3f2c',8,7,14,0,3.5,0),b('#4a4440',8.4,3,3,0,7,0,0,0,0),b('#9a3f2c',4,11,4,0,5.5,8),b('#f2efe6',3.2,4,3.2,0,13,8),cyl('#f2efe6',2.4,3,0,16.5,8),P('cone','#f2efe6',1.6,11,1.6,0,23.5,8),b('#c9a23a',.1,1,.1,0,29.4,8)],x+9,z-6,{ry:0});
      TH('Betsy Ross House',1.8,7,'betsy',()=>[b('#9a3f2c',3.2,5.5,4,0,2.75,0),b('#4a3a32',3.3,2.4,2.4,0,5.5,0,0,PI/4),b('#b22234',1.4,.5,.05,1,4,2.03),b('#f2efe8',1.4,.2,.05,1,3.7,2.03),b('#3c3b6e',.5,.3,.06,.5,4.1,2.04),b('#1f3a2a',.75,1.8,.08,-.6,.9,2.04)],x-12,z+13,{ry:0});
      for(let n=0;n<4;n++)rowHome(x-13+n*3.3,z-13.9,PI,0);}
    {const [x,z]=C(24,11);for(let n=0;n<6;n++){colonial(x-9+n*3.05,z-3.6,PI);colonial(x-9+n*3.05,z+3.6,0)}
      for(let k=0;k<6;k++)human(x+R(-9,9),z+R(-1,1),walk(x,z+R(-1,1),true,7))}
    {const zb=SL+SP*11;TH('Ben Franklin Bridge',18,48,'bfb',bridgeParts,634,zb,{ry:0});TH('Bridge ramp',9,13,'bfbr',rampParts,493,zb,{ry:0});TH('Bridge anchorage',7,17,'bfba',anchorParts,563,zb,{ry:0})}
    {const [x,z]=C(25,12);TH('RiverRink',4.5,1.5,'rink',()=>{const ps=[b('#d8d4c8',14,.3,8,0,.15,0),b('#eaf4fa',13,.35,7,0,.18,0)];for(let k=0;k<10;k++)ps.push(b(['#c0392b','#2e6fbf',GREEN,'#e0b23a'][k%4],.25,1,.2,-5+k*1.1,.85,(k%3-1)*2));for(let k=0;k<8;k++)ps.push(P('sph','#fff4c2',.3,.3,.3,-6+k*1.7,3,3.9),cyl('#444',.08,3,-6+k*1.7,1.5,3.9));return ps},x-3,z-6,{ry:0});
      TH('Seaport Museum',4.5,9,'seaport',()=>[b('#cfd6da',14,8,9,0,4,0),b('#1f4e9c',14.4,.8,9.4,0,8.4,0),b('#a9c6d4',8,5,.1,0,3,4.55)],x-4,z+10,{ry:0});
      for(let k=0;k<8;k++)human(x+R(-12,12),z+R(-14,14),null);}
    {const [x,z]=C(25,13);TH('Great Plaza',4,2,'gplaza',()=>{const ps=[];for(let k=0;k<5;k++)ps.push(b('#cfc6b3',14-k*1.5,.4*(5-k),2,0,.2*(5-k),-4+k*2));return ps},x-4,z,{ry:PI/2});
      for(let k=0;k<6;k++)lib('tree',x-14,z-15+k*6,.8);}
    {const [x,z]=C(25,14);for(let k=0;k<12;k++){const hx=x-12+(k%4)*7,hz=z-10+Math.floor(k/4)*8;
        TH('Hammock',.9,1.6,'ham'+(k%4),()=>[b('#7a5a3a',.15,1.6,.15,-1.3,.8,0),b('#7a5a3a',.15,1.6,.15,1.3,.8,0),b(['#e8183a','#2fd0ff','#ffd84d','#2fe08a'][k%4],2.4,.08,.8,0,.85,0),b(['#e8183a','#2fd0ff','#ffd84d','#2fe08a'][k%4],1.2,.08,.8,0,.75,0)],hx,hz,{ry:0});
        TH('String lights',.3,3.6,'slt'+(k%3),()=>[cyl('#333',.1,3.2,0,1.6,0),P('sph',['#ff4fa0','#ffd84d','#4ff0ff'][k%3],.45,.45,.45,0,3.4,0),P('sph',['#ffd84d','#4ff0ff','#ff4fa0'][k%3],.3,.3,.3,.5,3.1,0)],hx+3.5,hz+2.5,{ry:0,glow:true})}
      for(let k=0;k<4;k++)lib('picnic',x+R(-14,14),z+R(10,15));for(let k=0;k<16;k++)human(x+R(-15,15),z+R(-15,15),r()<.5?walk(x+R(-10,10),z+R(-10,10),r()<.5,4):null);waterIce(x+12,z+14,0)}
    // Delaware: tall ship, piers, ferry, boats ; I-95 handled in traffic
    TH('Tall ship',6,24,'tallship',()=>{const ps=[b('#1e1e1e',5,2.6,22,0,1.3,0),P('cone','#1e1e1e',5,4,2.6,0,1.3,12.5,0,PI/2,0),b('#f2f2f2',5.04,.35,22.04,0,2.1,0),b('#a07850',4.6,.1,21,0,2.62,0),b('#7a5a3a',.25,.25,7,0,4,14,0,-.35)];
      for(const [zz,h] of[[-7,18],[0,21],[7,19]]){ps.push(cyl('#7a5a3a',.4,h,0,2.6+h/2,zz));for(const y of[h*.45,h*.68,h*.88]){ps.push(b('#5a4030',7*(1.1-y/h*.5),.22,.22,0,2.6+y,zz),b('#efe8d6',6.5*(1.1-y/h*.5),.5,.4,0,2.2+y,zz))}
        ps.push(b('#3a3a3a',.05,h,.05,2.3,2.6+h/2,zz,0,0,.11),b('#3a3a3a',.05,h,.05,-2.3,2.6+h/2,zz,0,0,-.11))}
      return ps},597,cell(25,13)[1],{ry:0});
    for(const zz of[cell(25,12)[1]+8,cell(25,14)[1],cell(25,15)[1]])TH('Pier',3,1,'pier',()=>[b('#8b6b4a',10,.4,5,0,.2,0),...[-4,0,4].map(x=>cyl('#5a4030',.5,1,x,.5,2.2))],591,zz,{ry:0});
    TH('RiverLink Ferry',3,4.5,'ferry',()=>[b('#f2f2f2',4,1.6,10,0,.8,0),b('#1f4e9c',4.05,.4,10.05,0,1.1,0),b('#f2f2f2',3.4,1.8,6,0,2.5,-.5),b('#1f2a35',3.44,.7,5.6,0,2.7,-.5),b('#d22630',3.5,.3,6.1,0,3.5,-.5),cyl('#2a2a2a',.6,1.2,0,4.1,-2.5)],634,cell(25,11)[1]+10,{ry:PI/2,mv:{k:'w',bx:634,bz:cell(25,11)[1]+10,ax:true,r:30,sp:.12,ph:0}});
    const boatMv=(x,z,name,s,key,parts,dir,sp)=>TH(name,s,3,key,parts,x,z,{ry:dir>0?0:PI,mv:{k:'c',ax:'z',dir,sp}});
    for(let k=0;k<5;k++)boatMv(R(615,665),R(-660,670),'Sailboat',1.4,'sail'+(k%2),()=>[b('#f4f4f4',1.4,.6,4,0,.3,0),P('cone','#f4f4f4',1.4,1,.6,0,.3,2.3,0,PI/2,0),cyl('#ccc',.1,6,0,3.6,0),b(k%2?'#f2f2f2':'#ff3d7f',.05,4.5,2.2,0,3.6,-.9)],r()<.5?1:-1,R(1.5,3));
    for(let k=0;k<2;k++)boatMv(R(615,665),R(-660,670),'Tugboat',2.2,'tug',()=>[b('#c0392b',2.4,1,5,0,.5,0),b('#1e1e1e',2.45,.3,5.05,0,.15,0),b('#f2f2f2',1.8,1.6,2.2,0,1.8,.4),b('#1f2a35',1.84,.5,2.24,0,2.2,.4),cyl('#1e1e1e',.5,1.4,0,3,-.6)],r()<.5?1:-1,R(1,2));
    // Schuylkill sculls, Delaware done; bridges over the Schuylkill
    const xr=cell(7,0)[0];
    for(let k=0;k<7;k++){const dir=r()<.5?1:-1,n=k%2?8:4;TH('Rowing scull',1.2,1,'scull'+n,()=>{const ps=[b('#f4f4f4',.5,.25,7.5,0,.15,0),P('cone','#f4f4f4',.5,1,.25,0,.15,4.2,0,PI/2,0)];for(let q=0;q<n;q++){const zz=-2.8+q*(5.6/(n-1));ps.push(b(q%2?'#c0392b':'#1f4e9c',.3,.35,.25,0,.45,zz),P('sph','#eac39b',.18,.18,.18,0,.72,zz),b('#e8e8e8',3.6,.04,.08,0,.32,zz-.3,.25*(q%2?1:-1)))}return ps},xr+R(-12,12),R(-660,670),{ry:dir>0?0:PI,mv:{k:'c',ax:'z',dir,sp:R(2,4)}})}
    const BRIDGES={4:'Girard Avenue Bridge',9:'Spring Garden Bridge',14:'Market Street Bridge',15:'Walnut Street Bridge',17:'South Street Bridge',21:'Grays Ferry Bridge'};
    for(const k in BRIDGES)TH(BRIDGES[k],5,2,'sbr',()=>{const ps=[b('#4a4d52',48,.12,10,0,.06,0),b('#a39a89',48,1.1,.5,0,.55,5.25),b('#a39a89',48,1.1,.5,0,.55,-5.25)];for(let x=-20;x<=20;x+=10)ps.push(cyl('#3a3f48',.15,3.4,x,1.7,5.25),P('sph','#fff3c4',.4,.4,.4,x,3.5,5.25));return ps},xr,SL+SP*k,{ry:0});
    // Rail line + regional rail train on the east bank of the Schuylkill
    const xRail=cell(8,0)[0]+15;exR(xRail-3.5,-700,xRail+3.5,700);
    for(let z=-668;z<680;z+=8)TH('Rail track',1.2,.3,'rail',()=>{const ps=[b('#8a8278',2.6,.12,8,0,.06,0),b('#7a7a7a',.1,.15,8,-.7,.2,0),b('#7a7a7a',.1,.15,8,.7,.2,0)];for(let q=-3.5;q<4;q+=1)ps.push(b('#5a4030',2,.1,.3,0,.15,q));return ps},xRail,z,{ry:0});
    const railCar=()=>[b('#c9cdd1',2.8,3.2,9,0,2,0),b('#1f2a35',2.84,.9,8,0,2.5,0),b('#c8102e',2.86,.2,9.02,0,1.6,0),b('#1f4e9c',2.86,.2,9.02,0,1.35,0),b('#8a8e92',2.4,.3,8,0,3.7,0),b('#333',.1,.9,1.6,0,4.3,-2,0,0,0),b('#2a2a2a',2.6,.5,8,0,.4,0)];
    {const z0=R(-600,600);for(let k=0;k<3;k++)TH('Regional Rail car',4.5,4.6,'rrc',railCar,xRail,z0+k*9.4,{ry:PI,mv:{k:'c',ax:'z',dir:-1,sp:8}})}
    // Market-Frankford El: elevated over Market St in West Philly and over Front St in the north-east; underground in Center City
    const elTrack=()=>[b('#4a5058',12,.8,7,0,7.4,0),b('#3a3f48',12,.3,1,0,7.95,-1.8),b('#3a3f48',12,.3,1,0,7.95,1.8),b('#3a3f48',.8,7,.8,-5,3.5,-3.2),b('#3a3f48',.8,7,.8,-5,3.5,3.2),b('#3a3f48',.6,.6,7,-5,6.6,0),b('#5a6068',12,.15,.15,0,8.3,-3.4),b('#5a6068',12,.15,.15,0,8.3,3.4)];
    const elCar=()=>[b('#d8dadc',2.5,2.8,7.6,0,9.6,0),b('#1f2a35',2.54,.8,6.8,0,10,0),b('#1f4e9c',2.56,.25,7.62,0,9.1,0),b('#ff8a2e',2.56,.15,7.62,0,8.9,0),b('#9a9ea2',2.2,.3,7,0,11.1,0)];
    {const zm=SL+SP*14,x0=-668,x1=cell(4,13)[0]+8;
      for(let x=x0;x<x1;x+=12)TH('El track',2.2,8.6,'eltrack',elTrack,x+6,zm,{ry:0});
      TH('El tunnel portal',4,8,'elportal',()=>[b('#8b8478',10,7,9,0,3.5,0),b('#111',.1,4,6,-5.05,4,0),b('#7c7568',10.4,.6,9.4,0,7.3,0),b('#1f4e9c',3,1,.1,0,5.5,4.56)],x1+5,zm,{ry:0});exC(x1+5,zm,7);
      TH('El station',3,12,'elstation',()=>[...elTrack(),b('#c9c4ba',10,3.5,9,0,10,0),b('#3f4a55',8,1.2,.1,0,10.5,4.55),b('#1f4e9c',3,.8,.1,0,12,4.6),b('#8b8478',2,8,3,4,4,6)],cell(2,13)[0],zm,{ry:0});
      const xm=(x0+x1)/2,rr=(x1-x0)/2-14;for(let k=0;k<3;k++)TH('El train car',3.5,11.6,'elcar',elCar,xm+(k-1)*8,zm-1.8,{ry:PI/2,mv:{k:'w',bx:xm+(k-1)*8,bz:zm-1.8,ax:true,r:rr,sp:6/rr,ph:0}})}
    {const xf=SL+SP*24,z0=-668,z1=SL+SP*9;
      for(let z=z0;z<z1;z+=12)TH('El track',2.2,8.6,'eltrack',elTrack,xf,z+6,{ry:PI/2});
      const zm=(z0+z1)/2,rr=(z1-z0)/2-14;for(let k=0;k<3;k++)TH('El train car',3.5,11.6,'elcar',elCar,xf+1.8,zm+(k-1)*8,{ry:0,mv:{k:'w',bx:xf+1.8,bz:zm+(k-1)*8,ax:false,r:rr,sp:6/rr,ph:1}})}
    for(let i=8;i<=24;i++){const [x]=cell(i,13);for(const zz of[-1.4,11.4]){const px=x+R(-12,12);if(free(px,zz))TH('Subway entrance',1.2,3,'subway',()=>[b('#3a3f48',1.8,1,3,0,.5,0),b('#111',1.4,.1,2.6,0,1.02,0),cyl('#3a3f48',.12,2.8,.8,1.4,1.4),b('#1f4e9c',.8,.8,.12,.8,2.8,1.4),b('#ff8a2e',.82,.16,.14,.8,2.5,1.4)],px,zz,{ry:zz<5?PI:0})}}
    // ================= special parks and plazas =================
    const parkLife=(x,z,n,rad)=>{for(let k=0;k<n;k++){const a=r()*6.3,d=R(3,rad),px=x+cos(a)*d,pz=z+sin(a)*d;if(!free(px,pz))continue;const q=r();
      if(q<.3)human(px,pz,r()<.5?walk(px,pz,r()<.5,R(2,5)):null);else if(q<.5)pigeon(px,pz);else if(q<.62)squirrel(px,pz);else if(q<.7)lib('dog',px,pz);else if(q<.76)lib('bench',px,pz,a);else if(q<.8)pretzel(px,pz);else if(q<.84)lib('ball',px,pz);else if(q<.88)lib('flowers',px,pz);else if(q<.92)lib('bike',px,pz,a);else if(q<.95)cat(px,pz);else lib('bush',px,pz)}};
    // Rittenhouse Square: the start. Lots of tiny things very close.
    {const [x,z]=C(12,14);TH('Reflecting pool',2.2,.8,'rpool',()=>[b('#bfb6a6',5,.4,3,0,.2,0),b('#3d8fb5',4.4,.42,2.4,0,.21,0),cyl('#e8f4fa',.3,.8,0,.6,0)],x,z-6.5,{ry:0});
      TH('Lion Crushing a Serpent',1.2,3,'lion',()=>[b('#a9a49a',2,1.2,1.2,0,.6,0),b('#4f6a5a',1.4,.8,.6,0,1.6,0),P('sph','#4f6a5a',.6,.7,.6,.6,2.2,0),b('#4f6a5a',1.6,.15,.15,-.2,1.3,.4,.5)],x-8,z+3,{ry:.5});
      TH('Billy the goat',.4,1,'billy',()=>[b('#6b5a3a',.25,.4,.6,0,.45,0),b('#6b5a3a',.15,.3,.15,0,.75,.3),b('#6b5a3a',.05,.25,.05,-.05,.95,.3,0,-.4),b('#6b5a3a',.05,.25,.05,.05,.95,.3,0,-.4)],x+5,z+4,{ry:2});
      for(let k=0;k<16;k++){const a=k/16*2*PI;lib('tree',x+cos(a)*R(12,16),z+sin(a)*R(12,16),R(1,1.25))}
      for(let k=0;k<8;k++){const a=k/8*2*PI+.2;lib('bench',x+cos(a)*9.5,z+sin(a)*9.5,PI/2-a)}
      for(let k=0;k<70;k++){const a=r()*6.3,d=R(2.7,10),px=x+cos(a)*d,pz=z+sin(a)*d,q=r();
        if(q<.3)pigeon(px,pz);else if(q<.5)human(px,pz,r()<.4?walk(px,pz,r()<.5,2):null);else if(q<.62)squirrel(px,pz);else if(q<.72)pretzel(px,pz);else if(q<.8)lib('dog',px,pz);else if(q<.86)cat(px,pz);else if(q<.92)lib('ball',px,pz);else lib('cone',px,pz)}
      parkLife(x,z,30,16);pretzelCart(x+12,z-12);waterIce(x-13,z+13,PI/4);
      for(const [dx,dz] of[[-4,-10],[4,10],[-10,4],[10,-4]])lib('flowers',x+dx,z+dz)}
    {const [x,z]=C(12,11);TH('Swann Fountain',6,4.5,'swann',()=>{const ps=[cyl('#bfb6a6',12,.7,0,.35,0),cyl('#3d8fb5',11,.72,0,.36,0),cyl('#bfb6a6',3,1.2,0,.6,0),cyl('#e8f4fa',.6,4,0,2.5,0),P('cone','#e8f4fa',2,2.5,2,0,1.8,0)];
      for(let k=0;k<3;k++){const a=k/3*2*PI;ps.push(b('#4f6a5a',.8,1.6,.6,cos(a)*3.2,1.5,sin(a)*3.2,a),b('#4f6a5a',.7,.5,1.4,cos(a)*3.6,.9,sin(a)*3.6,a))}
      for(let k=0;k<12;k++){const a=k/12*2*PI;ps.push(P('cone','#e8f4fa',.4,1.8,.4,cos(a)*4.4,1.5,sin(a)*4.4,0,(a>PI?1:-1)*.2))}return ps},x,z,{ry:0});
      for(let k=0;k<12;k++){const a=k/12*2*PI;lib('tree',x+cos(a)*14,z+sin(a)*14,.9)}parkLife(x,z,30,16)}
    {const [x,z]=C(13,12);TH('LOVE sculpture',1.4,3.6,'love',()=>{const rd='#d6202f',gn='#2e7d4f',bl='#2f4fa8',ps=[b('#9a9488',3.2,.4,1,0,.2,0)];
        ps.push(b(rd,.35,1.5,.5,-1.2,1.15,0),b(rd,1.1,.35,.5,-.9,.58,0));
        ps.push(b(rd,1.3,.3,.5,.75,3.4,0,0,0,.35),b(rd,1.3,.3,.5,.75,2.1,0,0,0,.35),b(rd,.3,1.3,.5,.2,2.65,0,0,0,.35),b(rd,.3,1.3,.5,1.3,2.85,0,0,0,.35));
        ps.push(b(gn,.3,1.5,.5,-1.45,1.6+.55,0,0,0,.35),b(gn,.3,1.5,.5,-.75,1.6+.55,0,0,0,-.35),b(rd,.35,1.5,.5,.45,1.15,0),b(rd,1.1,.3,.5,.85,1.75,0),b(bl,1,.3,.5,.85,1.15,0),b(rd,1.1,.3,.5,.85,.55,0));
        ps.push(b(rd,.35,1.5,.5,-1.25,2.85,0),b(rd,1.1,.3,.5,-.9,2.25,0));return ps},x+12,z-2,{ry:-PI/4});
      TH('Welcome Center saucer',3,4,'saucer',()=>[cyl('#d8dadc',1.6,2,0,1,0),cyl('#e8eaec',8,.6,0,2.2,0),P('sph','#a9c6d4',5,2.6,5,0,2.6,0),cyl('#ff3d7f',8.2,.12,0,2.2,0)],x-11,z+9,{ry:0});
      lib('fountain',x-2,z-2);for(let k=0;k<8;k++){const px=x+R(-16,16),pz=z+R(-16,16);if(free(px,pz)||hyp(px-x,pz-z)>11)TH('Skateboarder',.3,1.2,'skate',()=>[...fanParts(0,1)(),b('#222',.25,.06,.8,0,.05,0)],px,pz,{mv:walk(px,pz,r()<.5,3)})}
      parkLife(x,z,35,17);pretzelCart(x+6,z+15);foodTruck(x-15,z-6,0)}
    {const [x,z]=C(19,11);TH('Parx Liberty Carousel',2.6,4,'carousel',()=>{const ps=[cyl('#e8e2d6',5,.3,0,.15,0),cyl('#c9a23a',.4,3.2,0,1.8,0),P('cone','#d6202f',5.6,1.6,5.6,0,3.8,0),P('cone','#f4f1ea',5.7,1.4,5.7,0,3.6,0)];for(let k=0;k<8;k++){const a=k/8*2*PI;ps.push(b(['#f4f1ea','#8a5a36','#2a2a2a'][k%3],.3,.6,.9,cos(a)*1.8,.9,sin(a)*1.8,-a),cyl('#c9a23a',.06,2.6,cos(a)*1.8,1.6,sin(a)*1.8))}return ps},x-7,z-6,{ry:0,rs:.6});
      lib('fountain',x+3,z+3);TH('Philly mini golf',2,1.5,'golf',()=>[b('#3f9a3c',6,.2,4,0,.1,0),b('#d6202f',.6,1.2,.2,-1.5,.7,-.5),P('cone','#7a5a32',.6,.7,.6,1.5,.55,.8),b('#f2efe6',1,1,.6,0,.6,1.4),P('sph','#fff',.15,.15,.15,-2,.3,1)],x+9,z-9,{ry:0});
      for(let k=0;k<12;k++){const a=k/12*2*PI;lib('tree',x+cos(a)*15,z+sin(a)*15,.9)}parkLife(x,z,30,15)}
    {const [x,z]=C(19,14);TH('Tomb of the Unknown Soldier',2,3.4,'tomb',()=>[b('#bfb6a6',4,1.6,1,0,.8,0),b('#4f6a5a',.6,1.4,.5,0,2.3,0),P('sph','#4f6a5a',.3,.3,.3,0,3.15,0),cyl('#ff8a2e',.25,.5,1.4,.4,.8)],x,z-10,{ry:0});
      lib('fountain',x,z+2);for(let k=0;k<18;k++){const a=k/18*2*PI;lib('tree',x+cos(a)*R(11,16),z+sin(a)*R(11,16),R(1,1.3))}parkLife(x,z,32,15)}
    // Italian Market & cheesesteaks & Magic Gardens
    {const [x,z]=C(18,19);for(let k=0;k<12;k++){const v=k%4,zz=z-15+k*2.7;
        TH('Market stall',1.2,2.6,'ims'+v,()=>{const aw=[['#2e8b57','#f4f5f0'],['#cd212a','#f4f5f0'],['#e0b23a','#2e6fbf'],['#2e6fbf','#f4f5f0']][v],ps=[b('#7a5a3a',1.6,.9,2.2,0,.45,0),b('#5a4030',.1,2.3,.1,-.8,1.15,1),b('#5a4030',.1,2.3,.1,-.8,1.15,-1)];
          for(let q=0;q<4;q++)ps.push(b(aw[q%2],1.6,.08,.55,-.6,2.4,-.82+q*.55,0,0,.3));for(let q=0;q<6;q++)ps.push(P('ico',['#e8742b','#5aa63a','#d63a3a','#f2c14e','#8e5bd1','#e8183a'][q],.3,.22,.3,-.2+(q%2)*.45,1.05,-.8+Math.floor(q/2)*.8));return ps},x-16,zz,{ry:PI});
        if(k%2)TH('Fruit crate',.3,.5,'crate'+(k%3),()=>[b('#a07850',.6,.4,.45,0,.2,0),P('ico',['#e8742b','#d63a3a','#5aa63a'][k%3],.25,.12,.2,0,.42,0)],x-13.6,zz+1,{ry:0})}
      for(let k=0;k<3;k++)TH('Fire barrel',.35,1.2,'barrel',()=>[cyl('#4a4540',.6,.9,0,.45,0),P('cone','#ff8a2e',.45,.6,.45,0,1.1,0)],x-12.5,z-10+k*10,{ry:0});
      for(let n=0;n<5;n++)rowHome(x-6.6+n*3.3,z+13.9,0,4);for(let n=0;n<5;n++)rowHome(x-6.6+n*3.3,z-13.9,PI,4);for(let k=0;k<20;k++)human(x+R(-18,-11),z+R(-16,16),walk(x+R(-15,-12),z,false,R(3,8)))}
    {const [x,z]=C(18,21);
      TH('Cheesesteak stand',3,6.5,'pats',()=>[b('#f4f1ea',7,3.5,5,0,1.75,0),b('#d6202f',7.4,.3,5.4,0,3.6,0),b('#f2c14e',7.4,.2,1.6,0,2.8,3.3,0,-.35),b('#d6202f',5,1.4,.3,0,4.6,2),b('#f4f1ea',3.4,.5,.32,0,4.6,2.02),b('#3f4a55',5,1.4,.1,0,1.8,2.55),b('#d6202f',.3,2.4,.3,-3.4,5,-2),b('#f2c14e',1.6,1.6,.2,-3.4,6.8,-2)],x-8,z-6,{ry:PI/4});
      TH('Cheesesteak stand',3,7,'genos',()=>[b('#ff8a2e',7,3.5,5,0,1.75,0),b('#ffcf3a',7.4,.5,5.4,0,3.75,0),b('#e8183a',7.4,.2,1.6,0,2.8,3.3,0,-.35),b('#ffef7a',6,1.6,.3,0,5,2),b('#ff3d2e',5,.5,.32,0,5.2,2.02),b('#ff4fa0',6.4,.15,.15,0,5.9,2.1),b('#4ff0ff',6.4,.15,.15,0,4.1,2.1),b('#3f4a55',5,1.4,.1,0,1.8,2.55)],x+8,z+6,{ry:-3*PI/4});
      TH('Neon sign',1,6.4,'neon',()=>[cyl('#333',.2,4.4,0,2.2,0),b('#ff4fa0',2.2,.9,.2,0,5,0),b('#4ff0ff',2.4,.15,.22,0,5.5,0),b('#ffef7a',1.6,.4,.22,0,4.8,0)],x+14,z+2,{ry:-PI/4,glow:true});
      for(let k=0;k<6;k++)lib('picnic',x+R(-12,12),z+R(-14,14));for(let k=0;k<22;k++)human(x+R(-15,15),z+R(-15,15),null)}
    {const [x,z]=C(18,17);TH('Magic Gardens',3.5,7.5,'magic',()=>{const ps=[b('#c9b39a',8,6.5,6,-2,3.25,-1),b('#b09a80',6,3,.4,3,1.5,2.8),b('#b09a80',.4,3,6,6,1.5,0)];const MC=['#ff3d7f','#ffd84d','#2fd0ff','#2fe08a','#ff8a2e','#8e5bd1','#ffffff','#e8183a'];
      for(let k=0;k<70;k++){const f=k%3,c=pick(MC),s=R(.2,.6);if(f===0)ps.push(b(c,s,s,.06,R(-5.6,1.6),R(.4,6.2),2.03));else if(f===1)ps.push(b(c,s,s,.06,R(.3,5.7),R(.3,2.7),3.03));else ps.push(b(c,.06,s,s,6.23,R(.3,2.7),R(-2.7,2.7)))}
      for(let k=0;k<8;k++)ps.push(P('sph',pick(MC),.4,.4,.4,R(.5,5.5),3.2,R(-2,2.5)));return ps},x,z-11.5,{ry:0});}

    // ================= generic cells =================
    const HPC=10,ROW2=1; // houses per row and chance of a second row
    const SPECIAL=new Set(['14,13','9,8','12,7','6,13','6,12','6,14','5,14','5,15','6,15','12,12','11,12','13,13','12,13','16,13','15,13','14,12','15,12','16,12','15,11','14,15','13,11','11,11','12,10','11,9','10,10','8,8','8,4','8,5','8,6','8,7','20,13','20,12','22,12','24,11','25,12','25,13','25,14','12,14','12,11','13,12','19,11','19,14','18,19','18,21','18,17','5,4','6,4','5,5','6,5','2,3','1,5','13,25','16,25','19,25']);
    function rowsCell(i,j,x,z){
      const shop=j===17,chin=(i===16||i===17)&&j===11,soc=i>=21&&i<=24&&j>=13&&j<=17;
      const f0=(i+j)%2?1:-1,faces=[f0];if(shop||r()<ROW2)faces.push(-f0);
      for(const f of faces){const n=(shop?HPC+1:HPC)+ri(2),W=3.3,x0=x-(n-1)*W/2;
        for(let k=0;k<n;k++){const hx=x0+k*W,hz=z+f*13.9;if(!free(hx,hz))continue;const end=f>0?k===n-1:k===0;
          const kind=chin?3:(shop&&f<0)?2:end&&r()<.55?1:(k===0||k===n-1)&&r()<.08?2:0;rowHome(hx,hz,f>0?0:PI,kind,null,shop&&f<0?'South Street shop':null)}
        for(let k=0;k<n;k+=2){const px=x0+k*3.3+R(-1,1),pz=z+f*17.8;if(r()<.6&&free(px,pz))human(px,pz,walk(px,pz,true,R(3,6)))}}
      if(soc){for(let n=0;n<4;n++){const hx=x-5+n*2.65;if(free(hx,z))trinity(hx,z,r()<.5?0:PI)}}
      else if(r()<.05&&free(x,z))church(x,z,ri(4)*PI/2);
      else{for(let k=0;k<2;k++){const px=x+R(-12,12),pz=z+R(-6,6);if(free(px,pz))lib('tree',px,pz,R(.5,.7))}}
      for(let k=0;k<4;k++){const px=x+R(-14,14),pz=z+R(-8,8);if(!free(px,pz))continue;const q=r();q<.3?human(px,pz,null):q<.5?cat(px,pz):q<.65?lib('dog',px,pz):q<.8?pigeon(px,pz):q<.9?lib('ball',px,pz):lib('bike',px,pz,r()*6)}
      if(r()<.12)waterIce(x+R(-10,10),z+(r()<.5?-1:1)*9,0);
      edgeLife(x,z,1)}
    function towersCell(i,j,x,z,kind){
      const core=i>=11&&i<=17&&j>=11&&j<=15,n=kind==='D'&&core?1+(r()<.5?1:0):1;
      for(let k=0;k<n;k++){const big=kind==='D'&&core,w=big?R(11,16):R(8,12),d=big?R(11,16):R(8,12),h=big?R(45,110):kind==='D'?R(25,55):R(14,36),px=x+(n>1?(k?8:-8):R(-3,3)),pz=z+(n>1?(k?8:-8):R(-3,3));
        if(free(px,pz)&&L.building)L.building(px,pz,n>1?Math.min(w,12):w,n>1?Math.min(d,12):d,h,pick(kind==='D'?['#7f9db5','#8fa9bd','#6d8aa3','#a6b8c6','#d8c8b0','#c9b79c']:['#9a4a33','#b9a58a','#d8c8b0','#a0553a','#b9c3c9']),big?'Skyscraper':kind==='D'?'Office tower':'Office block')}
      for(let k=0;k<10;k++){const px=x+R(-15,15),pz=z+R(-15,15);if(!free(px,pz))continue;const q=r();q<.45?human(px,pz,walk(px,pz,r()<.5,3)):q<.65?pigeon(px,pz):q<.75?planter(px,pz):q<.85?lib('bench',px,pz,ri(4)*PI/2):q<.92?pretzelCart(px,pz):lib('tree',px,pz,.6)}
      edgeLife(x,z,1.2)}
    function parkCell(i,j,x,z){
      for(let k=0;k<12;k++){const px=x+R(-16,16),pz=z+R(-16,16);if(free(px,pz))lib('tree',px,pz,R(.8,1.25))}
      parkLife(x,z,30,16);edgeLife(x,z,.6)}
    function lotCell(i,j,x,z){ // sports complex parking lots with tailgaters
      for(let rr=-2;rr<=2;rr++)for(let c=0;c<11;c++){if(r()<.45)continue;const px=x-15+c*3,pz=z+rr*7.5;if(free(px,pz))lib('car',px,pz,0)}
      for(let k=0;k<4;k++){const px=x+R(-15,15),pz=z+R(-16,16);if(!free(px,pz))continue;
        TH('Tailgate tent',1.5,2.6,'tent'+(k%2),()=>[...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,c])=>b('#ddd',.06,2.2,.06,a*1.2,1.1,c*1.2)),b(k%2?GREEN:'#a5acaf',2.6,.3,2.6,0,2.3,0),P('roof',k%2?GREEN:'#a5acaf',3.6,.5,3.6,0,2.6,0,PI/4)],px,pz,{ry:0});
        TH('Grill',.4,1,'grill',()=>[b('#222',.2,.6,.2,0,.3,0),P('sph','#1a1a1a',.7,.5,.5,0,.85,0),P('sph','#ff8a2e',.3,.1,.3,0,1.05,0)],px+2,pz+1.5);
        TH('Cornhole board',.4,.5,'corn',()=>[b(GREEN,.6,.08,1.2,0,.25,0,0,.3),b('#222',.15,.1,.15,0,.33,-.3)],px-2.5,pz+2,{ry:R(0,6)});
        for(let q=0;q<5;q++)fan(px+R(-3,3),pz+R(-3,3),null)}
      if(r()<.6)lib('lamp',x+R(-10,10),z+R(-10,10),0);edgeLife(x,z,.8)}
    function lakeCell(i,j,x,z){for(let k=0;k<4;k++){const a=r()*6.3,d=R(2,9);lib('boat',x+cos(a)*d,z+sin(a)*d)}
      for(let k=0;k<12;k++){const a=r()*6.3,d=R(15,17);lib('tree',x+cos(a)*d,z+sin(a)*d,R(.7,1))}for(let k=0;k<8;k++){const a=r()*6.3;human(x+cos(a)*16,z+sin(a)*16,null)}}
    function refineryCell(i,j,x,z){for(const [dx,dz] of[[-8,-8],[8,-8],[-8,8],[8,8]])TH('Oil tank',4.5,7,'tank',()=>[cyl('#dcdcd6',9,6,0,3,0),cyl('#c8c8c2',9.2,.3,0,6.1,0),b('#b0b0aa',.3,6,.3,4.5,3,0,0,0,.3)],x+dx,z+dz,{ry:0});
      TH('Refinery stack',.8,22,'stack',()=>[cyl('#9a9a94',1,20,0,10,0),P('cone','#ff8a2e',.8,1.6,.8,0,20.8,0)],x,z,{ry:0});edgeLife(x,z,.4)}
    function edgeLife(x,z,dens){
      for(let e=0;e<4;e++){const horiz=e<2,off=(e%2?1:-1)*18,face=horiz?(off>0?0:PI):(off>0?PI/2:-PI/2);
        const at=(t,o)=>horiz?[x+t,z+(o==null?off:o)]:[x+(o==null?off:o),z+t];const put=(fn,t,o)=>{const p=at(t,o);if(free(p[0],p[1]))fn(p[0],p[1])};
        if(r()<.55)put((a,c)=>lib('lamp',a,c,face),R(-14,14));
        if(r()<.75*dens)put((a,c)=>human(a,c,walk(a,c,horiz,R(4,9))),R(-12,12));
        if(r()<.3*dens)put((a,c)=>human(a,c,null),R(-15,15));
        if(r()<.2)put((a,c)=>lib('hydrant',a,c),R(-15,15));
        if(r()<.12)put((a,c)=>newsbox(a,c,face),R(-15,15));
        if(r()<.12)put((a,c)=>bigbelly(a,c,face),R(-15,15));
        if(r()<.12)put((a,c)=>scooter(a,c,R(0,6)),R(-15,15));
        if(r()<.22*dens){const t=R(-14,14);for(let q=0;q<3+ri(2);q++)put(pigeon,t+R(-1.5,1.5),off+R(-1,1))}
        if(r()<.28)put((a,c)=>lib('tree',a,c,R(.45,.6)),R(-13,13),off*17.4/18);
        if(r()<.1)put((a,c)=>lib('car',a,c,horiz?PI/2:0),R(-12,12),off*20.4/18);
        if(r()<.02)put((a,c)=>indego(a,c,horiz?0:PI/2),R(-10,10));
        if(r()<.025)put((a,c)=>lib('busStop',a,c,face+PI),R(-10,10));
        if(r()<.05)put(pretzelCart,R(-12,12));}
      if(r()<.3){const p=[x-18.4,z-18.4];if(free(p[0],p[1]))lib('tlight',p[0],p[1],PI*.75)}}
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const t=MAP[j][i],[x,z]=cell(i,j);if(t==='W')continue;
      if(SPECIAL.has(i+','+j)){edgeLife(x,z,1);continue}
      if(t==='R')rowsCell(i,j,x,z);else if(t==='D'&&j>=24)lotCell(i,j,x,z);else if(t==='D'||t==='O')towersCell(i,j,x,z,t);
      else if(t==='P')parkCell(i,j,x,z);else if(t==='L')lakeCell(i,j,x,z);else if(t==='B')refineryCell(i,j,x,z);else edgeLife(x,z,1)}
    // ---------- Philadelphia Zoo, Memorial Hall, Shofuso (West Fairmount Park) ----------
    {const animal=(name,s,h,key,parts,x,z)=>TH(name,s,h,key,parts,x,z,{mv:walk(x,z,r()<.5,R(1,3))});
      const giraffe=()=>[b('#e0b060',1,1.1,2.2,0,2.7,0),...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,c])=>b('#e0b060',.2,2.2,.2,a*.35,1.1,c*.85)),b('#e0b060',.35,2.6,.35,0,4.1,1,0,.35),b('#e0b060',.35,.4,.8,0,5.4,1.6),b('#8a5a2a',1.02,.4,.5,0,2.9,.4),b('#8a5a2a',1.02,.3,.4,0,2.5,-.6),b('#8a5a2a',.37,.4,.37,0,4.2,1.05,0,.35)];
      const elephant=()=>[P('sph','#8e8a86',2.4,2.2,3.6,0,2.1,0),...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,c])=>cyl('#8e8a86',.7,1.4,a*.7,.7,c*1.1)),P('sph','#8e8a86',1.4,1.4,1.4,0,2.7,1.9),b('#8e8a86',.1,1.2,1,-.8,2.7,1.6),b('#8e8a86',.1,1.2,1,.8,2.7,1.6),cyl('#8e8a86',.35,1.7,0,1.6,2.55),b('#f4f1ea',.1,.1,.7,-.3,2.1,2.4,0,.4),b('#f4f1ea',.1,.1,.7,.3,2.1,2.4,0,.4)];
      const zebra=()=>{const ps=[b('#f4f4f4',.7,.8,1.8,0,1.3,0),...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,c])=>b('#f4f4f4',.15,1,.15,a*.25,.5,c*.7)),b('#f4f4f4',.3,.9,.3,0,1.9,.9,0,.5),b('#f4f4f4',.3,.3,.6,0,2.3,1.2)];for(let k=0;k<5;k++)ps.push(b('#1a1a1a',.72,.82,.12,0,1.3,-.7+k*.35));return ps};
      const lion=()=>[b('#c9a060',.6,.6,1.4,0,.8,0),...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,c])=>b('#c9a060',.15,.5,.15,a*.2,.25,c*.5)),P('sph','#7a4a22',.9,.9,.7,0,1.1,.7),P('sph','#c9a060',.45,.45,.45,0,1.1,.95),b('#c9a060',.06,.06,.8,0,.9,-1,0,.4)];
      const flamingo=()=>[P('sph','#f28fa8',.4,.35,.6,0,.9,0),b('#f28fa8',.06,.5,.06,0,1.3,.2),P('sph','#f28fa8',.15,.15,.2,0,1.55,.25),b('#d86a8a',.03,.75,.03,0,.38,0)];
      let k=0;for(const [i,j] of[[5,4],[6,4],[5,5],[6,5]]){const [x,z]=cell(i,j);k++;
        for(let n=0;n<8;n++)lib('tree',x+R(-16,16),z+R(-16,16),R(.8,1.2));
        if(k===1)for(let n=0;n<2;n++)animal('Elephant',2.6,3.4,'eleph',elephant,x+R(-8,8),z+R(-8,8));
        if(k===2){for(let n=0;n<3;n++)animal('Giraffe',1.6,5.8,'giraffe',giraffe,x+R(-8,8),z+R(-8,8));TH('Zoo Balloon',2,15,'zballoon',()=>[b('#7a5a3a',2,1,2,0,.5,0),cyl('#333',.06,9,0,5,0),P('sph','#f2c14e',7,7.5,7,0,12.5,0),P('sph','#2e6fbf',7.05,1.4,7.05,0,12.5,0),b('#7a5a3a',1.6,1.2,1.6,0,8.4,0)],x+9,z-9,{ry:0})}
        if(k===3){for(let n=0;n<4;n++)animal('Zebra',1.2,2.4,'zebra',zebra,x+R(-9,9),z+R(-9,9));for(let n=0;n<2;n++)animal('Lion',1,1.6,'lion',lion,x+R(-8,8),z+R(-8,8))}
        if(k===4){for(let n=0;n<10;n++)TH('Flamingo',.3,1.7,'flamingo',flamingo,x+R(-6,6),z+R(-6,6));TH('Zoo gate',4,7,'zgate',()=>[b('#9a4a33',3,5,3,-5,2.5,0),b('#9a4a33',3,5,3,5,2.5,0),P('roof','#3f6b4a',3.6,2.4,3.6,-5,6.2,0,PI/4),P('roof','#3f6b4a',3.6,2.4,3.6,5,6.2,0,PI/4),b('#2e6b46',7,1.2,.3,0,5,0),b('#f2c14e',5,.6,.32,0,5,0)],x+8,z+15,{ry:0})}
        for(let n=0;n<14;n++)human(x+R(-15,15),z+R(-15,15),walk(x+R(-10,10),z+R(-10,10),r()<.5,R(2,6)))}}
    {const [x,z]=cell(2,3);TH('Memorial Hall',10,26,'memhall',()=>{const ps=[b('#d8d0bc',30,10,16,0,5,0),b('#cfc6b3',30.4,1,16.4,0,10.3,0),cyl('#d8d0bc',8,6,0,13.5,0),P('sph','#8aa59a',8,9,8,0,17,0),cyl('#d8d0bc',1.6,2,0,21.5,0),b('#6b5a3a',.6,2,.6,0,23.5,0)];
      for(const s of[-1,1])ps.push(b('#d8d0bc',6,13,6,s*13,6.5,0),P('roof','#8aa59a',6,3,6,s*13,14.5,0,PI/4));for(let k=0;k<6;k++)ps.push(cyl('#f0ebe0',.8,8,-5+k*2,4,8.5));return ps},x,z,{ry:0});exC(x,z,18)}
    {const [x,z]=cell(1,5);TH('Shofuso Japanese House',3,4,'shofuso',()=>[b('#c9b08a',6,2.4,5,0,1.2,0),P('roof','#4a4440',6.4,1.6,5.4,0,3.1,0,PI/4),b('#3d8fb5',5,.1,3,0,.05,5),b('#7a5a3a',.3,.6,3,2.6,.3,5)],x,z,{ry:0});parkLife(x,z,20,14)}
    {const [x,z]=cell(25,7);TH('Penn Treaty monument',.8,4.5,'treaty',()=>[b('#cfc6b3',1.4,.6,1.4,0,.3,0),b('#e2dccd',.8,3.6,.8,0,2.4,0),P('roof','#e2dccd',.9,.6,.9,0,4.5,0,PI/4)],x,z,{ry:0})}
    // ---------- South Philly sports complex: arena, football stadium, ballpark ----------
    {const [ax,az]=cell(13,25);TH('Arena',20,15,'arena',()=>[b('#5f6b78',32,12,26,0,6,0),b('#9fb4c8',32.2,3,26.2,0,9,0),b('#8a9198',30,1.5,24,0,12.75,0),b('#f74902',10,2.2,.2,0,9.5,13.15),b('#006bb6',10,2.2,.2,0,9.5,-13.15),b('#3f4a55',8,3,.2,0,1.5,13.1)],ax,az,{ry:0});exC(ax,az,19)}
    {const [fx,fz]=cell(16,25);TH('Football stadium',22,15,'linc2',()=>{
        // the Linc: rounded bowl in midnight green and silver, tall sideline decks under curved wing roofs, low end zones with big video boards
        const hx=12.5,hz=6,ps=[b('#2c6b35',2*hx+1,.1,2*hz+1,0,.05,0)];
        for(let k=0;k<10;k++)ps.push(b(k%2?'#3d8c3f':'#46993f',2,.14,10.6,-9+k*2,.07,0));
        for(const sx of[-1,1])ps.push(b(GREEN,2,.15,10.6,sx*11,.075,0),b('#f4f4f4',.12,.17,10.6,sx*10,.09,0));
        for(let k=1;k<10;k++)ps.push(b('#f4f4f4',.1,.16,10.6,-10+k*2,.085,0));
        for(const sz of[-1,1])ps.push(b('#f4f4f4',24,.16,.12,0,.085,sz*5.3));
        ps.push(cyl(GREEN,2.4,.17,0,.09,0),cyl('#f4f4f4',1.7,.18,0,.095,0),cyl(GREEN,1.4,.19,0,.1,0));
        for(const sx of[-1,1])ps.push(b('#ffd200',.12,2.4,.12,sx*12.2,1.2,0),b('#ffd200',.1,.1,2.2,sx*12.2,2.4,0),b('#ffd200',.1,1.4,.1,sx*12.2,3.1,1.1),b('#ffd200',.1,1.4,.1,sx*12.2,3.1,-1.1));
        const seat=['#0b5a63','#0e6b75','#0b5a63','#a5acaf','#0e6b75','#0b5a63'];
        const ring=(o,h,c,ends,corner)=>{ // a stepped seating row o units outside the field, h tall
          for(const sz of[-1,1])ps.push(b(c,2*hx,h,1.05,0,h/2,sz*(hz+o)));
          if(ends)for(const sx of[-1,1])ps.push(b(c,1.05,h,2*hz,sx*(hx+o),h/2,0));
          if(corner)for(const sx of[-1,1])for(const sz of[-1,1])for(let k=0;k<4;k++){const t=(k+.5)/4*PI/2;
            ps.push(b(c,o*PI/8*1.15+.35,h,1.05,sx*(hx+o*sin(t)),h/2,sz*(hz+o*cos(t)),Math.atan2(sz*sin(t),sx*cos(t))))}};
        for(let i=0;i<6;i++)ring(i+.7,.5+i*.75,seat[i],true,true);
        ring(6.6,5.6,'#c3c9cd',true,true); // concourse band
        for(let i=0;i<3;i++)ring(7.4+i,6.6+i*1.4,i===1?'#0e6b75':'#0b5a63',false,true);
        for(const sz of[-1,1]){ps.push(b('#d9dee2',2*hx+4,3.4,.4,0,9.4,sz*(hz+10.1)),b(GREEN,2*hx+4,.8,.42,0,8,sz*(hz+10.1)));
          for(let k=0;k<12;k++){const x0=-15+k*2.5+1.25,y=12.6+Math.pow(x0/15,2)*3.2,sl=2*3.2*x0/225;ps.push(b('#eef1f3',2.7,.35,5.2,x0,y,sz*(hz+7.6),0,0,Math.atan(sl)))}
          for(const x0 of[-14,-5,5,14])ps.push(b('#9aa3a8',.4,12.5+Math.pow(x0/15,2)*3.2,.4,x0,(12.5+Math.pow(x0/15,2)*3.2)/2,sz*(hz+10.2)))}
        for(const sx of[-1,1]){ps.push(b('#3a3f44',.6,9,.6,sx*(hx+6),4.5,-3.5),b('#3a3f44',.6,9,.6,sx*(hx+6),4.5,3.5),b('#1d1d1f',.8,4.2,10,sx*(hx+6),10.5,0),b('#1f7fb8',.82,3.4,9,sx*(hx+5.95),10.5,0),b('#2fd0ff',.84,.8,9,sx*(hx+5.93),9.3,0),b(GREEN,.84,.6,10,sx*(hx+5.93),12.4,0))}
        for(const sx of[-1,1])for(const sz of[-1,1])ps.push(b('#9aa3a8',.35,14,.35,sx*(hx+5),7,sz*(hz+7)),b('#fff6c8',1.6,1,.3,sx*(hx+5),14.3,sz*(hz+7)));
        return ps},fx,fz,{ry:0});exC(fx,fz,20)}
    {const [bx,bz]=cell(19,25);TH('Ballpark',20,18,'cbp',()=>{const ps=[b('#3f8a3c',30,.1,30,0,.05,0),b('#b98a5a',10,.12,10,-5,.08,5,PI/4),b('#3f8a3c',6.4,.14,6.4,-5,.1,5,PI/4),cyl('#b98a5a',1.4,.3,-5,.15,5)];
        for(const [x,z] of[[-10,10],[-5,10.5],[0,5],[-5,0],[-10.5,5]])ps.push(b('#f4f4f4',.5,.2,.5,x,.2,z));
        for(let k=0;k<32;k++){const a=k/32*2*PI,da=Math.abs(((a-3*PI/4)+3*PI)%(2*PI)-PI);
          if(da<.9)ps.push(b('#2e6b46',4.2,2.5,2,sin(a)*18,1.25,cos(a)*18,a));
          else for(const [f,h,c] of[[.8,3,'#1f4e9c'],[.9,6,'#1f4e9c'],[1,9,'#9a3f2c']])ps.push(b(c,4*f,h,2,sin(a)*19*f,h/2,cos(a)*19*f,a))}
        const [lx,lz]=[sin(3*PI/4)*16,cos(3*PI/4)*16];ps.push(cyl('#3a3f48',.6,12,lx,6,lz),P('cone','#e8c050',3,3.6,3,lx,14,lz),b('#3a3f48',.5,.6,.5,lx,15.9,lz));
        for(const a of[PI/4,5*PI/4+.5,5*PI/4-.5,7*PI/4])ps.push(cyl('#5a6068',.6,18,sin(a)*20,9,cos(a)*20),b('#f4f2e0',3,1.6,.6,sin(a)*20,18.5,cos(a)*20,a));return ps},bx,bz,{ry:0});exC(bx,bz,20)}
    for(let k=0;k<6;k++){const a=k/6*2*PI,[fx,fz]=cell(16,25);TH('Stadium light',.8,30,'slight',()=>[cyl('#5a6068',.8,28,0,14,0),b('#f4f2e0',4,2,.8,0,28.5,0)],fx+sin(a)*21.5,fz+cos(a)*20.5,{ry:a})}
    // ---------- Navy Yard ships ----------
    for(const [j,big] of[[24,0],[25,1],[27,0]]){const z=cell(26,j)[1];
      if(big)TH('Mothballed aircraft carrier',14,13,'carrier',()=>[b('#6f767e',9,6,40,0,3,0),b('#5f666e',13,.8,42,1.5,6.4,0),b('#7d848c',2.5,5,6,5.5,9.5,4),b('#5a6068',.4,4,.4,5.5,14,4),b('#f4f4f4',.3,.05,30,1.5,6.82,0)],650,z,{ry:0});
      else TH('Navy ship',10,13,'navy',()=>[b('#7d848c',5,3.5,26,0,1.75,0),P('cone','#7d848c',5,5,3.5,0,1.75,15.5,0,PI/2,0),b('#8a9198',3.4,3.5,8,0,5.25,-1),b('#8a9198',2,2.5,3,0,8.25,-1),cyl('#5a6068',.3,6,0,12,-1),b('#5a6068',.4,.4,3,0,4,8),b('#5a6068',2.6,.2,.2,0,11,-1)],600,z,{ry:0})}
    // Parkway flags from City Hall to the Art Museum
    {const dx=A1[0]-A0[0],dz=A1[1]-A0[1],len=hyp(dx,dz),ux=dx/len,uz=dz/len,nx=-uz,nz=ux;let v=0;
      for(let t=14;t<len-18;t+=6.5)for(const s of[-1,1]){const px=A0[0]+ux*t+nx*s*8.6,pz=A0[1]+uz*t+nz*s*8.6;if(EX.some(f=>f(px,pz)))continue;flag(px,pz,v++%6);
        const tx=A0[0]+ux*(t+3)+nx*s*11,tz=A0[1]+uz*(t+3)+nz*s*11;if(!EX.some(f=>f(tx,tz)))lib('tree',tx,tz,.75)}}
    // City Hall plaza life
    {const [x,z]=C(14,13);for(let k=0;k<40;k++){const sx=r()<.5?-1:1,sz=r()<.5?-1:1,px=x+sx*R(17,19),pz=z+sz*R(14,19);const q=r();q<.5?human(px,pz,walk(px,pz,r()<.5,2)):q<.8?pigeon(px,pz):pretzel(px,pz)}
      pretzelCart(x-18,z+18);pretzelCart(x+18,z-18);waterIce(x+18,z+18,0)}
    // Mummers parade on Broad Street, south of City Hall
    {const xb=SL+SP*14;for(let k=0;k<24;k++){const zz=cell(14,15)[1]+k*14;const px=xb+(k%2?1.5:-1.5);mummer(px,zz,{k:'w',bx:px,bz:zz,ax:false,r:3,sp:.35,ph:k*.4})}
      for(let k=0;k<30;k++){const zz=cell(14,15)[1]+R(-10,250),px=xb+(r()<.5?-1:1)*R(5.5,7);human(px,zz,null)}}

    // tiny food around every level start so the first seconds are never empty
    for(const L of LEVELS){const {x,z}=L.start;for(let k=0;k<26;k++){const a=r()*6.3,d=R(3.2,11),px=x+cos(a)*d,pz=z+sin(a)*d,q=r();q<.35?pigeon(px,pz):q<.6?human(px,pz,null):q<.75?pretzel(px,pz):q<.85?squirrel(px,pz):q<.93?cat(px,pz):newsbox(px,pz,r()*6)}}
    // ================= traffic =================
    // north-south streets: straight lines that wrap (they never cross a river). East-west streets would cross the rivers,
    // so their vehicles shuttle back and forth on land; only streets with a Schuylkill bridge span both banks.
    const veh=(x,z,ry,mv,kind)=>{const q=r();if(kind==='i95')return q<.4?lib('truck',x,z,ry,mv):q<.6?lib('van',x,z,ry,mv):lib('car',x,z,ry,mv);
      return q<.14?septa(x,z,ry,mv):q<.3?taxi(x,z,ry,mv):q<.38?lib('van',x,z,ry,mv):lib('car',x,z,ry,mv)};
    const noNS=new Set([9,10,24]);
    for(let k=0;k<=26;k++){if(noNS.has(k))continue;const x=SL+SP*k,n=k===14?6:k===25?10:k===26?3:3;
      for(let q=0;q<n;q++){const dir=r()<.5?1:-1,lane=x-dir*2.5,z=R(-668,678);veh(lane,z,dir>0?0:PI,{k:'c',ax:'z',dir,sp:k===25?R(9,13):R(5,9)},k===25?'i95':'')}}
    for(const k of[2,4,6,9,13,15,17,19,21,23,25,26]){const z=SL+SP*k,br=!!BRIDGES[k];
      for(let q=0;q<5;q++){let lo,hi;if(br){lo=-660;hi=565}else if(r()<.3){lo=-660;hi=-342}else{lo=-272;hi=565}
        const bx=R(lo+12,hi-12),rr=Math.max(8,Math.min(R(30,140),bx-lo,hi-bx)),lane=z+(r()<.5?1:-1)*2.5;
        veh(bx,lane,PI/2,{k:'w',bx,bz:lane,ax:true,r:rr,sp:R(4,8)/rr,ph:r()*6.3},'')}}
    {const z=SL+SP*4;for(let q=0;q<3;q++){const bx=R(-200,420),rr=R(40,100),lane=z+(q%2?2.5:-2.5);trolley(bx,lane,PI/2,{k:'w',bx,bz:lane,ax:true,r:rr,sp:3/rr,ph:r()*6.3})}}
    {const x=SL+SP*25;for(let k=0;k<18;k++)TH('Jersey barrier',.8,1,'jersey',()=>[b('#c9c4ba',.6,.9,4,0,.45,0)],x,-650+k*76,{ry:0})}
  }
};
})();
