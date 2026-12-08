/* Football at the Linc: a play-calling football mini game inside Sinkhole City.
   Play one phone against the computer, or two phones against each other over the same free
   MQTT relay the hole game uses. Each side gets 5 drives from its own 25; most points wins. */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const PI=Math.PI;

// ---------- teams: abbr, city, name, jersey, trim, helmet, pants ----------
const TEAMS=[
['ARI','Arizona','Cardinals','#97233F','#000000','#F2F2F2','#FFFFFF'],['ATL','Atlanta','Falcons','#A71930','#000000','#101010','#FFFFFF'],
['BAL','Baltimore','Ravens','#241773','#9E7C0C','#101010','#FFFFFF'],['BUF','Buffalo','Bills','#00338D','#C60C30','#F2F2F2','#FFFFFF'],
['CAR','Carolina','Panthers','#0085CA','#101820','#A5ACAF','#A5ACAF'],['CHI','Chicago','Bears','#0B162A','#C83803','#0B162A','#FFFFFF'],
['CIN','Cincinnati','Bengals','#FB4F14','#000000','#FB4F14','#101010'],['CLE','Cleveland','Browns','#311D00','#FF3C00','#FF3C00','#FFFFFF'],
['DAL','Dallas','Cowboys','#003594','#869397','#A5ACAF','#A5ACAF'],['DEN','Denver','Broncos','#FB4F14','#002244','#002244','#FFFFFF'],
['DET','Detroit','Lions','#0076B6','#B0B7BC','#B0B7BC','#B0B7BC'],['GB','Green Bay','Packers','#203731','#FFB612','#FFB612','#FFB612'],
['HOU','Houston','Texans','#03202F','#A71930','#03202F','#FFFFFF'],['IND','Indianapolis','Colts','#002C5F','#A2AAAD','#F2F2F2','#FFFFFF'],
['JAX','Jacksonville','Jaguars','#006778','#D7A22A','#101820','#FFFFFF'],['KC','Kansas City','Chiefs','#E31837','#FFB81C','#E31837','#FFFFFF'],
['LV','Las Vegas','Raiders','#000000','#A5ACAF','#A5ACAF','#A5ACAF'],['LAC','Los Angeles','Chargers','#0080C6','#FFC20E','#F2F2F2','#FFFFFF'],
['LAR','Los Angeles','Rams','#003594','#FFA300','#003594','#FFD100'],['MIA','Miami','Dolphins','#008E97','#FC4C02','#F2F2F2','#FFFFFF'],
['MIN','Minnesota','Vikings','#4F2683','#FFC62F','#4F2683','#FFFFFF'],['NE','New England','Patriots','#002244','#C60C30','#B0B7BC','#B0B7BC'],
['NO','New Orleans','Saints','#101820','#D3BC8D','#D3BC8D','#D3BC8D'],['NYG','New York','Giants','#0B2265','#A71930','#0B2265','#A5ACAF'],
['NYJ','New York','Jets','#125740','#FFFFFF','#125740','#FFFFFF'],['PHI','Philadelphia','Eagles','#004C54','#A5ACAF','#004C54','#FFFFFF'],
['PIT','Pittsburgh','Steelers','#101820','#FFB612','#101820','#FFB612'],['SF','San Francisco','49ers','#AA0000','#B3995D','#B3995D','#B3995D'],
['SEA','Seattle','Seahawks','#002244','#69BE28','#002244','#A5ACAF'],['TB','Tampa Bay','Buccaneers','#D50A0A','#34302B','#34302B','#FFFFFF'],
['TEN','Tennessee','Titans','#0C2340','#4B92DB','#0C2340','#FFFFFF'],['WAS','Washington','Commanders','#5A1414','#FFB612','#5A1414','#FFB612']];
const TM=id=>TEAMS.find(t=>t[0]===id)||TEAMS[25];

// ---------- the playbook ----------
const OPL={
  in:{n:'Inside run',d:'Hand off up the middle',k:'run'},
  out:{n:'Outside sweep',d:'Hand off to the edge',k:'run'},
  quick:{n:'Quick pass',d:'Slants and outs, throw fast',k:'pass',pick:1},
  pa:{n:'Play action',d:'Fake the run, throw mid-range',k:'pass',pick:1},
  deep:{n:'Deep bomb',d:'Everybody goes long',k:'pass',pick:1},
  screen:{n:'RB screen',d:'Dump it to the back, burns blitzes',k:'pass'},
  fg:{n:'Field goal',d:'',k:'kick'},
  punt:{n:'Punt',d:'End the drive, no points',k:'kick'},
  xp:{n:'Kick extra point',d:'Almost automatic, 1 pt',k:'kick'}};
const DPL={stuff:{n:'Run stuff',d:'Load the box'},blitz:{n:'All-out blitz',d:'Get to the QB'},man:{n:'Man to man',d:'Lock up receivers'},
  zone:{n:'Cover 2 zone',d:'Keep it in front'},prevent:{n:'Prevent',d:'Nothing gets deep'},zblitz:{n:'Zone blitz',d:'Pressure plus cover'}};
const RCV={X:{n:'Left wideout',d:'Deep threat'},Z:{n:'Right wideout',d:'Deep threat'},S:{n:'Slot receiver',d:'Quick and shifty'},TE:{n:'Tight end',d:'Sure hands'},RB:{n:'Running back',d:'Safety valve'}};
const RCV_SHORT={X:'Left WR',Z:'Right WR',S:'Slot',TE:'TE',RB:'RB'};
const BASE={in:{m:4.3,sd:2.8,big:.05,fum:.012},out:{m:4.6,sd:4.5,big:.09,fum:.015,loss:.12},
  quick:{c:.76,air:5.5,asd:2,yac:3.5,ysd:3,i:.02,s:.03,big:.05},pa:{c:.6,air:13,asd:4,yac:3.5,ysd:3,i:.035,s:.06,big:.09},
  deep:{c:.4,air:27,asd:7,yac:4,ysd:4,i:.06,s:.08,big:.15},screen:{c:.86,air:-2,asd:1,yac:6,ysd:6,i:.01,s:.01,big:.07}};
// how each defense changes each offensive call: m = yards multiplier, c = catch chance, s = sack, i = interception, b = big play
const MOD={
  stuff:{in:{m:.35,b:-.03},out:{m:.55,b:-.03},quick:{c:.04},pa:{c:.14,b:.08},deep:{c:.08,b:.06},screen:{m:1.1}},
  blitz:{in:{m:.75,b:.06},out:{m:.9,b:.08},quick:{c:.02,s:.03,m:1.1},pa:{s:.16,c:-.05},deep:{s:.18,c:.05,b:.1},screen:{m:1.9,c:.05,b:.15}},
  man:{in:{m:1.1},out:{m:1.15},quick:{c:-.1},pa:{c:-.06},deep:{c:-.04,i:.01},screen:{m:.9}},
  zone:{in:{m:1.15},out:{m:.9},quick:{c:.02,m:.75},pa:{c:-.08,i:.02},deep:{c:-.14,i:.03},screen:{m:.8}},
  prevent:{in:{m:1.4},out:{m:1.35},quick:{c:.1,m:1.3},pa:{c:-.05},deep:{c:-.24,i:.05,b:-.1},screen:{m:1.3}},
  zblitz:{in:{m:.85},out:{m:.8},quick:{c:-.08,i:.03},pa:{s:.08,c:-.03},deep:{s:.1,c:-.06},screen:{m:1.3,b:.05}}};
const TRAIT={X:{deep:{c:.06,air:3},quick:{c:-.04}},S:{quick:{c:.06,yac:1.5}},TE:{all:{i:-.015},pa:{c:.05},deep:{c:-.1}},RB:{deep:{c:-.2},quick:{c:.03},all:{yac:1}}};
const DRIVES=5,DRIVE_SEC=360;
const fgP=d=>d<=33?.97:d<=40?.92:d<=45?.85:d<=50?.74:d<=55?.58:d<=60?.36:d<=62?.2:0;
function gauss(r){let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*PI*r())}
function rng(a){a=a>>>0||1;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const other=s=>s==='h'?'g':'h';

function outcome(p,dc,dbl,tgt){
  const r=Math.random,B=BASE[p],M=(MOD[dc]||{})[p]||{};let m=M.m||1,big=(B.big||0)+(M.b||0);
  if(OPL[p].k==='run'){if(dbl==='RB')m*=.7;
    if(r()<B.fum)return{kind:'fum',yards:Math.round(clamp(1+2*gauss(r),-2,4))};
    let y=B.m*m+B.sd*gauss(r);if(B.loss&&r()<B.loss)y=-1-r()*3;if(r()<big)y+=15+r()*45;return{kind:'run',yards:Math.round(y)}}
  const tg=p==='screen'?'RB':(tgt||'X'),T=TRAIT[tg]||{},t1=T[p]||{},ta=T.all||{};
  let c=B.c+(M.c||0)+(t1.c||0),s=B.s+(M.s||0),i=B.i+(M.i||0)+(ta.i||0);const air=B.air+(t1.air||0),yac=B.yac+(t1.yac||0)+(ta.yac||0);
  if(dbl&&dbl!=='none'){if(dbl===tg){c-=.25;i+=.05}else c+=.05}
  c=clamp(c,.05,.95);s=clamp(s,0,.5);i=clamp(i,0,.3);
  if(r()<s)return{kind:'sack',yards:-(4+Math.floor(r()*6)),tgt:tg};
  const a=Math.max(-3,Math.round(air+B.asd*gauss(r)));
  if(r()<i)return{kind:'int',air:Math.max(a,4),ret:Math.floor(r()*25),six:r()<.12,tgt:tg};
  if(r()<c){let y=a+Math.max(-1,yac+B.ysd*gauss(r));if(y>0)y*=m;if(r()<big)y+=20+r()*50;y=Math.round(y);return{kind:'pass',air:Math.min(a,Math.max(y,-3)),yards:y,tgt:tg}}
  return{kind:'inc',air:Math.max(a,2),yards:0,tgt:tg}}

// ---------- game state (the host, or this phone vs the computer, owns it) ----------
let G=null,me='h',solo=true,CALLS={h:null,g:null},timers=[],TS=1;
const later=(f,ms)=>{const id=setTimeout(f,ms/TS);timers.push(id);return id};
function clearTimers(){for(const t of timers)clearTimeout(t);timers=[]}
function newState(prev){return{ver:0,n:0,phase:'teams',teams:prev?{...prev.teams}:{h:null,g:null},home:null,first:null,off:null,score:{h:0,g:0},
  drives:{h:0,g:0},ballOn:25,down:1,togo:10,pat:false,clock:3600,ot:false,ev:null,note:'',ready:{h:false,g:false},
  stats:{h:{yds:0,td:0,to:0},g:{yds:0,td:0,to:0}},game:prev?prev.game+1:0,lastHome:prev?prev.home:null}}
function snap(){return{score:{...G.score},down:G.down,togo:G.togo,ballOn:G.ballOn,clock:G.clock,off:G.off,pat:G.pat,ot:G.ot,drives:{...G.drives}}}
function push(){G.ver++;if(!solo){send({t:'g',G});const v=G.ver;for(const ms of[120,350,800])setTimeout(()=>{if(G&&G.ver===v&&NET.conn)send({t:'g',G})},ms)}render()}   // QoS 0: repeat state changes a few times
function setTeam(side,id){if(!G||G.phase!=='teams'||!TM(id))return;if(G.teams[other(side)]===id)return;G.teams[side]=id;
  if(G.teams.h&&G.teams.g)startToss();else push()}
function startToss(){G.phase='toss';G.home=G.lastHome?other(G.lastHome):(Math.random()<.5?'h':'g');G.first=Math.random()<.5?'h':'g';G.off=G.first;G.n++;push();later(beginDrive,4200)}
function driveFloor(){const d=G.drives.h+G.drives.g;return G.ot?0:Math.max(0,3600-DRIVE_SEC*(d+1))}
function beginDrive(){G.ballOn=25;G.down=1;G.togo=10;G.pat=false;G.phase='call';G.ev=null;CALLS={h:null,g:null};G.ready={h:false,g:false};
  const d=G.drives.h+G.drives.g;G.note=d===0?'Kickoff! '+TM(G.teams[G.off])[2]+' ball':d===DRIVES&&!G.ot?'Second half':G.ot&&G.drives[G.off]===G.drives[other(G.off)]?'Overtime!':'';
  G.n++;push();cpuCall()}
function cpuCall(){if(!solo||G.phase!=='call')return;const n=G.n;later(()=>{if(G.phase==='call'&&G.n===n)onCall('g',cpuPick(G.off==='g'))},700+Math.random()*900)}
function cpuPick(off){const r=Math.random;
  if(off){if(G.pat)return{p:r()<.82?'xp':['in','quick','pa'][Math.floor(r()*3)],t:['S','TE','X'][Math.floor(r()*3)]};
    const dist=117-G.ballOn;
    if(G.down===4){const behind=G.score.g<G.score.h;if(G.togo>2&&dist<=52&&!(behind&&G.score.h-G.score.g>3&&G.drives.g>=DRIVES-1))return{p:'fg'};
      if(G.togo>3&&G.ballOn<45&&!behind)return{p:'punt'}}
    const ps=G.togo>=8?['quick','pa','deep','screen','out','quick']:G.togo<=2?['in','in','out','quick','pa']:['in','out','quick','pa','deep','screen'];
    const p=ps[Math.floor(r()*ps.length)];return{p,t:OPL[p].k==='run'?(r()<.5?'L':'R'):['X','Z','S','TE','RB','X','S'][Math.floor(r()*7)]}}
  const ds=G.togo>=8?['zone','prevent','man','zblitz','blitz']:G.togo<=2?['stuff','stuff','blitz','man']:['stuff','blitz','man','zone','zblitz','prevent'];
  return{p:ds[Math.floor(r()*ds.length)],dbl:r()<.4?['X','Z','S','TE','RB'][Math.floor(r()*5)]:'none'}}
function validCall(side,c){if(!c||typeof c!=='object')return null;const off=side===G.off;
  if(off){const ok=G.pat?['xp','in','out','quick','pa','screen']:['in','out','quick','pa','deep','screen'].concat(G.down===4?['punt'].concat(fgP(117-G.ballOn)>0?['fg']:[]):[]);
    if(!ok.includes(c.p))return null;if(OPL[c.p].k==='run')return{p:c.p,t:c.t==='L'||c.t==='R'?c.t:(Math.random()<.5?'L':'R')};
    if((c.p==='fg'||c.p==='xp')&&typeof c.acc==='number'&&isFinite(c.acc))return{p:c.p,t:'X',acc:clamp(c.acc,0,1)};return{p:c.p,t:RCV[c.t]?c.t:'X'}}
  if(!DPL[c.p])return null;return{p:c.p,dbl:RCV[c.dbl]?c.dbl:'none'}}
function onCall(side,c){if(!G||G.phase!=='call')return;const v=validCall(side,c);if(!v||CALLS[side])return;CALLS[side]=v;G.ready[side]=true;
  if(CALLS.h&&CALLS.g)resolveNow();else push()}
function resolveNow(){const off=G.off,def=other(off),oc=CALLS[off],dc=CALLS[def],pre=snap();
  const ev={o:oc.p,t:oc.t,d:dc.p,dbl:dc.dbl,x0:G.ballOn,seed:(Math.random()*2147483647)|0,yards:0,kind:'',off,pat:G.pat};
  const st=G.stats[off];
  if(oc.p==='fg'||oc.p==='xp'){const dist=oc.p==='xp'?33:117-G.ballOn;let p=fgP(dist);if(dc.p==='blitz'||dc.p==='zblitz')p-=.05;if(typeof oc.acc==='number'&&p>0)p=clamp(p*(.5+.6*oc.acc)+(oc.acc>.9?.1:0),.02,.995);const good=Math.random()<p;
    Object.assign(ev,{kind:oc.p,good,dist,x0:oc.p==='xp'?85:G.ballOn,short:!good&&dist>46&&Math.random()<.5});
    if(good)G.score[off]+=oc.p==='xp'?1:3;ev.text=oc.p==='xp'?(good?'Extra point good':'Extra point no good!'):good?'FIELD GOAL!':'NO GOOD!';
    ev.sub=(oc.p==='fg'?dist+'-yard try':'')+(typeof oc.acc==='number'?(oc.p==='fg'?' · ':'')+(oc.acc>.9?'Perfect strike':oc.acc>.6?'Good contact':'Shanked it'):'');ev.driveEnd=true}
  else if(oc.p==='punt'){Object.assign(ev,{kind:'punt',text:'Punt',sub:'Drive over',driveEnd:true})}
  else{// every scrimmage play is played live by the phone whose team has the ball
    G.live={n:G.n+1,o:oc.p,t:oc.t,d:dc.p,dbl:dc.dbl||'none',x0:G.ballOn,off,pat:G.pat};G.phase='live';G.ev=null;G.n++;push();
    const n=G.n;later(()=>{if(G.phase==='live'&&G.n===n)applyResult({kind:'inc',yards:0})},120000);return}
  finishPlay(ev,pre)}
function finishPlay(ev,pre){
  if(!G.ot&&!pre.pat){const fl=driveFloor(),use=ev.kind==='inc'?6:25+Math.random()*18;G.clock=Math.round(Math.max(fl+3,G.clock-Math.min(use,(G.clock-fl)*.4)))}
  ev.pre=pre;ev.post=snap();ev.dur=ev.live?0:plan(ev).end;G.ev=ev;G.phase='anim';G.live=null;G.n++;push();
  later(afterPlay,ev.live?2700:ev.dur*1000+1700)}
const RES_KINDS=['run','pass','sack','inc','int','fum'];
// the live play is over: the host books the result exactly like a scripted play
function applyResult(r){if(!G||G.phase!=='live'||!G.live||!r||!RES_KINDS.includes(r.kind))return;const lv=G.live,off=lv.off,def=other(off),pre=snap(),st=G.stats[off];
  r={kind:r.kind,yards:Math.round(clamp(+r.yards||0,-100,100)),tgt:RCV[r.tgt]?r.tgt:undefined,six:!!r.six,ret:0,air:0};
  const ev={o:lv.o,t:lv.t,d:lv.d,dbl:lv.dbl,x0:lv.x0,seed:0,yards:0,kind:'',off,pat:lv.pat,live:true};
  book(ev,r,off,def,st,{p:lv.d,dbl:lv.dbl});finishPlay(ev,pre)}
function book(ev,r,off,def,st,dc){Object.assign(ev,r);const room=100-G.ballOn;
  {
    if(r.kind==='int'||r.kind==='fum'){st.to++;ev.driveEnd=true;
      if(r.kind==='int'){ev.air=Math.min(ev.air,room+6);ev.six=r.six&&!G.pat;if(ev.six){G.score[def]+=7;G.stats[def].td++;ev.text='PICK SIX!';ev.sub='Returned all the way'}else{ev.text='INTERCEPTED!';ev.sub=''}}
      else{G.ballOn=clamp(G.ballOn+r.yards,1,99);ev.text='FUMBLE!';ev.sub='Defense recovers'}}
    else if(G.pat){const ok=r.yards>=room&&(r.kind==='run'||r.kind==='pass');if(ok){ev.yards=room;G.score[off]+=2}ev.text=ok?'TWO-POINT GOOD!':'Two-point try fails';ev.td2=ok;ev.driveEnd=true}
    else if(G.ballOn+r.yards>=100){ev.yards=room;if(r.kind==='pass')ev.air=Math.min(ev.air,room+4);G.score[off]+=6;st.td++;st.yds+=room;ev.td=true;ev.text='TOUCHDOWN!';G.pat=true;G.ballOn=98;G.down=0;G.togo=2}
    else if(G.ballOn+r.yards<=0){ev.yards=-G.ballOn;G.score[def]+=2;ev.text='SAFETY!';ev.sub='2 points for the defense';ev.driveEnd=true}
    else{G.ballOn+=r.yards;st.yds+=r.yards;
      if(r.kind==='sack'){ev.text='SACKED!';ev.sub='Loss of '+(-r.yards)}
      else if(r.kind==='inc'){ev.text='Incomplete';ev.sub=dc.dbl===r.tgt?'Double-team broke it up':'Pass falls incomplete'}
      if(r.yards>=G.togo&&r.kind!=='inc'){G.down=1;G.togo=Math.min(10,100-G.ballOn);ev.text=ev.text||(r.yards>=20?'BIG PLAY! +'+r.yards:'FIRST DOWN!');ev.first=true}
      else{G.down++;G.togo-=r.yards;if(G.down>4){ev.text=ev.text?ev.text+' · Turnover on downs':'Turnover on downs';ev.driveEnd=true}}
      if(!ev.text)ev.text=r.yards>0?'+'+r.yards+' yards':r.yards===0?'No gain':'Loss of '+(-r.yards)}}}
function afterPlay(){const ev=G.ev;if(!ev)return;
  if(ev.driveEnd){if(!G.ot)G.clock=driveFloor();G.drives[G.off]++;
    const a=G.drives.h,b=G.drives.g;
    if(a===b&&a>=DRIVES){if(G.score.h!==G.score.g){G.phase='over';G.clock=G.ot?G.clock:0;G.n++;push();return}G.ot=true}
    G.off=other(G.off);beginDrive()}
  else{G.phase='call';CALLS={h:null,g:null};G.ready={h:false,g:false};G.note='';G.n++;push();cpuCall()}}
function rematch(){clearTimers();stopLive();G=newState(G);if(G.teams.h&&G.teams.g)startToss();else push()}

// ---------- network (same relay as the hole game, own topic) ----------
const BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const TOPIC='sinkholecity-7f3k/fb1/';const TE=new TextEncoder(),TD=new TextDecoder();
const NET={socks:[],conn:null,last:0,hb:0,code:'',role:null,jt:0};
function mqStr(t){const b=TE.encode(t);return[b.length>>8,b.length&255,...b]}
function mqPkt(h,body){const len=[];let n=body.length;do{let d=n%128;n=Math.floor(n/128);if(n>0)d|=128;len.push(d)}while(n>0);return new Uint8Array([h,...len,...body])}
function mqConnect(url,sub,onMsg,onUp,onDown){let ws;try{ws=new WebSocket(url,'mqtt')}catch(e){onDown&&onDown();return null}
  ws.binaryType='arraybuffer';const c={up:false,closed:false,ping:0};let buf=new Uint8Array(0);const sendb=a=>{try{if(ws.readyState===1)ws.send(a)}catch(e){}};
  c.pub=(topic,obj)=>{if(c.up)sendb(mqPkt(0x30,[...mqStr(topic),...TE.encode(JSON.stringify(obj))]))};
  c.close=()=>{if(c.closed)return;c.closed=true;clearInterval(c.ping);try{sendb(new Uint8Array([0xe0,0]));ws.close()}catch(e){}};
  ws.onopen=()=>sendb(mqPkt(0x10,[...mqStr('MQTT'),4,2,0,30,...mqStr('fb'+Math.random().toString(36).slice(2,12))]));
  ws.onmessage=ev=>{const d=new Uint8Array(ev.data),nb=new Uint8Array(buf.length+d.length);nb.set(buf);nb.set(d,buf.length);buf=nb;
    for(;;){if(buf.length<2)break;let mul=1,len=0,i=1,b;do{if(i>=buf.length)return;b=buf[i++];len+=(b&127)*mul;mul*=128}while(b&128);
      if(buf.length<i+len)break;const type=buf[0]>>4,qos=(buf[0]>>1)&3,body=buf.subarray(i,i+len);buf=buf.slice(i+len);
      if(type===2){if(body[1]===0)sendb(mqPkt(0x82,[0,1,...mqStr(sub),0]));else{c.close();onDown&&onDown()}}
      else if(type===9){c.up=true;c.ping=setInterval(()=>sendb(new Uint8Array([0xc0,0])),20000);onUp&&onUp(c)}
      else if(type===3){const tl=(body[0]<<8)|body[1];try{onMsg(JSON.parse(TD.decode(body.subarray(2+tl+(qos?2:0)))),c)}catch(e){}}}};
  ws.onerror=()=>{};ws.onclose=()=>{const was=!c.closed;c.closed=true;clearInterval(c.ping);c.up=false;if(was)onDown&&onDown()};return c}
function send(m){const L=NET.conn;if(L)L.c.pub(L.out,m)}
function netClose(){for(const c of NET.socks)c&&c.close();NET.socks=[];NET.conn=null;clearInterval(NET.hb);clearTimeout(NET.jt)}
function linked(c,out){NET.conn={c,out};NET.last=performance.now();for(const s of NET.socks)if(s&&s!==c)s.close();NET.socks=[c];clearInterval(NET.hb);
  NET.hb=setInterval(()=>{if(!NET.conn)return;if(NET.role==='host'&&G)send({t:'g',G});else{send({t:'ping'});if(G&&G.phase==='call'&&myCall&&myCall.n0===G.n&&!G.ready[me])send({t:'call',n:G.n,c:myCall});if(G&&G.phase==='teams'&&myTeam&&G.teams.g!==myTeam)send({t:'team',id:myTeam})}
    if(performance.now()-NET.last>15000){netClose();lost()}},2000)}
function lost(){if(!open)return;clearTimers();banner('Lost your partner','The connection dropped',3000);later(()=>screen('start'),2500)}
function host(){netClose();solo=false;me='h';NET.role='host';const A='ABCDEFGHJKLMNPQRSTUVWXYZ';NET.code=Array.from({length:4},()=>A[Math.floor(Math.random()*A.length)]).join('');
  screen('host');$('#fbCode').textContent=NET.code;status('Opening a room…');let ups=0,downs=0;const inbox=TOPIC+NET.code+'/h',out=TOPIC+NET.code+'/g';
  NET.socks=BROKERS.map(u=>mqConnect(u,inbox,(m,c)=>{
    if(m.t==='hello'){if(!NET.conn){c.pub(out,{t:'welcome'});linked(c,out);G=newState();push()}else if(NET.conn.c===c)c.pub(out,{t:'welcome'});return}
    if(NET.conn&&NET.conn.c===c){NET.last=performance.now();hostIn(m)}},
    ()=>{if(!ups++)status('Waiting for your partner to join…')},()=>{if(++downs>=BROKERS.length&&!ups)status('Could not open a room. Check the internet and try again.')}))}
function hostIn(m){if(!G)return;if(m.t==='s')liveSnap(m);else if(m.t==='i')liveIn(m);else if(m.t==='res'){if(G.phase==='live'&&G.live&&m.n===G.live.n)applyResult(m.r)}
  else if(m.t==='team')setTeam('g',m.id);else if(m.t==='call'&&m.n===G.n)onCall('g',m.c);else if(m.t==='again'&&G.phase==='over')rematch()}
function join(){const code=($('#fbJoinCode').value||'').trim().toUpperCase();if(!/^[A-Z]{4}$/.test(code)){status('Type the 4-letter code from the host phone.');return}
  netClose();solo=false;me='g';NET.role='guest';status('Connecting…');let tries=0,downs=0;const inbox=TOPIC+code+'/g',out=TOPIC+code+'/h';
  NET.socks=BROKERS.map(u=>mqConnect(u,inbox,(m,c)=>{if(!NET.conn)linked(c,out);if(NET.conn.c!==c)return;NET.last=performance.now();
      if(m.t==='s')liveSnap(m);else if(m.t==='i')liveIn(m);
      else if(m.t==='g'&&m.G&&(!G||m.G.ver>G.ver||m.G.game!==G.game)){G=m.G;render()}},
    c=>{const say=()=>{if(NET.conn||c.closed||NET.role!=='guest')return;c.pub(out,{t:'hello'});if(++tries<40)setTimeout(say,700)};say()},
    ()=>{if(++downs>=BROKERS.length&&!NET.conn)status('Could not reach the internet relay. Check your connection.')}));
  NET.jt=setTimeout(()=>{if(!NET.conn)status('No game with that code yet. Is the host phone still on the code screen?')},12000)}
let myCall=null,myTeam=null;
function submitCall(c){myCall=c;if(solo||me==='h')onCall(me,c);else send({t:'call',n:G.n,c});if(G&&G.phase==='call')renderPanel()}
function pickTeam(id){myTeam=id;try{localStorage.setItem('fb-team',id)}catch(e){}
  if(solo){if(!G.teams.h)setTeam('h',id);else setTeam('g',id)}else if(me==='h')setTeam('h',id);else{send({t:'team',id});renderTeams()}}

// ---------- sound ----------
const SND={ac:null,crowd:null,muted:false};try{SND.muted=localStorage.getItem('fb-muted')==='1'}catch(e){}
function audio(){if(SND.ac){if(SND.ac.state==='suspended')SND.ac.resume();return}try{SND.ac=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  const ac=SND.ac,len=ac.sampleRate*3,b=ac.createBuffer(1,len,ac.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<len;i++){l=(l+.02*(Math.random()*2-1))/1.02;d[i]=l*3.5}
  const src=ac.createBufferSource();src.buffer=b;src.loop=true;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=1100;const g=ac.createGain();g.gain.value=0;
  src.connect(f).connect(g).connect(ac.destination);src.start();SND.crowd=g}
function crowd(level,t){if(!SND.crowd)return;const g=SND.crowd.gain,n=SND.ac.currentTime,v=SND.muted||!open?0:level;g.cancelScheduledValues(n);g.setTargetAtTime(v,n,t||.4)}
function roar(a){if(!SND.crowd||SND.muted)return;const g=SND.crowd.gain,n=SND.ac.currentTime;g.cancelScheduledValues(n);g.setTargetAtTime(.08+a*.5,n,.08);g.setTargetAtTime(.07,n+1.4+a*1.5,.8)}
function tone(fs,type,dur,vol){if(SND.muted||!SND.ac)return;const ac=SND.ac;fs.forEach((f,i)=>{const t=ac.currentTime+i*.09,o=ac.createOscillator(),g=ac.createGain();o.type=type||'triangle';o.frequency.value=f;
  g.gain.setValueAtTime(vol||.09,t);g.gain.exponentialRampToValueAtTime(.001,t+(dur||.3));o.connect(g).connect(ac.destination);o.start(t);o.stop(t+(dur||.3)+.02)})}
function whistle(){if(SND.muted||!SND.ac)return;const ac=SND.ac,t=ac.currentTime,o=ac.createOscillator(),l=ac.createOscillator(),lg=ac.createGain(),g=ac.createGain();
  o.type='sine';o.frequency.value=2900;l.frequency.value=38;lg.gain.value=180;l.connect(lg).connect(o.frequency);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.05,t+.03);g.gain.setValueAtTime(.05,t+.32);g.gain.exponentialRampToValueAtTime(.0001,t+.4);
  o.connect(g).connect(ac.destination);o.start(t);l.start(t);o.stop(t+.42);l.stop(t+.42)}
function thump(){if(SND.muted||!SND.ac)return;const ac=SND.ac,t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(40,t+.15);g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.2)}

