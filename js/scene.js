/* Kat's first solo — the 3D stage: Oakland, the track, the Cessna, the camera. */
(() => {
  const KFS = (window.KFS = window.KFS || {});
  const V3 = THREE.Vector3;
  const clamp = THREE.MathUtils.clamp;
  const lerp = THREE.MathUtils.lerp;

  KFS.createScene = function createScene(host, labelHost) {
    const d = window.SOLO_DATA;
    const dem = window.SOLO_ELEVATION;
    const story = KFS.story;

    /* ---------- geography → scene units (x east, z south, y up) ---------- */
    const B = { west: -122.245, east: -122.145, south: 37.707, north: 37.763 };
    const INSET = { west: -122.23, east: -122.196, south: 37.7185, north: 37.7375 };
    const W = 260, D = 180, TSCALE = 0.0412, FT = 1 / 36; // relief ×1.4, altitude ×3
    const lonX = (lon) => ((lon - B.west) / (B.east - B.west)) * W - W / 2;
    const latZ = (lat) => ((B.north - lat) / (B.north - B.south)) * D - D / 2;
    const demAt = (c, r) => Math.max(0, dem.values[clamp(r, 0, dem.height - 1) * dem.width + clamp(c, 0, dem.width - 1)]) * TSCALE;
    function groundY(x, z) {
      const u = clamp(((x + W / 2) / W) * (dem.width - 1), 0, dem.width - 1);
      const v = clamp(((z + D / 2) / D) * (dem.height - 1), 0, dem.height - 1);
      const c = Math.floor(u), r = Math.floor(v), fu = u - c, fv = v - r;
      return (demAt(c, r) * (1 - fu) + demAt(c + 1, r) * fu) * (1 - fv) + (demAt(c, r + 1) * (1 - fu) + demAt(c + 1, r + 1) * fu) * fv;
    }
    const place = (lat, lon, up = 0) => { const x = lonX(lon), z = latZ(lat); return new V3(x, groundY(x, z) + up, z); };

    /* ---------- renderer ---------- */
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(36, 1, 1, 4000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xc9b39c, 0.95));
    const sun = new THREE.DirectionalLight(0xfff0dc, 1.05);
    sun.position.set(-70, 110, 80);
    scene.add(sun);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const coarse = window.matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
    const bigTextures = !coarse && renderer.capabilities.maxTextureSize >= 4096;

    /* ---------- terrain ---------- */
    function feather(w, h, edge) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dist = Math.min(x, y, w - 1 - x, h - 1 - y) / edge;
        const a = dist >= 1 ? 1 : dist * dist * (3 - 2 * dist);
        const i = (y * w + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(a * 255);
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      return new THREE.CanvasTexture(c);
    }
    function gridGeometry(x0, x1, z0, z1, cols, rows, lift, shade) {
      const pos = [], uv = [], col = [], idx = [];
      for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
        const x = lerp(x0, x1, c / cols), z = lerp(z0, z1, r / rows);
        pos.push(x, groundY(x, z) + lift, z);
        uv.push(c / cols, 1 - r / rows);
        if (shade) {
          const e = 1.4;
          const nx = groundY(x - e, z) - groundY(x + e, z), nz = groundY(x, z - e) - groundY(x, z + e);
          const n = new V3(nx, 2 * e, nz).normalize();
          const s = clamp(0.72 + 0.36 * (n.x * -0.5 + n.y * 0.78 + n.z * 0.38) / 0.78, 0.62, 1.12);
          col.push(s, s, s);
        }
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c, b = a + 1, e = a + cols + 1, f = e + 1;
        idx.push(a, e, b, b, e, f);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (shade) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      return g;
    }
    const terrainMat = new THREE.MeshBasicMaterial({ color: 0xe9e2d6, vertexColors: true, transparent: true, alphaMap: feather(260, 180, 20) });
    const terrain = new THREE.Mesh(gridGeometry(-W / 2, W / 2, -D / 2, D / 2, dem.width - 1, dem.height - 1, 0, true), terrainMat);
    scene.add(terrain);
    const insetMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, alphaMap: feather(256, 143, 16), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const inset = new THREE.Mesh(gridGeometry(lonX(INSET.west), lonX(INSET.east), latZ(INSET.north), latZ(INSET.south), 28, 18, 0.02, false), insetMat);
    inset.renderOrder = 1;
    inset.visible = false;
    scene.add(inset);

    let dirty = true;
    const loader = new THREE.TextureLoader();
    const prep = (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true; return t; };
    const loadTex = (url) => new Promise((ok, fail) => loader.load(url, (t) => ok(prep(t)), undefined, fail));
    function setBase(t) { const old = terrainMat.map; terrainMat.map = t; terrainMat.color.set(0xffffff); terrainMat.needsUpdate = true; if (old) old.dispose(); dirty = true; }
    function setInset(t) { const old = insetMat.map; insetMat.map = t; insetMat.opacity = 1; insetMat.needsUpdate = true; inset.visible = true; if (old) old.dispose(); dirty = true; }
    const ready = (async () => {
      if (location.protocol === 'file:') {
        /* Offline copy: file:// images taint WebGL, so fall back to the embedded aerial. */
        await new Promise((ok) => { const s = document.createElement('script'); s.src = 'map-image.js'; s.onload = s.onerror = ok; document.head.appendChild(s); });
        if (window.SOLO_MAP_DATA) setBase(await loadTex(window.SOLO_MAP_DATA));
        return;
      }
      setBase(await loadTex('map/oakland-2048.jpg'));
      loadTex('map/airport-2048.jpg').then(setInset).then(() => {
        if (!bigTextures) return;
        loadTex('map/oakland-4096.jpg').then(setBase).catch(() => {});
        loadTex('map/airport-4096.jpg').then(setInset).catch(() => {});
      }).catch(() => {});
    })().catch(() => {});

    /* ---------- the track, resampled to one sample per second ---------- */
    const T0 = d.start, T1 = d.end, N = Math.round(T1 - T0) + 1;
    const raw = d.track.map((p) => ({ t: p[0], x: lonX(p[2]), z: latZ(p[1]), alt: typeof p[3] === 'number' ? Math.max(0, p[3]) : 0, gs: p[4] || 0 }));
    const sx = new Float32Array(N), sz = new Float32Array(N), sy = new Float32Array(N), salt = new Float32Array(N), sgs = new Float32Array(N);
    const shdg = new Float32Array(N), sbank = new Float32Array(N), spitch = new Float32Array(N);
    (() => {
      let k = 0;
      const last = raw.length - 1;
      for (let i = 0; i < N; i++) {
        const t = T0 + i;
        while (k < last - 1 && raw[k + 1].t <= t) k++;
        const a = raw[k], b = raw[k + 1];
        if (t <= raw[0].t) { sx[i] = raw[0].x; sz[i] = raw[0].z; salt[i] = raw[0].alt; sgs[i] = 0; continue; }
        if (t >= raw[last].t) { sx[i] = raw[last].x; sz[i] = raw[last].z; salt[i] = raw[last].alt; sgs[i] = 0; continue; }
        const h = b.t - a.t || 1, u = clamp((t - a.t) / h, 0, 1);
        if (h > 14) { sx[i] = lerp(a.x, b.x, u); sz[i] = lerp(a.z, b.z, u); }
        else {
          const p0 = raw[Math.max(0, k - 1)], p3 = raw[Math.min(last, k + 2)];
          const u2 = u * u, u3 = u2 * u;
          const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
          const tan = (q0, q1, dt) => (q1 - q0) / Math.max(1, dt);
          sx[i] = h00 * a.x + h10 * h * tan(p0.x, b.x, b.t - p0.t) + h01 * b.x + h11 * h * tan(a.x, p3.x, p3.t - a.t);
          sz[i] = h00 * a.z + h10 * h * tan(p0.z, b.z, b.t - p0.t) + h01 * b.z + h11 * h * tan(a.z, p3.z, p3.t - a.t);
        }
        salt[i] = lerp(a.alt, b.alt, u);
        sgs[i] = lerp(a.gs, b.gs, u);
      }
      const box = (arr, r) => {
        const out = new Float32Array(N);
        let sum = 0, n = 0;
        for (let i = -r; i < N + r; i++) {
          const add = i + r, drop = i - r - 1;
          if (add < N) { sum += arr[add]; n++; }
          if (drop >= 0) { sum -= arr[drop]; n--; }
          if (i >= 0 && i < N) out[i] = sum / n;
        }
        return out;
      };
      /* ADS-B altitude arrives in 100 ft steps: smooth it into a believable climb and descent. */
      const alt = box(box(salt, 7), 7);
      for (let i = 0; i < N; i++) { salt[i] = alt[i] < 12 ? 0 : alt[i]; sy[i] = groundY(sx[i], sz[i]) + salt[i] * FT; }
      const px = box(sx, 2), pz = box(sz, 2);
      sx.set(px); sz.set(pz);
      let hdg = Math.PI * 0.6, have = false;
      const rawH = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const a = Math.max(0, i - 2), b = Math.min(N - 1, i + 2);
        const dx = sx[b] - sx[a], dz = sz[b] - sz[a];
        if (dx * dx + dz * dz > 0.012) {
          let h = Math.atan2(dx, -dz);
          if (have) { while (h - hdg > Math.PI) h -= 2 * Math.PI; while (h - hdg < -Math.PI) h += 2 * Math.PI; }
          else for (let j = 0; j < i; j++) rawH[j] = h;
          hdg = h; have = true;
        }
        rawH[i] = hdg;
      }
      const hs = box(rawH, 3);
      const bank = new Float32Array(N), pitch = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        shdg[i] = hs[i];
        const a = Math.max(0, i - 3), b = Math.min(N - 1, i + 3);
        const omega = (hs[b] - hs[a]) / (b - a || 1);
        const v = Math.max(sgs[i] * 0.5144, 1);
        const air = salt[i] > 25 ? 1 : 0;
        bank[i] = air * clamp(Math.atan((v * omega) / 9.81), -0.62, 0.62);
        const vs = ((salt[b] - salt[a]) / (b - a || 1)) * 0.3048;
        pitch[i] = clamp(Math.atan2(vs, Math.max(v, 18)) * 1.7 + air * 0.03, -0.26, 0.34);
      }
      sbank.set(box(bank, 3)); spitch.set(box(pitch, 4));
    })();
    const sample = (arr, f) => { const i = clamp(Math.floor(f), 0, N - 2); return lerp(arr[i], arr[i + 1], clamp(f - i, 0, 1)); };
    const soloIdx = story.EV.nickOut - T0;

    /* ---------- trail: a tube that keeps a constant on-screen width, plus an altitude curtain ---------- */
    const trail = (() => {
      const RAD = 6;
      const pos = [], nor = [], tAttr = [], ph = [], idx = [];
      const cpos = [], ct = [], cv = [], cph = [], cidx = [];
      const tangent = new V3(0, 0, -1), side = new V3(), up = new V3(), Y = new V3(0, 1, 0), c = new V3(), n = new V3();
      let lx = Infinity, ly = 0, lz = 0, rings = 0;
      for (let i = 0; i < N; i++) {
        const dist = Math.hypot(sx[i] - lx, sy[i] - ly, sz[i] - lz);
        if (dist < 0.3 && i !== N - 1) continue;
        const j = Math.min(N - 1, i + 1), h = Math.max(0, i - 1);
        const tx = sx[j] - sx[h], ty = sy[j] - sy[h], tz = sz[j] - sz[h];
        if (tx * tx + ty * ty + tz * tz > 1e-6) tangent.set(tx, ty, tz).normalize();
        side.crossVectors(tangent, Y).normalize();
        up.crossVectors(side, tangent).normalize();
        c.set(sx[i], sy[i] + 0.06, sz[i]);
        const phaseV = i >= soloIdx ? 1 : 0;
        for (let k = 0; k < RAD; k++) {
          const a = (k / RAD) * Math.PI * 2;
          n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
          pos.push(c.x + n.x, c.y + n.y, c.z + n.z);
          nor.push(n.x, n.y, n.z);
          tAttr.push(i); ph.push(phaseV);
        }
        if (rings > 0) for (let k = 0; k < RAD; k++) {
          const a0 = (rings - 1) * RAD + k, a1 = (rings - 1) * RAD + ((k + 1) % RAD), b0 = a0 + RAD, b1 = a1 + RAD;
          idx.push(a0, b0, a1, a1, b0, b1);
        }
        cpos.push(c.x, c.y, c.z, c.x, groundY(c.x, c.z) + 0.05, c.z);
        ct.push(i, i); cv.push(1, 0); cph.push(phaseV, phaseV);
        if (rings > 0) { const a = (rings - 1) * 2; cidx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
        lx = sx[i]; ly = sy[i]; lz = sz[i]; rings++;
      }
      const tube = new THREE.BufferGeometry();
      tube.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      tube.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      tube.setAttribute('aT', new THREE.Float32BufferAttribute(tAttr, 1));
      tube.setAttribute('aPhase', new THREE.Float32BufferAttribute(ph, 1));
      tube.setIndex(idx);
      const curtain = new THREE.BufferGeometry();
      curtain.setAttribute('position', new THREE.Float32BufferAttribute(cpos, 3));
      curtain.setAttribute('aT', new THREE.Float32BufferAttribute(ct, 1));
      curtain.setAttribute('aV', new THREE.Float32BufferAttribute(cv, 1));
      curtain.setAttribute('aPhase', new THREE.Float32BufferAttribute(cph, 1));
      curtain.setIndex(cidx);

      const shared = { uNow: { value: 0 }, uTrail: { value: 95 }, uK: { value: 0.001 } };
      const col = (hex) => new THREE.Color(hex);
      const tubeVert = `
        attribute float aT; attribute float aPhase;
        uniform float uNow, uTrail, uK, uPx, uGrow;
        varying float vT; varying float vPhase; varying vec3 vN;
        void main(){
          vec3 c = position - normal;
          vec4 mv = modelViewMatrix * vec4(c, 1.0);
          float recent = 1.0 - smoothstep(0.0, uTrail, uNow - aT);
          float r = clamp(uPx * (1.0 + uGrow * recent) * uK * (-mv.z), 0.03, 2.4);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(c + normal * r, 1.0);
          vT = aT; vPhase = aPhase; vN = normalize(normalMatrix * normal);
        }`;
      const tubeFrag = `
        uniform float uNow, uTrail, uFlat; uniform vec3 uDual, uSolo, uOldDual, uOldSolo;
        varying float vT; varying float vPhase; varying vec3 vN;
        void main(){
          if (vT > uNow) discard;
          float recent = 1.0 - smoothstep(0.0, uTrail, uNow - vT);
          vec3 hot = mix(uDual, uSolo, step(0.5, vPhase));
          vec3 old = mix(uOldDual, uOldSolo, step(0.5, vPhase));
          float shade = mix(0.74 + 0.26 * max(0.0, dot(normalize(vN), normalize(vec3(-0.35, 0.8, 0.45)))), 1.0, uFlat);
          gl_FragColor = vec4(mix(old, hot, recent) * shade, 1.0);
          #include <encodings_fragment>
        }`;
      const mk = (extra, opts) => new THREE.ShaderMaterial(Object.assign({ vertexShader: tubeVert, fragmentShader: tubeFrag, uniforms: Object.assign({}, shared, extra) }, opts));
      const halo = new THREE.Mesh(tube, mk({ uPx: { value: 1.75 }, uGrow: { value: 1.5 }, uFlat: { value: 1 }, uDual: { value: col('#3a151d') }, uSolo: { value: col('#4a1218') }, uOldDual: { value: col('#4a2a30') }, uOldSolo: { value: col('#5a2420') } }, { side: THREE.BackSide }));
      const line = new THREE.Mesh(tube, mk({ uPx: { value: 1.0 }, uGrow: { value: 2.3 }, uFlat: { value: 0 }, uDual: { value: col('#fff6e6') }, uSolo: { value: col('#ff7a52') }, uOldDual: { value: col('#f1dcc4') }, uOldSolo: { value: col('#f08a66') } }, {}));
      halo.renderOrder = 3; line.renderOrder = 4;
      halo.frustumCulled = line.frustumCulled = false;
      const veil = new THREE.Mesh(curtain, new THREE.ShaderMaterial({
        uniforms: Object.assign({}, shared, { uDual: { value: col('#fff1dc') }, uSolo: { value: col('#ff7a52') } }),
        vertexShader: `attribute float aT; attribute float aV; attribute float aPhase; varying float vT; varying float vV; varying float vPhase;
          void main(){ vT = aT; vV = aV; vPhase = aPhase; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uNow, uTrail; uniform vec3 uDual, uSolo; varying float vT; varying float vV; varying float vPhase;
          void main(){
            if (vT > uNow) discard;
            float recent = 1.0 - smoothstep(0.0, uTrail * 1.5, uNow - vT);
            float a = (0.035 + 0.4 * recent * recent) * (0.16 + 0.84 * vV * vV);
            gl_FragColor = vec4(mix(uDual, uSolo, step(0.5, vPhase)), a);
            #include <encodings_fragment>
          }`,
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      }));
      veil.renderOrder = 2; veil.frustumCulled = false;
      scene.add(veil, halo, line);
      return shared;
    })();

    /* ---------- the Cessna 172 ---------- */
    function buildCessna() {
      const WHITE = new THREE.Color('#fbf8f2'), RED = new THREE.Color('#a51f2d'), GLASS = new THREE.Color('#1c2c38'), DARK = new THREE.Color('#1d1b1f');
      const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.06, side: THREE.DoubleSide });
      const solid = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6, metalness: 0.05 }, o));
      const model = new THREE.Group();

      /* fuselage: lofted superellipse stations [z, width, height, centre-y] (metres, nose at −z) */
      const ST = [[-3.44, 0.42, 0.44, 1.22], [-3.22, 0.84, 0.82, 1.22], [-2.6, 1.04, 1.0, 1.25], [-2.02, 1.1, 1.06, 1.27], [-1.34, 1.14, 1.5, 1.48], [-0.3, 1.14, 1.54, 1.5], [0.72, 1.08, 1.48, 1.5], [1.5, 0.82, 1.02, 1.6], [2.6, 0.5, 0.62, 1.66], [3.7, 0.2, 0.34, 1.72], [4.32, 0.05, 0.12, 1.75]];
      const SEG = 20, E = 0.74;
      const sp = (v) => Math.sign(v) * Math.pow(Math.abs(v), E);
      const ring = (s) => Array.from({ length: SEG + 1 }, (_, k) => {
        const a = (k / SEG) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
        const n = new V3(cs / s[1], sn / s[2], 0).normalize();
        return { p: new V3((s[1] / 2) * sp(cs), s[3] + (s[2] / 2) * sp(sn), s[0]), n };
      });
      const rings = ST.map(ring);
      const fp = [], fn = [], fc = [];
      const colorFor = (span, k) => {
        const upper = k >= 1 && k <= 8;
        const sideWin = (k >= 0 && k <= 2) || (k >= 7 && k <= 9);
        if (span === 3 && upper) return GLASS; // windshield
        if ((span === 4 || span === 5) && sideWin) return GLASS; // cabin windows
        if (span === 6 && upper) return GLASS; // rear window
        if ((k === 19 || k === 10) && span >= 1 && span <= 8) return RED; // cheat line
        return WHITE;
      };
      for (let s = 0; s < rings.length - 1; s++) for (let k = 0; k < SEG; k++) {
        const a = rings[s][k], b = rings[s][k + 1], c = rings[s + 1][k], e = rings[s + 1][k + 1], colr = colorFor(s, k);
        for (const v of [a, c, b, b, c, e]) { fp.push(v.p.x, v.p.y, v.p.z); fn.push(v.n.x, v.n.y, v.n.z); fc.push(colr.r, colr.g, colr.b); }
      }
      const fus = new THREE.BufferGeometry();
      fus.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
      fus.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3));
      fus.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
      model.add(new THREE.Mesh(fus, paint));

      const tint = (geom, test) => {
        const p = geom.attributes.position, c = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) { const col = test(p.getX(i), p.getY(i), p.getZ(i)) ? RED : WHITE; c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
        geom.setAttribute('color', new THREE.BufferAttribute(c, 3));
        return geom;
      };
      /* planform [x, z] extruded upward by `thick` */
      const slab = (pts, thick) => {
        const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
        const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 2, curveSegments: 6 });
        g.rotateX(-Math.PI / 2);
        return g;
      };
      const half = [[0, -1.38], [2.5, -1.38], [5.2, -1.14], [5.44, -1.0], [5.5, -0.7], [5.44, -0.2], [5.2, -0.04], [2.5, 0.26], [0, 0.26]];
      for (const s of [1, -1]) {
        const wing = tint(slab(half, 0.15), (x) => x > 4.95);
        wing.scale(s, 1, 1);
        const m = new THREE.Mesh(wing, paint);
        m.position.set(0, 2.2, -0.05); m.rotation.z = s * 0.03;
        model.add(m);
        const stab = tint(slab([[0, 3.22], [1.62, 3.5], [1.74, 3.7], [1.74, 4.16], [0, 4.22]], 0.07), (x) => x > 1.48);
        stab.scale(s, 1, 1);
        const sm = new THREE.Mesh(stab, paint);
        sm.position.y = 1.78;
        model.add(sm);
      }
      const finShape = new THREE.Shape([[2.2, 1.9], [3.2, 2.08], [3.92, 3.16], [4.5, 3.16], [4.42, 1.84]].map(([z, y]) => new THREE.Vector2(z, y)));
      const fin = new THREE.ExtrudeGeometry(finShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
      fin.rotateY(-Math.PI / 2); fin.translate(0.035, 0, 0);
      model.add(new THREE.Mesh(tint(fin, (x, y) => y > 2.72), paint));

      const rod = (a, b, r, mat) => {
        const va = new V3(...a), vb = new V3(...b), dir = vb.clone().sub(va);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 8), mat);
        m.position.copy(va).add(vb).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir.normalize());
        model.add(m);
      };
      const white = solid(WHITE), tyre = solid(DARK, { roughness: 0.9 });
      const wheel = (x, y, z, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.15, 16), tyre); m.rotation.z = Math.PI / 2; m.position.set(x, y, z); model.add(m); };
      for (const s of [1, -1]) {
        rod([s * 0.5, 0.86, -0.5], [s * 2.55, 2.2, -0.55], 0.045, white);
        rod([s * 0.42, 0.84, 0.3], [s * 1.25, 0.3, 0.38], 0.06, white);
        wheel(s * 1.3, 0.24, 0.38, 0.24);
        const nav = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: s > 0 ? 0x4dff88 : 0xff4b4b }));
        nav.position.set(s * 5.5, 2.4, -0.7); model.add(nav);
      }
      rod([0, 0.88, -2.5], [0, 0.26, -2.62], 0.05, white);
      wheel(0, 0.2, -2.62, 0.2);
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.44, 14), solid(RED));
      spinner.rotation.x = -Math.PI / 2; spinner.position.set(0, 1.22, -3.64); model.add(spinner);
      const prop = new THREE.Group();
      prop.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.9, 0.04), solid(DARK)));
      prop.add(new THREE.Mesh(new THREE.CircleGeometry(0.97, 28), new THREE.MeshBasicMaterial({ color: 0x241e22, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })));
      prop.position.set(0, 1.22, -3.52); model.add(prop);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
      beacon.position.set(0, 3.22, 4.25); model.add(beacon);

      model.scale.setScalar(1 / 11); // wingspan → 1 unit
      const g = new THREE.Group();
      g.add(model);
      g.userData = { prop, beacon };
      return g;
    }
    const plane = buildCessna();
    plane.rotation.order = 'YXZ';
    scene.add(plane);
    const shadow = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const ctx = c.getContext('2d'), g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, 'rgba(30,12,18,.62)'); g.addColorStop(0.55, 'rgba(30,12,18,.26)'); g.addColorStop(1, 'rgba(30,12,18,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.renderOrder = 2;
      scene.add(m);
      return m;
    })();
    const stemGeom = new THREE.BufferGeometry().setFromPoints([new V3(), new V3(0, 1, 0)]);
    const stem = new THREE.Line(stemGeom, new THREE.LineBasicMaterial({ color: 0x3a151d, transparent: true, opacity: 0.55 }));
    scene.add(stem);

    /* ---------- labels drawn as HTML so they stay sharp ---------- */
    const labels = [];
    function addLabel(html, pos, cls = '', opts = {}) {
      const el = document.createElement('div');
      el.className = 'map-label ' + cls;
      el.innerHTML = '<div class="ml-body">' + html + '</div>';
      labelHost.appendChild(el);
      const item = Object.assign({ el, body: el.firstChild, pos, visible: true, lift: 0 }, opts);
      labels.push(item);
      return item;
    }
    addLabel('<b>28R</b>', place(37.72472, -122.2044, 0.2), 'rwy', { far: 150 });
    addLabel('<b>10L</b>', place(37.73058, -122.2225, 0.2), 'rwy', { far: 150 });
    addLabel('<i></i>Oakland Coliseum', place(37.7516, -122.2006, 0.4), 'place');
    addLabel('<i></i>Signature ramp', place(37.7307, -122.2139, 0.3), 'place', { far: 210 });
    addLabel('<i></i>San Leandro Bay', place(37.7462, -122.2182, 0.2), 'place water', { far: 420, near: 110 });
    addLabel('<i></i>Oakland Airport · North Field', place(37.7262, -122.2172, 0.2), 'place', { near: 190 });
    const tag = addLabel('', new V3(), 'plane-tag');
    const nickHome = place(37.72648, -122.20318, 0.05);
    const nickFar = place(37.72772, -122.20705, 0.05);
    const nick = addLabel(KFS.nickSVG('full') + '<span>NICK</span>', nickHome.clone(), 'nick-marker');
    nick.visible = false;

    /* ---------- camera rig ---------- */
    const bbox = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (let i = 0; i < N; i++) { bbox.minX = Math.min(bbox.minX, sx[i]); bbox.maxX = Math.max(bbox.maxX, sx[i]); bbox.minZ = Math.min(bbox.minZ, sz[i]); bbox.maxZ = Math.max(bbox.maxZ, sz[i]); }
    const centre = new V3((bbox.minX + bbox.maxX) / 2, 4, (bbox.minZ + bbox.maxZ) / 2);
    const BASE_THETA = 0.16;
    const rig = { theta: BASE_THETA + 0.5, phi: 1.0, radius: 420, target: centre.clone() };
    const want = { theta: rig.theta, phi: rig.phi, radius: rig.radius, target: centre.clone() };
    const user = { dTheta: 0, phi: null, zoom: 1 };
    const insets = { left: 0, right: 0, top: 0, bottom: 0 };
    const off = new THREE.Vector2(), offWant = new THREE.Vector2();
    let mode = 'auto', shot = 'intro', fit = 320, width = 1, height = 1, shotPhi = 1.0, focusNickUntil = 0;
    const listeners = { mode: [] };
    const planePos = new V3(), planeGround = new V3();
    let planeScale = 4, nowSec = 0, lastT = -1;

    function applyCamera() {
      const sp = Math.sin(rig.phi);
      cam.position.set(rig.target.x + rig.radius * sp * Math.sin(rig.theta), rig.target.y + rig.radius * Math.cos(rig.phi), rig.target.z + rig.radius * sp * Math.cos(rig.theta));
      cam.lookAt(rig.target);
      cam.updateMatrixWorld();
    }
    function applyOffset() {
      if (Math.abs(off.x) < 0.5 && Math.abs(off.y) < 0.5) cam.clearViewOffset();
      else cam.setViewOffset(width, height, -off.x, -off.y, width, height);
      cam.updateProjectionMatrix();
    }
    function computeFit() {
      const probe = cam.clone();
      probe.setViewOffset(width, height, -offWant.x, -offWant.y, width, height);
      probe.updateProjectionMatrix();
      const pad = Math.min(width, height) < 620 ? 26 : 56;
      const theta = BASE_THETA, phi = 0.84, v = new V3();
      let lo = 60, hi = 1100;
      for (let n = 0; n < 16; n++) {
        const r = (lo + hi) / 2, sp = Math.sin(phi);
        probe.position.set(centre.x + r * sp * Math.sin(theta), centre.y + r * Math.cos(phi), centre.z + r * sp * Math.cos(theta));
        probe.lookAt(centre); probe.updateMatrixWorld();
        let ok = true;
        for (let i = 0; i < N && ok; i += 20) {
          v.set(sx[i], sy[i] + 3, sz[i]).project(probe);
          const x = (v.x * 0.5 + 0.5) * width, y = (-v.y * 0.5 + 0.5) * height;
          if (x < insets.left + pad || x > width - insets.right - pad || y < insets.top + pad + 20 || y > height - insets.bottom - pad) ok = false;
        }
        if (ok) hi = r; else lo = r;
      }
      fit = hi;
    }
    function resize() {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      width = w; height = h;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      trail.uK.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / h;
      applyOffset();
      computeFit();
      dirty = true;
    }
    function setInsets(next) {
      Object.assign(insets, next);
      offWant.set((insets.left - insets.right) / 2, (insets.top - insets.bottom) / 2);
      computeFit();
    }

    function shotParams(now) {
      const p = planePos;
      const drift = Math.sin(now * 0.00009) * 0.22;
      if (now < focusNickUntil || shot === 'nick') return { target: nick.pos, radius: width < 700 ? 30 : 22, phi: 1.2, theta: BASE_THETA + 0.75 };
      if (shot === 'intro' || shot === 'end') return { target: centre, radius: fit * (shot === 'intro' && width < 700 ? 0.56 : 1.04), phi: 0.98, theta: BASE_THETA + 0.5 + now * 0.000028 };
      if (shot === 'close') {
        const air = clamp(p.y / 26, 0, 1);
        return { target: new V3(p.x, p.y * 0.78, p.z), radius: lerp(30, 74, air), phi: lerp(1.2, 1.08, air), theta: BASE_THETA + 0.3 + drift };
      }
      return { target: new V3(lerp(centre.x, p.x, 0.32), 5, lerp(centre.z, p.z, 0.32)), radius: fit * 0.9, phi: 0.84, theta: BASE_THETA };
    }

    /* ---------- pointer, wheel and touch ---------- */
    const emitMode = () => listeners.mode.forEach((fn) => fn(mode));
    const ray = new THREE.Raycaster(), plane3 = new THREE.Plane(new V3(0, 1, 0), 0);
    function groundAt(cx, cy) {
      const rect = host.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1), cam);
      plane3.constant = -rig.target.y;
      return ray.ray.intersectPlane(plane3, new V3());
    }
    function detach() {
      if (mode === 'free') return;
      mode = 'free';
      want.theta = rig.theta; want.phi = rig.phi; want.radius = rig.radius; want.target.copy(rig.target);
      emitMode();
    }
    function keepInside(v) { v.x = clamp(v.x, -W / 2 + 4, W / 2 - 4); v.z = clamp(v.z, -D / 2 + 4, D / 2 - 4); }
    function panBy(px, py, cx, cy) {
      detach();
      applyCamera();
      const a = groundAt(px, py), b = groundAt(cx, cy);
      if (!a || !b) return;
      const dx = a.x - b.x, dz = a.z - b.z;
      if (Math.hypot(dx, dz) > rig.radius * 0.6) return; // grazing-angle rays near the horizon
      rig.target.x += dx; rig.target.z += dz;
      keepInside(rig.target);
      want.target.copy(rig.target);
      dirty = true;
    }
    function orbitBy(dx, dy) {
      if (mode === 'auto') { user.dTheta -= dx * 0.005; user.phi = clamp((user.phi == null ? shotPhi : user.phi) - dy * 0.004, 0.04, 1.36); }
      else { want.theta -= dx * 0.005; want.phi = clamp(want.phi - dy * 0.004, 0.04, 1.36); }
    }
    function zoomBy(f, cx, cy) {
      if (mode === 'auto') { user.zoom = clamp(user.zoom * f, 0.3, 3.2); return; }
      const before = want.radius;
      want.radius = clamp(before * f, 12, 760);
      const real = want.radius / before;
      if (cx !== undefined) { const hit = groundAt(cx, cy); if (hit) { want.target.x += (hit.x - want.target.x) * (1 - real); want.target.z += (hit.z - want.target.z) * (1 - real); keepInside(want.target); } }
    }
    const pointers = new Map();
    let dragKind = null, travelled = 0;
    host.addEventListener('contextmenu', (e) => e.preventDefault());
    host.addEventListener('pointerdown', (e) => {
      host.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) { dragKind = e.button === 2 || e.shiftKey || e.ctrlKey || e.altKey ? 'orbit' : 'pan'; travelled = 0; }
      host.classList.add('dragging');
    });
    const release = (e) => { pointers.delete(e.pointerId); if (!pointers.size) { dragKind = null; host.classList.remove('dragging'); } };
    host.addEventListener('pointerup', release);
    host.addEventListener('pointercancel', release);
    host.addEventListener('pointermove', (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      if (pointers.size >= 2) {
        const [idA, idB] = [...pointers.keys()];
        const a0 = pointers.get(idA), b0 = pointers.get(idB);
        pointers.set(e.pointerId, cur);
        const a1 = pointers.get(idA), b1 = pointers.get(idB);
        const d0 = Math.hypot(a0.x - b0.x, a0.y - b0.y), d1 = Math.hypot(a1.x - b1.x, a1.y - b1.y);
        if (d0 > 10 && d1 > 10) {
          detach();
          const mx = (a1.x + b1.x) / 2, my = (a1.y + b1.y) / 2;
          zoomBy(d0 / d1, mx, my);
          rig.radius = want.radius;
          let twist = Math.atan2(b1.y - a1.y, b1.x - a1.x) - Math.atan2(b0.y - a0.y, b0.x - a0.x);
          if (twist > Math.PI) twist -= 2 * Math.PI; if (twist < -Math.PI) twist += 2 * Math.PI;
          want.theta += twist; rig.theta = want.theta;
          panBy((a0.x + b0.x) / 2, (a0.y + b0.y) / 2, mx, my);
        }
        return;
      }
      pointers.set(e.pointerId, cur);
      const dx = cur.x - prev.x, dy = cur.y - prev.y;
      travelled += Math.abs(dx) + Math.abs(dy);
      if (travelled < 5) return;
      if (dragKind === 'orbit') orbitBy(dx, dy); else panBy(prev.x, prev.y, cur.x, cur.y);
    });
    host.addEventListener('wheel', (e) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1;
      zoomBy(Math.exp(clamp(e.deltaY * unit, -260, 260) * (e.ctrlKey ? 0.009 : 0.0016)), e.clientX, e.clientY);
    }, { passive: false });
    host.addEventListener('dblclick', (e) => { detach(); zoomBy(0.55, e.clientX, e.clientY); });

    /* ---------- per-frame ---------- */
    const proj = new V3();
    function placeLabels() {
      for (const l of labels) {
        let show = l.visible;
        if (show && l.far && rig.radius > l.far) show = false;
        if (show && l.near && rig.radius < l.near) show = false;
        if (show) {
          proj.copy(l.pos); proj.y += l.lift;
          proj.project(cam);
          if (proj.z > 1 || proj.z < -1 || Math.abs(proj.x) > 1.15 || Math.abs(proj.y) > 1.2) show = false;
          else {
            const x = (proj.x * 0.5 + 0.5) * width, y = (-proj.y * 0.5 + 0.5) * height;
            let t = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
            if (l === nick) {
              const dist = cam.position.distanceTo(l.pos);
              t += ` scale(${clamp(30 / dist, 0.3, 1.15).toFixed(3)})`;
            }
            l.el.style.transform = t;
          }
        }
        if (show !== l.shown) { l.el.classList.toggle('on', show); l.shown = show; }
      }
    }
    function setTime(T, dt = 0) {
      const f = clamp(T - T0, 0, N - 1);
      if (f !== lastT) { lastT = f; dirty = true; }
      nowSec = f;
      trail.uNow.value = f;
      planePos.set(sample(sx, f), sample(sy, f), sample(sz, f));
      planeGround.set(planePos.x, groundY(planePos.x, planePos.z), planePos.z);
      plane.position.copy(planePos);
      plane.rotation.set(sample(spitch, f), -sample(shdg, f), -sample(sbank, f));
      const gs = sample(sgs, f);
      plane.userData.prop.rotation.z += dt * (8 + gs * 0.5);
      if (dt) dirty = true;
    }
    function frame(dt, now) {
      /* camera */
      if (mode === 'auto') {
        const sp = shotParams(now);
        shotPhi = sp.phi;
        want.target.copy(sp.target);
        want.radius = clamp(sp.radius * user.zoom, 10, 900);
        want.phi = user.phi == null ? sp.phi : user.phi;
        want.theta = sp.theta + user.dTheta;
      }
      const k = 1 - Math.exp(-Math.min(dt, 0.08) * (mode === 'auto' ? 2.5 : 9));
      const before = rig.theta + rig.phi * 3 + rig.radius + rig.target.x + rig.target.y + rig.target.z;
      rig.theta += (want.theta - rig.theta) * k;
      rig.phi += (want.phi - rig.phi) * k;
      rig.radius += (want.radius - rig.radius) * k;
      rig.target.lerp(want.target, k);
      if (Math.abs(offWant.x - off.x) + Math.abs(offWant.y - off.y) > 0.4) { off.lerp(offWant, 1 - Math.exp(-dt * 5)); applyOffset(); dirty = true; }
      const after = rig.theta + rig.phi * 3 + rig.radius + rig.target.x + rig.target.y + rig.target.z;
      if (Math.abs(after - before) > 1e-4) dirty = true;
      if (!dirty) return;
      applyCamera();

      /* keep the airplane readable at any distance: about 120 px of wingspan */
      const dist = cam.position.distanceTo(planePos);
      planeScale = clamp(lerp(175, 112, clamp((dist - 45) / 160, 0, 1)) * trail.uK.value * dist, 2.1, 26);
      plane.scale.setScalar(planeScale);
      const agl = planePos.y - planeGround.y;
      shadow.position.set(planePos.x, planeGround.y + 0.07, planePos.z);
      const sh = planeScale * (0.95 + Math.min(agl / 70, 0.35));
      shadow.scale.set(sh, sh, 1);
      shadow.material.opacity = clamp(0.9 - agl / 34, 0.3, 0.9);
      const arr = stem.geometry.attributes.position.array;
      arr[0] = planePos.x; arr[1] = planeGround.y + 0.08; arr[2] = planePos.z; arr[3] = planePos.x; arr[4] = planePos.y; arr[5] = planePos.z;
      stem.geometry.attributes.position.needsUpdate = true;
      stem.visible = agl > 0.6;
      plane.userData.beacon.visible = Math.floor(now / 520) % 2 === 0;
      tag.pos.copy(planePos); tag.lift = planeScale * 0.42 + 0.3;

      renderer.render(scene, cam);
      placeLabels();
      dirty = false;
    }

    new ResizeObserver(resize).observe(host);
    resize();
    setTime(T0);
    applyCamera();

    return {
      ready, setTime, frame, resize, setInsets,
      zoomBy: (f) => zoomBy(f),
      recenter() { mode = 'auto'; user.dTheta = 0; user.phi = null; user.zoom = 1; emitMode(); },
      setFlat(flat) { if (mode === 'auto') user.phi = flat ? 0.05 : null; else want.phi = flat ? 0.05 : 0.95; },
      isFlat: () => (mode === 'auto' ? user.phi != null && user.phi < 0.3 : want.phi < 0.3),
      setShot(next) { if (shot !== next) { shot = next; dirty = true; } },
      focusNick(ms = 5200) { mode = 'auto'; user.dTheta = 0; user.phi = null; user.zoom = 1; focusNickUntil = performance.now() + ms; emitMode(); },
      setNick(visible, progress = 0, walking = false) {
        nick.visible = visible;
        nick.pos.lerpVectors(nickHome, nickFar, clamp(progress, 0, 1));
        nick.el.classList.toggle('walking', walking);
        dirty = true;
      },
      setTag(html, cls) { if (tag.html !== html) { tag.body.innerHTML = html; tag.html = html; } if (tag.cls !== cls) { tag.el.className = 'map-label plane-tag ' + cls + (tag.shown ? ' on' : ''); tag.cls = cls; } },
      on(type, fn) { listeners[type].push(fn); },
      mode: () => mode,
      invalidate() { dirty = true; },
      snap() { for (let i = 0; i < 90; i++) { dirty = true; frame(0.08, performance.now()); } },
      state: () => ({ alt: sample(salt, nowSec), gs: sample(sgs, nowSec), heading: ((sample(shdg, nowSec) * 180) / Math.PI % 360 + 360) % 360 }),
      profile(points) { const out = []; for (let n = 0; n < points; n++) { const f = (n / (points - 1)) * (N - 1); out.push(sample(salt, f)); } return out; },
    };
  };
})();
