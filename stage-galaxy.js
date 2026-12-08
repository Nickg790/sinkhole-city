(function(){
  window.STAGES = window.STAGES || {};
  // logarithmic spiral arms around (0,0): angle(r) = ln(r/R0)/BP + k·π/2 ; k = 0,2 major arms, k = 1,3 minor arms
  const R0 = 18, BP = .24, ARM = (r, k) => Math.log(r/R0)/BP + k*Math.PI/2;
  const SR = 188, SA = ARM(SR, 0);
  window.STAGES.galaxy = {
    name: 'Galaxy',
    ground: 4,
    look: { fog:'#07040f', hemi:.3, sun:1.2, wall:['#1a0f2e','#22103a','#0a0614','#2e1450'], ring:'#ffb347' },
    startAt: { x: Math.round(Math.cos(SA)*SR), z: Math.round(Math.sin(SA)*SR) },   // on a major arm, ~188 out
    unlocks: [
      {s:1.1,n:'red giants'}, {s:1.3,n:'solar systems'}, {s:1.7,n:'star clusters'}, {s:1.9,n:'pulsars'},
      {s:2.7,n:'globular clusters'}, {s:3.2,n:'nebulae'}, {s:5,n:'black holes'},
      {s:7,n:'supernova remnants'}, {s:10,n:'star-forming regions'}, {s:12,n:'dwarf galaxies'}, {s:16,n:'the galactic core'}
    ],
    build(api){
      const P = api.P, R = api.rnd, pk = api.pick, TAU = Math.PI*2, S = api.start, B = api.bounds;
      const rr = (a,b) => a + R()*(b-a), ri = n => Math.floor(R()*n), gauss = () => (R()+R()+R()-1.5)*1.15;
      const K = k => 'gx2_' + k;
      const T = (nm, s, h, key, fn, x, z, o) => api.TH(nm, s, h, K(key), api.merge(K(key), fn), x, z, Object.assign({glow:true, ry:R()*TAU}, o));
      const inB = (x,z) => x > B.min+3 && x < B.max-3 && z > B.min+3 && z < B.max-3;
      const dir = () => { let x,y,z,l; do { x=R()*2-1; y=R()*2-1; z=R()*2-1; l=x*x+y*y+z*z; } while (l>1 || l<1e-4); l=Math.sqrt(l); return [x/l,y/l,z/l]; };
      const dot = (a,c,d,x,y,z,fl=1) => a.push(P('sph',c,d,d*fl,d,x,y,z));
      // a point on arm k at radius r (r drawn rmin..rmax with power pw → density falls off outward), jittered across the arm
      const armPt = (k, rmin, rmax, pw, wk) => { const r = rmin + (rmax-rmin)*Math.pow(R(), pw), t = ARM(r, k), w = wk*(3 + .045*r);
        const x = Math.cos(t)*r + gauss()*w, z = Math.sin(t)*r + gauss()*w, t2 = ARM(r+1, k);
        return [x, z, Math.atan2(-(Math.sin(t2)*(r+1) - Math.sin(t)*r), Math.cos(t2)*(r+1) - Math.cos(t)*r), r]; };
      const majorPt = (rmin, rmax, pw, wk) => armPt(pk([0, 2]), rmin, rmax, pw, wk);
      const anyArm = (rmin, rmax, pw, wk) => armPt(R() < .72 ? pk([0, 2]) : pk([1, 3]), rmin, rmax, pw, wk);
      const diskPt = () => { const r = 20 + -Math.log(1 - R()*.999)*130, t = R()*TAU; return [Math.cos(t)*r, Math.sin(t)*r, R()*TAU, r]; };
      const place = (n, gen, f, rmin = 19) => { for (let i = 0, t = 0; i < n && t < n*10; t++) { const p = gen();
        if (inB(p[0], p[1]) && Math.hypot(p[0], p[1]) > rmin) { f(p[0], p[1], p[2], p[3]); i++; } } };
      const near = (n, d0, d1, f) => { for (let i = 0; i < n; i++) { const a = R()*TAU, d = rr(d0, d1); f(S.x + Math.cos(a)*d, S.z + Math.sin(a)*d); } };

      // ---- stars: glowing spheres with a soft four-point sparkle; colour shifts from old gold (inner) to young blue (arms) ----
      const SC = ['#fff4d6','#ffe08a','#ffb35c','#ff7048','#a9c8ff','#ffffff'];
      const star = c => () => [ P('sph',SC[c],1,1,1,0,.5,0), P('box',SC[c],1.9,.04,.05,0,.5,0), P('box',SC[c],.05,.04,1.9,0,.5,0) ];
      const addStar = (x, z, ry, r = Math.hypot(x, z)) => { const c = R() < .08 ? 3 : r < 70 ? pk([0,1,1,2]) : R() < .7 ? pk([4,5,5,0]) : pk([0,1,2]), sc = rr(.3, 1);
        T('Star', sc*.5, sc, 'star'+c, star(c), x, z, {sc}); };
      place(1150, () => majorPt(20, 560, 1.35, 1), addStar);
      place(380, () => armPt(pk([1, 3]), 30, 430, 1.3, .8), addStar);
      place(420, diskPt, addStar);
      place(260, () => { const r = 17 + Math.abs(gauss())*30, t = R()*TAU; return [Math.cos(t)*r, Math.sin(t)*r, 0, r]; }, addStar, 17);
      near(60, 3, 14, addStar);

      // ---- brown dwarfs / rogue planets: dim unlit specks between the stars ----
      const RC = [['#3a2f2a','#6a4a38'],['#2b2633','#5a4a6a'],['#33262a','#7a3a3a'],['#1e2a33','#3a6070']];
      const rogue = v => () => { const [c,b] = RC[v]; return [ P('sph',c,1,1,1,0,.5,0), P('sph',b,1.01,.18,1.01,0,.62,0), P('sph',b,1.01,.1,1.01,0,.35,0) ]; };
      const addRogue = (x, z) => { const sc = rr(.4, .8), v = ri(4); T(pk(['Brown Dwarf','Rogue Planet']), sc*.5, sc, 'rogue'+v, rogue(v), x, z, {sc, glow:false}); };
      place(220, () => anyArm(25, 520, 1.2, 1.6), addRogue); near(12, 4, 16, addRogue);

      // ---- red giants ----
      const RG = [['#ff6a3a','#ff9a5a'],['#ff4a2a','#ff7a3a'],['#ff8a4a','#ffc070']];
      const giant = v => () => { const [c,h] = RG[v]; return [ P('sph',c,2,2,2,0,1,0), P('sph',h,1.4,2.04,1.4,0,1,0),
        P('ring','#c8381a',1.3,1,1.3,0,1,0,0,.35,.1), P('ring',h,1.1,1,1.1,0,1,0,0,.35,.1) ]; };
      place(42, () => anyArm(25, 500, 1.2, 1.2), (x, z) => { const s = rr(1, 1.4), v = ri(3); T('Red Giant', s, 2*s, 'giant'+v, giant(v), x, z, {sc:s}); });

      // ---- solar systems: sun + dashed orbits + tiny planets (unit radius 1) ----
      const PL = ['#7fb3ff','#ff9f6a','#c9e86a','#e0c08a','#9affe0','#ff7ab0'];
      const solar = v => () => { const sun = ['#ffd84a','#ffb347','#fff1b0','#ff9a3c','#cfe2ff','#ffe08a'][v];
        const a = [ P('sph',sun,.36,.36,.36,0,.25,0), P('sph',sun,.6,.04,.6,0,.25,0) ];
        [.38,.62,.9].forEach((r,i) => { const n = 14+i*6, t0 = R()*TAU, pc = pk(PL), pd = rr(.07,.14);
          for (let k=0;k<n;k++){ const t=k/n*TAU; a.push(P('box','#6c5fa0',r*TAU/n*.55,.015,.02,Math.cos(t)*r,.03,Math.sin(t)*r,Math.PI/2-t)); }
          dot(a,pc,pd,Math.cos(t0)*r,.09,Math.sin(t0)*r);
          if (i === 2) a.push(P('ring','#e8d8a8',pd*1.2,1,pd*1.2,Math.cos(t0)*r,.09,Math.sin(t0)*r,0,.4,0)); });
        return a; };
      place(110, () => anyArm(25, 520, 1.1, 1.4), (x, z) => { const s = rr(1.2, 1.7), v = ri(6); T('Solar System', s, .5*s, 'solar'+v, solar(v), x, z, {sc:s, rs:rr(.1,.3)}); });

      // ---- open star clusters: young blue-white suns, strung along the arms ----
      const CP = [['#cfe0ff','#9ec4ff','#ffffff','#bcd6ff'],['#fff4d6','#ffe08a','#ffffff','#cfe0ff'],['#a9c8ff','#e6f0ff','#7fa8ff','#ffffff']];
      const cluster = v => () => { const a = [], pal = CP[v%3]; for (let i=0;i<16;i++){ const [x,y,z] = dir(), r = rr(.1,.85); dot(a,pk(pal),rr(.12,.28),x*r,.7+y*r*.6,z*r); } return a; };
      place(72, () => anyArm(30, 480, 1.1, .8), (x, z) => { const s = rr(1.6, 2.6), v = ri(6); T('Star Cluster', s, 1.4*s, 'clus'+v, cluster(v), x, z, {sc:s}); });

      // ---- pulsars: spinning core with a tilted lighthouse beam pair ----
      const pulsar = v => () => { const cy = .9, t = .35 + v*.07, L = 1.1, dx = -Math.sin(t), dy = Math.cos(t), bc = ['#9fe8ff','#c8b0ff','#a0ffd8'][v%3];
        return [ P('sph','#ffffff',.25,.25,.25,0,cy,0), P('ico','#d8f4ff',.19,.19,.19,0,cy,0), P('ring','#5aa0ff',.38,1,.38,0,cy,0,0,0,t), P('ring','#3a60c0',.52,1,.52,0,cy,0,0,0,t),
          P('cone',bc,.16,L,.16,dx*L/2,cy+dy*L/2,0,0,0,Math.PI+t), P('cone',bc,.16,L,.16,-dx*L/2,cy-dy*L/2,0,0,0,t) ]; };
      place(22, () => anyArm(30, 500, 1, 1.5), (x, z) => { const s = rr(1.8, 2.4), v = ri(4); T('Pulsar', s, 1.9*s, 'puls'+v, pulsar(v), x, z, {sc:s, rs:rr(2,4)}); });

      // ---- globular clusters: dense golden balls in the halo, off the arms ----
      const glob = v => () => { const a = [P('sph','#ffe7b0',.4,.4,.4,0,1,0)], pal = ['#fff1c8','#ffd98a','#ffe9b0','#ffffff','#ffc27a'];
        for (let i=0;i<55;i++){ const [x,y,z] = dir(), r = .9*Math.pow(R(),1.4)+.06; dot(a,pk(pal),rr(.07,.15),x*r,1+y*r,z*r); } return a; };
      place(30, () => { const r = rr(60, 520), t = R()*TAU; return [Math.cos(t)*r, Math.sin(t)*r, 0, r]; }, (x, z) => { const s = rr(2.6, 3.6), v = ri(5); T('Globular Cluster', s, 2*s, 'glob'+v, glob(v), x, z, {sc:s}); });

      // ---- nebulae: glowing gas clouds stretched along the arms, with newborn stars ----
      const NP = [['#ff7ab8','#d05aa0','#ffa0d0','#8a4ad0'],['#9a6aff','#6a3ad0','#c09aff','#ff7ab8'],['#3ad0c0','#2a90b0','#80ffe0','#6a5aff'],
                  ['#ff6a8a','#ffb070','#d04a80','#ffd0a0'],['#5ab0ff','#3ad0c0','#a080ff','#d0f0ff'],['#d05aff','#ff7ab8','#3ad0c0','#ffc0e8']];
      const nebula = v => () => { const a = [], pal = NP[v];
        for (let i=0;i<22;i++){ const t = R()*TAU, r = Math.pow(R(),.7), sy = rr(.06,.14);
          a.push(P('ico',pk(pal),rr(.2,.42),sy,rr(.16,.3),Math.cos(t)*r*.95,sy*.9+rr(0,.12),Math.sin(t)*r*.5,R()*TAU,rr(-.3,.3),rr(-.3,.3))); }
        for (let i=0;i<4;i++){ const t = R()*TAU, r = rr(.2,.9); a.push(P('ico','#1a0a24',rr(.15,.3),.05,.06,Math.cos(t)*r*.8,.26,Math.sin(t)*r*.4,R())); }
        for (let i=0;i<6;i++){ const t = R()*TAU, r = rr(0,.8); dot(a,'#ffffff',rr(.05,.09),Math.cos(t)*r,rr(.25,.45),Math.sin(t)*r*.45); }
        return a; };
      place(36, () => anyArm(30, 470, 1, .7), (x, z, ry) => { const s = rr(3, 6.5), v = ri(6); T('Nebula', s, .55*s, 'neb'+v, nebula(v), x, z, {sc:s, ry}); });

      // ---- black holes: event horizon + glowing accretion disk + jet ----
      const bhole = v => () => { const cy = .4, tx = .08 + v*.03, a = [ P('sph','#000000',.42,.42,.42,0,cy,0) ];
        [[.26,'#fff2c8'],[.38,'#ffd07a'],[.55,'#ffb347'],[.76,'#ff7a2a'],[1,'#a8321a']].forEach(([s,c]) => a.push(P('ring',c,s,1,s,0,cy,0,0,tx,0)));
        a.push(P('cone','#9fc8ff',.07,.55,.07,0,cy+.45,0,0,Math.PI,0), P('cone','#d8e8ff',.03,.65,.03,0,cy+.5,0,0,Math.PI,0)); return a; };
      place(11, () => anyArm(40, 480, 1, 1.5), (x, z) => { const s = rr(5, 7.5), v = ri(4); T('Black Hole', s, s, 'bh'+v, bhole(v), x, z, {sc:s, rs:rr(.3,.7)}); });

      // ---- supernova remnants: expanding shell of hot debris around a neutron star ----
      const snr = v => () => { const a = [ P('sph','#ffffff',.07,.07,.07,0,.07,0), P('ring','#8fd0ff',.09,1,.09,0,.07,0), P('ring',['#ff5a3a','#ff7ab8','#5ab0ff','#ffb347'][v],1,1,1,0,.02,0) ],
          hot = v%2 ? ['#ff4a2a','#ff7a2a','#ffb347','#ff3060'] : ['#5ab0ff','#3ad0c0','#a080ff','#ff7ab8'];
        for (let i=0;i<46;i++){ const t = i/46*TAU+rr(-.06,.06), r = rr(.82,.97), sy = rr(.03,.08);
          a.push(P('ico',pk(hot),rr(.06,.12),sy,rr(.05,.1),Math.cos(t)*r,sy*.9+rr(0,.05),Math.sin(t)*r,-t,0,rr(-.3,.3))); }
        for (let i=0;i<18;i++){ const t = R()*TAU, r = rr(.4,.8); a.push(P('ico',pk(['#4a6aff','#3ad0c0','#a04ad0','#ffd070']),rr(.05,.1),.03,rr(.04,.08),Math.cos(t)*r,.05,Math.sin(t)*r,R()*TAU)); }
        return a; };
      place(9, () => anyArm(40, 480, 1, 1.4), (x, z) => { const s = rr(7, 9.5), v = ri(4); T('Supernova Remnant', s, .2*s, 'snr'+v, snr(v), x, z, {sc:s, rs:rr(.05,.15)}); });

      // ---- giant star-forming regions: big nebula complexes full of young clusters, on the major arms ----
      const sfr = v => () => { const a = [], pal = [NP[v%6], NP[(v+2)%6]];
        for (let i=0;i<34;i++){ const t = R()*TAU, r = Math.pow(R(),.6), sy = rr(.04,.1), p = pal[i%2];
          a.push(P('ico',pk(p),rr(.14,.3),sy,rr(.12,.24),Math.cos(t)*r*.95,sy+rr(0,.08),Math.sin(t)*r*.55,R()*TAU,rr(-.3,.3))); }
        for (let i=0;i<24;i++){ const t = R()*TAU, r = rr(0,.9); dot(a,pk(['#ffffff','#cfe0ff','#9ec4ff']),rr(.03,.06),Math.cos(t)*r,rr(.18,.32),Math.sin(t)*r*.5); }
        return a; };
      place(4, () => majorPt(110, 420, 1, .4), (x, z, ry) => { const s = rr(10, 12.5), v = ri(4); T('Star-forming Region', s, .3*s, 'sfr'+v, sfr(v), x, z, {sc:s, ry}); }, 40);

      // ---- satellite dwarf galaxies far out in the halo ----
      const dwarf = v => () => { const a = [P('sph',['#2a2050','#30204a'][v],2,.04,1.5,0,.02,0), P('sph','#fff1c8',.7,.12,.24,0,.1,0,.4)];
        for (let i=0;i<90;i++){ const t = R()*TAU, r = Math.pow(R(),.6)*.95; dot(a,pk(['#cfe0ff','#ffffff','#fff1c8','#ffb35c','#ff7ab8']),rr(.03,.07),Math.cos(t)*r,rr(.06,.18),Math.sin(t)*r*.72); }
        return a; };
      [['Large Magellanic Cloud',13.2],['Small Magellanic Cloud',12]].forEach(([nm, s], i) =>
        place(1, () => { const r = rr(400, 500), t = Math.PI/4 + (i*2 + ri(2))*Math.PI/2 + rr(-.25, .25); return [Math.cos(t)*r, Math.sin(t)*r, 0, r]; }, (x, z) => T(nm, s, .2*s, 'dwarf'+i, dwarf(i), x, z, {sc:s, rs:.03})));

      // ---- the galactic core: blazing bulge, central bar, inner ring and stubby arms (unit radius 1) ----
      const core = () => { const a = [ P('sph','#2a1440',2.1,.03,2.1,0,.015,0), P('sph','#5a2a5a',1.7,.06,1.7,0,.03,0), P('sph','#b0603a',1.25,.1,1.25,0,.05,0),
          P('ring','#ff9a5a',.72,1,.72,0,.11,0), P('ring','#ffd08a',.5,1,.5,0,.13,0),
          P('sph','#ffcf8a',1.15,.22,.34,0,.12,0), P('sph','#ffd9a0',.62,.36,.62,0,.18,0), P('sph','#fff2d0',.42,.5,.42,0,.25,0), P('sph','#ffffff',.2,.62,.2,0,.31,0) ];
        for (const k of [0, Math.PI]) for (let i=0;i<40;i++){ const f = i/39, th = k + f*2.6, r = .58 + .4*f;
          dot(a, f < .4 ? pk(['#fff1c8','#ffe08a']) : pk(['#9ec4ff','#cfe0ff','#ffffff']), rr(.05,.09)*(1-.4*f), Math.cos(th)*r+rr(-.03,.03), .1, Math.sin(th)*r+rr(-.03,.03), .6); }
        return a; };
      T('Galactic Core', 16, 10, 'core', core, 0, 0, {sc:16, ry:0, rs:.05});
    }
  };
})();