// ---------- play choreography (pure, so both phones animate the same play) ----------
function formation(X,kind){const F={LT:[X-1,-2.6],LG:[X-1,-1.3],C:[X-.8,0],RG:[X-1,1.3],RT:[X-1,2.6],QB:[X-5,0],RB:[X-5,1.6],TE:[X-1.2,4.2],X:[X-1.2,-18],Z:[X-1.2,19],S:[X-2,11],
  DE1:[X+1,-3.6],DT1:[X+1,-1.2],DT2:[X+1,1.2],DE2:[X+1,3.6],LB1:[X+5,-4],LB2:[X+5,0],LB3:[X+5,4],CB1:[X+6,-17.5],CB2:[X+6,18.5],FS:[X+13,-7],SS:[X+12,8]};
  if(kind==='fg'||kind==='xp'){Object.assign(F,{QB:[X-7,0],RB:[X-10,-2.5],X:[X-1,-3.9],Z:[X-1,3.9],S:[X-1.6,-5.2],TE:[X-1.6,5.2],CB1:[X+1.2,-6],CB2:[X+1.2,6],FS:[X+4,-2],SS:[X+4,2]})}
  if(kind==='punt')Object.assign(F,{QB:[X-14,0],RB:[X-4,-1.5],CB1:[X+2,-16],CB2:[X+2,17],FS:[X+18,-4],SS:[X+40,0]});
  for(const k in F)F[k][1]=clamp(F[k][1],-24.5,24.5);return F}
const OFFR=['LT','LG','C','RG','RT','QB','RB','TE','X','Z','S'],DEFR=['DE1','DT1','DT2','DE2','LB1','LB2','LB3','CB1','CB2','FS','SS'];
const COVER={X:'CB1',Z:'CB2',S:'SS',TE:'LB2',RB:'LB3'};
function plan(ev){
  const R=rng(ev.seed),X=-50+(ev.x0||25),kind=ev.kind,F=formation(X,kind),P={F,X,keys:{},flights:[],hold:[{t:0,who:'C'}],falls:[],tackle:null,end:3,tBanner:2,cheer:.3,kind,carrierTeam:'off'};
  const K=role=>P.keys[role]||(P.keys[role]=[{t:0,x:F[role][0],z:F[role][1]}]);
  const last=role=>{const k=K(role);return k[k.length-1]};
  const go=(role,pts,sp,t0)=>{const k=K(role);let l=k[k.length-1];if(t0!=null&&t0>l.t){l={t:t0,x:l.x,z:l.z};k.push(l)}for(const [x,z] of pts){const d=Math.hypot(x-l.x,z-l.z);l={t:l.t+Math.max(.05,d/sp),x,z:clamp(z,-25.5,25.5)};k.push(l)}return l.t};
  const at=(role,x,z,t)=>{const k=K(role),l=k[k.length-1];t=Math.max(t,l.t+.05);k.push({t,x,z:clamp(z,-25.5,25.5)});return t};
  const hand=(role,t)=>P.hold.push({t,who:role});
  const fly=(t0,t1,from,to,h,then)=>{P.flights.push({t0,t1,from,to,h});P.hold.push({t:t0,who:null});if(then!==undefined)P.hold.push({t:t1,who:then})};
  const snapTo=(role,t1)=>{const f=F[role];fly(0,t1,[F.C[0]+.3,.35,0],[f[0]+.3,1.1,f[1]],.3,role)};
  const td=ev.td||ev.td2,goalX=50;
  if(kind==='fg'||kind==='xp'){snapTo('QB',.45);at('RB',F.RB[0]+.5,-1.6,.6);at('RB',X-7.6,-.4,1.02);at('RB',X-6.6,-.1,1.4);
    const fx=F.QB[0],dist=60-fx,good=ev.good,z=good?(R()-.5)*3:(R()<.5?-1:1)*(4.4+R()*2.4),dur=1.3+dist/55;
    const to=ev.short?[Math.min(58,fx+dist*.9),.15,z*.5]:[64,good?5:3,z];fly(1.05,1.05+dur,[fx+.4,.4,0],to,ev.short?7:9+dist*.12,'G');
    P.kick=1.05;P.end=1.05+dur+1.4;P.tBanner=1.05+dur*.8;P.cheer=good?.8:.2;P.camKick=true;return P}
  if(kind==='punt'){snapTo('QB',.7);const lx=Math.min(57,F.QB[0]+52),z=(R()-.5)*14;fly(1.25,4.4,[F.QB[0]+.4,1.2,0],[lx,.2,z],24,null);fly(4.4,5,[lx,.2,z],[lx+4,.15,z+1],.9,'G');
    go('X',[[lx-8,-14]],8.4,.1);go('Z',[[lx-6,12]],8.4,.1);P.kick=1.25;P.end=5.6;P.tBanner=4.4;P.cheer=.15;P.camKick=true;return P}
  const p=ev.o,run=OPL[p]&&OPL[p].k==='run';snapTo('QB',.22);
  const fin=(role,x,z,sp,t0)=>{let ex=x;if(td)ex=goalX+3;return go(role,[[ex,z]],sp,t0)};
  if(run){const side=R()<.5?-1:1,gz=p==='out'?side*9:side*1.8;at('QB',X-5.3,-.4*side,.62);go('QB',[[X-7,-2.5*side]],5);
    at('RB',X-4.7,.3*side,.6);hand('RB',.62);go('RB',[[X-1.6,gz*.6],[X+.6,gz]],7.2);
    const yd=td?ev.yards:ev.yards,drift=clamp(gz+(R()-.5)*8,-23,23);let end;
    if(yd<=0)end=at('RB',X+yd,gz*.8,last('RB').t+.45);else end=fin('RB',X+yd,drift,8.4);
    if(ev.kind==='fum'){const l=last('RB'),sx=l.x+1.5,sz=l.z+1.2;fly(end,end+.6,[l.x,1,l.z],[sx,.15,sz],1.2,null);P.hold.push({t:end+.6,who:'G'});P.recover={x:sx,z:sz,t:end+.75};P.tackle={who:'RB',t:end};P.cheer=.6}
    else if(!td)P.tackle={who:'RB',t:end};
    P.end=end+(td?2.6:1.3);P.tBanner=td?end-.3:end;P.cheer=td?1:ev.yards>=15?.7:ev.kind==='fum'?.7:.3;P.carrier='RB';return P}
  // passes and sacks
  const tg=ev.tgt||'X',a=ev.air==null?5:ev.air,cx=X+a,drop=p==='screen'?X-8:X-7.5;
  if(p==='pa'){at('QB',X-5.4,-.4,.6);if(tg!=='RB'){at('RB',X-4.6,.2,.6);go('RB',[[X-1.2,1]],5)}go('QB',[[X-8,-.3]],4.5)}else go('QB',[[drop,0]],5.5,.25);
  if(kind==='sack'){const q=last('QB'),sx=X+ev.yards-.2,tS=1.7+R()*.7;at('QB',sx-.3,(R()-.5)*1.5,tS-.2);const who=['DE1','DE2','DT1','LB1'][Math.floor(R()*4)];
    const ql=last('QB');at(who,ql.x+.8,ql.z,tS);P.tackle={who:'QB',t:tS,by:who};P.end=tS+1.5;P.tBanner=tS+.1;P.cheer=.75;P.carrier='QB';return P}
  const routes={X:{quick:[[X+2,-18],[cx,-14.5]],pa:[[X+a-3,-17],[cx,-9]],deep:[[cx-6,-18],[cx,-16.5]]},
    S:{quick:[[X+1.5,10],[cx,6.5]],pa:[[X+a-3,11],[cx,16]],deep:[[cx-5,10.5],[cx,9]]},
    TE:{quick:[[X+2,4.5],[cx,7]],pa:[[X+3,4],[cx,-1]],deep:[[cx-5,5],[cx,7]]},
    RB:{quick:[[X-1,3.5],[cx,6]],pa:[[X,9],[cx,13]],deep:[[X,10],[cx,15]],screen:[[X-3.5,6],[cx,8.5]]}};
  const rt=(routes[tg]||routes.X)[p]||(routes[tg]||routes.X).quick,catchP=rt[rt.length-1];
  let tRoute=0;{let px=F[tg][0],pz=F[tg][1];for(const [x,z] of rt){tRoute+=Math.hypot(x-px,z-pz)/8.2;px=x;pz=z}tRoute+=.15}
  const tMin={quick:1.25,screen:1.45,pa:2.1,deep:2.5}[p]||1.4,qbPos=[p==='pa'?X-8:drop,0],dist=Math.hypot(catchP[0]-qbPos[0],catchP[1]-qbPos[1]),flight=.3+dist/26;
  let tCatch=Math.max(tRoute,tMin),tThrow=tCatch-flight;const tt=p==='pa'?1.55:1.05;if(tThrow<tt){tThrow=tt;tCatch=tThrow+flight}
  {const k=K(tg),l0=k[0];let acc=0,px=l0.x,pz=l0.z;const tot=tRoute-.15;for(const [x,z] of rt){acc+=Math.hypot(x-px,z-pz)/8.2;px=x;pz=z;k.push({t:.15+(tCatch-.15)*acc/tot,x,z:clamp(z,-25.5,25.5)})}}
  P.target=tg;P.tThrow=tThrow;P.tCatch=tCatch;const from=[qbPos[0]+.3,2.1,qbPos[1]];
  if(kind==='pass'){fly(tThrow,tCatch,from,[catchP[0],1.35,catchP[1]],.6+dist*.07,tg);const drift=clamp(catchP[1]+(R()-.5)*8,-23,23);let end;
    if(ev.yards<=a+.5)end=at(tg,catchP[0]+.6,catchP[1],tCatch+.35);else end=fin(tg,X+ev.yards,drift,8.4,tCatch);
    if(!td)P.tackle={who:tg,t:end};P.end=end+(td?2.6:1.3);P.tBanner=td?end-.3:end;P.cheer=td?1:ev.yards>=15?.75:.3;P.carrier=tg;return P}
  const cov=ev.dbl===tg?'FS':(COVER[tg]||'CB1');
  if(kind==='inc'){const ex=[catchP[0]+.9,1,catchP[1]+(R()-.5)*2];fly(tThrow,tCatch,from,ex,.6+dist*.07,null);fly(tCatch,tCatch+.55,ex,[ex[0]+2.5,.15,ex[2]+(R()-.5)*3],.7,'G');
    at(cov,catchP[0]+.9,catchP[1]+.5,tCatch);P.end=tCatch+1.6;P.tBanner=tCatch+.2;P.cheer=.25;return P}
  // interception
  at(cov,catchP[0]+.5,catchP[1],tCatch-.02);fly(tThrow,tCatch,from,[catchP[0]+.5,1.35,catchP[1]],.6+dist*.07,cov);P.carrierTeam='def';
  let end;if(ev.six)end=go(cov,[[-53,clamp(catchP[1]*.5,-20,20)]],8.8,tCatch);else end=go(cov,[[catchP[0]-ev.ret,clamp(catchP[1]+(R()-.5)*10,-23,23)]],8.4,tCatch);
  if(!ev.six)P.tackle={who:cov,t:end};P.end=end+(ev.six?2.6:1.3);P.tBanner=ev.six?end-.3:tCatch+.1;P.cheer=1;P.carrier=cov;P.defTD=ev.six;return P}

