(function(){
  window.STAGES = window.STAGES || {};
  window.STAGES.cosmos = {
    name: 'Universe',
    ground: 5,
    look: { fog:'#020208', hemi:.3, sun:1.1, wall:['#120a22','#0a0614','#1a0f2e','#05030a'], ring:'#ffb347' },
    unlocks: [
      {s:.6,n:'quasars'}, {s:1.1,n:'elliptical galaxies'}, {s:1.5,n:'spiral galaxies'}, {s:2.6,n:'colliding galaxies'},
      {s:3.6,n:'galaxy groups'}, {s:8,n:'galaxy clusters'}, {s:14.5,n:'superclusters'}
    ],
    build(api){
      const P = api.P, R = api.rnd, pk = api.pick, TAU = Math.PI*2, S = api.start, B = api.bounds;
      const rr = (a,b) => a + R()*(b-a), ri = n => Math.floor(R()*n), gauss = () => (R()+R()+R()-1.5)*1.15;
      // this stage repeats endlessly: a fresh tag per build gives new-looking variants, capped at 6 per type so memory stays bounded
      const tag = 'cx3' + Math.floor(R()*1e9).toString(36) + '_';
      const T = (nm, s, h, key, fn, x, z, o) => api.TH(nm, s, h, tag+key, api.merge(tag+key, fn), x, z, Object.assign({glow:true, ry:R()*TAU}, o));
      const M = 14, inB = (x,z) => x > B.min+M && x < B.max-M && z > B.min+M && z < B.max-M;
      const clampB = v => Math.max(B.min+30, Math.min(B.max-30, v));
      const dot = (a,c,d,x,y,z,fl=.6) => a.push(P('sph',c,d,d*fl,d,x,y,z));

      // ---------- palettes and shared galaxy shapes ----------
      const SP = [ // [core, inner arm, outer arm, HII knot, faint disk]
        ['#fff2d0',['#ffe08a','#fff1c8'],['#9ec4ff','#cfe0ff','#ffffff'],'#ff7ab8','#1a2440'],
        ['#ffe8c0',['#ffd27a','#ffb35c'],['#bcd6ff','#e6f0ff','#9ec4ff'],'#ff6a9a','#22182e'],
        ['#ffffff',['#d6e4ff','#ffffff'],['#7fa8ff','#a9c8ff','#5a8aff'],'#ff9ad0','#121c3a'],
        ['#fff4d6',['#ffc27a','#ffe9b0'],['#c8b0ff','#e0d0ff','#a080ff'],'#ff7ab8','#1e1236'],
        ['#ffeedd',['#ffb070','#ffd0a0'],['#80e0ff','#c0f4ff','#ffffff'],'#ff5a8a','#0e2230'],
        ['#fff8e8',['#fff1c8','#ffe08a'],['#ff9ad0','#ffd0ec','#cfe0ff'],'#ffffff','#2a1430'] ];
      const EP = [['#b07a4a','#e0a86a','#fff0d0'],['#c8a060','#f0d090','#fffbe8'],['#a05a4a','#e08a6a','#ffe0d0'],['#9a8aa0','#d8c8e0','#ffffff']];
      // spiral galaxy of radius k at (x,z): faint disk, bulge, nArms log-spiral arms of n dots each
      const spiralParts = (a, p, k, x, z, n, nArms = 2) => {
        a.push(P('sph',p[4],2*k,.04*k,2*k,x,.02*k+.01,z), P('sph',pk(p[1]),.55*k,.14*k,.55*k,x,.08*k+.01,z), P('sph',p[0],.3*k,.22*k,.3*k,x,.11*k+.01,z));
        const rot = R()*TAU, t = rr(2.6,3.6);
        for (let s=0;s<nArms;s++) for (let i=0;i<n;i++){ const f = i/Math.max(1,n-1), th = rot+s*TAU/nArms+f*t, r = k*(.2+.75*f)*rr(.95,1.05), d = .1*k*(1-.45*f);
          dot(a, R() < .08 ? p[3] : f < .3 ? pk(p[1]) : pk(p[2]), d, x+Math.cos(th)*r, .06*k+.01, z+Math.sin(th)*r); }
      };
      const ellParts = (a, p, k, x, z, ry = R()*TAU) => {
        a.push(P('sph',p[0],2*k,.7*k,1.5*k,x,.35*k,z,ry), P('sph',p[1],1.4*k,.95*k,1.05*k,x,.48*k,z,ry), P('sph',p[2],.75*k,1.15*k,.6*k,x,.58*k,z,ry)); };

      // ---------- the web: nodes (clusters) joined by curving filaments ----------
      const nodes = [], edges = [];
      { const t = R()*TAU, d1 = rr(80,120), d2 = rr(80,120);   // one filament always runs right past the start
        nodes.push({x:clampB(S.x+Math.cos(t)*d1), z:clampB(S.z+Math.sin(t)*d1)}, {x:clampB(S.x-Math.cos(t)*d2), z:clampB(S.z-Math.sin(t)*d2)});
        edges.push([0, 1, 0]); }
      for (let tries = 0; nodes.length < 15 && tries < 3000; tries++) {
        const x = rr(B.min+35, B.max-35), z = rr(B.min+35, B.max-35);
        if (nodes.every(n => Math.hypot(n.x-x, n.z-z) > 118)) nodes.push({x, z}); }
      nodes.forEach((n, i) => { n.m = rr(.4, 1);
        nodes.map((o, j) => [Math.hypot(o.x-n.x, o.z-n.z), j]).filter(([d, j]) => j !== i && d < 270).sort((a, b) => a[0]-b[0]).slice(0, 2 + (R() < .4 ? 1 : 0))
          .forEach(([d, j]) => { if (!edges.some(e => (e[0] === i && e[1] === j) || (e[0] === j && e[1] === i))) edges.push([i, j, rr(-.22, .22)]); }); });
      let nSup = 0;   // the heaviest 3 nodes (away from the start) hold superclusters, the rest galaxy clusters
      nodes.map((n, i) => i).sort((a, b) => nodes[b].m - nodes[a].m).forEach(i => { const n = nodes[i];
        n.sup = nSup < 3 && Math.hypot(n.x-S.x, n.z-S.z) > 60; if (n.sup) nSup++; n.s = n.sup ? rr(14.5, 16) : rr(8, 10); n.v = ri(6); });
      const curves = edges.map(([i, j, bend]) => { const a = nodes[i], b = nodes[j], dx = b.x-a.x, dz = b.z-a.z;
        return { a, b, cx: (a.x+b.x)/2 - dz*bend, cz: (a.z+b.z)/2 + dx*bend, len: Math.hypot(dx, dz) }; });
      const totalLen = curves.reduce((s, c) => s + c.len, 0);
      const bez = (c, t) => { const u = 1-t; return [u*u*c.a.x + 2*u*t*c.cx + t*t*c.b.x, u*u*c.a.z + 2*u*t*c.cz + t*t*c.b.z]; };
      // a point on a random filament (length-weighted); ends(>1) concentrates points toward the nodes; returns [x,z,tangent ry]
      const filPt = (w, ends = 1.4) => { let q = R()*totalLen, c = curves[0]; for (const k of curves) { if ((q -= k.len) <= 0) { c = k; break; } }
        const h = .5*Math.pow(R(), ends), t = R() < .5 ? h : 1-h, [x, z] = bez(c, t), [x2, z2] = bez(c, Math.min(1, t+.01)), [x0, z0] = bez(c, Math.max(0, t-.01));
        const ww = w*(.6 + .8*Math.abs(.5-t)*2); return [x + gauss()*ww, z + gauss()*ww, Math.atan2(-(z2-z0), x2-x0)]; };
      const nodePt = (r0, r1) => { const n = pk(nodes), t = R()*TAU, q = Math.max(r0, n.s + 3), r = q + (r1-q)*Math.pow(R(), 1.5); return [n.x + Math.cos(t)*r, n.z + Math.sin(t)*r, R()*TAU]; };
      const place = (n, gen, f) => { for (let i = 0, t = 0; i < n && t < n*10; t++) { const p = gen(); if (inB(p[0], p[1])) { f(p[0], p[1], p[2]); i++; } } };
      const near = (n, d0, d1, f) => { for (let i = 0; i < n; i++) { const a = R()*TAU, d = rr(d0, d1); f(S.x + Math.cos(a)*d, S.z + Math.sin(a)*d); } };
      const mix = (gens) => () => { const g = pk(gens); return g(); };

      // ---------- intergalactic gas wisps tracing the filaments ----------
      const wisp = v => () => { const c = [['#241a50','#33246a'],['#1a2450','#26387a'],['#2e1a48','#4a2a6a']][v%3], a = [];
        for (let i=0;i<4;i++) a.push(P('sph',c[i%2],rr(.9,1.4),.04,rr(.3,.5),rr(-.5,.5),.02+i*.005,rr(-.2,.2),rr(-.25,.25)));
        return a; };
      place(500, () => filPt(9, 1.1), (x, z, ry) => { const s = rr(.35, .8), v = ri(6); T('Intergalactic Gas', s, .05*s, 'gas'+v, wisp(v), x, z, {sc:s, ry}); });

      // ---------- dwarf galaxies: everywhere, thick along filaments, sparse in the voids ----------
      const DW = [['#6a7bd8','#cfd8ff'],['#c07ad8','#f0d0ff'],['#d89a5a','#ffe2b0'],['#5ac0c8','#d0fbff'],['#d85a7a','#ffd0dc'],['#a0a0c0','#ffffff']];
      const dwarf = v => () => { const [c,h] = DW[v], a = [ P('sph',c,2,.45,1.5,0,.23,0), P('sph',h,.7,.6,.6,.15,.3,0) ];
        for (let i=0;i<4;i++){ const t = R()*TAU, r = rr(.3,.8); dot(a,h,rr(.15,.3),Math.cos(t)*r,.3,Math.sin(t)*r*.75,1); } return a; };
      const addDwarf = (x, z) => { const s = rr(.15, .45), v = ri(6); T('Dwarf Galaxy', s, .6*s, 'dw'+v, dwarf(v), x, z, {sc:s}); };
      place(1300, mix([() => filPt(10), () => filPt(16, 1), () => nodePt(8, 55)]), addDwarf);
      api.scatter(260, addDwarf);
      near(60, 3, 14, addDwarf);

      // ---------- quasars: blinding core, accretion disk, relativistic jets ----------
      const quasar = v => () => { const rz = (v-2.5)*.1, jc = ['#8fd0ff','#b0a0ff','#a0fff0'][v%3];
        return [ P('sph','#ffffff',.6,.6,.6,0,.5,0), P('ring','#ffe6a0',.6,1,.6,0,.5,0,0,0,rz*.5), P('ring','#ffb347',1,1,1,0,.5,0,0,0,rz*.5),
          P('cone',jc,.28,2.2,.28,-Math.sin(rz)*1.4,.5+Math.cos(rz)*1.4,0,0,Math.PI,-rz), P('cone','#ffffff',.1,2.4,.1,-Math.sin(rz)*1.5,.5+Math.cos(rz)*1.5,0,0,Math.PI,-rz),
          P('cone',jc,.22,1.4,.22,Math.sin(rz)*.9,.5-Math.cos(rz)*.9+.4,0,0,0,-rz) ]; };
      const addQ = (x, z) => { const s = rr(.5, .9), v = ri(6); T('Quasar', s, 2.8*s, 'q'+v, quasar(v), x, z, {sc:s}); };
      place(70, mix([() => filPt(12), () => nodePt(10, 60)]), addQ); near(4, 5, 14, addQ);

      // ---------- elliptical galaxies: crowd the nodes ----------
      const ell = v => () => { const a = []; ellParts(a, EP[v%4], .75, 0, 0, 0);
        for (let i=0;i<6;i++){ const t = R()*TAU, r = rr(.75,.95); dot(a,EP[v%4][1],rr(.05,.09),Math.cos(t)*r,.12,Math.sin(t)*r*.75,1); } return a; };
      place(170, mix([() => nodePt(10, 60), () => filPt(10, 2)]), (x, z) => { const s = rr(1, 1.8), v = ri(6); T('Elliptical Galaxy', s, 1.15*s, 'el'+v, ell(v), x, z, {sc:s}); });

      // ---------- spiral galaxies: slowly turning, strung along the filaments ----------
      const spiral = v => () => { const a = []; spiralParts(a, SP[v], 1, 0, 0, 30, v === 4 ? 3 : 2); return a; };
      place(200, () => filPt(11, 1.1), (x, z) => { const s = rr(1.4, 2.4), v = ri(6); T('Spiral Galaxy', s, .25*s, 'sp'+v, spiral(v), x, z, {sc:s, rs:rr(.12,.35)*pk([1,-1])}); });
      near(5, 8, 18, (x, z) => { const s = rr(1.3, 1.6), v = ri(6); T('Spiral Galaxy', s, .25*s, 'sp'+v, spiral(v), x, z, {sc:s, rs:.2}); });

      // ---------- colliding galaxies: two spirals joined by a tidal bridge ----------
      const pair = v => () => { const a = [], p = SP[v], q = SP[(v+3)%6]; spiralParts(a, p, .45, -.5, 0, 14); spiralParts(a, q, .38, .55, .1, 12);
        for (let i=0;i<16;i++){ const f = i/15; dot(a, pk(p[2]), .05, -.2+.5*f, .05, .35*Math.sin(f*Math.PI)+rr(-.04,.04)); dot(a, pk(q[2]), .04, .7-1.5*f, .05, -.4*Math.sin(f*Math.PI)); }
        return a; };
      place(26, () => filPt(8, 1.6), (x, z, ry) => { const s = rr(2.5, 3.5), v = ri(6); T('Colliding Galaxies', s, .2*s, 'pair'+v, pair(v), x, z, {sc:s, ry, rs:rr(.04,.1)}); });

      // ---------- galaxy groups: a handful of mini spirals and an elliptical ----------
      const group = v => () => { const a = [];
        for (let i=0;i<6;i++){ const t = R()*TAU, r = rr(.25,.8); spiralParts(a, pk(SP), rr(.12,.2), Math.cos(t)*r, Math.sin(t)*r, 10); }
        ellParts(a, EP[v%4], .14, rr(-.1,.1), rr(-.1,.1)); return a; };
      place(32, mix([() => filPt(8, 2.2), () => nodePt(25, 70)]), (x, z) => { const s = rr(3.6, 5.6), v = ri(6); T('Galaxy Group', s, .2*s, 'gg'+v, group(v), x, z, {sc:s, rs:rr(.04,.1)}); });

      // ---------- galaxy clusters (unit radius 1): ~30 galaxies around a giant cD elliptical in hot gas ----------
      const clusterG = v => () => { const a = [ P('sph','#1a1430',2,.012,2,0,.006,0), P('sph',['#2a1a4a','#1a2a4a','#3a1a3a'][v%3],1.2,.02,1.2,0,.01,0) ];
        ellParts(a, EP[v%4], .2, 0, 0);
        for (let i=0;i<30;i++){ const t = R()*TAU, r = .22+.72*Math.pow(R(),.8), x = Math.cos(t)*r, z = Math.sin(t)*r;
          if (R() < .6) ellParts(a, pk(EP), rr(.03,.07), x, z); else spiralParts(a, pk(SP), rr(.06,.1), x, z, 6); }
        return a; };
      const addCluster = (x, z, s) => { const v = ri(6); T('Galaxy Cluster', s, .2*s, 'gc'+v, clusterG(v), x, z, {sc:s, rs:rr(.02,.05)}); };

      // ---------- superclusters (unit radius 1): several clumps of galaxies wrapped in glowing gas ----------
      const superC = v => () => { const a = [ P('sph','#120c28',2,.01,2,0,.005,0), P('sph','#241a50',1.5,.016,1.5,0,.008,0), P('sph','#3a2a6a',.7,.024,.7,0,.012,0) ];
        const clumps = [[0, 0, .3]]; for (let i=0;i<4;i++){ const t = i/4*TAU+rr(-.4,.4), r = rr(.45,.75); clumps.push([Math.cos(t)*r, Math.sin(t)*r, rr(.14,.22)]); }
        clumps.forEach(([cx, cz, cr]) => { a.push(P('sph','#4a3080',cr*2,.03,cr*2,cx,.015,cz)); ellParts(a, pk(EP), cr*.25, cx, cz);
          for (let i=0;i<22;i++){ const t = R()*TAU, r = cr*Math.pow(R(),.7), gx = cx+Math.cos(t)*r, gz = cz+Math.sin(t)*r;
            if (R() < .3) spiralParts(a, pk(SP), rr(.025,.045), gx, gz, 5);
            else dot(a, pk(['#ffe9b0','#cfe0ff','#ffd27a','#ffffff','#c8b0ff','#ff9ad0','#9ec4ff']), rr(.015,.035), gx, .03, gz, .6); } });
        return a; };

      nodes.forEach(n => n.sup ? T('Supercluster', n.s, .2*n.s, 'scl'+n.v, superC(n.v), n.x, n.z, {sc:n.s, rs:rr(.015,.04)}) : addCluster(n.x, n.z, n.s));
      place(3, () => { const c = pk(curves), [x, z] = bez(c, rr(.4, .6)); return [x, z, 0]; }, (x, z) => { if (Math.hypot(x-S.x, z-S.z) > 30) addCluster(x, z, rr(8, 9.5)); });
    }
  };
})();
