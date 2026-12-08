(function(){
  window.STAGES = window.STAGES || {};
  const ORB = [40, 70, 105, 145, 200, 260, 320, 370];
  window.STAGES.solar = {
    name: 'Solar system',
    ground: 3,
    look: { fog:'#04050b', hemi:.35, sun:1.4, wall:['#1a0f2e','#120a22','#0a0614','#2a1240'], ring:'#ffb347' },
    orbits: ORB,
    startAt: { x:121, z:-125 },   // inside the asteroid belt (r ≈ 174)
    unlocks: [ {s:1.05,n:'space stations'}, {s:1.3,n:'comets'}, {s:1.6,n:'dwarf planets'}, {s:2.3,n:'moons'}, {s:3,n:'rocky planets'},
               {s:4.5,n:'rogue planets'}, {s:6.2,n:'ice giants'}, {s:10,n:'gas giants'}, {s:11,n:'ringed planets'}, {s:16.5,n:'the Sun'} ],
    build(api){
      const P = api.P, rnd = api.rnd, pick = api.pick, PI = Math.PI, TAU = 2*PI, S = api.start, B = api.bounds;
      const R = (a,b) => a + (b-a)*rnd(), vi = n => Math.floor(rnd()*n);
      const dir = (ymin) => { const y = R(ymin===undefined?-.4:ymin, .95), a = R(0, TAU), r = Math.sqrt(1-y*y); return [Math.cos(a)*r, y, Math.sin(a)*r]; };
      const patch = (arr, c, rad, cy, d, out, ymin) => { const v = dir(ymin), k = rad + out - d/2; arr.push(P('sph', c, d, d, d, v[0]*k, cy + v[1]*k, v[2]*k)); };
      const ball = (arr, c) => arr.push(P('sph', c, 2, 2, 2, 0, 1, 0));
      const band = (arr, c, rad, cy, y, t) => { const r = Math.sqrt(Math.max(0, rad*rad - y*y)) * 1.012; arr.push(P('cyl', c, 2*r, t, 2*r, 0, cy + y, 0)); };
      const T = (name, s, h, key, fn, x, z, o) => api.TH(name, s, h, 'sol2_'+key, api.merge('sol2_'+key, fn), x, z, o);
      const inB = (x,z) => x > B.min+3 && x < B.max-3 && z > B.min+3 && z < B.max-3;
      // n objects in an annulus r0..r1 (optionally an arc a0±aw), r drawn by rf; skips points off the map
      const zone = (n, r0, r1, f, a0=0, aw=PI, rf) => { for (let i=0, t=0; i<n && t<n*8; t++) {
        const a = a0 + R(-aw, aw), r = rf ? rf() : R(r0, r1), x = Math.cos(a)*r, z = Math.sin(a)*r; if (inB(x,z) && r > 26) { f(x, z, a, r); i++; } } };
      const around = (cx, cz, n, d0, d1, f) => { for (let i=0; i<n; i++) { const a = R(0,TAU), d = R(d0,d1), x = cx+Math.cos(a)*d, z = cz+Math.sin(a)*d; if (inB(x,z)) f(x, z); } };
      const gauss = (m, w) => m + (rnd()+rnd()+rnd()-1.5)*w;
      const spin = () => R(-.8,.8);

      // ---------- small bodies ----------
      const astCols = ['#6f6a64','#5e5249','#7d7468','#4f4842','#6b5a48','#8a8073'];
      const asteroid = v => () => { const c = astCols[v], a = [];
        a.push(P('ico', c, R(.8,1), R(.6,.85), R(.7,1), 0, 1, 0, R(0,PI), R(0,PI), R(0,PI)));
        for (let i = 0; i < 4; i++) { const d = dir(-.8); a.push(P('ico', pick(astCols), R(.3,.5), R(.25,.4), R(.3,.5), d[0]*.6, 1 + d[1]*.5, d[2]*.6, R(0,PI), R(0,PI), 0)); }
        for (let i = 0; i < 3; i++) patch(a, '#3b3632', .75, 1, R(.25,.4), .04, .1);
        return a; };
      const addAst = (x, z, lo=.15, hi=.45, nm='Asteroid') => { const v = vi(6), s = R(lo,hi); T(nm, s, 1.5*s, 'ast'+v, asteroid(v), x, z, {sc:s, ry:R(0,TAU), rs:spin()}); };
      const icyCols = [['#cfd8dc','#9fb0bc'],['#b8c4cc','#e8f0f4'],['#d9c8b8','#a88f7a'],['#a8b4c8','#dde6f2']];
      const icy = v => () => { const [c,h] = icyCols[v], a = [P('ico', c, R(.85,1), R(.7,.9), R(.8,1), 0, 1, 0, R(0,PI), R(0,PI), 0)];
        for (let i = 0; i < 3; i++) { const d = dir(-.6); a.push(P('ico', c, R(.35,.5), R(.3,.4), R(.35,.5), d[0]*.6, 1+d[1]*.5, d[2]*.6, R(0,PI))); }
        for (let i = 0; i < 5; i++) patch(a, h, .8, 1, R(.2,.4), .05, 0);
        return a; };
      const addIcy = (x, z, lo=.15, hi=.5, nm='Icy body') => { const v = vi(4), s = R(lo,hi); T(nm, s, 1.6*s, 'icy'+v, icy(v), x, z, {sc:s, ry:R(0,TAU), rs:spin()}); };

      // ---------- spacecraft ----------
      const junk = v => () => { const m = ['#9a9a9a','#c0b9a8','#7a7f86'][v], a = [];
        if (v === 0) { a.push(P('cyl', m, .9, 1.6, .9, 0, .9, 0, 0, 0, PI/2)); a.push(P('cone', '#4a4a4a', .7, .5, .7, 1, .9, 0, 0, 0, -PI/2)); }
        else if (v === 1) { a.push(P('box', m, 1.4, .3, 1, 0, .8, 0, .3, .4, .2)); a.push(P('box', '#2b4f8a', 1.2, .05, .8, .2, 1.1, .3, .6, .2, .5)); }
        else { a.push(P('box', m, .9, .9, .9, 0, .9, 0, .5, .3, .7)); a.push(P('cyl', '#555', .1, 1.4, .1, .3, 1.1, 0, .4, 0, .9)); }
        return a; };
      const sat = v => () => { const body = ['#d4af37','#c9c9c9'][v], a = [P('box', body, .45, .5, .45, 0, 1, 0), P('box', '#8c8c8c', .08, .08, .7, 0, 1, 0)];
        for (const sd of [-1, 1]) { a.push(P('cyl', '#999', .04, .25, .04, 0, 1, sd*.3, PI/2));
          a.push(P('box', '#1d3f8f', .5, .03, .55, 0, 1, sd*.72)); a.push(P('box', '#5a8ae0', .46, .035, .02, 0, 1.005, sd*.72)); }
        a.push(P('cyl', '#aaa', .06, .2, .06, 0, 1.35, 0), P('cone', '#e8e8e8', .45, .15, .45, 0, 1.5, 0, 0, 0, PI), P('cyl', '#666', .02, .18, .02, 0, 1.6, 0));
        return a; };
      const probe = v => () => [P('cyl', v ? '#c9a640' : '#8a8a8a', .5, .35, .5, 0, .9, 0), P('cone', '#f0f0f0', .9, .25, .9, 0, 1.25, 0, 0, 0, PI),
        P('box', '#555', 1.4, .05, .05, .7, .9, 0), P('cyl', '#3a3a3a', .16, .35, .16, 1.4, .9, 0, 0, 0, PI/2), P('box', '#777', .05, .05, 1, 0, .9, .5), P('sph', '#d04030', .12, .12, .12, 0, .9, 1)];
      const tiny = (x, z) => { const k = vi(3), sc = R(.12,.3);
        if (k === 0) { const v = vi(3); T('Space junk', sc, 2*sc, 'junk'+v, junk(v), x, z, {sc, ry:R(0,TAU), rs:R(-1,1)}); }
        else if (k === 1) { const v = vi(2); T('Satellite', sc, 1.8*sc, 'sat'+v, sat(v), x, z, {sc, ry:R(0,TAU), rs:R(-.4,.4)}); }
        else { const v = vi(2); T('Space probe', sc, 1.6*sc, 'probe'+v, probe(v), x, z, {sc, ry:R(0,TAU), rs:R(-.3,.3)}); } };
      const station = v => () => { const a = [], w = '#d9d9d6', g = '#9aa0a6';
        a.push(P('cyl', w, .22, 1.3, .22, 0, .55, 0, 0, 0, PI/2), P('cyl', g, .2, .9, .2, 0, .55, 0, PI/2), P('sph', w, .3, .3, .3, 0, .55, 0));
        for (const sd of [-1, 1]) { a.push(P('box', '#7a5a2a', .04, .04, 1.6, sd*.55, .55, 0));
          for (const q of [-1, 1]) a.push(P('box', '#1f3a7a', .32, .02, .55, sd*.55, .55, q*.5), P('box', '#6d93d8', .3, .025, .03, sd*.55, .552, q*.5)); }
        if (v === 0) a.push(P('ring', g, .95, .9, .95, 0, .55, 0, 0, PI/2)); else a.push(P('ring', g, .8, .8, .8, 0, .55, 0), P('cyl', w, .16, .5, .16, 0, .75, 0));
        a.push(P('sph', '#ffcc66', .06, .06, .06, .66, .62, 0));
        return a; };
      const addStation = (x, z) => { const v = vi(2), s = R(1,1.2); T('Space station', s, 1.1*s, 'stn'+v, station(v), x, z, {sc:s, ry:R(0,TAU), rs:R(-.2,.2)}); };

      // ---------- comets (glowing; tail trails along -x) ----------
      const comet = v => () => { const t = v ? ['#bff3ff','#e8fbff','#7ab8ff'] : ['#c8ffd8','#f0fff4','#6ae0b0'];
        return [P('ico', '#f4fbff', .34, .3, .32, .6, .45, 0, .3, .5, 0), P('sph', t[1], .7, .5, .7, .55, .42, 0),
          P('cone', t[0], .6, 1.8, .6, -.35, .45, 0, 0, 0, -PI/2), P('cone', t[1], .32, 1.4, .32, -.15, .47, 0, 0, 0, -PI/2),
          P('cone', t[2], .14, 2.4, .14, -.65, .5, .14, 0, 0, -PI/2)]; };
      const addComet = (x, z, lo, hi, nm) => { const s = R(lo,hi), v = vi(2), d = rnd() < .5 ? 1 : -1, ax = rnd() < .5 ? 'x' : 'z';
        T(nm, s, s, 'comet'+v, comet(v), x, z, {sc:s, glow:true, ry: ax === 'x' ? (d > 0 ? 0 : PI) : (d > 0 ? -PI/2 : PI/2), mv:{k:'c', ax, dir:d, sp:R(1.5,4)/Math.sqrt(s)}}); };

      // ---------- moons / worlds ----------
      const moonPal = [['#9a9a96','#6e6c68','#c4c1ba'],['#e8ecef','#b9c6cf','#ffffff'],['#e6c94a','#b0702a','#f4e8a0'],
                       ['#d0903a','#a86a2a','#e8b060'],['#6e6458','#4a4038','#a89a88'],['#c8d4e0','#8a9cb0','#f0f4f8']];
      const moon = v => () => { const p = moonPal[v], a = []; ball(a, p[0]);
        for (let i = 0; i < 12; i++) patch(a, p[1], 1, 1, R(.15,.45), .02, -.2);
        for (let i = 0; i < 5; i++) patch(a, p[2], 1, 1, R(.1,.25), .03, -.2);
        if (v === 3) band(a, '#e8b870', 1, 1, .35, .2);
        return a; };
      const addMoon = (nm, s, v, x, z) => T(nm, s, 2*s, 'moon'+v, moon(v), x, z, {sc:s, ry:R(0,TAU), rs:R(.05,.2)});
      const rockyPal = [['#a8452a','#7c2f1c','#c9693f'],['#8a8784','#5e5b58','#b0ada8'],['#c9ad7f','#a88d62','#e0c9a0'],['#6a7a8a','#4a5866','#9aaabb'],['#8a6a5a','#6a4c40','#b08a74']];
      const rocky = v => () => { const p = rockyPal[v], a = []; ball(a, p[0]);
        for (let i = 0; i < 16; i++) patch(a, pick([p[1], p[2]]), 1, 1, R(.25,.6), .025, -.3);
        if (v === 0 || v === 3) patch(a, '#f2ece4', 1, 1, .5, .02, .9);
        return a; };
      const earth = () => { const a = []; ball(a, '#2a6db5');
        for (let i = 0; i < 10; i++) patch(a, pick(['#3f7d3a','#4e8c3f','#6d6a3a','#8a6f45']), 1, 1, R(.35,.7), .02, -.5);
        for (let i = 0; i < 7; i++) patch(a, '#f4f7fa', 1, 1, R(.15,.35), .05, -.3);
        a.push(P('sph', '#f4f7fa', .9, .3, .9, 0, 1.88, 0)); return a; };
      const venus = () => { const a = []; ball(a, '#e8d2a0'); [.6,.25,-.1,-.45].forEach((y,i) => band(a, i%2 ? '#d8b878' : '#f4e6c0', 1, 1, y, .14)); return a; };
      const ice = v => () => { const a = [], c = ['#7fd6e0','#4f7fd6'][v]; ball(a, c);
        band(a, v ? '#6c9de0' : '#93e2ea', 1, 1, .3, .12); band(a, v ? '#3f6ac0' : '#6fc6d2', 1, 1, -.25, .1);
        if (v) patch(a, '#1d3f8a', 1, 1, .3, .03, -.2); return a; };
      const gasPal = [['#d8b98a','#b9875a','#e9d6b0','#a0683f'],['#e0a86a','#c27a44','#f0cf9e','#9a5430']];
      const gasBody = (a, p, rad, cy) => { a.push(P('sph', p[0], 2*rad, 2*rad, 2*rad, 0, cy, 0));
        [-.75,-.55,-.35,-.15,.05,.25,.45,.65,.82].forEach((y, i) => band(a, p[1 + i%3], rad, cy, y*rad + R(-.03,.03)*rad, R(.06,.12)*rad));
        a.push(P('sph', '#b5502e', .35*rad, .18*rad, .25*rad, .9*rad, cy - .3*rad, 0)); };
      const gas = v => () => { const a = []; gasBody(a, gasPal[v], 1, 1); return a; };
      const ringed = () => { const a = [], t = .3; gasBody(a, gasPal[0], .55, .55);
        [[1,'#d9c7a0'],[.86,'#b8a27a'],[.74,'#e6d8b8'],[.64,'#8c7a5c']].forEach(([k,c]) => a.push(P('ring', c, k, k, k, 0, .55, 0, 0, t))); return a; };

      // ---------- the Sun: body + layered corona skirts, flat halo rings and flares ----------
      const sun = () => { const a = [];
        [[3.8,.05,'#5a1606'],[3.3,.1,'#8a2808'],[2.85,.2,'#c8480e'],[2.5,.4,'#ff7a1a'],[2.25,.75,'#ffb347']].forEach(([d,h,c]) => a.push(P('sph', c, d, h, d, 0, h/2, 0)));
        a.push(P('ring', '#ff9a2c', 1.75, 1, 1.75, 0, .06, 0), P('ring', '#ffd34d', 1.4, 1, 1.4, 0, .1, 0));
        for (let i = 0; i < 16; i++) { const t = i/16*TAU + R(-.1,.1), L = R(.5,.9); a.push(P('cone', pick(['#ffb347','#ff8a2a','#ffd34d']), .22, L, .1, Math.cos(t)*(1+L/2), .12, Math.sin(t)*(1+L/2), -t, 0, -PI/2)); }
        a.push(P('sph', '#ffe680', 2, 2, 2, 0, 1, 0));
        for (let i = 0; i < 14; i++) patch(a, pick(['#fff5c0','#ffcf40','#ff9e2c','#fffbe0']), 1, 1, R(.2,.45), .025, -.3);
        for (let i = 0; i < 4; i++) { const t = R(0,TAU); a.push(P('ring', '#ff7a1a', .3, .3, .3, Math.cos(t)*1.0, .9, Math.sin(t)*1.0, -t, 0, PI/2)); }
        return a; };
      T('Sun', 16.6, 33, 'sun', sun, 0, 0, {sc:16.6, glow:true, ry:0, rs:.03});

      // ---------- the eight planets on their orbits, each with its moons ----------
      const PL = [ // name, s, geometry, moons [name, s, palette]
        ['Mercury', 2.2, rocky(1), []],
        ['Venus', 3.5, venus, []],
        ['Earth', 3.8, earth, [['Moon',1.5,0]]],
        ['Mars', 2.8, rocky(0), [['Phobos',.4,4],['Deimos',.3,4]]],
        ['Jupiter', 10.2, gas(1), [['Io',3.1,2],['Europa',2.8,1],['Ganymede',4.3,0],['Callisto',4,4],['Amalthea',.9,3],['Himalia',.8,4],['Elara',.6,0],['Thebe',.5,4],['Metis',.4,0]]],
        ['Saturn', 11, ringed, [['Titan',4.2,3],['Rhea',2.5,1],['Iapetus',2.3,5],['Dione',2.1,1],['Tethys',2.1,5],['Enceladus',1.4,1],['Mimas',1.1,0],['Hyperion',.8,4],['Phoebe',.6,4],['Janus',.5,0]]],
        ['Uranus', 6.2, ice(0), [['Titania',2.6,0],['Oberon',2.5,4],['Umbriel',2,4],['Ariel',1.9,5],['Miranda',1.3,1],['Puck',.6,0]]],
        ['Neptune', 6.4, ice(1), [['Triton',3.3,5],['Proteus',1.1,4],['Nereid',.9,0],['Larissa',.5,4]]] ];
      const ang = [];
      PL.forEach(([nm, s, g, moons], i) => {
        let a = R(0,TAU), x = Math.cos(a)*ORB[i], z = Math.sin(a)*ORB[i];
        for (let t = 0; t < 30 && (!inB(x,z) || Math.hypot(x-S.x, z-S.z) < s+20); t++) { a = R(0,TAU); x = Math.cos(a)*ORB[i]; z = Math.sin(a)*ORB[i]; }
        ang.push(a);
        T(nm, s, nm === 'Saturn' ? s : 2*s, 'pl'+i, g, x, z, {sc:s, ry:R(0,TAU), rs:R(.06,.18)});
        let d = s*(nm === 'Saturn' ? 1.15 : 1.5) + 3;
        moons.forEach(([mn, ms, v]) => { d += ms + R(1.5,3.5); const t = R(0,TAU); addMoon(mn, ms, v, x+Math.cos(t)*d, z+Math.sin(t)*d); d += ms; });
        // swarm of tiny moonlets, junk and stations in the planet's neighbourhood
        around(x, z, Math.round(s*3), s+2, s*2.5+14, (px, pz) => i < 4 ? tiny(px, pz) : addIcy(px, pz, .15, .4, 'Moonlet'));
        if (i === 2 || i === 3 || i === 4) around(x, z, i === 2 ? 6 : 3, s+5, s+22, addStation);
      });

      // ---------- asteroid belt between Mars (145) and Jupiter (200) ----------
      zone(950, 0, 0, (x, z) => addAst(x, z), 0, PI, () => gauss(174, 18));
      zone(110, 0, 0, (x, z) => addAst(x, z, .6, 1.6, 'Large asteroid'), 0, PI, () => gauss(174, 14));
      [['Ceres',1.9],['Vesta',1.4],['Pallas',1.3],['Hygiea',1.1]].forEach(([nm, s]) => zone(1, 0, 0, (x, z) => addMoon(nm, s, nm === 'Vesta' ? 4 : 0, x, z), 0, PI, () => R(160,190)));
      around(S.x, S.z, 50, 3, 12, (x, z) => addAst(x, z));
      around(S.x, S.z, 10, 6, 16, (x, z) => addAst(x, z, .5, 1, 'Large asteroid'));
      // Jupiter trojans, 60° ahead of and behind Jupiter
      [1, -1].forEach(k => zone(80, 0, 0, (x, z) => addAst(x, z, .15, .55, 'Trojan asteroid'), ang[4] + k*PI/3, .3, () => gauss(200, 12)));

      // ---------- inner system traffic: satellites, junk, probes ----------
      zone(260, 30, 160, tiny);
      zone(10, 50, 160, addStation);

      // ---------- centaurs among the giants, Kuiper belt at the edge ----------
      zone(50, 210, 360, (x, z) => addIcy(x, z, 1, 2.4, 'Centaur'));
      zone(560, 0, 0, (x, z) => addIcy(x, z, .15, .5, 'Kuiper object'), 0, PI, () => R(335, 560));
      zone(70, 0, 0, (x, z) => addIcy(x, z, .6, 1.3, 'Plutino'), 0, PI, () => R(340, 560));
      const dw = [['Pluto',2.4,0],['Eris',2.3,1],['Haumea',2,1],['Makemake',1.9,3],['Gonggong',1.6,2],['Quaoar',1.6,3],['Sedna',1.5,0],['Orcus',1.5,3]];
      for (let i = 0; i < 55; i++) { const [nm, s0, v] = i < dw.length ? dw[i] : ['Dwarf planet', R(1.4,3.2), vi(4)];
        zone(1, 0, 0, (x, z) => { T(nm, s0, 2*s0, 'dwarf'+v, rocky(v === 0 ? 2 : v === 1 ? 1 : v === 2 ? 4 : 3), x, z, {sc:s0, ry:R(0,TAU), rs:R(.05,.2)});
          if (nm === 'Pluto') addMoon('Charon', 1.3, 0, x+5.5, z); }, 0, PI, () => R(340, 560)); }

      // ---------- rogue planets drifting through the outer system ----------
      for (let i = 0; i < 48; i++) { const s = R(3.6,8.6), v = vi(5), k = vi(3);
        zone(1, 230, 560, (x, z) => T('Rogue planet', s, 2*s, k ? 'rog'+v : 'rogi'+(v%2), k ? rocky(v) : ice(v%2), x, z, {sc:s, ry:R(0,TAU), rs:R(.03,.12)})); }

      // ---------- comets on long drifting paths ----------
      zone(45, 60, 560, (x, z) => addComet(x, z, 1.1, 1.6, 'Comet'));
      zone(30, 120, 560, (x, z) => addComet(x, z, 2, 3.4, 'Great comet'));

      // ---------- loose dust and rubble everywhere so space never looks empty ----------
      api.scatter(420, (x, z) => { if (Math.hypot(x, z) > 30) (rnd() < .6 ? addAst : addIcy)(x, z, .12, .3, 'Space rock'); });
    }
  };
})();