// ---------- live plays: a small physics sim, run by the phone whose team has the ball ----------
// x runs from the offense's own goal line (-50) to the goal line it attacks (+50); z is across the field.
const SIM_DT=1/60,SIDE=26.67,ELIG=['X','Z','S','TE','RB'],BLBL={X:'WR',Z:'WR',S:'SLOT',TE:'TE',RB:'RB'},OLR=['LT','LG','C','RG','RT'],DLR=['DE1','DT1','DT2','DE2'];
const RIDX={};OFFR.forEach((r,i)=>RIDX[r]=i);DEFR.forEach((r,i)=>RIDX[r]=11+i);
const SPD={LT:5.6,LG:5.4,C:5.4,RG:5.4,RT:5.6,QB:7.6,RB:9.1,TE:8.2,X:9.4,Z:9.3,S:9.2,DE1:7.3,DT1:6.6,DT2:6.6,DE2:7.3,LB1:8.4,LB2:8.3,LB3:8.4,CB1:9.2,CB2:9.2,FS:9.0,SS:8.9};
const RUSH={stuff:DLR.concat('LB2'),blitz:DLR.concat('LB1','LB3','SS'),man:DLR,zone:DLR,prevent:['DE1','DT1','DT2'],zblitz:['DE1','DT1','DT2','LB1','LB3']};
const MANC={stuff:{CB1:'X',CB2:'Z',SS:'S',LB1:'TE',LB3:'RB'},blitz:{CB1:'X',CB2:'Z',FS:'S',LB2:'TE'},man:{CB1:'X',CB2:'Z',SS:'S',LB2:'TE',LB3:'RB'}};
const ZONES={stuff:{FS:[14,0]},man:{FS:[17,0],LB1:[6,0]},blitz:{},
  zone:{CB1:[6,-18],CB2:[6,18],FS:[18,-11],SS:[18,11],LB1:[8,-8],LB2:[14,0],LB3:[8,8]},
  prevent:{CB1:[22,-16],CB2:[22,16],FS:[30,0],SS:[24,0],LB1:[10,-10],LB2:[12,0],LB3:[10,10],DE2:[5,9]},
  zblitz:{CB1:[16,-16],CB2:[16,16],FS:[22,0],SS:[6,-11],LB2:[8,0],DE2:[5,11]}};
const LAG={man:9,blitz:13,stuff:15};   // man coverage reaction lag, in sim steps
const CATCH={X:{dc:.06},Z:{dc:.05},S:{qc:.06},TE:{c:.04,i:-.02},RB:{dc:-.15,qc:.03}};
const SHED={stuff:.55,blitz:.8,man:1,zone:1.1,prevent:1.35,zblitz:.85};
function routesFor(o,X){const g=(pts,go,wait,blk)=>({pts:pts.map(p=>[p[0],clamp(p[1],-25,25)]),go:!!go,wait:wait||0,blk:!!blk});
  if(o==='quick')return{X:g([[X+2.5,-17.5],[X+8,-12],[X+13,-7]]),Z:g([[X+5,19],[X+5.5,23.5]]),S:g([[X+6,11],[X+5,9.5]]),TE:g([[X+2,4],[X+4,-3],[X+5,-11]]),RB:g([[X-3,5],[X+1,10],[X+3,14]])};
  if(o==='pa')return{X:g([[X+12,-17],[X+26,-6]],1),Z:g([[X+12,19],[X+13,6]]),S:g([[X+10,11],[X+20,20]],1),TE:g([[X+19,4.5]],1),RB:g([[X-3,-1],[X,-8],[X+3,-13]],0,.9)};
  if(o==='deep')return{X:g([[X+40,-18]],1),Z:g([[X+40,20]],1),S:g([[X+12,11],[X+32,2]],1),TE:g([[X+10,4.5],[X+11,13]]),RB:g([[X-2,4.5],[X+2,3]],0,.6)};
  if(o==='screen')return{X:g([[X+7,-18]],0,0,1),Z:g([[X+7,19]],0,0,1),S:g([[X+4,11]],0,0,1),TE:g([[X+1,6]],0,0,1),RB:g([[X-4,7],[X-5,10]],0,.35)};
  return{}}
function mkEnt(i,r,o,p){return{i,r,o,x:p[0],z:clamp(p[1],-25,25),vx:0,vz:0,dvx:0,dvz:0,sp:SPD[r],heavy:OLR.includes(r)||DLR.includes(r),down:0,tackled:false,eng:-1,shed:0,immune:0,tcd:0,brk:0,burst:0,jcd:0,
  route:null,ri:0,man:-1,zone:null,rush:false,react:0,bReact:.3,lag:10,hist:[],asg:-1,path:null,pi:0,pathDone:false,ha:0,bx:0,bz:0}}
function newSim(lv){const X=-50+lv.x0,F=formation(X,null),E=[];
  OFFR.forEach((r,i)=>E.push(mkEnt(i,r,true,F[r])));DEFR.forEach((r,i)=>E.push(mkEnt(11+i,r,false,F[r])));
  const S={lv,X,E,run:OPL[lv.o].k==='run',t:0,snapT:1.7,ph:'pre',ball:{st:'C',h:2,x:0,y:.3,z:0,air:null},car:-1,thrown:false,caught:false,qbCrossed:false,runner:false,runT:0,airT:-9,
    res:null,deadT:0,td:0,tgt:undefined,offHuman:!L.auto&&(!solo||lv.off===me),defHuman:L.auto?null:solo?(lv.off!==me?'local':null):'remote',ctlO:5,ctlD:RIDX.LB2,ljc:L.jc,lwc:L.wc,rwc:0,readT:0,scramble:false,side:1,ev:[]};
  const d=lv.d,man=MANC[d]||{},zn=ZONES[d]||{},rush=RUSH[d]||DLR,routes=routesFor(lv.o,X);
  for(const e of E){if(e.o){e.route=routes[e.r]||null;continue}
    e.rush=rush.includes(e.r);if(man[e.r])e.man=RIDX[man[e.r]];if(zn[e.r])e.zone=[X+zn[e.r][0],zn[e.r][1]];
    e.lag=LAG[d]||10;const lb=e.r[0]==='L';
    e.react=DLR.includes(e.r)?0:lb?(d==='stuff'||d==='blitz'?.05:d==='prevent'?.3:.15):(d==='man'||d==='blitz'?.35:d==='prevent'?.15:.25);
    e.bReact=e.zone?.12:e.man>=0?.22:.5;if(!e.rush&&e.man<0&&!e.zone)e.zone=[e.x+3,e.z]}
  if(lv.dbl&&lv.dbl!=='none'&&RIDX[lv.dbl]!=null){const tgt=RIDX[lv.dbl];let h=E[RIDX.FS];if(h.man===tgt)h=E[RIDX.SS];h.rush=false;h.zone=null;h.man=tgt;h.dblT=true;h.lag=7;h.bReact=.15}
  if(S.run){const side=lv.t==='L'?-1:1,out=lv.o==='out',gz=out?side*10:side*2.4;S.side=side;E[6].path=[[X-4.2,side*.6],[X+.6,gz],[X+4,gz+(out?side*3:0)]]}
  for(const e of E){if(e.o)continue;   // pre-snap alignment for the call
    if(e.dblT){const m=E[e.man];e.x=X+9;e.z=m.z*.85}
    else if(e.man>=0){const m=E[e.man];e.x=X+(d==='blitz'?2.2:d==='stuff'?3:4.5)+(m.r==='RB'?1:0);e.z=clamp(m.z+(m.z>0?-.8:.8),-25,25)}
    else if(e.zone&&!DLR.includes(e.r)){e.x=X+Math.min(e.zone[0]-X,13)*.8+1;e.z=e.zone[1]*.9}
    if(e.rush&&!DLR.includes(e.r)){e.x=X+3.3;if(e.r==='SS')e.z=6}}
  if(d==='stuff')for(const r of['LB1','LB2','LB3']){const e=E[RIDX[r]];e.x=Math.min(e.x,X+3.5)}
  if(E[RIDX.FS].dblT)S.ctlD=RIDX.FS;
  for(const e of E){e.bx=e.x;e.bz=e.z}
  syncBall(S);return S}
function doSnap(S){S.ph='live';S.ball.st='held';S.ball.h=5;S.car=5;const E=S.E,ol=OLR.map(r=>E[RIDX[r]]),taken=new Set();
  const pool=S.run?E.filter(e=>!e.o&&e.x<S.X+7&&Math.abs(e.z)<10):E.filter(e=>!e.o&&e.rush);
  for(const b of ol){let best=null,bd=1e9;for(const d of pool){if(taken.has(d.i))continue;const dd=Math.hypot(d.x-b.x,d.z-b.z)+(S.run||DLR.includes(d.r)?0:3);if(dd<bd){bd=dd;best=d}}if(best){taken.add(best.i);b.asg=best.i}}
  S.ev.push('snap')}
function unit(x,z){const d=Math.hypot(x,z)||1;return[x/d,z/d]}
function seek(e,tx,tz,sp,ns){const dx=tx-e.x,dz=tz-e.z,d=Math.hypot(dx,dz);if(d<.08||sp<=0){e.dvx=e.dvz=0;return}const s=(ns?sp:Math.min(sp,d*3))*(e.burst>0?1.25:1);e.dvx=dx/d*s;e.dvz=dz/d*s}
function moveEnt(e,dt){if(e.tackled||e.down>0){const k=1-Math.min(1,dt*5);e.vx*=k;e.vz*=k}
  else{const a=(e.burst>0?48:e.heavy?15:21)*dt;let ax=e.dvx-e.vx,az=e.dvz-e.vz;const m=Math.hypot(ax,az);if(m>a){ax*=a/m;az*=a/m}e.vx+=ax;e.vz+=az}
  e.x+=e.vx*dt;e.z+=e.vz*dt;if(!e.tackled){e.z=clamp(e.z,-30,30);e.x=clamp(e.x,-64,64)}}
function nearestFoe(S,e){let best=null,bd=1e9;for(const f of S.E){if(f.o===e.o||f.tackled||f.down>0)continue;const d=Math.hypot(f.x-e.x,f.z-e.z);if(d<bd){bd=d;best=f}}return best?{e:best,d:bd}:null}
function simStep(S,dt){S.t+=dt;const E=S.E;
  for(const e of E){e.hist.push(e.x,e.z);if(e.hist.length>40)e.hist.splice(0,2);if(e.down>0)e.down-=dt;if(e.tcd>0)e.tcd-=dt;if(e.brk>0)e.brk-=dt;if(e.burst>0)e.burst-=dt;if(e.jcd>0)e.jcd-=dt}
  if(S.ph==='pre'){if(S.t>=S.snapT)doSnap(S);else{syncBall(S);return}}
  const tl=S.t-S.snapT,qb=E[5];
  if(S.ph==='live'){
    if(S.run&&S.ball.st==='held'&&S.ball.h===5&&tl>=.6){S.ball.h=6;S.car=6;S.runner=true;S.runT=S.t;S.ctlO=6;S.ev.push('handoff')}
    if(S.car===5&&!S.thrown&&!S.qbCrossed&&qb.x>S.X+.4){S.qbCrossed=true;S.runner=true;S.runT=S.t}
    simInputs(S);
    for(const e of E){e.dvx=e.dvz=0;if(e.tackled||e.down>0)continue;if(humanDrive(S,e))continue;if(e.o)offAI(S,e,tl);else defAI(S,e,tl)}}
  else for(const e of E){e.dvx=e.dvz=0}
  blocks(S);for(const e of E)moveEnt(e,dt);separate(S);
  if(S.ph==='live'){const b=S.ball;if(b.st==='air'&&S.t>=b.air.t0+b.air.T)catchBall(S);
    if(S.car>=0&&S.ph==='live'){tackles(S);const c=E[S.car];if(S.ph==='live'&&!c.tackled){
      if(c.o&&c.x>=50&&Math.abs(c.z)<SIDE){S.td=1;endPlay(S,{kind:S.caught?'pass':'run',yards:100-S.lv.x0,tgt:S.tgt})}
      else if(!c.o&&c.x<=-50){S.td=1;endPlay(S,{kind:'int',six:true,yards:0,tgt:S.tgt})}
      else if(Math.abs(c.z)>SIDE)endPlay(S,spotRes(S,c,'oob'))}}
    if(S.ph==='live'&&tl>25)endPlay(S,S.car>=0?spotRes(S,E[S.car],'tkl'):{kind:'inc',yards:0,tgt:S.tgt})}
  syncBall(S)}
function endPlay(S,res){if(S.res)return;S.res=res;S.ph='dead';S.deadT=S.t;S.ev.push('dead')}
function spotRes(S,c,how){const lv=S.lv,room=100-lv.x0;if(!c.o)return{kind:'int',six:false,yards:0,tgt:S.tgt};
  const kind=S.caught?'pass':(c.r==='QB'&&!S.qbCrossed&&!S.run&&how!=='oob'&&c.x<S.X)?'sack':'run';
  let y=c.x<=-50?-lv.x0:clamp(Math.round(c.x-S.X),1-lv.x0,room-1);if(kind==='sack')y=Math.min(-1,y);return{kind,yards:y,tgt:S.tgt}}
// ---- inputs: the local phone (joystick/keys) and, in a 2-phone game, the defending phone's stream ----
function simInputs(S){if(L.jc!==S.ljc){S.ljc=L.jc;if(S.offHuman)doJuke(S)}if(L.wc!==S.lwc){S.lwc=L.wc;if(S.defHuman==='local')switchDef(S)}
  if(S.defHuman==='remote'&&L.rw!==S.rwc){S.rwc=L.rw;switchDef(S)}}
function doJuke(S){const c=S.E[S.car];if(!c||c.i!==S.ctlO||c.jcd>0||c.tackled)return;c.burst=.42;c.brk=.85;c.jcd=2.2;S.ev.push('juke')}
function switchDef(S){const b=S.ball;let best=null,bd=1e9;for(const e of S.E){if(e.o||e.tackled||e.i===S.ctlD)continue;const d=Math.hypot(e.x-b.x,e.z-b.z);if(d<bd){bd=d;best=e}}if(best)S.ctlD=best.i}
function inputFor(S,e){if(e.o)return S.offHuman&&e.i===S.ctlO?L.inp:null;if(e.i!==S.ctlD||!S.defHuman)return null;
  if(S.defHuman==='local')return L.inp;return performance.now()-L.rin.t<900?L.rin:null}
function humanDrive(S,e){const inp=inputFor(S,e);if(!inp||(e.o&&S.run&&e.r==='QB'))return false;
  if(inp.m<.15){if(e.o&&e.i===S.car&&(e.r!=='QB'||S.qbCrossed)&&!(e.path&&!e.pathDone)){const sp=e.sp*.9*(e.burst>0?1.25:1);e.dvx=sp;e.dvz=0;return true}return false}
  const m=Math.min(1,inp.m),sp=e.sp*(m>=.85?1:.3+.7*m/.85)*(e.burst>0?1.3:1)*(e.i===S.car?.97:1.04);e.dvx=inp.x*sp;e.dvz=inp.z*sp;if(e.path)e.pathDone=true;return true}
// ---- offense AI ----
function offAI(S,e,tl){const E=S.E,X=S.X,c=S.car>=0?E[S.car]:null,b=S.ball;
  if(c&&!c.o){pursue(S,e,c);return}
  if(e.path&&!e.pathDone){followPath(e);return}
  if(e.i===S.car){if(e.r==='QB'&&!S.qbCrossed&&!S.run){qbAI(S,e,tl);return}runnerAI(S,e);return}
  if(e.r==='QB'){if(S.run)seek(e,X-6.5,-S.side*2.5,4);else seek(e,e.x,e.z,0);return}
  if(b.st==='air'&&b.air.tgt===e.i){const a=b.air,left=Math.max(.05,a.t0+a.T-S.t),d=Math.hypot(a.tx-e.x,a.tz-e.z);seek(e,a.tx,a.tz,Math.min(e.sp*1.02,d/left+1.2),d>.6);return}
  if(OLR.includes(e.r)){olAI(S,e,tl);return}
  if(S.run||S.runner||!e.route){blockAI(S,e);return}
  routeAI(S,e,tl)}
function followPath(e){const p=e.path[e.pi];if(!p){e.pathDone=true;return}seek(e,p[0],p[1],e.sp*(e.pi===0?.75:1),true);if(Math.hypot(p[0]-e.x,p[1]-e.z)<1)e.pi++;if(e.pi>=e.path.length)e.pathDone=true}
function qbAI(S,e,tl){const X=S.X,o=S.lv.o,drop=X-(o==='quick'?5.6:o==='screen'?7:7.5);
  if(o==='pa'&&tl<.6){seek(e,X-5,.7,4);return}
  if(S.offHuman){seek(e,drop,e.z,4.5);return}
  if(S.scramble){runnerAI(S,e);return}
  let pr=9;for(const d of S.E)if(!d.o&&d.eng<0&&d.down<=0)pr=Math.min(pr,Math.hypot(d.x-e.x,d.z-e.z));
  const readT={quick:.8,screen:1.2,pa:1.6,deep:2.0}[o]||1;
  if((tl>=readT||pr<2.4)&&S.t>=S.readT){S.readT=S.t+.12;const best=bestTarget(S),need=pr<2.4?1.4:Math.max(1.6,3.4-(tl-readT)*.9);
    if(best&&best.s>=need){throwTo(S,best.i);return}
    if(pr<2.4&&Math.random()<.25||tl>5.5){if(best&&best.s>=1.1&&throwTo(S,best.i))return;S.scramble=true}}
  seek(e,drop,e.z*.9,4.5)}
function bestTarget(S){const E=S.E,q=E[5],pri=S.lv.t,tl=S.t-S.snapT;let best=null;
  for(const r of ELIG){const e=E[RIDX[r]];if(e.tackled||e.down>0||!e.route||e.route.blk||tl<e.route.wait+.3)continue;
    const px=e.x+e.vx*.5,pz=e.z+e.vz*.5;let dd=9;for(const d of E)if(!d.o&&d.down<=0&&!(d.rush&&d.eng>=0))dd=Math.min(dd,Math.hypot(d.x-px,d.z-pz));
    const dist=Math.hypot(px-q.x,pz-q.z),s=dd+(r===pri?.6:0)-Math.max(0,dist-30)*.08+(S.lv.o==='screen'&&r==='RB'?2:0)-(px<S.X-1&&S.lv.o!=='screen'?1:0);
    if(!best||s>best.s)best={i:e.i,s}}
  return best}
function protectPt(S){const E=S.E,c=S.car>=0?E[S.car]:E[5];return[c.x,c.z]}
function olAI(S,e,tl){const E=S.E;
  if(e.eng>=0){const d=E[e.eng],p=protectPt(S),u=unit(p[0]-d.x,p[1]-d.z);seek(e,d.x+u[0]*.95,d.z+u[1]*.95,7);return}
  if(S.runner||S.lv.o==='screen'&&tl>1.0||S.run&&tl>1.4){blockAI(S,e);return}
  if(e.asg>=0){const d=E[e.asg];if(d.eng<0&&d.down<=0&&S.t>=d.immune){const p=protectPt(S),u=unit(p[0]-d.x,p[1]-d.z);seek(e,d.x+u[0]*.9,d.z+u[1]*.9,6.5);return}}
  let best=null,bd=4;for(const d of E)if(!d.o&&(d.rush||S.run)&&d.eng<0&&d.down<=0&&S.t>=d.immune){const dd=Math.hypot(d.x-e.x,d.z-e.z);if(dd<bd){bd=dd;best=d}}
  if(best){const p=protectPt(S),u=unit(p[0]-best.x,p[1]-best.z);seek(e,best.x+u[0]*.9,best.z+u[1]*.9,6);return}
  seek(e,e.bx+(S.run?1.5:-1.8),e.bz,3)}
function blockAI(S,e){const E=S.E,c=S.car>=0?E[S.car]:null,b=S.ball,px=c?c.x:b.air?b.air.tx:b.x,pz=c?c.z:b.air?b.air.tz:b.z;
  if(e.eng>=0){const d=E[e.eng],u=unit(px-d.x,pz-d.z);seek(e,d.x+u[0]*.95,d.z+u[1]*.95,7);return}
  let best=null,bs=1e9;for(const d of E){if(d.o||d.eng>=0||d.down>0||d.tackled||S.t<d.immune)continue;const de=Math.hypot(d.x-e.x,d.z-e.z),dc=Math.hypot(d.x-px,d.z-pz);if(de>10||dc>14)continue;const s=de+dc*.6;if(s<bs){bs=s;best=d}}
  if(best){const u=unit(px-best.x,pz-best.z);seek(e,best.x+u[0]*.9,best.z+u[1]*.9,e.sp*.95);return}
  if(c&&c.o)seek(e,c.x+4,c.z+(e.z>c.z?3:-3),e.sp*.8);else seek(e,e.x,e.z,0)}
