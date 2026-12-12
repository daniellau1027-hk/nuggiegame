    window.addEventListener('error', function(ev) {
      const t = document.getElementById('toast');
      if (t) {
        t.textContent = '⚠️ ' + (ev.message || 'Runtime check');
        t.style.opacity = '1';
      }
    });

    window.addEventListener('load', function() {
      let toastTimeout = null;
      function showToast(msg) {
        const t = document.getElementById('toast');
        if (!t) return;
        t.textContent = msg;
        t.style.opacity = '1';
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => { t.style.opacity = '0'; }, 3000);
      }
      window.showToast = showToast;

      const canvas = document.getElementById('game-canvas');
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' });
      renderer.setSize(window.innerWidth || 800, window.innerHeight || 600);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b1528);
      scene.fog = new THREE.FogExp2(0x7389ad, 0.0016);

      const camera = new THREE.PerspectiveCamera(58, (window.innerWidth || 800) / (window.innerHeight || 600), 0.1, 950);

      // ===== FX: sky, reflective water, scope =====
      const SUN_DIR = new THREE.Vector3(180, 210, -240).normalize();
      const fxSkyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide, fog: false, depthWrite: false,
        uniforms: { sun: { value: SUN_DIR }, time: { value: 0 } },
        vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 vD; uniform vec3 sun; uniform float time;
          float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
          float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
          float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
          void main(){
            vec3 d=normalize(vD); float y=max(d.y,0.);
            vec3 c=mix(vec3(.45,.54,.68),vec3(.16,.28,.52),pow(smoothstep(0.,.35,y),.7));
            c=mix(c,vec3(.04,.07,.2),smoothstep(.3,.95,y));
            float s=max(dot(d,sun),0.);
            c+=vec3(1.,.55,.2)*pow(s,6.)*.55+vec3(1.,.8,.5)*pow(s,64.)*.8;
            vec2 uv=d.xz/(d.y+.18)*1.4+vec2(time*.004,0.);
            float cl=smoothstep(.5,.78,fbm(uv))*smoothstep(0.,.12,d.y);
            c=mix(c,mix(vec3(.55,.5,.6),vec3(1.,.72,.45),pow(s,2.)+.15),cl*.8);
            gl_FragColor=vec4(c,1.);
          }`
      });
      const rRT = new THREE.WebGLRenderTarget(768, 768);
      const rcam = new THREE.PerspectiveCamera();
      const fxWaterMat = new THREE.ShaderMaterial({
        transparent: true, fog: true,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
          tRefl: { value: rRT.texture }, tMat: { value: new THREE.Matrix4() }, time: { value: 0 }, sun: { value: SUN_DIR }, amp: { value: 0.3 }
        }]),
        vertexShader: `#include <fog_pars_vertex>
          uniform mat4 tMat; uniform float time, amp; varying float vH; varying vec4 vUv; varying vec3 vW;
          void main(){ vec4 wp=modelMatrix*vec4(position,1.); wp.y+=amp*(sin(wp.x*.09+wp.z*.05+time*.5)+.6*sin(-wp.x*.05+wp.z*.11+time*.35+2.)+.35*sin(wp.x*.21-wp.z*.17+time*.8+1.)); vH=wp.y; vW=wp.xyz; vUv=tMat*wp;
            vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: `uniform sampler2D tRefl; uniform float time, amp; uniform vec3 sun; varying float vH; varying vec4 vUv; varying vec3 vW;
          #include <fog_pars_fragment>
          vec2 slope(vec2 p,float t){ vec2 g=vec2(0.);
            for(int i=0;i<6;i++){ float fi=float(i); float a=fi*1.7+.4; vec2 d=vec2(cos(a),sin(a)); float k=.35*pow(1.55,fi);
              g+=d*k*.07/(1.+fi*.55)*cos(dot(d,p)*k+t*.04); }
            return g; }
          void main(){
            vec3 V=cameraPosition-vW; float dist=length(V); V/=dist;
            vec2 sl=slope(vW.xz,time)*exp(-dist*.004)*.25; float c1=cos(vW.x*.09+vW.z*.05+time*.5), c2=cos(-vW.x*.05+vW.z*.11+time*.35+2.), c3=cos(vW.x*.21-vW.z*.17+time*.8+1.); sl+=amp*.9*vec2(c1*.09-c2*.03+c3*.0735, c1*.05+c2*.066-c3*.0595);
            vec3 N=normalize(vec3(-sl.x,1.,-sl.y));
            vec3 refl=texture2D(tRefl,vUv.xy/vUv.w+N.xz*.035).rgb;
            float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);
            vec3 c=mix(vec3(.03,.2,.33),refl,clamp(fr*1.15+.12,0.,1.));
            c+=vec3(1.,.82,.55)*pow(max(dot(N,normalize(sun+V)),0.),380.)*2.2;
            float fm=smoothstep(.62,1.,(vH+.35)/(amp*1.95+.001))*(.5+.5*sin(vW.x*2.3+time*1.5)*sin(vW.z*2.1-time)); c=mix(c,vec3(.93,.96,1.),fm*.55); gl_FragColor=vec4(c,.93);
            #include <fog_fragment>
          }`
      });
      let fxWaterMesh = null, fxN = 0;
      const fxWind = { value: 0 };
      const fxWindU = { value: new THREE.Vector3(1, 0, 1) };
      const FXW = { a: 0.6, s: 5, x: 0.56, z: -0.83 };
      let fxWas = false, fxRip = 0;
      const fxAmp = () => 0.015;
      function fxWaveH(x, z, t) {
        return fxAmp() * (Math.sin(x * 0.09 + z * 0.05 + t * 0.5) + 0.6 * Math.sin(-x * 0.05 + z * 0.11 + t * 0.35 + 2) + 0.35 * Math.sin(x * 0.21 - z * 0.17 + t * 0.8 + 1));
      }
      const fxSlope = (x, z, t, dx, dz) => (fxWaveH(x + dx * 1.5, z + dz * 1.5, t) - fxWaveH(x - dx * 1.5, z - dz * 1.5, t)) / 3;
      const fxWindPill = document.createElement('span'); fxWindPill.className = 'pill';
      document.querySelector('#top-hud .hud-row').appendChild(fxWindPill);
      const FXL = 180, fxLeafPos = new Float32Array(FXL * 3), fxLeafCol = new Float32Array(FXL * 3);
      for (let i = 0; i < FXL; i++) {
        fxLeafPos[i * 3] = (fxH(i, 31) - 0.5) * 110; fxLeafPos[i * 3 + 1] = 0.4 + fxH(i, 32) * 7; fxLeafPos[i * 3 + 2] = (fxH(i, 33) - 0.5) * 110;
        const g = fxH(i, 34); fxLeafCol[i * 3] = 0.55 + g * 0.4; fxLeafCol[i * 3 + 1] = 0.6 + g * 0.2; fxLeafCol[i * 3 + 2] = 0.2 + g * 0.15;
      }
      const fxLeafGeo = new THREE.BufferGeometry();
      fxLeafGeo.setAttribute('position', new THREE.BufferAttribute(fxLeafPos, 3));
      fxLeafGeo.setAttribute('color', new THREE.BufferAttribute(fxLeafCol, 3));
      const fxLeaves = new THREE.Points(fxLeafGeo, new THREE.PointsMaterial({ size: 0.34, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }));
      fxLeaves.frustumCulled = false; scene.add(fxLeaves);
      function fxH(i, s) { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }
      function fxSway(mat, amt, fade) {
        mat.onBeforeCompile = sh => {
          sh.uniforms.uT = fxWind; sh.uniforms.uW = fxWindU;
          sh.vertexShader = 'uniform float uT; uniform vec3 uW;\n' + sh.vertexShader.replace('#include <begin_vertex>',
            `vec3 transformed = vec3(position);
             float ph = instanceMatrix[3].x*.31 + instanceMatrix[3].z*.23;
             float bend = ${amt.toFixed(3)} * max(position.y, 0.);
             float gu = uW.z*(.6+.4*sin(uT*.8+ph*.5)); transformed.x += (uW.x*(.55+.45*sin(uT*1.6+ph))*bend*2. + sin(uT*3.7+ph*1.7)*bend*.35)*gu;
             transformed.z += (uW.y*(.55+.45*sin(uT*1.6+ph))*bend*2. + cos(uT*1.3+ph*1.2)*bend*.5)*gu;
             ${fade ? 'transformed *= 1. - smoothstep(55., 95., distance((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz, cameraPosition));' : ''}`);
        };
      }
      function fxMerge(parts) {
        const P = [], N = [], C = [], m = new THREE.Matrix4(), col = new THREE.Color();
        parts.forEach(pt => {
          const g = pt.g.index ? pt.g.toNonIndexed() : pt.g.clone();
          m.compose(new THREE.Vector3(pt.x || 0, pt.y || 0, pt.z || 0), new THREE.Quaternion(), new THREE.Vector3(pt.sx || 1, pt.sy || 1, pt.sz || 1));
          g.applyMatrix4(m); col.setHex(pt.c);
          const p = g.attributes.position, n = g.attributes.normal;
          for (let i = 0; i < p.count; i++) {
            const k = pt.tip ? 0.8 + 0.4 * Math.min(1, Math.max(0, (p.getY(i) - pt.y) / (pt.tip))) : 1;
            P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(col.r * k, col.g * k, col.b * k);
          }
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
        return g;
      }
      function fxBuildVegetation(group) {
        const cone = (r, h) => new THREE.ConeGeometry(r, h, 7), ico = (r, d) => new THREE.IcosahedronGeometry(r, d);
        const trunk = (c) => ({ g: new THREE.CylinderGeometry(0.22, 0.42, 3.2, 7), y: 1.6, c });
        const pine = fxMerge([trunk(0x4a2f1a),
          { g: cone(2.5, 2.6), y: 3.1, c: 0x14532d, tip: 2.6 }, { g: cone(2.0, 2.4), y: 4.6, c: 0x166534, tip: 2.4 },
          { g: cone(1.5, 2.2), y: 6.0, c: 0x15803d, tip: 2.2 }, { g: cone(0.95, 2.0), y: 7.3, c: 0x22a04a, tip: 2.0 }]);
        const broad = (c1, c2) => fxMerge([trunk(0x5b3a1e),
          { g: ico(2.1, 1), y: 4.6, c: c1 }, { g: ico(1.5, 1), x: 1.5, y: 4.0, z: 0.4, c: c2 },
          { g: ico(1.4, 1), x: -1.3, y: 4.3, z: -0.6, c: c2 }, { g: ico(1.3, 1), x: 0.2, y: 5.9, z: 0.3, c: c1 }]);
        const kinds = [pine, broad(0x2f8f3a, 0x3fae49), broad(0xf472b6, 0xf9a8d4)];
        const maxN = 700, meshes = kinds.map(g => {
          const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }); fxSway(mat, 0.012, false);
          const im = new THREE.InstancedMesh(g, mat, maxN); im.userData.n = 0; im.frustumCulled = false; group.add(im); return im;
        });
        const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
        const rocks = new THREE.InstancedMesh(ico(1, 0), rockMat, 420); rocks.userData.n = 0; rocks.frustumCulled = false; group.add(rocks);
        const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); fxSway(grassMat, 0.22, true);
        const gg = [], gc = [], gn = [], b0 = new THREE.Color(0x1d5e22), b1 = new THREE.Color(0xb5e34a);
        for (let b = 0; b < 6; b++) {
          const a = b * 1.047 + (b % 2) * 0.3, r = 0.1 + (b % 3) * 0.05, h = 0.75 + (b % 3) * 0.15;
          const cx = Math.cos(a) * r, cz = Math.sin(a) * r, px = -Math.sin(a) * 0.08, pz = Math.cos(a) * 0.08;
          gg.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, cx + Math.cos(a) * 0.3, h, cz + Math.sin(a) * 0.3);
          gc.push(b0.r, b0.g, b0.b, b0.r, b0.g, b0.b, b1.r, b1.g, b1.b); gn.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        }
        const grassGeo = new THREE.BufferGeometry();
        grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(gg, 3));
        grassGeo.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
        grassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(gn, 3));
        const grass = new THREE.InstancedMesh(grassGeo, grassMat, 24000); grass.userData.n = 0; grass.frustumCulled = false;
        grass.userData.fxd = 1; grass.receiveShadow = true; group.add(grass);
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
        const put = (im, x, y, z, sx, sy, sz, rot, tint) => {
          q.setFromAxisAngle(up, rot); m.compose(pos.set(x, y, z), q, sc.set(sx, sy, sz));
          im.setMatrixAt(im.userData.n, m); im.setColorAt(im.userData.n, tint); im.userData.n++;
        };
        const biome = (x, z, y) => Math.hypot(x + 155, z - 155) < 68 || Math.hypot(x + 150, z + 115) < 70 || Math.hypot(x, z - 175) < 64 || Math.hypot(x - 145, z - 145) < 70 && y > 10;
        for (let i = 0; i < 1900; i++) {
          const x = (fxH(i, 1) - 0.5) * 500, z = -150 + fxH(i, 2) * 410, y = getTerrainHeight(x, z);
          if (y < 0.5 || y > 16 || Math.hypot(x, z) < 38 || biome(x, z, y)) continue;
          if (fxH(i, 3) > 0.5 + 0.5 * Math.sin(x * 0.021 + 1) * Math.cos(z * 0.017)) continue;
          const sak = x > 40 && z > -30 && z < 60, k = sak ? 2 : (y > 5 || fxH(i, 4) < 0.5) ? 0 : 1, im = meshes[k];
          if (im.userData.n >= maxN) continue;
          const s = 0.8 + fxH(i, 5) * 0.8, v = 0.85 + fxH(i, 6) * 0.3;
          put(im, x, y - 0.1, z, s, s * (0.9 + fxH(i, 7) * 0.3), s, fxH(i, 8) * 6.28, col.setRGB(v, v, v));
        }
        for (let i = 0; i < 2600; i++) {
          const x = (fxH(i, 11) - 0.5) * 520, z = -160 + fxH(i, 12) * 420, y = getTerrainHeight(x, z);
          if (y < 0.2 || Math.hypot(x, z) < 34 || rocks.userData.n >= 420) continue;
          if (fxH(i, 13) > 0.05 + Math.min(1, y / 28) * 0.5) continue;
          const s = 0.5 + fxH(i, 14) * (y > 12 ? 3.2 : 1.6), v = 0.55 + fxH(i, 15) * 0.5;
          put(rocks, x, y + s * 0.15, z, s * 1.3, s * 0.8, s, fxH(i, 16) * 6.28, col.setRGB(v, v * 0.95, v * 0.88));
        }
        for (let i = 0; i < 46000 && grass.userData.n < 24000; i++) {
          const x = (fxH(i, 21) - 0.5) * 500, z = -160 + fxH(i, 22) * 420, y = getTerrainHeight(x, z);
          if (y < 0.25 || y > 9 || Math.hypot(x, z) < 32 || biome(x, z, y)) continue;
          if (Math.abs(getTerrainHeight(x + 1.2, z) - y) > 1.1) continue;
          const s = 1.3 + fxH(i, 23) * 0.9, d = fxH(i, 24);
          put(grass, x, y, z, s, 0.6 + fxH(i, 25) * 0.5, s, fxH(i, 26) * 6.28, col.setRGB(0.75 + d * 0.35, 0.85 + d * 0.2, 0.6 + d * 0.25));
        }
        [...meshes, rocks, grass].forEach(im => { im.count = im.userData.n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });
      }
      function fxShadeTerrain(geo) {
        const pa = geo.attributes.position, na = geo.attributes.normal, ca = geo.attributes.color, c = new THREE.Color(), t = new THREE.Color(), u = new THREE.Color();
        const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
        const bands = [0xc2410c, 0xd97706, 0xa83a0e, 0xe9a15b].map(h => new THREE.Color(h));
        for (let i = 0; i < pa.count; i++) {
          const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), sl = 1 - na.getY(i);
          const nz = Math.sin(x * 0.7 + z * 0.3) * Math.cos(z * 0.6 - x * 0.2), st = 0.5 + 0.5 * Math.sin(y * 1.1 + nz * 0.8);
          c.fromBufferAttribute(ca, i);
          const dM = Math.hypot(x - 145, z - 145), dV = Math.hypot(x + 155, z - 155), dG = Math.hypot(x + 150, z + 115), dE = Math.hypot(x, z - 175);
          if (y > 0.3 && sl > 0.1) c.lerp(t.setHex(0x6b5f52).lerp(u.setHex(0x9a8c7a), st), ss(0.1, 0.34, sl));
          if (dM < 95 && y > 9) {
            c.lerp(t.setHex(0x6b6258).lerp(u.setHex(0x95897a), st), ss(9, 17, y));
            c.lerp(t.setHex(0xf3f7fb), ss(26 + nz * 2, 33 + nz * 2, y) * (1 - ss(0.3, 0.58, sl)));
          }
          if (dV < 62 && y > 2) {
            c.setHex(0x2f2a28).lerp(t.setHex(0x4b403a), st);
            c.lerp(t.setHex(0xb4440f), ss(17, 21.5, y) * (0.5 + 0.5 * nz));
          }
          if (dG < 64 && y > 1) c.setHex(0xe0f2fe).lerp(t.setHex(0x7db8f5), Math.min(1, Math.abs(Math.sin(x * 0.4) * Math.sin(z * 0.35)) + ss(0.12, 0.4, sl)));
          if (dE < 60 && y > 1) { c.copy(bands[Math.floor(y / 1.3 + nz * 0.3 + 40) % 4]); c.multiplyScalar(1 - ss(0.1, 0.5, sl) * 0.35); }
          ca.setXYZ(i, c.r, c.g, c.b);
        }
        ca.needsUpdate = true;
      }
      const SC = { mags: [4, 8, 14], zi: 0, pitch: 0, blend: 0, kick: 0, breath: 1, tired: false, hold: false, hid: false,
                   eye: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), tick: 0, dotMil: 1, on: false };
      const scopeEl = document.getElementById('scope'), scopeCv = document.getElementById('scope-cv');
      const scopeFov = () => 2 * Math.atan(Math.tan(29 * Math.PI / 180) / SC.mags[SC.zi]) * 180 / Math.PI;
      window.scopeHold = v => { SC.hold = v; };
      window.scopeStep = d => { SC.zi = Math.max(0, Math.min(SC.mags.length - 1, SC.zi + d)); drawScope(); };
      function canScope() {
        return state.vehicleType === 'none' && state.weaponMode !== 'melee' && (state.sector === 0 || state.sector === 1 || state.sector === 5);
      }
      function drawScope() {
        const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
        scopeCv.width = w * dpr; scopeCv.height = h * dpr;
        const c = scopeCv.getContext('2d'); c.scale(dpr, dpr);
        const x = w / 2, y = h / 2, R = Math.min(w, h) * 0.46, T = Math.PI * 2;
        c.fillStyle = '#000'; c.beginPath(); c.rect(0, 0, w, h); c.arc(x, y, R, 0, T, true); c.fill('evenodd');
        let g = c.createRadialGradient(x, y, R * .72, x, y, R);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.85, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,.92)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, T); c.fill();
        g = c.createRadialGradient(x, y, R * .9, x, y, R);
        g.addColorStop(0, 'rgba(120,80,255,0)'); g.addColorStop(.7, 'rgba(110,70,255,.16)'); g.addColorStop(1, 'rgba(40,220,160,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, T); c.fill();
        g = c.createLinearGradient(x - R, y - R, x + R, y + R);
        g.addColorStop(0, '#6b7280'); g.addColorStop(.45, '#111827'); g.addColorStop(1, '#374151');
        c.strokeStyle = g; c.lineWidth = R * .05; c.beginPath(); c.arc(x, y, R * 1.015, 0, T); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, R * .995, Math.PI * 1.05, Math.PI * 1.45); c.stroke();
        c.save(); c.beginPath(); c.arc(x, y, R * .97, 0, T); c.clip();
        g = c.createLinearGradient(x - R * .6, y - R * .7, x, y - R * .05);
        g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.beginPath(); c.ellipse(x - R * .38, y - R * .42, R * .5, R * .16, -.7, 0, T); c.fill(); c.restore();
        // mil-dot duplex reticle
        const gap = R * .1, sp = R * .115;
        c.strokeStyle = c.fillStyle = 'rgba(8,8,8,.92)'; c.lineWidth = 1.2; c.beginPath();
        c.moveTo(x - R * .98, y); c.lineTo(x - gap, y); c.moveTo(x + gap, y); c.lineTo(x + R * .98, y);
        c.moveTo(x, y - R * .98); c.lineTo(x, y - gap); c.moveTo(x, y + gap); c.lineTo(x, y + R * .98); c.stroke();
        c.lineWidth = R * .02; c.beginPath();
        c.moveTo(x - R * .98, y); c.lineTo(x - R * .5, y); c.moveTo(x + R * .5, y); c.lineTo(x + R * .98, y);
        c.moveTo(x, y + R * .5); c.lineTo(x, y + R * .98); c.moveTo(x, y - R * .98); c.lineTo(x, y - R * .5); c.stroke();
        for (let i = 1; i <= 4; i++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => {
          c.beginPath(); c.arc(x + d[0] * sp * i, y + d[1] * sp * i, R * .0095, 0, T); c.fill();
        });
        c.fillStyle = 'rgba(255,40,40,.95)'; c.beginPath(); c.arc(x, y, R * .0045, 0, T); c.fill();
        SC.dotMil = 1000 * 2 * Math.tan(scopeFov() * Math.PI / 360) * sp / h;
      }
      function scopeUpdate(dt, t, desiredCam, focus) {
        const can = canScope();
        if (state.scoped && !can) { state.scoped = false; document.getElementById('btn-scope').classList.remove('active'); }
        SC.on = state.scoped && can;
        SC.blend += ((SC.on ? 1 : 0) - SC.blend) * Math.min(1, 9 * dt);
        if (SC.blend < 0.01) SC.blend = 0;
        scopeEl.classList.toggle('on', SC.on && SC.blend > 0.6);
        document.body.classList.toggle('scoped', SC.on);
        if (SC.blend > 0.8 && !SC.hid) { player.root.visible = false; SC.hid = true; }
        else if (SC.blend <= 0.8 && SC.hid) { player.root.visible = true; SC.hid = false; }
        if (SC.on) {
          const held = keys['shift'] || SC.hold, moving = Math.hypot(player.velX, player.velZ);
          if (SC.breath < 0.02) SC.tired = true; else if (SC.breath > 0.35) SC.tired = false;
          const holding = held && !SC.tired;
          SC.breath = Math.max(0, Math.min(1, SC.breath + (holding ? -0.32 : 0.22) * dt));
          const amp = (holding ? 0.1 : 1) * (0.0014 + moving * 0.0003) * (SC.tired ? 1.6 : 1);
          SC.kick *= Math.exp(-7 * dt);
          const yaw = camYaw + Math.sin(t * 1.3) * amp + Math.sin(t * 3.1) * amp * .4;
          const pit = SC.pitch + Math.cos(t * 1.7) * amp + Math.sin(t * 2.6 + 1) * amp * .4 + SC.kick;
          player.root.rotation.y = camYaw;
          SC.dir.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit));
          SC.eye.copy(player.root.position); SC.eye.y += 1.5;
          SC.eye.x += Math.sin(camYaw) * 0.3; SC.eye.z += Math.cos(camYaw) * 0.3;
          if (SC.tick++ % 6 === 0) {
            let d = 0, hit = false;
            enemies.forEach(en => {
              if (en.hp <= 0) return;
              const p = en.root.position, ox = p.x - SC.eye.x, oy = p.y + 1.1 - SC.eye.y, oz = p.z - SC.eye.z;
              const tt = ox * SC.dir.x + oy * SC.dir.y + oz * SC.dir.z;
              if (tt < 2 || tt > 600 || (hit && tt > d)) return;
              const dx = ox - SC.dir.x * tt, dy = oy - SC.dir.y * tt, dz = oz - SC.dir.z * tt;
              if (dx * dx + dy * dy + dz * dz < (en.isBoss ? 9 : 1.6)) { d = tt; hit = true; }
            });
            if (!hit) for (let r = 3; r < 600; r += 3) {
              const px = SC.eye.x + SC.dir.x * r, py = SC.eye.y + SC.dir.y * r, pz = SC.eye.z + SC.dir.z * r;
              if (py < Math.max(getTerrainHeight(px, pz), state.sector === 0 ? -0.35 : -1e9)) { d = r; break; }
            }
            document.getElementById('ro-z').textContent = SC.mags[SC.zi] + '×';
            const rr = document.getElementById('ro-r');
            rr.textContent = d ? Math.round(d) + ' m' : '— m'; rr.style.color = hit ? '#fb7185' : '#fcd34d';
            const cw = FXW.s * (-FXW.x * Math.cos(camYaw) + FXW.z * Math.sin(camYaw));
            document.getElementById('ro-e').textContent = (SC.pitch * 57.3).toFixed(1) + '° · ' + SC.dotMil.toFixed(1) + ' mil/dot · 💨 ' + (cw > 0 ? '→ ' : '← ') + Math.abs(cw).toFixed(1) + ' m/s';
          }
          const b = SC.breath * 100;
          document.getElementById('btn-breath').style.background = `linear-gradient(90deg,rgba(56,189,248,.6) ${b}%,rgba(15,23,42,.92) ${b}%)`;
        }
        if (SC.on) camera.position.lerp(SC.eye, Math.min(1, 20 * dt)); else camera.position.lerp(desiredCam, 12 * dt);
        camera.lookAt(focus.clone().lerp(SC.eye.clone().addScaledVector(SC.dir, 60), SC.blend));
      }
      function fxFlag() {
        scene.traverse(o => {
          if (!o.isMesh || o.userData.fxd) return;
          o.userData.fxd = 1;
          const m = o.material;
          if (!m || !m.isMeshStandardMaterial || m.transparent) return;
          o.receiveShadow = true;
          const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
          if (g.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 0.3) o.castShadow = true;
        });
      }

      // 3-Point Studio Lighting + Survival Horror Flashlight
      const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x334155, 0.95);
      scene.add(hemiLight);
      const dirLight = new THREE.DirectionalLight(0xffedd5, 1.15);
      dirLight.position.set(110, 160, -90);
      const SUN_OFF = dirLight.position.clone();
      dirLight.castShadow = true; dirLight.shadow.mapSize.set(2048, 2048);
      Object.assign(dirLight.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 420 });
      dirLight.shadow.bias = -0.0004; dirLight.shadow.normalBias = 0.06; scene.add(dirLight.target);
      scene.add(dirLight);
      const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
      rimLight.position.set(-100, 80, 110);
      scene.add(rimLight);
      const horrorFlashlight = new THREE.SpotLight(0xfef9c3, 3.4, 48, Math.PI / 5.0, 0.45, 1.1);
      horrorFlashlight.visible = false;
      scene.add(horrorFlashlight, horrorFlashlight.target);

      // Golden Hour Sky Dome, Starfield & Sun Corona
      const skyDome = new THREE.Mesh(
        new THREE.SphereGeometry(520, 32, 20),
        fxSkyMat
      );
      scene.add(skyDome);

      const sunDisc = new THREE.Mesh(
        new THREE.SphereGeometry(22, 20, 20),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      sunDisc.position.set(180, 210, -240);
      const sunHalo = new THREE.Mesh(
        new THREE.SphereGeometry(36, 20, 20),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.28 })
      );
      sunHalo.position.copy(sunDisc.position);
      scene.add(sunDisc, sunHalo);

      const starGeo = new THREE.BufferGeometry();
      const starVerts = [];
      for (let s = 0; s < 420; s++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.46;
        const r = 480;
        starVerts.push(
          Math.cos(theta) * Math.sin(phi) * r,
          Math.cos(phi) * r,
          Math.sin(theta) * Math.sin(phi) * r
        );
      }
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
      const starField = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xf8fafc, size: 1.8 }));
      scene.add(starField);

      // Procedural Textures (Crispy Nugget Texture, Plaza Tiles, Signboards)
      function makeNuggetTexture(baseHex) {
        const c = document.createElement('canvas');
        c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        const col = new THREE.Color(baseHex);
        ctx.fillStyle = '#' + col.getHexString();
        ctx.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 420; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(120,53,15,0.16)';
          ctx.beginPath();
          ctx.arc(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }

      function makePlazaTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.strokeRect(6, 6, 244, 244);
        ctx.strokeStyle = 'rgba(250,204,21,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(24, 24, 208, 208);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(10, 10);
        return tex;
      }
      const plazaTex = makePlazaTexture();

      function makeSignTexture(title, subtitle, borderHex) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 512, 128);
        ctx.strokeStyle = borderHex || '#38bdf8';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, 504, 120);
        ctx.fillStyle = '#facc15';
        ctx.font = '900 34px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, 256, 56);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 22px Inter, sans-serif';
        ctx.fillText(subtitle, 256, 98);
        return new THREE.CanvasTexture(c);
      }

      // Game Catalog Data
      const SECTOR_NAMES = [
        'Forest & Castle', 'Combat Arena', 'Neon Racing', 'Haunted Swamp',
        'FIFA Stadium', 'Void Abyss', 'Sky Parkour'
      ];

      const TERRAIN_38_LIST = [
        'Central Camp Hub', 'Emerald Whisper Woods', 'Sunlit Clover Meadow', 'Sky-Piercing Alpine Peaks',
        'Obsidian Magma Volcano', 'Glacier Crystal Highlands', 'Red-Rock Canyon Mesas', 'Cherry Blossom Sakura Grove',
        'Golden Dune Oasis', 'Turquoise Mirror Lake', 'Northern Sapphire Sea', 'Royal Dreadnought Castle Grounds',
        'Bandit Crossroads', 'Ancient Stone Aqueduct', 'Amber Pine Ridge', 'Misty Fern Hollow',
        'Basalt Pillar Valley', 'Starlight Observatory Hill', 'Sunken Temple Ruins', 'Frostbite Tundra',
        'Crimson Maple Trail', 'Thunderhead Plateau', 'Gilded Wheat Plains', 'Crystal Cavern Outcrop',
        'Emerald Bamboo Thicket', 'Volcanic Ash Flats', 'Highland Windmill Downs', 'Cobalt Fjord Shore',
        'Sunstone Terraces', 'Moonlit Silver Glade', 'Ironforge Quarry', 'Wildflower Basin',
        'Dragonspine Crag', 'Lagoon Palm Sandbar', 'Whispering Willow Marsh', 'Cloudbreak Summit',
        'Titan Footstep Crater', 'Horizon Overlook'
      ];

      const NUGGIE_SKINS = [
        { name: 'Original Crispy Gold', body: 0xf59e0b, crust: 0x38bdf8, metal: 0.15 },
        { name: 'Spicy Nashville Red', body: 0xef4444, crust: 0xfacc15, metal: 0.2 },
        { name: 'Cyber Neon Cyan', body: 0x06b6d4, crust: 0xf472b6, metal: 0.45 },
        { name: '24K Royal Bullion', body: 0xfacc15, crust: 0xffffff, metal: 0.85 },
        { name: 'Shadow Ninja Obsidian', body: 0x1e293b, crust: 0xef4444, metal: 0.4 },
        { name: 'Matcha Green Tea', body: 0x22c55e, crust: 0xfef08a, metal: 0.15 },
        { name: 'Galaxy Void Purple', body: 0x7c3aed, crust: 0x38bdf8, metal: 0.5 },
        { name: 'Sakura Strawberry', body: 0xf472b6, crust: 0xffffff, metal: 0.2 },
        { name: 'Arctic Glacier Ice', body: 0xbae6fd, crust: 0x0284c7, metal: 0.6 },
        { name: 'Magma Core Lava', body: 0xea580c, crust: 0xfef08a, metal: 0.35 },
        { name: 'Emerald Dragon', body: 0x10b981, crust: 0xf59e0b, metal: 0.55 },
        { name: 'Chrome Titanium', body: 0x94a3b8, crust: 0x38bdf8, metal: 0.9 },
        { name: 'Blueberry Slush', body: 0x3b82f6, crust: 0xfacc15, metal: 0.25 },
        { name: 'Honey Mustard', body: 0xeab308, crust: 0x78350f, metal: 0.2 },
        { name: 'Cotton Candy', body: 0xe879f9, crust: 0x67e8f9, metal: 0.25 },
        { name: 'Camo Ranger', body: 0x4d7c0f, crust: 0xd97706, metal: 0.2 },
        { name: 'Platinum Diamond', body: 0xe2e8f0, crust: 0x38bdf8, metal: 0.95 },
        { name: 'Sunset Coral', body: 0xfb7185, crust: 0xfde047, metal: 0.25 },
        { name: 'Electric Lime', body: 0x84cc16, crust: 0x0f172a, metal: 0.3 },
        { name: 'Midnight Indigo', body: 0x312e81, crust: 0xc084fc, metal: 0.45 },
        { name: 'Copper Steampunk', body: 0xb45309, crust: 0x22d3ee, metal: 0.75 },
        { name: 'Ghostly Ectoplasm', body: 0x99f6e4, crust: 0x34d399, metal: 0.3 },
        { name: 'Crimson Samurai', body: 0x991b1b, crust: 0xfacc15, metal: 0.6 },
        { name: 'Rainbow Starlight', body: 0xf43f5e, crust: 0x38bdf8, metal: 0.7 }
      ];

      const NUGGIE_DRIP = [
        { name: 'Cute Sprout Leaf', type: 'sprout', color: 0x22c55e },
        { name: '24K King Crown', type: 'crown', color: 0xfacc15 },
        { name: 'Pro Gamer Headset', type: 'headset', color: 0x38bdf8 },
        { name: 'Angel Halo Ring', type: 'halo', color: 0xfef08a },
        { name: 'Gundam V-Fin Crest', type: 'vfin', color: 0xfacc15 },
        { name: 'Samurai Kabuto Horn', type: 'vfin', color: 0xef4444 },
        { name: 'Cyber Visor Shades', type: 'headset', color: 0xf472b6 },
        { name: 'Lucky Clover Sprout', type: 'sprout', color: 0x4ade80 },
        { name: 'Diamond Sovereign Crown', type: 'crown', color: 0x38bdf8 },
        { name: 'Neon DJ Headphones', type: 'headset', color: 0xa855f7 },
        { name: 'Solar Flare Halo', type: 'halo', color: 0xf97316 },
        { name: 'Mecha Commander Fin', type: 'vfin', color: 0x22d3ee },
        { name: 'Golden Bamboo Leaf', type: 'sprout', color: 0xfacc15 },
        { name: 'Shadow Emperor Crown', type: 'crown', color: 0xf43f5e },
        { name: 'Crimson Studio Cans', type: 'headset', color: 0xef4444 },
        { name: 'Void Star Halo', type: 'halo', color: 0xc084fc },
        { name: 'Unicorn Gundam Crest', type: 'vfin', color: 0xffffff },
        { name: 'Sakura Blossom Leaf', type: 'sprout', color: 0xf472b6 },
        { name: 'Emerald Prince Crown', type: 'crown', color: 0x10b981 },
        { name: 'Arctic Sonar Headset', type: 'headset', color: 0xbae6fd },
        { name: 'Plasma Ring Halo', type: 'halo', color: 0x38bdf8 },
        { name: 'Dragon Horn Crest', type: 'vfin', color: 0xf59e0b },
        { name: 'Mint Herb Sprout', type: 'sprout', color: 0x34d399 },
        { name: 'PS5 Platinum Crown', type: 'crown', color: 0xe2e8f0 }
      ];

      const EMOTE_LIST = [
        { name: 'Victory Spin', style: 'spin' },
        { name: '30-30-30 Backflip', style: 'flip' },
        { name: 'Nuggie Hop Dance', style: 'hop' },
        { name: 'Breakdance Tornado', style: 'spin' },
        { name: 'Heroic Fist Pump', style: 'hop' },
        { name: 'Zero-G Moonwalk', style: 'flip' },
        { name: 'Gundam Launch Pose', style: 'hop' },
        { name: 'Crispy Shuffle', style: 'spin' },
        { name: 'Champion Somersault', style: 'flip' },
        { name: 'Kawaii Wiggle', style: 'hop' },
        { name: 'Hyper Helix Spin', style: 'spin' },
        { name: 'Skyward Cartwheel', style: 'flip' },
        { name: 'DJ Beat Bounce', style: 'hop' },
        { name: 'Samurai Blade Bow', style: 'hop' },
        { name: 'Turbo Gyroscope', style: 'spin' },
        { name: 'PS5 Platinum Flex', style: 'flip' }
      ];

      const GUN_MODELS = Array.from({ length: 130 }, (_, i) => {
        const prefixes = ['Golden Nugget', 'Barrett .50', 'Cyber Plasma', 'Dragonfire', 'Hyperion', 'Valkyrie', 'Thunderbolt', 'Omega Rail', 'Frostbite', 'Nova'];
        const types = ['Blaster', 'Rifle', 'SMG', 'Cannon', 'Carbine', 'Striker', 'Repeater', 'Sniper', 'Pulser', 'Gatling', 'Viper', 'Launcher', 'Disruptor'];
        const cols = [0xfacc15, 0x38bdf8, 0xef4444, 0xa855f7, 0x22c55e, 0xf97316, 0xec4899, 0x22d3ee];
        const typeName = types[Math.floor(i / 10) % types.length];
        const isSniper = typeName === 'Sniper' || typeName === 'Rail' || prefixes[i % prefixes.length] === 'Barrett .50';
        const isHeavy = typeName === 'Cannon' || typeName === 'Gatling' || typeName === 'Launcher';
        const isRapid = typeName === 'SMG' || typeName === 'Repeater' || typeName === 'Gatling';
        return {
          name: i === 0 ? 'Golden Nugget Blaster' : `${prefixes[i % prefixes.length]} ${typeName} Mk.${(i % 9) + 1}`,
          archetype: isSniper ? 'sniper' : isHeavy ? 'heavy' : isRapid ? 'smg' : 'rifle',
          dmg: (isSniper ? 135 : isHeavy ? 110 : 42) + i * 5,
          rate: isSniper ? 0.55 : isHeavy ? 0.42 : isRapid ? 0.09 : 0.18,
          magSize: isSniper ? 8 : isHeavy ? 12 : isRapid ? 45 : 30,
          reloadTime: isSniper ? 1.4 : isHeavy ? 1.6 : 1.05,
          spread: isSniper ? 0.005 : isRapid ? 0.055 : 0.022,
          color: cols[i % cols.length]
        };
      });

      const MELEE_MODELS = Array.from({ length: 22 }, (_, i) => {
        const names = ['Flaming Katana', 'Gundam Beam Saber', '24K Golden Frying Pan', 'Cyber Energy Greatsword', 'Frostbite Halberd', 'Thunder Hammer', 'Void Scythe', 'Sakura Dual Blades', 'Dragon Fang Spear', 'Plasma Chainsaw', 'Obsidian Cleaver'];
        const cols = [0xf97316, 0xec4899, 0xfacc15, 0x38bdf8, 0x22d3ee, 0xa855f7];
        const baseName = names[i % names.length];
        const shape = baseName.includes('Hammer') ? 'hammer'
          : baseName.includes('Scythe') ? 'scythe'
          : baseName.includes('Pan') ? 'pan'
          : baseName.includes('Spear') || baseName.includes('Halberd') ? 'spear'
          : 'sword';
        return {
          name: `${baseName}${i >= names.length ? ' EX' : ''}`,
          shape,
          dmg: (shape === 'hammer' ? 210 : shape === 'spear' ? 165 : 150) + i * 24,
          reach: shape === 'spear' || shape === 'scythe' ? 6.8 : 5.4,
          cooldown: shape === 'hammer' ? 0.48 : 0.30,
          color: cols[i % cols.length]
        };
      });

      const MOD_MODELS = Array.from({ length: 24 }, (_, i) => {
        const names = ['Standard FMJ', 'Inferno Fire Rounds', 'Cryo Ice Shards', 'Tesla Chain Lightning', 'Void Gravity Cores', '30-30-30 Explosive', 'Neon Laser Beams', 'Toxic Acid Splash'];
        const cols = [0xfacc15, 0xf97316, 0x38bdf8, 0x22d3ee, 0xa855f7, 0xef4444, 0xec4899, 0x22c55e];
        return {
          name: `${names[i % names.length]} Lv.${Math.floor(i / 8) + 1}`,
          color: cols[i % cols.length],
          bonusDmg: i * 12
        };
      });

      const TANK_MODELS = Array.from({ length: 55 }, (_, i) => {
        const names = ['Nugget Abrams M1', 'Gundam Land Dreadnought', 'Titan Rail-Tank', 'Inferno Siege Crawler', 'Cyber Hover-Panzer'];
        const cols = [0x4d7c0f, 0x334155, 0xb91c1c, 0x0369a1, 0xd97706];
        return {
          name: `${names[i % names.length]} #${i + 1}`,
          dmg: 180 + i * 15,
          speed: 15 + (i % 6),
          color: cols[i % cols.length]
        };
      });

      const MECH_MODELS = Array.from({ length: 20 }, (_, i) => {
        const names = ['RX-78 Nugget Gundam', 'Strike Freedom Wing', 'Unicorn Destroy Mode', 'Barbatos Lupus Rex', 'Exia Seven Sword', 'Wing Zero Endless', 'Nu-Gundam Fin Funnel', 'Sazabi Crimson Comet', 'Astray Red Frame', '00 Raiser Quantum'];
        const cols = [0xf8fafc, 0x38bdf8, 0xef4444, 0xfacc15, 0xa855f7];
        return {
          name: `${names[i % names.length]} Mk.${Math.floor(i / 10) + 1}`,
          dmg: 240 + i * 35,
          speed: 19 + (i % 5),
          color: cols[i % cols.length]
        };
      });

      const BOAT_MODELS = Array.from({ length: 18 }, (_, i) => {
        const names = ['Nugget Hydrofoil', 'Gundam White Base Cruiser', 'Golden Yacht', 'Aegis Missile Destroyer', 'Cyber Jet-Catamaran', 'Pirate Galleon'];
        const cols = [0x0284c7, 0xf8fafc, 0xfacc15, 0x334155, 0xec4899, 0x92400e];
        return {
          name: `${names[i % names.length]} V${(i % 3) + 1}`,
          dmg: 160 + i * 20,
          speed: 22 + (i % 6),
          color: cols[i % cols.length]
        };
      });

      const CINEMA_ACTS = [
        'Act I: Born in the Golden Fryer, the Hero Nuggie vows to protect Central Camp Hub!',
        'Act II: Bandits ambush the Canyon Roads—Nuggie calls down the RX-78 Gundam Mech!',
        'Act III: Storming Royal Dreadnought Castle to defeat the Castle King Dreadnought!',
        'Act IV: Victory Dance at Sunset over the 38 Terrains of Earth!'
      ];
      let cinemaActIdx = 0;

      // Global Player & World State
      const state = {
        sector: 0,
        activeTerrainIdx: 0,
        coins: 25000,
        hp: 500,
        maxHp: 500,
        ammo: 30,
        maxAmmo: 30,
        reloadingTimer: 0,
        gunRecoil: 0,
        gunCondition: 100,
        gunJammed: false,
        weaponMode: 'gun',
        selectedGunIdx: 0,
        selectedMeleeIdx: 0,
        selectedModIdx: 1,
        selectedSkinIdx: 0,
        selectedDripIdx: 0,
        selectedEmoteIdx: 0,
        selectedTankIdx: 0,
        selectedMechIdx: 0,
        selectedBoatIdx: 0,
        vehicleType: 'none', // 'none', 'tank', 'mech', 'boat'
        mechFlying: false,
        scoped: false,
        camMode: 0, // 0: 3rd-person, 1: Far Tactical, 2: Close Action
        pocketNuggieActive: false,
        cluesFound: 0,
        chestsOpened: 0,
        screenShake: 0,
        emoteTimer: 0,
        emoteStyle: 'spin',
        slashTimer: 0,
        slashCooldown: 0,
        combatRegenDelay: 0,
        hubDoorCooldown: 0,
        hubCoreHp: 1000,
        hubCoreMaxHp: 1000,
        hubDay: 1,
        hubDayTime: 0,
        hubDayLength: 36,
        hubDailyRaidSpawned: false,
        hubReactorCap: 100,
        hubDropperRate: 60,
        hubDropperTimer: 0,
        hubBankedCoins: 180,
        owned: {
          guns: new Set([0]),
          melee: new Set([0]),
          mods: new Set([0, 1]),
          tanks: new Set([0]),
          mechs: new Set([0]),
          boats: new Set([0]),
          skins: new Set([0]),
          drip: new Set([0]),
          emotes: new Set([0, 1, 2])
        }
      };
      window.state = state;

      // ========================================================
      // ADORABLE CHIBI CHICKEN-NUGGET MASCOT CHARACTER BUILDER
      // ========================================================
      function createNuggieCharacter(skinCfg, isEnemy = false, scale = 1.0) {
        const root = new THREE.Group();
        root.scale.setScalar(scale);
        const visual = new THREE.Group();
        root.add(visual);

        const bodyTex = makeNuggetTexture(isEnemy ? 0x7f1d1d : skinCfg.body);
        const bodyMat = new THREE.MeshStandardMaterial({
          color: isEnemy ? 0xef4444 : skinCfg.body,
          map: bodyTex,
          roughness: 0.52,
          metalness: skinCfg.metal || 0.15
        });

        // Plump Chibi Nugget Torso + Sphere Caps (Zero stretched proportions!)
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 0.72, 24), bodyMat);
        torso.scale.set(1.06, 1.0, 0.86);
        torso.position.y = 1.12;
        visual.add(torso);

        const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.56, 24, 16), bodyMat);
        topDome.scale.set(1.06, 0.92, 0.86);
        topDome.position.y = 1.48;
        visual.add(topDome);

        const botDome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), bodyMat);
        botDome.scale.set(1.06, 0.78, 0.86);
        botDome.position.y = 0.76;
        visual.add(botDome);

        // Cute Flush Scarf Collar
        const collarMat = new THREE.MeshStandardMaterial({
          color: isEnemy ? 0xfacc15 : (skinCfg.crust || 0x38bdf8),
          roughness: 0.35
        });
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.075, 12, 28), collarMat);
        collar.rotation.x = Math.PI / 2;
        collar.scale.set(1.05, 0.88, 1.0);
        collar.position.y = 0.78;
        visual.add(collar);

        // Kawaii Face: Big Glossy Eyes, Irises, Dual Catchlights, Eyebrows, Blush & Smile
        const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const pupilMat = new THREE.MeshBasicMaterial({ color: isEnemy ? 0xdc2626 : 0x0f172a });
        const irisMat = new THREE.MeshBasicMaterial({ color: isEnemy ? 0xfacc15 : 0x38bdf8 });
        const cheekMat = new THREE.MeshBasicMaterial({ color: isEnemy ? 0xf87171 : 0xfb7185 });
        const browMat = new THREE.MeshBasicMaterial({ color: 0x451a03 });

        [-0.21, 0.21].forEach(ex => {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 16), pupilMat);
          eye.scale.set(0.92, 1.18, 0.45);
          eye.position.set(ex, 1.38, 0.46);

          const iris = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), irisMat);
          iris.scale.set(0.9, 1.1, 0.4);
          iris.position.set(ex, 1.35, 0.495);

          const shine1 = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), eyeWhiteMat);
          shine1.position.set(ex + 0.032, 1.425, 0.51);

          const shine2 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeWhiteMat);
          shine2.position.set(ex - 0.025, 1.335, 0.51);

          const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.03), browMat);
          brow.position.set(ex, 1.54, 0.46);
          brow.rotation.z = isEnemy ? (ex < 0 ? -0.28 : 0.28) : (ex < 0 ? 0.14 : -0.14);

          const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 12), cheekMat);
          cheek.scale.set(1.3, 0.65, 0.35);
          cheek.position.set(ex * 1.48, 1.22, 0.43);

          visual.add(eye, iris, shine1, shine2, brow, cheek);
        });

        // Cheerful ':3' Smile
        [-0.042, 0.042].forEach((mx, mIdx) => {
          const smileArc = new THREE.Mesh(
            new THREE.TorusGeometry(0.044, 0.013, 8, 16, Math.PI),
            browMat
          );
          smileArc.rotation.z = Math.PI;
          smileArc.rotation.y = mIdx === 0 ? 0.18 : -0.18;
          smileArc.position.set(mx, 1.23, 0.485);
          visual.add(smileArc);
        });

        // Cute Stubby Chibi Mitten Arms
        const armL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), bodyMat);
        armL.scale.set(0.95, 1.2, 0.95);
        armL.position.set(-0.66, 1.05, 0.08);
        const armR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), bodyMat);
        armR.scale.set(0.95, 1.2, 0.95);
        armR.position.set(0.66, 1.05, 0.16);
        visual.add(armL, armR);

        // Chibi Oversized Sneakers with Tongues, Laces & Colored Soles
        const shoeMat = new THREE.MeshStandardMaterial({ color: isEnemy ? 0x1e293b : 0xf8fafc, roughness: 0.38 });
        const soleMat = new THREE.MeshStandardMaterial({ color: isEnemy ? 0xef4444 : (skinCfg.crust || 0x38bdf8), roughness: 0.45 });
        const leftLeg = new THREE.Group();
        leftLeg.position.set(-0.27, 0.22, 0.05);
        const shoeL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), shoeMat);
        shoeL.scale.set(0.88, 0.76, 1.38);
        const soleL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.58), soleMat);
        soleL.position.y = -0.13;
        const tongueL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.14), soleMat);
        tongueL.position.set(0, 0.11, 0.12);
        leftLeg.add(shoeL, soleL, tongueL);
        const rightLeg = leftLeg.clone();
        rightLeg.position.x = 0.27;
        visual.add(leftLeg, rightLeg);

        // Head Topper Drip Anchor
        const dripAnchor = new THREE.Group();
        dripAnchor.position.set(0, 1.98, 0);
        visual.add(dripAnchor);

        // Right-Hand Weapon Pivot
        const gunPivot = new THREE.Group();
        gunPivot.position.set(0.68, 1.05, 0.22);
        visual.add(gunPivot);

        const gunMesh = new THREE.Group();
        const bladeMesh = new THREE.Group();
        bladeMesh.visible = false;
        gunPivot.add(gunMesh, bladeMesh);

        // Ground Contact Shadow Disc
        const shadowDisc = new THREE.Mesh(
          new THREE.CircleGeometry(0.68, 20),
          new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.36 })
        );
        shadowDisc.rotation.x = -Math.PI / 2;
        shadowDisc.position.y = 0.03;
        root.add(shadowDisc);

        return { root, visual, bodyMat, collarMat, armL, armR, leftLeg, rightLeg, dripAnchor, gunPivot, gunMesh, bladeMesh };
      }

      function rebuildEquippedWeaponMeshes(charObj, gunIdx, meleeIdx) {
        while (charObj.gunMesh.children.length > 0) charObj.gunMesh.remove(charObj.gunMesh.children[0]);
        while (charObj.bladeMesh.children.length > 0) charObj.bladeMesh.remove(charObj.bladeMesh.children[0]);

        const gun = GUN_MODELS[gunIdx] || GUN_MODELS[0];
        const gunMat = new THREE.MeshStandardMaterial({ color: gun.color, metalness: 0.65, roughness: 0.25 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });

        const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.68), gunMat);
        receiver.position.set(0, 0.04, 0.25);
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.16), darkMat);
        grip.position.set(0, -0.14, 0.08);
        grip.rotation.x = 0.25;
        const barrelLen = gun.archetype === 'sniper' ? 0.95 : gun.archetype === 'heavy' ? 0.72 : 0.48;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, barrelLen, 10), darkMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.07, 0.55 + barrelLen * 0.45);
        charObj.gunMesh.add(receiver, grip, barrel);

        if (gun.archetype === 'sniper') {
          const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 10), darkMat);
          scope.rotation.x = Math.PI / 2;
          scope.position.set(0, 0.22, 0.26);
          charObj.gunMesh.add(scope);
        }

        const melee = MELEE_MODELS[meleeIdx] || MELEE_MODELS[0];
        const bladeMat = new THREE.MeshStandardMaterial({ color: melee.color, emissive: melee.color, emissiveIntensity: 0.45, metalness: 0.7, roughness: 0.2 });
        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 8), darkMat);
        hilt.rotation.x = Math.PI / 2;
        hilt.position.z = 0.14;
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.08), gunMat);
        guard.position.z = 0.3;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 1.35), bladeMat);
        blade.position.z = 0.98;
        charObj.bladeMesh.add(hilt, guard, blade);
      }

      function applySkinAndDrip(charObj, skinIdx, dripIdx) {
        const sk = NUGGIE_SKINS[skinIdx] || NUGGIE_SKINS[0];
        charObj.bodyMat.color.setHex(sk.body);
        charObj.bodyMat.map = makeNuggetTexture(sk.body);
        charObj.bodyMat.metalness = sk.metal || 0.15;
        charObj.bodyMat.needsUpdate = true;
        charObj.collarMat.color.setHex(sk.crust || 0x38bdf8);

        while (charObj.dripAnchor.children.length > 0) charObj.dripAnchor.remove(charObj.dripAnchor.children[0]);
        const dr = NUGGIE_DRIP[dripIdx] || NUGGIE_DRIP[0];
        const mat = new THREE.MeshStandardMaterial({ color: dr.color, emissive: dr.color, emissiveIntensity: 0.25, roughness: 0.3 });

        if (dr.type === 'sprout') {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.24, 8), mat);
          stem.position.y = 0.1;
          const leafL = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat);
          leafL.scale.set(1.4, 0.35, 0.7);
          leafL.position.set(-0.12, 0.22, 0);
          leafL.rotation.z = 0.35;
          const leafR = leafL.clone();
          leafR.position.x = 0.12;
          leafR.rotation.z = -0.35;
          charObj.dripAnchor.add(stem, leafL, leafR);
        } else if (dr.type === 'crown') {
          const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.24, 8), mat);
          crown.position.y = 0.1;
          charObj.dripAnchor.add(crown);
        } else if (dr.type === 'halo') {
          const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 10, 24), mat);
          halo.rotation.x = Math.PI / 2;
          halo.position.y = 0.24;
          charObj.dripAnchor.add(halo);
        } else if (dr.type === 'vfin') {
          const finL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.06), mat);
          finL.position.set(-0.18, 0.14, 0.18);
          finL.rotation.z = -0.42;
          const finR = finL.clone();
          finR.position.x = 0.18;
          finR.rotation.z = 0.42;
          charObj.dripAnchor.add(finL, finR);
        } else {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 10, 20, Math.PI), mat);
          band.position.y = -0.22;
          charObj.dripAnchor.add(band);
        }
      }

      const player = createNuggieCharacter(NUGGIE_SKINS[0], false, 1.0);
      player.velX = 0; player.velY = 0; player.velZ = 0;
      player.onGround = true; player.coyoteTimer = 0; player.jumpBufferTimer = 0;
      rebuildEquippedWeaponMeshes(player, 0, 0);
      applySkinAndDrip(player, 0, 0);
      scene.add(player.root);
      horrorFlashlight.target.position.set(0, 1, 5);

      const vehicleRig = new THREE.Group();
      vehicleRig.visible = false;
      player.root.add(vehicleRig);

      function rebuildVehicleMesh() {
        while (vehicleRig.children.length > 0) vehicleRig.remove(vehicleRig.children[0]);
        if (state.vehicleType === 'tank') {
          const tk = TANK_MODELS[state.selectedTankIdx];
          const mat = new THREE.MeshStandardMaterial({ color: tk.color, metalness: 0.5, roughness: 0.4 });
          const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 3.6), mat);
          hull.position.y = 0.55;
          const turret = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 1.8), mat);
          turret.position.y = 1.3;
          const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.4, 10), mat);
          cannon.rotation.x = Math.PI / 2;
          cannon.position.set(0, 1.35, 1.8);
          vehicleRig.add(hull, turret, cannon);
          player.visual.position.y = 1.45;
        } else if (state.vehicleType === 'mech') {
          const mc = MECH_MODELS[state.selectedMechIdx];
          const mat = new THREE.MeshStandardMaterial({ color: mc.color, metalness: 0.65, roughness: 0.25 });
          const chest = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 1.6), mat);
          chest.position.y = 3.2;
          const legL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 0.9), mat);
          legL.position.set(-0.7, 1.1, 0);
          const legR = legL.clone();
          legR.position.x = 0.7;
          const wingL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 0.9), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
          wingL.position.set(-1.8, 3.6, -0.6);
          wingL.rotation.z = 0.35;
          const wingR = wingL.clone();
          wingR.position.x = 1.8;
          wingR.rotation.z = -0.35;
          vehicleRig.add(chest, legL, legR, wingL, wingR);
          player.visual.position.y = 3.8;
        } else if (state.vehicleType === 'boat') {
          const bt = BOAT_MODELS[state.selectedBoatIdx];
          const boatKinds = ['hydrofoil', 'cruiser', 'yacht', 'destroyer', 'catamaran', 'galleon'];
          const sm = buildShipModel(boatKinds[state.selectedBoatIdx % 6], bt.color);
          sm.mesh.scale.setScalar(0.75);
          vehicleRig.add(sm.mesh);
          const shipScale = 1.15 + Math.floor(state.selectedBoatIdx / 4) * 0.25;
          vehicleRig.scale.setScalar(shipScale);
          player.visual.position.y = 1.75 * shipScale;
          player.visual.position.z = -0.35 * shipScale;
        } else {
          vehicleRig.scale.setScalar(1.0);
        }
      }

      // ===== Ship models: one merged mesh per ship (vertex-coloured) =====
      function shipHullGeo(L, W, h, bow) {
        const hw = W / 2, sw = W * 0.42, zs = -L / 2, zb = L / 2 - L * 0.3, tip = L / 2 + L * bow, zc = zb + (tip - zb) * 0.6;
        const s = new THREE.Shape();
        s.moveTo(-sw, zs); s.lineTo(sw, zs); s.lineTo(hw, zs + L * 0.14); s.lineTo(hw, zb);
        s.quadraticCurveTo(hw * 0.85, zc, 0, tip);
        s.quadraticCurveTo(-hw * 0.85, zc, -hw, zb);
        s.lineTo(-hw, zs + L * 0.14); s.lineTo(-sw, zs);
        return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 });
      }
      const SHIP_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25 });
      function buildShipModel(kind, col) {
        const P = [], N = [], CL = [];
        const m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), q = new THREE.Quaternion(), eu = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3(), v = new THREE.Vector3(), cc = new THREE.Color();
        const add = (geo, hex, x, y, z, rx, ry, rz) => {
          const g = geo.index ? geo.toNonIndexed() : geo;
          m4.compose(ps.set(x || 0, y || 0, z || 0), q.setFromEuler(eu.set(rx || 0, ry || 0, rz || 0)), one);
          n3.getNormalMatrix(m4); cc.set(hex);
          const pa = g.attributes.position, na = g.attributes.normal;
          for (let i = 0; i < pa.count; i++) {
            v.fromBufferAttribute(pa, i).applyMatrix4(m4); P.push(v.x, v.y, v.z);
            v.fromBufferAttribute(na, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z);
            CL.push(cc.r, cc.g, cc.b);
          }
          geo.dispose();
        };
        const H = Math.PI / 2;
        const B = (w, h, d, c, x, y, z, rx, ry, rz) => add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
        const Cy = (rt, rb, h, c, x, y, z, rx, ry, rz, seg) => add(new THREE.CylinderGeometry(rt, rb, h, seg || 8), c, x, y, z, rx, ry, rz);
        const Co = (r, h, c, x, y, z, rx, ry, rz) => add(new THREE.ConeGeometry(r, h, 8), c, x, y, z, rx, ry, rz);
        const hull = (L, W, h, c, top, bow, x) => add(shipHullGeo(L, W, h, bow), c, x || 0, top, 0, H, 0, 0);
        // waterline stripe, main hull, deck plate (deck level y = 1.3)
        const std = (L, W, hex, bow, stripe, deckHex, x) => { hull(L + 0.05, W + 0.05, 0.5, stripe, 0.2, bow, x); hull(L, W, 1.0, hex, 1.2, bow, x); hull(L - 0.12, W - 0.14, 0.1, deckHex, 1.3, bow, x); };
        const WHITE = 0xf1f5f9, GREY = 0x94a3b8, DARK = 0x1f2937, BLACK = 0x0b1020, GLASS = 0x38bdf8, HATCH = 0x64748b;
        let L = 7.4, W = 3.4, capX = 0, capY = 1.3, capZ = 0;

        if (kind === 'cruiser') {            // twin heavy guns + missile canisters + VLS
          L = 7.4; W = 3.4; std(L, W, col, 0.16, 0x7f1d1d, GREY);
          B(2.0, 1.0, 2.6, WHITE, 0, 1.8, -1.4); B(1.5, 0.8, 1.5, WHITE, 0, 2.7, -1.6); B(1.52, 0.2, 0.1, GLASS, 0, 2.75, -0.84);
          Cy(0.06, 0.08, 1.4, GREY, 0.45, 3.8, -1.9); B(1.0, 0.12, 0.3, DARK, 0.45, 4.5, -1.9); Cy(0.33, 0.4, 1.0, 0x334155, 0, 2.8, -2.75);
          Cy(0.62, 0.7, 0.35, DARK, 0, 1.48, 2.6, 0, 0, 0, 12); B(1.0, 0.45, 1.2, GREY, 0, 1.9, 2.6);
          Cy(0.07, 0.07, 1.7, BLACK, -0.24, 1.92, 3.65, H); Cy(0.07, 0.07, 1.7, BLACK, 0.24, 1.92, 3.65, H);
          B(1.4, 0.12, 1.4, DARK, 0, 1.36, 0.5);
          for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) B(0.3, 0.04, 0.3, HATCH, (i - 1) * 0.42, 1.44, 0.5 + (j - 1) * 0.42);
          [-1, 1].forEach(s => { B(0.45, 0.45, 1.5, 0x475569, s * 1.2, 1.75, 1.3, -0.5); B(0.4, 0.4, 0.05, 0xef4444, s * 1.2, 2.13, 1.97, -0.5); });
          capX = -0.4; capY = 3.1; capZ = -1.4;
        } else if (kind === 'destroyer') {   // 5-inch gun + VLS + CIWS + torpedo tubes
          L = 9.2; W = 3.2; std(L, W, col, 0.16, 0x1f2937, GREY);
          B(1.8, 0.9, 2.2, 0xcbd5e1, 0, 1.75, -0.4); B(1.3, 0.8, 1.3, 0xcbd5e1, 0, 2.6, -0.6); B(1.32, 0.18, 0.1, GLASS, 0, 2.65, 0.06);
          Cy(0.08, 0.1, 1.0, GREY, 0, 3.5, -0.6); B(0.9, 0.7, 0.08, DARK, 0, 3.55, -0.18); B(0.9, 0.7, 0.08, DARK, 0, 3.55, -1.02); B(0.08, 0.7, 0.9, DARK, 0.42, 3.55, -0.6); B(0.08, 0.7, 0.9, DARK, -0.42, 3.55, -0.6);
          B(2.0, 0.9, 2.0, 0xcbd5e1, 0, 1.75, -2.7); B(0.8, 0.7, 0.8, 0x334155, 0, 2.55, -1.9, 0.15);
          Cy(0.28, 0.3, 0.5, WHITE, 0, 2.45, -3.1, 0, 0, 0, 12); Cy(0.05, 0.05, 0.7, BLACK, 0, 2.55, -2.6, H);
          Cy(0.8, 0.8, 0.04, 0x374151, 0, 1.34, -4.15, 0, 0, 0, 16); Cy(0.5, 0.5, 0.05, 0xfacc15, 0, 1.35, -4.15, 0, 0, 0, 16); Cy(0.4, 0.4, 0.06, 0x374151, 0, 1.36, -4.15, 0, 0, 0, 16);
          Cy(0.55, 0.6, 0.3, DARK, 0, 1.45, 3.3, 0, 0, 0, 12); B(0.8, 0.4, 1.1, GREY, 0, 1.8, 3.3); Cy(0.07, 0.07, 2.0, BLACK, 0, 1.85, 4.75, H);
          B(1.6, 0.1, 1.9, DARK, 0, 1.35, 1.5);
          for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) B(0.3, 0.04, 0.3, HATCH, (i - 1) * 0.48, 1.42, 0.75 + j * 0.38);
          [-1.15, -1.4, 1.15, 1.4].forEach(x => Cy(0.1, 0.1, 1.1, BLACK, x, 1.5, -0.2, H));
          capX = 0; capY = 2.2; capZ = 0.4;
        } else if (kind === 'carrier') {     // CIWS + SeaRAM + fighter air wing
          L = 11.5; W = 4.8; std(L, W, col, 0.1, 0x1f2937, GREY);
          B(5.8, 0.25, 12.2, 0x374151, 0, 1.45, 0.5);
          for (let i = 0; i < 8; i++) B(0.14, 0.02, 0.9, WHITE, 0, 1.58, -4.5 + i * 1.35);
          B(0.14, 0.02, 8, WHITE, 1.0, 1.58, -1.0, 0, 0.12); B(1.1, 0.03, 1.6, DARK, -1.9, 1.58, -1.0);
          B(0.1, 0.02, 4, GREY, -0.5, 1.58, 4.0); B(0.1, 0.02, 4, GREY, 0.5, 1.58, 4.0);
          B(1.3, 1.4, 2.8, GREY, 2.2, 2.3, -1.0); B(1.1, 0.8, 1.8, GREY, 2.2, 3.4, -1.2); B(1.12, 0.2, 0.1, GLASS, 2.2, 3.45, -0.28);
          Cy(0.07, 0.09, 1.4, GREY, 2.2, 4.5, -1.4); B(1.2, 0.1, 0.35, DARK, 2.2, 5.25, -1.4);
          const jet = (x, z) => {
            B(0.3, 0.22, 1.5, 0x6b7280, x, 1.7, z); Co(0.15, 0.5, 0x4b5563, x, 1.7, z + 1.0, H);
            B(0.75, 0.04, 0.5, 0x6b7280, x - 0.45, 1.67, z - 0.1, 0, 0.5); B(0.75, 0.04, 0.5, 0x6b7280, x + 0.45, 1.67, z - 0.1, 0, -0.5);
            B(0.04, 0.4, 0.35, 0x4b5563, x - 0.12, 1.92, z - 0.6); B(0.04, 0.4, 0.35, 0x4b5563, x + 0.12, 1.92, z - 0.6); B(0.2, 0.12, 0.4, GLASS, x, 1.85, z + 0.15);
          };
          jet(-1.7, -4.3); jet(-1.7, -2.9); jet(1.0, -4.3); jet(-1.7, 1.2);
          [[-3.2, 3.5], [3.2, -3.5], [-3.2, -3.8]].forEach(([x, z]) => { B(0.9, 0.2, 1.0, 0x4b5563, x, 1.2, z); Cy(0.25, 0.25, 0.5, WHITE, x, 1.55, z, 0, 0, 0, 12); Cy(0.05, 0.05, 0.7, BLACK, x, 1.6, z + 0.45, H); });
          B(0.5, 0.5, 0.8, 0x9ca3af, 3.2, 1.5, 3.6); B(0.5, 0.5, 0.8, 0x9ca3af, -3.2, 1.5, -1.0);
          capX = -0.4; capY = 1.58; capZ = 2.0;
        } else if (kind === 'galleon') {     // broadside cannons + bow chasers
          L = 7.4; W = 3.2; std(L, W, 0x78350f, 0.16, 0x1c0f05, 0xa16207);
          const WOOD = 0x78350f, DW = 0x451a03, GOLD = 0xfacc15, CREAM = 0xfef3c7;
          B(2.8, 1.5, 2.4, WOOD, 0, 2.05, -2.4); B(2.9, 0.12, 2.5, GOLD, 0, 2.82, -2.4);
          for (let i = 0; i < 3; i++) B(0.4, 0.3, 0.05, 0xfde047, -0.8 + 0.8 * i, 2.2, -3.63);
          B(2.2, 0.8, 1.6, WOOD, 0, 1.7, 2.4); B(2.3, 0.1, 1.7, GOLD, 0, 2.15, 2.4);
          Cy(0.14, 0.2, 6.2, DW, 0, 4.4, 0.6); Cy(0.07, 0.07, 3.6, DW, 0, 5.85, 0.6, 0, 0, H);
          B(3.6, 2.2, 0.08, CREAM, 0, 4.7, 0.75); B(3.6, 0.35, 0.09, col, 0, 4.7, 0.76);
          B(2.6, 1.2, 0.08, CREAM, 0, 6.2, 0.75);
          Cy(0.12, 0.17, 4.8, DW, 0, 4.5, 2.2); Cy(0.06, 0.06, 3.0, DW, 0, 5.5, 2.2, 0, 0, H); B(2.8, 1.9, 0.08, CREAM, 0, 4.5, 2.35);
          Cy(0.1, 0.14, 4.0, DW, 0, 4.8, -1.8); B(0.08, 2.0, 2.2, CREAM, 0, 5.3, -2.8);
          Cy(0.35, 0.28, 0.35, DW, 0, 7.0, 0.6); Cy(0.03, 0.03, 0.8, DW, 0, 7.8, 0.6);
          B(0.9, 0.55, 0.03, BLACK, 0.45, 7.95, 0.6); Cy(0.12, 0.12, 0.04, WHITE, 0.45, 7.98, 0.63, H); B(0.5, 0.05, 0.03, WHITE, 0.45, 7.85, 0.63, 0, 0, 0.5); B(0.5, 0.05, 0.03, WHITE, 0.45, 7.85, 0.63, 0, 0, -0.5);
          Cy(0.1, 0.12, 2.6, DW, 0, 2.1, 4.25, 1.22);
          [-0.8, 0.0, 0.8, 1.4].forEach(z => [-1, 1].forEach(s => { B(0.08, 0.4, 0.45, BLACK, s * 1.62, 0.75, z); Cy(0.13, 0.16, 0.9, DARK, s * 1.85, 0.75, z, 0, 0, H); }));
          Cy(0.1, 0.1, 1.0, DARK, -0.5, 1.5, 3.9, H); Cy(0.1, 0.1, 1.0, DARK, 0.5, 1.5, 3.9, H);
          capX = -0.6; capY = 2.88; capZ = -2.8;
        } else if (kind === 'yacht') {       // bow deck gun
          L = 7.4; W = 3.0; std(L, W, col, 0.2, 0x7f1d1d, WHITE);
          B(2.4, 0.8, 3.8, WHITE, 0, 1.7, -0.6); B(2.42, 0.28, 3.4, GLASS, 0, 1.75, -0.6);
          B(2.0, 0.7, 2.8, WHITE, 0, 2.45, -0.9); B(2.02, 0.25, 2.4, GLASS, 0, 2.5, -0.9);
          B(1.5, 0.6, 1.6, WHITE, 0, 3.15, -1.1); B(1.52, 0.22, 1.2, GLASS, 0, 3.2, -1.1); B(1.7, 0.08, 1.9, col, 0, 3.5, -1.1);
          Cy(0.05, 0.05, 1.0, GREY, 0, 4.0, -1.7); B(0.9, 0.08, 0.2, DARK, 0, 4.55, -1.7);
          B(1.6, 0.2, 1.4, 0xfef3c7, 0, 1.4, 2.0);
          B(0.5, 0.25, 1.0, col, 0, 1.45, -3.1); B(0.3, 0.12, 0.5, DARK, 0, 1.62, -3.2);
          Cy(0.35, 0.4, 0.25, DARK, 0, 1.45, 3.4, 0, 0, 0, 12); B(0.5, 0.35, 0.7, GREY, 0, 1.78, 3.4);
          Cy(0.06, 0.06, 1.3, BLACK, -0.14, 1.8, 4.2, H); Cy(0.06, 0.06, 1.3, BLACK, 0.14, 1.8, 4.2, H);
          capX = 0; capY = 3.54; capZ = -0.9;
        } else if (kind === 'hydrofoil') {   // rocket pods + bow machine gun
          L = 5.4; W = 1.9; std(L, W, col, 0.25, 0x1f2937, WHITE);
          B(1.3, 0.7, 1.6, WHITE, 0, 1.65, -0.6); B(1.32, 0.4, 0.1, GLASS, 0, 1.8, 0.22);
          [[1.6, 2.0], [-1.8, 2.4]].forEach(([z, w]) => { B(0.1, 0.9, 0.14, GREY, 0, -0.75, z); B(w, 0.06, 0.45, GREY, 0, -1.2, z); });
          [-1, 1].forEach(s => { B(0.4, 0.4, 1.0, DARK, s * 0.95, 1.55, 0.6); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => Co(0.07, 0.25, 0xef4444, s * 0.95 + a * 0.09, 1.55 + b * 0.09, 1.2, H)); });
          Cy(0.2, 0.25, 0.2, DARK, 0, 1.45, 1.9, 0, 0, 0, 10); Cy(0.04, 0.04, 0.9, BLACK, -0.07, 1.62, 2.3, H); Cy(0.04, 0.04, 0.9, BLACK, 0.07, 1.62, 2.3, H);
          capX = 0; capY = 2.0; capZ = -0.6;
        } else if (kind === 'catamaran') {   // missile rack
          L = 6.0; W = 1.0; std(L, W, col, 0.25, 0x1f2937, WHITE, -0.9); std(L, W, col, 0.25, 0x1f2937, WHITE, 0.9);
          B(3.2, 0.3, 3.0, col, 0, 1.5, 0); B(2.0, 0.7, 1.6, 0x0f172a, 0, 2.0, -0.6); B(2.02, 0.35, 0.5, 0x22d3ee, 0, 2.15, 0.35);
          [-0.9, 0.9].forEach(x => { Cy(0.3, 0.35, 0.8, GREY, x, 1.0, -3.3, H); Cy(0.22, 0.22, 0.1, 0x22d3ee, x, 1.0, -3.75, H); });
          B(1.8, 0.35, 1.2, DARK, 0, 1.82, 1.2);
          [-0.7, -0.23, 0.23, 0.7].forEach(x => { Cy(0.1, 0.1, 1.3, WHITE, x, 2.1, 1.2, 1.1); Co(0.1, 0.3, 0xef4444, x, 2.18 + 0.2, 1.2 + 0.58, 1.1); });
          capX = 0; capY = 2.35; capZ = -0.6;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(CL, 3));
        const mesh = new THREE.Mesh(geo, SHIP_MAT);
        return { mesh, L, W, capX, capY, capZ };
      }


      // ===== Usable boat weapons (fire from the real muzzles on the model) =====
      const BOAT_KINDS = ['hydrofoil', 'cruiser', 'yacht', 'destroyer', 'catamaran', 'galleon'];
      const BOAT_RATE = { hydrofoil: 0.09, cruiser: 0.4, yacht: 0.22, destroyer: 0.5, catamaran: 0.45, galleon: 0.8 };
      const BOAT_WEAPON_TEXT = {
        hydrofoil: 'Twin machine guns + rocket pods (every 6th shot)',
        cruiser: 'Twin heavy guns + anti-ship missiles (every 4th shot)',
        yacht: 'Twin deck guns + gold shell (every 5th shot)',
        destroyer: '5-inch gun + VLS missile salvo (every 3rd shot)',
        catamaran: 'Homing missile rack, full salvo every 5th shot',
        galleon: 'Broadside cannons (alternating sides) + bow chasers (every 3rd shot)'
      };
      let boatShot = 0;
      function boatRate() { return BOAT_RATE[BOAT_KINDS[state.selectedBoatIdx % 6]]; }
      function boatLocal(lx, ly, lz) {
        const sc = 0.75 * (1.15 + Math.floor(state.selectedBoatIdx / 4) * 0.25), r = player.root.rotation.y, c = Math.cos(r), sn = Math.sin(r);
        const x = lx * sc, y = ly * sc, z = lz * sc;
        return new THREE.Vector3(player.root.position.x + x * c + z * sn, player.root.position.y + y, player.root.position.z - x * sn + z * c);
      }
      function fireBoatWeapon(forward, mod) {
        const kind = BOAT_KINDS[state.selectedBoatIdx % 6];
        const base = BOAT_MODELS[state.selectedBoatIdx].dmg + mod.bonusDmg;
        const n = boatShot++;
        const right = new THREE.Vector3(forward.z, 0, -forward.x);
        const shell = (m, mul, speed, rad, color, dir, spread) => {
          const d = (dir || forward).clone(); const sp = spread === undefined ? 0.012 : spread;
          d.x += (Math.random() - 0.5) * sp; d.z += (Math.random() - 0.5) * sp; d.normalize();
          spawnBullet(m, d, speed, base * mul, color, rad); spawnDust(m, 0xd1d5db, 2);
        };
        const missile = (m, mul, color) => {
          const d = forward.clone(); d.y = 0.08; d.normalize();
          const bo = spawnBullet(m, d, 55, base * mul, color, 0.22);
          bo.home = true; bo.spd = 72; bo.turn = 4.5; bo.life = 3.4; bo.trail = 0; bo.mesh.scale.set(0.6, 0.6, 2.6);
          bo.mesh.lookAt(m.clone().add(d)); spawnDust(m, 0xe5e7eb, 3);
        };
        if (kind === 'hydrofoil') {
          shell(boatLocal(n % 2 ? 0.07 : -0.07, 1.62, 2.8), 0.45, 125, 0.16, 0xfde047);
          if (n % 6 === 5) [-1, 1].forEach(sd => [-1, 1].forEach(o => missile(boatLocal(sd * 0.95 + o * 0.09, 1.55, 1.3), 2.2, 0xef4444)));
        } else if (kind === 'cruiser') {
          shell(boatLocal(n % 2 ? 0.24 : -0.24, 1.92, 4.6), 1.6, 105, 0.5, 0xfb923c);
          if (n % 4 === 3) [-1, 1].forEach(sd => missile(boatLocal(sd * 1.2, 2.1, 1.9), 3, 0xf97316));
        } else if (kind === 'yacht') {
          if (n % 5 === 4) shell(boatLocal(0, 1.8, 4.9), 2.6, 100, 0.8, 0xfacc15);
          else shell(boatLocal(n % 2 ? 0.14 : -0.14, 1.8, 4.85), 1.1, 110, 0.4, 0xfde047);
        } else if (kind === 'destroyer') {
          shell(boatLocal(0, 1.85, 5.8), 2.1, 115, 0.55, 0xfbbf24);
          if (n % 3 === 2) [-0.48, 0, 0.48].forEach(x => missile(boatLocal(x, 1.6, 1.5), 3, 0xef4444));
        } else if (kind === 'catamaran') {
          const xs = [-0.7, -0.23, 0.23, 0.7];
          if (n % 5 === 4) xs.forEach(x => missile(boatLocal(x, 2.35, 1.8), 2.2, 0x22d3ee));
          else missile(boatLocal(xs[n % 4], 2.35, 1.8), 2.2, 0x22d3ee);
        } else if (kind === 'galleon') {
          if (n % 3 === 2) {
            [-0.5, 0.5].forEach(x => shell(boatLocal(x, 1.5, 4.45), 1.3, 95, 0.35, 0x1f2937));
          } else {
            const side = n % 2 ? 1 : -1;
            const dir = right.clone().multiplyScalar(side).add(new THREE.Vector3(0, 0.07, 0)).normalize();
            [-0.8, 0.0, 0.8, 1.4].forEach(z => shell(boatLocal(side * 2.35, 0.75, z), 1.4, 85, 0.42, 0x111827, dir, 0.05));
          }
        }
        state.screenShake = Math.max(state.screenShake || 0, 0.05);
      }
      function damageSeaShip(sh, amount) {
        if (sh.dead) return;
        sh.hp -= amount;
        const c = sh.grp.position.clone(); c.y += 1.5 * sh.scale;
        spawnDust(c, 0xf97316, 4); spawnShockwave(c, 0xfacc15, 2.5);
        if (sh.hp <= 0) {
          sh.dead = true; sh.sinkT = 0;
          spawnShockwave(c, 0xf97316, sh.scale * 3.5); spawnShockwave(c, 0xfacc15, sh.scale * 2.2); spawnDust(c, 0xf97316, 18);
          const reward = Math.round(300 * sh.scale); state.coins += reward;
          showToast(`💥 ${sh.kind.toUpperCase()} SUNK! +${reward} coins`); updateHud();
        }
      }

      function createKartMesh(primaryHex, trimHex) {
        const kart = new THREE.Group();
        const bodyMat = new THREE.MeshStandardMaterial({ color: primaryHex, metalness: 0.45, roughness: 0.3 });
        const trimMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.35 });
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

        const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.45, 2.85), bodyMat);
        chassis.position.y = 0.42;
        const nose = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.38, 0.85), trimMat);
        nose.position.set(0, 0.4, 1.55);
        const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 0.45), trimMat);
        spoiler.position.set(0, 1.05, -1.35);
        kart.add(chassis, nose, spoiler);

        const wheels = [];
        [[-0.95, 0.36, 0.95], [0.95, 0.36, 0.95], [-1.02, 0.42, -0.95], [1.02, 0.42, -0.95]].forEach(([wx, wy, wz]) => {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.32, 14), wheelMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(wx, wy, wz);
          kart.add(w);
          wheels.push(w);
        });
        kart.userData.wheels = wheels;
        return kart;
      }

      const pocketNuggie = createNuggieCharacter(NUGGIE_SKINS[1], false, 0.52);
      pocketNuggie.root.visible = false;
      scene.add(pocketNuggie.root);

      const levelGroup = new THREE.Group();
      scene.add(levelGroup);

      let enemies = [];
      let bullets = [];
      let enemyBullets = [];
      let chests = [];
      let clues = [];
      let particles = [];
      let shockwaves = [];
      let ambientFireflies = [];
      let beaconBeams = [];
      let wildlife = [];
      let seaWaves = [];
      let seaShips = [];

      let fifoStateDummy = null;
      let fifaState = { active: false, ball: null, ballVel: new THREE.Vector3(), players: [], scoreYou: 0, scoreCpu: 0 };
      let parkourState = { active: false, platforms: [], spinners: [], checkpointPos: new THREE.Vector3(0, 1.5, 0), stage: 0, trophy: null };
      let horrorState = { active: false, lanterns: [], ghosts: [], collected: 0, total: 5 };
      let racingState = {
        active: false, playerKart: null, rivals: [], waypoints: [], itemBoxes: [], boostPads: [],
        bananas: [], fireVents: [], crushers: [], icePatches: [], heldItem: null,
        boostTimer: 0, shieldTimer: 0, spinOutTimer: 0, kartSpeed: 0,
        lap: 1, maxLaps: 3, nextWpIdx: 1, progressScore: 0, rank: 1, finished: false
      };
      let hubDefenseState = {
        active: false,
        coreCrystal: null,
        coreRing: null,
        pads: [],
        turrets: [],
        barricades: [],
        raiders: [],
        turretProjectiles: [],
        spawnQueue: [],
        spawnTimer: 0,
        collectorPos: new THREE.Vector3(-8.5, 0.25, 2.5),
        collectorTag: null,
        cashBricks: []
      };

      const HUB_TURRET_SPECS = {
        blox: { name: 'BLOX TURRET', color: 0xfacc15, baseCost: 300, mw: 15, range: 18, fireRate: 0.45, damage: 55, projSpeed: 42, projColor: 0xfef08a },
        cryo: { name: 'CRYO EMITTER', color: 0x38bdf8, baseCost: 420, mw: 20, range: 16, fireRate: 0.85, damage: 40, projSpeed: 32, projColor: 0x7dd3fc },
        tesla: { name: 'TESLA COIL', color: 0xa855f7, baseCost: 550, mw: 28, range: 17, fireRate: 1.0, damage: 95, projSpeed: 54, projColor: 0xd8b4fe },
        railgun: { name: 'RAILGUN CANNON', color: 0xf43f5e, baseCost: 750, mw: 38, range: 26, fireRate: 1.75, damage: 280, projSpeed: 76, projColor: 0xfda4af }
      };

      // Smooth Multi-Biome Heightmap (560x560m Land + Giant Open Ocean)
      function fxRidge(x, z) {
        let a = 0, f = 0.045, w = 1;
        for (let o = 0; o < 4; o++) { a += w * (1 - Math.abs(Math.sin(x * f + Math.cos(z * f * 1.3 + o) * 1.7) * Math.cos(z * f * 0.9 + Math.sin(x * f * 1.1) * 1.3))); f *= 2.1; w *= 0.5; }
        return a;
      }
      function getTerrainHeight(x, z) {
        if (state.sector === 6) return -120;
        if (state.sector !== 0) return 0;
        const rHub = Math.hypot(x, z);
        if (rHub < 29) return 0;
        const blend = Math.min(1, (rHub - 29) / 20);

        // Giant Northern Sapphire Sea (z < -165 out to the open ocean horizon)
        if (z < -165) {
          // Tropical Islands in the Giant Sea
          const islands = [
            { ix: -55, iz: -225, rad: 19, h: 2.2 },
            { ix: 85, iz: -290, rad: 28, h: 4.5 },
            { ix: -135, iz: -360, rad: 34, h: 6.0 },
            { ix: 30, iz: -460, rad: 32, h: 5.2 },
            { ix: -95, iz: -580, rad: 38, h: 7.0 }
          ];
          for (let i = 0; i < islands.length; i++) {
            const isl = islands[i];
            const dIsl = Math.hypot(x - isl.ix, z - isl.iz);
            if (dIsl < isl.rad) {
              return -1.5 + (1 - dIsl / isl.rad) * (isl.h + 1.5);
            }
          }
          return Math.max(-5.5, -0.5 - (Math.abs(z + 165) * 0.07)) * blend;
        }
        const dLake = Math.hypot(x - 78, z + 65);
        if (dLake < 32) return -2.6 * (1 - dLake / 32) * blend;

        const dOasis = Math.hypot(x + 145, z - 45);
        if (dOasis < 22) return -2.0 * (1 - dOasis / 22) * blend;

        const dMtn = Math.hypot(x - 145, z - 145);
        let mtnH = 0;
        if (dMtn < 95) {
          const norm = 1 - dMtn / 95;
          mtnH = Math.pow(norm, 1.65) * 48 + Math.sin(x * 0.14) * Math.cos(z * 0.14) * 3.5 * norm + fxRidge(x, z) * norm * 9;
        }

        const dVolc = Math.hypot(x + 155, z - 155);
        let volcH = 0;
        if (dVolc < 72) {
          if (dVolc < 14) volcH = 22 - (14 - dVolc) * 0.55;
          else volcH = ((72 - dVolc) / 58) * 32;
        }

        const dGlacier = Math.hypot(x + 150, z + 115);
        let glacierH = 0;
        if (dGlacier < 68) {
          const gNorm = 1 - dGlacier / 68;
          glacierH = Math.pow(gNorm, 1.5) * 30 + Math.abs(Math.sin(x * 0.16)) * 3 * gNorm + fxRidge(x, z) * gNorm * 4;
        }

        const dMesa = Math.hypot(x, z - 175);
        let mesaH = 0;
        if (dMesa < 64) {
          const rawMesa = (1 - dMesa / 64) * 18;
          mesaH = Math.floor(rawMesa / 4) * 4;
        }

        const dPreSea = Math.hypot(x + 85, z + 125);
        let preSeaH = 0;
        if (dPreSea < 42) {
          preSeaH = Math.pow(1 - dPreSea / 42, 1.3) * 18;
        }

        const hills = Math.sin(x * 0.036) * Math.cos(z * 0.036) * 3.6 + Math.sin(x * 0.09 + z * 0.07) * 1.1;
        return (hills + mtnH + volcH + glacierH + mesaH + preSeaH) * blend;
      }

      function spawnWildlife(type, x, z) {
        const grp = new THREE.Group();
        const y = getTerrainHeight(x, z);
        grp.position.set(x, type === 'eagle' ? y + 18 : type === 'dolphin' ? -0.4 : y, z);
        let legFL = null, legFR = null, wingL = null, wingR = null;

        if (type === 'deer' || type === 'bear' || type === 'camel' || type === 'wolf') {
          const bodyCol = type === 'deer' ? 0xb45309 : type === 'bear' ? 0x451a03 : type === 'camel' ? 0xd97706 : 0x94a3b8;
          const mat = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.75 });
          grp.scale.setScalar(type === 'bear' ? 1.35 : type === 'camel' ? 1.3 : 1.0);
          const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.75, 1.55), mat);
          body.position.y = 0.95;
          const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, 0.65), mat);
          head.position.set(0, type === 'camel' ? 1.75 : 1.35, 0.95);
          grp.add(body, head);
          if (type === 'camel') {
            const hump = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), mat);
            hump.position.set(0, 1.45, -0.05);
            grp.add(hump);
          } else if (type === 'deer') {
            const antMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
            const antL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.08), antMat);
            antL.position.set(-0.18, 1.75, 0.95);
            const antR = antL.clone();
            antR.position.x = 0.18;
            grp.add(antL, antR);
          }
          const legGeo = new THREE.BoxGeometry(0.2, 0.7, 0.2);
          legFL = new THREE.Mesh(legGeo, mat); legFL.position.set(-0.28, 0.35, 0.52);
          legFR = new THREE.Mesh(legGeo, mat); legFR.position.set(0.28, 0.35, 0.52);
          const legBL = new THREE.Mesh(legGeo, mat); legBL.position.set(-0.28, 0.35, -0.52);
          const legBR = new THREE.Mesh(legGeo, mat); legBR.position.set(0.28, 0.35, -0.52);
          grp.add(legFL, legFR, legBL, legBR);
        } else if (type === 'penguin') {
          const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.85, 12), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
          body.position.y = 0.48;
          const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.72, 12), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
          belly.position.set(0, 0.46, 0.08);
          grp.add(body, belly);
        } else if (type === 'eagle') {
          const wingMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
          const torso = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 1.1), wingMat);
          wingL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.55), wingMat);
          wingL.position.x = -0.85;
          wingR = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.55), wingMat);
          wingR.position.x = 0.85;
          grp.add(torso, wingL, wingR);
        } else if (type === 'dolphin') {
          const dMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 });
          const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.8, 12), dMat);
          torso.rotation.x = Math.PI / 2;
          grp.add(torso);
        }

        levelGroup.add(grp);
        wildlife.push({ type, grp, homeX: x, homeZ: z, angle: Math.random() * Math.PI * 2, phase: Math.random() * 6, legFL, legFR, wingL, wingR });
      }

      function buildHubBuilding(x, z, w, h, d, wallHex, trimHex, title, subtitle) {
        const bGrp = new THREE.Group();
        bGrp.position.set(x, 0, z);
        const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.55 }));
        walls.position.y = h / 2;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6), new THREE.MeshStandardMaterial({ color: trimHex }));
        roof.position.y = h + 0.25;
        const doorZ = z < 0 ? d / 2 + 0.08 : -d / 2 - 0.08;
        const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.8, 0.2), new THREE.MeshBasicMaterial({ color: trimHex }));
        door.position.set(0, 1.4, doorZ);
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(5.6, 1.4),
          new THREE.MeshBasicMaterial({ map: makeSignTexture(title, subtitle, '#' + trimHex.toString(16).padStart(6, '0')), side: THREE.DoubleSide })
        );
        sign.position.set(0, h + 1.45, doorZ);
        if (z > 0) sign.rotation.y = Math.PI;
        bGrp.add(walls, roof, door, sign);
        levelGroup.add(bGrp);
      }

      function buildGiantCastle(cx, cz) {
        const cGrp = new THREE.Group();
        cGrp.position.set(cx, getTerrainHeight(cx, cz), cz);
        const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.3 });

        const keep = new THREE.Mesh(new THREE.BoxGeometry(20, 14, 18), stoneMat);
        keep.position.y = 7;
        cGrp.add(keep);

        [[-11, -10], [11, -10], [-11, 10], [11, 10]].forEach(([tx, tz]) => {
          const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 19, 12), stoneMat);
          tower.position.set(tx, 9.5, tz);
          const spire = new THREE.Mesh(new THREE.ConeGeometry(3.3, 5.5, 12), trimMat);
          spire.position.set(tx, 21.5, tz);
          cGrp.add(tower, spire);
        });

        const banner = new THREE.Mesh(
          new THREE.PlaneGeometry(11, 2.8),
          new THREE.MeshBasicMaterial({ map: makeSignTexture('ROYAL DREADNOUGHT CASTLE', 'Castle King Boss Inside', '#facc15'), side: THREE.DoubleSide })
        );
        banner.position.set(0, 11, 9.2);
        cGrp.add(banner);
        levelGroup.add(cGrp);

        spawnEnemy(cx, cz + 15, 'Castle King Dreadnought', true, 'Castle King Dreadnought');
        spawnEnemy(cx - 12, cz + 14, 'Royal Guard', false);
        spawnEnemy(cx + 12, cz + 14, 'Royal Guard', false);
      }

      function spawnBanditCamp(cx, cz, label) {
        const y = getTerrainHeight(cx, cz);
        const tent = new THREE.Mesh(
          new THREE.ConeGeometry(3.8, 4.2, 6),
          new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 })
        );
        tent.position.set(cx, y + 2.1, cz);
        const fire = new THREE.Mesh(
          new THREE.SphereGeometry(0.65, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xf97316 })
        );
        fire.position.set(cx + 4.5, y + 0.5, cz + 2.5);
        levelGroup.add(tent, fire);

        spawnEnemy(cx - 3, cz + 4, `${label} Bandit`, false);
        spawnEnemy(cx + 3, cz - 3, `${label} Raider`, false);
      }

      function createHealthBar() {
        const bg = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.2), new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }));
        const fg = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.14), new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }));
        fg.position.z = 0.01;
        bg.add(fg);
        bg.userData.fg = fg;
        return bg;
      }

      function updateHealthBar(hb, ratio) {
        if (!hb || !hb.userData.fg) return;
        const r = Math.max(0.01, Math.min(1, ratio));
        hb.userData.fg.scale.x = r;
        hb.userData.fg.position.x = -(1 - r) * 0.71;
      }

      function spawnEnemy(x, z, name, isBoss = false, bossTitle = '') {
        const en = createNuggieCharacter(NUGGIE_SKINS[isBoss ? 9 : 4], true, isBoss ? 1.85 : 1.0);
        en.root.position.set(x, getTerrainHeight(x, z), z);
        const hb = createHealthBar();
        hb.position.y = isBoss ? 2.55 : 2.3;
        en.root.add(hb);
        levelGroup.add(en.root);

        const maxHp = isBoss ? 2400 : 240;
        enemies.push({
          ...en,
          name: bossTitle || name,
          isBoss,
          hp: maxHp,
          maxHp,
          hb,
          shootCd: 1.0 + Math.random(),
          strafeDir: Math.random() < 0.5 ? 1 : -1
        });
      }

      function spawnDust(origin, colorHex, count = 4) {
        for (let i = 0; i < count; i++) {
          const p = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 6, 6),
            new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 })
          );
          p.position.set(origin.x + (Math.random() - 0.5) * 0.9, origin.y + 0.25, origin.z + (Math.random() - 0.5) * 0.9);
          levelGroup.add(p);
          particles.push({
            mesh: p,
            vel: new THREE.Vector3((Math.random() - 0.5) * 3.5, 1.8 + Math.random() * 2.5, (Math.random() - 0.5) * 3.5),
            life: 0.45
          });
        }
      }

      function spawnBullet(origin, dir, speed, dmg, colorHex, radius = 0.22) {
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(radius, 8, 8),
          new THREE.MeshBasicMaterial({ color: colorHex })
        );
        m.position.copy(origin);
        levelGroup.add(m);
        const bo = { mesh: m, vel: dir.clone().multiplyScalar(speed), dmg, life: 1.8 }; bullets.push(bo); return bo;
      }

      function spawnEnemyBullet(origin, dir, speed, dmg, colorHex) {
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 8, 8),
          new THREE.MeshBasicMaterial({ color: colorHex })
        );
        m.position.copy(origin);
        levelGroup.add(m);
        enemyBullets.push({ mesh: m, vel: dir.clone().multiplyScalar(speed), dmg, life: 2.2 });
      }

      function spawnShockwave(origin, colorHex, maxScale = 6) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.4, 0.9, 24),
          new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(origin.x, origin.y + 0.15, origin.z);
        levelGroup.add(ring);
        shockwaves.push({ mesh: ring, age: 0, maxAge: 0.45, maxScale });
      }

      function updateHud() {
        const secEl = document.getElementById('hud-sector');
        const coinEl = document.getElementById('hud-coins');
        const hpEl = document.getElementById('hud-hp');
        const gunEl = document.getElementById('hud-gun');
        const progEl = document.getElementById('hud-progress');
        const wBtn = document.getElementById('btn-weapon-label');
        const rightActions = document.getElementById('right-actions');
        const mechActions = document.getElementById('mech-actions');

        if (secEl) secEl.textContent = SECTOR_NAMES[state.sector].toUpperCase();
        if (coinEl) coinEl.textContent = `🪙 ${state.coins.toLocaleString()}`;
        if (hpEl) hpEl.textContent = `❤️ ${Math.ceil(state.hp)} HP`;

        const gun = GUN_MODELS[state.selectedGunIdx];
        if (gunEl) {
          gunEl.textContent = state.reloadingTimer > 0
            ? `🔄 Reloading...`
            : `🔫 Ammo: ${state.ammo}/${state.maxAmmo} • ${Math.round(state.gunCondition)}%`;
        }

        if (progEl) {
          const usedMW = hubDefenseState.turrets.reduce((s, t) => s + t.mw, 0) + hubDefenseState.barricades.reduce((s, b) => s + b.mw, 0);
          const isNight = state.hubDayTime >= state.hubDayLength * 0.55;
          progEl.textContent = state.sector === 0
            ? `🛡️ Core: ${Math.ceil(state.hubCoreHp)}/${state.hubCoreMaxHp} HP • ${isNight ? '🌙' : '☀️'} Day ${state.hubDay} • ⚡ ${usedMW}/${state.hubReactorCap} MW • 🏔️ ${TERRAIN_38_LIST[state.activeTerrainIdx]}`
            : `🌍 ${SECTOR_NAMES[state.sector]} • 🪙 ${state.coins.toLocaleString()}`;
        }

        if (wBtn) {
          wBtn.textContent = state.vehicleType === 'mech'
            ? `🤖 ${MECH_MODELS[state.selectedMechIdx].name}`
            : state.vehicleType === 'tank'
            ? `🚜 ${TANK_MODELS[state.selectedTankIdx].name}`
            : state.vehicleType === 'boat'
            ? `🚤 ${BOAT_MODELS[state.selectedBoatIdx].name}`
            : state.weaponMode === 'melee'
            ? `⚔️ ${MELEE_MODELS[state.selectedMeleeIdx].name}`
            : `🔫 ${gun.name}`;
        }

        const sectorBtns = document.querySelectorAll('#sector-bar .ui-btn');
        sectorBtns.forEach((b, i) => b.classList.toggle('active', i === state.sector));

        if (rightActions && mechActions) {
          if (state.vehicleType === 'mech') {
            rightActions.style.display = 'none';
            mechActions.style.display = 'grid';
          } else {
            rightActions.style.display = 'grid';
            mechActions.style.display = 'none';
          }
        }
      }

      function buildSector(idx) {
        state.sector = idx;
        while (levelGroup.children.length > 0) levelGroup.remove(levelGroup.children[0]);
        const tycoonOverlay = document.getElementById('tycoon-overlay');
        if (tycoonOverlay) tycoonOverlay.innerHTML = '';

        enemies = [];
        bullets = [];
        enemyBullets = [];
        chests = [];
        clues = [];
        particles = [];
        shockwaves = [];
        ambientFireflies = [];
        beaconBeams = [];
        wildlife = [];
        seaWaves = [];
        seaShips = [];

        fifaState = { active: false, ball: null, ballVel: new THREE.Vector3(), players: [], scoreYou: 0, scoreCpu: 0 };
        parkourState = { active: false, platforms: [], spinners: [], checkpointPos: new THREE.Vector3(0, 1.5, 0), stage: 0, trophy: null };
        horrorState = { active: false, lanterns: [], ghosts: [], collected: 0, total: 5 };
        racingState = {
          active: false, playerKart: null, rivals: [], waypoints: [], itemBoxes: [], boostPads: [],
          bananas: [], fireVents: [], crushers: [], icePatches: [], heldItem: null,
          boostTimer: 0, shieldTimer: 0, spinOutTimer: 0, kartSpeed: 0,
          lap: 1, maxLaps: 3, nextWpIdx: 1, progressScore: 0, rank: 1, finished: false
        };
        hubDefenseState = {
          active: false, coreCrystal: null, coreRing: null, pads: [], turrets: [],
          barricades: [], raiders: [], turretProjectiles: [], spawnQueue: [], spawnTimer: 0,
          collectorPos: new THREE.Vector3(-8.5, 0.25, 2.5), collectorTag: null, cashBricks: []
        };
        state.hubDailyRaidSpawned = false;

        document.getElementById('boss-hud').classList.remove('active');
        player.root.position.set(0, 0, 5.5);
        player.velX = 0; player.velY = 0; player.velZ = 0;
        player.visual.position.y = 0;

        if (idx === 3) {
          scene.background.setHex(0x030712);
          scene.fog = new THREE.FogExp2(0x050b14, 0.036);
          hemiLight.intensity = 0.16;
          dirLight.intensity = 0.12;
          rimLight.intensity = 0.08;
          skyDome.visible = false;
          sunDisc.visible = false;
          sunHalo.visible = false;
          horrorFlashlight.visible = true;
        } else {
          scene.background.setHex(0x0b1528);
          scene.fog = new THREE.FogExp2(0x7389ad, 0.0016);
          hemiLight.intensity = 0.95;
          dirLight.intensity = 1.15;
          rimLight.intensity = 0.45;
          skyDome.visible = true;
          sunDisc.visible = true;
          sunHalo.visible = true;
          horrorFlashlight.visible = false;
        }

        if (idx === 0) {
          // ========================================================
          // SECTOR 0: 560x560 MULTI-BIOME WORLD + HUB BASE DEFENSE
          // ========================================================
          const geo = new THREE.PlaneGeometry(560, 560, 256, 256);
          geo.rotateX(-Math.PI / 2);
          const posAttr = geo.attributes.position;
          const colors = [];
          const col = new THREE.Color();

          for (let i = 0; i < posAttr.count; i++) {
            const vx = posAttr.getX(i);
            const vz = posAttr.getZ(i);
            const vy = getTerrainHeight(vx, vz);
            posAttr.setY(i, vy);

            if (vy < -0.25) col.setHex(0xd8c79a).lerp(new THREE.Color(0x0b3b57), Math.min(1, -vy / 3.2));
            else if (Math.hypot(vx + 155, vz - 155) < 62) col.setHex(0x334155);
            else if (Math.hypot(vx + 150, vz + 115) < 64) col.setHex(0xe0f2fe);
            else if (Math.hypot(vx, vz - 175) < 60) col.setHex(0xd97706);
            else if (vy > 22) col.setHex(0xf8fafc);
            else if (vy > 10) col.setHex(0x64748b);
            else col.setHex(0x16a34a).lerp(new THREE.Color(0x4d9a3a), 0.5 + 0.5 * Math.sin(vx * 0.11) * Math.cos(vz * 0.13));
            const nz = 0.92 + 0.16 * Math.abs(Math.sin(vx * 0.37 + vz * 0.21) * Math.cos(vz * 0.43));
            colors.push(col.r * nz, col.g * nz, col.b * nz);
          }
          geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
          geo.computeVertexNormals();
          fxShadeTerrain(geo);

          const terrainMesh = new THREE.Mesh(
            geo,
            new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 })
          );
          levelGroup.add(terrainMesh);

          // Giant Ocean Water Plane (2600x2600m extending far beyond the northern coastline)
          const waterPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(1800, 1800, 360, 360),
            fxWaterMat
          );
          waterPlane.rotation.x = -Math.PI / 2;
          waterPlane.position.set(0, -0.35, -980);
          levelGroup.add(waterPlane); fxWaterMesh = waterPlane;

          // ========================================================
          // GIANT NORTHERN SAPPHIRE SEA — HARBOR PIER, ISLANDS & AI FLEET
          // ========================================================
          // Wooden Harbor Pier & Boat Launch Dock (z = -152 to -182)
          const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78 });
          const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.35, 30), woodMat);
          pierDeck.position.set(0, 0.35, -167);
          levelGroup.add(pierDeck);

          for (let pz = -154; pz >= -180; pz -= 6.5) {
            [-2.7, 2.7].forEach(px => {
              const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.2, 8), woodMat);
              post.position.set(px, -0.4, pz);
              levelGroup.add(post);
            });
          }

          // Floating Red/Green Harbor Buoys
          [[-16, -185], [16, -185], [-26, -215], [26, -215]].forEach(([bx, bz], bIdx) => {
            const buoy = new THREE.Group();
            buoy.position.set(bx, -0.1, bz);
            const bBase = new THREE.Mesh(
              new THREE.CylinderGeometry(0.85, 1.0, 1.4, 12),
              new THREE.MeshStandardMaterial({ color: bIdx % 2 === 0 ? 0xef4444 : 0x22c55e })
            );
            const bLight = new THREE.Mesh(
              new THREE.SphereGeometry(0.32, 8, 8),
              new THREE.MeshBasicMaterial({ color: bIdx % 2 === 0 ? 0xfca5a5 : 0x86efac })
            );
            bLight.position.y = 0.95;
            buoy.add(bBase, bLight);
            levelGroup.add(buoy);
            seaWaves.push({ mesh: buoy, baseY: -0.1, phase: bIdx * 1.4, isFoam: false });
          });

          // Tropical Islands & Lighthouses across the Giant Open Ocean
          [
            { ix: -55, iz: -225, rad: 19, lighthouse: true },
            { ix: 85, iz: -290, rad: 28, lighthouse: false },
            { ix: -135, iz: -360, rad: 34, lighthouse: true },
            { ix: 30, iz: -460, rad: 32, lighthouse: false },
            { ix: -95, iz: -580, rad: 38, lighthouse: true }
          ].forEach(isl => {
            const sand = new THREE.Mesh(
              new THREE.CylinderGeometry(isl.rad * 0.72, isl.rad * 1.05, 2.2, 20),
              new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.85 })
            );
            sand.position.set(isl.ix, 0.3, isl.iz);
            levelGroup.add(sand);
            if (isl.lighthouse) {
              const tower = new THREE.Mesh(
                new THREE.CylinderGeometry(1.4, 2.1, 13, 12),
                new THREE.MeshStandardMaterial({ color: 0xf8fafc })
              );
              tower.position.set(isl.ix, 7.2, isl.iz);
              const beacon = new THREE.Mesh(
                new THREE.SphereGeometry(1.5, 10, 10),
                new THREE.MeshBasicMaterial({ color: 0xfef08a })
              );
              beacon.position.set(isl.ix, 14.4, isl.iz);
              levelGroup.add(tower, beacon);
            }
          });

          // Fleet of 24 Other Boats, Super-Yachts, Pirate Galleons & Giant Aircraft Carriers Sailing the Giant Sea
          const shipConfigs = [
            { x: -35, z: -205, radX: 65, radZ: 28, speed: 0.24, col: 0x0284c7, kind: 'cruiser', scale: 1.35 },
            { x: 45, z: -235, radX: 80, radZ: 34, speed: -0.20, col: 0xfacc15, kind: 'yacht', scale: 1.75 },
            { x: -80, z: -285, radX: 95, radZ: 42, speed: 0.18, col: 0x991b1b, kind: 'galleon', scale: 1.85 },
            { x: 65, z: -325, radX: 90, radZ: 38, speed: -0.22, col: 0xf8fafc, kind: 'cruiser', scale: 1.5 },
            { x: 0, z: -365, radX: 120, radZ: 45, speed: 0.12, col: 0x334155, kind: 'carrier', scale: 2.85 },
            { x: -25, z: -415, radX: 110, radZ: 45, speed: 0.19, col: 0x7f1d1d, kind: 'galleon', scale: 2.1 },
            { x: 110, z: -455, radX: 85, radZ: 36, speed: -0.21, col: 0xec4899, kind: 'yacht', scale: 1.9 },
            { x: -120, z: -495, radX: 105, radZ: 44, speed: 0.17, col: 0x1e293b, kind: 'destroyer', scale: 2.35 },
            { x: 25, z: -535, radX: 120, radZ: 50, speed: -0.16, col: 0x38bdf8, kind: 'cruiser', scale: 1.65 },
            { x: -65, z: -585, radX: 130, radZ: 55, speed: 0.15, col: 0xb91c1c, kind: 'galleon', scale: 2.25 },
            { x: 90, z: -625, radX: 115, radZ: 48, speed: -0.14, col: 0x0f172a, kind: 'carrier', scale: 3.1 },
            { x: -155, z: -260, radX: 70, radZ: 32, speed: 0.23, col: 0x22c55e, kind: 'cruiser', scale: 1.45 },
            { x: 145, z: -275, radX: 75, radZ: 35, speed: -0.21, col: 0xf97316, kind: 'yacht', scale: 1.85 },
            { x: -180, z: -390, radX: 90, radZ: 42, speed: 0.17, col: 0x7c3aed, kind: 'destroyer', scale: 2.25 },
            { x: 175, z: -410, radX: 95, radZ: 44, speed: -0.18, col: 0xb45309, kind: 'galleon', scale: 2.0 },
            { x: -40, z: -675, radX: 135, radZ: 58, speed: 0.13, col: 0xfacc15, kind: 'yacht', scale: 2.4 },
            { x: 125, z: -710, radX: 120, radZ: 52, speed: -0.15, col: 0x991b1b, kind: 'destroyer', scale: 2.5 },
            { x: -135, z: -740, radX: 130, radZ: 56, speed: 0.14, col: 0x1e293b, kind: 'carrier', scale: 3.25 },
            { x: 15, z: -780, radX: 145, radZ: 60, speed: -0.13, col: 0x38bdf8, kind: 'destroyer', scale: 2.45 },
            { x: -95, z: -820, radX: 140, radZ: 55, speed: 0.16, col: 0xdc2626, kind: 'galleon', scale: 2.35 },
            { x: 80, z: -855, radX: 135, radZ: 54, speed: -0.17, col: 0xf8fafc, kind: 'yacht', scale: 2.2 },
            { x: -190, z: -610, radX: 85, radZ: 45, speed: 0.19, col: 0x0284c7, kind: 'cruiser', scale: 1.75 },
            { x: 195, z: -570, radX: 90, radZ: 46, speed: -0.18, col: 0x475569, kind: 'destroyer', scale: 2.4 },
            { x: 0, z: -890, radX: 150, radZ: 50, speed: 0.11, col: 0x0f172a, kind: 'carrier', scale: 3.4 }
          ];

          // Procedurally generate 40 MORE massive capital ships (Super-Carriers, Mega-Galleons, Dreadnoughts)
          const extraKinds = ['carrier', 'destroyer', 'galleon', 'cruiser'];
          const extraCols = [0x0f172a, 0x1e293b, 0x334155, 0x7f1d1d, 0x991b1b, 0x0284c7, 0xfacc15];
          for (let i = 0; i < 40; i++) {
            shipConfigs.push({
              x: (Math.random() - 0.5) * 700,
              z: -280 - Math.random() * 600,
              radX: 100 + Math.random() * 140,
              radZ: 50 + Math.random() * 60,
              speed: (Math.random() < 0.5 ? 1 : -1) * (0.08 + Math.random() * 0.07),
              col: extraCols[Math.floor(Math.random() * extraCols.length)],
              kind: extraKinds[Math.floor(Math.random() * extraKinds.length)],
              scale: 2.8 + Math.random() * 2.5 // MASSIVE scales up to 5.3x!
            });
          }

          shipConfigs.forEach((sc, sIdx) => {
            const shipGrp = new THREE.Group();
            shipGrp.scale.setScalar(sc.scale || 1.5);
            const isPirate = sc.kind === 'galleon';
            const sm = buildShipModel(sc.kind, sc.col);
            shipGrp.add(sm.mesh);
            const hullLen = sm.L, hullWid = sm.W;
            const wake = new THREE.Mesh(
              new THREE.PlaneGeometry(hullWid * 1.1, 9.5),
              new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.58, side: THREE.DoubleSide })
            );
            wake.rotation.x = -Math.PI / 2;
            wake.position.set(0, 0.05, -(hullLen * 0.5 + 4.8));
            shipGrp.add(wake);

            const cap = createNuggieCharacter(NUGGIE_SKINS[isPirate ? 4 : (sIdx % NUGGIE_SKINS.length)], isPirate, 0.95);
            cap.root.position.set(sm.capX, sm.capY, sm.capZ);
            shipGrp.add(cap.root);

            shipGrp.position.set(sc.x, -0.35, sc.z);
            levelGroup.add(shipGrp);
            seaShips.push({ ...sc, pirate: isPirate, grp: shipGrp, angle: sIdx * 0.9, phase: sIdx * 1.3, hitL: hullLen, hitW: hullWid, hp: 400 * (sc.scale || 1.5), maxHp: 400 * (sc.scale || 1.5), fireCd: 2 + Math.random() * 5, dead: false, sinkT: 0 });
          });

          // Animated Ocean Foam Wave Crests across the Giant Northern Sea
          for (let wIdx = 0; wIdx < 34; wIdx++) {
            const wx = -240 + (wIdx % 8) * 68 + (Math.random() - 0.5) * 18;
            const wz = -175 - Math.floor(wIdx / 8) * 95;
            const foam = new THREE.Mesh(
              new THREE.BoxGeometry(16, 0.14, 1.6),
              new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 })
            );
            foam.position.set(wx, -0.26, wz);
            levelGroup.add(foam);
            seaWaves.push({ mesh: foam, baseY: -0.26, phase: wIdx * 0.9, isFoam: true });
          }

          // Floating Sea Treasure Crates across the Giant Sea
          [[-24, -195], [32, -205], [-55, -212], [68, -230], [0, -320], [-95, -430], [110, -520], [-40, -610]].forEach(([sx, sz]) => {
            const chMesh = new THREE.Mesh(
              new THREE.BoxGeometry(1.6, 1.2, 1.2),
              new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.55 })
            );
            chMesh.position.set(sx, 0.05, sz);
            levelGroup.add(chMesh);
            chests.push({ mesh: chMesh, opened: false });
          });

          // Central Camp Hub Plaza & 4 Walk-In Buildings
          const plaza = new THREE.Mesh(
            new THREE.CircleGeometry(27, 40),
            new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.48 })
          );
          plaza.rotation.x = -Math.PI / 2;
          plaza.position.y = 0.04;
          levelGroup.add(plaza);

          buildHubBuilding(-19, -17, 7.5, 4.8, 6.5, 0x1e293b, 0xfacc15, 'ARMORY & GUNS', 'Walk In to Open');
          buildHubBuilding(19, -17, 7.5, 4.8, 6.5, 0x1e293b, 0xf472b6, 'DRIP BOUTIQUE', 'Walk In to Open');
          buildHubBuilding(-19, 17, 7.5, 4.8, 6.5, 0x1e293b, 0x38bdf8, 'GUNDAM HANGAR', 'Walk In to Open');
          buildHubBuilding(19, 17, 7.5, 4.8, 6.5, 0x1e293b, 0xa855f7, 'NUGGIE CINEMA', 'Walk In to Open');

          // ========================================================
          // CENTRAL CAMP HUB — ROBLOX TYCOON BASE DEFENSE ARENA
          // ========================================================
          hubDefenseState.active = true;

          // 4 Dirt/Stone Approach Trails (North, South, East, West — No Portals)
          const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
          const laneNS = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.12, 56), roadMat);
          laneNS.position.set(0, 0.06, 0);
          const laneEW = new THREE.Mesh(new THREE.BoxGeometry(56, 0.12, 7.5), roadMat);
          laneEW.position.set(0, 0.06, 0);
          levelGroup.add(laneNS, laneEW);

          // Central Glowing Omega Reactor Core
          const corePed = new THREE.Mesh(
            new THREE.CylinderGeometry(2.6, 3.0, 0.8, 24),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.3 })
          );
          corePed.position.set(0, 0.4, 0);
          const coreCrystal = new THREE.Mesh(
            new THREE.OctahedronGeometry(1.45, 0),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.1 })
          );
          coreCrystal.position.set(0, 2.5, 0);
          const coreRing = new THREE.Mesh(
            new THREE.TorusGeometry(2.05, 0.14, 10, 32),
            new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
          );
          coreRing.position.set(0, 2.5, 0);
          levelGroup.add(corePed, coreCrystal, coreRing);
          hubDefenseState.coreCrystal = coreCrystal;
          hubDefenseState.coreRing = coreRing;

          // Tycoon Passive Coin Dropper & Green Collector Pad
          const dropperFrame = new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 3.4, 1.2),
            new THREE.MeshStandardMaterial({ color: 0x334155 })
          );
          dropperFrame.position.set(-10.2, 1.7, 2.5);
          const collectorDisc = new THREE.Mesh(
            new THREE.CylinderGeometry(1.75, 1.85, 0.24, 24),
            new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.85 })
          );
          collectorDisc.position.copy(hubDefenseState.collectorPos);
          levelGroup.add(dropperFrame, collectorDisc);

          const colTag = document.createElement('div');
          colTag.className = 'tycoon-tag text-center';
          tycoonOverlay.appendChild(colTag);
          hubDefenseState.collectorTag = colTag;

          // Helper to Spawn Step-On Red Circular Tycoon Pads
          function addHubTycoonPad(cfg) {
            const r = cfg.radius || 1.45;
            const grp = new THREE.Group();
            grp.position.set(cfg.x, 0.08, cfg.z);

            const discMat = new THREE.MeshStandardMaterial({
              color: 0xf64747, emissive: 0xdc2626, emissiveIntensity: 0.82, roughness: 0.25
            });
            const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.14, 0.24, 28), discMat);
            disc.position.y = 0.12;

            const ringMat = new THREE.MeshBasicMaterial({ color: 0xff9999, side: THREE.DoubleSide });
            const ring = new THREE.Mesh(new THREE.RingGeometry(r + 0.12, r + 0.38, 28), ringMat);
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.05;

            const fillRing = new THREE.Mesh(
              new THREE.CircleGeometry(r, 28),
              new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
            );
            fillRing.rotation.x = -Math.PI / 2;
            fillRing.position.y = 0.25;
            fillRing.scale.set(0.01, 0.01, 1);

            grp.add(disc, ring, fillRing);
            levelGroup.add(grp);

            const tagEl = document.createElement('div');
            tagEl.className = 'tycoon-tag text-center';
            tycoonOverlay.appendChild(tagEl);

            const padObj = {
              ...cfg, radius: r, grp, disc, discMat, ring, ringMat, fillRing, tagEl,
              stepProgress: 0, buzzCooldown: 0
            };
            refreshHubPadLabel(padObj);
            hubDefenseState.pads.push(padObj);
            return padObj;
          }

          window.refreshHubPadLabel = function(pad) {
            if (!pad || !pad.tagEl) return;
            const canAfford = state.coins >= pad.cost;
            pad.tagEl.innerHTML = `<div class="px-2 py-0.5 rounded-md bg-slate-950/90 border ${canAfford ? 'border-rose-400/85' : 'border-slate-700'} shadow-lg"><div class="font-black text-[10px] text-white leading-tight">${pad.label}</div><div class="text-[10px] font-extrabold ${canAfford ? 'text-emerald-300' : 'text-rose-400'}">🪙 ${pad.cost.toLocaleString()} <span class="text-sky-300 font-normal">• ${pad.mwInfo}</span></div></div>`;
          };

          // 1. Utility Pads (Reactor MW, Dropper Upgrade, Repair Core)
          addHubTycoonPad({ x: 8.5, z: -5.5, kind: 'reactor', label: 'REACTOR (+50 MW)', cost: 450, mwInfo: '+50 MW CAP' });
          addHubTycoonPad({ x: -8.5, z: -5.5, kind: 'dropper', label: 'UPGRADE DROPPER', cost: 400, mwInfo: '+🪙 40/s' });
          addHubTycoonPad({ x: 8.5, z: 5.5, kind: 'repair', label: 'REPAIR CORE (+250 HP)', cost: 350, mwInfo: 'FIX CORE' });

          // 2. 8 Turret Pads Guarding All 4 Lanes
          [
            { x: -5.8, z: -13, turretType: 'blox' },
            { x: 5.8, z: -13, turretType: 'cryo' },
            { x: -5.8, z: 13, turretType: 'blox' },
            { x: 5.8, z: 13, turretType: 'tesla' },
            { x: 13, z: -5.8, turretType: 'cryo' },
            { x: 13, z: 5.8, turretType: 'railgun' },
            { x: -13, z: -5.8, turretType: 'tesla' },
            { x: -13, z: 5.8, turretType: 'railgun' }
          ].forEach(sp => {
            const spec = HUB_TURRET_SPECS[sp.turretType];
            addHubTycoonPad({
              x: sp.x, z: sp.z, kind: 'turret', turretType: sp.turretType,
              tier: 0, turretRef: null, label: `BUY ${spec.name}`, cost: spec.baseCost, mwInfo: `${spec.mw} MW`
            });
          });

          // 4. 4 Laser Barricade Pads on the 4 Approach Roads
          [
            { x: 0, z: -18, rotY: 0 },
            { x: 0, z: 18, rotY: 0 },
            { x: 18, z: 0, rotY: Math.PI / 2 },
            { x: -18, z: 0, rotY: Math.PI / 2 }
          ].forEach(bp => {
            addHubTycoonPad({
              x: bp.x, z: bp.z, rotY: bp.rotY, kind: 'barricade',
              tier: 0, barricadeRef: null, label: 'LASER BARRICADE', cost: 420, mwInfo: '15 MW • SLOWS', radius: 1.35
            });
          });

          // Volcano Lava Core & Sakuras/Trees
          const lavaCore = new THREE.Mesh(
            new THREE.CircleGeometry(12, 24),
            new THREE.MeshBasicMaterial({ color: 0xf97316 })
          );
          lavaCore.rotation.x = -Math.PI / 2;
          lavaCore.position.set(-155, 21.5, 155);
          levelGroup.add(lavaCore);

          fxBuildVegetation(levelGroup);

          // Living 3D Wildlife
          spawnWildlife('deer', 48, 32);
          spawnWildlife('deer', -52, -38);
          spawnWildlife('bear', 65, -24);
          spawnWildlife('camel', 12, 145);
          spawnWildlife('camel', -25, 158);
          spawnWildlife('penguin', -135, -105);
          spawnWildlife('penguin', -155, -125);
          spawnWildlife('wolf', -120, -90);
          spawnWildlife('eagle', 125, 125);
          spawnWildlife('eagle', -140, 140);
          spawnWildlife('dolphin', 78, -65);
          spawnWildlife('dolphin', 0, -195);
          spawnWildlife('dolphin', -38, -210);
          spawnWildlife('dolphin', 46, -190);

          // Royal Dreadnought Castle & Bandit Camps
          buildGiantCastle(85, -92);
          spawnBanditCamp(0, 88, 'Canyon');
          spawnBanditCamp(-85, 25, 'Westwood');
          spawnBanditCamp(95, 55, 'Highland');

          // 12 Treasure Chests & 3 Ancient Clues
          for (let c = 0; c < 12; c++) {
            const ang = (c / 12) * Math.PI * 2;
            const cx = Math.cos(ang) * (46 + (c % 3) * 35);
            const cz = Math.sin(ang) * (46 + (c % 3) * 35);
            const chMesh = new THREE.Mesh(
              new THREE.BoxGeometry(1.3, 1.0, 1.0),
              new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.45 })
            );
            chMesh.position.set(cx, getTerrainHeight(cx, cz) + 0.6, cz);
            levelGroup.add(chMesh);
            chests.push({ mesh: chMesh, opened: false });
          }

          [[-60, 65], [115, -20], [-110, -80]].forEach(([qx, qz]) => {
            const clMesh = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.95, 0),
              new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
            );
            clMesh.position.set(qx, getTerrainHeight(qx, qz) + 1.4, qz);
            levelGroup.add(clMesh);
            clues.push({ mesh: clMesh, found: false });
          });

          // Ambient Golden Fireflies
          for (let f = 0; f < 36; f++) {
            const fx = (Math.random() - 0.5) * 180;
            const fz = (Math.random() - 0.5) * 180;
            const fy = getTerrainHeight(fx, fz) + 1.8;
            const ff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
            ff.position.set(fx, fy, fz);
            levelGroup.add(ff);
            ambientFireflies.push({ mesh: ff, baseY: fy, phase: Math.random() * 6 });
          }

        } else if (idx === 1) {
          // ========================================================
          // SECTOR 1: COMBAT COLOSSEUM ARENA
          // ========================================================
          const arena = new THREE.Mesh(
            new THREE.CylinderGeometry(64, 64, 1, 48),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
          );
          arena.position.y = -0.5;
          levelGroup.add(arena);

          spawnEnemy(0, -34, 'Colosseum Warlord', true, 'Colosseum Mech Warlord');
          spawnBanditCamp(-24, -18, 'Arena');
          spawnBanditCamp(24, -18, 'Arena');
          showToast('⚔️ Combat Arena — Defeat the Colosseum Mech Warlord!');

        } else if (idx === 2) {
          // ========================================================
          // SECTOR 2: MARIO KART TRAP-LAND GRAND PRIX (NON-COMBAT)
          // ========================================================
          racingState.active = true;
          const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(220, 180),
            new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 })
          );
          ground.rotation.x = -Math.PI / 2;
          ground.position.y = -0.05;
          levelGroup.add(ground);

          const wps = [
            new THREE.Vector3(0, 0, -52),
            new THREE.Vector3(64, 0, -52),
            new THREE.Vector3(74, 0, 0),
            new THREE.Vector3(64, 0, 52),
            new THREE.Vector3(0, 0, 52),
            new THREE.Vector3(-64, 0, 52),
            new THREE.Vector3(-74, 0, 0),
            new THREE.Vector3(-64, 0, -52)
          ];
          racingState.waypoints = wps;

          const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
          for (let i = 0; i < wps.length; i++) {
            const a = wps[i];
            const b = wps[(i + 1) % wps.length];
            const mid = a.clone().add(b).multiplyScalar(0.5);
            const len = a.distanceTo(b) + 12;
            const seg = new THREE.Mesh(new THREE.BoxGeometry(16, 0.14, len), roadMat);
            seg.position.set(mid.x, 0.02, mid.z);
            seg.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
            levelGroup.add(seg);
          }

          // Start/Finish Checkered Arch
          const arch = new THREE.Mesh(
            new THREE.BoxGeometry(18, 1.4, 1.4),
            new THREE.MeshBasicMaterial({ color: 0xfacc15 })
          );
          arch.position.set(0, 6.5, -52);
          levelGroup.add(arch);

          // Rainbow '?' Item Boxes, Turbo Pads & Trap Obstacles
          [new THREE.Vector3(32, 1.2, -52), new THREE.Vector3(74, 1.2, 0), new THREE.Vector3(0, 1.2, 52), new THREE.Vector3(-74, 1.2, 0)].forEach(pos => {
            const box = new THREE.Mesh(
              new THREE.BoxGeometry(1.7, 1.7, 1.7),
              new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xec4899, emissiveIntensity: 0.55 })
            );
            box.position.copy(pos);
            levelGroup.add(box);
            racingState.itemBoxes.push({ mesh: box, respawnTimer: 0 });
          });

          [new THREE.Vector3(48, 0.12, -52), new THREE.Vector3(-32, 0.12, 52)].forEach(pos => {
            const pad = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 8), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
            pad.position.copy(pos);
            levelGroup.add(pad);
            racingState.boostPads.push(pad);
          });

          [new THREE.Vector3(64, 0.1, 24), new THREE.Vector3(-64, 0.1, -24)].forEach((pos, idxV) => {
            const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.2, 16), new THREE.MeshBasicMaterial({ color: 0x991b1b }));
            ring.position.copy(pos);
            const flame = new THREE.Mesh(new THREE.ConeGeometry(2.0, 4.8, 12), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
            flame.position.set(pos.x, 2.4, pos.z);
            levelGroup.add(ring, flame);
            racingState.fireVents.push({ ring, flame, phase: idxV * 2.1, active: true });
          });

          [new THREE.Vector3(24, 4.5, 52), new THREE.Vector3(-36, 4.5, -52)].forEach((pos, idxC) => {
            const crusher = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.5, 4.5), new THREE.MeshStandardMaterial({ color: 0x475569 }));
            crusher.position.copy(pos);
            levelGroup.add(crusher);
            racingState.crushers.push({ mesh: crusher, phase: idxC * 1.7 });
          });

          const ice = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 0.12, 20), new THREE.MeshBasicMaterial({ color: 0xbae6fd }));
          ice.position.set(74, 0.08, -26);
          levelGroup.add(ice);
          racingState.icePatches.push(ice);

          // Spawn Player Go-Kart & 3 AI Rival Karts
          player.root.position.set(-3, 0, -52);
          player.root.rotation.y = Math.PI / 2;
          camYaw = Math.PI / 2;
          racingState.playerKart = createKartMesh(0xfacc15, 0x38bdf8);
          levelGroup.add(racingState.playerKart);

          const rivalCols = [[0xef4444, 0xf8fafc], [0x22c55e, 0xfacc15], [0xa855f7, 0x22d3ee]];
          rivalCols.forEach(([c1, c2], rIdx) => {
            const rChar = createNuggieCharacter(NUGGIE_SKINS[(rIdx + 2) % NUGGIE_SKINS.length], false, 0.95);
            const rKart = createKartMesh(c1, c2);
            rChar.root.add(rKart);
            rChar.visual.position.y = 0.58;
            rChar.root.position.set(-6 - rIdx * 3.5, 0, -54 + (rIdx % 2) * 4);
            levelGroup.add(rChar.root);
            racingState.rivals.push({
              root: rChar.root, kartMesh: rKart, wpIdx: 1, lap: 1,
              baseSpeed: 24.5 + rIdx * 1.6, spinTimer: 0, progressScore: 0
            });
          });

          showToast('🏎️ TRAP-LAND KART GRAND PRIX! Steer with Joystick & hit ? Item Boxes!');

        } else if (idx === 3) {
          // ========================================================
          // SECTOR 3: HAUNTED SWAMP — SURVIVAL HORROR ESCAPE MODE
          // ========================================================
          horrorState.active = true;
          const swampGround = new THREE.Mesh(
            new THREE.CircleGeometry(95, 48),
            new THREE.MeshStandardMaterial({ color: 0x0f1f17, roughness: 0.92 })
          );
          swampGround.rotation.x = -Math.PI / 2;
          levelGroup.add(swampGround);

          const deadWoodMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 });
          for (let tIdx = 0; tIdx < 54; tIdx++) {
            const ang = (tIdx * 2.399) % (Math.PI * 2);
            const dist = 10 + (tIdx * 1.45) % 72;
            const tx = Math.cos(ang) * dist;
            const tz = Math.sin(ang) * dist;
            const deadTree = new THREE.Group();
            deadTree.position.set(tx, 0, tz);
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 6.5, 7), deadWoodMat);
            trunk.position.y = 3.2;
            trunk.rotation.z = Math.sin(tIdx) * 0.14;
            const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 3.2, 6), deadWoodMat);
            branch.position.set(0.8, 4.8, 0);
            branch.rotation.z = -0.75;
            deadTree.add(trunk, branch);
            levelGroup.add(deadTree);
          }

          [[-22, -26], [28, -18], [-32, 24], [24, 34], [0, -48]].forEach(([lx, lz]) => {
            const lGrp = new THREE.Group();
            lGrp.position.set(lx, 1.3, lz);
            const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshBasicMaterial({ color: 0x34d399 }));
            const cage = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 1.05), new THREE.MeshBasicMaterial({ color: 0x064e3b, wireframe: true }));
            lGrp.add(core, cage);
            levelGroup.add(lGrp);
            horrorState.lanterns.push({ grp: lGrp, collected: false });
          });

          [[-18, -38], [34, -10], [-28, 36], [16, 44]].forEach(([gx, gz]) => {
            const gGrp = new THREE.Group();
            gGrp.position.set(gx, 1.4, gz);
            const shroud = new THREE.Mesh(
              new THREE.ConeGeometry(0.95, 2.5, 14, 1, true),
              new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
            );
            const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
            eyeL.position.set(-0.2, 0.65, 0.42);
            const eyeR = eyeL.clone();
            eyeR.position.x = 0.2;
            gGrp.add(shroud, eyeL, eyeR);
            levelGroup.add(gGrp);
            horrorState.ghosts.push({ grp: gGrp, home: new THREE.Vector3(gx, 1.4, gz), speed: 6.2 });
          });

          showToast('👻 HAUNTED SWAMP HORROR! Find all 5 glowing Soul Lanterns in the dark & evade the Ghosts!');

        } else if (idx === 4) {
          // ========================================================
          // SECTOR 4: FIFA STADIUM — NON-COMBAT 3D SOCCER MATCH
          // ========================================================
          fifaState.active = true;
          const pitch = new THREE.Mesh(
            new THREE.PlaneGeometry(54, 86),
            new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 })
          );
          pitch.rotation.x = -Math.PI / 2;
          const centerRing = new THREE.Mesh(
            new THREE.RingGeometry(7.5, 8.0, 32),
            new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
          );
          centerRing.rotation.x = -Math.PI / 2;
          centerRing.position.y = 0.03;
          levelGroup.add(pitch, centerRing);

          [-41, 41].forEach(gz => {
            const goal = new THREE.Mesh(
              new THREE.BoxGeometry(13, 4.5, 2.2),
              new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true })
            );
            goal.position.set(0, 2.25, gz);
            levelGroup.add(goal);
          });

          const ball = new THREE.Mesh(
            new THREE.SphereGeometry(0.85, 18, 18),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
          );
          ball.position.set(0, 0.85, 0);
          levelGroup.add(ball);
          fifaState.ball = ball;

          [
            { x: -10, z: -16, team: 'blue', skin: 2 },
            { x: 10, z: -16, team: 'blue', skin: 12 },
            { x: -10, z: 16, team: 'red', skin: 1 },
            { x: 10, z: 16, team: 'red', skin: 9 }
          ].forEach(sp => {
            const pChar = createNuggieCharacter(NUGGIE_SKINS[sp.skin], false, 1.0);
            pChar.root.position.set(sp.x, 0, sp.z);
            levelGroup.add(pChar.root);
            fifaState.players.push({ ...pChar, team: sp.team, home: new THREE.Vector3(sp.x, 0, sp.z) });
          });

          showToast('⚽ FIFA STADIUM MATCH! Dribble into the ball or press KICK to score!');

        } else if (idx === 5) {
          // ========================================================
          // SECTOR 5: VOID ABYSS — COSMIC ARENA
          // ========================================================
          const abyssPlatform = new THREE.Mesh(
            new THREE.CylinderGeometry(48, 42, 4, 36),
            new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.6, roughness: 0.3 })
          );
          abyssPlatform.position.y = -2;
          const neonRing = new THREE.Mesh(
            new THREE.RingGeometry(45, 48, 36),
            new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide })
          );
          neonRing.rotation.x = -Math.PI / 2;
          neonRing.position.y = 0.05;
          levelGroup.add(abyssPlatform, neonRing);

          spawnEnemy(0, -28, 'Abyss Titan', true, 'Void Dragon Sovereign');
          spawnEnemy(-18, -16, 'Void Sentinel', false);
          spawnEnemy(18, -16, 'Void Sentinel', false);
          showToast('🌌 Void Abyss Arena — Defeat the Void Dragon Sovereign!');

        } else if (idx === 6) {
          // ========================================================
          // SECTOR 6: SKY PARKOUR — NON-COMBAT FLOATING OBBY COURSE
          // ========================================================
          parkourState.active = true;
          const obbySpecs = [
            { x: 0, y: 0, z: 0, w: 12, d: 12, col: 0x38bdf8, moveX: 0, bounce: false, cp: true },
            { x: 0, y: 2.2, z: -14, w: 7, d: 7, col: 0xfacc15, moveX: 0, bounce: false, cp: false },
            { x: 0, y: 4.5, z: -27, w: 6.5, d: 6.5, col: 0xf472b6, moveX: 8, bounce: false, cp: false },
            { x: 0, y: 6.5, z: -40, w: 7, d: 7, col: 0x22d3ee, moveX: 0, bounce: true, cp: true },
            { x: 0, y: 16.5, z: -56, w: 8, d: 8, col: 0xa855f7, moveX: 0, bounce: false, cp: true },
            { x: 0, y: 19.0, z: -72, w: 7, d: 7, col: 0xf97316, moveX: 10, bounce: false, cp: false },
            { x: 0, y: 22.0, z: -90, w: 14, d: 14, col: 0xfacc15, moveX: 0, bounce: false, cp: true }
          ];

          obbySpecs.forEach((sp, i) => {
            const plat = new THREE.Mesh(
              new THREE.BoxGeometry(sp.w, 1.4, sp.d),
              new THREE.MeshStandardMaterial({ color: sp.col, roughness: 0.35, metalness: 0.3 })
            );
            plat.position.set(sp.x, sp.y - 0.7, sp.z);
            levelGroup.add(plat);

            if (sp.cp && i > 0) {
              const ring = new THREE.Mesh(
                new THREE.TorusGeometry(2.2, 0.14, 10, 24),
                new THREE.MeshBasicMaterial({ color: 0xfef08a })
              );
              ring.position.set(sp.x, sp.y + 2.4, sp.z);
              levelGroup.add(ring);
            }

            parkourState.platforms.push({
              mesh: plat, baseX: sp.x, y: sp.y, z: sp.z,
              halfW: sp.w * 0.54, halfD: sp.d * 0.54,
              moveX: sp.moveX, bounce: sp.bounce, cp: sp.cp, phase: i * 1.3
            });
          });

          // Spinning Sweeper Bar on Stage 5
          const spinner = new THREE.Mesh(
            new THREE.BoxGeometry(7.2, 0.5, 0.5),
            new THREE.MeshBasicMaterial({ color: 0xef4444 })
          );
          spinner.position.set(0, 17.3, -56);
          levelGroup.add(spinner);
          parkourState.spinners.push({ mesh: spinner, speed: 2.2 });

          // Golden Summit Trophy Crown
          const trophy = new THREE.Mesh(
            new THREE.OctahedronGeometry(1.6, 0),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.75, metalness: 0.85 })
          );
          trophy.position.set(0, 24.5, -90);
          levelGroup.add(trophy);
          parkourState.trophy = trophy;

          showToast('☁️ SKY PARKOUR OBBY! Walk & Jump across floating islands to reach the Summit Trophy!');
        }

        // Hide weapons in non-combat sectors (Kart Racing, Haunted Horror, FIFA Soccer, Sky Parkour)
        const nonCombat = idx === 2 || idx === 3 || idx === 4 || idx === 6;
        if (nonCombat && state.vehicleType !== 'none') {
          state.vehicleType = 'none';
          state.mechFlying = false;
          vehicleRig.visible = false;
        }
        player.gunMesh.visible = !nonCombat && state.vehicleType === 'none' && state.weaponMode === 'gun';
        player.bladeMesh.visible = !nonCombat && state.vehicleType === 'none' && state.weaponMode === 'melee';
        updateHud();
      }

      function damageEnemy(en, amount) {
        if (!en || en.hp <= 0) return;
        en.hp = Math.max(0, en.hp - amount);
        updateHealthBar(en.hb, en.hp / en.maxHp);
        spawnDust(en.root.position, 0xef4444, 3);

        if (en.isBoss) {
          const bossHud = document.getElementById('boss-hud');
          const bossName = document.getElementById('boss-name');
          const bossFill = document.getElementById('boss-bar-fill');
          if (bossHud && bossName && bossFill) {
            bossHud.classList.add('active');
            bossName.textContent = `${en.name} (${Math.ceil(en.hp)} / ${en.maxHp} HP)`;
            bossFill.style.width = `${(en.hp / en.maxHp) * 100}%`;
          }
        }

        if (en.hp <= 0) {
          en.root.visible = false;
          const reward = en.isBoss ? 5000 : 350;
          state.coins += reward;
          spawnShockwave(en.root.position, 0xfacc15, en.isBoss ? 12 : 4.5);
          updateHud();
          if (en.isBoss) {
            document.getElementById('boss-hud').classList.remove('active');
            showToast(`👑 BOSS DEFEATED: ${en.name}! (+${reward.toLocaleString()} Coins!)`);
          } else {
            showToast(`💥 Defeated ${en.name}! (+${reward} Coins)`);
          }
        }
      }

      window.switchSector = function(idx) { buildSector(idx); };

      window.toggleWeaponMode = function() {
        if (state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6) {
          window.fireAction();
          return;
        }
        if (state.vehicleType !== 'none') {
          window.exitVehicle();
          return;
        }
        state.weaponMode = state.weaponMode === 'gun' ? 'melee' : 'gun';
        player.gunMesh.visible = state.weaponMode === 'gun';
        player.bladeMesh.visible = state.weaponMode === 'melee';
        updateHud();
        showToast(state.weaponMode === 'melee'
          ? `⚔️ Equipped ${MELEE_MODELS[state.selectedMeleeIdx].name}`
          : `🔫 Equipped ${GUN_MODELS[state.selectedGunIdx].name}`);
      };

      window.exitVehicle = function() {
        state.vehicleType = 'none';
        state.mechFlying = false;
        vehicleRig.visible = false;
        player.visual.position.set(0, 0, 0);
        const nonCombat = state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6;
        player.gunMesh.visible = !nonCombat && state.weaponMode === 'gun';
        player.bladeMesh.visible = !nonCombat && state.weaponMode === 'melee';
        updateHud();
        showToast('🥾 Exited Vehicle — On Foot!');
      };

      window.toggleScope = function() {
        state.scoped = !state.scoped;
        document.getElementById('btn-scope').classList.toggle('active', state.scoped);
        showToast(state.scoped ? (canScope() ? '🔭 Scope up — wheel/Z zoom, Shift holds breath' : '🔭 Scope needs a gun on foot (Forest, Arena or Void)') : '🔭 Hip-Fire View');
      };

      window.unjamOrRepairGun = function() {
        const gun = GUN_MODELS[state.selectedGunIdx];
        state.maxAmmo = gun.magSize;
        state.ammo = gun.magSize;
        state.reloadingTimer = 0;
        state.gunJammed = false;
        state.gunCondition = 100;
        updateHud();
        showToast(`🔄 Reloaded ${gun.name} (${state.ammo}/${state.maxAmmo}) & Tuned to 100%!`);
      };

      window.togglePocketNuggie = function() {
        state.pocketNuggieActive = !state.pocketNuggieActive;
        pocketNuggie.root.visible = state.pocketNuggieActive;
        showToast(state.pocketNuggieActive ? '🐣 Pocket Nuggie Companion Deployed!' : '🐣 Pocket Nuggie Rested');
      };

      window.triggerEmote = function(idx) {
        const targetIdx = typeof idx === 'number' ? idx : state.selectedEmoteIdx;
        state.selectedEmoteIdx = targetIdx % EMOTE_LIST.length;
        const em = EMOTE_LIST[state.selectedEmoteIdx];
        state.emoteStyle = em.style;
        state.emoteTimer = 1.6;
        spawnShockwave(player.root.position, 0xf472b6, 4.5);
        showToast(`💃 Emote: ${em.name}!`);
      };

      window.toggleVehicle = function() {
        if (state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6) {
          showToast('⚠️ Heavy vehicles are parked in Central Camp & Combat Arenas!');
          return;
        }
        if (state.vehicleType === 'none') {
          state.vehicleType = 'tank';
          state.mechFlying = false;
          vehicleRig.visible = true;
          player.gunMesh.visible = false;
          player.bladeMesh.visible = false;
          rebuildVehicleMesh();
          showToast(`🚜 Boarded ${TANK_MODELS[state.selectedTankIdx].name}!`);
        } else if (state.vehicleType === 'tank') {
          state.vehicleType = 'mech';
          state.mechFlying = false;
          vehicleRig.visible = true;
          rebuildVehicleMesh();
          showToast(`🤖 Deployed ${MECH_MODELS[state.selectedMechIdx].name}! (FLY / SHOOT / BOMB / BLADE)`);
        } else if (state.vehicleType === 'mech') {
          state.vehicleType = 'boat';
          state.mechFlying = false;
          vehicleRig.visible = true;
          rebuildVehicleMesh();
          if (state.sector === 0 && getTerrainHeight(player.root.position.x, player.root.position.z) >= -0.25) {
            player.root.position.set(0, -0.35, -184);
            player.root.rotation.y = Math.PI;
            camYaw = Math.PI;
          }
          showToast(`🚤 Launched ${BOAT_MODELS[state.selectedBoatIdx].name}! Weapons: ${BOAT_WEAPON_TEXT[BOAT_KINDS[state.selectedBoatIdx % 6]]}`);
        } else {
          window.exitVehicle();
          return;
        }
        updateHud();
      };

      window.cycleCameraMode = function() {
        state.camMode = (state.camMode + 1) % 3;
        const names = ['3rd-Person', 'Far Tactical', 'Close Action'];
        document.getElementById('btn-cam').textContent = `🎥 Cam: ${names[state.camMode]}`;
      };

      function executeJumpImpulse() {
        player.velY = 14.8;
        player.onGround = false;
        player.coyoteTimer = 0;
        player.jumpBufferTimer = 0;
        spawnDust(player.root.position, 0x38bdf8, 5);
      }

      window.triggerJump = function() {
        if (player.onGround || player.coyoteTimer > 0 || (state.vehicleType === 'mech' && state.mechFlying)) {
          executeJumpImpulse();
        } else {
          // Buffer jump input for 0.14s so tapping Jump right before landing jumps immediately
          player.jumpBufferTimer = 0.14;
        }
      };

      window.triggerHellSender = function() {
        if (state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6) {
          showToast('⚠️ Combat abilities disabled in this non-fighting mode!');
          return;
        }
        state.screenShake = 0.35;
        spawnShockwave(player.root.position, 0xf59e0b, 16);
        enemies.forEach(en => {
          if (en.hp > 0 && en.root.position.distanceTo(player.root.position) < 26) {
            damageEnemy(en, 420);
          }
        });
        showToast('💥 30-30-30 SHOCKWAVE NOVA!');
      };

      window.triggerEraseAbility = function() {
        if (state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6) {
          showToast('⚠️ Combat abilities disabled in this non-fighting mode!');
          return;
        }
        spawnShockwave(player.root.position, 0xa855f7, 14);
        enemyBullets.forEach(eb => levelGroup.remove(eb.mesh));
        enemyBullets = [];
        enemies.forEach(en => {
          if (en.hp > 0 && en.root.position.distanceTo(player.root.position) < 22) {
            damageEnemy(en, 320);
          }
        });
        showToast('🌀 VOID ERASE PULSE — Cleared Projectiles & Damaged Foes!');
      };

      window.toggleMechFly = function() {
        if (state.vehicleType !== 'mech') return;
        state.mechFlying = !state.mechFlying;
        spawnShockwave(player.root.position, 0x38bdf8, 7);
        updateHud();
        showToast(state.mechFlying ? '🚀 GUNDAM WING FLIGHT ENGAGED!' : '🛬 Landing Gundam Mech...');
      };

      window.triggerMechBomb = function() {
        if (state.vehicleType !== 'mech') return;
        const forward = new THREE.Vector3(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y));
        const dropZone = player.root.position.clone().addScaledVector(forward, 12);
        dropZone.y = getTerrainHeight(dropZone.x, dropZone.z);
        state.screenShake = 0.4;
        spawnShockwave(dropZone, 0xf97316, 16);
        spawnDust(dropZone, 0xfacc15, 12);
        enemies.forEach(en => {
          if (en.hp > 0 && en.root.position.distanceTo(dropZone) < 18) {
            damageEnemy(en, 650);
          }
        });
        showToast('💣 GUNDAM PLASMA BOMBARDMENT!');
      };

      window.triggerMechBlade = function() {
        if (state.vehicleType !== 'mech') return;
        const forward = new THREE.Vector3(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y));
        spawnSwordSlashArc(player.root.position, forward, 0xec4899, 10);
        enemies.forEach(en => {
          if (en.hp > 0 && en.root.position.distanceTo(player.root.position) < 12) {
            damageEnemy(en, 520);
          }
        });
        showToast('⚔️ GUNDAM HYPER BEAM SABER SLASH!');
      };

      // ========================================================
      // FIRING LOGIC (Realistic Gun Magazines/Recoil + Directional Sword Arcs)
      // ========================================================
      let isFiring = false;
      let fireCooldown = 0;

      function spawnSwordSlashArc(origin, forward, colorHex, reach) {
        const slashArc = new THREE.Mesh(
          new THREE.RingGeometry(reach * 0.42, reach * 0.92, 24, 1, -Math.PI * 0.4, Math.PI * 0.8),
          new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
        );
        slashArc.rotation.x = -Math.PI / 2;
        slashArc.rotation.z = Math.atan2(forward.x, forward.z) - Math.PI / 2;
        slashArc.position.copy(origin).add(new THREE.Vector3(0, 1.15, 0));
        levelGroup.add(slashArc);
        shockwaves.push({ mesh: slashArc, age: 0, maxAge: 0.26, maxScale: 0.35 });
      }

      window.fireAction = function() {
        // Sector 2: Trap-Land Mario Kart Item & Mini-Turbo Action
        if (state.sector === 2 && racingState.active) {
          if (racingState.heldItem === 'nitro') {
            racingState.heldItem = null;
            racingState.boostTimer = 2.4;
            spawnShockwave(player.root.position, 0x38bdf8, 6);
            showToast('🚀 TRIPLE MUSHROOM NITRO BOOST!');
          } else if (racingState.heldItem === 'banana') {
            racingState.heldItem = null;
            const back = new THREE.Vector3(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y));
            const dropPos = player.root.position.clone().addScaledVector(back, -2.8);
            const bMesh = new THREE.Mesh(
              new THREE.ConeGeometry(0.75, 1.2, 8),
              new THREE.MeshBasicMaterial({ color: 0xfacc15 })
            );
            bMesh.position.set(dropPos.x, 0.65, dropPos.z);
            levelGroup.add(bMesh);
            racingState.bananas.push({ mesh: bMesh, active: true });
            showToast('🍌 Dropped Giant Banana Trap behind your kart!');
          } else if (racingState.heldItem === 'shield') {
            racingState.heldItem = null;
            racingState.shieldTimer = 5.0;
            racingState.boostTimer = 1.6;
            spawnShockwave(player.root.position, 0xfacc15, 7);
            showToast('🛡️ STAR INVINCIBILITY SHIELD! Immune to all traps!');
          } else {
            racingState.boostTimer = Math.max(racingState.boostTimer, 0.65);
            spawnDust(player.root.position, 0x22d3ee, 4);
            showToast('⚡ Drift Mini-Turbo Surge!');
          }
          updateHud();
          return;
        }

        // Non-fighting special sector actions
        if (state.sector === 4 && fifaState.active && fifaState.ball) {
          const distToBall = player.root.position.distanceTo(fifaState.ball.position);
          if (distToBall < 4.5) {
            const kickDir = fifaState.ball.position.clone().sub(player.root.position);
            kickDir.y = 0;
            if (kickDir.lengthSq() < 0.01) {
              kickDir.set(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y));
            }
            kickDir.normalize();
            fifaState.ballVel.set(kickDir.x * 34, 9.5, kickDir.z * 34);
            spawnShockwave(fifaState.ball.position, 0x38bdf8, 4);
            showToast('⚽ POWER SHOT!');
          } else {
            showToast('⚽ Get closer to the soccer ball to KICK!');
          }
          return;
        }
        if (state.sector === 3) {
          horrorFlashlight.intensity = 6.5;
          setTimeout(() => { horrorFlashlight.intensity = 3.4; }, 220);
          showToast('🔦 Sweeping flashlight beam through the haunted fog...');
          return;
        }
        if (state.sector === 6) {
          const dashDir = new THREE.Vector3(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y));
          player.root.position.addScaledVector(dashDir, 3.2);
          spawnDust(player.root.position, 0x38bdf8, 5);
          return;
        }

        const mod = MOD_MODELS[state.selectedModIdx];
        const forward = new THREE.Vector3(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y)).normalize();

        // Directional Melee Sword / Hammer / Scythe Slash (Forward Cleave Arc + Knockback + Bullet Parry!)
        if (state.weaponMode === 'melee' && state.vehicleType === 'none') {
          if (state.slashCooldown > 0) return;
          const melee = MELEE_MODELS[state.selectedMeleeIdx];
          state.slashTimer = 0.26;
          state.slashCooldown = melee.cooldown;
          state.screenShake = 0.12;

          spawnSwordSlashArc(player.root.position, forward, melee.color, melee.reach);

          // Parry / deflect enemy bullets in front of your blade!
          enemyBullets = enemyBullets.filter(eb => {
            if (eb.mesh.position.distanceTo(player.root.position) <= melee.reach) {
              spawnDust(eb.mesh.position, 0x38bdf8, 4);
              levelGroup.remove(eb.mesh);
              return false;
            }
            return true;
          });

          let hitCount = 0;
          enemies.forEach(en => {
            if (en.hp <= 0) return;
            const toEn = en.root.position.clone().sub(player.root.position);
            toEn.y = 0;
            const dist = toEn.length();
            if (dist <= melee.reach) {
              const dirToEn = dist > 0.01 ? toEn.normalize() : forward;
              // Must be within 135-degree forward cleave cone (dot > -0.25)
              if (dirToEn.dot(forward) > -0.25) {
                hitCount++;
                damageEnemy(en, melee.dmg + mod.bonusDmg);
                // Knock enemy backward from sword impact
                en.root.position.addScaledVector(forward, en.isBoss ? 1.2 : 3.4);
                en.root.position.y = getTerrainHeight(en.root.position.x, en.root.position.z);
              }
            }
          });
          if (hitCount > 0) spawnDust(player.root.position.clone().addScaledVector(forward, 2.2), melee.color, 5);
          return;
        }

        const muzzlePos = player.root.position.clone()
          .add(new THREE.Vector3(0, state.vehicleType === 'mech' ? 4.2 : 1.15, 0))
          .addScaledVector(forward, 1.45);

        let aimDir = forward.clone();
        if (SC.on && state.vehicleType === 'none') {
          aimDir.copy(SC.dir); muzzlePos.copy(SC.eye).addScaledVector(SC.dir, 1.0);
          SC.kick += GUN_MODELS[state.selectedGunIdx].archetype === 'sniper' ? 0.02 : 0.007;
        }

        // AUTO-AIM TARGET LOCK: Strictly restricted to Gundam Mech Piloting!
        if (state.vehicleType === 'mech') {
          let bestEnemy = null;
          let bestDist = 85;
          enemies.forEach(en => {
            if (en.hp <= 0) return;
            const toEn = en.root.position.clone().sub(muzzlePos);
            const dist = toEn.length();
            if (dist < bestDist) {
              const flatDir = new THREE.Vector3(toEn.x, 0, toEn.z).normalize();
              if (flatDir.dot(forward) > 0.25) {
                bestDist = dist;
                bestEnemy = en;
              }
            }
          });
          if (bestEnemy) {
            const targetCenter = bestEnemy.root.position.clone().add(new THREE.Vector3(0, 1.1, 0));
            aimDir = targetCenter.sub(muzzlePos).normalize();
          } else if (state.mechFlying) {
            aimDir = new THREE.Vector3(forward.x, -0.38, forward.z).normalize();
          }

          const mech = MECH_MODELS[state.selectedMechIdx];
          const rightVec = new THREE.Vector3(forward.z, 0, -forward.x);
          spawnBullet(muzzlePos.clone().addScaledVector(rightVec, -1.4), aimDir, 95, mech.dmg + mod.bonusDmg, 0x38bdf8, 0.34);
          spawnBullet(muzzlePos.clone().addScaledVector(rightVec, 1.4), aimDir, 95, mech.dmg + mod.bonusDmg, 0xec4899, 0.34);
          spawnDust(muzzlePos, 0x38bdf8, 3);
          return;
        }

        if (state.vehicleType === 'boat') { fireBoatWeapon(forward, mod); return; }
        // Standard On-Foot / Tank / Boat Firing with Magazine Ammo, Spread & Gun Recoil
        const gun = GUN_MODELS[state.selectedGunIdx];
        if (state.vehicleType === 'none') {
          if (state.reloadingTimer > 0) return;
          if (state.ammo <= 0) {
            state.reloadingTimer = gun.reloadTime;
            updateHud();
            showToast(`🔄 Magazine Empty! Reloading ${gun.name}...`);
            return;
          }
          state.ammo--;
          state.gunCondition = Math.max(20, state.gunCondition - 0.15);
          state.gunRecoil = gun.archetype === 'sniper' ? 0.35 : gun.archetype === 'heavy' ? 0.28 : 0.14;
          if (state.ammo === 0) {
            state.reloadingTimer = gun.reloadTime;
            showToast(`🔄 Auto-reloading ${gun.name}...`);
          }
          updateHud();
        }

        const baseDmg = state.vehicleType === 'tank'
          ? TANK_MODELS[state.selectedTankIdx].dmg
          : state.vehicleType === 'boat'
          ? BOAT_MODELS[state.selectedBoatIdx].dmg
          : gun.dmg;

        // Apply realistic weapon spread (reduced when scoped)
        const spreadAmt = state.scoped ? gun.spread * 0.25 : gun.spread;
        aimDir.x += (Math.random() - 0.5) * spreadAmt;
        aimDir.y += (Math.random() - 0.5) * spreadAmt * 0.5;
        aimDir.z += (Math.random() - 0.5) * spreadAmt;
        aimDir.normalize();

        const projSpeed = gun.archetype === 'sniper' ? 135 : gun.archetype === 'heavy' ? 74 : 94;
        const projRadius = state.vehicleType !== 'none' || gun.archetype === 'heavy' ? 0.42 : 0.22;

        spawnBullet(muzzlePos, aimDir, projSpeed, baseDmg + mod.bonusDmg, mod.color, projRadius);
        spawnDust(muzzlePos, mod.color, 2);
      };

      window.startFiring = function() {
        isFiring = true;
        window.fireAction();
        fireCooldown = state.vehicleType === 'boat' ? boatRate() : GUN_MODELS[state.selectedGunIdx].rate;
      };
      window.stopFiring = function() { isFiring = false; };

      // ========================================================
      // SHOPS & CINEMA MODALS
      // ========================================================
      window.closeModal = function(id) {
        document.getElementById(id).classList.remove('open');
      };

      window.openShopModal = function(tab) {
        document.getElementById('shop-modal').classList.add('open');
        window.renderShopTab(tab || 'guns');
      };

      window.renderShopTab = function(tab) {
        const grid = document.getElementById('shop-grid');
        grid.innerHTML = '';
        let list = GUN_MODELS;
        let basePrice = 250;
        let stepPrice = 120;
        let selectedIdx = state.selectedGunIdx;

        if (tab === 'melee') {
          list = MELEE_MODELS; basePrice = 400; stepPrice = 220; selectedIdx = state.selectedMeleeIdx;
        } else if (tab === 'mods') {
          list = MOD_MODELS; basePrice = 350; stepPrice = 180; selectedIdx = state.selectedModIdx;
        } else if (tab === 'tanks') {
          list = TANK_MODELS; basePrice = 1200; stepPrice = 300; selectedIdx = state.selectedTankIdx;
        } else if (tab === 'mechs') {
          list = MECH_MODELS; basePrice = 2500; stepPrice = 650; selectedIdx = state.selectedMechIdx;
        } else if (tab === 'boats') {
          list = BOAT_MODELS; basePrice = 1000; stepPrice = 280; selectedIdx = state.selectedBoatIdx;
        }

        const ownedSet = state.owned[tab] || new Set([0]);

        list.forEach((item, i) => {
          const isOwned = ownedSet.has(i);
          const isEquipped = isOwned && selectedIdx === i;
          const cost = i === 0 ? 0 : basePrice + i * stepPrice;
          const statTag = tab === 'guns'
            ? `DMG ${item.dmg} • Mag ${item.magSize}`
            : tab === 'melee'
            ? `DMG ${item.dmg} • Reach ${item.reach}m`
            : tab === 'mods'
            ? `+${item.bonusDmg} Bonus DMG`
            : `DMG ${item.dmg} • SPD ${item.speed}`;

          const btn = document.createElement('button');
          btn.className = 'ui-btn text-left p-3 rounded-xl flex items-center justify-between gap-2';
          btn.innerHTML = `
            <div>
              <div class="font-black text-slate-100">${item.name}</div>
              <div class="text-[10px] text-slate-400">${statTag}</div>
            </div>
            <span class="${isEquipped ? 'text-emerald-300' : isOwned ? 'text-sky-300' : 'text-amber-300'} font-black">
              ${isEquipped ? 'EQUIPPED' : isOwned ? 'EQUIP' : `🪙 ${cost.toLocaleString()}`}
            </span>`;

          btn.onclick = () => {
            if (!isOwned) {
              if (state.coins < cost) {
                showToast(`❌ Need 🪙 ${cost.toLocaleString()} Coins! Defeat enemies, open chests or win races!`);
                return;
              }
              state.coins -= cost;
              ownedSet.add(i);
            }

            if (tab === 'guns') {
              state.selectedGunIdx = i;
              state.weaponMode = 'gun';
              state.maxAmmo = item.magSize;
              state.ammo = item.magSize;
              state.reloadingTimer = 0;
              rebuildEquippedWeaponMeshes(player, state.selectedGunIdx, state.selectedMeleeIdx);
              if (state.vehicleType === 'none') {
                player.gunMesh.visible = true;
                player.bladeMesh.visible = false;
              }
            } else if (tab === 'melee') {
              state.selectedMeleeIdx = i;
              state.weaponMode = 'melee';
              rebuildEquippedWeaponMeshes(player, state.selectedGunIdx, state.selectedMeleeIdx);
              if (state.vehicleType === 'none') {
                player.gunMesh.visible = false;
                player.bladeMesh.visible = true;
              }
            } else if (tab === 'mods') {
              state.selectedModIdx = i;
            } else if (tab === 'tanks') {
              state.selectedTankIdx = i;
              state.vehicleType = 'tank';
              state.mechFlying = false;
              vehicleRig.visible = true;
              player.gunMesh.visible = false;
              player.bladeMesh.visible = false;
              rebuildVehicleMesh();
            } else if (tab === 'mechs') {
              state.selectedMechIdx = i;
              state.vehicleType = 'mech';
              state.mechFlying = false;
              vehicleRig.visible = true;
              player.gunMesh.visible = false;
              player.bladeMesh.visible = false;
              rebuildVehicleMesh();
            } else if (tab === 'boats') {
              state.selectedBoatIdx = i;
              state.vehicleType = 'boat';
              state.mechFlying = false;
              vehicleRig.visible = true;
              player.gunMesh.visible = false;
              player.bladeMesh.visible = false;
              rebuildVehicleMesh();
              if (state.sector === 0 && getTerrainHeight(player.root.position.x, player.root.position.z) >= -0.25) {
                player.root.position.set(0, -0.35, -184);
                player.root.rotation.y = Math.PI;
                camYaw = Math.PI;
              }
            }
            updateHud();
            showToast(`✅ ${isOwned ? 'Equipped' : 'Unlocked & Deployed'} ${item.name}!`);
            closeModal('shop-modal');
          };
          grid.appendChild(btn);
        });
      };

      window.openBoutiqueModal = function(tab) {
        document.getElementById('boutique-modal').classList.add('open');
        window.renderBoutiqueTab(tab || 'skins');
      };

      window.renderBoutiqueTab = function(tab) {
        const grid = document.getElementById('boutique-grid');
        grid.innerHTML = '';
        const list = tab === 'skins' ? NUGGIE_SKINS : tab === 'drip' ? NUGGIE_DRIP : EMOTE_LIST;
        const ownedSet = state.owned[tab] || new Set([0]);
        const selectedIdx = tab === 'skins' ? state.selectedSkinIdx : tab === 'drip' ? state.selectedDripIdx : state.selectedEmoteIdx;

        list.forEach((item, i) => {
          const isOwned = ownedSet.has(i);
          const isEquipped = isOwned && selectedIdx === i;
          const cost = i === 0 ? 0 : (tab === 'skins' ? 400 + i * 150 : tab === 'drip' ? 350 + i * 140 : 300 + i * 120);

          const btn = document.createElement('button');
          btn.className = 'ui-btn text-left p-3 rounded-xl flex items-center justify-between';
          btn.innerHTML = `
            <span class="font-bold">${item.name}</span>
            <span class="${isEquipped ? 'text-emerald-300' : isOwned ? 'text-pink-300' : 'text-amber-300'} font-black">
              ${isOwned ? (tab === 'emotes' ? 'DANCE' : isEquipped ? 'WEARING' : 'WEAR') : `🪙 ${cost.toLocaleString()}`}
            </span>`;
          btn.onclick = () => {
            if (!isOwned) {
              if (state.coins < cost) {
                showToast(`❌ Need 🪙 ${cost.toLocaleString()} Coins to unlock ${item.name}!`);
                return;
              }
              state.coins -= cost;
              ownedSet.add(i);
            }
            if (tab === 'skins') {
              state.selectedSkinIdx = i;
              applySkinAndDrip(player, state.selectedSkinIdx, state.selectedDripIdx);
              showToast(`🎨 Wore Skin: ${item.name}`);
            } else if (tab === 'drip') {
              state.selectedDripIdx = i;
              applySkinAndDrip(player, state.selectedSkinIdx, state.selectedDripIdx);
              showToast(`👑 Equipped Drip: ${item.name}`);
            } else {
              triggerEmote(i);
            }
            updateHud();
            closeModal('boutique-modal');
          };
          grid.appendChild(btn);
        });
      };

      window.openTheatreCinema = function() {
        document.getElementById('cinema-modal').classList.add('open');
      };
      window.throwPopcorn = function() {
        state.coins += 100;
        updateHud();
        spawnDust(player.root.position, 0xfef08a, 10);
        showToast('🍿 Threw Golden Popcorn! (+100 Coins)');
      };
      window.nextCinemaAct = function() {
        cinemaActIdx = (cinemaActIdx + 1) % CINEMA_ACTS.length;
        document.getElementById('cinema-screen-text').textContent = CINEMA_ACTS[cinemaActIdx];
      };

      // ========================================================
      // INPUT CONTROLS: VIRTUAL JOYSTICK, KEYBOARD & SPHERICAL CAMERA
      // ========================================================
      const joyZone = document.getElementById('joy-zone');
      const joyKnob = document.getElementById('joy-knob');
      let joyPointerId = null;
      let joyTouchId = null;
      let joyVec = { x: 0, y: 0 };

      function applyJoystickCoords(clientX, clientY) {
        const rect = joyZone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = rect.width * 0.36;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;

        // Smooth 0.12 deadzone & radial analog curve
        const normDist = Math.min(1, dist / maxR);
        if (normDist < 0.12) {
          joyVec.x = 0;
          joyVec.y = 0;
        } else {
          const scaledMag = (normDist - 0.12) / 0.88;
          const angle = Math.atan2(dy, dx);
          joyVec.x = Math.cos(angle) * scaledMag;
          joyVec.y = Math.sin(angle) * scaledMag;
        }
      }

      function clearJoystickState() {
        joyPointerId = null;
        joyTouchId = null;
        joyVec.x = 0;
        joyVec.y = 0;
        joyKnob.style.transform = 'translate(0px, 0px)';
      }

      joyZone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        joyPointerId = e.pointerId;
        if (joyZone.setPointerCapture) {
          try { joyZone.setPointerCapture(e.pointerId); } catch (_) {}
        }
        applyJoystickCoords(e.clientX, e.clientY);
      });
      joyZone.addEventListener('pointermove', (e) => {
        if (e.pointerId === joyPointerId) {
          e.preventDefault();
          applyJoystickCoords(e.clientX, e.clientY);
        }
      });
      function resetJoystick(e) {
        if (e.pointerId === joyPointerId) {
          clearJoystickState();
        }
      }
      joyZone.addEventListener('pointerup', resetJoystick);
      joyZone.addEventListener('pointercancel', resetJoystick);
      window.addEventListener('pointerup', resetJoystick);
      window.addEventListener('pointercancel', resetJoystick);
      window.addEventListener('blur', clearJoystickState);

      // True Spherical Camera Orbit with Multi-Touch Pointer Isolation
      let camYaw = Math.PI;
      let camPitch = 0.34;
      let camPointerId = null;
      let lastCamX = 0, lastCamY = 0;

      canvas.addEventListener('pointerdown', (e) => {
        if (camPointerId === null && e.pointerId !== joyPointerId) {
          camPointerId = e.pointerId;
          lastCamX = e.clientX;
          lastCamY = e.clientY;
        }
      });
      window.addEventListener('pointermove', (e) => {
        if (e.pointerId === camPointerId) {
          const dx = e.clientX - lastCamX;
          const dy = e.clientY - lastCamY;
          lastCamX = e.clientX;
          lastCamY = e.clientY;
          const sm = SC.on ? Math.max(0.08, Math.tan(camera.fov * Math.PI / 360) / 0.554) : 1;
          camYaw -= dx * 0.0065 * sm;
          if (SC.on) SC.pitch = Math.max(-0.7, Math.min(1.0, SC.pitch - dy * 0.0055 * sm));
          else camPitch = Math.max(0.08, Math.min(1.28, camPitch + dy * 0.0055));
        }
      });
      window.addEventListener('pointerup', (e) => {
        if (e.pointerId === camPointerId) camPointerId = null;
      });
      window.addEventListener('pointercancel', (e) => {
        if (e.pointerId === camPointerId) camPointerId = null;
      });

      const keys = {};
      window.addEventListener('keydown', (e) => {
        const k = e.key.toLowerCase();
        if (k === ' ' || e.code === 'Space') {
          e.preventDefault();
          if (!e.repeat) triggerJump();
          return;
        }
        keys[k] = true;
        if (k === 'v') toggleScope();
        if (k === 'r') unjamOrRepairGun();
        if (k === 'g') triggerEmote(state.selectedEmoteIdx);
        if (k === 'f') fireAction();
      });
      window.addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        keys[k] = false;
      });

      // ========================================================
      // MAIN 60 FPS ANIMATION & PHYSICS LOOP
      // ========================================================
      const clock = new THREE.Clock();
      let dustTimer = 0;

      function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.getElapsedTime();

        if (isFiring) {
          fireCooldown -= dt;
          if (fireCooldown <= 0) {
            window.fireAction();
            fireCooldown = state.weaponMode === 'melee'
              ? MELEE_MODELS[state.selectedMeleeIdx].cooldown
              : (state.vehicleType === 'boat' ? boatRate() : GUN_MODELS[state.selectedGunIdx].rate);
          }
        }

        // Handle Gun Reload Timer & Sword Cooldown
        if (state.reloadingTimer > 0) {
          state.reloadingTimer = Math.max(0, state.reloadingTimer - dt);
          if (state.reloadingTimer === 0) {
            const gun = GUN_MODELS[state.selectedGunIdx];
            state.maxAmmo = gun.magSize;
            state.ammo = gun.magSize;
            updateHud();
            showToast(`✅ ${gun.name} Reloaded (${state.ammo}/${state.maxAmmo})!`);
          }
        }
        if (state.slashCooldown > 0) {
          state.slashCooldown = Math.max(0, state.slashCooldown - dt);
        }

        // Update Coyote Time & Jump Buffer Timers
        if (player.onGround) {
          player.coyoteTimer = 0.14;
        } else {
          player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
        }
        if (player.jumpBufferTimer > 0) {
          player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
          if (player.onGround || player.coyoteTimer > 0) {
            executeJumpImpulse();
          }
        }

        // Player Movement Input (Simultaneous Walk/Run + Jump & Full Mid-Air Steering)
        let moveX = joyVec.x;
        let moveY = joyVec.y;
        if (keys['w'] || keys['arrowup']) moveY -= 1;
        if (keys['s'] || keys['arrowdown']) moveY += 1;
        if (keys['a'] || keys['arrowleft']) moveX -= 1;
        if (keys['d'] || keys['arrowright']) moveX += 1;

        if (state.sector === 2 && racingState.active && racingState.playerKart) {
          // ========================================================
          // SECTOR 2: MARIO KART ARCADE DRIVING, TRAPS & RIVAL AI
          // ========================================================
          if (racingState.boostTimer > 0) racingState.boostTimer = Math.max(0, racingState.boostTimer - dt);
          if (racingState.shieldTimer > 0) racingState.shieldTimer = Math.max(0, racingState.shieldTimer - dt);

          const throttle = Math.max(-0.6, Math.min(1, -moveY));
          const steer = Math.max(-1, Math.min(1, moveX));

          if (racingState.spinOutTimer > 0) {
            racingState.spinOutTimer -= dt;
            player.root.rotation.y += dt * 13;
            racingState.kartSpeed *= 0.94;
          } else {
            const inputMag = Math.hypot(moveX, moveY);
            const maxKartSpd = racingState.boostTimer > 0 ? 43 : 30.5;
            let targetSpd = 0;

            if (inputMag > 0.05) {
              if (moveY > 0.45 && Math.abs(moveX) < 0.45) {
                // Pulling straight down on joystick = Smooth Reverse
                targetSpd = -14;
              } else {
                // Pushing UP or steering LEFT/RIGHT = Smooth Auto-Accelerate + Direct Camera-Relative Steering
                const camForwardX = Math.sin(camYaw);
                const camForwardZ = Math.cos(camYaw);
                const camRightX = -Math.cos(camYaw);
                const camRightZ = Math.sin(camYaw);

                const worldDirX = camForwardX * (-moveY) + camRightX * moveX;
                const worldDirZ = camForwardZ * (-moveY) + camRightZ * moveX;
                const desiredHeading = Math.atan2(worldDirX, worldDirZ);

                // Shortest angular difference so kart turns smoothly without snapping
                let angleDiff = desiredHeading - player.root.rotation.y;
                while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
                while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

                let onIce = false;
                racingState.icePatches.forEach(ice => {
                  if (player.root.position.distanceTo(ice.position) < 6.2) onIce = true;
                });

                const turnResponsiveness = onIce ? 2.4 : 5.6;
                player.root.rotation.y += Math.max(-1, Math.min(1, angleDiff * 2.2)) * turnResponsiveness * dt;
                targetSpd = maxKartSpd * Math.max(0.72, Math.min(1, inputMag));

                // Subtle kart chassis roll & front wheel turn animation
                racingState.playerKart.rotation.z = THREE.MathUtils.lerp(
                  racingState.playerKart.rotation.z,
                  -Math.max(-0.22, Math.min(0.22, angleDiff * 0.25)),
                  8 * dt
                );
                if (racingState.playerKart.userData.wheels) {
                  const frontTurn = Math.max(-0.45, Math.min(0.45, angleDiff * 0.6));
                  racingState.playerKart.userData.wheels[0].rotation.y = frontTurn;
                  racingState.playerKart.userData.wheels[1].rotation.y = frontTurn;
                }
              }
            } else {
              targetSpd = racingState.boostTimer > 0 ? 38 : 0;
              racingState.playerKart.rotation.z = THREE.MathUtils.lerp(racingState.playerKart.rotation.z, 0, 8 * dt);
              if (racingState.playerKart.userData.wheels) {
                racingState.playerKart.userData.wheels[0].rotation.y = 0;
                racingState.playerKart.userData.wheels[1].rotation.y = 0;
              }
            }

            racingState.kartSpeed += (targetSpd - racingState.kartSpeed) * 5.2 * dt;
          }

          const fwdX = Math.sin(player.root.rotation.y);
          const fwdZ = Math.cos(player.root.rotation.y);
          player.root.position.x += fwdX * racingState.kartSpeed * dt;
          player.root.position.z += fwdZ * racingState.kartSpeed * dt;
          player.root.position.x = Math.max(-92, Math.min(92, player.root.position.x));
          player.root.position.z = Math.max(-72, Math.min(72, player.root.position.z));

          // Auto-align Chase Camera smoothly behind the Kart when driving (unless user is dragging camera)
          if (camPointerId === null && Math.abs(racingState.kartSpeed) > 1.5) {
            let camDiff = player.root.rotation.y - camYaw;
            while (camDiff > Math.PI) camDiff -= Math.PI * 2;
            while (camDiff < -Math.PI) camDiff += Math.PI * 2;
            camYaw += camDiff * 3.4 * dt;
            camPitch += (0.28 - camPitch) * 3.0 * dt;
          }

          // Jump Hop Physics inside Go-Kart
          player.velY -= 34 * dt;
          player.root.position.y += player.velY * dt;
          if (player.root.position.y <= 0) {
            player.root.position.y = 0;
            player.velY = 0;
            player.onGround = true;
          }

          // Sync Player Kart Mesh, Wheels & Seated Nuggie Pose
          racingState.playerKart.position.copy(player.root.position);
          racingState.playerKart.rotation.y = player.root.rotation.y;
          player.visual.position.y = 0.58;
          player.leftLeg.position.z = 0.25;
          player.rightLeg.position.z = 0.25;
          if (racingState.playerKart.userData.wheels) {
            racingState.playerKart.userData.wheels.forEach(w => { w.rotation.x += racingState.kartSpeed * dt * 0.9; });
          }
          if (racingState.boostTimer > 0) {
            spawnDust(player.root.position, racingState.shieldTimer > 0 ? 0xfacc15 : 0x38bdf8, 1);
          }

          // Checkpoints & 3-Lap Counter
          const targetWp = racingState.waypoints[racingState.nextWpIdx];
          if (player.root.position.distanceTo(targetWp) < 15.5) {
            if (racingState.nextWpIdx === 0) {
              if (racingState.lap < racingState.maxLaps) {
                racingState.lap++;
                spawnShockwave(player.root.position, 0xfacc15, 8);
                showToast(`🏁 LAP ${racingState.lap}/${racingState.maxLaps}!`);
              } else if (!racingState.finished) {
                racingState.finished = true;
                const prize = racingState.rank === 1 ? 6000 : racingState.rank === 2 ? 3500 : 2000;
                state.coins += prize;
                spawnShockwave(player.root.position, 0xfacc15, 14);
                showToast(`🏆 GRAND PRIX FINISH — ${racingState.rank === 1 ? '1ST PLACE CHAMPION!' : racingState.rank + 'ND/RD PLACE!'} (+${prize.toLocaleString()} Coins!)`);
              }
            }
            racingState.nextWpIdx = (racingState.nextWpIdx + 1) % racingState.waypoints.length;
            updateHud();
          }
          const nextDist = player.root.position.distanceTo(racingState.waypoints[racingState.nextWpIdx]);
          racingState.progressScore = racingState.lap * 1000 + ((racingState.nextWpIdx === 0 ? 10 : racingState.nextWpIdx) * 80) - nextDist;

          // Item Boxes Pickup & Respawn
          racingState.itemBoxes.forEach(ib => {
            ib.mesh.rotation.y += dt * 2.4;
            ib.mesh.rotation.x += dt * 1.4;
            if (ib.respawnTimer > 0) {
              ib.respawnTimer -= dt;
              if (ib.respawnTimer <= 0) ib.mesh.visible = true;
            } else if (ib.mesh.visible && player.root.position.distanceTo(ib.mesh.position) < 2.6) {
              ib.mesh.visible = false;
              ib.respawnTimer = 4.0;
              const items = ['nitro', 'banana', 'shield'];
              racingState.heldItem = items[Math.floor(Math.random() * items.length)];
              spawnShockwave(ib.mesh.position, 0xf472b6, 4.5);
              updateHud();
              showToast(`🎁 Got Item: ${racingState.heldItem.toUpperCase()}! Tap ITEM/FIRE to use!`);
            }
          });

          // Neon Turbo Boost Pads
          racingState.boostPads.forEach(pad => {
            if (player.root.position.distanceTo(pad.position) < 4.2) {
              racingState.boostTimer = 1.65;
              spawnShockwave(pad.position, 0x22d3ee, 5);
            }
          });

          // Track Traps: Erupting Flame Vents, Slamming Crushers & Banana Peels
          racingState.fireVents.forEach(fv => {
            const cycle = Math.sin(t * 2.2 + fv.phase);
            fv.active = cycle > -0.15;
            fv.flame.visible = fv.active;
            if (fv.active) {
              fv.flame.scale.y = 0.85 + Math.sin(t * 18) * 0.2;
              if (racingState.shieldTimer <= 0 && racingState.spinOutTimer <= 0 && player.root.position.distanceTo(fv.ring.position) < 2.8) {
                racingState.spinOutTimer = 1.1;
                state.screenShake = 0.25;
                showToast('🔥 Hit a Lava Flame Geyser! Spinning out!');
              }
            }
          });

          racingState.crushers.forEach(cr => {
            const slam = Math.abs(Math.sin(t * 2.1 + cr.phase));
            cr.mesh.position.y = 1.8 + slam * 5.2;
            if (slam < 0.2 && racingState.shieldTimer <= 0 && racingState.spinOutTimer <= 0 &&
                Math.hypot(player.root.position.x - cr.mesh.position.x, player.root.position.z - cr.mesh.position.z) < 3.4) {
              racingState.spinOutTimer = 1.15;
              racingState.kartSpeed = 4;
              state.screenShake = 0.3;
              showToast('🔨 SMASHED by a Thwomp Crusher!');
            }
          });

          racingState.bananas.forEach(bn => {
            if (bn.active && player.root.position.distanceTo(bn.mesh.position) < 2.1) {
              bn.active = false;
              bn.mesh.visible = false;
              if (racingState.shieldTimer <= 0) {
                racingState.spinOutTimer = 1.05;
                showToast('🍌 Slipped on a Banana Peel!');
              }
            }
          });

          // Animate & Update 3 AI Rival Nuggie Karts
          racingState.rivals.forEach(rv => {
            if (rv.spinTimer > 0) {
              rv.spinTimer -= dt;
              rv.root.rotation.y += dt * 12;
              return;
            }
            const rTarget = racingState.waypoints[rv.wpIdx];
            const toWp = rTarget.clone().sub(rv.root.position);
            toWp.y = 0;
            if (toWp.length() < 9.5) {
              if (rv.wpIdx === 0) rv.lap++;
              rv.wpIdx = (rv.wpIdx + 1) % racingState.waypoints.length;
            } else {
              toWp.normalize();
              rv.root.rotation.y = Math.atan2(toWp.x, toWp.z);
              rv.root.position.addScaledVector(toWp, rv.baseSpeed * dt);
            }
            if (rv.kartMesh.userData.wheels) {
              rv.kartMesh.userData.wheels.forEach(w => { w.rotation.x += rv.baseSpeed * dt * 0.9; });
            }
            racingState.bananas.forEach(bn => {
              if (bn.active && rv.root.position.distanceTo(bn.mesh.position) < 2.0) {
                bn.active = false;
                bn.mesh.visible = false;
                rv.spinTimer = 1.1;
              }
            });
            const rDist = rv.root.position.distanceTo(racingState.waypoints[rv.wpIdx]);
            rv.progressScore = rv.lap * 1000 + ((rv.wpIdx === 0 ? 10 : rv.wpIdx) * 80) - rDist;
          });

          // Live 1st - 4th Place Rank Calculation
          let newRank = 1;
          racingState.rivals.forEach(rv => {
            if (rv.progressScore > racingState.progressScore) newRank++;
          });
          if (newRank !== racingState.rank) {
            racingState.rank = newRank;
            updateHud();
          }
        } else {
        const groundY = getTerrainHeight(player.root.position.x, player.root.position.z);
        const inWater = state.sector === 0 && groundY < -0.25;

        let baseSpeed = state.vehicleType === 'mech'
          ? MECH_MODELS[state.selectedMechIdx].speed
          : state.vehicleType === 'tank'
          ? TANK_MODELS[state.selectedTankIdx].speed
          : state.vehicleType === 'boat'
          ? (inWater ? BOAT_MODELS[state.selectedBoatIdx].speed * 1.65 : 1.5)
          : (inWater ? 8.2 : 13.8);
        if (SC.on) baseSpeed *= 0.4;

        const inputLen = Math.hypot(moveX, moveY);
        let targetVelX = 0;
        let targetVelZ = 0;

        if (inputLen > 0.01) {
          const clampedMag = Math.min(1, inputLen);
          const nx = (moveX / inputLen) * clampedMag;
          const ny = (moveY / inputLen) * clampedMag;

          // Camera basis vectors in XZ plane
          const camForwardX = Math.sin(camYaw);
          const camForwardZ = Math.cos(camYaw);
          const camRightX = -Math.cos(camYaw);
          const camRightZ = Math.sin(camYaw);

          const forwardAmount = -ny;
          const worldDirX = camForwardX * forwardAmount + camRightX * nx;
          const worldDirZ = camForwardZ * forwardAmount + camRightZ * nx;
          const worldAngle = Math.atan2(worldDirX, worldDirZ);

          const moveSpeed = baseSpeed * clampedMag;
          targetVelX = Math.sin(worldAngle) * moveSpeed;
          targetVelZ = Math.cos(worldAngle) * moveSpeed;

          // Smooth rudder steering for boats vs snappy turn on foot
          if (state.vehicleType === 'boat') {
            let yawDiff = worldAngle - player.root.rotation.y;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            player.root.rotation.y += yawDiff * Math.min(1, 4.2 * dt);
            dustTimer += dt;
            if (inWater && dustTimer > 0.14) {
              dustTimer = 0;
              const stern = player.root.position.clone().add(new THREE.Vector3(-Math.sin(player.root.rotation.y) * 2.4, 0.1, -Math.cos(player.root.rotation.y) * 2.4));
              spawnDust(stern, 0xe0f2fe, 2);
            }
          } else {
            player.root.rotation.y = worldAngle;
          }

          // Articulated Chibi Run & Mid-Air Jump Pose
          if (player.onGround && state.vehicleType !== 'boat') {
            player.leftLeg.position.z = 0.05 + Math.sin(t * 16) * 0.24;
            player.rightLeg.position.z = 0.05 - Math.sin(t * 16) * 0.24;
            player.armL.position.z = 0.1 - Math.sin(t * 16) * 0.18;
            player.visual.position.y = Math.abs(Math.sin(t * 16)) * 0.14;

            dustTimer += dt;
            if (dustTimer > 0.18) {
              dustTimer = 0;
              spawnDust(player.root.position, 0xe2e8f0, 2);
            }
          } else if (state.vehicleType !== 'boat') {
            // Dynamic airborne stride pose while jumping and moving simultaneously
            player.leftLeg.position.z = 0.22;
            player.rightLeg.position.z = -0.14;
            player.armL.position.z = 0.24;
          }
        } else if (player.onGround && state.vehicleType !== 'boat') {
          player.leftLeg.position.z = 0.05;
          player.rightLeg.position.z = 0.05;
          player.visual.position.y = Math.sin(t * 3.5) * 0.05;
        }

        // Preserve momentum and allow responsive mid-air steering
        const accelRate = state.vehicleType === 'boat' ? 4.5 : player.onGround ? 22 : 12;
        const blendFactor = Math.min(1, accelRate * dt);
        player.velX += (targetVelX - player.velX) * blendFactor;
        player.velZ += (targetVelZ - player.velZ) * blendFactor;

        const nextX = player.root.position.x + player.velX * dt;
        const nextZ = player.root.position.z + player.velZ * dt;

        // Prevent Boats from Beaching onto Steep Land/Islands
        if (state.vehicleType === 'boat' && state.sector === 0 && getTerrainHeight(nextX, nextZ) > -0.15) {
          player.velX *= -0.3;
          player.velZ *= -0.3;
        } else {
          player.root.position.x = nextX;
          player.root.position.z = nextZ;
        }

        // World Bounds Clamp (Expanded Northern Sea Horizon out to z = -920)
        const maxSide = state.sector === 0 ? 420 : state.sector === 4 ? 38 : state.sector === 6 ? 140 : 72;
        const minZ = state.sector === 0 ? -920 : -maxSide;
        const maxZ = state.sector === 0 ? 268 : maxSide;
        player.root.position.x = Math.max(-maxSide, Math.min(maxSide, player.root.position.x));
        player.root.position.z = Math.max(minZ, Math.min(maxZ, player.root.position.z));

        // Vertical / Terrain / Sky Parkour / Boat Buoyancy / Mech Hover Physics
        if (state.sector === 6 && parkourState.active) {
          parkourState.platforms.forEach(pl => {
            if (pl.moveX > 0) {
              pl.mesh.position.x = pl.baseX + Math.sin(t * 1.4 + pl.phase) * pl.moveX;
            }
          });
          parkourState.spinners.forEach(sp => {
            sp.mesh.rotation.y += sp.speed * dt;
            const localX = player.root.position.x - sp.mesh.position.x;
            const localZ = player.root.position.z - sp.mesh.position.z;
            if (Math.abs(player.root.position.y - 16.5) < 1.3 && Math.hypot(localX, localZ) < 3.6) {
              const ang = sp.mesh.rotation.y;
              const distAlongBar = Math.abs(localX * Math.cos(ang) - localZ * Math.sin(ang));
              const distPerp = Math.abs(localX * Math.sin(ang) + localZ * Math.cos(ang));
              if (distAlongBar < 3.6 && distPerp < 0.65) {
                player.velY = 8;
                player.root.position.z += 3.5;
                showToast('💫 Knocked back by the Sweeper Bar!');
              }
            }
          });
          if (parkourState.trophy) {
            parkourState.trophy.rotation.y += dt * 2.2;
            if (parkourState.trophy.visible && player.root.position.distanceTo(parkourState.trophy.position) < 3.4) {
              parkourState.trophy.visible = false;
              state.coins += 5000;
              spawnShockwave(parkourState.trophy.position, 0xfacc15, 12);
              updateHud();
              showToast('🏆 SKY PARKOUR SUMMIT CONQUERED! (+5,000 Coins!)');
            }
          }

          player.velY -= 32 * dt;
          player.root.position.y += player.velY * dt;
          player.onGround = false;

          for (let pIdx = 0; pIdx < parkourState.platforms.length; pIdx++) {
            const pl = parkourState.platforms[pIdx];
            const dx = Math.abs(player.root.position.x - pl.mesh.position.x);
            const dz = Math.abs(player.root.position.z - pl.z);
            if (dx <= pl.halfW && dz <= pl.halfD && player.velY <= 0 && player.root.position.y >= pl.y - 0.8 && player.root.position.y <= pl.y + 1.1) {
              player.root.position.y = pl.y;
              player.velY = 0;
              player.onGround = true;
              if (pIdx > parkourState.stage) {
                parkourState.stage = pIdx;
                updateHud();
              }
              if (pl.cp) parkourState.checkpointPos.set(pl.mesh.position.x, pl.y + 0.5, pl.z);
              if (pl.bounce) {
                player.velY = 23.5;
                player.onGround = false;
                spawnShockwave(player.root.position, 0x22d3ee, 5);
                showToast('🚀 SUPER JUMP PAD BOOST!');
              }
              break;
            }
          }

          if (player.root.position.y < -14) {
            player.root.position.copy(parkourState.checkpointPos);
            player.velY = 0;
            showToast('☁️ Fell into the clouds — Respawned at Checkpoint!');
          }
        } else if (state.vehicleType === 'mech' && state.mechFlying) {
          const targetHoverY = groundY + 13.5 + Math.sin(t * 3.2) * 0.6;
          player.root.position.y += (targetHoverY - player.root.position.y) * 4.5 * dt;
          player.velY = 0;
          player.onGround = false;
        } else if (state.vehicleType === 'boat' && inWater) {
          const waterSurfaceY = -0.35;
          const waveBob = fxWaveH(player.root.position.x, player.root.position.z, t);
          const targetBoatY = waterSurfaceY + waveBob;
          if (player.root.position.y <= targetBoatY + 0.15 && player.velY <= 0) {
            player.root.position.y = targetBoatY;
            player.velY = 0;
            player.onGround = true;
          } else {
            player.velY -= 34 * dt;
            player.root.position.y += player.velY * dt;
            if (player.root.position.y <= targetBoatY) {
              player.root.position.y = targetBoatY;
              player.velY = 0;
              player.onGround = true;
            }
          }
          vehicleRig.rotation.z = Math.atan(fxSlope(player.root.position.x, player.root.position.z, t, Math.cos(player.root.rotation.y), -Math.sin(player.root.rotation.y)));
          vehicleRig.rotation.x = -Math.atan(fxSlope(player.root.position.x, player.root.position.z, t, Math.sin(player.root.rotation.y), Math.cos(player.root.rotation.y)));
          player.root.position.x += FXW.x * FXW.s * 0.1 * dt; player.root.position.z += FXW.z * FXW.s * 0.1 * dt;
        } else if (state.vehicleType === 'none' && inWater && groundY < -0.9) {
          const px = player.root.position.x, pz = player.root.position.z, sp = new THREE.Vector3(px, -0.3, pz);
          const floatY = -0.35 + fxWaveH(px, pz, t) - 0.75;
          player.velY += (floatY - player.root.position.y) * 30 * dt; player.velY *= Math.exp(-5 * dt);
          player.root.position.y += player.velY * dt;
          if (!fxWas) { spawnShockwave(sp, 0xe0f2fe, 7); spawnShockwave(sp, 0xbae6fd, 4); spawnDust(sp, 0xe0f2fe, 22); }
          fxRip -= dt;
          if (fxRip < 0 && Math.hypot(player.velX, player.velZ) > 1.5) { fxRip = 0.35; spawnShockwave(sp, 0xbae6fd, 2.5); }
          player.onGround = true; vehicleRig.rotation.set(0, 0, 0); fxWas = true;
        } else {
          fxWas = false;
          vehicleRig.rotation.set(0, 0, 0);
          player.velY -= 34 * dt;
          player.root.position.y += player.velY * dt;
          if (player.root.position.y <= groundY) {
            player.root.position.y = groundY;
            player.velY = 0;
            player.onGround = true;
          }
        }
        } // End non-racing movement block

        // Emote & Melee Slash Animations
        if (state.emoteTimer > 0) {
          state.emoteTimer -= dt;
          if (state.emoteStyle === 'spin') {
            player.visual.rotation.y += dt * 14;
          } else if (state.emoteStyle === 'flip') {
            player.visual.rotation.x += dt * 12;
            player.visual.position.y = Math.sin((1.6 - state.emoteTimer) * Math.PI) * 2.2;
          } else {
            player.visual.position.y = Math.abs(Math.sin(t * 18)) * 0.95;
          }
          if (state.emoteTimer <= 0) {
            player.visual.rotation.set(0, 0, 0);
          }
        }
        if (state.slashTimer > 0) {
          state.slashTimer -= dt;
          const swingProg = 1 - (state.slashTimer / 0.26);
          player.gunPivot.rotation.y = Math.cos(swingProg * Math.PI) * 1.45;
        } else {
          player.gunPivot.rotation.y = 0;
        }

        // Update 38-Terrain Live HUD Indicator & Walk-In Camp Hub Doors in Sector 0
        if (state.sector === 0) {
          const hash = Math.abs(Math.floor((player.root.position.x + 280) * 0.09) + Math.floor((player.root.position.z + 280) * 0.17)) % 38;
          const newTerrainIdx = Math.hypot(player.root.position.x, player.root.position.z) < 27 ? 0 : hash;
          if (newTerrainIdx !== state.activeTerrainIdx) {
            state.activeTerrainIdx = newTerrainIdx;
            updateHud();
          }

          if (state.hubDoorCooldown > 0) {
            state.hubDoorCooldown = Math.max(0, state.hubDoorCooldown - dt);
          } else {
            const px = player.root.position.x;
            const pz = player.root.position.z;
            if (Math.hypot(px + 19, pz + 13.5) < 2.5) {
              state.hubDoorCooldown = 4.0;
              openShopModal('guns');
            } else if (Math.hypot(px - 19, pz + 13.5) < 2.5) {
              state.hubDoorCooldown = 4.0;
              openBoutiqueModal('skins');
            } else if (Math.hypot(px + 19, pz - 13.5) < 2.5) {
              state.hubDoorCooldown = 4.0;
              openShopModal('mechs');
            } else if (Math.hypot(px - 19, pz - 13.5) < 2.5) {
              state.hubDoorCooldown = 4.0;
              openTheatreCinema();
            }
          }

          // ========================================================
          // CENTRAL CAMP HUB — BASE DEFENSE & TYCOON LOOP
          // ========================================================
          if (hubDefenseState.active) {
            if (hubDefenseState.coreCrystal) hubDefenseState.coreCrystal.rotation.y += dt * 1.6;
            if (hubDefenseState.coreRing) {
              hubDefenseState.coreRing.rotation.x += dt * 1.2;
              hubDefenseState.coreRing.rotation.y += dt * 0.9;
            }

            // Passive Cash Dropper & Green Collector Pad
            state.hubDropperTimer += dt;
            if (state.hubDropperTimer >= 1.0) {
              state.hubDropperTimer -= 1.0;
              state.hubBankedCoins += state.hubDropperRate;
              if (hubDefenseState.cashBricks.length < 12) {
                const brick = new THREE.Mesh(
                  new THREE.BoxGeometry(0.75, 0.28, 0.45),
                  new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.5 })
                );
                brick.position.set(
                  hubDefenseState.collectorPos.x + (Math.random() - 0.5) * 1.8,
                  0.65 + Math.random() * 0.4,
                  hubDefenseState.collectorPos.z + (Math.random() - 0.5) * 1.8
                );
                brick.rotation.y = Math.random() * Math.PI;
                levelGroup.add(brick);
                hubDefenseState.cashBricks.push(brick);
              }
            }

            if (player.root.position.distanceTo(hubDefenseState.collectorPos) < 2.4 && state.hubBankedCoins > 0) {
              const earned = state.hubBankedCoins;
              state.coins += earned;
              state.hubBankedCoins = 0;
              hubDefenseState.cashBricks.forEach(b => levelGroup.remove(b));
              hubDefenseState.cashBricks = [];
              spawnShockwave(hubDefenseState.collectorPos, 0x22c55e, 4.5);
              hubDefenseState.pads.forEach(p => window.refreshHubPadLabel && window.refreshHubPadLabel(p));
              updateHud();
              showToast(`💚 Collected +🪙 ${earned.toLocaleString()} Tycoon Defense Funds!`);
            }

            // Step-On Red Circular Tycoon Pads
            for (let pIdx = hubDefenseState.pads.length - 1; pIdx >= 0; pIdx--) {
              const pad = hubDefenseState.pads[pIdx];
              if (pad.buzzCooldown > 0) pad.buzzCooldown = Math.max(0, pad.buzzCooldown - dt);

              const pulse = 1 + Math.sin(t * 5 + pIdx) * 0.06;
              pad.ring.scale.set(pulse, pulse, 1);

              const distP = Math.hypot(player.root.position.x - pad.x, player.root.position.z - pad.z);
              if (distP <= pad.radius + 0.45 && Math.abs(player.root.position.y) < 1.5) {
                if (state.coins >= pad.cost) {
                  pad.stepProgress += dt * 3.0;
                  pad.fillRing.scale.set(pad.stepProgress, pad.stepProgress, 1);
                  if (pad.stepProgress >= 1.0) {
                    pad.stepProgress = 0;
                    pad.fillRing.scale.set(0.01, 0.01, 1);
                    state.coins -= pad.cost;
                    spawnShockwave(new THREE.Vector3(pad.x, 0.2, pad.z), 0x22c55e, 5.5);

                    if (pad.kind === 'reactor') {
                      state.hubReactorCap += 50;
                      pad.cost = Math.round(pad.cost * 1.45);
                      showToast(`⚡ Omega Reactor Upgraded to ${state.hubReactorCap} MW!`);
                    } else if (pad.kind === 'dropper') {
                      state.hubDropperRate += 40;
                      pad.cost = Math.round(pad.cost * 1.45);
                      showToast(`💰 Tycoon Dropper Upgraded to +🪙 ${state.hubDropperRate}/sec!`);
                    } else if (pad.kind === 'repair') {
                      state.hubCoreHp = Math.min(state.hubCoreMaxHp, state.hubCoreHp + 250);
                      pad.cost = Math.round(pad.cost * 1.25);
                      showToast(`❤️ Repaired Omega Core (+250 HP)!`);
                    } else if (pad.kind === 'turret') {
                      const spec = HUB_TURRET_SPECS[pad.turretType];
                      if (pad.tier === 0) {
                        const tx = pad.x + (pad.x >= 0 ? 1.8 : -1.8);
                        const tz = pad.z + (pad.z >= 0 ? 1.8 : -1.8);
                        const tGrp = new THREE.Group();
                        tGrp.position.set(tx, 0, tz);
                        const tBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 2.2), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
                        tBase.position.y = 0.45;
                        const tHead = new THREE.Group();
                        tHead.position.y = 1.45;
                        const tBox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.5), new THREE.MeshStandardMaterial({ color: spec.color }));
                        const tBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 1.5), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
                        tBarrel.position.z = 1.0;
                        tHead.add(tBox, tBarrel);
                        tGrp.add(tBase, tHead);
                        levelGroup.add(tGrp);

                        pad.turretRef = {
                          type: pad.turretType, x: tx, z: tz, grp: tGrp, head: tHead,
                          damage: spec.damage, fireRate: spec.fireRate, range: spec.range,
                          mw: spec.mw, projSpeed: spec.projSpeed, projColor: spec.projColor, cooldown: 0
                        };
                        hubDefenseState.turrets.push(pad.turretRef);
                        pad.tier = 1;
                        pad.cost = Math.round(spec.baseCost * 1.55);
                        pad.label = `UPGRADE ${spec.name} (LV 2)`;
                        pad.mwInfo = `+${Math.round(spec.mw * 0.4)} MW`;
                        showToast(`🔫 Built ${spec.name}!`);
                      } else if (pad.tier < 3 && pad.turretRef) {
                        pad.tier++;
                        pad.turretRef.damage = Math.round(pad.turretRef.damage * 1.5);
                        pad.turretRef.fireRate *= 0.85;
                        pad.turretRef.range += 2;
                        pad.turretRef.mw += Math.round(spec.mw * 0.4);
                        pad.turretRef.grp.scale.setScalar(1 + (pad.tier - 1) * 0.16);
                        showToast(`⬆️ Upgraded ${spec.name} to Level ${pad.tier}!`);
                        if (pad.tier < 3) {
                          pad.cost = Math.round(pad.cost * 1.65);
                          pad.label = `UPGRADE ${spec.name} (LV ${pad.tier + 1})`;
                        } else {
                          levelGroup.remove(pad.grp);
                          pad.tagEl.remove();
                          hubDefenseState.pads.splice(pIdx, 1);
                        }
                      }
                    } else if (pad.kind === 'barricade') {
                      if (pad.tier === 0) {
                        const bGrp = new THREE.Group();
                        bGrp.position.set(pad.x, 0.12, pad.z);
                        bGrp.rotation.y = pad.rotY;
                        const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
                        const pL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 0.65), postMat); pL.position.set(-3.3, 1.1, 0);
                        const pR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 0.65), postMat); pR.position.set(3.3, 1.1, 0);
                        const beam = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 0.2), new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.65 }));
                        beam.position.y = 1.1;
                        bGrp.add(pL, pR, beam);
                        levelGroup.add(bGrp);

                        pad.barricadeRef = { x: pad.x, z: pad.z, grp: bGrp, dps: 35, slow: 0.5, mw: 15 };
                        hubDefenseState.barricades.push(pad.barricadeRef);
                        pad.tier = 1;
                        pad.cost = 650;
                        pad.label = 'UPGRADE LASER WALL (LV 2)';
                        pad.mwInfo = '+10 MW';
                        pad.x += pad.rotY === 0 ? 3.2 : 0;
                        pad.z += pad.rotY === 0 ? 0 : 3.2;
                        pad.grp.position.set(pad.x, 0.08, pad.z);
                        showToast('🚧 Laser Barricade Deployed!');
                      } else {
                        pad.barricadeRef.dps *= 1.8;
                        pad.barricadeRef.slow = 0.35;
                        pad.barricadeRef.mw += 10;
                        showToast('🚧 Laser Barricade Maxed Out!');
                        levelGroup.remove(pad.grp);
                        pad.tagEl.remove();
                        hubDefenseState.pads.splice(pIdx, 1);
                      }
                    }

                    hubDefenseState.pads.forEach(p => window.refreshHubPadLabel && window.refreshHubPadLabel(p));
                    updateHud();
                  }
                } else {
                  pad.stepProgress = 0;
                  pad.fillRing.scale.set(0.01, 0.01, 1);
                  if (pad.buzzCooldown <= 0) {
                    pad.buzzCooldown = 1.4;
                    showToast(`❌ Need 🪙 ${pad.cost.toLocaleString()} Coins for ${pad.label}!`);
                  }
                }
              } else {
                pad.stepProgress = Math.max(0, pad.stepProgress - dt * 4);
                pad.fillRing.scale.set(Math.max(0.01, pad.stepProgress), Math.max(0.01, pad.stepProgress), 1);
              }
            }

            // Natural Day/Night Cycle — Small Squad of Raiders Arrives Each Day
            state.hubDayTime += dt;
            const prevNight = (state.hubDayTime - dt) >= state.hubDayLength * 0.55;
            const nowNight = state.hubDayTime >= state.hubDayLength * 0.55;
            if (prevNight !== nowNight) updateHud();

            if (!state.hubDailyRaidSpawned && state.hubDayTime >= 6.0) {
              state.hubDailyRaidSpawned = true;
              const raiderCount = Math.min(7, 2 + Math.floor(state.hubDay * 0.8));
              for (let r = 0; r < raiderCount; r++) {
                hubDefenseState.spawnQueue.push({
                  lane: (state.hubDay + r) % 4,
                  isBoss: state.hubDay % 4 === 0 && r === raiderCount - 1,
                  delay: 1.6 + r * 0.45
                });
              }
              hubDefenseState.spawnTimer = 0.2;
              showToast(`☀️ Day ${state.hubDay}: ${raiderCount} raiders spotted approaching the Camp from the wild!`);
            }

            if (state.hubDayTime >= state.hubDayLength) {
              state.hubDayTime = 0;
              state.hubDay++;
              state.hubDailyRaidSpawned = false;
              const dailyBonus = 300 + state.hubDay * 100;
              state.coins += dailyBonus;
              hubDefenseState.pads.forEach(p => window.refreshHubPadLabel && window.refreshHubPadLabel(p));
              updateHud();
              showToast(`🌅 Day ${state.hubDay} Dawn! Base survived the night (+🪙 ${dailyBonus.toLocaleString()} Upkeep Bonus)`);
            }

            if (hubDefenseState.spawnQueue.length > 0) {
              hubDefenseState.spawnTimer -= dt;
              if (hubDefenseState.spawnTimer <= 0) {
                const next = hubDefenseState.spawnQueue.shift();
                hubDefenseState.spawnTimer = next.delay;
                const spawns = [
                  { x: (Math.random() - 0.5) * 4, z: -36 },
                  { x: (Math.random() - 0.5) * 4, z: 36 },
                  { x: 36, z: (Math.random() - 0.5) * 4 },
                  { x: -36, z: (Math.random() - 0.5) * 4 }
                ];
                const sp = spawns[next.lane];
                const rChar = createNuggieCharacter(NUGGIE_SKINS[next.isBoss ? 9 : 4], true, next.isBoss ? 1.75 : 1.0);
                rChar.root.position.set(sp.x, getTerrainHeight(sp.x, sp.z), sp.z);
                const hb = createHealthBar();
                hb.position.y = next.isBoss ? 2.5 : 2.25;
                rChar.root.add(hb);
                levelGroup.add(rChar.root);

                const maxHp = Math.round((next.isBoss ? 1100 : 175) * (1 + (state.hubDay - 1) * 0.2));
                const raiderObj = {
                  ...rChar,
                  name: next.isBoss ? `Day ${state.hubDay} Raider Captain` : 'Wilderness Raider',
                  isBoss: next.isBoss,
                  hp: maxHp,
                  maxHp,
                  hb,
                  speed: next.isBoss ? 2.5 : 4.2,
                  chillTimer: 0,
                  shootCd: 99,
                  strafeDir: 1
                };
                hubDefenseState.raiders.push(raiderObj);
                enemies.push(raiderObj);
              }
            }

            // Automated Defense Turrets Targeting Raiders
            const usedMW = hubDefenseState.turrets.reduce((s, tr) => s + tr.mw, 0) + hubDefenseState.barricades.reduce((s, br) => s + br.mw, 0);
            const mwMult = usedMW > state.hubReactorCap ? Math.max(0.35, state.hubReactorCap / usedMW) : 1.0;

            hubDefenseState.turrets.forEach(tr => {
              tr.cooldown -= dt * mwMult;
              if (tr.cooldown > 0) return;
              let best = null;
              let bestD = tr.range;
              hubDefenseState.raiders.forEach(r => {
                if (r.hp <= 0) return;
                const d = Math.hypot(r.root.position.x - tr.x, r.root.position.z - tr.z);
                if (d < bestD) { bestD = d; best = r; }
              });
              if (best) {
                tr.head.rotation.y = Math.atan2(best.root.position.x - tr.x, best.root.position.z - tr.z);
                tr.cooldown = tr.fireRate;
                const pMesh = new THREE.Mesh(
                  new THREE.SphereGeometry(0.24, 8, 8),
                  new THREE.MeshBasicMaterial({ color: tr.projColor })
                );
                pMesh.position.set(tr.x, 1.5, tr.z);
                levelGroup.add(pMesh);
                hubDefenseState.turretProjectiles.push({
                  mesh: pMesh, target: best, type: tr.type, damage: tr.damage, speed: tr.projSpeed, life: 1.5
                });
              }
            });

            hubDefenseState.turretProjectiles = hubDefenseState.turretProjectiles.filter(tp => {
              tp.life -= dt;
              if (tp.life <= 0 || !tp.target || tp.target.hp <= 0) {
                levelGroup.remove(tp.mesh);
                return false;
              }
              const aimPos = tp.target.root.position.clone().add(new THREE.Vector3(0, 1.1, 0));
              const diff = aimPos.sub(tp.mesh.position);
              if (diff.length() < 1.1) {
                if (tp.type === 'cryo') tp.target.chillTimer = 3.0;
                damageEnemy(tp.target, tp.damage);
                levelGroup.remove(tp.mesh);
                return false;
              }
              diff.normalize();
              tp.mesh.position.addScaledVector(diff, tp.speed * dt);
              return true;
            });

            // Raiders Marching Toward Central Omega Reactor Core
            hubDefenseState.raiders = hubDefenseState.raiders.filter(r => {
              if (r.hp <= 0) return false;
              const rx = r.root.position.x;
              const rz = r.root.position.z;
              const distCore = Math.hypot(rx, rz);

              if (distCore < 3.0) {
                state.hubCoreHp = Math.max(0, state.hubCoreHp - (r.isBoss ? 220 : 75));
                state.screenShake = 0.32;
                spawnShockwave(new THREE.Vector3(0, 0.5, 0), 0xef4444, 7);
                r.hp = 0;
                r.root.visible = false;
                if (state.hubCoreHp <= 0) {
                  state.hubCoreHp = state.hubCoreMaxHp;
                  state.hubDay = 1;
                  state.hubDayTime = 0;
                  state.hubDailyRaidSpawned = false;
                  hubDefenseState.spawnQueue = [];
                  hubDefenseState.raiders.forEach(rem => { rem.hp = 0; rem.root.visible = false; });
                  showToast('💥 OMEGA REACTOR CORE OVERLOADED! Core Rebooted to Day 1!');
                } else {
                  showToast(`⚠️ CORE BREACHED! Reactor Integrity: ${Math.ceil(state.hubCoreHp)}/${state.hubCoreMaxHp} HP`);
                }
                updateHud();
                return false;
              }

              let spdMult = 1.0;
              if (r.chillTimer > 0) {
                r.chillTimer -= dt;
                spdMult *= 0.52;
              }
              hubDefenseState.barricades.forEach(br => {
                if (Math.hypot(rx - br.x, rz - br.z) < 3.6) {
                  spdMult *= br.slow;
                  damageEnemy(r, br.dps * dt);
                }
              });

              const nx = -rx / distCore;
              const nz = -rz / distCore;
              r.root.position.x += nx * r.speed * spdMult * dt;
              r.root.position.z += nz * r.speed * spdMult * dt;
              r.root.position.y = getTerrainHeight(r.root.position.x, r.root.position.z);
              r.root.rotation.y = Math.atan2(nx, nz);
              r.leftLeg.position.z = Math.sin(t * 14) * 0.22;
              r.rightLeg.position.z = -Math.sin(t * 14) * 0.22;
              return true;
            });
          }
        }

        // Out-of-Combat HP Regeneration
        if (state.combatRegenDelay > 0) {
          state.combatRegenDelay = Math.max(0, state.combatRegenDelay - dt);
        } else if (state.hp < state.maxHp) {
          state.hp = Math.min(state.maxHp, state.hp + 18 * dt);
          updateHud();
        }

        // Sector 3: Haunted Swamp Survival-Horror Loop
        if (state.sector === 3 && horrorState.active) {
          const lookFwd = new THREE.Vector3(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y));
          horrorFlashlight.position.copy(player.root.position).add(new THREE.Vector3(0, 1.6, 0));
          horrorFlashlight.target.position.copy(horrorFlashlight.position).addScaledVector(lookFwd, 14).add(new THREE.Vector3(0, -1.2, 0));

          horrorState.lanterns.forEach(lt => {
            if (!lt.collected) {
              lt.grp.rotation.y += dt * 2.2;
              if (player.root.position.distanceTo(lt.grp.position) < 2.6) {
                lt.collected = true;
                lt.grp.visible = false;
                horrorState.collected++;
                state.coins += 800;
                updateHud();
                if (horrorState.collected >= horrorState.total) {
                  state.coins += 4000;
                  updateHud();
                  showToast('🕯️ ALL 5 SOUL LANTERNS COLLECTED! The Haunted Swamp Curse is Banished! (+4,000 Coins)');
                  horrorState.ghosts.forEach(g => { g.grp.visible = false; });
                } else {
                  showToast(`🕯️ Soul Lantern ${horrorState.collected}/${horrorState.total} Found! Keep running!`);
                }
              }
            }
          });

          if (horrorState.collected < horrorState.total) {
            horrorState.ghosts.forEach(gh => {
              const toP = player.root.position.clone().sub(gh.grp.position);
              const d = toP.length();
              if (d < 46) {
                toP.y = 0;
                toP.normalize();
                gh.grp.position.addScaledVector(toP, gh.speed * dt);
                gh.grp.rotation.y = Math.atan2(toP.x, toP.z);
              }
              gh.grp.position.y = 1.4 + Math.sin(t * 4.5 + gh.home.x) * 0.35;
              if (d < 2.0) {
                state.screenShake = 0.45;
                player.root.position.set(0, 0, 0);
                gh.grp.position.copy(gh.home);
                showToast('😱 JUMPSCARE! A Swamp Specter caught you—returned to Campfire!');
              }
            });
          }
        }

        // Sector 4: FIFA Stadium Non-Combat 3D Soccer Match Loop
        if (state.sector === 4 && fifaState.active && fifaState.ball) {
          const ball = fifaState.ball;
          fifaState.ballVel.y -= 26 * dt;
          ball.position.addScaledVector(fifaState.ballVel, dt);
          if (ball.position.y <= 0.85) {
            ball.position.y = 0.85;
            fifaState.ballVel.y = Math.abs(fifaState.ballVel.y) > 2.2 ? -fifaState.ballVel.y * 0.55 : 0;
            fifaState.ballVel.x *= 0.965;
            fifaState.ballVel.z *= 0.965;
          }
          ball.rotation.x += fifaState.ballVel.z * dt * 0.8;
          ball.rotation.z -= fifaState.ballVel.x * dt * 0.8;

          if (player.root.position.distanceTo(ball.position) < 2.2) {
            const push = ball.position.clone().sub(player.root.position);
            push.y = 0;
            if (push.lengthSq() > 0.001) {
              push.normalize();
              fifaState.ballVel.x = push.x * 18;
              fifaState.ballVel.z = push.z * 18;
            }
          }

          fifaState.players.forEach(pl => {
            const distBall = pl.root.position.distanceTo(ball.position);
            const targetPos = distBall < 26 ? ball.position : pl.home;
            const dir = targetPos.clone().sub(pl.root.position);
            dir.y = 0;
            if (dir.length() > 1.2) {
              dir.normalize();
              pl.root.position.addScaledVector(dir, 8.8 * dt);
              pl.root.rotation.y = Math.atan2(dir.x, dir.z);
              pl.leftLeg.position.z = Math.sin(t * 14) * 0.25;
              pl.rightLeg.position.z = -Math.sin(t * 14) * 0.25;
            }
            if (distBall < 1.9) {
              const goalZ = pl.team === 'blue' ? -40 : 40;
              const kickDir = new THREE.Vector3((Math.random() - 0.5) * 6, 0, goalZ).sub(ball.position).normalize();
              fifaState.ballVel.set(kickDir.x * 24, 5.5, kickDir.z * 24);
            }
          });

          if (Math.abs(ball.position.x) > 25.5) {
            ball.position.x = Math.sign(ball.position.x) * 25.5;
            fifaState.ballVel.x *= -0.75;
          }
          if (ball.position.z < -39.5 && Math.abs(ball.position.x) < 6.4) {
            fifaState.scoreYou++;
            state.coins += 1000;
            spawnShockwave(ball.position, 0x38bdf8, 9);
            showToast(`⚽ GOOOAAALLL! Nuggies Score! (${fifaState.scoreYou} - ${fifaState.scoreCpu}) +1,000 Coins!`);
            ball.position.set(0, 0.85, 0);
            fifaState.ballVel.set(0, 0, 0);
            updateHud();
          } else if (ball.position.z > 39.5 && Math.abs(ball.position.x) < 6.4) {
            fifaState.scoreCpu++;
            spawnShockwave(ball.position, 0xf43f5e, 9);
            showToast(`⚽ CPU Scored! (${fifaState.scoreYou} - ${fifaState.scoreCpu})`);
            ball.position.set(0, 0.85, 0);
            fifaState.ballVel.set(0, 0, 0);
            updateHud();
          } else if (Math.abs(ball.position.z) > 41.5) {
            ball.position.z = Math.sign(ball.position.z) * 41.5;
            fifaState.ballVel.z *= -0.75;
          }
        }

        // Pocket Nuggie Companion Follow & Auto-Support
        if (state.pocketNuggieActive) {
          const followTarget = player.root.position.clone().add(new THREE.Vector3(-1.6, 0, -1.2));
          followTarget.y = getTerrainHeight(followTarget.x, followTarget.z);
          pocketNuggie.root.position.lerp(followTarget, 6 * dt);
          pocketNuggie.root.rotation.y = player.root.rotation.y;
        }

        // Smart Tactical Enemy AI (3 Weapons, Flanking, Jumping, Dash-Dodge)
        enemies.forEach(en => {
          if (en.hp <= 0) return;
          const toPlayer = player.root.position.clone().sub(en.root.position);
          const dist = toPlayer.length();
          if (dist < 62) {
            const dir = new THREE.Vector3(toPlayer.x, 0, toPlayer.z).normalize();
            en.root.rotation.y = Math.atan2(dir.x, dir.z);

            if (dist > 14) {
              en.root.position.addScaledVector(dir, (en.isBoss ? 5.2 : 6.4) * dt);
            } else {
              const strafe = new THREE.Vector3(-dir.z * en.strafeDir, 0, dir.x * en.strafeDir);
              en.root.position.addScaledVector(strafe, 4.5 * dt);
            }
            en.root.position.y = getTerrainHeight(en.root.position.x, en.root.position.z);
            en.leftLeg.position.z = Math.sin(t * 14) * 0.22;
            en.rightLeg.position.z = -Math.sin(t * 14) * 0.22;

            en.shootCd -= dt;
            if (en.shootCd <= 0 && dist < 48) {
              en.shootCd = en.isBoss ? 1.1 : 1.85;
              const aim = player.root.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(en.root.position).normalize();
              spawnEnemyBullet(en.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), aim, 32, en.isBoss ? 22 : 10, 0xef4444);
            }
          }
        });

        // Update Player Bullets
        bullets = bullets.filter(b => {
          b.life -= dt;
          if (b.home) {
            const bp = b.mesh.position, fdir = b.vel.clone().normalize();
            let tp = null, bd = 120;
            const consider = (q) => { const d = q.distanceTo(bp); if (d < bd && q.clone().sub(bp).normalize().dot(fdir) > 0.3) { bd = d; tp = q; } };
            enemies.forEach(en => { if (en.hp > 0) consider(en.root.position.clone().add(new THREE.Vector3(0, 1.1, 0))); });
            seaShips.forEach(sh => { if (!sh.dead) consider(sh.grp.position.clone().add(new THREE.Vector3(0, 1.8 * sh.scale, 0))); });
            if (tp) b.vel.lerp(tp.sub(bp).normalize().multiplyScalar(b.spd), Math.min(1, b.turn * dt));
            b.vel.setLength(b.spd);
            b.mesh.lookAt(bp.clone().add(b.vel));
            b.trail -= dt; if (b.trail <= 0) { b.trail = 0.05; spawnDust(bp, 0xe5e7eb, 1); }
          } else {
          b.vel.x += FXW.x * FXW.s * 0.2 * dt; b.vel.z += FXW.z * FXW.s * 0.2 * dt;
          }
          b.mesh.position.addScaledVector(b.vel, dt);
          if (state.sector === 0 && b.mesh.position.y <= -0.35 + fxWaveH(b.mesh.position.x, b.mesh.position.z, t) && b.mesh.position.y > -3) {
            spawnShockwave(b.mesh.position, 0xe0f2fe, 2.5); spawnDust(b.mesh.position, 0xe0f2fe, 4); levelGroup.remove(b.mesh); return false;
          }
          const gY = getTerrainHeight(b.mesh.position.x, b.mesh.position.z);
          if (b.mesh.position.y <= gY || b.life <= 0) {
            spawnShockwave(b.mesh.position, 0xfacc15, 2.5);
            levelGroup.remove(b.mesh);
            return false;
          }
          for (let i = 0; i < enemies.length; i++) {
            const en = enemies[i];
            if (en.hp > 0 && b.mesh.position.distanceTo(en.root.position.clone().add(new THREE.Vector3(0, 1.1, 0))) < (en.isBoss ? 2.6 : 1.55)) {
              damageEnemy(en, b.dmg);
              levelGroup.remove(b.mesh);
              return false;
            }
          }
          for (let i = 0; i < seaShips.length; i++) {
            const sh = seaShips[i]; if (sh.dead) continue;
            const dx = b.mesh.position.x - sh.grp.position.x, dz = b.mesh.position.z - sh.grp.position.z, ry = sh.grp.rotation.y;
            const lx = dx * Math.cos(ry) - dz * Math.sin(ry), lz = dx * Math.sin(ry) + dz * Math.cos(ry);
            if (Math.abs(lx) < sh.hitW * 0.55 * sh.scale && Math.abs(lz) < (sh.hitL * 0.5 + 1) * sh.scale && b.mesh.position.y > -1 && b.mesh.position.y < 8 * sh.scale) {
              damageSeaShip(sh, b.dmg); levelGroup.remove(b.mesh); return false;
            }
          }
          return true;
        });

        // Update Enemy Bullets
        enemyBullets = enemyBullets.filter(eb => {
          eb.life -= dt;
          eb.mesh.position.addScaledVector(eb.vel, dt);
          if (eb.life <= 0) {
            levelGroup.remove(eb.mesh);
            return false;
          }
          if (eb.mesh.position.distanceTo(player.root.position.clone().add(new THREE.Vector3(0, 1.1, 0))) < 1.45) {
            const armorMult = state.vehicleType === 'mech' ? 0.35 : state.vehicleType === 'tank' ? 0.45 : 1.0;
            state.hp = Math.max(0, state.hp - eb.dmg * armorMult);
            state.combatRegenDelay = 4.0;
            state.screenShake = 0.18;
            if (state.hp <= 0) {
              state.hp = state.maxHp;
              player.root.position.set(0, 0, 0);
              spawnShockwave(player.root.position, 0x38bdf8, 8);
              showToast('💫 Knocked Out! Respawned safely at Central Camp Hub!');
            }
            updateHud();
            levelGroup.remove(eb.mesh);
            return false;
          }
          return true;
        });

        // Treasure Chests & Clue Scrolls Pickup
        chests.forEach(ch => {
          if (!ch.opened) {
            ch.mesh.rotation.y += dt * 1.5;
            if (player.root.position.distanceTo(ch.mesh.position) < 2.6) {
              ch.opened = true;
              ch.mesh.visible = false;
              state.chestsOpened++;
              state.coins += 1200;
              spawnShockwave(ch.mesh.position, 0xfacc15, 5);
              updateHud();
              showToast(`📦 Opened Golden Chest (${state.chestsOpened}/12)! +1,200 Coins!`);
            }
          }
        });

        clues.forEach(cl => {
          if (!cl.found) {
            cl.mesh.rotation.y += dt * 2.4;
            if (player.root.position.distanceTo(cl.mesh.position) < 2.6) {
              cl.found = true;
              cl.mesh.visible = false;
              state.cluesFound++;
              state.coins += 1500;
              spawnShockwave(cl.mesh.position, 0x38bdf8, 5);
              updateHud();
              showToast(`🧩 Discovered Ancient Clue (${state.cluesFound}/3)! +1,500 Coins!`);
            }
          }
        });

        // Animate Wildlife, Fireflies, Beacon Beams, Shockwaves & Particles
        wildlife.forEach(w => {
          w.angle += dt * 0.45;
          if (w.type === 'eagle') {
            w.grp.position.x = w.homeX + Math.cos(w.angle) * 24;
            w.grp.position.z = w.homeZ + Math.sin(w.angle) * 24;
            w.grp.rotation.y = -w.angle;
            if (w.wingL && w.wingR) {
              w.wingL.rotation.z = Math.sin(t * 9 + w.phase) * 0.45;
              w.wingR.rotation.z = -Math.sin(t * 9 + w.phase) * 0.45;
            }
          } else if (w.type === 'dolphin') {
            w.grp.position.x = w.homeX + Math.cos(w.angle * 1.6) * 14;
            w.grp.position.z = w.homeZ + Math.sin(w.angle * 1.6) * 14;
            w.grp.position.y = -0.35 + Math.max(0, Math.sin(t * 3.5 + w.phase)) * 2.4;
            w.grp.rotation.y = -w.angle * 1.6;
          } else {
            w.grp.position.x = w.homeX + Math.cos(w.angle) * 9;
            w.grp.position.z = w.homeZ + Math.sin(w.angle) * 9;
            w.grp.position.y = getTerrainHeight(w.grp.position.x, w.grp.position.z);
            w.grp.rotation.y = -w.angle;
            if (w.legFL) {
              w.legFL.position.z = 0.52 + Math.sin(t * 8 + w.phase) * 0.14;
              w.legFR.position.z = 0.52 - Math.sin(t * 8 + w.phase) * 0.14;
            }
          }
        });

        ambientFireflies.forEach(ff => {
          ff.mesh.position.y = ff.baseY + Math.sin(t * 2.2 + ff.phase) * 0.9;
        });
        seaWaves.forEach(sw => {
          if (sw.isFoam) {
            sw.mesh.position.z += 0;
            if (sw.mesh.position.z > -165) sw.mesh.position.z = -680;
            sw.mesh.material.opacity = 0.35 + Math.abs(Math.sin(t * 2.2 + sw.phase)) * 0.45;
          } else {
            sw.mesh.position.y = sw.baseY + fxWaveH(sw.mesh.position.x, sw.mesh.position.z, t);
            sw.mesh.rotation.z = Math.sin(t * 2.5 + sw.phase) * 0.12;
          }
        });
        seaShips.forEach(sh => {
          if (sh.dead) {
            sh.sinkT += dt; sh.grp.position.y -= dt * (0.6 + sh.sinkT * 0.8); sh.grp.rotation.z += dt * 0.18;
            if (sh.sinkT > 7) sh.grp.visible = false;
            else if (Math.random() < 0.08) spawnDust(sh.grp.position.clone().add(new THREE.Vector3(0, sh.scale, 0)), 0x374151, 1);
            return;
          }
          sh.angle += sh.speed * dt;
          const prevX = sh.grp.position.x;
          const prevZ = sh.grp.position.z;
          const nx = sh.x + Math.cos(sh.angle) * sh.radX;
          const nz = sh.z + Math.sin(sh.angle) * sh.radZ;
          sh.grp.position.x = nx;
          sh.grp.position.z = nz;
          sh.grp.position.y = -0.35 + fxWaveH(nx, nz, t);
          sh.grp.rotation.y = Math.atan2(nx - prevX, nz - prevZ);
          sh.grp.rotation.z = Math.atan(fxSlope(nx, nz, t, Math.cos(sh.grp.rotation.y), -Math.sin(sh.grp.rotation.y)));
          if (state.vehicleType === 'boat' && state.sector === 0 && sh.kind !== 'yacht') {
            const pp = player.root.position;
            sh.fireCd -= dt;
            if (sh.fireCd <= 0 && Math.hypot(pp.x - nx, pp.z - nz) < 95) {
              sh.fireCd = 3.5 + Math.random() * 3;
              const o = sh.grp.position.clone().add(new THREE.Vector3(0, 2.2 * sh.scale, 0));
              const aim = pp.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(o).normalize();
              aim.x += (Math.random() - 0.5) * 0.05; aim.z += (Math.random() - 0.5) * 0.05; aim.normalize();
              spawnEnemyBullet(o, aim, 46, 6 + sh.scale * 2.5, 0xf97316); spawnDust(o, 0xfacc15, 3);
            }
          }
        });
        beaconBeams.forEach(b => { b.rotation.y += dt * 0.6; });

        shockwaves = shockwaves.filter(sw => {
          sw.age += dt;
          const p = sw.age / sw.maxAge;
          sw.mesh.scale.setScalar(1 + p * sw.maxScale);
          sw.mesh.material.opacity = 1 - p;
          if (p >= 1) {
            levelGroup.remove(sw.mesh);
            return false;
          }
          return true;
        });

        particles = particles.filter(pt => {
          pt.life -= dt;
          pt.mesh.position.addScaledVector(pt.vel, dt);
          pt.mesh.material.opacity = Math.max(0, pt.life * 2);
          if (pt.life <= 0) {
            levelGroup.remove(pt.mesh);
            return false;
          }
          return true;
        });

        // ========================================================
        // SPHERICAL CAMERA ORBIT + GROUND COLLISION GUARD
        // ========================================================
        const camDistances = [11.5, 19.5, 7.2];
        const camDist = state.vehicleType === 'mech' ? 16.5 : camDistances[state.camMode];
        const focusTarget = player.root.position.clone().add(new THREE.Vector3(0, state.vehicleType === 'mech' ? 3.8 : 1.55, 0));

        const horizR = Math.cos(camPitch) * camDist;
        const vertH = Math.sin(camPitch) * camDist;
        const desiredCam = new THREE.Vector3(
          focusTarget.x - Math.sin(camYaw) * horizR,
          focusTarget.y + vertH,
          focusTarget.z - Math.cos(camYaw) * horizR
        );

        // Ground-Collision Height Guard (Prevents underground clipping)
        const camTerrainY = getTerrainHeight(desiredCam.x, desiredCam.z);
        if (desiredCam.y < camTerrainY + 1.45) {
          desiredCam.y = camTerrainY + 1.45;
        }

        if (state.screenShake > 0) {
          state.screenShake = Math.max(0, state.screenShake - dt);
          desiredCam.x += (Math.random() - 0.5) * state.screenShake * 2.2;
          desiredCam.y += (Math.random() - 0.5) * state.screenShake * 2.2;
        }

        scopeUpdate(dt, t, desiredCam, focusTarget);

        const targetFov = SC.on
          ? scopeFov()
          : (state.sector === 2 && racingState.boostTimer > 0)
          ? 74
          : (state.vehicleType === 'mech' && state.mechFlying)
          ? 68
          : 58;
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov += (targetFov - camera.fov) * 10 * dt;
          camera.updateProjectionMatrix();
        }

        // FX: follow-camera sky/sun, following shadow frustum, planar water reflection
        skyDome.position.set(camera.position.x, 0, camera.position.z);
        fxSkyMat.uniforms.time.value = t; fxWaterMat.uniforms.time.value = t; fxWind.value = t;
        FXW.a = 0.6 + 0.5 * Math.sin(t * 0.03) + 0.2 * Math.sin(t * 0.11);
        FXW.s = Math.max(1.5, 5 + 2.5 * Math.sin(t * 0.07) + 1.5 * Math.sin(t * 0.31 + 1) + 2.5 * Math.max(0, Math.sin(t * 0.9 + Math.sin(t * 0.17) * 3)));
        FXW.x = Math.sin(FXW.a); FXW.z = -Math.cos(FXW.a);
        fxWindU.value.set(FXW.x, FXW.z, FXW.s / 6); fxWaterMat.uniforms.amp.value = fxAmp();
        if (fxWaterMesh) { fxWaterMesh.position.x = Math.round(camera.position.x / 5) * 5; fxWaterMesh.position.z = Math.round(camera.position.z / 5) * 5; }
        fxLeaves.visible = state.sector === 0 || state.sector === 1; fxLeaves.position.copy(player.root.position);
        if (fxLeaves.visible) {
          for (let i = 0; i < FXL; i++) {
            const k = i * 3, sp = FXW.s * (0.9 + fxH(i, 35) * 0.5);
            fxLeafPos[k] += (FXW.x * sp + Math.sin(t * 3 + i) * 0.8) * dt; fxLeafPos[k + 2] += (FXW.z * sp + Math.cos(t * 2.4 + i) * 0.8) * dt;
            fxLeafPos[k + 1] += Math.sin(t * 2 + i * 1.7) * 0.6 * dt;
            if (fxLeafPos[k] > 55) fxLeafPos[k] -= 110; else if (fxLeafPos[k] < -55) fxLeafPos[k] += 110;
            if (fxLeafPos[k + 2] > 55) fxLeafPos[k + 2] -= 110; else if (fxLeafPos[k + 2] < -55) fxLeafPos[k + 2] += 110;
          }
          fxLeafGeo.attributes.position.needsUpdate = true;
        }
        if (fxN % 20 === 0) fxWindPill.textContent = '💨 ' + FXW.s.toFixed(0) + ' m/s → ' + ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(Math.round(Math.atan2(FXW.x, -FXW.z) * 4 / Math.PI) + 8) % 8];
        sunDisc.position.copy(camera.position).addScaledVector(SUN_DIR, 380); sunHalo.position.copy(sunDisc.position);
        dirLight.position.copy(player.root.position).add(SUN_OFF); dirLight.target.position.copy(player.root.position);
        if ((fxN++ % 30) === 0) fxFlag();
        if (state.sector === 0 && fxWaterMesh && fxWaterMesh.parent) {
          try {
            camera.updateMatrixWorld();
            const wy = -0.35, cp = camera.position, f = new THREE.Vector3();
            camera.getWorldDirection(f);
            const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion); up.y *= -1;
            rcam.position.set(cp.x, 2 * wy - cp.y, cp.z); rcam.up.copy(up);
            rcam.lookAt(cp.x + f.x, 2 * wy - (cp.y + f.y), cp.z + f.z);
            rcam.projectionMatrix.copy(camera.projectionMatrix); rcam.updateMatrixWorld();
            fxWaterMat.uniforms.tMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)
              .multiply(rcam.projectionMatrix).multiply(rcam.matrixWorldInverse);
            fxWaterMesh.visible = false; renderer.shadowMap.autoUpdate = false;
            renderer.setRenderTarget(rRT); renderer.clear(); renderer.render(scene, rcam); renderer.setRenderTarget(null);
          } catch (e) { renderer.setRenderTarget(null); }
          fxWaterMesh.visible = true; renderer.shadowMap.autoUpdate = true;
        }
        renderer.render(scene, camera);

        // Project 3D-to-2D Floating Labels for Central Camp Hub Tycoon Pads & Collector
        if (state.sector === 0 && hubDefenseState.active) {
          const projectToScreen = (vec3) => {
            const v = vec3.clone().project(camera);
            return {
              x: (v.x * 0.5 + 0.5) * window.innerWidth,
              y: (-v.y * 0.5 + 0.5) * window.innerHeight,
              visible: v.z < 1.0
            };
          };

          if (hubDefenseState.collectorTag) {
            const sc = projectToScreen(hubDefenseState.collectorPos.clone().add(new THREE.Vector3(0, 1.35, 0)));
            const distCam = camera.position.distanceTo(hubDefenseState.collectorPos);
            if (sc.visible && distCam < 65) {
              hubDefenseState.collectorTag.style.display = 'block';
              hubDefenseState.collectorTag.style.left = `${sc.x}px`;
              hubDefenseState.collectorTag.style.top = `${sc.y}px`;
              hubDefenseState.collectorTag.innerHTML = `<div class="px-2 py-0.5 rounded-md bg-emerald-950/90 border border-emerald-400 shadow-lg"><div class="font-black text-[9px] text-emerald-300 leading-tight">COLLECT COINS</div><div class="text-[11px] font-black text-white">🪙 ${state.hubBankedCoins.toLocaleString()}</div></div>`;
            } else {
              hubDefenseState.collectorTag.style.display = 'none';
            }
          }

          hubDefenseState.pads.forEach(pad => {
            if (!pad.tagEl) return;
            const pos3 = new THREE.Vector3(pad.x, 1.25, pad.z);
            const sc = projectToScreen(pos3);
            const distCam = camera.position.distanceTo(pos3);
            if (sc.visible && distCam < 60) {
              pad.tagEl.style.display = 'block';
              pad.tagEl.style.left = `${sc.x}px`;
              pad.tagEl.style.top = `${sc.y}px`;
              pad.tagEl.style.opacity = distCam > 46 ? '0.6' : '1';
            } else {
              pad.tagEl.style.display = 'none';
            }
          });
        }
      }

      window.addEventListener('resize', () => {
        const w = window.innerWidth || 800;
        const h = window.innerHeight || 600;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h); drawScope();
      });

      drawScope();
      canvas.addEventListener('wheel', e => { if (SC.on) { e.preventDefault(); scopeStep(e.deltaY < 0 ? 1 : -1); } }, { passive: false });
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      canvas.addEventListener('pointerdown', e => { if (e.button === 2) toggleScope(); });
      window.addEventListener('keydown', e => { if (e.key.toLowerCase() === 'z' && SC.on) scopeStep(SC.zi >= SC.mags.length - 1 ? -9 : 1); });
      buildSector(0);
      animate();
    });