function routeAI(S,e,tl){const rt=e.route;
  if(tl<rt.wait){if(e.r==='RB'&&S.lv.o==='pa')seek(e,S.X-4.3,-.5,5);else seek(e,e.x,e.z,0);return}
  if(e.ri<rt.pts.length){const p=rt.pts[e.ri];seek(e,p[0],p[1],e.sp,true);if(Math.hypot(p[0]-e.x,p[1]-e.z)<.9)e.ri++;return}
  if(rt.blk){blockAI(S,e);return}
  if(rt.go){const n=rt.pts.length,a=n>1?rt.pts[n-2]:[e.bx,e.bz],l=rt.pts[n-1],u=unit(l[0]-a[0],l[1]-a[1]);seek(e,e.x+u[0]*5,clamp(e.z+u[1]*5,-24,24),e.sp,true);return}
  const n=nearestFoe(S,e);if(n&&n.d<4){const u=unit(e.x-n.e.x,e.z-n.e.z);seek(e,e.x+u[0]*2,clamp(e.z+u[1]*2.5,-24,24),3.4);return}   // settle and find space
  seek(e,e.x,e.z,0)}
function runnerAI(S,e){const dir=e.o?1:-1;let best=-1e9,ba=0;
  for(let a=-80;a<=80;a+=16){const r=a*PI/180,ux=Math.cos(r)*dir,uz=Math.sin(r),px=e.x+ux*3.5,pz=e.z+uz*3.5;let sc=Math.cos(r)*1.3;
    if(Math.abs(pz)>24)sc-=(Math.abs(pz)-24)*1.5;
    for(const f of S.E){if(f.o===e.o||f.down>0||f.tackled)continue;const dd=Math.hypot(f.x-px,f.z-pz);if(dd<5.5)sc-=(5.5-dd)*(f.eng>=0?.12:.5)}
    sc-=Math.abs(r-e.ha)*.15;if(sc>best){best=sc;ba=r}}
  e.ha=ba;const sp=e.sp*.9*(e.burst>0?1.25:1);e.dvx=Math.cos(ba)*dir*sp;e.dvz=Math.sin(ba)*sp;
  if(e.jcd<=0){const n=nearestFoe(S,e);if(n&&n.d<1.9&&Math.random()<.04){e.burst=.42;e.brk=.85;e.jcd=2.2}}}
function pursue(S,e,c){const sp=e.sp*1.1,rx=c.x-e.x,rz=c.z-e.z,a=c.vx*c.vx+c.vz*c.vz-sp*sp,b=2*(rx*c.vx+rz*c.vz),q=rx*rx+rz*rz;   // aim at the intercept point
  let t=0;if(Math.abs(a)<1e-6)t=b<0?-q/b:0;else{const disc=b*b-4*a*q;t=disc<0?0:Math.max((-b-Math.sqrt(disc))/(2*a),(-b+Math.sqrt(disc))/(2*a))}t=clamp(t,0,2.2);
  seek(e,c.x+c.vx*t,c.z+c.vz*t,sp,true)}
// ---- defense AI: follows the call ----
function defAI(S,e,tl){const E=S.E,X=S.X,qb=E[5],c=S.car>=0?E[S.car]:null,b=S.ball,d=S.lv.d;
  if(c&&!c.o){if(e===c){runnerAI(S,e);return}const n=nearestFoe(S,c);
    if(n&&Math.hypot(n.e.x-e.x,n.e.z-e.z)<8){const u=unit(c.x-n.e.x,c.z-n.e.z);seek(e,n.e.x+u[0]*.9,n.e.z+u[1]*.9,e.sp*.9)}else seek(e,c.x-3,c.z+((e.i%5)-2)*2.5,e.sp*.85);return}
  if(e.eng>=0){const t=c||qb,u=unit(t.x-e.x,t.z-e.z),k=S.run||S.runner?-1.3:.9;e.dvx=u[0]*k;e.dvz=u[1]*k;return}   // blocked: pushed away from the runner, or bull-rushing the QB
  if(b.st==='air'&&S.t-S.airT>=e.bReact){const a=b.air,left=a.t0+a.T-S.t,dd=Math.hypot(a.tx-e.x,a.tz-e.z);if(dd<=e.sp*(left+.4)+1.5){seek(e,a.tx,a.tz,e.sp,dd>.5);return}}
  if(c&&S.runner){if(S.t-S.runT>=e.react){pursue(S,e,c);return}}
  if(e.rush){const t=c||qb;let tz=t.z;if(e.r==='DE1')tz-=1;if(e.r==='DE2')tz+=1;seek(e,t.x,tz,e.sp*(tl<.25?.4:tl<.8?.82:1),true);return}
  if(e.man>=0){const m=E[e.man],k=m.hist.length-2*(e.lag+1),hx=k>=0?m.hist[k]:m.x,hz=k>=0?m.hist[k+1]:m.z,cu=e.dblT?2.8:1.1,tx=hx+m.vx*.3+cu,tz=hz+m.vz*.3;
    seek(e,tx,tz,e.sp,Math.hypot(tx-e.x,tz-e.z)>1.5);return}
  if(e.zone){if(S.lv.o==='pa'&&tl<.8&&e.r[0]==='L'&&d!=='prevent'){seek(e,X+2,e.z,4);return}   // linebackers bite on the fake
    const A=e.zone,deep=A[0]-X>=14;let thr=null,bd=deep?1e9:8.5;
    for(const r of ELIG){const o=E[RIDX[r]];if(o.tackled||!o.route||o.route.blk)continue;
      if(deep){if(o.x<X+7||(A[1]!==0&&Math.sign(o.z)!==Math.sign(A[1])&&Math.abs(o.z)>7)||(A[1]===0&&Math.abs(o.z)>12))continue;if(-o.x<bd){bd=-o.x;thr=o}}
      else{const dd=Math.hypot(o.x-A[0],o.z-A[1]);if(dd<bd){bd=dd;thr=o}}}
    if(thr){if(deep)seek(e,Math.max(A[0],thr.x+2.5),A[1]+(thr.z-A[1])*.75,e.sp);else seek(e,A[0]+(thr.x-A[0])*.7+.8,A[1]+(thr.z-A[1])*.7,e.sp*.92)}
    else seek(e,A[0],A[1],e.sp*.8);return}
  seek(e,e.x,e.z,0)}
// ---- blocking, contact, tackles ----
function blocks(S){const E=S.E;
  for(const d of E){if(d.o||d.eng<0)continue;const b=E[d.eng];if(S.t>=d.shed||b.down>0||b.tackled||b.i===S.car||Math.hypot(b.x-d.x,b.z-d.z)>2.4){b.eng=-1;d.eng=-1;d.immune=S.t+1.2}}
  if(S.ph!=='live')return;
  for(const b of E){if(!b.o||b.eng>=0||b.i===S.car||b.r==='QB'||b.down>0||b.tackled)continue;
    if(!(OLR.includes(b.r)||S.run||S.runner||(b.route&&b.route.blk&&b.ri>=b.route.pts.length)))continue;
    for(const d of E){if(d.o||d.eng>=0||d.down>0||d.tackled||S.t<d.immune||d.i===S.car)continue;
      if(Math.hypot(b.x-d.x,b.z-d.z)>1.2)continue;b.eng=d.i;d.eng=b.i;d.shed=S.t+shedTime(S,b,d);break}}}
function shedTime(S,b,d){const R=Math.random()*(d.i===S.ctlD&&S.defHuman?.6:1);
  if(!S.run&&!S.runner&&OLR.includes(b.r)){if(DLR.includes(d.r))return((d.r[1]==='E'?2.6:3)+R*1.9)*(S.lv.d==='prevent'?1.3:1);return .6+R*.8}
  const m=SHED[S.lv.d]||1;if(OLR.includes(b.r)||b.r==='TE')return(1.6+R*1.6)*m;return .8+R*1.3}
function separate(S){const E=S.E;for(let i=0;i<22;i++){const a=E[i];if(a.tackled)continue;for(let j=i+1;j<22;j++){const b=E[j];if(b.tackled)continue;
  const dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;if(d2>=.49||d2<1e-6)continue;const d=Math.sqrt(d2),p=(.7-d)/2/d;a.x-=dx*p;a.z-=dz*p;b.x+=dx*p;b.z+=dz*p}}}
function tackles(S){const E=S.E,c=E[S.car];if(!c||c.tackled)return;
  for(const f of E){if(f.o===c.o||f.down>0||f.tcd>0||f.tackled)continue;const fd=Math.hypot(f.x-c.x,f.z-c.z);
    if(fd>1.05){if(fd<1.8&&f.eng<0&&Math.random()<.06){   // diving tackle from a step away
        let pd=.6-(c.brk>0?.3:0);if(Math.random()<pd){c.tackled=true;f.down=1.4;f.vx=(c.x-f.x)*4;f.vz=(c.z-f.z)*4;S.ev.push('tackle');endPlay(S,spotRes(S,c,'tkl'));return}
        f.down=1.3;f.tcd=2;f.vx=(c.x-f.x)*4;f.vz=(c.z-f.z)*4;S.ev.push('miss')}continue}
    let n=0;for(const g of E)if(g.o!==c.o&&g.down<=0&&!g.tackled&&Math.hypot(g.x-c.x,g.z-c.z)<2)n++;
    let pb=c.r==='QB'?.08:c.r==='TE'||c.r==='RB'?.2:c.o?.13:.12;if(c.brk>0)pb+=.38;if(f.eng>=0)pb+=.55;pb*=Math.pow(.4,Math.max(0,n-1));
    if(Math.random()<pb){f.down=1.1;f.tcd=1.8;c.brk=0;c.vx*=.8;c.vz*=.8;S.ev.push('miss');continue}
    c.tackled=true;f.down=1.4;f.vx=(c.x-f.x)*3;f.vz=(c.z-f.z)*3;S.ev.push('tackle');
    const r=spotRes(S,c,'tkl');if(c.o&&r.kind!=='sack'&&Math.random()<.007){endPlay(S,{kind:'fum',yards:r.yards});return}
    endPlay(S,r);return}}
// ---- the ball ----
function throwTo(S,i){const b=S.ball,E=S.E,q=E[5],r=E[i];if(S.ph!=='live'||b.st!=='held'||b.h!==5||S.qbCrossed||S.run||!r||!ELIG.includes(r.r)||r.tackled)return false;
  let ax=r.x,az=r.z,T=.4,d=0;for(let k=0;k<4;k++){d=Math.hypot(ax-q.x,az-q.z);T=.3+d/24;ax=r.x+r.vx*T;az=r.z+r.vz*T}
  let pr=9;for(const e of E)if(!e.o&&e.down<=0&&e.eng<0)pr=Math.min(pr,Math.hypot(e.x-q.x,e.z-q.z));
  const sig=.15+d*.014+(pr<2?.7:0)+(Math.hypot(q.vx,q.vz)>3?.35:0);ax+=gauss(Math.random)*sig;az+=gauss(Math.random)*sig;
  az=clamp(az,-26.2,26.2);ax=Math.min(ax,59.5);d=Math.hypot(ax-q.x,az-q.z);T=.3+d/24;
  b.st='air';b.h=-1;b.air={fx:q.x+.3,fy:2.1,fz:q.z,tx:ax,tz:az,t0:S.t,T,hh:.4+d*.06,tgt:i,tR:r.r,d};S.car=-1;S.thrown=true;S.airT=S.t;S.ctlO=-1;S.tgt=r.r;S.ev.push('throw');return true}
function catchBall(S){const b=S.ball,a=b.air,E=S.E,r=E[a.tgt];let nd=null,dd=1e9;
  for(const e of E){if(e.o||e.down>0||e.tackled)continue;const d=Math.hypot(e.x-a.tx,e.z-a.tz);if(d<dd){dd=d;nd=e}}
  const dr=r.tackled||r.down>0?9:Math.hypot(r.x-a.tx,r.z-a.tz),T=CATCH[r.r]||{},dist=a.d;
  let c=.97-.0055*dist+(T.c||0)+(dist>18?(T.dc||0):dist<12?(T.qc||0):0);const con=clamp((2.4-dd)/2.4,0,1);c-=con*.62;
  let i=con*con*(.11+dist*.003)+(T.i||0);if(nd&&dd<dr-.3)i*=1.4;
  if(dr>1.7){c=0;i=dd<1.2?i+.12:0}else if(dr>1)c-=.25*(dr-1)/.7;
  c=clamp(c,0,.97);i=clamp(i,0,.5);const R=Math.random();S.tgt=a.tR;S.cinfo={dr:+dr.toFixed(1),dd:+dd.toFixed(1),c:+c.toFixed(2),i:+i.toFixed(2),d:Math.round(dist)};
  if(nd&&R<i){b.st='held';b.h=nd.i;S.car=nd.i;S.runner=true;S.runT=S.t;S.intc=true;nd.ha=0;if(S.defHuman)S.ctlD=nd.i;
    if(S.offHuman){let best=-1,bd=1e9;for(const e of E)if(e.o&&!e.tackled){const d=Math.hypot(e.x-nd.x,e.z-nd.z);if(d<bd){bd=d;best=e.i}}S.ctlO=best}
    S.ev.push('int');return}
  if(R<i+c){b.st='held';b.h=r.i;S.car=r.i;S.caught=true;S.runner=true;S.runT=S.t;S.ctlO=r.i;r.ha=0;S.ev.push('catch');return}
  b.st='loose';b.lx=a.tx;b.lz=a.tz;b.lt=S.t;endPlay(S,{kind:'inc',yards:0,tgt:a.tR})}
function syncBall(S){const b=S.ball,E=S.E;
  if(b.st==='C'){const c=E[2];b.x=c.x+.55;b.y=.3;b.z=c.z}
  else if(b.st==='held'){const h=E[b.h],sp=Math.hypot(h.vx,h.vz),ux=sp>.5?h.vx/sp:(h.o?1:-1),uz=sp>.5?h.vz/sp:0;b.x=h.x+ux*.4;b.z=h.z+uz*.4;b.y=h.tackled?.45:1.2}
  else if(b.st==='air'){const a=b.air,u=clamp((S.t-a.t0)/a.T,0,1);b.x=a.fx+(a.tx-a.fx)*u;b.z=a.fz+(a.tz-a.fz)*u;b.y=a.fy+(1.3-a.fy)*u+4*a.hh*u*(1-u)}
  else if(b.st==='loose'){const u=clamp((S.t-b.lt)/.5,0,1);b.x=b.lx+u*1.5;b.z=b.lz;b.y=1.3*(1-u)+.15}}

// ---------- live play runtime: drives the sim (or mirrors it from the other phone), input, HUD ----------
const L={on:false,n:-1,sim:false,S:null,off:'h',acc:0,sk:0,ik:0,lastK:-1,lastIK:-1,buf:[],sendT:0,res:null,resT:0,delivered:false,inp:{x:0,z:0,m:0},rin:{x:0,z:0,m:0,t:0},
  jc:0,wc:0,rw:0,joy:null,keys:new Set(),role:'off',X:0,focus:null,auto:false,lines:null,lastPh:0,lastA:0,rc:-1,rcd:-1,plays:0};
function startLive(lv){stopLive();L.on=true;L.n=lv.n;L.off=lv.off;L.sim=solo||lv.off===me;L.role=L.auto?'none':lv.off===me?'off':'def';
  L.X=-50+lv.x0;L.acc=0;L.sk=0;L.ik=0;L.lastK=-1;L.lastIK=-1;L.buf=[];L.res=null;L.delivered=false;L.jc=0;L.wc=0;L.rw=0;L.rin={x:0,z:0,m:0,t:0};L.lastPh=0;L.lastA=0;L.rc=-1;L.rcd=-1;L.sendT=0;
  L.focus={x:L.X,z:0,ph:0,air:null};L.plays++;
  setupTeams();placeFormation(lv.x0,null);L.S=L.sim?newSim(lv):null;if(L.S){syncVis(L.S,1);if(L.S.offHuman)drawRoutes(L.S)}
  if(!L.S&&L.role==='def')L.rcd=RIDX.LB2;
  const run=OPL[lv.o].k==='run';
  setHint(L.role==='off'?(run?'Hand-off coming: drag to run, JUKE to dodge':'Drag to move · tap a bubble to throw'):L.role==='def'?'Drag to move your player · SWITCH jumps to the ball':'');
  bug(snap());showHUD(true)}
function stopLive(){L.on=false;L.S=null;L.joy=null;if(L.lines&&R3){R3.scene.remove(L.lines);L.lines=null}if(R3&&R3.ring)R3.ring.visible=false;showHUD(false)}
function liveFrame(rdt,dt){updateInput();const now=performance.now();
  if(L.sim&&L.S){const S=L.S;L.acc+=rdt*TS;let n=0;while(L.acc>=SIM_DT&&n<600){simStep(S,SIM_DT);L.acc-=SIM_DT;n++}
    syncVis(S,dt);liveSounds(S);const b=S.ball;L.focus={x:b.x,z:b.z,ph:S.ph==='pre'?0:1,air:b.st==='air'?[b.air.tx,b.air.tz,b.air.d]:null};
    if(L.lines&&S.t>S.snapT+.8){R3.scene.remove(L.lines);L.lines=null}
    if(!solo&&now-L.sendT>66){L.sendT=now;send(mkSnap(S))}
    if(S.res&&!L.delivered&&S.t-S.deadT>=.7){L.delivered=true;L.res=S.res;if(solo||me==='h')applyResult(S.res);else{send({t:'res',n:L.n,r:S.res});L.resT=now}}
    if(L.res&&!solo&&me==='g'&&G&&G.phase==='live'&&G.live&&G.live.n===L.n&&now-L.resT>600){L.resT=now;send({t:'res',n:L.n,r:L.res})}}
  else{remoteFrame(dt);if(!solo&&now-L.sendT>66){L.sendT=now;send({t:'i',n:L.n,k:++L.ik,x:Math.round(L.inp.x*100),z:Math.round(L.inp.z*100),m:Math.round(L.inp.m*100),w:L.wc})}}
  updHUD()}
function liveSounds(S){for(const e of S.ev){if(e==='snap'||e==='throw'||e==='tackle')thump();else if(e==='catch')tone([660,880],'triangle',.15,.06);else if(e==='int')tone([300,220],'sawtooth',.25,.05);
  else if(e==='juke'||e==='miss')tone([520,780],'square',.08,.03);else if(e==='dead')whistle();if(e==='catch'||e==='miss')roar(.35)}S.ev.length=0}
function syncVis(S,dt){const pl=R3.players,def=other(S.lv.off);
  for(const e of S.E){const p=pl[(e.o?S.lv.off:def)+e.r];if(!p)continue;p.g.visible=true;p.x=e.x;p.z=e.z;p.vx=e.vx;p.vz=e.vz;p.lunge=null;
    const ft=e.tackled?1:e.down>0?.6:0;p.fall+=(ft-p.fall)*Math.min(1,dt*9);p.fallT=ft>0?0:-1;p.celebrate=!!(S.td&&e.i===S.car&&S.ph==='dead')}
  const b=S.ball,bm=R3.ball;bm.position.set(b.x,b.y,b.z);if(b.st==='air'){const a=b.air;bm.rotation.set(performance.now()/40,-Math.atan2(a.tz-a.fz,a.tx-a.fx),0)}}
function mkSnap(S){const p=[];let ft=0,fd=0;S.E.forEach((e,i)=>{p.push(Math.round(e.x*10),Math.round(e.z*10));if(e.tackled)ft|=1<<i;if(e.down>0)fd|=1<<i});const b=S.ball;
  return{t:'s',n:L.n,k:++L.sk,p,ft,fd,b:[Math.round(b.x*10),Math.round(b.y*10),Math.round(b.z*10)],c:S.car,cd:S.ctlD,ph:S.ph==='pre'?0:S.ph==='live'?1:2,a:b.st==='air'?[Math.round(b.air.tx*10),Math.round(b.air.tz*10),Math.round(b.air.d)]:0,td:S.td?1:0}}
function liveSnap(m){if(!L.on||L.sim||m.n!==L.n||!(m.k>L.lastK)||!Array.isArray(m.p)||m.p.length!==44)return;L.lastK=m.k;m.tm=performance.now();L.buf.push(m);if(L.buf.length>40)L.buf.shift()}
function liveIn(m){if(!L.on||!L.sim||m.n!==L.n||!(m.k>L.lastIK))return;L.lastIK=m.k;let x=+m.x||0,z=+m.z||0;const d=Math.hypot(x,z)||1;L.rin={x:x/d,z:z/d,m:clamp((+m.m||0)/100,0,1),t:performance.now()};L.rw=m.w|0}
function remoteFrame(dt){const B=L.buf;if(!B.length)return;const rt=performance.now()-140;let ia=0;for(let i=0;i<B.length;i++)if(B[i].tm<=rt)ia=i;
  const a=B[ia],b=B[Math.min(B.length-1,ia+1)],u=b.tm>a.tm?clamp((rt-a.tm)/(b.tm-a.tm),0,1):1,span=Math.max(.03,(b.tm-a.tm)/1000),last=B[B.length-1],pl=R3.players,def=other(L.off);
  for(let i=0;i<22;i++){const r=i<11?OFFR[i]:DEFR[i-11],p=pl[(i<11?L.off:def)+r];if(!p)continue;const ax=a.p[2*i]/10,az=a.p[2*i+1]/10,bx=b.p[2*i]/10,bz=b.p[2*i+1]/10;
    p.g.visible=true;p.x=ax+(bx-ax)*u;p.z=az+(bz-az)*u;p.vx=b===a?0:(bx-ax)/span;p.vz=b===a?0:(bz-az)/span;p.lunge=null;
    const ft=(last.ft>>i&1)?1:(last.fd>>i&1)?.6:0;p.fall+=(ft-p.fall)*Math.min(1,dt*9);p.fallT=ft>0?0:-1;p.celebrate=!!(last.td&&i===last.c&&last.ph===2)}
  const bb=R3.ball.position;bb.set((a.b[0]+(b.b[0]-a.b[0])*u)/10,(a.b[1]+(b.b[1]-a.b[1])*u)/10,(a.b[2]+(b.b[2]-a.b[2])*u)/10);
  L.focus={x:bb.x,z:bb.z,ph:last.ph===0?0:1,air:last.a?[last.a[0]/10,last.a[1]/10,last.a[2]]:null};L.rc=last.c;L.rcd=last.cd;
  if(last.ph!==L.lastPh){if(last.ph===1)thump();if(last.ph===2)whistle();L.lastPh=last.ph}
  const air=last.a?1:0;if(air!==L.lastA){if(air)thump();L.lastA=air}
  while(B.length>3&&B[1].tm<rt-500)B.shift()}
function drawRoutes(S){const g=new THREE.Group(),mk=(pts,col)=>{const geo=new THREE.BufferGeometry().setFromPoints(pts.map(p=>new THREE.Vector3(p[0],.09,p[1])));g.add(new THREE.Line(geo,new THREE.LineBasicMaterial({color:col,transparent:true,opacity:.75,depthWrite:false})))};
  for(const e of S.E){if(!e.o)continue;if(e.path){mk([[e.x,e.z]].concat(e.path),'#ffd400');continue}if(!e.route||S.run)continue;
    const pts=[[e.x,e.z]].concat(e.route.pts);if(e.route.go){const n=pts.length,a=pts[n-2],l=pts[n-1],u=unit(l[0]-a[0],l[1]-a[1]);pts.push([l[0]+u[0]*6,l[1]+u[1]*6])}mk(pts,e.route.blk?'#9fb3c8':'#ffffff')}
  L.lines=g;R3.scene.add(g)}
// ---- input ----
let tmpV=null;
function updateInput(){let sx=0,sy=0,m=0;
  if(L.joy){const d=Math.hypot(L.joy.dx,L.joy.dy);if(d>6){sx=L.joy.dx/d;sy=L.joy.dy/d;m=Math.min(1,d/55)}}
  else{const k=L.keys,kx=(k.has('ArrowRight')||k.has('KeyD')?1:0)-(k.has('ArrowLeft')||k.has('KeyA')?1:0),ky=(k.has('ArrowDown')||k.has('KeyS')?1:0)-(k.has('ArrowUp')||k.has('KeyW')?1:0);if(kx||ky){const d=Math.hypot(kx,ky);sx=kx/d;sy=ky/d;m=1}}
  if(!m||!R3){L.inp={x:0,z:0,m:0};return}
  tmpV=tmpV||new THREE.Vector3();  R3.camera.getWorldDirection(tmpV);let fx=tmpV.x,fz=tmpV.z;const fl=Math.hypot(fx,fz)||1;fx/=fl;fz/=fl;
  const wx=-fx*sy-fz*sx,wz=-fz*sy+fx*sx,wl=Math.hypot(wx,wz)||1;L.inp={x:wx/wl,z:wz/wl,m}}
function joyStart(e){if(!L.on||L.role==='none'||L.joy)return;L.joy={id:e.pointerId,x0:e.clientX,y0:e.clientY,dx:0,dy:0};const j=$('#fbJoy');j.style.display='block';j.style.left=e.clientX+'px';j.style.top=e.clientY+'px';
  j.firstChild.style.transform='';try{e.target.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()}
function joyMove(e){const J=L.joy;if(!J||e.pointerId!==J.id)return;J.dx=e.clientX-J.x0;J.dy=e.clientY-J.y0;const d=Math.hypot(J.dx,J.dy),k=d>55?55/d:1;const kn=$('#fbJoy i');kn.style.transform=`translate(${J.dx*k}px,${J.dy*k}px)`;kn.classList.toggle('full',d>=47)}
function joyEnd(e){if(L.joy&&e.pointerId===L.joy.id){L.joy=null;$('#fbJoy').style.display='none'}}
function tryThrow(r){const S=L.S;if(L.role==='off'&&S&&S.offHuman&&throwTo(S,RIDX[r]))audio()}
function onKey(e,down){if(!open||!L.on)return;const c=e.code;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(c)){if(down)L.keys.add(c);else L.keys.delete(c);e.preventDefault();return}
  if(!down)return;if(c==='Space'){e.preventDefault();if(L.role==='off')L.jc++;else if(L.role==='def')L.wc++}
  else if(c==='KeyE'||c==='ShiftLeft'||c==='ShiftRight'){if(L.role==='def')L.wc++}
  else if(/^Digit[1-5]$/.test(c))tryThrow(ELIG[+c.slice(5)-1])}
// ---- HUD ----
let hudEls=null;
function showHUD(on){const h=$('#fbLive');if(!h)return;h.classList.toggle('fbh',!on);if(!on){$('#fbJoy').style.display='none';for(const b of h.querySelectorAll('.fbBub'))b.style.display='none'}}
function setHint(t){const h=$('#fbHint');if(h){h.textContent=t;h.style.display=t?'block':'none'}}
function updHUD(){tmpV=tmpV||new THREE.Vector3();if(!hudEls)hudEls={bubs:[...document.querySelectorAll('.fbBub')],juke:$('#fbJuke'),sw:$('#fbSwitch'),hint:$('#fbHint')};
  const S=L.S,w=innerWidth,h=innerHeight,cam=R3.camera,ph=L.focus?L.focus.ph:0,dead=S?S.ph==='dead':L.lastPh===2;
  const showB=L.role==='off'&&S&&S.offHuman&&S.ph==='live'&&!S.run&&S.ball.st==='held'&&S.ball.h===5&&!S.qbCrossed;
  hudEls.bubs.forEach((el,k)=>{if(!showB){el.style.display='none';return}const e=S.E[RIDX[el.dataset.r]];if(e.tackled){el.style.display='none';return}
    tmpV.set(e.x,3.6,e.z).project(cam);let sx=(tmpV.x+1)/2*w,sy=(1-tmpV.y)/2*h;if(tmpV.z>1)sy=h;sx=clamp(sx,36,w-36);sy=clamp(sy,100,h-150);
    const q=S.E[5],T=.3+Math.hypot(e.x-q.x,e.z-q.z)/24,px=e.x+e.vx*T*.8,pz=e.z+e.vz*T*.8;   // how open he'll be when the ball gets there
    let dd=9;for(const d of S.E)if(!d.o&&d.down<=0&&!d.tackled)dd=Math.min(dd,Math.hypot(d.x+d.vx*T*.5-px,d.z+d.vz*T*.5-pz));
    el.style.display='grid';el.style.transform=`translate(${sx.toFixed(0)}px,${sy.toFixed(0)}px)`;el.dataset.o=dd>3.2?'2':dd>1.7?'1':'0'});
  const car=S&&S.car>=0?S.E[S.car]:null;
  hudEls.juke.style.display=L.role==='off'&&!dead&&ph===1?'block':'none';hudEls.juke.classList.toggle('cd',!(car&&car.i===S.ctlO&&car.o&&car.jcd<=0));
  hudEls.sw.style.display=L.role==='def'&&!dead?'block':'none';
  hudEls.hint.style.display=ph===0&&hudEls.hint.textContent?'block':'none';
  // ring under the player you control
  const ring=R3.ring;let who=null;
  if(S){const i=L.role==='off'?S.ctlO:L.role==='def'?S.ctlD:-1;if(i>=0)who=S.E[i]}
  else if(L.role==='def'&&L.rcd>=0)who={x:R3.players[other(L.off)+DEFR[L.rcd-11]].x,z:R3.players[other(L.off)+DEFR[L.rcd-11]].z};
  ring.visible=!!who&&!dead;if(who){ring.position.set(who.x,.06,who.z);const s=1+Math.sin(performance.now()/150)*.08;ring.scale.set(s,s,s)}}
function liveResult(ev){const offT=TM(G.teams[ev.off]),defT=TM(G.teams[other(ev.off)]);
  const call=offT[0]+' '+OPL[ev.o].n+(OPL[ev.o].k==='run'?' '+(ev.t==='L'?'left':'right'):'')+'  ·  '+defT[0]+' '+DPL[ev.d].n+(ev.dbl&&ev.dbl!=='none'?' + double '+RCV_SHORT[ev.dbl]:'');
  const good=ev.td||ev.td2||ev.yards>=20,bad=ev.six||ev.kind==='int'||ev.kind==='sack'||ev.kind==='fum'||ev.text==='SAFETY!';
  banner(ev.text,(ev.sub?ev.sub+'  ·  ':'')+call,2600,good?offT[3]:bad?defT[3]:null);
  if(good||bad){roar(1);R3.cheer=1;R3.cheerT=3}else{roar(.3);R3.cheer=.35;R3.cheerT=1.2}
  if(ev.td||ev.six||ev.td2){fireworks(ev.six?-55:55,ev.six?defT:offT);tone([523,659,784,1047],'triangle',.35,.08)}}

// ---------- 3D: the Linc at night ----------
let R3=null,open=false,raf=0,lastT=0;
function mergeBoxes(list){const pos=[],nor=[],col=[],c=new THREE.Color(),m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),nm=new THREE.Matrix3(),v=new THREE.Vector3(),
    base=new THREE.BoxGeometry(1,1,1).toNonIndexed(),P=base.attributes.position.array,N=base.attributes.normal.array;
  for(const b of list){c.set(b[0]);e.set(b[9]||0,b[7]||0,b[8]||0,'YXZ');q.setFromEuler(e);m.compose(v.set(b[4],b[5],b[6]).clone(),q,new THREE.Vector3(b[1],b[2],b[3]));nm.getNormalMatrix(m);
    for(let i=0;i<P.length;i+=3){v.set(P[i],P[i+1],P[i+2]).applyMatrix4(m);pos.push(v.x,v.y,v.z);v.set(N[i],N[i+1],N[i+2]).applyMatrix3(nm).normalize();nor.push(v.x,v.y,v.z);col.push(c.r,c.g,c.b)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return g}
// points around a rounded rectangle o yards outside the field area, spaced sp apart
function around(hx,hz,o,sp,ends,cornerFrac){const pts=[];
  for(const sz of[-1,1])for(let x=-hx;x<=hx;x+=sp)pts.push([x,sz*(hz+o),sz>0?0:PI]);
  if(ends)for(const sx of[-1,1])for(let z=-hz;z<=hz;z+=sp)pts.push([sx*(hx+o),z,sx>0?PI/2:-PI/2]);
  if(cornerFrac===0)return pts;const arc=o*PI/2*(cornerFrac||1),n=Math.max(1,Math.round(arc/sp));
  for(const sx of[-1,1])for(const sz of[-1,1])for(let k=0;k<n;k++){const t=(k+.5)/n*PI/2*(cornerFrac||1),tt=sz*sx>0?t:t;
    const ang=sz>0?(sx>0?t:-t):(sx>0?PI-t:PI+t);pts.push([sx*(hx+o*Math.sin(t)),sz*(hz+o*Math.cos(t)),ang])}
  return pts}
function build3D(){
  const canvas=$('#fbc'),renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();{const c=document.createElement('canvas');c.width=4;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);
    g.addColorStop(0,'#03050d');g.addColorStop(.55,'#0b1430');g.addColorStop(1,'#26325a');x.fillStyle=g;x.fillRect(0,0,4,256);scene.background=new THREE.CanvasTexture(c)}
  scene.fog=new THREE.Fog('#0c1329',190,460);
  const camera=new THREE.PerspectiveCamera(52,1,.5,900);
  scene.add(new THREE.HemisphereLight('#c8d8ff','#22331c',.62));scene.add(new THREE.AmbientLight('#ffffff',.18));
  const sun=new THREE.DirectionalLight('#fff7e8',.95);sun.position.set(-30,90,40);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  const sc=sun.shadow.camera;sc.left=-70;sc.right=70;sc.top=40;sc.bottom=-40;sc.near=10;sc.far=220;sun.shadow.bias=-.0008;scene.add(sun);scene.add(sun.target);
  const fill=new THREE.DirectionalLight('#cfe0ff',.35);fill.position.set(40,60,-50);scene.add(fill);
  // field
  const fieldTex=new THREE.CanvasTexture(document.createElement('canvas'));fieldTex.anisotropy=renderer.capabilities.getMaxAnisotropy();
  const field=new THREE.Mesh(new THREE.PlaneGeometry(120,53.333),new THREE.MeshLambertMaterial({map:fieldTex}));field.rotation.x=-PI/2;field.receiveShadow=true;scene.add(field);
  const apron=new THREE.Mesh(new THREE.PlaneGeometry(146,78),new THREE.MeshLambertMaterial({color:'#2f6f31'}));apron.rotation.x=-PI/2;apron.position.y=-.03;apron.receiveShadow=true;scene.add(apron);
  // the Linc: lower bowl all round, tall sideline upper decks, open corners, wing roofs, steel and glass skin
  const hx=73,hz=39,B=[],seat=['#0b4f57','#0e5d66'],crowdPts=[];
  B.push(['#1d4d22',hx*2+2,.4,hz*2+2,0,-.25,0]);
  for(let i=0;i<16;i++){const o=1+i*1.45,h=1.4+i*.95,c=i%5===4?'#a5acaf':seat[i%2];
    for(const sz of[-1,1])B.push([c,hx*2,h,1.5,0,h/2,sz*(hz+o)]);for(const sx of[-1,1])B.push([c,1.5,h,hz*2,sx*(hx+o),h/2,0]);
    const ch=i<11?h:h*.35;   // corners stay low and open
    const n=Math.max(2,Math.round(o*PI/2/3));for(const sx of[-1,1])for(const sz of[-1,1])for(let k=0;k<n;k++){const t=(k+.5)/n*PI/2;B.push([c,o*PI/2/n*1.12+.4,ch,1.5,sx*(hx+o*Math.sin(t)),ch/2,sz*(hz+o*Math.cos(t)),Math.atan2(sz*Math.sin(t),sx*Math.cos(t))])}
    for(const p of around(hx,hz,o-.25,1.15,true,i<11?1:0))crowdPts.push([p[0],h+.42,p[1],p[2]])}
  const oS=1+16*1.45,uL=hx-6;
  for(const sz of[-1,1]){B.push(['#202a33',uL*2,3.2,1.6,0,17.4,sz*(hz+oS+.4)],['#ffe9b0',uL*2,.35,1.62,0,16.2,sz*(hz+oS+.4)],['#004c54',uL*2,.9,1.64,0,18.6,sz*(hz+oS+.4)])}
  for(let j=0;j<16;j++){const o=oS+1.6+j*1.4,h=19.5+j*1.1,c=j%6===5?'#a5acaf':seat[j%2],len=uL*2-j*1.2;for(const sz of[-1,1])B.push([c,len,h,1.45,0,h/2,sz*(hz+o)]);
    for(const sz of[-1,1])for(let x=-len/2+.6;x<=len/2-.6;x+=1.25)crowdPts.push([x,h+.42,sz*(hz+o-.25),sz>0?0:PI])}
  const oU=oS+1.6+16*1.4,roofY=x=>41+Math.pow(x/100,2)*24,roofZ=hz+oU-11;
  for(const sz of[-1,1]){B.push(['#c9d0d4',uL*2,4,1,0,38.5,sz*(hz+oU+1)],['#004c54',uL*2,1.4,1.05,0,35.5,sz*(hz+oU+1)]);
    // curved wing canopy, sweeping up at both ends
    for(let k=0;k<22;k++){const x0=-105+k*10+5,y=roofY(x0),sl=2*24*x0/1e4;
      B.push(['#e9eef1',10.4,.7,28,x0,y,sz*roofZ,0,Math.atan(sl),-sz*.16]);
      B.push(['#b9c2c7',10.4,1.2,.8,x0,y-2.4,sz*(roofZ-13.6),0,Math.atan(sl)]);
      B.push(['#fff8dc',10.4,.4,.6,x0,y-3.1,sz*(roofZ-13.6),0,Math.atan(sl)])}
    for(const x0 of[-90,-45,0,45,90])B.push(['#8d969c',1.4,roofY(x0)+4,1.4,x0,(roofY(x0)+4)/2,sz*(hz+oU+2)])}
  // steel and glass outer skin: tall behind the sidelines, lower at the ends
  {const ax=hx+40,az=hz+oU+4,rc=34,pts=[];
    for(const sz of[-1,1])for(let x=-ax+rc;x<=ax-rc;x+=4)pts.push([x,sz*az,sz>0?0:PI,1]);
    for(const sx of[-1,1])for(let z=-az+rc;z<=az-rc;z+=4)pts.push([sx*ax,z,sx>0?PI/2:-PI/2,0]);
    for(const sx of[-1,1])for(const sz of[-1,1])for(let k=0;k<12;k++){const t=(k+.5)/12*PI/2;pts.push([sx*(ax-rc+rc*Math.sin(t)),sz*(az-rc+rc*Math.cos(t)),Math.atan2(sz*Math.sin(t)*0+sz*Math.cos(t),sx*Math.sin(t))+0,Math.cos(t)])}
    pts.forEach((p,i)=>{const h=24+p[3]*20,ang=Math.atan2(p[0]/ax,p[1]/az);
      B.push([i%2?'#3e6a78':'#4b7c8a',4.1,h,.5,p[0],h/2,p[1],ang],['#c9d1d6',.5,h+.6,.7,p[0]+Math.cos(ang)*2,h/2,p[1]-Math.sin(ang)*2,ang],['#9aa3a8',4.2,1.2,.9,p[0],h+.3,p[1],ang],['#7fa5b1',4.15,.3,.55,p[0],h*.5,p[1],ang])})}
  // big video boards above both end zones
  for(const sx of[-1,1]){const bx=sx*(hx+oS+5);B.push(['#30363c',2,24,2,bx,12,-22],['#30363c',2,24,2,bx,12,22],['#15181b',2.2,21,62,bx,32,0],['#004c54',2.3,2.2,64,bx,43.4,0],['#a5acaf',2.3,.8,64,bx,21.2,0])}
  for(const sx of[-1,1])B.push(['#f2d22e',.35,3.33,.35,sx*61.2,1.66,0],['#f2d22e',1.6,.3,.3,sx*60.5,3.33,0],['#f2d22e',.3,.3,6.17,sx*60,3.33,0],['#f2d22e',.25,10,.25,sx*60,8.3,-3.08],['#f2d22e',.25,10,.25,sx*60,8.3,3.08]);
  for(const sz of[-1,1])B.push(['#20262c',60,1.2,.4,0,.6,sz*31.5],['#2a313a',24,2.2,3,-30,1.1,sz*34.6],['#2a313a',24,2.2,3,30,1.1,sz*34.6]);
  const stad=new THREE.Mesh(mergeBoxes(B),new THREE.MeshLambertMaterial({vertexColors:true}));stad.receiveShadow=true;scene.add(stad);
  // light glows along the roof edges
  const glowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,250,230,1)');g.addColorStop(.25,'rgba(255,240,200,.55)');g.addColorStop(1,'rgba(255,240,200,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
  for(const sz of[-1,1])for(let k=0;k<10;k++){const x0=-90+k*20,s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.6}));s.position.set(x0,roofY(x0)-3.6,sz*(roofZ-13.6));s.scale.set(12,6,1);scene.add(s)}
  // crowd
  const cg=new THREE.BoxGeometry(.6,.95,.5),cm=new THREE.MeshLambertMaterial({color:'#ffffff'}),crowd=new THREE.InstancedMesh(cg,cm,crowdPts.length);
  const mm=new THREE.Matrix4(),qq=new THREE.Quaternion(),yy=new THREE.Vector3(0,1,0);const cBase=new Float32Array(crowdPts.length),cPh=new Float32Array(crowdPts.length);
  crowdPts.forEach((p,i)=>{qq.setFromAxisAngle(yy,p[3]);mm.compose(new THREE.Vector3(p[0],p[1],p[2]),qq,new THREE.Vector3(1,.85+Math.random()*.3,1));crowd.setMatrixAt(i,mm);cBase[i]=p[1];cPh[i]=Math.random()*6.3;crowd.setColorAt(i,new THREE.Color('#888'))});
  scene.add(crowd);
  // big end-zone boards (score)
  const boardC=document.createElement('canvas');boardC.width=1024;boardC.height=320;const boardTex=new THREE.CanvasTexture(boardC);
  for(const sx of[-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(58,18),new THREE.MeshBasicMaterial({map:boardTex}));m.position.set(sx*(hx+oS+5)-sx*1.2,32,0);m.rotation.y=sx>0?-PI/2:PI/2;scene.add(m)}
  // down markers
  const losM=new THREE.Mesh(new THREE.PlaneGeometry(.35,53.3),new THREE.MeshBasicMaterial({color:'#2e7bff',transparent:true,opacity:.9}));losM.rotation.x=-PI/2;losM.position.y=.03;scene.add(losM);
  const fdM=new THREE.Mesh(new THREE.PlaneGeometry(.35,53.3),new THREE.MeshBasicMaterial({color:'#ffd400',transparent:true,opacity:.95}));fdM.rotation.x=-PI/2;fdM.position.y=.035;scene.add(fdM);
  // ball
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.5,14,10),new THREE.MeshLambertMaterial({color:'#7a3f1c'}));ball.scale.set(.62,.36,.36);ball.castShadow=true;scene.add(ball);
  // fireworks
  const FW=600,fwG=new THREE.BufferGeometry(),fwP=new Float32Array(FW*3),fwC=new Float32Array(FW*3),fwV=new Float32Array(FW*3);fwG.setAttribute('position',new THREE.BufferAttribute(fwP,3));fwG.setAttribute('color',new THREE.BufferAttribute(fwC,3));
  const fw=new THREE.Points(fwG,new THREE.PointsMaterial({size:.9,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));fw.visible=false;fw.frustumCulled=false;scene.add(fw);
  R3={renderer,scene,camera,fieldTex,crowd,cBase,cPh,crowdN:crowdPts.length,boardC,boardTex,losM,fdM,ball,players:{},sun,fw,fwP,fwC,fwV,fwT:0,cheer:0,cheerT:0,cam:{x:-40,y:12,z:0,lx:-20,ly:0,lz:0},offY:0,teamKey:'',X:-25,F:formation(-25)};drawField();colorCrowd('PHI','DAL');
  const ring=new THREE.Mesh(new THREE.RingGeometry(.85,1.2,36),new THREE.MeshBasicMaterial({color:'#ffd400',transparent:true,opacity:.95,depthWrite:false}));ring.rotation.x=-PI/2;ring.visible=false;scene.add(ring);R3.ring=ring;
}
// the field is always dressed as the Eagles' home: midnight green end zones, PHILADELPHIA at midfield (text only, no logos)
function drawField(){const c=document.createElement('canvas');c.width=2048;c.height=1024;const x=c.getContext('2d'),W=2048,H=1024,sx=W/120,sy=H/53.333,MG='#004C54';
  for(let i=0;i<24;i++){x.fillStyle=i%2?'#3d8b38':'#46973f';x.fillRect(i*5*sx,0,5*sx+1,H)}
  x.globalAlpha=.05;for(let i=0;i<5000;i++){x.fillStyle=Math.random()<.5?'#000':'#fff';x.fillRect(Math.random()*W,Math.random()*H,3,3)}x.globalAlpha=1;
  for(const ex of[0,110]){x.fillStyle=MG;x.fillRect(ex*sx,0,10*sx,H);x.globalAlpha=.07;x.fillStyle='#fff';for(let k=-12;k<30;k++){x.beginPath();x.moveTo(ex*sx+k*40,0);x.lineTo(ex*sx+k*40+20,0);x.lineTo(ex*sx+k*40+20-H*.5,H);x.lineTo(ex*sx+k*40-H*.5,H);x.fill()}x.globalAlpha=1}
  x.save();x.beginPath();x.rect(0,0,10*sx,H);x.rect(110*sx,0,10*sx,H);x.clip();
  for(const [ex,rot] of[[5,-PI/2],[115,PI/2]]){x.save();x.translate(ex*sx,H/2);x.rotate(rot);x.font='700 '+Math.round(6.6*sx)+'px Fredoka, Arial Black, sans-serif';
    const w=x.measureText('EAGLES').width,k=Math.min(1,H*.8/w);x.scale(k,1);x.textAlign='center';x.textBaseline='middle';x.lineWidth=12;x.strokeStyle='#A5ACAF';x.strokeText('EAGLES',0,4);x.fillStyle='#fff';x.fillText('EAGLES',0,4);x.restore()}x.restore();
  x.fillStyle='#fff';for(let yd=10;yd<=110;yd+=5)x.fillRect(yd*sx-2,0,4,H);
  for(let yd=11;yd<110;yd++){if(yd%5===0)continue;for(const y of[.6,H/2-3.08*sy,H/2+3.08*sy,H-.6])x.fillRect(yd*sx-1.5,y-(y<10||y>H-10?0:9),3,y<10||y>H-10?14:18)}
  x.fillRect(0,0,W,5);x.fillRect(0,H-5,W,5);x.fillRect(0,0,5,H);x.fillRect(W-5,0,5,H);
  x.font='700 '+Math.round(2*sy)+'px Arial Black, Arial, sans-serif';x.textAlign='center';x.textBaseline='middle';
  for(let yl=10;yl<=90;yl+=10){const v=yl<=50?yl:100-yl,px=(10+yl)*sx;for(const [y,r] of[[H-12*sy,0],[12*sy,PI]]){x.save();x.translate(px,y);x.rotate(r);x.fillText(String(v).split('').join(' '),0,0);x.restore()}}
  // midfield: PHILADELPHIA wordmark across the 50, reading from behind the offense
  x.save();x.translate(W/2,H/2);x.rotate(PI/2);x.font='700 '+Math.round(3.6*sy)+'px Fredoka, Arial Black, sans-serif';x.textAlign='center';x.textBaseline='middle';
  const mw=x.measureText('PHILADELPHIA').width,mk=Math.min(1,25*sy/mw);x.scale(mk,1);x.lineJoin='round';x.lineWidth=16;x.strokeStyle=MG;x.strokeText('PHILADELPHIA',0,3);x.lineWidth=5;x.strokeStyle='#A5ACAF';x.strokeText('PHILADELPHIA',0,3);x.fillStyle='#fff';x.fillText('PHILADELPHIA',0,3);x.restore();
  R3.fieldTex.image=c;R3.fieldTex.needsUpdate=true}
// a Philly crowd: mostly midnight green, silver, white and black, with a pocket of away fans
function colorCrowd(home,away){const A=TM(away==='PHI'?home:away),c=new THREE.Color(),cols=['#004C54','#004C54','#004C54','#00606a','#004C54','#A5ACAF','#A5ACAF','#ffffff','#ffffff','#111111','#1b1b1b'];
  for(let i=0;i<R3.crowdN;i++){const awayFan=Math.random()<.13;c.set(Math.random()<.04?'#e8c39e':awayFan?(Math.random()<.65?A[3]:A[4]):cols[Math.floor(Math.random()*cols.length)]);c.offsetHSL(0,0,(Math.random()-.5)*.08);R3.crowd.setColorAt(i,c)}R3.crowd.instanceColor.needsUpdate=true}
// a player: outer group turns, inner body tips over when tackled
function figure(mat){const g=new THREE.Group(),body=new THREE.Group();g.add(body);const box=(w,h,d,m,x,y,z)=>{const s=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);s.position.set(x,y,z);s.castShadow=true;return s};
  const leg=k=>{const p=new THREE.Group();p.position.set(0,1.0,k*.2);p.add(box(.3,.62,.3,mat.pants,0,-.3,0),box(.27,.42,.27,mat.sock,0,-.78,0),box(.36,.14,.3,mat.shoe,.05,-1,0));body.add(p);return p};
  const arm=k=>{const p=new THREE.Group();p.position.set(0,1.72,k*.5);p.add(box(.22,.62,.22,mat.jersey,0,-.3,0),box(.2,.22,.2,mat.glove,0,-.68,0));body.add(p);return p};
  const L=[leg(-1),leg(1)],A=[arm(-1),arm(1)];
  body.add(box(.5,.72,.66,mat.jersey,0,1.36,0),box(.62,.26,1.0,mat.pads,0,1.76,0),box(.48,.12,.62,mat.pants,0,1.02,0));
  const head=new THREE.Mesh(new THREE.SphereGeometry(.3,12,10),mat.helmet);head.position.set(0,2.08,0);head.castShadow=true;body.add(head,box(.08,.2,.36,mat.mask,.27,2.0,0));
  return{g,body,L,A,x:0,z:0,vx:0,vz:0,ph:Math.random()*6,fall:0,fallT:-1,face:0,jump:0}}
function teamMats(id,away){const t=TM(id),M=c=>new THREE.MeshLambertMaterial({color:c});
  return{jersey:M(away?'#f4f4f4':t[3]),pads:M(away?t[3]:t[3]),pants:M(t[6]),sock:M(away?'#f4f4f4':t[3]),shoe:M('#1a1a1a'),glove:M(away?t[3]:'#f4f4f4'),helmet:new THREE.MeshPhongMaterial({color:t[5],shininess:90,specular:'#555'}),mask:M('#9aa0a6')}}
function setupTeams(){const key=G.teams.h+G.teams.g+G.home;if(R3.teamKey===key)return;R3.teamKey=key;
  for(const k in R3.players)R3.scene.remove(R3.players[k].g);R3.players={};
  const homeId=G.teams[G.home],awayId=G.teams[other(G.home)];colorCrowd(homeId,awayId);
  R3.mats={h:teamMats(G.teams.h,G.home!=='h'),g:teamMats(G.teams.g,G.home!=='g')};
  for(const side of['h','g'])for(const r of OFFR.concat(DEFR)){const p=figure(R3.mats[side]);R3.players[side+r]=p;R3.scene.add(p.g);p.g.visible=false}}
// show the 22 players on the field for the current offense
function placeFormation(ballOn,kind){const X=-50+ballOn,F=formation(X,kind),off=curOff(),def=other(off);
  for(const k in R3.players)R3.players[k].g.visible=false;
  for(const r of OFFR){const p=R3.players[off+r];p.g.visible=true;p.x=F[r][0];p.z=F[r][1];p.vx=p.vz=0;p.face=0;p.fall=0;p.fallT=-1;p.jump=0;p.lunge=null;p.celebrate=false}
  for(const r of DEFR){const p=R3.players[def+r];p.g.visible=true;p.x=F[r][0];p.z=F[r][1];p.vx=p.vz=0;p.face=PI;p.fall=0;p.fallT=-1;p.jump=0;p.lunge=null;p.celebrate=false}
  R3.F=F;R3.X=X}
function curOff(){return A.on&&A.ev?A.ev.off:G.off}
// ---------- animation runtime ----------
const A={on:false,t:0,ev:null,P:null,banner:false,tackled:false,done:null,fwT:-1,seenN:-1,whistled:false};
function sampleKeys(k,t){if(t<=k[0].t)return[k[0].x,k[0].z,0,0];for(let i=1;i<k.length;i++)if(t<=k[i].t){const a=k[i-1],b=k[i],u=(t-a.t)/Math.max(1e-4,b.t-a.t),dt=b.t-a.t;return[a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u,(b.x-a.x)/dt,(b.z-a.z)/dt]}const l=k[k.length-1];return[l.x,l.z,0,0]}
function startAnim(ev){A.on=true;A.t=0;A.ev=ev;A.P=plan(ev);A.banner=false;A.tackled=false;A.whistled=false;A.fwT=-1;
  placeFormation(ev.kind==='xp'?85:ev.x0,ev.kind);if(A.P.kick==null)whistleSoon();roar(.15)}
function whistleSoon(){}
function holderAt(t){let who='C';for(const h of A.P.hold)if(h.t<=t)who=h.who;return who}
function flightAt(t){for(const f of A.P.flights)if(t>=f.t0&&t<=f.t1)return f;return null}
function updateAnim(dt){const P=A.P,ev=A.ev,t=(A.t+=dt),off=ev.off,def=other(off),pl=R3.players;
  const get=r=>OFFR.includes(r)?pl[off+r]:pl[def+r];
  const fl=flightAt(t);let holder=fl?null:holderAt(t);
  let carrier=holder&&holder!=='G'&&holder!=='C'?get(holder):null;
  const target=fl?{x:fl.to[0],z:fl.to[2]}:carrier?{x:carrier.x,z:carrier.z}:{x:R3.ball.position.x,z:R3.ball.position.z};
  const carrierIsDef=holder&&DEFR.includes(holder),postSnap=t>.3,live=carrier&&holder!=='QB'||fl&&t>(P.tThrow||9)||holder==='G';
  const step=(p,tx,tz,sp,stop)=>{const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);if(d<(stop||.05)){p.vx*=.8;p.vz*=.8}else{const s=Math.min(sp,d/dt*.5);p.vx+=(dx/d*s-p.vx)*Math.min(1,dt*8);p.vz+=(dz/d*s-p.vz)*Math.min(1,dt*8)}p.x+=p.vx*dt;p.z+=p.vz*dt};
  const qb=get('QB'),def0=DPL[ev.d]?ev.d:'man',blitzers=def0==='blitz'?['LB1','LB3','SS']:def0==='zblitz'?['LB1','DE2']:def0==='stuff'?['LB2']:[];
  for(const r of OFFR.concat(DEFR)){const isOff=OFFR.includes(r),p=get(r);if(!p)continue;
    if(p.fallT>=0){p.fall=Math.min(1,p.fall+dt*4);p.vx*=.9;p.vz*=.9;continue}
    if(p.lunge){const L=p.lunge,u=clamp((t-L.t0)/(L.t1-L.t0),0,1);p.x=L.fx+(L.tx-L.fx)*u;p.z=L.fz+(L.tz-L.fz)*u;p.vx=(L.tx-L.fx)/.35;p.vz=(L.tz-L.fz)/.35;if(u>=1){p.fallT=t;p.lunge=null}continue}
    const k=P.keys[r];if(k&&(t<=k[k.length-1].t+.05||r===holder)){const s=sampleKeys(k,t);p.x=s[0];p.z=s[1];p.vx=s[2];p.vz=s[3];continue}
    if(P.kind==='fg'||P.kind==='xp'||P.kind==='punt'){if(isOff){if(['LT','LG','C','RG','RT'].includes(r))step(p,R3.F[r][0]+.3,R3.F[r][1],1);else if(P.kind==='punt'&&t>P.kick)step(p,target.x-3,p.z,6,2)}else step(p,t<P.kick+.4?R3.F.QB[0]+2:target.x+(DEFR.indexOf(r)-5)*.8,t<P.kick+.4?p.z*.9:target.z+(DEFR.indexOf(r)-5),t<P.kick+.4?2.2:6,1.5);continue}
    if(!postSnap)continue;
    const pursue=(sp,stop)=>step(p,target.x,target.z,sp,stop||1);
    if(isOff){
      if(carrierIsDef){pursue(7.2,1.2);continue}
      if(['LT','LG','C','RG','RT'].includes(r)){if(live&&carrier&&carrier.x>R3.X+2)step(p,carrier.x-2,carrier.z+(OFFR.indexOf(r)-2)*1.5,4,1.5);else step(p,R3.F[r][0]+(OPL[ev.o]&&OPL[ev.o].k==='run'?1.4:-.6),R3.F[r][1],2)}
      else if(r==='QB'){if(live)step(p,p.x+.5,p.z,1)}
      else if(live&&carrier&&carrier!==p)step(p,carrier.x+3,carrier.z+(r==='X'?-3:3),6.5,2.5);
      else step(p,R3.F[r][0]+(OPL[ev.o]&&OPL[ev.o].k==='run'?4:16),R3.F[r][1]*1.02,7.4);continue}
    if(carrierIsDef&&carrier!==p){step(p,carrier.x-2,carrier.z+(DEFR.indexOf(r)-5)*1.2,6,2);continue}
    const isDL=['DE1','DT1','DT2','DE2'].includes(r);
    if(live){pursue(isDL?5.2:['CB1','CB2','FS','SS'].includes(r)?7.9:7.2,.9);continue}
    if(isDL||blitzers.includes(r)){const blocked=isDL&&!blitzers.includes(r);step(p,qb.x+1,qb.z+(DEFR.indexOf(r)-1.5)*.7,blocked?1.4:5.4,1.3);continue}
    const covered=Object.keys(COVER).find(o=>COVER[o]===r);
    if((r==='FS'&&ev.dbl&&ev.dbl!=='none')){const o=get(ev.dbl);step(p,o.x+2.2,o.z-.8,8,.6);continue}
    if(covered&&(def0==='man'||def0==='blitz'||def0==='stuff')){const o=get(covered);step(p,o.x+1.4,o.z*.95,7.8,.4);continue}
    if(['FS','SS'].includes(r)){step(p,R3.F[r][0]+(def0==='prevent'?10:5),R3.F[r][1],3.2);continue}
    if(covered){const o=get(covered);step(p,Math.max(R3.F[r][0]+(def0==='prevent'?6:2),o.x+2),R3.F[r][1]*.8+o.z*.2,5.5,.5);continue}
    step(p,R3.F[r][0]+2,R3.F[r][1],2)}
  // the tackle: nearest player on the other team lunges in
  if(P.tackle&&!A.tackled&&t>=P.tackle.t-.3){A.tackled=true;const c=get(P.tackle.who);const foes=P.carrierTeam==='def'?OFFR.map(r=>pl[off+r]):DEFR.map(r=>pl[def+r]);
    let best=P.tackle.by?get(P.tackle.by):null,bd=1e9;if(!best)for(const f of foes){const d=Math.hypot(f.x-c.x,f.z-c.z);if(d<bd){bd=d;best=f}}
    if(best){const ck=P.keys[P.tackle.who],end=ck?sampleKeys(ck,P.tackle.t):[c.x,c.z];best.lunge={t0:t,t1:t+.32,fx:best.x,fz:best.z,tx:end[0]-.3*Math.sign(best.x-end[0]||1),tz:end[1]+.3}}
}
  if(P.tackle&&t>=P.tackle.t+.05){const c=get(P.tackle.who);if(c.fallT<0)c.fallT=t}
  if(P.recover&&t>=P.recover.t&&!A.rec){A.rec=true;let best=null,bd=1e9;for(const r of DEFR){const f=pl[def+r],d=Math.hypot(f.x-P.recover.x,f.z-P.recover.z);if(d<bd){bd=d;best=f}}if(best)best.lunge={t0:t,t1:t+.35,fx:best.x,fz:best.z,tx:P.recover.x,tz:P.recover.z}}
  // ball
  const b=R3.ball;if(fl){const u=clamp((t-fl.t0)/(fl.t1-fl.t0),0,1);b.position.set(fl.from[0]+(fl.to[0]-fl.from[0])*u,fl.from[1]+(fl.to[1]-fl.from[1])*u+4*fl.h*u*(1-u),fl.from[2]+(fl.to[2]-fl.from[2])*u);
      b.rotation.set(0,-Math.atan2(fl.to[2]-fl.from[2],fl.to[0]-fl.from[0]),P.kick!=null?t*14:Math.sin(u*PI)*.4-.2);b.rotation.x=t*(P.kick!=null?0:22)}
  else if(holder==='G'){b.position.y=Math.max(.18,b.position.y-dt*3)}
  else if(holder==='C'){const c=get('C');b.position.set(c.x+.55,.3,c.z)}
  else if(carrier){const f=carrier.face;b.position.set(carrier.x+Math.cos(f)*.4,carrier.fallT>=0?.4:1.25,carrier.z-Math.sin(f)*.4);b.rotation.set(0,-f,0)}
  // banner and celebration
  if(!A.banner&&t>=P.tBanner){A.banner=true;showResult(ev,P)}
  if(A.fwT>=0)updateFireworks(dt);
  if(t>=P.end&&A.on){A.on=false;const d=A.done;A.done=null;d&&d()}}
function showResult(ev,P){const big=ev.td||ev.td2||ev.six||ev.kind==='int'||ev.kind==='sack'||ev.kind==='fum'||(ev.kind==='fg'&&ev.good)||ev.yards>=20||ev.text==='SAFETY!';
  const offT=TM(G.teams[ev.off]),defT=TM(G.teams[other(ev.off)]);
  const call=(ev.o==='fg'||ev.o==='xp'||ev.o==='punt')?offT[0]+' '+OPL[ev.o].n.toLowerCase():offT[0]+': '+OPL[ev.o].n+(OPL[ev.o].pick?' to the '+RCV[ev.t].n.toLowerCase():'')+'  ·  '+defT[0]+': '+DPL[ev.d].n+(ev.dbl&&ev.dbl!=='none'?', doubled the '+RCV[ev.dbl].n.toLowerCase():'');
  banner(ev.text,(ev.sub?ev.sub+'  ·  ':'')+call,P.end-P.tBanner+1500/1000>3?3200:2600,big?(ev.td||ev.td2||(ev.kind==='fg'&&ev.good)||ev.yards>=20?offT[3]:defT[3]):null);
  if(big){roar(1);R3.cheer=1;R3.cheerT=3}else{roar(.3);R3.cheer=.35;R3.cheerT=1.2}
  if(ev.td||ev.six||ev.td2){const side=ev.six?other(ev.off):ev.off,roles=ev.six?DEFR:OFFR;if(P.carrier&&R3.players[side+P.carrier])R3.players[side+P.carrier].celebrate=true;for(const r of roles)if(Math.random()<.35)R3.players[side+r].celebrate=true}
  if(ev.td||ev.six||ev.td2||(ev.kind==='fg'&&ev.good)){fireworks(ev.six?-55:55,ev.six?TM(G.teams[other(ev.off)]):offT);tone([523,659,784,1047],'triangle',.35,.08)}
  if(!(ev.kind==='fg'||ev.kind==='xp'||ev.kind==='punt'))whistle()}
function fireworks(x,t){const n=R3.fwP.length/3,cols=[new THREE.Color(t[3]).offsetHSL(0,0,.25),new THREE.Color(t[4]).offsetHSL(0,0,.15),new THREE.Color('#ffffff')];
  for(let i=0;i<n;i++){const burst=i%5,cx=x+(burst-2)*4,cy=22+burst%3*5,cz=(burst-2)*7;R3.fwP[i*3]=cx;R3.fwP[i*3+1]=cy;R3.fwP[i*3+2]=cz;
    const a=Math.random()*PI*2,b=Math.acos(2*Math.random()-1),s=6+Math.random()*7;R3.fwV[i*3]=Math.sin(b)*Math.cos(a)*s;R3.fwV[i*3+1]=Math.cos(b)*s;R3.fwV[i*3+2]=Math.sin(b)*Math.sin(a)*s;
    const c=cols[burst%3];R3.fwC[i*3]=c.r;R3.fwC[i*3+1]=c.g;R3.fwC[i*3+2]=c.b}
  A.fwT=0;R3.fw.visible=true;R3.fw.geometry.attributes.color.needsUpdate=true}
function updateFireworks(dt){A.fwT+=dt;const n=R3.fwP.length/3;for(let i=0;i<n;i++){R3.fwV[i*3+1]-=9*dt;for(let k=0;k<3;k++){R3.fwV[i*3+k]*=1-dt*1.2;R3.fwP[i*3+k]+=R3.fwV[i*3+k]*dt}}
  R3.fw.geometry.attributes.position.needsUpdate=true;R3.fw.material.opacity=clamp(1.6-A.fwT/1.5,0,1);if(A.fwT>2.6){R3.fw.visible=false;A.fwT=-1}}
function poseAll(dt){const pl=R3.players;for(const k in pl){const p=pl[k];if(!p.g.visible)continue;const sp=Math.hypot(p.vx,p.vz);
  if(sp>.6&&p.fallT<0)p.face+=(((Math.atan2(-p.vz,p.vx)-p.face+PI*3)%(PI*2))-PI)*Math.min(1,dt*10);
  p.ph+=dt*(2+sp*1.7);const sw=Math.min(1,sp/5)*.75;p.L[0].rotation.z=Math.sin(p.ph)*sw;p.L[1].rotation.z=-Math.sin(p.ph)*sw;
  const up=p.celebrate?PI*.92:0;p.A[0].rotation.z=up?up:-Math.sin(p.ph)*sw*.8;p.A[1].rotation.z=up?up:Math.sin(p.ph)*sw*.8;
  p.g.position.set(p.x,p.celebrate?Math.abs(Math.sin(performance.now()/160))*.5:0,p.z);p.g.rotation.y=p.face;p.body.rotation.z=-p.fall*PI/2*.96;p.body.position.y=p.fall*.25}}
function cameraUpdate(dt){const c=R3.cam,b=R3.ball.position,port=innerWidth<innerHeight;let fx,fz,fy=0,back=port?22:17,h=port?15:10;
  let ahead=port?9:8;if(L.on&&L.focus){const f=L.focus;back=port?25:18;h=port?21:11;ahead=port?9:8;
    if(f.ph===0){fx=L.X+3;fz=0}else{fx=f.x;fz=f.z*.7;if(f.air){const z=1+Math.min(.75,f.air[2]/40);fx=(f.x+f.air[0])/2;fz=(f.z+f.air[1])/2*.7;back*=z;h*=z;ahead*=.6}}}
  else if(A.on){fx=b.x;fz=b.z*.6;if(A.P.camKick){back=24;h=13;fx=Math.max(b.x-6,R3.X-4);fy=Math.min(b.y*.4,8)}}else{fx=R3.X+1;fz=0;back=port?20:15;h=port?17:13;ahead=port?8:5}
  const tx=fx-back,ty=h+fy*.5,tz=fz*.55,k=Math.min(1,dt*(L.on?2.6:A.on?3.2:2));c.x+=(tx-c.x)*k;c.y+=(ty-c.y)*k;c.z+=(tz-c.z)*k;c.lx+=(fx+ahead-c.lx)*k;c.ly+=(fy-c.ly)*k;c.lz+=(fz-c.lz)*k;
  const cam=R3.camera;cam.position.set(c.x,c.y,c.z);cam.lookAt(c.lx,c.ly,c.lz);
  const w=innerWidth,hh=innerHeight,pan=$('#fbPanel'),want=pan&&!pan.classList.contains('fbh')?Math.min(pan.offsetHeight,hh*.62)*.72:0;R3.offY+=(want-R3.offY)*Math.min(1,dt*5);
  if(R3.offY>1)cam.setViewOffset(w,hh,0,R3.offY,w,hh);else cam.clearViewOffset()}
function crowdUpdate(dt){if(R3.cheerT<=0&&R3.cheer<=0)return;R3.cheerT-=dt;if(R3.cheerT<=0)R3.cheer=Math.max(0,R3.cheer-dt*1.5);
  const a=R3.crowd.instanceMatrix.array,n=R3.crowdN,T=performance.now()/1000;for(let i=0;i<n;i++)a[i*16+13]=R3.cBase[i]+Math.max(0,Math.sin(T*11+R3.cPh[i]))*.42*R3.cheer;R3.crowd.instanceMatrix.needsUpdate=true}
function markers(){const s=A.on&&A.ev?A.ev.pre:G?snap():null;if(!s||!G||!G.off){R3.losM.visible=R3.fdM.visible=false;return}
  R3.losM.visible=true;R3.losM.position.x=-50+(A.on&&A.ev?(A.ev.kind==='xp'?85:A.ev.x0):s.ballOn);R3.fdM.visible=!s.pat&&s.ballOn+s.togo<100;R3.fdM.position.x=-50+s.ballOn+s.togo}
function frame(now){if(!open)return;raf=requestAnimationFrame(frame);const rdt=Math.min(.5,(now-(lastT||now))/1000),dt=Math.min(.05,rdt);lastT=now;if(!R3||!G||!G.teams.h||!G.teams.g||!G.home){if(R3)renderIdle(dt);return}
  if(L.on)liveFrame(rdt,dt);else if(A.on){let left=rdt*TS;while(left>1e-4&&A.on){const d=Math.min(.05,left);updateAnim(d);left-=d}}poseAll(dt);markers();cameraUpdate(rdt);crowdUpdate(dt);resize3D();R3.renderer.render(R3.scene,R3.camera)}
function renderIdle(dt){const T=performance.now()/1000,c=R3.camera;c.position.set(Math.cos(T*.06)*95,34,Math.sin(T*.06)*70);c.lookAt(0,0,0);c.clearViewOffset();crowdUpdate(dt);resize3D();R3.renderer.render(R3.scene,c)}
let lastW=0,lastH=0;function resize3D(){const w=innerWidth,h=innerHeight;if(w===lastW&&h===lastH)return;lastW=w;lastH=h;R3.renderer.setSize(w,h,false);R3.camera.aspect=w/h;R3.camera.fov=w<h?72:50;R3.camera.updateProjectionMatrix()}
function drawBoard(s){if(!R3||!G||!G.home)return;const c=R3.boardC,x=c.getContext('2d'),aw=other(G.home),H=TM(G.teams[G.home]),Aw=TM(G.teams[aw]);
  x.fillStyle='#05080d';x.fillRect(0,0,1024,320);const blk=(t,sc,px)=>{x.fillStyle=t[3];x.fillRect(px,40,380,170);x.fillStyle=t[4];x.fillRect(px,200,380,10);x.fillStyle='#fff';x.font='700 70px Fredoka, Arial Black, sans-serif';x.textAlign='left';x.fillText(t[0],px+24,150);x.textAlign='right';x.font='700 120px Fredoka, Arial Black, sans-serif';x.fillText(sc,px+360,170)};
  blk(Aw,s.score[aw],30);blk(H,s.score[G.home],614);x.fillStyle='#ffd400';x.textAlign='center';x.font='700 54px Fredoka, Arial Black, sans-serif';x.fillText(s.ot?'OT':qText(s.clock),512,110);x.fillStyle='#fff';x.font='600 46px Fredoka, Arial, sans-serif';x.fillText(s.ot?'':clockText(s.clock),512,170);
  x.fillStyle='#9fb3c8';x.font='600 34px Fredoka, Arial, sans-serif';x.fillText('LINCOLN FINANCIAL FIELD',512,280);R3.boardTex.needsUpdate=true}
const qText=c=>'Q'+Math.min(4,Math.floor((3600-c)/900)+1);
function clockText(c){const q=Math.min(4,Math.floor((3600-c)/900)+1),rem=Math.max(0,c-(4-q)*900);return Math.floor(rem/60)+':'+String(Math.round(rem%60)).padStart(2,'0')}

// ---------- UI ----------
const CSS=`#fb{position:fixed;inset:0;z-index:60;background:#05080f;color:#fff;font-family:Fredoka,system-ui,sans-serif;overflow:hidden;touch-action:manipulation;-webkit-user-select:none;user-select:none}
#fb.fbh,#fb .fbh{display:none!important}#fbc{position:absolute;inset:0;width:100%;height:100%;display:block}
#fbBug{position:absolute;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);display:flex;align-items:stretch;border-radius:12px;overflow:hidden;box-shadow:0 6px 24px #0008;background:#0d141f;font-weight:700;white-space:nowrap;max-width:calc(100vw - 104px)}
#fbBug .tm{display:flex;align-items:center;gap:7px;padding:6px 10px;font-size:15px;position:relative}#fbBug .tm b{font-size:22px;min-width:26px;text-align:right}
#fbBug .tm i{position:absolute;bottom:3px;left:10px;right:10px;height:3px;border-radius:2px;background:#ffd400;display:none}#fbBug .tm.has i{display:block}
#fbBug .mid{display:flex;flex-direction:column;justify-content:center;align-items:center;padding:2px 10px;background:#17202e;font-size:13px;line-height:1.15;min-width:58px}#fbBug .mid span:first-child{color:#ffd400}
#fbBug .dd{display:flex;align-items:center;padding:0 10px;background:#ffd400;color:#111;font-size:14px}
#fbSubL{position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 50px);font-size:13px;background:#0009;padding:3px 10px;border-radius:9px;white-space:nowrap;font-weight:600}
.fbIcon{position:absolute;top:max(10px,env(safe-area-inset-top));width:40px;height:40px;border-radius:12px;border:0;background:#0d141fd0;color:#fff;font:700 18px Fredoka,system-ui;cursor:pointer}
#fbX{left:10px}#fbMute{right:10px}
#fbBanner{position:absolute;left:50%;top:28%;transform:translate(-50%,-50%) scale(.8);opacity:0;text-align:center;pointer-events:none;transition:opacity .25s,transform .35s cubic-bezier(.2,1.6,.4,1);width:min(92vw,560px)}
#fbBanner.on{opacity:1;transform:translate(-50%,-50%) scale(1)}#fbBanner b{display:inline-block;font-size:clamp(30px,9vw,56px);font-weight:700;letter-spacing:.5px;padding:6px 22px;border-radius:16px;background:#0d141fe8;text-shadow:0 3px 0 #0006;box-shadow:0 10px 40px #000a}
#fbBanner small{display:block;margin-top:8px;font:600 14px Nunito,system-ui,sans-serif;background:#000b;border-radius:10px;padding:6px 10px}
#fbPanel{position:absolute;left:0;right:0;bottom:0;padding:12px 12px max(12px,env(safe-area-inset-bottom));background:linear-gradient(#0b111bf0,#070b12fa);border-top:1px solid #ffffff1c;border-radius:20px 20px 0 0;box-shadow:0 -10px 40px #0009;max-height:64vh;overflow:auto}
#fbPanel .ph{display:flex;align-items:center;gap:10px;margin-bottom:10px}#fbRole{font-size:12px;font-weight:700;padding:4px 9px;border-radius:8px;letter-spacing:1px}
#fbHead{flex:1;font-size:18px;font-weight:600}#fbPC{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:700;background:conic-gradient(#ffd400 var(--p,100%),#ffffff22 0);position:relative}#fbPC span{position:absolute;inset:4px;border-radius:50%;background:#0b111b;display:grid;place-items:center;font-size:14px}
.fbCards{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}@media(min-width:700px){.fbCards{grid-template-columns:repeat(4,1fr)}}
.fbCard{display:flex;gap:9px;align-items:center;text-align:left;border:2px solid #ffffff1a;border-radius:14px;background:#151e2c;color:#fff;padding:7px;cursor:pointer;font:inherit;min-height:52px;transition:transform .08s,border-color .15s,background .15s}
.fbCard:active{transform:scale(.97)}.fbCard[aria-pressed=true]{border-color:#ffd400;background:#24304a}.fbCard svg{flex:0 0 52px;height:38px;background:#2b6b32;border-radius:8px}
.fbCard b{display:block;font-size:15px}.fbCard small{display:block;font:600 12px Nunito,system-ui;color:#a9b6c8}
.fbChips{display:flex;flex-wrap:wrap;gap:7px;margin-top:10px}.fbChips .lbl{width:100%;font-size:14px;color:#cdd6e2}
.fbChip{border:2px solid #ffffff22;background:#151e2c;color:#fff;border-radius:12px;padding:7px 11px;font:600 14px Fredoka,system-ui;cursor:pointer}.fbChip small{display:block;font:600 11px Nunito,system-ui;color:#a9b6c8}.fbChip[aria-pressed=true]{border-color:#ffd400;background:#24304a}
.fbGo{display:block;width:100%;margin-top:12px;min-height:54px;border:0;border-radius:14px;background:#ffd400;color:#111;font:700 20px Fredoka,system-ui;box-shadow:0 4px 0 #b39500;cursor:pointer}.fbGo:disabled{opacity:.4}
.fbMeter{position:relative;height:22px;margin:12px 4px 2px;border-radius:11px;background:linear-gradient(90deg,#c0392b,#e67e22 30%,#2ecc71 44%,#2ecc71 56%,#e67e22 70%,#c0392b)}.fbMeter b{position:absolute;left:46%;width:8%;top:-3px;bottom:-3px;border:3px solid #ffd400;border-radius:8px}
.fbMeter i{position:absolute;top:-6px;bottom:-6px;width:6px;margin-left:-3px;background:#fff;border-radius:3px;box-shadow:0 0 6px #000}.fbMeterL{display:block;text-align:center;font:600 12px Nunito,system-ui;color:#cdd6e2}
.fbWait{text-align:center;padding:18px 8px;font-size:17px;color:#dfe6ef}.fbWait .dots::after{content:'…';animation:fbd 1s infinite}@keyframes fbd{50%{opacity:.2}}
#fbScr{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;background:radial-gradient(ellipse at 50% 30%,#0d1a2bcc,#03060bf2)}
.fbBox{width:min(560px,100%);max-height:100%;overflow:auto;text-align:center}.fbBox h1{font-size:clamp(30px,9vw,46px);margin:4px 0;line-height:1.05;letter-spacing:.5px}.fbBox h1 em{font-style:normal;color:#ffd400}
.fbBox p{font:600 15px Nunito,system-ui;color:#c4cfdc;margin:8px auto 16px;max-width:430px}.fbBtns{display:flex;flex-direction:column;gap:10px}
.fbB{min-height:54px;border:0;border-radius:14px;font:600 19px Fredoka,system-ui;cursor:pointer;background:#ffd400;color:#111;box-shadow:0 4px 0 #b39500}.fbB.alt{background:#1b2636;color:#fff;box-shadow:0 4px 0 #0c121b}
.fbRow{display:flex;gap:8px}.fbRow input{flex:1;min-width:0;min-height:54px;border-radius:14px;border:2px solid #ffffff33;background:#0e1520;color:#fff;font:700 24px Fredoka,system-ui;text-align:center;letter-spacing:6px;text-transform:uppercase}
.fbStatus{min-height:22px;font:600 14px Nunito,system-ui;color:#ffd400;margin-top:10px}.fbCode{font-size:64px;font-weight:700;letter-spacing:10px;color:#ffd400;margin:6px 0}
.fbTeams{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0 12px}@media(min-width:600px){.fbTeams{grid-template-columns:repeat(6,1fr)}}
.fbTeam{border:2px solid transparent;border-radius:12px;padding:6px 2px 5px;color:#fff;cursor:pointer;font:inherit;position:relative;overflow:hidden;box-shadow:inset 0 -6px 0 var(--t2)}
.fbTeam b{display:block;font-size:17px}.fbTeam small{display:block;font:700 10px Nunito,system-ui;opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fbTeam[aria-pressed=true]{border-color:#ffd400;transform:scale(1.04);box-shadow:inset 0 -6px 0 var(--t2),0 0 0 3px #ffd40066}.fbTeam:disabled{opacity:.25}.fbTeam .tag{position:absolute;top:2px;right:3px;font-size:9px;background:#000a;border-radius:5px;padding:1px 3px}
.fbVs{display:flex;align-items:center;justify-content:center;gap:14px;margin:10px 0}.fbVs .tb{width:118px;padding:12px 6px;border-radius:16px;box-shadow:inset 0 -8px 0 var(--t2)}.fbVs .tb b{display:block;font-size:30px}.fbVs .tb small{font:700 12px Nunito,system-ui}.fbVs .tb em{display:block;font-style:normal;font-size:12px;background:#0006;border-radius:7px;margin-top:6px;padding:2px}
.fbCoin{width:86px;height:86px;margin:14px auto;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3b0,#d9a520 55%,#8a6408);box-shadow:0 0 30px #ffd40066;animation:fbflip 1.1s ease-out 3}@keyframes fbflip{0%{transform:rotateX(0) translateY(0)}50%{transform:rotateX(900deg) translateY(-60px)}100%{transform:rotateX(1800deg) translateY(0)}}
#fbc{touch-action:none}#fbLive{position:absolute;inset:0;pointer-events:none}
.fbBub{position:absolute;left:0;top:0;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;border:3px solid #fff;background:#35d46a;color:#0b111b;font:700 14px Fredoka,system-ui,sans-serif;pointer-events:auto;display:none;place-items:center;box-shadow:0 4px 14px #000a;cursor:pointer;touch-action:none;padding:0;line-height:1}
.fbBub[data-o="1"]{background:#ffc531}.fbBub[data-o="0"]{background:#ff5a4f;color:#fff}.fbBub small{display:block;font:700 10px Nunito,system-ui;opacity:.8}
#fbJoy{position:absolute;display:none;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:3px solid #ffffff66;background:#ffffff14;pointer-events:none}
#fbJoy i{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:#ffffffb0;box-shadow:0 2px 10px #0008}#fbJoy i.full{background:#ffd400}
.fbAct{position:absolute;right:max(16px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom));width:88px;height:88px;border-radius:50%;border:0;background:#ffd400;color:#111;font:700 18px Fredoka,system-ui;box-shadow:0 5px 0 #b39500,0 8px 22px #0008;pointer-events:auto;touch-action:none;display:none;cursor:pointer}
.fbAct.cd{opacity:.4}#fbSwitch{background:#4fc3ff;box-shadow:0 5px 0 #2a7fae,0 8px 22px #0008}
#fbHint{position:absolute;left:50%;bottom:max(122px,calc(env(safe-area-inset-bottom) + 110px));transform:translateX(-50%);background:#000b;border-radius:12px;padding:7px 12px;font:600 14px Nunito,system-ui;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis;display:none}
.fbStats{display:grid;grid-template-columns:1fr auto 1fr;gap:6px 12px;font:700 15px Nunito,system-ui;margin:12px auto;max-width:340px}.fbStats span:nth-child(3n+2){color:#8fa0b5;font-size:13px}`;
function injectUI(){if($('#fb'))return;const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  const d=document.createElement('div');d.id='fb';d.className='fbh';d.innerHTML=`<canvas id="fbc"></canvas>
  <div id="fbBug" class="fbh"><div class="tm" id="fbTA"><span></span><b></b><i></i></div><div class="tm" id="fbTH"><span></span><b></b><i></i></div><div class="mid"><span id="fbQ">Q1</span><span id="fbClk">15:00</span></div><div class="dd" id="fbDD">1st &amp; 10</div></div>
  <div id="fbSubL" class="fbh"></div>
  <button class="fbIcon" id="fbX" type="button" aria-label="Leave football">✕</button><button class="fbIcon" id="fbMute" type="button" aria-label="Sound">🔊</button>
  <div id="fbBanner" aria-live="polite"><b></b><small></small></div>
  <div id="fbLive" class="fbh"><div id="fbBubs">${ELIG.map(r=>`<button class="fbBub" type="button" data-r="${r}" aria-label="Throw to ${RCV[r].n}">${BLBL[r]}<small>${r==='X'?'left':r==='Z'?'right':''}</small></button>`).join('')}</div>
  <div id="fbJoy"><i></i></div><div id="fbHint"></div><button class="fbAct" id="fbJuke" type="button">JUKE</button><button class="fbAct" id="fbSwitch" type="button">SWITCH</button></div>
  <div id="fbPanel" class="fbh"></div><div id="fbScr"></div>`;document.body.appendChild(d);
  for(const b of d.querySelectorAll('.fbBub'))b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();tryThrow(b.dataset.r)});
  $('#fbJuke').addEventListener('pointerdown',e=>{e.preventDefault();L.jc++;audio()});$('#fbSwitch').addEventListener('pointerdown',e=>{e.preventDefault();L.wc++;audio()});
  const cv=$('#fbc');cv.addEventListener('pointerdown',joyStart);cv.addEventListener('pointermove',joyMove);cv.addEventListener('pointerup',joyEnd);cv.addEventListener('pointercancel',joyEnd);
  addEventListener('keydown',e=>onKey(e,true));addEventListener('keyup',e=>onKey(e,false));addEventListener('blur',()=>L.keys.clear());
  $('#fbX').onclick=()=>{if(G&&G.phase!=='over'&&G.phase!=='teams'&&!$('#fbX').dataset.sure){$('#fbX').dataset.sure=1;banner('Leave the game?','Tap ✕ again to leave',2000);setTimeout(()=>delete $('#fbX').dataset.sure,2200);return}close()};
  $('#fbMute').onclick=()=>{SND.muted=!SND.muted;try{localStorage.setItem('fb-muted',SND.muted?'1':'0')}catch(e){}$('#fbMute').textContent=SND.muted?'🔇':'🔊';crowd(SND.muted?0:.07)};
  $('#fbMute').textContent=SND.muted?'🔇':'🔊';
  d.addEventListener('click',e=>{if(e.target.closest('button'))audio()},true)}
let bannerT=0;function banner(t,s,ms,color){const b=$('#fbBanner');b.querySelector('b').textContent=t;b.querySelector('b').style.background=color?color:'#0d141fe8';const sm=b.querySelector('small');sm.textContent=s||'';sm.style.display=s?'block':'none';
  b.classList.add('on');clearTimeout(bannerT);bannerT=setTimeout(()=>b.classList.remove('on'),ms||2400)}
function status(t){const s=$('#fbStatus');if(s)s.textContent=t}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function screen(name){const S=$('#fbScr');S.classList.remove('fbh');$('#fbPanel').classList.add('fbh');$('#fbBug').classList.add('fbh');$('#fbSubL').classList.add('fbh');
  if(name==='start'){S.innerHTML=`<div class="fbBox"><h1>Football at<br><em>the Linc</em></h1><p>Call a play, then play it live: run the ball or tap a receiver to throw. On defense, chase down the ball carrier. 5 drives each, most points wins.</p>
    <div class="fbBtns"><button class="fbB" id="fbSolo">Play vs computer</button><button class="fbB alt" id="fbHost">Host a 2-phone game</button>
    <div class="fbRow"><input id="fbJoinCode" maxlength="4" placeholder="CODE" autocomplete="off" aria-label="Game code"><button class="fbB alt" id="fbJoin" style="flex:0 0 110px">Join</button></div>
    <button class="fbB alt" id="fbBack">Back to Sinkhole City</button></div><div class="fbStatus" id="fbStatus"></div></div>`;
    $('#fbSolo').onclick=()=>{netClose();solo=true;me='h';clearTimers();G=newState();render()};$('#fbHost').onclick=host;$('#fbJoin').onclick=join;$('#fbBack').onclick=close;
    $('#fbJoinCode').onkeydown=e=>{if(e.key==='Enter')join()};return}
  if(name==='host'){S.innerHTML=`<div class="fbBox"><h1>2-phone game</h1><p>Have your partner open Football on their phone, then type this code next to Join:</p><div class="fbCode" id="fbCode"></div>
    <div class="fbStatus" id="fbStatus"></div><div class="fbBtns" style="margin-top:14px"><button class="fbB alt" id="fbCancel">Cancel</button></div></div>`;$('#fbCancel').onclick=()=>{netClose();screen('start')};return}}
function renderTeams(){const S=$('#fbScr');S.classList.remove('fbh');$('#fbPanel').classList.add('fbh');$('#fbBug').classList.add('fbh');
  const mine=G.teams[me],theirs=G.teams[other(me)],soloOpp=solo&&G.teams.h&&!G.teams.g;
  const title=soloOpp?'Pick the computer\'s team':mine?'Waiting for your partner…':'Pick your team';
  const note=solo?(soloOpp?'You are the '+TM(G.teams.h)[2]+'. Who do you want to play?':'Home field is decided by a coin toss.'):theirs?'Your partner picked the '+TM(theirs)[1]+' '+TM(theirs)[2]+'.':'Your partner is picking too.';
  S.innerHTML=`<div class="fbBox"><h1 style="font-size:30px">${esc(title)}</h1><p style="margin:4px auto 6px">${esc(note)}</p><div class="fbTeams" role="list">${TEAMS.map(t=>{
    const taken=solo?(soloOpp&&t[0]===G.teams.h):t[0]===theirs,sel=solo?false:t[0]===mine;
    return`<button class="fbTeam" style="background:${t[3]};--t2:${t[4]}" data-id="${t[0]}" ${taken?'disabled':''} aria-pressed="${sel}"><b>${t[0]}</b><small>${esc(t[2])}</small>${taken?'<span class="tag">'+(solo?'You':'Partner')+'</span>':''}</button>`}).join('')}</div>
    ${solo&&soloOpp?'<div class="fbBtns"><button class="fbB alt" id="fbRand">Random opponent</button></div>':''}</div>`;
  S.querySelectorAll('.fbTeam').forEach(b=>b.onclick=()=>pickTeam(b.dataset.id));
  const rb=$('#fbRand');if(rb)rb.onclick=()=>{const opts=TEAMS.filter(t=>t[0]!==G.teams.h);pickTeam(opts[Math.floor(Math.random()*opts.length)][0])};
  if(!solo&&!mine){try{const last=localStorage.getItem('fb-team');const b=last&&S.querySelector('[data-id="'+last+'"]');if(b&&!b.disabled)b.style.outline='2px dashed #ffffff88'}catch(e){}}}
function renderToss(){setupTeams();placeFormation(25,null);const S=$('#fbScr');S.classList.remove('fbh');$('#fbPanel').classList.add('fbh');const h=TM(G.teams[G.home]),a=TM(G.teams[other(G.home)]),f=TM(G.teams[G.first]);
  S.innerHTML=`<div class="fbBox"><h1 style="font-size:28px">Coin toss</h1><div class="fbCoin"></div>
  <div class="fbVs"><div class="tb" style="background:${a[3]};--t2:${a[4]}"><b>${a[0]}</b><small>${esc(a[2])}</small><em>Away${other(G.home)===me?' · You':''}</em></div><b style="font-size:22px">at</b>
  <div class="tb" style="background:${h[3]};--t2:${h[4]}"><b>${h[0]}</b><small>${esc(h[2])}</small><em>Home${G.home===me?' · You':''}</em></div></div>
  <p id="fbTossTxt" style="opacity:0;transition:opacity .4s">The ${esc(f[2])} get the ball first.</p></div>`;
  setTimeout(()=>{const t=$('#fbTossTxt');if(t)t.style.opacity=1},3000);roar(.4)}
function renderOver(){const S=$('#fbScr');S.classList.remove('fbh');$('#fbPanel').classList.add('fbh');const win=G.score.h>G.score.g?'h':'g',W=TM(G.teams[win]),hT=TM(G.teams.h),gT=TM(G.teams.g);
  const youWon=win===me;
  S.innerHTML=`<div class="fbBox"><p style="margin:0;color:#ffd400;font-size:14px">FINAL${G.ot?' · OVERTIME':''}</p><h1>${solo?(youWon?'You win!':'Computer wins'):(youWon?'You win!':'You lose!')}</h1>
  <div class="fbVs"><div class="tb" style="background:${hT[3]};--t2:${hT[4]}"><b>${G.score.h}</b><small>${esc(hT[1]+' '+hT[2])}</small><em>${me==='h'?'You':solo?'':'Partner'}</em></div><b>–</b>
  <div class="tb" style="background:${gT[3]};--t2:${gT[4]}"><b>${G.score.g}</b><small>${esc(gT[1]+' '+gT[2])}</small><em>${me==='g'?'You':solo?'Computer':'Partner'}</em></div></div>
  <div class="fbStats"><span>${G.stats.h.yds}</span><span>Yards</span><span>${G.stats.g.yds}</span><span>${G.stats.h.td}</span><span>Touchdowns</span><span>${G.stats.g.td}</span><span>${G.stats.h.to}</span><span>Turnovers</span><span>${G.stats.g.to}</span></div>
  <div class="fbBtns"><button class="fbB" id="fbAgain">Rematch (swap home field)</button><button class="fbB alt" id="fbNew">Pick new teams</button><button class="fbB alt" id="fbOut">Exit</button></div><div class="fbStatus" id="fbStatus"></div></div>`;
  $('#fbAgain').onclick=()=>{if(solo||me==='h')rematch();else{send({t:'again'});status('Asked the host phone for a rematch…')}};
  $('#fbNew').onclick=()=>{if(solo||me==='h'){clearTimers();const p=G;G=newState(p);G.teams={h:null,g:null};myTeam=null;push()}else status('The host phone picks new teams.')};$('#fbOut').onclick=close;
  if(youWon){fireworks(0,W);roar(1)}}
function ord(n){return['','1st','2nd','3rd','4th'][n]||n+'th'}
function bug(s){const aw=other(G.home),Hm=TM(G.teams[G.home]),Aw=TM(G.teams[aw]);
  const set=(el,t,sc,side)=>{el.style.background=t[3];el.style.boxShadow='inset 0 -4px 0 '+t[4];el.querySelector('span').textContent=t[0]+(side===me&&!solo?' (you)':side===me&&solo?' (you)':'');el.querySelector('b').textContent=sc;el.classList.toggle('has',s.off===side)};
  set($('#fbTA'),Aw,s.score[aw],aw);set($('#fbTH'),Hm,s.score[G.home],G.home);
  $('#fbQ').textContent=s.ot?'OT':qText(s.clock);$('#fbClk').textContent=s.ot?'':clockText(s.clock);
  const offT=TM(G.teams[s.off]),defT=TM(G.teams[other(s.off)]);
  $('#fbDD').textContent=s.pat?'Extra point':ord(s.down)+' & '+(s.ballOn+s.togo>=100?'Goal':s.togo);
  const on=s.ballOn<50?offT[0]+' '+s.ballOn:s.ballOn===50?'50':defT[0]+' '+(100-s.ballOn);
  $('#fbSubL').textContent=(s.ot?'Overtime':'Drive '+Math.min(DRIVES,s.drives[s.off]+1)+' of '+DRIVES)+' · '+offT[2]+' ball'+(s.pat?'':' on the '+on);
  $('#fbBug').classList.remove('fbh');$('#fbSubL').classList.remove('fbh');drawBoard(s)}
const SVG={in:'<path d="M26 31V7" /><circle cx="26" cy="33" r="2.4"/>',out:'<path d="M26 32Q44 30 47 8"/>',quick:'<path d="M7 24V16H14"/><path d="M45 24V16H38"/>',
  pa:'<path d="M26 32l3-3" stroke-dasharray="2 2"/><path d="M8 24V11L24 6"/>',deep:'<path d="M7 24V2"/><path d="M45 24V2"/>',screen:'<path d="M30 31Q42 35 47 27"/>',
  fg:'<path d="M20 4V14H32V4M26 14V30" stroke="#ffd400"/>',punt:'<path d="M10 30Q26 -8 44 26"/>',xp:'<path d="M20 4V14H32V4M26 14V30" stroke="#ffd400"/>',
  stuff:'<path d="M14 20V27M22 20V27M30 20V27M38 20V27"/>',blitz:'<path d="M12 12L20 30M26 10V30M40 12L32 30"/>',man:'<path d="M8 10V20M44 10V20M26 10V22"/>',
  zone:'<circle cx="14" cy="10" r="6" stroke-dasharray="2 2"/><circle cx="38" cy="10" r="6" stroke-dasharray="2 2"/>',prevent:'<path d="M8 4H44" stroke-dasharray="3 2"/><path d="M16 8V3M36 8V3"/>',zblitz:'<path d="M14 12L22 30"/><circle cx="34" cy="10" r="6" stroke-dasharray="2 2"/>'};
const svg=k=>`<svg viewBox="0 0 52 38" aria-hidden="true"><path d="M0 24H52" stroke="#ffffff55" stroke-width="1"/><g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${SVG[k]||''}</g></svg>`;
let sel={p:null,t:null,dbl:'none'},pcT=0,pcStart=0,shownN=-1;
function renderPanel(){const pan=$('#fbPanel');$('#fbScr').classList.add('fbh');pan.classList.remove('fbh');const off=G.off===me,myT=TM(G.teams[me]);
  const theirName=solo?'the computer':TM(G.teams[other(me)])[2];
  if(myCall&&G.n===myCall.n0||G.ready[me]){pan.innerHTML=`<div class="fbWait">Play called: <b>${esc((off?OPL:DPL)[(myCall||{}).p]?(off?OPL:DPL)[myCall.p].n:'')}</b><br>Waiting for ${esc(theirName)}<span class="dots"></span></div>`;stopPC();return}
  let list;if(off){list=G.pat?['xp','in','out','quick','pa','screen']:['in','out','quick','pa','deep','screen'];if(!G.pat&&G.down===4){list=list.concat(['punt']);if(fgP(117-G.ballOn)>0)list.push('fg')}}else list=Object.keys(DPL);
  const head=off?(G.pat?'Kick it, or go for 2?':G.down===4?'4th down: go for it, kick, or punt?':'Call your play'):'Call your defense';
  const ex=k=>k==='fg'?Math.round(fgP(117-G.ballOn)*100)+'% from '+(117-G.ballOn)+' yds':(off?OPL:DPL)[k].d;
  const P0=off?OPL[sel.p]:null,needT=false,runDir=off&&P0&&P0.k==='run';if(runDir&&sel.t!=='L'&&sel.t!=='R')sel.t='R';
  pan.innerHTML=`<div class="ph"><span id="fbRole" style="background:${myT[3]};box-shadow:inset 0 -3px 0 ${myT[4]}">${off?'OFFENSE':'DEFENSE'}</span><span id="fbHead">${esc(head)}</span>${solo?'':'<div id="fbPC"><span>30</span></div>'}</div>
   <div class="fbCards">${list.map(k=>`<button class="fbCard" data-k="${k}" aria-pressed="${sel.p===k}">${svg(k)}<span><b>${esc((off?OPL:DPL)[k].n)}</b><small>${esc(ex(k))}</small></span></button>`).join('')}</div>
   ${runDir?`<div class="fbChips"><span class="lbl">Run to the:</span>${['L','R'].map(r=>`<button class="fbChip" data-t="${r}" aria-pressed="${sel.t===r}">${r==='L'?'◀ Left':'Right ▶'}</button>`).join('')}</div>`:''}
   ${!off?`<div class="fbChips"><span class="lbl">Double-team a receiver?</span>${['none'].concat(Object.keys(RCV)).map(r=>`<button class="fbChip" data-d="${r}" aria-pressed="${sel.dbl===r}">${r==='none'?'Nobody':esc(RCV_SHORT[r])}</button>`).join('')}</div>`:''}
   ${off&&(sel.p==='fg'||sel.p==='xp')?'<div class="fbMeter" aria-hidden="true"><b></b><i id="fbNeedle"></i></div><small class="fbMeterL">Tap KICK when the needle is in the gold</small>':''}
   <button class="fbGo" id="fbGo" ${sel.p&&(!needT||sel.t)?'':'disabled'}>${off?(sel.p==='fg'||sel.p==='xp'?'KICK!':sel.p==='punt'?'Punt it':'Snap it!'):'Lock it in'}</button>`;
  pan.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{sel.p=b.dataset.k;renderPanel()});
  pan.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{sel.t=b.dataset.t;renderPanel()});
  pan.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{sel.dbl=b.dataset.d;renderPanel()});
  clearInterval(meterT);if($('#fbNeedle')){meterT0=performance.now();meterT=setInterval(()=>{const n=$('#fbNeedle');if(!n){clearInterval(meterT);return}n.style.left=(meterPos()*100).toFixed(1)+'%'},30)}
  $('#fbGo').onclick=()=>{const c=off?{p:sel.p,t:OPL[sel.p]&&OPL[sel.p].k==='run'?(sel.t==='L'?'L':'R'):'X'}:{p:sel.p,dbl:sel.dbl};if(off&&(sel.p==='fg'||sel.p==='xp')){c.acc=1-Math.abs(meterPos()-.5)*2;clearInterval(meterT)}c.n0=G.n;submitCall(c)};
  if(!solo)startPC()}
let meterT=0,meterT0=0;const meterPos=()=>(Math.sin((performance.now()-meterT0)/1000*3.4-PI/2)+1)/2;
function startPC(){if(pcStart&&pcN===G.n)return tickPC();pcN=G.n;pcStart=performance.now();clearInterval(pcT);pcT=setInterval(tickPC,250);tickPC()}
let pcN=-1;function stopPC(){clearInterval(pcT);pcStart=0}
function tickPC(){const left=Math.max(0,30-(performance.now()-pcStart)/1000),el=$('#fbPC');if(el){el.style.setProperty('--p',(left/30*100)+'%');el.querySelector('span').textContent=Math.ceil(left)}
  if(left<=0&&G.phase==='call'&&!G.ready[me]&&!(myCall&&myCall.n0===G.n)){stopPC();const off=G.off===me,c=cpuPickFor(off);c.n0=G.n;banner('Play clock!','A play was called for you',1600);submitCall(c)}}
function cpuPickFor(off){if(off){const ok=G.pat?['xp','quick']:['in','quick','pa','out'];return{p:sel.p&&OPL[sel.p]?sel.p:ok[Math.floor(Math.random()*ok.length)],t:sel.t||'R'}}return{p:sel.p&&DPL[sel.p]?sel.p:'zone',dbl:sel.dbl||'none'}}
let lastPhase='',lastN=-1,lastNote='';
function render(){if(!open||!G)return;const ph=G.phase;
  if(ph==='teams'){A.on=false;if(L.on)stopLive();if(lastPhase!=='teams'&&!G.teams[me])myTeam=null;renderTeams();lastPhase=ph;return}
  if(ph==='toss'){if(lastPhase!=='toss'){if(L.on)stopLive();renderToss()}lastPhase=ph;return}
  if(!R3)return;setupTeams();
  if(ph==='over'){if(lastPhase!=='over'){if(L.on)stopLive();if(A.on){A.done=()=>{renderOver()}}else renderOver();bug(snap())}lastPhase=ph;return}
  if(ph==='call'){if(G.n!==lastN){lastN=G.n;if(!(myCall&&myCall.n0===G.n)){myCall=null;sel={p:null,t:null,dbl:'none'}}
      const go=()=>{if(L.on)stopLive();placeFormation(G.ballOn,null);bug(snap());renderPanel();if(G.note&&G.note!==lastNote){lastNote=G.note;banner(G.note,'',2200)}else if(G.note==='')lastNote=''};
      if(A.on)A.done=go;else go()}else if(!A.on)renderPanel();lastPhase=ph;return}
  if(ph==='live'){$('#fbPanel').classList.add('fbh');$('#fbScr').classList.add('fbh');stopPC();
    if(G.live&&L.n!==G.live.n){A.on=false;startLive(G.live)}lastPhase=ph;return}
  if(ph==='anim'){$('#fbPanel').classList.add('fbh');$('#fbScr').classList.add('fbh');stopPC();
    if(G.ev&&A.seenN!==G.n){A.seenN=G.n;const ev=G.ev;if(ev.live){bug(ev.post);liveResult(ev);setHint('')}else{if(L.on)stopLive();bug(ev.pre);startAnim(ev);A.done=()=>{bug(ev.post)}}}lastPhase=ph}}
// ---------- open / close ----------
let onExit=null;
function openFB(cb){onExit=cb;injectUI();open=true;window.FB_ON=true;$('#fb').classList.remove('fbh');audio();
  if(!R3){try{build3D()}catch(e){console.error(e)}}lastW=0;screen('start');crowd(.07,1);lastT=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(frame)}
function close(){open=false;window.FB_ON=false;netClose();clearTimers();stopPC();G=null;A.on=false;stopLive();L.n=-1;lastPhase='';lastN=-1;myCall=null;myTeam=null;crowd(0,.2);cancelAnimationFrame(raf);
  $('#fb').classList.add('fbh');onExit&&onExit()}
window.FB={open:openFB,close,_dbg:{get G(){return G},plan,outcome,onCall,cpuPick,get A(){return A},get R3(){return R3},TEAMS,L,get S(){return L.S},throwTo:r=>tryThrow(r),applyResult,RIDX,
  get TS(){return TS},set TS(v){TS=+v||1},get NET(){return NET},submitCall,get me(){return me},newSim,simStep,simThrow:throwTo,hostIn,liveSnap,liveIn,mkSnap,pickTeam,render}};
})();
