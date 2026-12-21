(function () {
      var el = document.getElementById('studio-intro');
      window.__studioIntroEnded = !el;
      window.__studioIntroActive = !!el;
      if (!el) return;
      var done = false, timer = null;
      function end() {
        if (done) return; done = true;
        clearTimeout(timer);
        el.classList.add('si-out');
        setTimeout(function () {
          el.style.display = 'none';
          el.setAttribute('aria-hidden', 'true');
          window.__studioIntroEnded = true;
          window.__studioIntroActive = false;
          window.dispatchEvent(new Event('studio-intro-ended'));
        }, 820);
      }
      function skip() { end(); }
      el.addEventListener('pointerdown', skip, { once: true });
      window.addEventListener('keydown', skip, { once: true });
      timer = setTimeout(end, 4400);
      window.playStudioIntro = function () {
        window.__studioIntroEnded = false;
        window.__studioIntroActive = true;
        el.style.display = ''; el.classList.remove('si-out'); el.setAttribute('aria-hidden', 'false');
        el.querySelectorAll('*').forEach(function (n) {
          var a = getComputedStyle(n).animationName;
          if (a && a !== 'none') { n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; }
        });
        done = false;
        el.addEventListener('pointerdown', skip, { once: true });
        clearTimeout(timer); timer = setTimeout(end, 4400);
      };
    })();

window.addEventListener('error', function(ev) {
      const t = document.getElementById('toast');
      if (t) {
        t.textContent = '⚠️ ' + (ev.message || 'Runtime check');
        t.style.opacity = '1';
      }
    });

    window.addEventListener('DOMContentLoaded', function() {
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

      let menuReturnFocus = null;
      window.__gameMenuOpen = false;
      window.openGameDrawer = function(name) {
        if ((name === 'maps' || name === 'shops') && window.NUGGIE_STORY && !NUGGIE_STORY.canUseFeature(name)) {
          showToast(`🔒 ${NUGGIE_STORY.getFeatureLockReason(name)}`);
          return;
        }
        if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch (_) {} }
        if (window.stopFiring) window.stopFiring();
        const overlay = document.getElementById('game-menu-overlay');
        const drawer = document.getElementById(`${name}-drawer`);
        if (!overlay || !drawer) return;
        menuReturnFocus = document.activeElement;
        overlay.classList.add('open');
        overlay.setAttribute('aria-hidden', 'false');
        document.body.classList.add('game-menu-open');
        window.__gameMenuOpen = true;
        document.querySelectorAll('.game-drawer').forEach(item => { item.hidden = item !== drawer; });
        document.querySelectorAll('.menu-icon').forEach(button => {
          button.setAttribute('aria-expanded', String(button.getAttribute('aria-controls') === drawer.id));
        });
        const closeButton = drawer.querySelector('.drawer-close');
        if (closeButton) closeButton.focus();
      };
      window.closeGameDrawer = function() {
        const overlay = document.getElementById('game-menu-overlay');
        if (!overlay || !overlay.classList.contains('open')) return;
        overlay.classList.remove('open');
        overlay.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('game-menu-open');
        window.__gameMenuOpen = false;
        document.querySelectorAll('.menu-icon').forEach(button => button.setAttribute('aria-expanded', 'false'));
        document.querySelectorAll('.game-drawer').forEach(drawer => { drawer.hidden = true; });
        if (menuReturnFocus && menuReturnFocus.focus) menuReturnFocus.focus();
        if (window.updateControlsUi) window.updateControlsUi();
      };
      window.addEventListener('keydown', event => {
        if (event.key === 'Escape' && window.__gameMenuOpen) {
          event.preventDefault();
          closeGameDrawer();
        }
      });

      // Fast standard Three.js geometries (removed high-poly SoftBox/Sphere override for silky 60 FPS!)
      const canvas = document.getElementById('game-canvas');
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.setSize(window.innerWidth || 800, window.innerHeight || 600);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.physicallyCorrectLights = false;
      const BASE_EXPOSURE = 1.15;
      let exposureNudge = 1;
      function applyExposure(rel) { renderer.toneMappingExposure = BASE_EXPOSURE * (rel === undefined ? 1 : rel) * exposureNudge; }
      applyExposure(1);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b1528);
      scene.fog = new THREE.FogExp2(0x7389ad, 0.0016);

      const camera = new THREE.PerspectiveCamera(58, (window.innerWidth || 800) / (window.innerHeight || 600), 0.1, 950);

      // ========================================================
      // NEXT-GEN RENDER PIPELINE: HDR composer -> bloom -> SMAA -> filmic sRGB
      // ========================================================
      const GFX = { mode: 'perf' };
      const POST_OK = !!(THREE.EffectComposer && THREE.RenderPass && THREE.UnrealBloomPass && THREE.SMAAPass && THREE.ShaderPass && THREE.GammaCorrectionShader);
      let composer = null, bloomPass = null, smaaPass = null, gammaPass = null;
      const BLOOM_CFG = { ultra: { strength: 0.62, radius: 0.45, threshold: 0.86 }, perf: { strength: 0.34, radius: 0.3, threshold: 0.92 } };

      function buildPost() {
        composer = null; bloomPass = null; smaaPass = null; gammaPass = null;
        // In 60FPS mode, skip heavy multi-pass Bloom+SMAA composer for direct high-speed WebGL rendering!
        if (!POST_OK || GFX.mode !== 'ultra') { GFX.postOK = false; return; }
        try {
          const cfg = BLOOM_CFG[GFX.mode] || BLOOM_CFG.ultra;
          const pr = renderer.getPixelRatio();
          const w = Math.max(2, Math.floor((window.innerWidth || 800) * pr));
          const h = Math.max(2, Math.floor((window.innerHeight || 600) * pr));
          composer = new THREE.EffectComposer(renderer);
          composer.addPass(new THREE.RenderPass(scene, camera));
          bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), cfg.strength, cfg.radius, cfg.threshold);
          composer.addPass(bloomPass);
          if (GFX.mode === 'ultra') { smaaPass = new THREE.SMAAPass(w, h); composer.addPass(smaaPass); }
          gammaPass = new THREE.ShaderPass(THREE.GammaCorrectionShader);
          gammaPass.renderToScreen = true;
          composer.addPass(gammaPass);
          composer.setSize(w, h);
          GFX.postOK = true;
        } catch (err) {
          console.warn('post-processing disabled:', err);
          composer = null; bloomPass = null; smaaPass = null; gammaPass = null; GFX.postOK = false;
        }
      }
      function resizePost() {
        if (!composer) return;
        const pr = renderer.getPixelRatio();
        const w = Math.max(2, Math.floor((window.innerWidth || 800) * pr));
        const h = Math.max(2, Math.floor((window.innerHeight || 600) * pr));
        composer.setSize(w, h);
      }
      buildPost();

      // ===== FX: sky, reflective water, scope =====
      const SUN_DIR = new THREE.Vector3(180, 210, -240).normalize();
      const fxSkyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide, fog: false, depthWrite: false,
        uniforms: { sun: { value: SUN_DIR }, time: { value: 0 }, cHor: { value: new THREE.Vector3(.45,.54,.68) }, cMid: { value: new THREE.Vector3(.16,.28,.52) }, cZen: { value: new THREE.Vector3(.04,.07,.2) }, gCol: { value: new THREE.Vector3(1,.55,.2) }, gCore: { value: new THREE.Vector3(1,.8,.5) }, gAmt: { value: 1 }, clLit: { value: new THREE.Vector3(1,.72,.45) }, clShade: { value: new THREE.Vector3(.55,.5,.6) }, moon: { value: new THREE.Vector3(0,-1,0) }, night: { value: 0 }, belt: { value: 0 } },
        vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 vD; uniform vec3 sun,cHor,cMid,cZen,gCol,gCore,clLit,clShade,moon; uniform float time,gAmt,night,belt;
          float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
          float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
          float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
          void main(){
            vec3 d=normalize(vD); float y=max(d.y,0.);
            vec3 c=mix(cHor,cMid,pow(smoothstep(0.,.35,y),.7));
            c=mix(c,cZen,smoothstep(.3,.95,y));
            float s=max(dot(d,sun),0.);
            vec2 sh=normalize(sun.xz+1e-4); float opp=max(dot(normalize(d.xz+1e-4),-sh),0.);
            c+=vec3(.9,.45,.6)*belt*pow(opp,3.)*pow(1.-y,6.)*.35;
            c+=gCol*pow(s,6.)*.55*gAmt+gCore*pow(s,64.)*.8*gAmt;
            float m=max(dot(d,moon),0.);
            c+=vec3(.55,.68,1.)*(pow(m,40.)*.35+pow(m,600.)*1.5)*night;
            float band=exp(-pow(dot(d,normalize(vec3(.35,.78,.52)))*3.2,2.));
            c+=night*smoothstep(0.,.15,d.y)*band*(.06+.2*fbm(d.xz/(y+.4)*5.))*vec3(.5,.55,.95);
            vec2 uv=d.xz/(y+.18)*1.4+vec2(time*.004,0.);
            float cl=smoothstep(.5,.78,fbm(uv))*smoothstep(0.,.12,d.y);
            c=mix(c,mix(clShade,clLit,clamp(pow(s,2.)+.15+m*m*night*.6,0.,1.)),cl*.8);
            // authored in display space -> convert to linear radiance for the sRGB pipeline
            gl_FragColor=vec4(pow(max(c,0.),vec3(2.2)),1.);
          }`
      });
      try {
        // Simple gradient sky for reflections (the live sky shader divides by ~0 below the horizon -> NaN -> black scene)
        const envScene = new THREE.Scene();
        const eg = new THREE.SphereGeometry(50, 32, 16), ep = eg.attributes.position, ec = [];
        const hor = new THREE.Color(0.78, 0.84, 0.92), zen = new THREE.Color(0.22, 0.4, 0.78), gnd = new THREE.Color(0.28, 0.3, 0.3), tmp = new THREE.Color();
        for (let i = 0; i < ep.count; i++) {
          const y = ep.getY(i) / 50;
          if (y >= 0) tmp.copy(hor).lerp(zen, Math.pow(y, 0.6)); else tmp.copy(hor).lerp(gnd, Math.min(1, Math.pow(-y, 0.5) * 1.5));
          ec.push(tmp.r, tmp.g, tmp.b);
        }
        eg.setAttribute('color', new THREE.Float32BufferAttribute(ec, 3));
        envScene.add(new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
        const sunBlob = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.0, 1.5) }));
        sunBlob.position.copy(SUN_DIR).multiplyScalar(40); envScene.add(sunBlob);
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(envScene, 0.04, 0.1, 400).texture;
        pmrem.dispose();
      } catch (e) { console.warn('environment map skipped', e); }
      const rRT = new THREE.WebGLRenderTarget(768, 768);
      const rcam = new THREE.PerspectiveCamera();
      const fxWaterMat = new THREE.ShaderMaterial({
        transparent: true, fog: true,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
          tRefl: { value: rRT.texture }, tMat: { value: new THREE.Matrix4() }, time: { value: 0 }, sun: { value: SUN_DIR }, amp: { value: 0.3 }, lDir: { value: SUN_DIR.clone() }, lCol: { value: new THREE.Vector3(1,.82,.55) }, wBase: { value: new THREE.Vector3(.03,.2,.33) }, wL: { value: 1 },
          uHor: { value: new THREE.Vector3(.45,.54,.68) }, uZen: { value: new THREE.Vector3(.04,.07,.2) }
        }]),
        vertexShader: `#include <fog_pars_vertex>
          uniform mat4 tMat; uniform float time, amp; varying float vH; varying vec4 vUv; varying vec3 vW;
          void main(){ vec4 wp=modelMatrix*vec4(position,1.); wp.y+=amp*(sin(wp.x*.09+wp.z*.05+time*.5)+.6*sin(-wp.x*.05+wp.z*.11+time*.35+2.)+.35*sin(wp.x*.21-wp.z*.17+time*.8+1.)); vH=wp.y; vW=wp.xyz; vUv=tMat*wp;
            vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: `uniform sampler2D tRefl; uniform float time, amp, wL; uniform vec3 sun,lDir,lCol,wBase,uHor,uZen; varying float vH; varying vec4 vUv; varying vec3 vW;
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
            // Fresnel sky reflection: grazing angles mirror the sky dome instead of the flat mirror pass
            vec3 wbL=pow(max(wBase,0.),vec3(2.2)); vec3 lcL=pow(max(lCol,0.),vec3(2.2));
            vec3 skyR=pow(max(mix(uHor,uZen,pow(clamp(reflect(-V,N).y,0.,1.),.55)),0.),vec3(2.2));
            vec3 reflMix=mix(refl,skyR,clamp(.18+.55*pow(1.-max(dot(N,V),0.),3.),0.,.8));
            vec3 c=mix(wbL,reflMix,clamp(fr*1.22+.1,0.,1.));
            vec3 Hh=normalize(lDir+V);
            float ndh=max(dot(N,Hh),0.);
            c+=lcL*pow(ndh,380.)*2.4;
            // sun glitter sparkles riding the wave normals
            float spark=fract(sin(dot(floor(vW.xz*4.1+time*.6),vec2(12.9898,78.233)))*43758.5453);
            c+=lcL*pow(ndh,2200.)*smoothstep(.55,1.,spark)*4.0;
            // crest foam that thickens toward the shoreline chop
            float f1=smoothstep(.56,1.,(vH+amp*1.15)/(amp*2.0+.001));
            float foamN=.5+.5*sin(vW.x*2.3+time*1.5)*sin(vW.z*2.1-time);
            float fm=f1*(.3+.7*foamN)*(.55+.45*smoothstep(60.,260.,dist));
            c=mix(c,pow(vec3(.93,.96,1.)*wL,vec3(2.2)),fm*.62);
            gl_FragColor=vec4(c,.94);
            #include <fog_fragment>
          }`
      });
      fxWaterMat.uniforms.tRefl.value = rRT.texture;   // merge() cloned it; bind the real RT texture
      let fxWaterMesh = null, fxN = 0;
      const fxWind = { value: 0 };
      const fxSwayers = [];
      const fxSS = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
      const fxMix = (a, b, u) => a + (b - a) * u;
      const TREAD = { L: 3.4, R: 0.52, N: 34 };
      TREAD.AP = Math.PI * TREAD.R; TREAD.P = 2 * TREAD.L + 2 * TREAD.AP;
      function treadPose(s) {
        const { L, R, AP } = TREAD;
        if (s < L) return [0.62 + R, -L / 2 + s, 0];
        s -= L; if (s < AP) { const p = s / R; return [0.62 + R * Math.cos(p), L / 2 + R * Math.sin(p), p]; }
        s -= AP; if (s < L) return [0.62 - R, L / 2 - s, Math.PI];
        s -= L; const p = Math.PI + s / R; return [0.62 + R * Math.cos(p), -L / 2 + R * Math.sin(p), p];
      }
      const fxWindU = { value: new THREE.Vector3(1, 0, 1) };
      const FXW = { a: 0.6, s: 5, x: 0.56, z: -0.83 };
      let fxWas = false, fxRip = 0;
      const fxAmp = () => 0.015;
      function fxWaveH(x, z, t) {
        return fxAmp() * (Math.sin(x * 0.09 + z * 0.05 + t * 0.5) + 0.6 * Math.sin(-x * 0.05 + z * 0.11 + t * 0.35 + 2) + 0.35 * Math.sin(x * 0.21 - z * 0.17 + t * 0.8 + 1));
      }
      const fxSlope = (x, z, t, dx, dz) => (fxWaveH(x + dx * 1.5, z + dz * 1.5, t) - fxWaveH(x - dx * 1.5, z - dz * 1.5, t)) / 3;
      const fxWindPill = document.createElement('span'); fxWindPill.className = 'pill';
      document.getElementById('settings-tools').appendChild(fxWindPill);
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
      function fxSway(mat, amt, fade, leaf) {
        mat.onBeforeCompile = sh => {
          sh.uniforms.uT = fxWind; sh.uniforms.uW = fxWindU;
          sh.vertexShader = 'uniform float uT; uniform vec3 uW;\n' + sh.vertexShader.replace('#include <begin_vertex>',
            `vec3 transformed = vec3(position);
             float ph = instanceMatrix[3].x*.31 + instanceMatrix[3].z*.23;
             float bend = ${amt.toFixed(3)} * max(position.y, 0.);
             float gu = uW.z*(.6+.4*sin(uT*.8+ph*.5)); transformed.x += (uW.x*(.55+.45*sin(uT*1.6+ph))*bend*2. + sin(uT*3.7+ph*1.7)*bend*.35)*gu;
             transformed.z += (uW.y*(.55+.45*sin(uT*1.6+ph))*bend*2. + cos(uT*1.3+ph*1.2)*bend*.5)*gu;
             ${leaf ? 'float lf=smoothstep(2.4,4.,position.y)*(.5+uW.z); transformed.x += sin(position.x*3.+position.y*2.+uT*5.+ph)*.08*lf; transformed.z += cos(position.z*3.+position.y*2.+uT*4.3+ph)*.08*lf;' : ''}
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
      async function fxBuildVegetation(group, buildVersion) {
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
          const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }); fxSway(mat, 0.03, false, true);
          const im = new THREE.InstancedMesh(g, mat, maxN); im.userData.n = 0; im.frustumCulled = false; group.add(im); return im;
        });
        const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: false });
        const rocks = new THREE.InstancedMesh(ico(1, 2), rockMat, 420); rocks.userData.n = 0; rocks.frustumCulled = false; group.add(rocks);
        const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); fxSway(grassMat, 0.34, true);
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
          if ((i & 1023) === 1023) {
            await yieldToBrowser();
            if (buildVersion !== sectorBuildVersion) return false;
          }
        }
        [...meshes, rocks, grass].forEach(im => { im.count = im.userData.n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });
        return true;
      }
      function yieldToBrowser() {
        return new Promise(resolve => setTimeout(resolve, 0));
      }
      async function fxBuildTerrainGeometry(buildVersion) {
        const segments = 520, side = segments + 1, count = side * side;
        const step = 900 / segments, positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3), uvs = new Float32Array(count * 2);
        const indices = new Uint32Array(segments * segments * 6);
        const col = new THREE.Color(), sandColor = new THREE.Color(0xd8c79a);
        const seaColor = new THREE.Color(0x0b3b57), grassColor = new THREE.Color(0x4d9a3a);
        let index = 0;
        for (let iy = 0; iy <= segments; iy++) {
          const z = iy * step - 450;
          for (let ix = 0; ix <= segments; ix++) {
            const x = ix * step - 450, y = getTerrainHeight(x, z), vertex = iy * side + ix;
            const p = vertex * 3, uv = vertex * 2;
            positions[p] = x; positions[p + 1] = y; positions[p + 2] = z;
            uvs[uv] = ix / segments; uvs[uv + 1] = 1 - iy / segments;

            if (y < -0.25) col.copy(sandColor).lerp(seaColor, Math.min(1, -y / 3.2));
            else if (Math.hypot(x + 155, z - 155) < 62) col.setHex(0x334155);
            else if (Math.hypot(x + 150, z + 115) < 64) col.setHex(0xe0f2fe);
            else if (Math.hypot(x, z - 175) < 60) col.setHex(0xd97706);
            else if (y > 22) col.setHex(0xf8fafc);
            else if (y > 10) col.setHex(0x64748b);
            else col.setHex(0x16a34a).lerp(grassColor, 0.5 + 0.5 * Math.sin(x * 0.11) * Math.cos(z * 0.13));
            const nz = 0.92 + 0.16 * Math.abs(Math.sin(x * 0.37 + z * 0.21) * Math.cos(z * 0.43));
            colors[p] = col.r * nz; colors[p + 1] = col.g * nz; colors[p + 2] = col.b * nz;
          }
          if (iy < segments) {
            for (let ix = 0; ix < segments; ix++) {
              const a = ix + iy * side, b = a + side, c = b + 1, d = a + 1;
              indices[index++] = a; indices[index++] = b; indices[index++] = d;
              indices[index++] = b; indices[index++] = c; indices[index++] = d;
            }
          }
          if (iy > 0 && (iy & 15) === 0) {
            await yieldToBrowser();
            if (buildVersion !== sectorBuildVersion) return null;
          }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geo.setIndex(new THREE.BufferAttribute(indices, 1));
        geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 640);
        return await fxComputeVertexNormals(geo, buildVersion) ? geo : null;
      }
      async function fxComputeVertexNormals(geo, buildVersion) {
        const positions = geo.attributes.position.array, indices = geo.index.array;
        const normals = new Float32Array(positions.length);
        geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        for (let i = 0; i < indices.length; i += 3) {
          const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
          const cbx = positions[c] - positions[b], cby = positions[c + 1] - positions[b + 1], cbz = positions[c + 2] - positions[b + 2];
          const abx = positions[a] - positions[b], aby = positions[a + 1] - positions[b + 1], abz = positions[a + 2] - positions[b + 2];
          const nx = cby * abz - cbz * aby, ny = cbz * abx - cbx * abz, nz = cbx * aby - cby * abx;
          normals[a] += nx; normals[a + 1] += ny; normals[a + 2] += nz;
          normals[b] += nx; normals[b + 1] += ny; normals[b + 2] += nz;
          normals[c] += nx; normals[c + 1] += ny; normals[c + 2] += nz;
          if (i > 0 && i % 24576 === 0) {
            await yieldToBrowser();
            if (buildVersion !== sectorBuildVersion) return false;
          }
        }
        for (let i = 0; i < normals.length; i += 3) {
          const length = Math.sqrt(normals[i] * normals[i] + normals[i + 1] * normals[i + 1] + normals[i + 2] * normals[i + 2]) || 1;
          normals[i] /= length; normals[i + 1] /= length; normals[i + 2] /= length;
          if (i > 0 && i % 24576 === 0) {
            await yieldToBrowser();
            if (buildVersion !== sectorBuildVersion) return false;
          }
        }
        geo.attributes.normal.needsUpdate = true;
        return true;
      }
      async function fxShadeTerrain(geo, buildVersion) {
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
          if (i > 0 && (i & 8191) === 0) {
            await yieldToBrowser();
            if (buildVersion !== sectorBuildVersion) return false;
          }
        }
        ca.needsUpdate = true;
        return true;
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
        const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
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
      const camVel = new THREE.Vector3(), camTo = new THREE.Vector3();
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
        if (SC.on) {
          camera.position.lerp(SC.eye, Math.min(1, 20 * dt));
          camVel.set(0, 0, 0);
        } else {
          // spring-damped follow: weighty but never laggy
          camTo.copy(desiredCam).sub(camera.position);
          if (camTo.lengthSq() > 64) { camera.position.copy(desiredCam); camVel.set(0, 0, 0); }
          else {
            camVel.addScaledVector(camTo, 150 * dt);
            camVel.multiplyScalar(Math.max(0, 1 - 19 * dt));
            if (camVel.lengthSq() > 2500) camVel.setLength(50);
            camera.position.addScaledVector(camVel, dt);
          }
        }
        camera.lookAt(focus.clone().lerp(SC.eye.clone().addScaledVector(SC.dir, 60), SC.blend));
        if (state.shakeTrauma > 0) camera.rotateZ(Math.sin(t * 53) * state.shakeTrauma * 0.05);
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
      const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x334155, 0.65);
      scene.add(hemiLight);
      const dirLight = new THREE.DirectionalLight(0xffedd5, 1.15);
      dirLight.position.set(110, 160, -90);
      const SUN_OFF = dirLight.position.clone();
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.set(1024, 1024);
      Object.assign(dirLight.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 20, far: 340 });
      dirLight.shadow.camera.updateProjectionMatrix();
      dirLight.shadow.bias = -0.00035; dirLight.shadow.normalBias = 0.035; dirLight.shadow.radius = 2.2;
      scene.add(dirLight.target);
      scene.add(dirLight);
      const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.6);
      rimLight.position.set(-100, 80, 110);
      const rimLight2 = new THREE.DirectionalLight(0xf472b6, 0.28);
      rimLight2.position.set(120, 55, -60);
      const bounceLight = new THREE.DirectionalLight(0xffffff, 0.14);
      bounceLight.position.set(40, -60, 120);
      scene.add(rimLight, rimLight2, bounceLight);
      // fill/rim accents fade out at night so the moonlight mood is preserved
      GFX.rim2 = 0.28; GFX.dayK = 1;
      function applyFillLights(dayK) {
        GFX.dayK = Math.max(0, Math.min(1, dayK === undefined ? 1 : dayK));
        rimLight2.intensity = GFX.rim2 * (0.18 + 0.82 * GFX.dayK);
        bounceLight.intensity = 0.14 * (0.16 + 0.84 * GFX.dayK);
      }
      applyFillLights(1);

      // ===== QUALITY SWITCH: PS5 Ultra (full post) / 60FPS (light post, smaller shadows) =====
      function setGraphicsMode(mode) {
        GFX.mode = mode === 'perf' ? 'perf' : 'ultra';
        const ultra = GFX.mode === 'ultra';
        const pr = ultra ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
        renderer.setPixelRatio(pr);
        renderer.setSize(window.innerWidth || 800, window.innerHeight || 600);
        const sm = ultra ? 2048 : 1024;
        if (dirLight.shadow.mapSize.x !== sm) {
          dirLight.shadow.mapSize.set(sm, sm);
          if (dirLight.shadow.map) { dirLight.shadow.map.dispose(); dirLight.shadow.map = null; }
        }
        GFX.rim2 = ultra ? 0.28 : 0.2;
        applyFillLights(GFX.dayK);
        buildPost();
        resizePost();
        const btn = document.getElementById('btn-gfx');
        if (btn) {
          btn.textContent = ultra ? '🎮 Graphics: PS5 Ultra' : '🎮 Graphics: 60FPS';
          btn.style.borderColor = ultra ? '#a855f7' : '#22c55e';
          btn.style.color = ultra ? '#e9d5ff' : '#bbf7d0';
        }
        if (typeof camera !== 'undefined') { camera.aspect = (window.innerWidth || 800) / (window.innerHeight || 600); camera.updateProjectionMatrix(); }
      }
      window.setGraphicsMode = setGraphicsMode;
      window.cycleGraphics = () => setGraphicsMode(GFX.mode === 'ultra' ? 'perf' : 'ultra');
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

      // ===== DAY / NIGHT CYCLE: sunrise > day > sunset > moonlit night (1 day = state.hubDayLength s) =====
      { const m = starField.material; m.transparent = true; m.fog = false; m.sizeAttenuation = false; m.size = 1.7; m.depthWrite = false; }
      const moonDir = new THREE.Vector3(0, -1, 0);
      const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(15, 24, 24), new THREE.MeshBasicMaterial({ map: (function () { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#eef2ff'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 28; i++) { g.fillStyle = 'rgba(110,125,165,' + (0.1 + Math.random() * 0.22) + ')'; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 13, 0, 6.283); g.fill(); } return new THREE.CanvasTexture(c); })(), fog: false, transparent: true }));
      const moonHalo = new THREE.Mesh(new THREE.SphereGeometry(34, 20, 20), new THREE.MeshBasicMaterial({ color: 0x8fa8ff, transparent: true, opacity: 0, fog: false, depthWrite: false }));
      moonDisc.visible = moonHalo.visible = false; scene.add(moonDisc, moonHalo);
      const lantern = new THREE.PointLight(0xffb066, 0, 34, 1.5); scene.add(lantern);
      // fireflies
      const FF = 90, ffP = new Float32Array(FF * 3), ffC = new Float32Array(FF * 3), ffS = [];
      for (let i = 0; i < FF; i++) ffS.push([Math.random() * 80, 0.5 + Math.random() * 4.5, Math.random() * 80, Math.random() * 6.283]);
      const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute('position', new THREE.BufferAttribute(ffP, 3)); ffGeo.setAttribute('color', new THREE.BufferAttribute(ffC, 3));
      const ffPts = new THREE.Points(ffGeo, new THREE.PointsMaterial({ size: 3.6, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      ffPts.frustumCulled = false; ffPts.visible = false; scene.add(ffPts);
      // shooting stars
      const ssGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const ssLine = new THREE.Line(ssGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, fog: false }));
      ssLine.frustumCulled = false; scene.add(ssLine);
      const ssV = new THREE.Vector3(), ssP = new THREE.Vector3(); let ssT = 6 + Math.random() * 8, ssA = 0;
      // live environment reflections (metal armor, tank) follow the sky
      const dnPm = new THREE.PMREMGenerator(renderer);
      // ===== LIVE REFLECTION PROBE =====
      // An equirect sky is painted on a canvas straight from the sky-shader uniforms (horizon / mid / zenith
      // colours, sun + moon direction, night amount) and fed to PMREMGenerator, so metal armour, glass and
      // water reflect the same sky the player sees - no NaN sampling below the horizon.
      const dnEnvCv = document.createElement('canvas'); dnEnvCv.width = 512; dnEnvCv.height = 256;
      const dnEnvCtx = dnEnvCv.getContext('2d');
      const dnEnvTex = new THREE.CanvasTexture(dnEnvCv);
      dnEnvTex.mapping = THREE.EquirectangularReflectionMapping;
      dnEnvTex.encoding = THREE.sRGBEncoding;
      let dnEnvRT = null;
      const dnCss = (c, a) => 'rgba(' + Math.round(Math.min(1, Math.max(0, c[0])) * 255) + ',' + Math.round(Math.min(1, Math.max(0, c[1])) * 255) + ',' + Math.round(Math.min(1, Math.max(0, c[2])) * 255) + ',' + a + ')';
      const dnMix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      function dnEnvBuild(hor, zen, gnd, dir, col) {
        try {
          const u = fxSkyMat.uniforms, W = 512, H = 256, g = dnEnvCtx;
          const Hc = u.cHor.value, Mc = u.cMid.value, Zc = u.cZen.value, gC = gnd || [.22, .24, .26];
          const sky = g.createLinearGradient(0, 0, 0, H / 2);
          sky.addColorStop(0, dnCss([Zc.x, Zc.y, Zc.z], 1));
          sky.addColorStop(0.55, dnCss(dnMix3([Zc.x, Zc.y, Zc.z], [Mc.x, Mc.y, Mc.z], 0.55), 1));
          sky.addColorStop(1, dnCss([Hc.x, Hc.y, Hc.z], 1));
          g.fillStyle = sky; g.fillRect(0, 0, W, H / 2);
          const gr = g.createLinearGradient(0, H / 2, 0, H);
          gr.addColorStop(0, dnCss([Hc.x, Hc.y, Hc.z], 1));
          gr.addColorStop(0.35, dnCss(dnMix3([Hc.x, Hc.y, Hc.z], gC, 0.72), 1));
          gr.addColorStop(1, dnCss(gC, 1));
          g.fillStyle = gr; g.fillRect(0, H / 2, W, H / 2);
          const d = dir || SUN_DIR;
          const az = Math.atan2(d.x, -d.z), el = Math.asin(Math.max(-1, Math.min(1, d.y)));
          const su = (0.5 + az / (Math.PI * 2)) * W, sv = (0.5 - el / Math.PI) * H;
          const cc = [col && col[0] || 1, col && col[1] || 1, col && col[2] || 1];
          const glow = g.createRadialGradient(su, sv, 0, su, sv, W * 0.22);
          glow.addColorStop(0, 'rgba(255,255,255,1)');
          glow.addColorStop(0.12, dnCss(cc, 0.95));
          glow.addColorStop(0.45, dnCss([cc[0] * 0.6, cc[1] * 0.6, cc[2] * 0.6], 0.34));
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = glow; g.fillRect(0, 0, W, H);
          if (u.night.value > 0.05) {
            const mm = u.moon.value;
            const maz = Math.atan2(mm.x, -mm.z), mel = Math.asin(Math.max(-1, Math.min(1, mm.y)));
            const mu = (0.5 + maz / (Math.PI * 2)) * W, mv = (0.5 - mel / Math.PI) * H;
            const mg = g.createRadialGradient(mu, mv, 0, mu, mv, W * 0.1);
            mg.addColorStop(0, 'rgba(255,255,255,' + Math.min(1, u.night.value) + ')');
            mg.addColorStop(0.3, 'rgba(190,210,255,' + 0.5 * u.night.value + ')');
            mg.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = mg; g.fillRect(0, 0, W, H);
          }
          dnEnvTex.needsUpdate = true;
          const rt = dnPm.fromEquirectangular(dnEnvTex);
          scene.environment = rt.texture;
          if (dnEnvRT) dnEnvRT.dispose();
          dnEnvRT = rt;
        } catch (err) { console.warn('env update skipped', err); }
      }
      const dnPill = document.createElement('span'); dnPill.className = 'pill'; dnPill.style.display = 'none';
      document.getElementById('settings-tools').appendChild(dnPill);
      // keyframes by sun elevation: [e, horizon, mid, zenith, hemiSky, hemiGround, hemiI, exposure, fog, stars, sunGlow]
      const DN = [
        [-0.30, [.03,.05,.12], [.015,.03,.09], [.005,.01,.04], [.22,.30,.62], [.04,.05,.10], .42, 1.15, .0021, 1, 0],
        [-0.10, [.34,.20,.38], [.10,.09,.26], [.02,.03,.10], [.50,.38,.62], [.12,.10,.18], .50, 1.20, .0024, .5, .5],
        [-0.01, [1,.42,.24], [.46,.26,.46], [.08,.11,.30], [1,.62,.50], [.30,.20,.22], .62, 1.35, .0030, 0, 1.5],
        [0.12, [1,.70,.42], [.50,.55,.78], [.15,.30,.62], [1,.82,.66], [.35,.30,.28], .85, 1.35, .0022, 0, 1.1],
        [0.40, [.66,.79,.93], [.24,.46,.84], [.08,.20,.56], [.73,.90,.99], [.20,.25,.33], .95, 1.25, .0016, 0, .6],
        [1.05, [.62,.77,.93], [.20,.42,.82], [.06,.16,.50], [.73,.90,.99], [.20,.25,.33], .95, 1.25, .0016, 0, .5]
      ].map(k => ({ e: k[0], v: [].concat(k[1], k[2], k[3], k[4], k[5], k.slice(6)) }));
      const DN_MSG = { dawn: '🌅 Sunrise — a new day begins', day: '☀️ Full daylight', dusk: '🌇 Sunset over the northern sea', night: '🌙 Night falls — stars & fireflies come out' };
      const dnV = new Array(20), mxv = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
      let dnOn = false, dnPhase = '', dnEnvE = 99, dnEnvT = 0, dnPillN = 0;
      function dnInterp(e) { let i = 0; while (i < DN.length - 2 && e > DN[i + 1].e) i++; const a = DN[i], b = DN[i + 1], u = fxSS(a.e, b.e, e); for (let j = 0; j < 20; j++) dnV[j] = a.v[j] + (b.v[j] - a.v[j]) * u; return dnV; }

      function dnTick(dt, t) {
        dnOn = true; const SS = fxSS;
        const f = (state.hubDayTime / state.hubDayLength) % 1, th = f * 6.2832, e = Math.sin(th) * 0.9 + 0.15;
        const hx = Math.cos(th) * 0.8 + 0.36, hz = Math.cos(th) * 0.6 - 0.48, hl = Math.hypot(hx, hz) || 1;
        const ey = Math.max(-1, Math.min(1, e)), hr = Math.sqrt(1 - ey * ey);
        SUN_DIR.set(hx / hl * hr, ey, hz / hl * hr); moonDir.copy(SUN_DIR).negate();
        const v = dnInterp(e), u = fxSkyMat.uniforms; FX_weather(dt, t, v);
        // sky
        u.cHor.value.set(v[0], v[1], v[2]); u.cMid.value.set(v[3], v[4], v[5]); u.cZen.value.set(v[6], v[7], v[8]);
        const hi = SS(0.05, 0.5, e);
        u.gCol.value.set(1, 0.55 + 0.25 * hi, 0.2 + 0.35 * hi); u.gCore.value.set(1, 0.8 + 0.12 * hi, 0.5 + 0.25 * hi);
        u.gAmt.value = v[19]; u.night.value = v[18]; u.belt.value = SS(-0.14, -0.04, e) * (1 - SS(0, 0.12, e)); u.moon.value.copy(moonDir);
        const wDay = SS(0.02, 0.4, e), wNight = 1 - SS(-0.2, 0, e);
        const lit = mxv(mxv([1, .6, .38], [1, .97, .93], wDay), [.3, .36, .55], wNight), shd = mxv(mxv([.62, .36, .5], [.62, .7, .84], wDay), [.06, .08, .16], wNight);
        u.clLit.value.set(lit[0], lit[1], lit[2]); u.clShade.value.set(shd[0], shd[1], shd[2]);
        // sun / moon / key light
        const sunI = SS(-0.04, 0.22, e) * 1.2, moonK = 1 - SS(-0.3, -0.06, e), useSun = e > -0.06, sunK = SS(-0.06, 0.04, e);
        const sc = mxv([1, .45, .2], [1, .94, .85], SS(0.02, 0.5, e)), L = useSun ? SUN_DIR : moonDir;
        SUN_OFF.set(L.x, Math.max(L.y, 0.18), L.z).normalize().multiplyScalar(215);
        dirLight.intensity = (useSun ? sunI : moonK * 0.36) * (1 - .7 * fxStorm) + fxFlash * 1.2;
        if (useSun) dirLight.color.setRGB(sc[0], sc[1], sc[2]); else dirLight.color.setRGB(.55, .68, 1);
        hemiLight.color.setRGB(v[9], v[10], v[11]); hemiLight.groundColor.setRGB(v[12], v[13], v[14]); hemiLight.intensity = v[15] + fxFlash * 2.5;
        rimLight.color.setRGB(v[0] * .6 + .1, v[1] * .6 + .2, v[2] * .6 + .35); rimLight.intensity = 0.14 + 0.32 * SS(-0.1, 0.3, e);
        applyFillLights(SS(-0.08, 0.32, e));
        // sRGB output lifts deep shadows, so the moonlit keyframes are exposure-compensated to stay moody
        applyExposure((v[16] / 1.25) * (0.55 + 0.45 * SS(-0.12, 0.05, e)));
        if (scene.fog) { scene.fog.color.setRGB(v[0] * .85 + v[3] * .15, v[1] * .85 + v[4] * .15, v[2] * .85 + v[5] * .15); scene.fog.density = v[17]; }
        if (scene.background && scene.background.isColor) scene.background.setRGB(v[0], v[1], v[2]);
        const big = 1 - SS(0, 0.4, e), dc = mxv([1, .3, .08], [1, .95, .7], 1 - big);
        sunDisc.visible = sunHalo.visible = e > -0.14 && fxStorm < 0.6;
        sunDisc.material.color.setRGB(dc[0], dc[1], dc[2]); sunDisc.scale.setScalar(1 + 0.9 * big);
        sunHalo.material.color.setRGB(1, 0.3 + 0.45 * (1 - big), 0.1 + 0.2 * (1 - big)); sunHalo.material.opacity = 0.18 + 0.3 * big; sunHalo.scale.setScalar(1 + 0.9 * big);
        const mv = v[18], mon = moonDir.y > -0.1 && mv > 0.02;
        moonDisc.visible = moonHalo.visible = mon;
        if (mon) { moonDisc.position.copy(camera.position).addScaledVector(moonDir, 380); moonHalo.position.copy(moonDisc.position); moonDisc.material.opacity = Math.min(1, mv * 1.6); moonHalo.material.opacity = 0.2 * mv; }
        starField.material.opacity = mv;
        // water
        const wu = fxWaterMat.uniforms, wb = mxv([.008, .025, .06], [.03, .2, .33], SS(-0.15, 0.25, e));
        wu.wBase.value.set(wb[0], wb[1], wb[2]); wu.wL.value = 0.15 + 0.85 * SS(-0.15, 0.25, e);
        wu.uHor.value.set(v[0], v[1], v[2]); wu.uZen.value.set(v[6], v[7], v[8]);
        wu.lDir.value.copy(L); if (wu.lDir.value.y < 0.03) wu.lDir.value.y = 0.03; wu.lDir.value.normalize();
        if (useSun) wu.lCol.value.set(sc[0] * sunK, sc[1] * sunK * .85, sc[2] * sunK * .7); else wu.lCol.value.set(.55 * moonK, .7 * moonK, 1.05 * moonK);
        // reflections on armor/metal
        const ec = Math.max(-0.3, Math.min(0.45, e)), now = performance.now();
        if (Math.abs(ec - dnEnvE) > 0.03 && now - dnEnvT > 900) {
          dnEnvE = ec; dnEnvT = now;
          dnEnvBuild([v[0] + .04, v[1] + .04, v[2] + .04], [v[6] * .4 + v[3] * .6, v[7] * .4 + v[4] * .6, v[8] * .4 + v[5] * .6], [v[12] * .9 + v[0] * .15, v[13] * .9 + v[1] * .15, v[14] * .9 + v[2] * .15], L,
            useSun ? [sc[0] * 2.5 * sunK, sc[1] * 2.1 * sunK, sc[2] * 1.7 * sunK] : [1.0 * moonK, 1.3 * moonK, 2.1 * moonK]);
        }
        // night magic: warm lantern around the player + fireflies + shooting stars
        const nk = 1 - SS(-0.14, 0.02, e), pr = player.root.position;
        lantern.position.set(pr.x, pr.y + 3.2, pr.z); lantern.intensity = 2.3 * nk * (0.94 + 0.06 * Math.sin(t * 9 + Math.sin(t * 3)));
        ffPts.visible = true; // fireflies at night, drifting golden dust motes by day
        if (ffPts.visible) {
          for (let i = 0; i < FF; i++) {
            const s = ffS[i], dx = ((s[0] - pr.x) % 80 + 120) % 80 - 40, dz = ((s[2] - pr.z) % 80 + 120) % 80 - 40;
            ffP[i * 3] = pr.x + dx + Math.sin(t * 0.6 + s[3]) * 2.2; ffP[i * 3 + 1] = pr.y + s[1] + Math.sin(t * 0.9 + s[3] * 1.7) * 0.8; ffP[i * 3 + 2] = pr.z + dz + Math.cos(t * 0.5 + s[3]) * 2.2;
            const b = Math.pow(Math.max(0, Math.sin(t * 1.7 + s[3] * 5)), 2) * nk + (1 - nk) * 0.3 * (1 - fxStorm); ffC[i * 3] = b * (.75 + .25 * (1 - nk)); ffC[i * 3 + 1] = b * (1 - .1 * (1 - nk)); ffC[i * 3 + 2] = b * (.3 + .3 * (1 - nk));
          }
          ffGeo.attributes.position.needsUpdate = true; ffGeo.attributes.color.needsUpdate = true;
        }
        if (mv > 0.7) {
          ssT -= dt;
          if (ssT <= 0 && ssA <= 0) {
            ssA = 1; const a = Math.random() * 6.283, el = 0.35 + Math.random() * 0.45, c = Math.cos(el);
            ssP.set(Math.cos(a) * c, Math.sin(el), Math.sin(a) * c).multiplyScalar(400).add(camera.position);
            ssV.set(-Math.sin(a), -0.35, Math.cos(a)).normalize().multiplyScalar(300);
          }
        }
        if (ssA > 0) {
          ssA -= dt * 1.1; ssP.addScaledVector(ssV, dt);
          const tail = ssV.clone().normalize().multiplyScalar(-55).add(ssP);
          ssGeo.attributes.position.setXYZ(0, ssP.x, ssP.y, ssP.z); ssGeo.attributes.position.setXYZ(1, tail.x, tail.y, tail.z); ssGeo.attributes.position.needsUpdate = true;
          ssLine.material.opacity = Math.max(0, ssA);
          if (ssA <= 0) ssT = 7 + Math.random() * 14;
        }
        // HUD clock + phase toasts
        const ph = e < -0.08 ? 'night' : e < 0.2 ? (Math.cos(th) > 0 ? 'dawn' : 'dusk') : 'day';
        if (ph !== dnPhase) { if (dnPhase) showToast(DN_MSG[ph]); dnPhase = ph; }
        if ((dnPillN++ % 12) === 0) {
          const h24 = (6 + f * 24) % 24, hh = Math.floor(h24), mm = Math.floor((h24 - hh) * 60);
          dnPill.style.display = ''; dnPill.textContent = (ph === 'night' ? '🌙' : ph === 'dusk' ? '🌇' : ph === 'dawn' ? '🌅' : '☀️') + ' ' + (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
        }
      }
      function dnReset() { // leaving the hub world: restore the original look for the other sectors
        dnPhase = ''; dnEnvE = 99; FX_stormOff();
        SUN_DIR.set(180, 210, -240).normalize(); SUN_OFF.set(110, 160, -90);
        const u = fxSkyMat.uniforms; u.cHor.value.set(.45, .54, .68); u.cMid.value.set(.16, .28, .52); u.cZen.value.set(.04, .07, .2); u.gCol.value.set(1, .55, .2); u.gCore.value.set(1, .8, .5); u.gAmt.value = 1; u.clLit.value.set(1, .72, .45); u.clShade.value.set(.55, .5, .6); u.night.value = 0; u.belt.value = 0;
        const wu = fxWaterMat.uniforms; wu.lDir.value.copy(SUN_DIR); wu.lCol.value.set(1, .82, .55); wu.wBase.value.set(.03, .2, .33); wu.wL.value = 1;
        wu.uHor.value.set(.45, .54, .68); wu.uZen.value.set(.04, .07, .2);
        hemiLight.color.setHex(0xbae6fd); hemiLight.groundColor.setHex(0x334155); dirLight.color.setHex(0xffedd5); rimLight.color.setHex(0x38bdf8);
        applyExposure(1); lantern.intensity = 0; ffPts.visible = false; ssLine.material.opacity = 0; ssA = 0;
        moonDisc.visible = moonHalo.visible = false; starField.material.opacity = 1; dnPill.style.display = 'none';
        GFX.rim2 = GFX.mode === 'ultra' ? 0.28 : 0.2; applyFillLights(1);
        sunDisc.material.color.setHex(0xfef08a); sunDisc.scale.setScalar(1); sunHalo.material.color.setHex(0xf59e0b); sunHalo.material.opacity = 0.28; sunHalo.scale.setScalar(1);
        dnEnvBuild([.78, .84, .92], [.22, .4, .78], [.28, .3, .3], SUN_DIR, [2.5, 2, 1.5]);
      }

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
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      // ========================================================
      // PROCEDURAL ARMOR TEXTURES (camo, panel lines, hazard paint, markings)
      // ========================================================
      const _armorTexCache = new Map();
      function makeArmorTexture(baseHex, pattern, accentHex, seed) {
        const key = baseHex + '|' + pattern + '|' + accentHex + '|' + seed;
        const cached = _armorTexCache.get(key);
        if (cached) return cached;
        let sd = ((seed + 1) * 1103515245 + 12345) % 2147483647;
        const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483647; return sd / 2147483647; };
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const ctx = c.getContext('2d');
        const base = new THREE.Color(baseHex);
        const hsl = { h: 0, s: 0, l: 0 };
        base.getHSL(hsl);
        const tone = (mul, satMul) => {
          const col = new THREE.Color();
          col.setHSL(hsl.h, Math.max(0, Math.min(1, hsl.s * (satMul === undefined ? 1 : satMul))), Math.max(0.04, Math.min(0.96, hsl.l * mul)));
          return '#' + col.getHexString();
        };
        const accent = '#' + new THREE.Color(accentHex).getHexString();
        ctx.fillStyle = tone(1, 1);
        ctx.fillRect(0, 0, 256, 256);

        const blobs = (palette, count, minR, maxR, jagged) => {
          for (let i = 0; i < count; i++) {
            ctx.fillStyle = palette[i % palette.length];
            ctx.beginPath();
            const cx = rnd() * 256, cy = rnd() * 256, r = minR + rnd() * (maxR - minR);
            for (let a = 0; a <= 9; a++) {
              const ang = a / 9 * Math.PI * 2;
              const rr = r * (jagged ? 0.5 + rnd() * 0.9 : 1);
              const px = cx + Math.cos(ang) * rr, py = cy + Math.sin(ang) * rr;
              if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
          }
        };

        if (pattern === 'camo') {
          blobs([tone(0.62), tone(1.24, 0.85), tone(0.4, 1.15)], 24, 14, 46, true);
        } else if (pattern === 'digital') {
          const palette = [tone(0.55), tone(0.78), tone(1.22, 0.8), tone(0.34)];
          for (let i = 0; i < 460; i++) {
            const s = 6 + Math.floor(rnd() * 3) * 6;
            ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
            ctx.fillRect(Math.floor(rnd() * 256 / 6) * 6, Math.floor(rnd() * 256 / 6) * 6, s, s);
          }
        } else if (pattern === 'splinter') {
          const palette = [tone(1.35, 0.5), tone(0.45), tone(0.72), tone(1.1, 0.7)];
          for (let i = 0; i < 22; i++) {
            ctx.fillStyle = palette[i % palette.length];
            ctx.beginPath();
            const x = rnd() * 256, y = rnd() * 256, w = 22 + rnd() * 60, h = 22 + rnd() * 60;
            ctx.moveTo(x, y);
            ctx.lineTo(x + w, y + h * 0.2);
            ctx.lineTo(x + w * 0.75, y + h);
            ctx.lineTo(x + w * 0.15, y + h * 0.8);
            ctx.closePath();
            ctx.fill();
          }
        } else if (pattern === 'dune') {
          for (let i = 0; i < 260; i++) {
            ctx.fillStyle = i % 3 ? tone(0.9, 0.9) : tone(1.16, 0.75);
            ctx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 9, 1 + rnd() * 3);
          }
        } else if (pattern === 'hazard') {
          ctx.save();
          ctx.globalAlpha = 0.92;
          ctx.translate(128, 128);
          ctx.rotate(-Math.PI / 4);
          for (let i = -14; i < 14; i++) {
            ctx.fillStyle = i % 2 ? accent : '#12151b';
            ctx.fillRect(i * 26, -180, 13, 360);
          }
          ctx.restore();
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = tone(0.9);
          ctx.fillRect(0, 0, 256, 256);
          ctx.globalAlpha = 1;
        } else if (pattern === 'hex') {
          ctx.strokeStyle = accent;
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 1.6;
          const hr = 17;
          for (let row = 0; row < 10; row++) {
            for (let col = 0; col < 9; col++) {
              const cx = col * hr * 1.75 + (row % 2 ? hr * 0.87 : 0), cy = row * hr * 1.5;
              ctx.beginPath();
              for (let a = 0; a < 6; a++) {
                const ang = a / 6 * Math.PI * 2 + Math.PI / 6;
                const px = cx + Math.cos(ang) * hr, py = cy + Math.sin(ang) * hr;
                if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
              }
              ctx.closePath();
              ctx.stroke();
            }
          }
          ctx.globalAlpha = 1;
        } else if (pattern === 'mech') {
          // White/colored armor plates: soft tonal shifts + a bold unit stripe.
          for (let i = 0; i < 9; i++) {
            ctx.fillStyle = tone(0.9 + rnd() * 0.18, 0.9);
            ctx.fillRect(Math.floor(rnd() * 4) * 64, Math.floor(rnd() * 4) * 64, 64, 64);
          }
          ctx.fillStyle = accent;
          ctx.globalAlpha = 0.85;
          ctx.fillRect(20, 150, 216, 12);
          ctx.globalAlpha = 1;
        }

        // Panel seams, rivets, weathering and edge chipping are shared by every pattern.
        ctx.strokeStyle = 'rgba(8,12,18,0.45)';
        ctx.lineWidth = 2;
        const seamY = pattern === 'mech' ? [0, 64, 128, 192, 256] : [0, 96, 192, 256];
        seamY.forEach(y => { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); });
        [64, 176].forEach(x => { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); });
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        for (let y = 0; y < 256; y += 24) {
          for (let x = 6; x < 256; x += 26) {
            if (rnd() > 0.45) ctx.fillRect(x, y + 4, 2.2, 2.2);
          }
        }
        for (let i = 0; i < 26; i++) {
          ctx.strokeStyle = 'rgba(10,14,20,' + (0.05 + rnd() * 0.12) + ')';
          ctx.lineWidth = 1 + rnd() * 2;
          const x = rnd() * 256, y = rnd() * 256, len = 8 + rnd() * 40;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 5, y + len); ctx.stroke();
        }
        for (let i = 0; i < 40; i++) {
          ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + rnd() * 0.12) + ')';
          ctx.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 2);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 4;
        tex.encoding = THREE.sRGBEncoding;
        _armorTexCache.set(key, tex);
        return tex;
      }

      // ========================================================
      // PBR SURFACE LIBRARY: procedural bump + roughness maps
      // (armor plate, nuggie breading, terrain grain, glossy kart livery)
      // ========================================================
      const _surfCache = new Map();
      const _cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
      function _tex(c, srgb) {
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 4;
        if (srgb) t.encoding = THREE.sRGBEncoding;
        return t;
      }
      function makeSurfaceSet(kind, seed) {
        const key = kind + '|' + (seed || 0);
        const cached = _surfCache.get(key);
        if (cached) return cached;
        let sd = Math.abs(((seed || 1) * 2654435761) % 2147483647) || 1;
        const rnd = () => { sd = (sd * 48271) % 2147483647; return sd / 2147483647; };
        const out = {};
        const N = kind === 'breading' ? 128 : 256;
        const bumpC = _cv(N, N), bc = bumpC.getContext('2d');
        const roughC = _cv(N, N), rc = roughC.getContext('2d');

        if (kind === 'armor') {
          bc.fillStyle = '#808080'; bc.fillRect(0, 0, N, N);
          for (let i = 0; i < 900; i++) {
            const y = rnd() * N, len = 8 + rnd() * 60;
            bc.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
            bc.lineWidth = 0.6 + rnd() * 1.2;
            bc.beginPath(); bc.moveTo(rnd() * N, y); bc.lineTo(rnd() * N + len, y + (rnd() - 0.5) * 2); bc.stroke();
          }
          rc.fillStyle = '#6b6b6b'; rc.fillRect(0, 0, N, N);
          for (let i = 0; i < 26; i++) {
            rc.fillStyle = 'rgba(30,30,30,' + (0.12 + rnd() * 0.2) + ')';
            rc.beginPath(); rc.ellipse(rnd() * N, rnd() * N, 10 + rnd() * 40, 6 + rnd() * 24, rnd() * 3, 0, 6.283); rc.fill();
          }
          for (let i = 0; i < 18; i++) {
            rc.fillStyle = 'rgba(215,215,215,' + (0.1 + rnd() * 0.22) + ')';
            rc.beginPath(); rc.ellipse(rnd() * N, rnd() * N, 8 + rnd() * 34, 5 + rnd() * 18, rnd() * 3, 0, 6.283); rc.fill();
          }
          // panel seams + rivets bite into both maps
          [0, N / 2].forEach(y => {
            bc.fillStyle = 'rgba(20,20,20,0.85)'; bc.fillRect(0, y - 1.5, N, 3);
            bc.fillStyle = 'rgba(240,240,240,0.5)'; bc.fillRect(0, y + 1.5, N, 1);
            rc.fillStyle = 'rgba(200,200,200,0.7)'; rc.fillRect(0, y - 2, N, 4);
          });
          [N / 4, N * 3 / 4].forEach(x => {
            bc.fillStyle = 'rgba(20,20,20,0.7)'; bc.fillRect(x - 1.5, 0, 3, N);
            rc.fillStyle = 'rgba(195,195,195,0.55)'; rc.fillRect(x - 2, 0, 4, N);
          });
          for (let y = 8; y < N; y += 16) {
            for (let x = 8; x < N; x += 16) {
              if (rnd() > 0.55) continue;
              bc.fillStyle = 'rgba(255,255,255,0.35)'; bc.beginPath(); bc.arc(x, y, 1.6, 0, 6.283); bc.fill();
              bc.fillStyle = 'rgba(0,0,0,0.4)'; bc.beginPath(); bc.arc(x + 0.8, y + 0.9, 1.6, 0, 6.283); bc.fill();
              rc.fillStyle = 'rgba(240,240,240,0.5)'; rc.beginPath(); rc.arc(x, y, 2.2, 0, 6.283); rc.fill();
            }
          }
        } else if (kind === 'breading') {
          bc.fillStyle = '#7a7a7a'; bc.fillRect(0, 0, N, N);
          rc.fillStyle = '#8f8f8f'; rc.fillRect(0, 0, N, N);
          for (let i = 0; i < 620; i++) {
            const x = rnd() * N, y = rnd() * N, r = 1.6 + rnd() * 4.6;
            const g = 150 + rnd() * 105;
            const grd = bc.createRadialGradient(x, y, 0.4, x, y, r);
            grd.addColorStop(0, 'rgba(' + g + ',' + g + ',' + g + ',0.98)');
            grd.addColorStop(0.65, 'rgba(120,120,120,0.85)');
            grd.addColorStop(1, 'rgba(40,40,40,0.35)');
            bc.fillStyle = grd; bc.beginPath(); bc.arc(x, y, r, 0, 6.283); bc.fill();
            const rv = 95 + rnd() * 120;
            rc.fillStyle = 'rgba(' + rv + ',' + rv + ',' + rv + ',0.55)';
            rc.beginPath(); rc.arc(x, y, r * 0.9, 0, 6.283); rc.fill();
            bc.fillStyle = 'rgba(255,255,255,0.35)';
            bc.beginPath(); bc.arc(x - r * 0.28, y - r * 0.3, r * 0.28, 0, 6.283); bc.fill();
          }
          for (let i = 0; i < 40; i++) {
            bc.fillStyle = 'rgba(20,20,20,0.22)';
            bc.beginPath(); bc.arc(rnd() * N, rnd() * N, 3 + rnd() * 7, 0, 6.283); bc.fill();
          }
        } else if (kind === 'terrain') {
          // near-neutral grain so it multiplies over the biome vertex colours without recolouring them
          const mapC = _cv(N, N), mc = mapC.getContext('2d');
          mc.fillStyle = '#f2f2f2'; mc.fillRect(0, 0, N, N);
          for (let i = 0; i < 2600; i++) {
            const g = 176 + Math.floor(rnd() * 79);
            mc.fillStyle = 'rgba(' + g + ',' + (g + 3) + ',' + (g - 5) + ',' + (0.1 + rnd() * 0.28) + ')';
            const x = rnd() * N, y = rnd() * N;
            mc.beginPath(); mc.ellipse(x, y, 1 + rnd() * 4, 0.7 + rnd() * 2.4, rnd() * 3, 0, 6.283); mc.fill();
          }
          for (let i = 0; i < 260; i++) {
            mc.strokeStyle = 'rgba(255,255,255,' + (0.06 + rnd() * 0.14) + ')';
            mc.lineWidth = 0.8;
            mc.beginPath(); const x = rnd() * N, y = rnd() * N;
            mc.moveTo(x, y); mc.lineTo(x + (rnd() - 0.5) * 7, y - 3 - rnd() * 6); mc.stroke();
          }
          bc.fillStyle = '#808080'; bc.fillRect(0, 0, N, N);
          for (let i = 0; i < 2400; i++) {
            const g = 60 + Math.floor(rnd() * 170);
            bc.fillStyle = 'rgba(' + g + ',' + g + ',' + g + ',' + (0.2 + rnd() * 0.5) + ')';
            bc.beginPath(); bc.arc(rnd() * N, rnd() * N, 1 + rnd() * 3.4, 0, 6.283); bc.fill();
          }
          rc.fillStyle = '#e6e6e6'; rc.fillRect(0, 0, N, N);
          for (let i = 0; i < 300; i++) {
            const g = 190 + Math.floor(rnd() * 60);
            rc.fillStyle = 'rgba(' + g + ',' + g + ',' + g + ',0.5)';
            rc.beginPath(); rc.ellipse(rnd() * N, rnd() * N, 6 + rnd() * 30, 4 + rnd() * 18, rnd() * 3, 0, 6.283); rc.fill();
          }
          out.map = _tex(mapC, true); out.map.repeat.set(120, 120);
        } else { // kart livery: carbon weave + twin racing stripes
          const mapC = _cv(N, N), mc = mapC.getContext('2d');
          mc.fillStyle = '#f2f2f2'; mc.fillRect(0, 0, N, N);
          mc.save(); mc.translate(N / 2, N / 2); mc.rotate(-0.42);
          mc.fillStyle = '#ffffff'; mc.fillRect(-N, -46, N * 2, 92);
          mc.fillStyle = '#d8d8d8'; mc.fillRect(-N, -46, N * 2, 10);
          mc.fillRect(-N, 36, N * 2, 10);
          mc.restore();
          for (let i = 0; i < 90; i++) {
            mc.fillStyle = 'rgba(120,120,120,' + (0.05 + rnd() * 0.1) + ')';
            mc.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 20, 1 + rnd() * 2);
          }
          bc.fillStyle = '#808080'; bc.fillRect(0, 0, N, N);
          for (let y = 0; y < N; y += 4) {
            for (let x = 0; x < N; x += 4) {
              bc.fillStyle = ((x + y) / 4) % 2 ? 'rgba(210,210,210,0.55)' : 'rgba(55,55,55,0.55)';
              bc.fillRect(x, y, 3.2, 3.2);
            }
          }
          for (let i = 0; i < 6; i++) {
            bc.fillStyle = 'rgba(20,20,20,0.7)';
            bc.fillRect(0, i * N / 6, N, 2);
          }
          rc.fillStyle = '#4a4a4a'; rc.fillRect(0, 0, N, N);
          for (let i = 0; i < 40; i++) {
            rc.fillStyle = 'rgba(150,150,150,' + (0.1 + rnd() * 0.2) + ')';
            rc.beginPath(); rc.ellipse(rnd() * N, rnd() * N, 8 + rnd() * 40, 4 + rnd() * 16, rnd() * 3, 0, 6.283); rc.fill();
          }
          out.map = _tex(mapC, true); out.map.repeat.set(2, 2);
        }
        out.bumpMap = _tex(bumpC, false);
        out.roughnessMap = _tex(roughC, false);
        out.bumpMap.wrapS = out.bumpMap.wrapT = THREE.RepeatWrapping;
        out.roughnessMap.wrapS = out.roughnessMap.wrapT = THREE.RepeatWrapping;
        _surfCache.set(key, out);
        return out;
      }

      const _decalCache = new Map();
      function makeDecalTexture(text, hex) {
        const key = text + '|' + hex;
        const cached = _decalCache.get(key);
        if (cached) return cached;
        const c = document.createElement('canvas');
        c.width = 256; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, 256, 128);
        ctx.fillStyle = hex;
        ctx.font = 'bold 86px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 128, 66);
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        _decalCache.set(key, tex);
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

      // Game Catalog Data — loaded cleanly from modular js/data.js
      const {
        SECTOR_NAMES, TERRAIN_38_LIST, NUGGIE_SKINS, NUGGIE_DRIP, EMOTE_LIST,
        GUN_MODELS, MELEE_MODELS, MOD_MODELS, TANK_MODELS, MECH_MODELS,
        TANK_STYLES, MECH_STYLES, BOAT_MODELS, CINEMA_ACTS
      } = window.NUGGIE_DATA;
      let cinemaActIdx = 0;

      // Global Player & World State
      const state = {
        sector: 0,
        activeTerrainIdx: 0,
        coins: 500,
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
        hubDayLength: 600, // 1 full day = 10 minutes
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
        const bodySurf = makeSurfaceSet('breading', (isEnemy ? 41 : 17) + (skinCfg.body & 0xff));
        const bodyMat = new THREE.MeshStandardMaterial({
          color: isEnemy ? 0xef4444 : skinCfg.body,
          map: bodyTex,
          bumpMap: bodySurf.bumpMap, bumpScale: 0.022,
          roughnessMap: bodySurf.roughnessMap,
          roughness: 1.0,
          metalness: skinCfg.metal || 0.15,
          envMapIntensity: 0.85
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
        const theme = gun.theme || 'plasma';
        const gunMat = new THREE.MeshStandardMaterial({ color: gun.color, metalness: 0.78, roughness: 0.22 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.88, roughness: 0.28 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.18 });
        const glowMat = new THREE.MeshStandardMaterial({ color: gun.color, emissive: gun.color, emissiveIntensity: 1.45, metalness: 0.28, roughness: 0.16 });
        const blackGlow = new THREE.MeshStandardMaterial({ color: 0x0b1220, emissive: gun.color, emissiveIntensity: 0.28, metalness: 0.7, roughness: 0.25 });
        const add = (geo, mat, x, y, z, sx=1, sy=1, sz=1, rz=0) => {
          const m = new THREE.Mesh(geo, mat);
          m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.z = rz;
          charObj.gunMesh.add(m); return m;
        };
        const box = (mat,x,y,z,sx,sy,sz,rz=0) => add(new THREE.BoxGeometry(1,1,1),mat,x,y,z,sx,sy,sz,rz);
        const cyl = (mat,x,y,z,r1,r2,len,segments=12) => {
          const m = add(new THREE.CylinderGeometry(r1,r2,len,segments),mat,x,y,z);
          m.rotation.x = Math.PI/2; return m;
        };

        // A layered receiver gives every weapon a readable, finished silhouette.
        const isLong = gun.archetype === 'sniper' || theme === 'rail' || theme === 'barrett';
        const isHeavy = gun.archetype === 'heavy';
        const bodyLen = isLong ? 0.92 : isHeavy ? 0.82 : 0.68;
        box(darkMat,0,0.015,0.22,0.29,0.23,bodyLen);
        box(gunMat,0,0.065,0.22,0.25,0.17,bodyLen*0.82);
        box(trimMat,0,0.154,0.18,0.25,0.035,bodyLen*0.78);
        // Raised top rail and segmented side armor.
        box(darkMat,0,0.19,0.22,0.12,0.055,bodyLen*0.88);
        for (let k=0;k<5;k++) box(trimMat,0,0.224,0.22-bodyLen*0.38+k*bodyLen*0.19,0.075,0.018,0.065);
        for (const side of [-1,1]) {
          box(darkMat,side*0.151,0.025,0.2,0.035,0.13,bodyLen*0.65);
          box(glowMat,side*0.174,0.035,0.2,0.012,0.045,bodyLen*0.38);
          for(let k=0;k<3;k++) add(new THREE.SphereGeometry(0.018,8,6),trimMat,side*0.18,0.09,0.02+k*0.13);
        }
        // Grip, trigger guard, stock and barrel.
        box(darkMat,0,-0.145,0.035,0.15,0.29,0.17,0.12);
        box(gunMat,0,-0.285,0.07,0.17,0.045,0.18);
        const triggerGuard = new THREE.Mesh(new THREE.TorusGeometry(0.105,0.018,6,16,Math.PI),trimMat);
        triggerGuard.position.set(0,-0.105,0.16); triggerGuard.rotation.x=Math.PI/2; charObj.gunMesh.add(triggerGuard);
        box(darkMat,0,0.015,-0.28,0.24,0.16,0.25);
        box(gunMat,0,0.075,-0.34,0.27,0.055,0.2);
        const barrelLen = isLong ? 1.12 : isHeavy ? 0.78 : 0.58;
        const barrelRadius = isHeavy ? 0.095 : theme==='rail'||theme==='barrett' ? 0.048 : 0.065;
        cyl(darkMat,0,0.055,0.52+barrelLen*0.43,barrelRadius,barrelRadius*1.12,barrelLen,16);
        cyl(trimMat,0,0.055,0.55+barrelLen*0.88,barrelRadius*1.35,barrelRadius*1.35,0.075,16);
        cyl(darkMat,0,0.055,0.59+barrelLen*0.91,barrelRadius*0.86,barrelRadius*0.86,0.10,16);
        // Muzzle crown and small sight.
        const muzzleRing = add(new THREE.TorusGeometry(barrelRadius*1.15,0.018,6,16),glowMat,0,0.055,0.6+barrelLen*0.91);
        muzzleRing.rotation.x=Math.PI/2;
        box(darkMat,0,0.23,0.48,0.11,0.09,0.16);
        add(new THREE.BoxGeometry(0.045,0.035,0.09),glowMat,0,0.285,0.48);

        // Each manufacturer has its own signature silhouette and ornamentation.
        if (theme === 'gold') {
          box(trimMat,0,0.12,0.22,0.31,0.045,0.42);
          add(new THREE.OctahedronGeometry(0.13,1),glowMat,0,0.16,0.22,1,1,0.75);
          for(let j=0;j<3;j++) add(new THREE.CylinderGeometry(0.045,0.045,0.025,12),trimMat,0.19,0.09,0.02+j*0.13).rotation.x=Math.PI/2;
          add(new THREE.TorusGeometry(0.14,0.022,7,20),glowMat,0,0.08,0.83).rotation.x=Math.PI/2;
        } else if (theme === 'barrett' || theme === 'rail') {
          box(darkMat,0,0.255,0.12,0.13,0.11,0.46);
          cyl(trimMat,0,0.29,0.2,0.055,0.055,0.42,12);
          cyl(glowMat,0,0.29,0.2,0.027,0.027,0.43,12);
          for(let j=0;j<4;j++) box(glowMat,0,0.13,0.52+j*0.13,0.018,0.09,0.055);
          if(theme==='rail') {
            box(glowMat,0,0.19,0.48,0.07,0.07,0.78);
            add(new THREE.TorusGeometry(0.105,0.025,6,16),glowMat,0,0.06,0.34).rotation.x=Math.PI/2;
          }
        } else if (theme === 'plasma' || theme === 'solar' || theme === 'nova') {
          add(new THREE.SphereGeometry(theme==='nova'?0.19:0.145,16,12),glowMat,0,0.12,0.23,1.05,0.9,1.35);
          add(new THREE.TorusGeometry(0.19,0.025,8,24),trimMat,0,0.12,0.23).rotation.x=Math.PI/2;
          for(let j=0;j<4;j++) {
            const fin=box(gunMat,0,0.05,0.38+j*0.12,0.34,0.035,0.045);
            fin.rotation.z=(j%2?1:-1)*0.08;
          }
          if(theme==='solar') add(new THREE.ConeGeometry(0.11,0.28,8),glowMat,0,0.06,1.08);
          if(theme==='nova') for(let j=0;j<4;j++) {
            const a=j*Math.PI/2;
            add(new THREE.ConeGeometry(0.055,0.28,6),glowMat,Math.cos(a)*0.18,0.13,0.22+Math.sin(a)*0.18,1,1,1,a);
          }
        } else if (theme === 'fire') {
          box(gunMat,0,0.13,0.2,0.34,0.2,0.45);
          for(let j=0;j<3;j++) {
            const flame=add(new THREE.ConeGeometry(0.085,0.34,7),glowMat,(j-1)*0.105,0.08,0.88,1,1,1);
            flame.rotation.x=Math.PI/2; flame.rotation.z=(j-1)*0.18;
          }
          add(new THREE.SphereGeometry(0.12,10,8),glowMat,0,0.12,0.37,1.2,1,1.2);
          for(let j=0;j<3;j++) box(trimMat,(j-1)*0.11,0.18,0.02,0.045,0.035,0.22);
        } else if (theme === 'valkyrie') {
          for(const side of [-1,1]) {
            const wing=add(new THREE.ConeGeometry(0.13,0.52,5),glowMat,side*0.2,0.12,0.25);
            wing.rotation.z=side*-0.95; wing.rotation.x=Math.PI/2;
            box(trimMat,side*0.19,0.08,0.42,0.055,0.06,0.48,side*0.2);
          }
          add(new THREE.OctahedronGeometry(0.12,1),glowMat,0,0.17,0.25);
          // twin muzzle ports
          for(const side of [-1,1]) cyl(glowMat,side*0.085,0.055,1.02,0.055,0.055,0.12,10);
        } else if (theme === 'electric') {
          for(let j=0;j<3;j++) {
            const coil=add(new THREE.TorusGeometry(0.105,0.025,7,18),glowMat,0,0.12,0.02+j*0.22);
            coil.rotation.x=Math.PI/2;
          }
          add(new THREE.IcosahedronGeometry(0.12,1),glowMat,0,0.12,0.34);
            for(const side of [-1,1]) {
            const prong=add(new THREE.ConeGeometry(0.045,0.25,5),trimMat,side*0.18,0.12,0.5);
            prong.rotation.z=side*-0.7;
          }
        } else if (theme === 'ice') {
          add(new THREE.OctahedronGeometry(0.17,1),glowMat,0,0.14,0.22,1,1.2,1);
          for(const side of [-1,1]) {
            const shard=add(new THREE.ConeGeometry(0.075,0.42,5),glowMat,side*0.15,0.12,0.44);
            shard.rotation.x=Math.PI/2; shard.rotation.z=side*0.24;
          }
          for(let j=0;j<3;j++) box(trimMat,0,0.18,0.03+j*0.13,0.27,0.025,0.035);
        }
        // Distinct weapon-class accents: heavy guns get a reinforced housing; SMGs get a compact magazine.
        if(isHeavy) {
          box(darkMat,0,-0.13,0.33,0.31,0.25,0.32);
          for(const side of [-1,1]) {
            cyl(trimMat,side*0.19,0.02,0.32,0.055,0.055,0.3,10);
            box(glowMat,side*0.19,0.1,0.32,0.035,0.04,0.23);
          }
        } else if(gun.archetype==='smg') {
          box(darkMat,0,-0.23,0.27,0.13,0.25,0.2);
          box(gunMat,0,-0.34,0.27,0.17,0.035,0.18);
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
        const _bs = makeSurfaceSet('breading', 17 + (sk.body & 0xff));
        charObj.bodyMat.bumpMap = _bs.bumpMap; charObj.bodyMat.roughnessMap = _bs.roughnessMap;
        charObj.bodyMat.metalness = sk.metal || 0.15;
        charObj.bodyMat.roughness = sk.rough !== undefined ? sk.rough : 0.62;
        if (charObj.bodyMat.emissive) {
          charObj.bodyMat.emissive.setHex(sk.glow || 0x000000);
          charObj.bodyMat.emissiveIntensity = sk.glowI || 0;
        }
        if (typeof charObj.bodyMat.clearcoat === 'number') {
          charObj.bodyMat.clearcoat = sk.metal > 0.7 ? 0.8 : 0.15;
          charObj.bodyMat.clearcoatRoughness = 0.15;
        }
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
        } else if (dr.type === 'chain') {
          const link = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 22, Math.PI), mat);
          link.position.set(0, -0.3, 0.02);
          link.rotation.x = Math.PI * 0.12;
          const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mat);
          pendant.position.set(0, -0.46, 0.14);
          charObj.dripAnchor.add(link, pendant);
        } else if (dr.type === 'shades') {
          const lensMat = new THREE.MeshStandardMaterial({ color: 0x0b0b12, emissive: dr.color, emissiveIntensity: 0.9, metalness: 0.9, roughness: 0.1 });
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.13, 0.08), lensMat);
          bar.position.set(0, -0.03, 0.42);
          const armL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.3), mat);
          armL.position.set(-0.31, -0.03, 0.28);
          const armR = armL.clone(); armR.position.x = 0.31;
          charObj.dripAnchor.add(bar, armL, armR);
        } else if (dr.type === 'bandana') {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.075, 10, 22), mat);
          band.rotation.x = Math.PI / 2;
          band.position.y = 0.02;
          const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.05), mat);
          tail.position.set(0, -0.12, -0.4);
          tail.rotation.x = 0.35;
          charObj.dripAnchor.add(band, tail);
        } else if (dr.type === 'cape') {
          const cape = new THREE.Mesh(
            new THREE.PlaneGeometry(0.95, 1.15, 6, 8),
            new THREE.MeshStandardMaterial({ color: dr.color, emissive: dr.color, emissiveIntensity: 0.18, side: THREE.DoubleSide, roughness: 0.85 })
          );
          cape.position.set(0, -0.62, -0.34);
          charObj.dripAnchor.add(cape);
          charObj.capeMesh = cape;
          charObj.capeBase = cape.geometry.attributes.position.array.slice();
        } else if (dr.type === 'aura') {
          const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 8, 42), new THREE.MeshBasicMaterial({ color: dr.color, transparent: true, opacity: 0.8 }));
          ringA.rotation.x = Math.PI / 2.2;
          const ringB = ringA.clone(); ringB.rotation.set(Math.PI / 1.6, 0.6, 0);
          charObj.dripAnchor.add(ringA, ringB);
          charObj.auraRings = [ringA, ringB];
        } else if (dr.type === 'wings') {
          const wingMat = new THREE.MeshStandardMaterial({ color: dr.color, emissive: dr.color, emissiveIntensity: 0.85, metalness: 0.8, roughness: 0.25, transparent: true, opacity: 0.92 });
          for (const sgn of [-1, 1]) {
            const wing = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.34), wingMat);
            wing.position.set(sgn * 0.52, -0.28, -0.3);
            wing.rotation.z = sgn * 0.42;
            wing.rotation.y = sgn * 0.3;
            charObj.dripAnchor.add(wing);
          }
          const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.2, 10), wingMat);
          thruster.position.set(0, -0.34, -0.4);
          charObj.dripAnchor.add(thruster);
        } else if (dr.type === 'horns') {
          for (const sgn of [-1, 1]) {
            const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 8), mat);
            horn.position.set(sgn * 0.22, 0.24, 0.02);
            horn.rotation.z = sgn * 0.45;
            charObj.dripAnchor.add(horn);
          }
        } else {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 10, 20, Math.PI), mat);
          band.position.y = -0.22;
          charObj.dripAnchor.add(band);
        }
      }

      const player = createNuggieCharacter(NUGGIE_SKINS[0], false, 1.0);
      window.player = player; window.scene = scene; window.enemies = () => enemies;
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
        vehicleRig.scale.setScalar(1);
        vehicleRig.position.set(0, 0, 0);
        vehicleRig.rotation.set(0, 0, 0);
        tankTrackWheels = [];
        tankTurret = null; tankGun = null; tankFlash = null; tankTreads = []; mechRig = null; player.visual.visible = true;
        mechAnimParts = [];
        mechHeadGroup = null;
        mechJetFlames = [];
        mechFlightBinders = [];
        boatPropellers = [];
        boatWakeTimer = 0;
        tankExhaustTimer = 0;
        mechStepPulse = 0;
        const addBox = (parent, w, h, d, material, x, y, z, bevel = 0) => {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
          mesh.position.set(x, y, z);
          parent.add(mesh);
          return mesh;
        };
        const addCylinder = (parent, rTop, rBottom, length, material, x, y, z, alongZ = false, segments = 12) => {
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, length, segments), material);
          if (alongZ) mesh.rotation.x = Math.PI / 2;
          mesh.position.set(x, y, z);
          parent.add(mesh);
          return mesh;
        };
        const addSphere = (parent, r, material, x, y, z, sx = 1, sy = 1, sz = 1) => {
          const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), material);
          mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); parent.add(mesh); return mesh;
        };

        if (state.vehicleType === 'tank') {
          const ti = state.selectedTankIdx;
          const tk = TANK_MODELS[ti];
          const st = TANK_STYLES[ti % 5];
          const tier = Math.floor(ti / 5);
          const camoCycle = ['camo', 'digital', 'splinter', 'dune', 'hazard', 'hex'];
          const pattern = st.pattern === 'hazard' ? 'hazard' : camoCycle[(tier + ti) % camoCycle.length];
          const paintTex = makeArmorTexture(tk.color, pattern, '#' + new THREE.Color(st.accent).getHexString(), ti + 11);
          const hullSurf = makeSurfaceSet('armor', ti + 5);
          const paint = new THREE.MeshStandardMaterial({ color: 0xffffff, map: paintTex, bumpMap: hullSurf.bumpMap, bumpScale: 0.03, roughnessMap: hullSurf.roughnessMap, metalness: 0.5, roughness: 1.0, envMapIntensity: 1.1 });
          const plate = new THREE.MeshStandardMaterial({ color: 0xffffff, map: makeArmorTexture(tk.color, 'mech', '#' + new THREE.Color(st.accent).getHexString(), ti + 37), bumpMap: hullSurf.bumpMap, bumpScale: 0.024, roughnessMap: hullSurf.roughnessMap, metalness: 0.62, roughness: 0.85, envMapIntensity: 1.25 });
          const dark = new THREE.MeshStandardMaterial({ color: 0x1d252e, bumpMap: hullSurf.bumpMap, bumpScale: 0.018, roughnessMap: hullSurf.roughnessMap, metalness: 0.8, roughness: 0.85 });
          const trim = new THREE.MeshStandardMaterial({ color: st.trim, metalness: 0.9, roughness: 0.18, envMapIntensity: 1.5 });
          const glass = new THREE.MeshStandardMaterial({ color: 0x8ef1ff, emissive: 0x0891b2, emissiveIntensity: 1.2, metalness: 0.4, roughness: 0.18 });
          const accent = new THREE.MeshStandardMaterial({ color: st.accent, metalness: 0.55, roughness: 0.3 });
          const glowMat = new THREE.MeshStandardMaterial({ color: st.glow, emissive: st.glow, emissiveIntensity: 1.5, metalness: 0.3, roughness: 0.22 });
          const cleatGeo = new THREE.BoxGeometry(0.34, 0.05, 0.17);
          const cleatA = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.6, roughness: 0.6 });
          const cleatB = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.7, roughness: 0.5 });
          // Tracked running gear shared by every tracked hull: road wheels + rolling tread links.
          const buildTracks = (wheelR, midWheels) => {
            [-1, 1].forEach(side => {
              const si = side > 0 ? 1 : 0;
              addBox(vehicleRig, 0.32, 0.88, 3.7, dark, side * 1.38, 0.8, 0);
              const addWheel = (z, y, r) => {
                const wg = new THREE.Group(); wg.position.set(side * 1.64, y, z); vehicleRig.add(wg);
                const rw = addCylinder(wg, r, r, 0.2, trim, 0, 0, 0, false, 16); rw.rotation.z = Math.PI / 2;
                const hub = addCylinder(wg, r * 0.5, r * 0.5, 0.3, dark, 0, 0, 0, false, 10); hub.rotation.z = Math.PI / 2;
                addBox(wg, 0.34, r * 0.9, 0.07, accent, 0, r * 0.45, 0);
                tankTrackWheels.push({ g: wg, r, si });
              };
              addWheel(1.75, 0.62, wheelR); addWheel(-1.75, 0.62, wheelR);
              for (let k = 0; k < midWheels; k++) addWheel(-1.05 + k * (2.1 / Math.max(1, midWheels - 1)), 0.44, wheelR * 0.72);
              for (let k = 0; k < TREAD.N; k++) {
                const c = new THREE.Mesh(cleatGeo, k % 2 ? cleatA : cleatB); vehicleRig.add(c);
                tankTreads.push({ mesh: c, side, si, k, x: side * 1.84 });
              }
            });
          };
          let turretWidth = 2.0;

          if (st.id === 'abrams') {
            // Classic main battle tank: low hull, sloped glacis, wedge turret, single long cannon.
            addBox(vehicleRig, 2.9, 0.9, 4.15, paint, 0, 0.95, 0);
            const glacis = addBox(vehicleRig, 2.66, 0.5, 1.2, paint, 0, 1.2, 1.72); glacis.rotation.x = -0.3;
            addBox(vehicleRig, 2.35, 0.2, 0.9, plate, 0, 1.44, 1.2);
            addBox(vehicleRig, 2.35, 0.26, 1.2, dark, 0, 1.44, -1.6);
            for (let k = 0; k < 4; k++) addBox(vehicleRig, 2.2, 0.06, 0.13, trim, 0, 1.6, -1.98 + k * 0.28);
            [-1, 1].forEach(side => {
              addBox(vehicleRig, 0.5, 0.14, 4.1, paint, side * 1.62, 1.28, 0);
              const skirt = addBox(vehicleRig, 0.14, 0.62, 3.3, plate, side * 1.9, 0.92, 0); skirt.rotation.z = side * 0.06;
              addBox(vehicleRig, 0.5, 0.34, 1.2, plate, side * 1.05, 1.44, 0.55);
              addBox(vehicleRig, 0.34, 0.2, 0.14, glass, side * 0.86, 1.06, 2.14);
            });
            buildTracks(0.46, 5);
            const turret = new THREE.Group(); turret.position.set(0, 1.44, -0.2); vehicleRig.add(turret); tankTurret = turret;
            turretWidth = 2.0;
            addBox(turret, 2.0, 0.72, 2.0, paint, 0, 0.2, 0);
            const cheekL = addBox(turret, 0.7, 0.5, 1.6, paint, -0.86, 0.24, 0.14); cheekL.rotation.z = 0.16;
            const cheekR = addBox(turret, 0.7, 0.5, 1.6, paint, 0.86, 0.24, 0.14); cheekR.rotation.z = -0.16;
            const top = addBox(turret, 1.6, 0.26, 1.4, paint, 0, 0.66, -0.1); top.rotation.x = -0.06;
            addBox(turret, 1.24, 0.34, 0.5, dark, 0, 0.34, -1.05);
            addBox(turret, 1.34, 0.5, 0.14, dark, 0, 0.52, -1.28);
            addCylinder(turret, 0.3, 0.34, 0.2, trim, 0.52, 0.86, -0.18);
            addBox(turret, 0.42, 0.1, 0.42, accent, 0.52, 0.98, -0.18);
            addCylinder(turret, 0.14, 0.14, 0.34, dark, 0.52, 1.06, -0.18);
            addBox(turret, 0.5, 0.2, 0.34, glass, -0.62, 0.72, -0.4);
            [-1, 1].forEach(side => {
              for (let k = 0; k < 3; k++) {
                const tube = addCylinder(turret, 0.06, 0.06, 0.32, dark, side * 0.78, 0.5, 0.66 + k * 0.02, false, 8);
                tube.rotation.x = -0.7; tube.rotation.z = side * -0.2;
              }
            });
            const gunG = new THREE.Group(); gunG.position.set(0, 0.26, 0.9); turret.add(gunG); tankGun = gunG;
            addBox(gunG, 0.72, 0.52, 0.5, dark, 0, 0, 0.2);
            addCylinder(gunG, 0.15, 0.19, 2.9, trim, 0, 0, 1.6, true, 16);
            addCylinder(gunG, 0.2, 0.2, 0.7, paint, 0, 0, 1.2, true, 14);
            addCylinder(gunG, 0.24, 0.24, 0.34, dark, 0, 0, 2.98, true, 14);
            addCylinder(gunG, 0.13, 0.13, 0.2, dark, 0, 0, 3.14, true, 10);
            tankFlash = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.5, 10), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 }));
            tankFlash.rotation.x = Math.PI / 2; tankFlash.position.set(0, 0, 3.85); tankFlash.scale.setScalar(0.001); gunG.add(tankFlash);
          } else if (st.id === 'dreadnought') {
            // Land battleship: broad hull, side missile sponsons, twin-barrel turret and radar mast.
            addBox(vehicleRig, 3.3, 0.95, 4.2, paint, 0, 0.98, 0);
            const prow = addBox(vehicleRig, 2.9, 0.6, 1.3, paint, 0, 1.2, 1.78); prow.rotation.x = -0.38;
            addBox(vehicleRig, 3.0, 0.24, 1.0, plate, 0, 1.46, 1.2);
            [-1, 1].forEach(side => {
              addBox(vehicleRig, 0.72, 0.72, 1.6, plate, side * 1.62, 1.34, 0.2);
              for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) {
                addCylinder(vehicleRig, 0.09, 0.09, 0.42, dark, side * 1.62 + (k - 1.5) * 0.15, 1.2 + r * 0.28, 1.06, true, 8);
              }
              addBox(vehicleRig, 0.34, 0.9, 3.6, dark, side * 1.34, 0.82, 0);
              const skirt = addBox(vehicleRig, 0.2, 0.72, 3.3, paint, side * 1.9, 0.98, 0); skirt.rotation.z = side * 0.05;
              addBox(vehicleRig, 0.5, 0.14, 4.15, paint, side * 1.62, 1.3, 0);
            });
            buildTracks(0.48, 6);
            addBox(vehicleRig, 2.2, 0.5, 1.0, dark, 0, 1.6, -1.55);
            const turret = new THREE.Group(); turret.position.set(0, 1.6, -0.15); vehicleRig.add(turret); tankTurret = turret;
            turretWidth = 2.5;
            addBox(turret, 2.35, 0.8, 2.2, paint, 0, 0.24, 0);
            addBox(turret, 1.7, 0.3, 1.6, paint, 0, 0.76, -0.1);
            addBox(turret, 2.5, 0.2, 0.5, plate, 0, 0.34, -1.2);
            addCylinder(turret, 0.34, 0.34, 0.24, trim, -0.6, 0.92, -0.35);
            const dish = addCylinder(turret, 0.34, 0.34, 0.06, trim, 0.72, 1.02, -0.4, false, 16); dish.rotation.x = 1.1;
            addCylinder(turret, 0.05, 0.05, 0.7, dark, 0.72, 0.9, -0.4);
            addBox(turret, 0.7, 0.24, 0.34, glass, -0.7, 0.72, 0.6);
            addBox(turret, 0.7, 0.24, 0.34, glass, 0.7, 0.72, 0.6);
            const gunG = new THREE.Group(); gunG.position.set(0, 0.26, 0.9); turret.add(gunG); tankGun = gunG;
            addBox(gunG, 1.2, 0.6, 0.6, dark, 0, 0, 0.2);
            [-1, 1].forEach(side => {
              addCylinder(gunG, 0.13, 0.17, 2.7, trim, side * 0.3, 0.02, 1.6, true, 14);
              addCylinder(gunG, 0.2, 0.2, 0.3, dark, side * 0.3, 0.02, 2.92, true, 12);
              addCylinder(gunG, 0.19, 0.19, 0.34, paint, side * 0.3, 0.02, 1.2, true, 12);
            });
            tankFlash = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 10), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 }));
            tankFlash.rotation.x = Math.PI / 2; tankFlash.position.set(0, 0.02, 3.9); tankFlash.scale.setScalar(0.001); gunG.add(tankFlash);
          } else if (st.id === 'rail') {
            // Long-range rail platform: low hull, outrigger stabilizers, coil-ring railgun, cooling stacks.
            addBox(vehicleRig, 2.6, 0.72, 4.35, paint, 0, 0.88, 0);
            const prow = addBox(vehicleRig, 2.3, 0.42, 1.2, paint, 0, 1.06, 1.75); prow.rotation.x = -0.22;
            addBox(vehicleRig, 2.2, 0.2, 1.6, plate, 0, 1.26, 0.5);
            addBox(vehicleRig, 2.2, 0.24, 1.2, dark, 0, 1.2, -1.55);
            for (let k = 0; k < 5; k++) {
              const fin = addBox(vehicleRig, 1.9, 0.5, 0.06, trim, 0, 1.5, -1.05 - k * 0.18);
              fin.rotation.x = 0.12;
            }
            [-1, 1].forEach(side => {
              addBox(vehicleRig, 0.5, 0.12, 4.3, paint, side * 1.56, 1.2, 0);
              const leg = addBox(vehicleRig, 0.34, 0.34, 1.2, trim, side * 1.78, 0.72, 1.3); leg.rotation.x = 0.5;
              addBox(vehicleRig, 0.5, 0.2, 0.5, dark, side * 1.78, 0.42, 1.78);
              const leg2 = addBox(vehicleRig, 0.34, 0.34, 1.2, trim, side * 1.78, 0.72, -1.3); leg2.rotation.x = -0.5;
              addBox(vehicleRig, 0.5, 0.2, 0.5, dark, side * 1.78, 0.42, -1.78);
              addBox(vehicleRig, 0.2, 0.34, 0.14, glowMat, side * 1.05, 1.02, 2.2);
            });
            buildTracks(0.44, 5);
            const turret = new THREE.Group(); turret.position.set(0, 1.26, -0.35); vehicleRig.add(turret); tankTurret = turret;
            turretWidth = 1.7;
            addBox(turret, 1.6, 0.5, 1.6, paint, 0, 0.2, 0);
            addBox(turret, 1.2, 0.24, 1.2, plate, 0, 0.5, -0.15);
            addBox(turret, 0.6, 0.34, 0.34, glass, 0, 0.34, 0.82);
            addCylinder(turret, 0.06, 0.06, 0.9, trim, -0.6, 0.7, -0.4);
            addSphere(turret, 0.08, accent, -0.6, 1.15, -0.4);
            const gunG = new THREE.Group(); gunG.position.set(0, 0.24, 0.9); turret.add(gunG); tankGun = gunG;
            addBox(gunG, 0.9, 0.44, 0.7, dark, 0, 0, 0.2);
            addBox(gunG, 0.34, 0.34, 4.4, trim, 0, 0.02, 2.4);
            addBox(gunG, 0.2, 0.2, 4.6, dark, 0, 0.02, 2.5);
            for (let k = 0; k < 7; k++) {
              const coil = addCylinder(gunG, 0.26, 0.26, 0.14, glowMat, 0, 0.02, 0.9 + k * 0.52, true, 12);
              coil.position.y = 0.02;
            }
            addBox(gunG, 0.34, 0.5, 0.34, accent, 0, 0.02, 4.7);
            tankFlash = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.2, 10), new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.9 }));
            tankFlash.rotation.x = Math.PI / 2; tankFlash.position.set(0, 0.02, 4.9); tankFlash.scale.setScalar(0.001); gunG.add(tankFlash);
          } else if (st.id === 'siege') {
            // Siege crawler: tall armored casemate, huge mortar, exhaust stacks and drum fuel tanks.
            addBox(vehicleRig, 3.0, 0.86, 3.9, paint, 0, 0.92, 0);
            const prow = addBox(vehicleRig, 2.7, 0.34, 1.6, plate, 0, 1.2, 1.6); prow.rotation.x = -0.45;
            [-1, 1].forEach(side => {
              const blade = addBox(vehicleRig, 0.5, 0.7, 1.6, trim, side * 1.05, 0.72, 1.98); blade.rotation.x = 0.5;
              addBox(vehicleRig, 0.5, 0.14, 4.0, paint, side * 1.62, 1.2, 0);
              const skirt = addBox(vehicleRig, 0.18, 0.8, 3.3, plate, side * 1.9, 0.9, 0); skirt.rotation.z = side * 0.05;
              addBox(vehicleRig, 0.34, 0.9, 3.6, dark, side * 1.34, 0.8, 0);
            });
            buildTracks(0.5, 6);
            const turret = new THREE.Group(); turret.position.set(0, 1.34, 0.15); vehicleRig.add(turret); tankTurret = turret;
            turretWidth = 2.5;
            addBox(turret, 2.35, 1.15, 2.35, paint, 0, 0.32, 0);
            const front = addBox(turret, 2.2, 0.9, 0.5, plate, 0, 0.42, 1.2); front.rotation.x = -0.2;
            addBox(turret, 1.6, 0.24, 1.2, paint, 0, 0.98, -0.15);
            addBox(turret, 0.7, 0.5, 0.34, glass, -0.66, 0.7, 1.28);
            [-1, 1].forEach(side => {
              const stack = addCylinder(turret, 0.13, 0.16, 1.15, trim, side * 0.86, 0.9, -1.05, false, 10);
              stack.rotation.x = 0.14;
              addCylinder(turret, 0.19, 0.19, 0.14, dark, side * 0.86, 1.44, -1.13, false, 10);
              const shield = addBox(turret, 0.5, 0.7, 1.0, trim, side * 1.16, 0.7, -0.6); shield.rotation.z = side * -0.08;
            });
            const gunG = new THREE.Group(); gunG.position.set(0, 0.34, 0.9); turret.add(gunG); tankGun = gunG;
            addBox(gunG, 1.0, 0.7, 0.8, dark, 0, 0, 0.2);
            const barrel = new THREE.Group(); barrel.rotation.x = -0.45; gunG.add(barrel);
            addCylinder(barrel, 0.32, 0.4, 1.9, trim, 0, 0, 1.2, true, 16);
            addCylinder(barrel, 0.42, 0.42, 0.34, accent, 0, 0, 2.2, true, 16);
            addCylinder(barrel, 0.34, 0.34, 0.24, dark, 0, 0, 2.4, true, 14);
            tankFlash = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 10), new THREE.MeshBasicMaterial({ color: 0xfdba74, transparent: true, opacity: 0.9 }));
            tankFlash.rotation.x = Math.PI / 2; tankFlash.position.set(0, 0, 2.6); tankFlash.scale.setScalar(0.001); barrel.add(tankFlash);
          } else {
            // Hover panzer: no tracks, four lift pods, angled aerofoil hull and twin pulse autocannons.
            addBox(vehicleRig, 2.35, 0.66, 3.9, paint, 0, 0.98, 0);
            const prow = addBox(vehicleRig, 2.1, 0.34, 1.5, paint, 0, 0.86, 1.75); prow.rotation.x = 0.28;
            addBox(vehicleRig, 1.5, 0.3, 1.2, glass, 0, 1.34, 1.15);
            [-1, 1].forEach(side => {
              const skid = addBox(vehicleRig, 0.5, 0.34, 3.3, plate, side * 1.34, 0.72, -0.15); skid.rotation.z = side * -0.18;
              addBox(vehicleRig, 0.2, 0.24, 3.3, glowMat, side * 1.56, 0.5, -0.15);
              [1.35, -1.45].forEach(z => {
                addCylinder(vehicleRig, 0.5, 0.42, 0.3, trim, side * 1.05, 0.52, z, false, 16);
                const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 8, 18), glowMat);
                ring.rotation.x = Math.PI / 2; ring.position.set(side * 1.05, 0.34, z); vehicleRig.add(ring);
                addCylinder(vehicleRig, 0.34, 0.34, 0.14, dark, side * 1.05, 0.72, z, false, 12);
              });
              const thr = addCylinder(vehicleRig, 0.24, 0.32, 0.5, trim, side * 0.62, 1.0, -1.95, true, 12);
              thr.position.y = 1.0;
              addCylinder(vehicleRig, 0.2, 0.2, 0.08, glowMat, side * 0.62, 1.0, -2.2, true, 12);
            });
            addBox(vehicleRig, 1.2, 0.24, 1.2, dark, 0, 1.28, -1.3);
            const turret = new THREE.Group(); turret.position.set(0, 1.34, 0.05); vehicleRig.add(turret); tankTurret = turret;
            turretWidth = 1.7;
            addBox(turret, 1.6, 0.5, 1.6, paint, 0, 0.2, 0);
            const sl = addBox(turret, 0.34, 0.34, 1.6, plate, -0.86, 0.24, 0); sl.rotation.z = 0.1;
            const sr = addBox(turret, 0.34, 0.34, 1.6, plate, 0.86, 0.24, 0); sr.rotation.z = -0.1;
            addBox(turret, 0.7, 0.2, 0.34, glass, 0, 0.5, 0.72);
            addCylinder(turret, 0.06, 0.06, 0.7, trim, -0.66, 0.66, -0.4);
            addSphere(turret, 0.07, glowMat, -0.66, 1.0, -0.4);
            const gunG = new THREE.Group(); gunG.position.set(0, 0.24, 0.9); turret.add(gunG); tankGun = gunG;
            addBox(gunG, 0.9, 0.4, 0.5, dark, 0, 0, 0.2);
            [-1, 1].forEach(side => {
              addCylinder(gunG, 0.11, 0.13, 1.6, trim, side * 0.22, 0.02, 1.2, true, 12);
              addCylinder(gunG, 0.15, 0.15, 0.2, glowMat, side * 0.22, 0.02, 1.95, true, 12);
            });
            tankFlash = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.2, 10), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9 }));
            tankFlash.rotation.x = Math.PI / 2; tankFlash.position.set(0, 0.02, 2.35); tankFlash.scale.setScalar(0.001); gunG.add(tankFlash);
          }

          // Tier detailing so tanks of the same hull still read as different vehicles.
          const kit = tier % 5;
          const turretRoof = 0.82;
          if (kit === 0) {
            addCylinder(tankTurret, 0.035, 0.035, 1.15, dark, -0.75, turretRoof + 0.5, -0.75);
            addSphere(tankTurret, 0.06, accent, -0.75, turretRoof + 1.1, -0.75);
            addBox(tankTurret, 0.34, 0.24, 0.34, plate, 0.7, turretRoof + 0.08, -0.75);
          } else if (kit === 1) {
            [-1, 1].forEach(side => {
              for (let k = 0; k < 4; k++) {
                addBox(tankTurret, 0.24, 0.22, 0.42, plate, side * (turretWidth / 2 + 0.08), 0.2, 0.5 - k * 0.42);
              }
            });
            addBox(tankTurret, 0.5, 0.2, 0.5, dark, 0, turretRoof, 0.5);
          } else if (kit === 2) {
            [-1, 1].forEach(side => addCylinder(tankTurret, 0.24, 0.24, 1.0, trim, side * 0.45, turretRoof + 0.24, -1.05, true, 12));
            addBox(tankTurret, 1.2, 0.2, 0.5, dark, 0, turretRoof + 0.02, -1.05);
          } else if (kit === 3) {
            addBox(tankTurret, 0.34, 0.26, 0.34, glass, 0.7, turretRoof + 0.12, 0.5);
            const lamp = addCylinder(tankTurret, 0.14, 0.18, 0.26, glass, -0.7, turretRoof + 0.14, 0.5);
            lamp.rotation.x = Math.PI / 2;
            for (let k = 0; k < 3; k++) addBox(tankTurret, 0.34, 0.06, 0.17, dark, 0.02, turretRoof + 0.03, -0.6 - k * 0.2);
          } else {
            addCylinder(tankTurret, 0.2, 0.2, 1.5, dark, 0.5, turretRoof + 0.2, -0.95, true, 10);
            addBox(tankTurret, 0.7, 0.44, 0.7, plate, -0.6, turretRoof + 0.22, -0.95);
          }
          // Unit number stencilled on the rear plate (visible in the chase camera).
          const hullBox = new THREE.Box3().setFromObject(vehicleRig);
          const decalTex = makeDecalTexture('#' + (ti + 1), '#' + new THREE.Color(st.accent).getHexString());
          const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.44), new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, depthWrite: false }));
          decal.position.set(0, 1.16, hullBox.min.z - 0.03);
          decal.rotation.y = Math.PI;
          vehicleRig.add(decal);
          player.visual.position.y = 1.55;
        } else if (state.vehicleType === 'mech') {
          const mi = state.selectedMechIdx;
          const mc = MECH_MODELS[mi];
          const S = MECH_STYLES[mi % 10];
          const tier = Math.floor(mi / 10);
          const mainTex = makeArmorTexture(S.primary, 'mech', '#' + new THREE.Color(S.accent).getHexString(), mi * 7 + 3);
          const neutralTex = makeArmorTexture(0xffffff, 'mech', '#7f9dc4', 91);
          const mechSurf = makeSurfaceSet('armor', mi * 3 + 9);
          const primary = new THREE.MeshStandardMaterial({ color: 0xffffff, map: mainTex, bumpMap: mechSurf.bumpMap, bumpScale: 0.022, roughnessMap: mechSurf.roughnessMap, metalness: 0.58, roughness: 0.85, envMapIntensity: 1.35 });
          const white = new THREE.MeshStandardMaterial({ color: S.secondary, map: neutralTex, bumpMap: mechSurf.bumpMap, bumpScale: 0.018, roughnessMap: mechSurf.roughnessMap, metalness: 0.5, roughness: 0.85, envMapIntensity: 1.25 });
          const dark = new THREE.MeshStandardMaterial({ color: S.frame, bumpMap: mechSurf.bumpMap, bumpScale: 0.016, roughnessMap: mechSurf.roughnessMap, metalness: 0.8, roughness: 0.8, envMapIntensity: 1.2 });
          const joint = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.9, roughness: 0.24, envMapIntensity: 1.4 });
          const gold = new THREE.MeshStandardMaterial({ color: S.accent, metalness: 0.9, roughness: 0.14, envMapIntensity: 1.6 });
          const glow = new THREE.MeshStandardMaterial({ color: S.glow, emissive: S.glow, emissiveIntensity: 1.5, metalness: 0.3, roughness: 0.18 });
          const red = new THREE.MeshStandardMaterial({ color: S.mark || 0xdc2626, metalness: 0.55, roughness: 0.3 });
          const G = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
          const pivot = G(vehicleRig, 0, 2.15, 0), body = G(pivot, 0, -2.15, 0);
          const torso = G(body, 0, 2.5, 0), tin = G(torso, 0, -2.5, 0);

          // Pelvis / waist / skirt armour
          addBox(body, 1.3, 0.7, 1.0, dark, 0, 2.14, 0);
          addBox(body, 1.15, 0.2, 1.06, gold, 0, 2.5, 0);
          [-1, 1].forEach(side => {
            const fs = addBox(body, 0.6, 0.7, 0.26, white, side * 0.4, 2.06, 0.6); fs.rotation.z = side * -0.12; fs.rotation.x = 0.1;
            const ss = addBox(body, 0.26, 0.72, 0.8, primary, side * 0.9, 2.2, 0); ss.rotation.z = side * 0.1;
            if (S.legs === 'heavy') {
              const bs = addBox(body, 0.34, 0.9, 1.0, primary, side * 1.0, 2.14, -0.15); bs.rotation.z = side * 0.08;
            }
          });

          // Chest / torso (archetype-specific plating)
          addBox(tin, 1.98, 1.6, 1.2, white, 0, 3.4, 0.02);
          addBox(tin, 1.2, 0.5, 0.24, dark, 0, 4.1, 0.6);
          addCylinder(tin, 0.24, 0.27, 0.32, joint, 0, 4.28, 0);
          if (S.chest === 'psycho') {
            addBox(tin, 1.6, 0.14, 0.14, glow, 0, 3.62, 0.62);
            [-1, 1].forEach(side => {
              const ch = addBox(tin, 0.5, 0.9, 0.14, glow, side * 0.52, 3.3, 0.63); ch.rotation.z = side * -0.18;
              const pl = addBox(tin, 0.66, 0.72, 0.2, primary, side * 0.62, 3.62, 0.6); pl.rotation.z = side * -0.2;
            });
            addBox(tin, 0.34, 0.34, 0.2, gold, 0, 3.3, 0.64);
          } else if (S.chest === 'bulky') {
            addBox(tin, 2.2, 0.7, 0.34, primary, 0, 3.66, 0.6);
            [-1, 1].forEach(side => {
              const ch = addBox(tin, 0.7, 1.2, 0.24, primary, side * 0.66, 3.3, 0.6); ch.rotation.z = side * -0.14;
              addBox(tin, 0.5, 0.34, 0.2, gold, side * 0.66, 3.86, 0.64);
            });
            addBox(tin, 0.5, 0.34, 0.24, red, 0, 3.3, 0.64);
          } else if (S.chest === 'round') {
            addSphere(tin, 1.02, primary, 0, 3.42, 0.16, 1.02, 0.92, 0.7);
            addBox(tin, 1.2, 0.24, 0.24, gold, 0, 3.0, 0.66);
            addBox(tin, 0.34, 0.34, 0.2, red, 0, 3.66, 0.72);
          } else {
            [-1, 1].forEach(side => {
              const ch = addBox(tin, 0.66, 0.9, 0.2, primary, side * 0.6, 3.4, 0.6); ch.rotation.z = side * -0.18;
              const vent = addBox(tin, 0.34, 0.5, 0.14, gold, side * 0.52, 2.95, 0.64); vent.rotation.z = side * -0.18;
              const vent2 = addBox(tin, 0.34, 0.5, 0.14, gold, side * 0.52, 3.62, 0.64); vent2.rotation.z = side * -0.18;
            });
            addBox(tin, 0.34, 0.5, 0.24, red, 0, 3.3, 0.64);
            addSphere(tin, 0.2, glow, 0, 3.62, 0.66, 1.1, 1.1, 0.6);
          }
          if (tier > 0) {
            addBox(tin, 0.9, 0.24, 0.2, gold, 0, 2.76, 0.64);
            addBox(tin, 1.2, 0.1, 0.14, glow, 0, 4.02, 0.64);
          }

          // Head (each family gets its own crest / visor / eye layout)
          const head = G(tin, 0, 4.72, 0.08); mechHeadGroup = head;
          if (S.head === 'horn') {
            addSphere(head, 0.47, white, 0, 0, 0, 0.9, 1.03, 0.85);
            addBox(head, 0.6, 0.32, 0.3, white, 0, -0.12, 0.32);
            addBox(head, 0.5, 0.08, 0.1, glow, 0, 0.02, 0.5);
            addBox(head, 0.24, 0.26, 0.16, dark, 0, -0.4, 0.36);
            const horn = addBox(head, 0.13, 1.0, 0.13, gold, 0, 0.53, 0.24); horn.rotation.x = 0.42;
            [-1, 1].forEach(side => {
              const ch = addBox(head, 0.34, 0.34, 0.2, white, side * 0.42, -0.02, 0.2); ch.rotation.z = side * -0.2;
            });
            addBox(head, 0.34, 0.14, 0.34, red, 0, -0.28, -0.3);
          } else if (S.head === 'visor') {
            addSphere(head, 0.44, white, 0, 0, 0, 0.86, 1.0, 0.82);
            addBox(head, 0.62, 0.18, 0.14, glow, 0, 0.02, 0.42);
            addBox(head, 0.52, 0.28, 0.2, dark, 0, -0.26, 0.34);
            addBox(head, 0.34, 0.14, 0.12, white, 0, 0.26, 0.34);
            [-1, 1].forEach(side => {
              const fin = addBox(head, 0.08, 0.34, 0.2, gold, side * 0.4, 0.2, 0.06); fin.rotation.z = side * -0.3;
            });
            addBox(head, 0.2, 0.2, 0.24, red, 0, -0.4, 0.24);
          } else if (S.head === 'monoeye') {
            addSphere(head, 0.5, primary, 0, 0, 0, 0.92, 1.0, 0.88);
            const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 18), gold);
            eyeRing.position.set(0, 0, 0.44); head.add(eyeRing);
            addCylinder(head, 0.14, 0.14, 0.08, glow, 0, 0, 0.42, true, 16);
            addBox(head, 0.5, 0.24, 0.24, dark, 0, -0.3, 0.34);
            [-1, 1].forEach(side => {
              const ch = addBox(head, 0.26, 0.34, 0.34, gold, side * 0.46, -0.04, 0.06); ch.rotation.z = side * -0.18;
              const tube = addCylinder(head, 0.06, 0.06, 0.34, dark, side * 0.3, -0.34, 0.02, false, 8); tube.rotation.x = 0.5;
            });
            const cst = addBox(head, 0.34, 0.34, 0.2, gold, 0, 0.34, -0.12); cst.rotation.x = -0.4;
          } else if (S.head === 'crest') {
            addSphere(head, 0.45, white, 0, 0, 0, 0.88, 1.0, 0.84);
            addBox(head, 0.56, 0.26, 0.26, dark, 0, -0.14, 0.34);
            addBox(head, 0.44, 0.08, 0.1, glow, 0, -0.03, 0.5);
            addBox(head, 0.22, 0.28, 0.16, red, 0, -0.4, 0.34);
            const crest = addBox(head, 0.14, 1.1, 0.34, gold, 0, 0.34, 0.06); crest.rotation.x = -0.45;
            const crest2 = addBox(head, 0.4, 0.14, 0.34, gold, 0, 0.5, -0.14); crest2.rotation.x = -0.2;
            [-1, 1].forEach(side => {
              const ch = addBox(head, 0.24, 0.4, 0.24, white, side * 0.4, -0.04, 0.06); ch.rotation.z = side * -0.18;
              const vent = addBox(head, 0.08, 0.26, 0.2, gold, side * 0.46, -0.2, 0.24);
            });
          } else {
            addSphere(head, 0.48, white, 0, 0, 0, 0.88, 1.05, 0.82);
            addBox(head, 0.58, 0.28, 0.28, dark, 0, -0.14, 0.35);
            addBox(head, 0.48, 0.075, 0.09, glow, 0, -0.02, 0.51);
            addBox(head, 0.22, 0.3, 0.16, red, 0, -0.39, 0.37);
            const finL = addBox(head, 0.12, 0.88, 0.12, gold, -0.38, 0.42, 0.02); finL.rotation.z = -0.5;
            const finR = addBox(head, 0.12, 0.88, 0.12, gold, 0.38, 0.42, 0.02); finR.rotation.z = 0.5;
            addBox(head, 0.16, 0.55, 0.12, gold, 0, 0.55, -0.02);
            [-1, 1].forEach(side => {
              const ear = addBox(head, 0.14, 0.24, 0.24, white, side * 0.44, 0.06, 0.06); ear.rotation.z = side * -0.15;
            });
          }

          // Shoulders, arms and hands
          const arms = [-1, 1].map(side => {
            const sh = G(tin, side * 1.5, 3.85, 0);
            if (S.shoulder === 'round') {
              const pad = addCylinder(sh, 0.72, 0.72, 0.9, primary, side * 0.02, 0.06, 0, false, 16); pad.rotation.z = Math.PI / 2;
              const rim = addCylinder(sh, 0.76, 0.76, 0.14, gold, side * 0.46, 0.06, 0, false, 16); rim.rotation.z = Math.PI / 2;
              const spike = addCylinder(sh, 0.02, 0.2, 0.7, gold, side * 0.86, 0.06, 0, false, 10); spike.rotation.z = side * -Math.PI / 2;
              addBox(sh, 0.5, 0.34, 0.7, red, 0, 0.5, 0);
            } else if (S.shoulder === 'spike') {
              const pad = addBox(sh, 0.98, 1.0, 1.12, primary, side * -0.05, 0.1, 0); pad.rotation.z = side * -0.08;
              addBox(sh, 0.7, 0.3, 0.9, white, side * -0.05, 0.6, 0);
              const sp = addCylinder(sh, 0.02, 0.2, 0.8, gold, side * 0.5, 0.34, 0, false, 10); sp.rotation.z = side * -Math.PI / 2;
              const sp2 = addCylinder(sh, 0.02, 0.16, 0.6, gold, side * 0.46, -0.2, 0.34, false, 10); sp2.rotation.z = side * -Math.PI / 2; sp2.rotation.x = 0.5;
            } else if (S.shoulder === 'cone') {
              const pad = addBox(sh, 0.86, 0.9, 1.0, white, side * -0.06, 0.08, 0); pad.rotation.z = side * -0.06;
              const cone = addCylinder(sh, 0.02, 0.42, 0.9, primary, side * 0.5, 0.06, 0, false, 12); cone.rotation.z = side * -Math.PI / 2;
              const ring = addCylinder(sh, 0.2, 0.2, 0.08, glow, side * 0.86, 0.06, 0, false, 12); ring.rotation.z = side * -Math.PI / 2;
              addBox(sh, 0.34, 0.24, 0.7, gold, side * -0.06, 0.56, 0);
            } else if (S.shoulder === 'drive') {
              const pad = addBox(sh, 0.92, 0.92, 1.06, primary, side * -0.06, 0.08, 0); pad.rotation.z = side * -0.06;
              const cone = addCylinder(sh, 0.34, 0.5, 0.5, joint, side * 0.42, 0.02, 0, false, 16); cone.rotation.z = side * -Math.PI / 2;
              const disc = addCylinder(sh, 0.42, 0.42, 0.08, glow, side * 0.68, 0.02, 0, false, 16); disc.rotation.z = side * -Math.PI / 2;
              addCylinder(sh, 0.14, 0.14, 0.14, gold, side * 0.74, 0.02, 0, false, 10).rotation.z = side * -Math.PI / 2;
              addBox(sh, 0.34, 0.24, 0.7, gold, side * -0.06, 0.56, 0);
            } else if (S.shoulder === 'funnel') {
              const pad = addBox(sh, 0.98, 1.0, 1.12, primary, side * -0.05, 0.1, 0); pad.rotation.z = side * -0.08;
              addBox(sh, 0.7, 0.3, 0.9, white, side * -0.05, 0.6, 0);
              if (side < 0) {
                const rack = addBox(sh, 0.34, 0.5, 1.2, gold, side * 0.52, 0.34, -0.2);
                for (let k = 0; k < 3; k++) {
                  const funnel = addBox(sh, 0.2, 0.14, 1.0, white, side * 0.62, 0.34 + k * 0.2, -0.3 - k * 0.12);
                  funnel.rotation.x = -0.2 - k * 0.12;
                }
              }
            } else if (S.shoulder === 'blade') {
              const pad = addBox(sh, 0.92, 0.9, 1.06, primary, side * -0.06, 0.08, 0); pad.rotation.z = side * -0.2;
              const blade = addBox(sh, 0.14, 0.5, 1.3, white, side * 0.46, 0.34, -0.1); blade.rotation.x = -0.2;
              addBox(sh, 0.34, 0.24, 0.7, gold, side * -0.06, 0.54, 0.2);
            } else if (S.shoulder === 'wingpad') {
              const pad = addBox(sh, 0.98, 1.0, 1.12, primary, side * -0.05, 0.1, 0); pad.rotation.z = side * -0.08;
              addBox(sh, 0.7, 0.3, 0.9, white, side * -0.05, 0.6, 0);
              const w1 = addBox(sh, 0.14, 1.2, 0.7, white, side * 0.52, 0.2, -0.4); w1.rotation.set(-0.3, 0, side * 0.2);
              const w2 = addBox(sh, 0.14, 0.9, 0.5, gold, side * 0.58, 0.34, -0.7); w2.rotation.set(-0.4, 0, side * 0.28);
            } else {
              const pad = addBox(sh, 0.98, 1.05, 1.12, primary, side * -0.05, 0.1, 0); pad.rotation.z = side * -0.08;
              addBox(sh, 0.72, 0.3, 0.92, white, side * -0.05, 0.6, 0);
            }
            addBox(sh, 0.6, 0.72, 0.72, white, 0, -0.5, 0);
            addSphere(sh, 0.27, joint, 0, -0.9, 0);
            const fore = G(sh, 0, -0.9, 0);
            addBox(fore, 0.66, 0.9, 0.78, white, 0, -0.5, 0.02);
            addBox(fore, 0.7, 0.4, 0.82, primary, 0, -0.85, 0.06);
            addBox(fore, 0.42, 0.28, 0.48, dark, 0, -1.15, 0.12);
            addBox(fore, 0.7, 0.22, 0.18, gold, 0, -0.3, 0.42);
            addBox(fore, 0.12, 0.55, 0.12, dark, side * 0.34, -0.55, 0.4);
            return { side, sh, fore };
          });
          // Forearm-mounted shields (round buckler or tower shield depending on family)
          if (S.shield === 'round') {
            const shield = addCylinder(arms[0].fore, 0.72, 0.72, 0.14, white, -0.46, -0.5, 0.2, false, 20);
            shield.rotation.z = Math.PI / 2;
            addCylinder(arms[0].fore, 0.5, 0.5, 0.08, primary, -0.56, -0.5, 0.2, false, 18).rotation.z = Math.PI / 2;
            addCylinder(arms[0].fore, 0.2, 0.2, 0.1, gold, -0.62, -0.5, 0.2, false, 14).rotation.z = Math.PI / 2;
          } else if (S.shield === 'tower') {
            const shield = addBox(arms[0].fore, 0.26, 1.7, 1.0, primary, -0.48, -0.4, 0.14); shield.rotation.z = -0.1;
            addBox(arms[0].fore, 0.12, 1.2, 0.7, gold, -0.64, -0.4, 0.18);
          }
          if (S.hipSwords) {
            [-1, 1].forEach(side => {
              const sheath = addBox(body, 0.14, 1.2, 0.24, dark, side * 0.86, 2.0, 0.34); sheath.rotation.z = side * 0.12;
              addBox(body, 0.08, 0.5, 0.14, gold, side * 0.92, 2.5, 0.34);
            });
          }

          // Weapon in the right hand
          const rifle = G(arms[1].fore, 0, -1.1, 0.55);
          if (S.weapon === 'twinrifle' || S.weapon === 'buster') {
            const len = S.weapon === 'buster' ? 2.1 : 1.5;
            [-1, 1].forEach(side => {
              addBox(rifle, 0.2, 0.26, len, dark, side * 0.16, 0, 0.5);
              addCylinder(rifle, 0.08, 0.1, 0.9, joint, side * 0.16, 0.02, len + 0.35, true, 10);
              addCylinder(rifle, 0.13, 0.13, 0.14, glow, side * 0.16, 0.02, len + 0.8, true, 10);
            });
            addBox(rifle, 0.5, 0.2, 0.7, primary, 0, 0.14, 0.05);
            addBox(rifle, 0.34, 0.34, 0.34, gold, 0, -0.02, -0.3);
          } else if (S.weapon === 'magnum') {
            addBox(rifle, 0.34, 0.42, 1.2, dark, 0, 0, 0.4);
            addBox(rifle, 0.44, 0.24, 0.7, primary, 0, 0.14, 0.0);
            addCylinder(rifle, 0.13, 0.15, 0.5, joint, 0, 0.02, 1.15, true, 12);
            addBox(rifle, 0.3, 0.3, 0.24, glow, 0, 0.02, 1.42);
          } else if (S.weapon === 'bazooka') {
            addCylinder(rifle, 0.24, 0.26, 1.6, dark, 0, 0.02, 0.6, true, 14);
            addCylinder(rifle, 0.32, 0.32, 0.2, gold, 0, 0.02, 1.4, true, 14);
            addBox(rifle, 0.34, 0.34, 0.5, primary, 0, -0.28, 0.2);
            addCylinder(rifle, 0.2, 0.2, 0.24, glow, 0, 0.02, -0.2, true, 12);
          } else if (S.weapon === 'mace') {
            addCylinder(rifle, 0.09, 0.09, 1.7, joint, 0, 0.02, 0.7, true, 10);
            const headM = addBox(rifle, 0.6, 0.6, 0.7, dark, 0, 0.02, 1.6);
            addBox(rifle, 0.7, 0.2, 0.2, gold, 0, 0.02, 1.6);
            for (let k = 0; k < 4; k++) {
              const sp = addCylinder(rifle, 0.02, 0.14, 0.34, gold, 0, 0.02, 1.6, false, 8);
              sp.rotation.z = Math.PI / 2; sp.rotation.y = k * Math.PI / 2;
              sp.position.set(Math.cos(k * Math.PI / 2) * 0.36, Math.sin(k * Math.PI / 2) * 0.36, 1.6);
            }
          } else if (S.weapon === 'sword' || S.weapon === 'katana') {
            addCylinder(rifle, 0.09, 0.09, 0.7, gold, 0, 0.02, 0.2, true, 10);
            addBox(rifle, 0.34, 0.34, 0.34, primary, 0, 0.02, -0.15);
            addBox(rifle, 0.24, 0.24, 1.2, joint, 0, 0.02, 0.9);
            const tip = addBox(rifle, 0.2, 0.2, 0.5, glow, 0, 0.02, 1.6); tip.rotation.x = 0.0;
          } else {
            addBox(rifle, 0.28, 0.34, 1.45, dark, 0, 0, 0.42);
            addBox(rifle, 0.38, 0.18, 0.68, primary, 0, 0.12, 0.05);
            addCylinder(rifle, 0.09, 0.12, 1.15, joint, 0, 0.06, 1.55, true, 10);
            addCylinder(rifle, 0.16, 0.16, 0.18, glow, 0, 0.06, 2.15, true, 10);
          }
          // Beam weapon that appears during the melee special
          const bladeRoot = G(arms[1].fore, 0, -1.3, 0); bladeRoot.visible = false;
          addCylinder(bladeRoot, 0.09, 0.09, 0.5, gold, 0, -0.1, 0);
          const beam = G(bladeRoot, 0, -0.35, 0); beam.scale.y = 0.001;
          addCylinder(beam, 0.12, 0.12, 3.3, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, -1.65, 0);
          addCylinder(beam, 0.36, 0.36, 3.5, new THREE.MeshBasicMaterial({ color: S.blade, transparent: true, opacity: 0.45, depthWrite: false }), 0, -1.65, 0);

          // Legs
          const legW = S.legs === 'heavy' ? 1.12 : S.legs === 'slim' ? 0.94 : 1;
          const legs = [-1, 1].map(side => {
            const hip = G(body, side * 0.57, 1.78, 0);
            addCylinder(hip, 0.28, 0.3, 0.34, joint, 0, -0.03, 0);
            addBox(hip, 0.72 * legW, 0.92, 0.78 * legW, primary, 0, -0.43, 0);
            if (S.legs === 'heavy') {
              addBox(hip, 0.34, 0.7, 0.34, gold, side * 0.42, -0.4, 0.2);
              addBox(hip, 0.24, 0.34, 0.5, red, 0, -0.2, -0.4);
            } else if (S.legs === 'slim') {
              addBox(hip, 0.2, 0.7, 0.2, gold, 0, -0.4, 0.4);
              addBox(hip, 0.34, 0.24, 0.5, white, side * 0.36, -0.6, 0);
            }
            const knee = G(hip, 0, -0.78, 0);
            addSphere(knee, 0.3, joint, 0, 0, 0);
            addBox(knee, 0.82 * legW, 0.9, 0.92 * legW, white, 0, -0.28, 0.06);
            addBox(knee, 0.7, 0.28, 0.22, gold, 0, -0.12, 0.55);
            addBox(knee, 0.16, 0.48, 0.18, dark, 0, -0.35, -0.48);
            if (S.legs === 'heavy') {
              addBox(knee, 0.5, 0.5, 0.34, red, 0, -0.3, 0.6);
            } else if (S.legs === 'slim') {
              addBox(knee, 0.34, 0.5, 0.24, primary, 0, -0.34, 0.53);
            }
            const foot = G(knee, 0, -0.78, 0);
            addBox(foot, 0.92 * legW, 0.28, 1.42, red, 0, 0, 0.36);
            addBox(foot, 0.7, 0.2, 0.5, dark, 0, 0.06, 1.02);
            return { side, hip, knee, foot };
          });

          // Backpack, thrusters and flight binders / wings
          const binders = [];
          if (S.pack === 'wings' || S.pack === 'feather') {
            addBox(tin, 1.2, 1.2, 0.5, dark, 0, 3.6, -0.86);
            [-1, 1].forEach(side => {
              const hinge = G(tin, side * 0.75, 4.25, -0.88);
              const plateCount = S.pack === 'wings' ? 5 : 4;
              for (let k = 0; k < plateCount; k++) {
                const len = (S.pack === 'wings' ? 1.15 : 1.5) + k * 0.22;
                const feat = addBox(hinge, 0.14, len, 0.34, k % 2 ? gold : white,
                  side * (0.3 + k * 0.22), -0.6 - k * 0.28, -0.05 - k * 0.12);
                feat.rotation.set(-0.12 - k * 0.06, side * (0.16 + k * 0.1), side * (0.1 + k * 0.12));
                if (S.pack === 'feather') {
                  const tip = addBox(hinge, 0.1, 0.7, 0.26, primary, side * (0.3 + k * 0.22), -1.35 - k * 0.34, -0.1 - k * 0.12);
                  tip.rotation.set(-0.12 - k * 0.06, side * (0.16 + k * 0.1), side * (0.1 + k * 0.12));
                }
              }
              binders.push({ hinge, side });
            });
          } else if (S.pack === 'funnel' || S.pack === 'funnelpod') {
            addBox(tin, 1.2, 1.6, 0.62, dark, 0, 3.45, -0.88);
            [-1, 1].forEach(side => {
              const hinge = G(tin, side * 0.75, 4.25, -0.88);
              const pod = addBox(hinge, 0.34, 1.6, 0.34, gold, side * 0.4, -0.6, 0);
              for (let k = 0; k < 4; k++) {
                const funnel = addBox(hinge, 0.2, 0.5, 0.14, white, side * (0.5 + k * 0.16), -0.2 - k * 0.28, -0.28 - k * 0.1);
                funnel.rotation.set(-0.2, side * 0.2, side * 0.2);
              }
              binders.push({ hinge, side });
            });
          } else if (S.pack === 'tail') {
            addBox(tin, 1.2, 1.5, 0.6, dark, 0, 3.5, -0.86);
            [-1, 1].forEach(side => {
              const hinge = G(tin, side * 0.75, 4.25, -0.88);
              const arm = addBox(hinge, 0.34, 0.34, 2.2, joint, side * 0.3, -0.6, -0.9);
              arm.rotation.x = -0.3;
              const fin = addBox(hinge, 0.14, 1.2, 0.7, primary, side * 0.3, -1.0, -1.9);
              fin.rotation.x = -0.4;
              binders.push({ hinge, side });
            });
          } else if (S.pack === 'cone' || S.pack === 'drive') {
            addBox(tin, 1.2, 1.2, 0.5, dark, 0, 3.6, -0.86);
            [-1, 1].forEach(side => {
              const hinge = G(tin, side * 0.75, 4.25, -0.88);
              const cone = addCylinder(hinge, 0.34, 0.5, 0.7, joint, side * 0.3, -0.4, -0.2, true, 14);
              addCylinder(hinge, 0.42, 0.42, 0.08, glow, side * 0.3, -0.4, -0.56, true, 14);
              addBox(hinge, 0.34, 0.9, 0.2, gold, side * 0.3, -0.4, 0.2);
              binders.push({ hinge, side });
            });
          } else {
            addBox(tin, 1.2, 1.55, 0.6, dark, 0, 3.45, -0.88);
            [-1, 1].forEach(side => {
              const hinge = G(tin, side * 0.75, 4.25, -0.88);
              addBox(hinge, 0.34, 0.9, 0.24, primary, side * 0.3, -0.4, 0);
              addBox(hinge, 0.4, 0.24, 0.34, white, side * 0.32, -0.86, 0);
              binders.push({ hinge, side });
            });
          }
          // Vernier thrusters (always mounted on the rear frame)
          [-1, 1].forEach(side => {
            const thr = G(tin, side * 0.48, 3.12, -1.3);
            const tc = addCylinder(thr, 0.32, 0.2, 0.72, joint, 0, 0, 0); tc.rotation.x = Math.PI / 2;
            const gc = addCylinder(thr, 0.19, 0.12, 0.12, glow, 0, 0, -0.34); gc.rotation.x = Math.PI / 2;
            const nozzle = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.07, 8, 16), gold); nozzle.position.set(0, 0, -0.34); thr.add(nozzle);
            const flame = new THREE.Mesh(new THREE.ConeGeometry(0.23, 1.65, 12), new THREE.MeshBasicMaterial({ color: 0x60dfff, transparent: true, opacity: 0.92 }));
            flame.position.set(0, -0.9, -0.4); flame.rotation.x = Math.PI; flame.visible = !!state.mechFlying; thr.add(flame);
            mechJetFlames.push(flame);
          });
          binders.forEach(B => { B.hinge.rotation.set(-0.16, 0, B.side * 0.12); });
          mechRig = { pivot, body, torso, head, legs, arms, binders, rifle, bladeRoot, beam,
                      phase: 0, walkAmt: 0, tf: state.mechFlying ? 1 : 0, bladeT: 0, bladeHit: false, fireT: 0, aim: 0, lastStep: 0 };
          player.visual.position.y = 3.0;
        } else if (state.vehicleType === 'boat') {
          const bt = BOAT_MODELS[state.selectedBoatIdx];
          const boatKinds = ['hydrofoil', 'cruiser', 'yacht', 'destroyer', 'catamaran', 'galleon'];
          const sm = buildShipModel(boatKinds[state.selectedBoatIdx % 6], bt.color);
          sm.mesh.scale.setScalar(0.75);
          vehicleRig.add(sm.mesh);
          // Twin spinning stern propellers make the ship feel powered and alive.
          [-0.72, 0.72].forEach((side, idx) => {
            const prop = new THREE.Group();
            prop.position.set(side, 0.12, -2.35);
            const hub = new THREE.Mesh(
              new THREE.CylinderGeometry(0.12, 0.16, 0.28, 12),
              new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.22 })
            );
            hub.rotation.x = Math.PI / 2;
            prop.add(hub);
            for (let blade = 0; blade < 3; blade++) {
              const fin = new THREE.Mesh(
                new THREE.BoxGeometry(0.12, 0.82, 0.09),
                new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.28 })
              );
              fin.rotation.z = blade * Math.PI * 2 / 3;
              fin.position.y = 0.34;
              prop.add(fin);
            }
            vehicleRig.add(prop);
            boatPropellers.push(prop);
            const lamp = new THREE.Mesh(
              new THREE.SphereGeometry(0.12, 10, 8),
              new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x22d3ee : 0xfb7185 })
            );
            lamp.position.set(side * 1.18, 0.72, -2.05);
            vehicleRig.add(lamp);
          });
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
      const BOAT_ABILITIES = {
        hydrofoil: { name:'AFTERBURNER', desc:'3.5s turbo boost', cooldown:12, role:'SPEED INTERCEPTOR' },
        cruiser: { name:'HEAVY BROADSIDE', desc:'Burst of heavy deck shells', cooldown:14, role:'ARMOURED GUNSHIP' },
        yacht: { name:'GOLDEN REPAIR', desc:'Restore 35% hull integrity', cooldown:22, role:'LUXURY SUPPORT' },
        destroyer: { name:'MISSILE STORM', desc:'Launch a six-missile salvo', cooldown:18, role:'MISSILE DESTROYER' },
        catamaran: { name:'SONAR SWARM', desc:'Four homing torpedoes', cooldown:16, role:'DUAL-HULL STRIKER' },
        galleon: { name:'KING’S BROADSIDE', desc:'Devastating port and starboard volley', cooldown:20, role:'HEAVY SAILING WARSHIP' }
      };
      let boatShot = 0;
      let mechJetFlames = [];
      let mechFlightBinders = [];
      let boatPropellers = [];
      let boatWakeTimer = 0;
      let tankExhaustTimer = 0;
      let mechStepPulse = 0;
      let tankTrackWheels = [];
      let tankTurret = null, tankGun = null, tankFlash = null, tankTreads = [], tankRecoil = 0, tankPrevYaw = 0, mechRig = null;
      const tankTrackPh = [0, 0];
      let mechAnimParts = [];
      let mechHeadGroup = null;
      let mechJetTrailTimer = 0;
      let mechFlightCooldown = 0;
      let tankAbilityCooldown = 0;
      let boatAbilityCooldown = 0;
      let boatBoostTimer = 0;
      // Explicitly initialize the HUD refresh accumulator (avoid an implicit global).
      let vehicleHudRefresh = 0;
      let boatHudRefresh = 0;
      function activateBoatAbility() {
        if (state.vehicleType !== 'boat' || boatAbilityCooldown > 0) return;
        const kind = BOAT_KINDS[state.selectedBoatIdx % 6];
        const ability = BOAT_ABILITIES[kind];
        const forward = new THREE.Vector3(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y)).normalize();
        const mod = MOD_MODELS[state.selectedModIdx] || { bonusDmg:0 };
        const base = BOAT_MODELS[state.selectedBoatIdx].dmg + mod.bonusDmg;
        const origin = boatLocal(0, 1.5, 2.2);
        if (kind === 'hydrofoil') {
          boatBoostTimer = 3.5;
          player.velX += forward.x * 34; player.velZ += forward.z * 34;
          spawnShockwave(origin, 0x38bdf8, 5.5); spawnDust(origin, 0x7dd3fc, 18);
        } else if (kind === 'cruiser') {
          for (let i=0;i<5;i++) fireBoatWeapon(forward, mod);
          spawnShockwave(origin, 0xfb923c, 4.5);
        } else if (kind === 'yacht') {
          state.hp = Math.min(state.maxHp, state.hp + Math.ceil(state.maxHp * 0.35));
          spawnShockwave(origin, 0xfacc15, 6); spawnDust(origin, 0xfef08a, 16);
          showToast('✨ GOLDEN REPAIR: Hull restored!');
        } else if (kind === 'destroyer') {
          [-1.35,-0.8,-0.27,0.27,0.8,1.35].forEach(x => {
            const m = boatLocal(x, 2.0, 1.7);
            const b = spawnBullet(m, forward.clone().add(new THREE.Vector3(x*0.035,0.08,0)).normalize(), 58, base*3.4, 0xfb7185, 0.24);
            b.home=true; b.spd=78; b.turn=5.5; b.life=4.2; b.mesh.scale.set(.65,.65,2.8); b.mesh.lookAt(m.clone().add(forward));
          });
          spawnShockwave(origin, 0xfb7185, 4.8);
        } else if (kind === 'catamaran') {
          [-0.9,-0.3,0.3,0.9].forEach(x => {
            const m=boatLocal(x,2.25,1.6), b=spawnBullet(m,forward,64,base*3.0,0x22d3ee,.25);
            b.home=true; b.spd=82; b.turn=7; b.life=4.5; b.mesh.scale.set(.6,.6,2.5); b.mesh.lookAt(m.clone().add(forward));
          });
          spawnShockwave(origin,0x22d3ee,4.2);
        } else if (kind === 'galleon') {
          const right = new THREE.Vector3(forward.z,0,-forward.x);
          [-1,1].forEach(side => {
            const dir=right.clone().multiplyScalar(side).add(forward.clone().multiplyScalar(.22)).normalize();
            for(let i=0;i<6;i++){
              const m=boatLocal(side*2.3,0.85,1.8-i*.65);
              spawnBullet(m,dir,88,base*2.1,0xfbbf24,.48);
              spawnDust(m,0xfef3c7,3);
            }
          });
          spawnShockwave(origin,0xfbbf24,5.5);
        }
        boatAbilityCooldown = ability.cooldown;
        updateHud();
        if (kind !== 'yacht') showToast(`⚓ ${ability.name} ACTIVATED!`);
      }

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
        try { window.NUGGIE_STORY && NUGGIE_STORY.onShipSunk(sh); } catch (e) {}
        }
      }

      function createKartMesh(primaryHex, trimHex) {
        const kart = new THREE.Group();
        const kartSurf = makeSurfaceSet('kart', 7);
        const bodyMat = new THREE.MeshPhysicalMaterial({
          color: primaryHex, map: kartSurf.map, roughnessMap: kartSurf.roughnessMap,
          bumpMap: kartSurf.bumpMap, bumpScale: 0.01,
          metalness: 0.4, roughness: 0.85, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5
        });
        const trimMat = new THREE.MeshPhysicalMaterial({ color: trimHex, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.4 });
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.08 });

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

      let fifaState = { active: false, ball: null, ballVel: new THREE.Vector3(), players: [], scoreYou: 0, scoreCpu: 0 };
      let sectorBuildVersion = 0, sectorLoading = false, runtimeStarted = false;
      const COMBO = { n: 0, t: 0, best: 0, mult: 1 };
      function comboMult() { return COMBO.mult; }
      function comboKill() {
        COMBO.n++; COMBO.t = 4.0;
        COMBO.mult = Math.min(5, 1 + Math.floor(COMBO.n / 2));
        if (COMBO.n > COMBO.best) COMBO.best = COMBO.n;
        try {
          if (!window.__comboEl) {
            const el = document.createElement('div');
            el.id = 'combo-badge';
            document.body.appendChild(el);
            window.__comboEl = el;
          }
          const el = window.__comboEl;
          el.textContent = COMBO.n > 1 ? `🔥 ${COMBO.n} KILL COMBO  •  x${COMBO.mult} COINS` : '';
          el.style.opacity = COMBO.n > 1 ? '1' : '0';
          el.style.animation = 'none';
          void el.offsetWidth;
          el.style.animation = 'comboPop .28s ease-out';
        } catch (e) {}
      }
      function comboDecay(dt) {
        if (COMBO.n === 0) return;
        COMBO.t -= dt;
        if (COMBO.t <= 0) {
          COMBO.n = 0; COMBO.mult = 1;
          if (window.__comboEl) window.__comboEl.style.opacity = '0';
        }
      }
      let gardenState = { active: false };
      let kaijuState = { active: false, kaiju: null, rig: null, phase: 1, walkT: 0, kneelT: 0, cleared: false, buildings: [], breathCd: 4 };
      let trainState = { active: false, cars: [], bossSpawned: false, cleared: false, detachT: -1, t: 0 };
      let mirrorState = { active: false, clone: null, echoes: [], phase: 1, telCd: 3, hist: [] };
      window.__dbg = () => ({ kaiju: kaijuState, train: trainState, mirror: mirrorState, doorCooldown: state.hubDoorCooldown });
      window.__info = () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures });
      let parkState = { active: false };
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

      // Smooth Multi-Biome Heightmap (900x900m Land + Giant Open Ocean)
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

      // Distinct Enemy Archetypes loaded cleanly from characters/enemies.js
      const ENEMY_ARCHETYPES = window.NUGGIE_ENEMIES || {
        raider:   { skin: 4, hp: 230, speed: 6.4, fireRate: 1.85, damage: 10, color: 0xef4444, scale: 1.0 }
      };

      function spawnEnemy(x, z, name, isBoss = false, bossTitle = '', archetype = 'raider', characterId = '') {
        const cfg = ENEMY_ARCHETYPES[archetype] || ENEMY_ARCHETYPES.raider;
        const customProf = (characterId && window.NUGGIE_CHARACTERS) ? window.NUGGIE_CHARACTERS.getProfile(characterId) : null;
        const prof = customProf || cfg;
        const en = window.NUGGIE_CHARACTERS
          ? window.NUGGIE_CHARACTERS.build(THREE, prof, { isEnemy: true, scale: isBoss ? Math.max(1.55, prof.scale || 1.7) : (prof.scale || cfg.scale) })
          : createNuggieCharacter(NUGGIE_SKINS[isBoss ? 9 : cfg.skin], true, isBoss ? 1.85 : cfg.scale);
        en.root.position.set(x, getTerrainHeight(x, z), z);
        const hb = createHealthBar();
        hb.position.y = isBoss ? 2.65 : 2.35 * (cfg.scale || 1);
        en.root.add(hb);
        levelGroup.add(en.root);

        const maxHp = isBoss ? 2400 : cfg.hp;
        const enemyObj = {
          ...en,
          name: bossTitle || name,
          isBoss,
          archetype,
          moveSpeed: cfg.speed,
          fireRate: cfg.fireRate,
          bulletDamage: cfg.damage,
          bulletColor: cfg.color,
          hp: maxHp,
          maxHp,
          hb,
          shootCd: 1.0 + Math.random(),
          strafeDir: Math.random() < 0.5 ? 1 : -1
        };
        enemies.push(enemyObj);
        try { window.NUGGIE_STORY && NUGGIE_STORY.onEnemySpawn(enemyObj); } catch (e) {}
        if (isBoss) { try { META.radio('Heavy signature detected. ' + (bossTitle || name) + ' is awake.'); } catch (e) {} }
        return enemyObj;
      }

      function spawnExpandedFieldEnemies() {
        // Enemy patrols occupy the expanded landmass, with clear gaps between squads.
        const patrols = [
          [-365, 330, 'Dustland Scout', 'scout'], [-305, 245, 'Dustland Sniper', 'sniper'],
          [-235, 365, 'Cinder Pyro', 'pyro'], [-145, 300, 'Frostline Raider', 'frost'],
          [-55, 375, 'Thunder Shock Trooper', 'shock'], [65, 350, 'Ironhide Juggernaut', 'juggernaut'],
          [170, 370, 'Highland Scout', 'scout'], [275, 325, 'Canyon Sniper', 'sniper'],
          [365, 245, 'Ashen Pyro', 'pyro'], [330, 130, 'Glacier Raider', 'frost'],
          [245, 25, 'Volt Shock Trooper', 'shock'], [355, -65, 'Ironhide Juggernaut', 'juggernaut'],
          [-365, 95, 'Westwood Raider', 'raider'], [-300, -20, 'Shadow Scout', 'scout'],
          [-245, 145, 'Ember Pyro', 'pyro'], [-170, 205, 'Frostline Sniper', 'sniper'],
          [-70, 230, 'Storm Trooper', 'shock'], [45, 260, 'Royal Juggernaut', 'juggernaut'],
          [155, 215, 'Highland Raider', 'raider'], [260, 225, 'Cobalt Scout', 'scout'],
          [370, 5, 'Cinder Sniper', 'sniper'], [-360, -75, 'Glacier Raider', 'frost'],
          [-260, -145, 'Thunder Pyro', 'pyro'], [-145, -35, 'Obsidian Raider', 'raider'],
          [135, -130, 'Volt Scout', 'scout'], [245, -95, 'Frostline Juggernaut', 'juggernaut']
        ];
        patrols.forEach(([x,z,name,kind]) => spawnEnemy(x, z, name, false, '', kind));
      }

      function spawnDust(origin, colorHex, count = 4) {
        if (window.NUGGIE_PERF) {
          window.NUGGIE_PERF.spawnDust(THREE, levelGroup, particles, origin, colorHex, count);
        }
      }

      function spawnBullet(origin, dir, speed, dmg, colorHex, radius = 0.22) {
        const m = new THREE.Mesh(
          __bg(radius),
          __bm(colorHex)
        );
        m.position.copy(origin);
        levelGroup.add(m);
        const bo = { mesh: m, vel: dir.clone().multiplyScalar(speed), dmg, life: 1.8, alive: true }; bullets.push(bo); return bo;
      }

      function spawnEnemyBullet(origin, dir, speed, dmg, colorHex) {
        const m = new THREE.Mesh(
          __bg(0.24),
          __bm(colorHex)
        );
        m.position.copy(origin);
        levelGroup.add(m);
        enemyBullets.push({ mesh: m, vel: dir.clone().multiplyScalar(speed), dmg, life: 2.2 });
      }

      // ===== DYNAMIC FX LIGHT POOL: muzzle flashes, plasma, explosions =====
      const FX_LIGHTS = [];
      for (let i = 0; i < 6; i++) {
        const l = new THREE.PointLight(0xffffff, 0, 22, 2);
        l.visible = false; scene.add(l);
        FX_LIGHTS.push({ l, life: 0, max: 1, peak: 0 });
      }
      let fxLightIdx = 0;
      function fxLightPulse(pos, colorHex, intensity, dist, life) {
        const slot = FX_LIGHTS[fxLightIdx++ % FX_LIGHTS.length];
        slot.l.position.copy(pos);
        slot.l.color.setHex(colorHex);
        slot.l.distance = dist || 22;
        slot.l.intensity = intensity;
        slot.l.visible = true;
        slot.peak = intensity; slot.life = slot.max = life || 0.3;
      }
      function updateFxLights(dt) {
        for (let i = 0; i < FX_LIGHTS.length; i++) {
          const s = FX_LIGHTS[i];
          if (!s.l.visible) continue;
          s.life -= dt;
          const k = Math.max(0, s.life / s.max);
          s.l.intensity = s.peak * k * k;
          if (s.life <= 0) { s.l.visible = false; s.l.intensity = 0; }
        }
      }
      function spawnSparks(origin, colorHex, count = 8, spread = 4) {
        if (window.NUGGIE_PERF) {
          window.NUGGIE_PERF.spawnSparks(THREE, levelGroup, particles, origin, colorHex, count, spread);
        }
      }

      function spawnShockwave(origin, colorHex, maxScale = 6) {
        if (window.NUGGIE_PERF) {
          window.NUGGIE_PERF.spawnShockwave(THREE, levelGroup, shockwaves, origin, colorHex, maxScale, fxLightPulse, spawnSparks);
        }
      }

      function updateHud() {
        const secEl = document.getElementById('hud-sector');
        const coinEl = document.getElementById('hud-coins');
        const hpEl = document.getElementById('hud-hp');
        const gunEl = document.getElementById('hud-gun');
        const coreEl = document.getElementById('hud-core');
        const powerEl = document.getElementById('hud-power');
        const progEl = document.getElementById('hud-progress');
        const wBtn = document.getElementById('btn-weapon-label');
        const rightActions = document.getElementById('right-actions');
        const mechActions = document.getElementById('mech-actions');
        const tankActions = document.getElementById('tank-actions');
        const driveHint = document.getElementById('vehicle-drive-hint');

        if (secEl) secEl.textContent = SECTOR_NAMES[state.sector].toUpperCase();
        if (coinEl) coinEl.textContent = state.coins.toLocaleString();
        if (hpEl) hpEl.textContent = Math.ceil(state.hp).toLocaleString();

        const gun = GUN_MODELS[state.selectedGunIdx] || GUN_MODELS[0];
        if (gunEl) {
          gunEl.textContent = state.reloadingTimer > 0
            ? 'Reloading...'
            : `${state.ammo}/${state.maxAmmo}`;
        }

        // Context-aware top HUD: hide Hub stats outside Sector 0 & hide Ammo in non-combat modes
        const topHud = document.getElementById('top-hud');
        if (topHud) {
          const inHub = state.sector === 0;
          const nonCombatHud = state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6;
          const setVis = (k, show) => {
            const el = topHud.querySelector(`[data-hud="${k}"]`);
            if (el) el.style.display = show ? 'flex' : 'none';
          };
          setVis('core', inHub);
          setVis('power', inHub);
          setVis('gun', !nonCombatHud);
          const visCount = 2 + (inHub ? 2 : 0) + (!nonCombatHud ? 1 : 0);
          topHud.style.gridTemplateColumns = `repeat(${visCount}, minmax(0, 1fr))`;
        }

        const usedMW = hubDefenseState.turrets.reduce((s, t) => s + t.mw, 0) + hubDefenseState.barricades.reduce((s, b) => s + b.mw, 0);
        if (coreEl) coreEl.textContent = `${Math.ceil(state.hubCoreHp)}/${state.hubCoreMaxHp}`;
        if (powerEl) powerEl.textContent = `${usedMW}/${state.hubReactorCap} MW`;
        if (progEl) {
          const isNight = state.hubDayTime >= state.hubDayLength * 0.55;
          if (state.sector === 2 && racingState.active) {
            progEl.textContent = racingState.finished
              ? `🏁 GRAND PRIX COMPLETE • PLACE ${racingState.rank} • 🪙 ${state.coins.toLocaleString()}`
              : `🏁 LAP ${racingState.lap}/${racingState.maxLaps} • RANK ${racingState.rank} • ⚡ ${Math.round(Math.abs(racingState.kartSpeed))} KM/H • ${racingState.heldItem ? '🎁 ' + racingState.heldItem.toUpperCase() : 'ITEM: NONE'}`;
          } else if (state.sector === 3 && horrorState.active) {
            progEl.textContent = `🕯️ SOUL LANTERNS ${horrorState.collected}/${horrorState.total} • 👻 SPECTERS ${horrorState.collected >= horrorState.total ? 'BANISHED' : 'HUNTING'} • 🪙 ${state.coins.toLocaleString()}`;
          } else if (state.sector === 4 && fifaState.active) {
            progEl.textContent = `⚽ NUGGIES ${fifaState.scoreYou} — ${fifaState.scoreCpu} RIVALS • POWER SHOT: GET CLOSE + FIRE`;
          } else if (state.sector === 7 && gardenState.active) {
            progEl.textContent = `🌹 GRAVE BLOOMS ${gardenState.collected}/${gardenState.total} • ${gardenState.cleared ? '🌸 GARDEN PURIFIED' : '☠️ ROT FOG ACTIVE — HOLD THE SANCTUARY'} • 🪙 ${state.coins.toLocaleString()}`;
          } else if (state.sector === 8 && parkState.active) {
            progEl.textContent = `🎟️ GOLDEN TICKETS ${parkState.collected}/${parkState.total} • ${parkState.cleared ? '🎪 PARK CONQUERED' : '🎢 DODGE THE COASTER'} • 🪙 ${state.coins.toLocaleString()}`;
          } else if (state.sector === 6 && parkourState.active) {
            progEl.textContent = `☁️ SKY PARKOUR • CP ${parkourState.stage + 1}/${parkourState.platforms.length} • ⏱️ ${(parkourState.runTime || 0).toFixed(2)}s • 🏅 PB ${(parkourState.pb || 0).toFixed(2)}s • 🏆 SUMMIT`;
          } else {
            progEl.textContent = state.sector === 0
              ? `${isNight ? '🌙' : '☀️'} Day ${state.hubDay} • 🏔️ ${TERRAIN_38_LIST[state.activeTerrainIdx]}`
              : `🌍 ${SECTOR_NAMES[state.sector]} • 🪙 ${state.coins.toLocaleString()}`;
          }
        }

        if (wBtn) {
          wBtn.textContent = state.vehicleType === 'mech'
            ? `🤖 ${MECH_MODELS[state.selectedMechIdx].name} • ${MECH_MODELS[state.selectedMechIdx].weapon}`
            : state.vehicleType === 'tank'
            ? `🚜 ${TANK_MODELS[state.selectedTankIdx].name} • ${TANK_MODELS[state.selectedTankIdx].weapon}`
            : state.vehicleType === 'boat'
            ? `🚤 ${BOAT_MODELS[state.selectedBoatIdx].name}`
            : state.weaponMode === 'melee'
            ? `⚔️ ${MELEE_MODELS[state.selectedMeleeIdx].name}`
            : `🔫 ${gun.name}`;
        }

        const isBoat = state.vehicleType === 'boat';
        document.body.classList.toggle('boat-mode', isBoat);
        const bridgeName = document.getElementById('boat-hud-name');
        const bridgeWeapon = document.getElementById('boat-hud-weapon');
        const bridgeSpeed = document.getElementById('boat-hud-speed');
        const bridgeClass = document.getElementById('boat-hud-class');
        const bridgeAbility = document.getElementById('boat-hud-ability');
        const abilityBtn = document.getElementById('boat-ability-btn');
        const abilityDesc = document.getElementById('boat-ability-desc');
        if (isBoat) {
          const kind = BOAT_KINDS[state.selectedBoatIdx % 6];
          const ability = BOAT_ABILITIES[kind];
          if (bridgeName) bridgeName.textContent = BOAT_MODELS[state.selectedBoatIdx].name.toUpperCase();
          if (bridgeWeapon) bridgeWeapon.textContent = BOAT_WEAPON_TEXT[kind].toUpperCase();
          if (bridgeSpeed) bridgeSpeed.textContent = `⚡ SPEED ${Math.round(Math.hypot(player.velX,player.velZ))}`;
          if (bridgeClass) bridgeClass.textContent = `⚓ ${ability.role}`;
          if (bridgeAbility) bridgeAbility.textContent = boatAbilityCooldown > 0 ? `⏳ ${Math.ceil(boatAbilityCooldown)}s` : '✦ ABILITY READY';
          if (abilityBtn) {
            abilityBtn.disabled = boatAbilityCooldown > 0;
            abilityBtn.innerHTML = boatAbilityCooldown > 0 ? `⏳<br>${Math.ceil(boatAbilityCooldown)}s` : `⚡<br>${ability.name}`;
          }
          if (abilityDesc) abilityDesc.textContent = ability.desc;
        }

        const sectorBtns = document.querySelectorAll('#sector-bar .drawer-item');
        sectorBtns.forEach((b, i) => b.classList.toggle('active', i === state.sector));

        if (driveHint) driveHint.style.display = (state.vehicleType === 'tank' || state.vehicleType === 'mech') ? 'block' : 'none';
        if (rightActions && mechActions) {
          if (state.vehicleType === 'mech') {
            rightActions.style.display = 'none';
            mechActions.style.display = 'grid';
          } else {
            rightActions.style.display = 'grid';
            mechActions.style.display = 'none';
          }
          if (tankActions) tankActions.style.display = state.vehicleType === 'tank' ? 'grid' : 'none';
        }
        const mechSpecial = document.getElementById('btn-mech-ability');
        if (mechSpecial && state.vehicleType === 'mech') mechSpecial.innerHTML = `✦<br>${mechFlightCooldown>0?Math.ceil(mechFlightCooldown)+'s':'SPECIAL'}`;
        const tankSpecial = document.getElementById('btn-tank-special');
        if (tankSpecial && state.vehicleType === 'tank') tankSpecial.innerHTML = `✦<br>${tankAbilityCooldown>0?Math.ceil(tankAbilityCooldown)+'s':'SPECIAL'}`;

        // Context-smart touch buttons & desktop control bar
        if (rightActions && state.vehicleType === 'none') {
          const bScope = document.getElementById('btn-scope');
          const bJump = document.getElementById('btn-jump');
          const bReload = document.getElementById('btn-reload');
          const bSwap = document.getElementById('btn-swap');
          const bSprint = document.getElementById('btn-sprint');
          const bErase = document.getElementById('btn-erase');
          const bFire = document.getElementById('btn-fire');
          const nonCombat = state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6;
          rightActions.classList.toggle('mode-simple', nonCombat);
          if (bScope) bScope.style.display = (!nonCombat && state.weaponMode === 'gun' && (state.sector === 0 || state.sector === 1 || state.sector === 5)) ? 'flex' : 'none';
          if (bReload) bReload.style.display = (!nonCombat && state.weaponMode === 'gun') ? 'flex' : 'none';
          if (bSwap) {
            bSwap.style.display = nonCombat ? 'none' : 'flex';
            bSwap.innerHTML = state.weaponMode === 'gun' ? '⚔️<br>MELEE' : '🔫<br>GUN';
          }
          if (bErase) bErase.style.display = nonCombat ? 'none' : 'flex';
          if (bSprint) {
            bSprint.style.display = nonCombat ? 'flex' : 'none';
            bSprint.innerHTML = state.sector === 2 ? '⚡<br>DRIFT' : '💨<br>SPRINT';
          }
          if (bJump) bJump.style.display = state.sector === 2 ? 'none' : 'flex';
          if (bFire) {
            bFire.innerHTML = state.sector === 2 ? '🎁<br>ITEM'
              : state.sector === 4 ? '⚽<br>KICK'
              : state.sector === 3 ? '🔦<br>BEAM'
              : state.sector === 6 ? '💨<br>DASH'
              : state.weaponMode === 'melee' ? '⚔️<br>SLASH'
              : '🔥<br>FIRE';
          }
        }
        if (window.updateControlsUi) window.updateControlsUi();
      }

      async function buildSector(idx) {
        const buildVersion = ++sectorBuildVersion;
        sectorLoading = true;
        state.sector = idx;
        try { META.onSectorBuild(idx); } catch (e) {}
        while (levelGroup.children.length > 0) levelGroup.remove(levelGroup.children[0]);
        const tycoonOverlay = document.getElementById('tycoon-overlay');
        if (tycoonOverlay) tycoonOverlay.innerHTML = '';

        enemies = [];
        bullets.forEach(b => { b.alive = false; });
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
        kaijuState = { active: false, kaiju: null, rig: null, phase: 1, walkT: 0, kneelT: 0, cleared: false, buildings: [], breathCd: 4 };
        trainState = { active: false, cars: [], bossSpawned: false, cleared: false, detachT: -1, t: 0 };
        mirrorState = { active: false, clone: null, echoes: [], phase: 1, telCd: 3, hist: [] };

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
          // SECTOR 0: 900x900 EXPANDED MULTI-BIOME WORLD + HUB BASE DEFENSE
          // ========================================================
          const geo = await fxBuildTerrainGeometry(buildVersion);
          if (!geo) return;
          if (!await fxShadeTerrain(geo, buildVersion)) return;

          const terSurf = makeSurfaceSet('terrain', 3);
          const terrainMesh = new THREE.Mesh(
            geo,
            new THREE.MeshStandardMaterial({
              vertexColors: true, map: terSurf.map, bumpMap: terSurf.bumpMap, bumpScale: 0.3,
              roughnessMap: terSurf.roughnessMap, roughness: 1.0, metalness: 0.03
            })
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

          for (let sIdx = 0; sIdx < shipConfigs.length; sIdx++) {
            const sc = shipConfigs[sIdx];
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
            if ((sIdx & 3) === 3) {
              await yieldToBrowser();
              if (buildVersion !== sectorBuildVersion) return;
            }
          }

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

          if (!await fxBuildVegetation(levelGroup, buildVersion)) return;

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
          spawnExpandedFieldEnemies();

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
            levelGroup.add(deadTree); deadTree.userData.ph = tIdx; fxSwayers.push(deadTree);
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

        } else if (idx === 7) {
          // ========================================================
          // SECTOR 7: DEATH GARDEN — OVERGROWN GRAVEYARD
          // ========================================================
          gardenState = {
            active: true, blooms: [], chompers: [], fog: [], collected: 0, total: 5,
            bossSpawned: false, sanctuaryR: 8.5, rotTick: 0, cleared: false
          };

          // Drifting rot fog
          for (let i = 0; i < 10; i++) {
            const fp = new THREE.Mesh(
              new THREE.CircleGeometry(8 + Math.random() * 9, 12),
              new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0x7c3aed : 0x4c1d95, transparent: true, opacity: 0.16, depthWrite: false })
            );
            fp.rotation.x = -Math.PI / 2;
            const fx2 = (Math.random() - 0.5) * 120, fz2 = (Math.random() - 0.5) * 120;
            fp.position.set(fx2, getTerrainHeight(fx2, fz2) + 0.14, fz2);
            levelGroup.add(fp);
            gardenState.fog.push({ mesh: fp, phase: Math.random() * 6, ox: fx2, oz: fz2 });
          }

          // Tombstone field
          const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92, metalness: 0.05 });
          const stoneGeo = new THREE.BoxGeometry(0.9, 1.7, 0.26);
          const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, 54);
          stones.castShadow = false; stones.receiveShadow = true;
          const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3(1, 1, 1);
          let _si = 0;
          for (let i = 0; i < 54; i++) {
            const sx = (Math.random() - 0.5) * 122, sz = (Math.random() - 0.5) * 122;
            if (Math.hypot(sx, sz) < 11) continue;
            _e.set((Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.2);
            _q.setFromEuler(_e);
            _v3.set(sx, getTerrainHeight(sx, sz) + 0.7, sz);
            _s3.set(1, 0.9 + Math.random() * 0.5, 1);
            _m4.compose(_v3, _q, _s3);
            stones.setMatrixAt(_si++, _m4);
          }
          stones.count = _si;
          stones.instanceMatrix.needsUpdate = true;
          levelGroup.add(stones);

          // Dead trees
          const deadBark = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.95 });
          for (let i = 0; i < 14; i++) {
            const tree = new THREE.Group();
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 5.5, 7), deadBark);
            trunk.position.y = 2.7; tree.add(trunk);
            for (let b = 0; b < 3; b++) {
              const br = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.19, 2.6, 5), deadBark);
              br.position.set(0, 3.3 + b * 0.8, 0);
              br.rotation.z = (Math.random() - 0.5) * 1.7;
              br.rotation.x = (Math.random() - 0.5) * 1.7;
              tree.add(br);
            }
            const tx = (Math.random() - 0.5) * 116, tz = (Math.random() - 0.5) * 116;
            tree.position.set(tx, getTerrainHeight(tx, tz), tz);
            tree.userData.ph = Math.random() * 6;
            levelGroup.add(tree);
            fxSwayers.push(tree);
          }

          // Man-eating plants
          for (let i = 0; i < 10; i++) {
            const g = new THREE.Group();
            const stemMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 });
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.52, 2.3, 8), stemMat);
            stem.position.y = 1.15; g.add(stem);
            const head = new THREE.Group(); head.position.y = 2.5;
            const jawMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5, emissive: 0x064e3b, emissiveIntensity: 0.3 });
            const jawU = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.5, 9), jawMat);
            jawU.position.y = 0.5; jawU.rotation.x = Math.PI;
            const jawL = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.5, 9), jawMat);
            jawL.position.y = -0.5;
            const teeth = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 5), new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0.4 }));
            teeth.position.set(0, 0.02, 0.7); jawU.add(teeth.clone());
            head.add(jawU, jawL); g.add(head);
            const px = Math.cos(i / 10 * Math.PI * 2) * (26 + (i % 3) * 12) + (Math.random() - 0.5) * 8;
            const pz = Math.sin(i / 10 * Math.PI * 2) * (26 + (i % 3) * 12) + (Math.random() - 0.5) * 8;
            g.position.set(px, getTerrainHeight(px, pz), pz);
            levelGroup.add(g);
            gardenState.chompers.push({ grp: g, head, jawU, jawL, phase: Math.random() * 6, cd: 0, home: g.position.clone() });
          }

          // Grave Blooms (collectibles)
          for (let i = 0; i < 5; i++) {
            const bloom = new THREE.Mesh(
              new THREE.IcosahedronGeometry(0.78, 0),
              new THREE.MeshStandardMaterial({ color: 0xf9a8d4, emissive: 0xd946ef, emissiveIntensity: 1.2, roughness: 0.35 })
            );
            const ang = i / 5 * Math.PI * 2 + 0.4;
            const bx = Math.cos(ang) * 48, bz = Math.sin(ang) * 48;
            bloom.position.set(bx, getTerrainHeight(bx, bz) + 1.5, bz);
            levelGroup.add(bloom);
            const halo = new THREE.PointLight(0xd946ef, 2.4, 15);
            halo.position.copy(bloom.position);
            levelGroup.add(halo);
            gardenState.blooms.push({ mesh: bloom, halo, taken: false });
          }

          // Sanctuary ring at the spawn point
          const sanct = new THREE.Mesh(
            new THREE.RingGeometry(7.4, 8.5, 44),
            new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
          );
          sanct.rotation.x = -Math.PI / 2; sanct.position.y = 0.1;
          levelGroup.add(sanct);
          gardenState.sanctMesh = sanct;
          const sanctLight = new THREE.PointLight(0x34d399, 4, 22);
          sanctLight.position.set(0, 3, 0); levelGroup.add(sanctLight);

          spawnEnemy(-22, -36, 'Rotting Gardener', false);
          spawnEnemy(24, -30, 'Rotting Gardener', false);
          spawnEnemy(38, 22, 'Bone Hound', false, '', 'raider');
          showToast('🌹 DEATH GARDEN — Gather 5 Grave Blooms. Stand in the green sanctuary to purge the rot!');

        } else if (idx === 8) {
          // ========================================================
          // SECTOR 8: CARNIVAL OF RUIN — ABANDONED AMUSEMENT PARK
          // ========================================================
          parkState = { active: true, tickets: [], collected: 0, total: 6, dodgems: [], bossSpawned: false, cartT: 0, cleared: false };

          // ---- Ferris wheel ----
          const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.35 });
          const wheelRoot = new THREE.Group();
          const hub = new THREE.Group();
          wheelRoot.add(hub);
          for (let r = 0; r < 2; r++) {
            const rim = new THREE.Mesh(new THREE.TorusGeometry(13, 0.34, 8, 52), metalMat);
            rim.position.z = r === 0 ? -1.3 : 1.3;
            hub.add(rim);
          }
          const gondolas = [];
          const gondCols = [0xef4444, 0x22d3ee, 0xfacc15, 0xa855f7, 0x22c55e, 0xf97316];
          for (let i = 0; i < 12; i++) {
            const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.16, 26, 0.16), metalMat);
            spoke.rotation.z = (i / 12) * Math.PI * 2;
            hub.add(spoke);
            if (i % 2 === 0) {
              const gond = new THREE.Group();
              const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.1, 2.3), new THREE.MeshStandardMaterial({ color: gondCols[i % 6], metalness: 0.4, roughness: 0.45, emissive: gondCols[i % 6], emissiveIntensity: 0.18 }));
              const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.9, 4), metalMat);
              roof.position.y = 1.5; roof.rotation.y = Math.PI / 4;
              gond.add(cab, roof);
              gond.position.set(Math.cos(i / 12 * Math.PI * 2) * 13, Math.sin(i / 12 * Math.PI * 2) * 13, 0);
              hub.add(gond);
              gondolas.push({ node: gond, ang: i / 12 * Math.PI * 2 });
            }
          }
          wheelRoot.position.set(-48, 15.6, -46);
          levelGroup.add(wheelRoot);
          for (const sx of [-5.2, 5.2]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 17, 8), metalMat);
            leg.position.set(-48 + sx, 8.2, -46);
            leg.rotation.z = sx > 0 ? -0.28 : 0.28;
            levelGroup.add(leg);
          }
          parkState.wheelHub = hub;
          parkState.gondolas = gondolas;

          // ---- Roller coaster ----
          const trackPts = [];
          for (let i = 0; i < 30; i++) {
            const a = i / 30 * Math.PI * 2;
            trackPts.push(new THREE.Vector3(Math.cos(a) * 30, 1.6 + Math.sin(a * 3) * 2.6 + 2.4, Math.sin(a) * 21 - 6));
          }
          const curve = new THREE.CatmullRomCurve3(trackPts, true);
          const trackMesh = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 140, 0.3, 8, true),
            new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.9, roughness: 0.3 })
          );
          levelGroup.add(trackMesh);
          const cart = new THREE.Group();
          const cartBody = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.2, 3.3), new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x7c2d12, emissiveIntensity: 0.4, metalness: 0.5, roughness: 0.4 }));
          cartBody.position.y = 0.6;
          cart.add(cartBody);
          levelGroup.add(cart);
          parkState.curve = curve;
          parkState.cart = cart;

          // ---- Carousel ----
          const carousel = new THREE.Group();
          const base = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.7, 26), new THREE.MeshStandardMaterial({ color: 0x6d28d9, metalness: 0.5, roughness: 0.4 }));
          carousel.add(base);
          const poleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.3, emissive: 0x78350f, emissiveIntensity: 0.3 });
          for (let i = 0; i < 8; i++) {
            const a = i / 8 * Math.PI * 2;
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.4, 6), poleMat);
            pole.position.set(Math.cos(a) * 4.6, 2.6, Math.sin(a) * 4.6);
            const horse = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 2.1), new THREE.MeshStandardMaterial({ color: [0xf9a8d4, 0xfde68a, 0x7dd3fc][i % 3], roughness: 0.5 }));
            horse.position.set(Math.cos(a) * 4.6, 1.6, Math.sin(a) * 4.6);
            horse.rotation.y = -a;
            carousel.add(pole, horse);
          }
          const canopy = new THREE.Mesh(new THREE.ConeGeometry(7.4, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.6, emissive: 0x450a0a, emissiveIntensity: 0.3 }));
          canopy.position.y = 5.4; carousel.add(canopy);
          carousel.position.set(42, 0.4, 36);
          levelGroup.add(carousel);
          parkState.carousel = carousel;

          // ---- Dodgem cars ----
          for (let i = 0; i < 6; i++) {
            const dm = new THREE.Mesh(
              new THREE.BoxGeometry(2.6, 1.2, 2.6),
              new THREE.MeshStandardMaterial({ color: [0xef4444, 0x22d3ee, 0xfacc15][i % 3], metalness: 0.55, roughness: 0.35, emissive: 0x111827, emissiveIntensity: 0.5 })
            );
            const dx = (Math.random() - 0.5) * 34, dz = 18 + (Math.random() - 0.5) * 30;
            dm.position.set(dx, 0.9, dz);
            levelGroup.add(dm);
            parkState.dodgems.push({ mesh: dm, vx: (Math.random() - 0.5) * 9, vz: (Math.random() - 0.5) * 9 });
          }

          // ---- Golden tickets ----
          for (let i = 0; i < 6; i++) {
            const tk = new THREE.Mesh(
              new THREE.BoxGeometry(1.1, 0.08, 0.7),
              new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.1, metalness: 0.8, roughness: 0.25 })
            );
            const tx = -58 + i * 22, tz = -20 + Math.sin(i * 1.7) * 34;
            tk.position.set(tx, getTerrainHeight(tx, tz) + 1.4, tz);
            tk.rotation.z = 0.1;
            levelGroup.add(tk);
            const tl = new THREE.PointLight(0xfacc15, 2, 12);
            tl.position.copy(tk.position); levelGroup.add(tl);
            parkState.tickets.push({ mesh: tk, halo: tl, taken: false });
          }

          spawnEnemy(-16, -20, 'Carnival Clown', false);
          spawnEnemy(18, -14, 'Carnival Clown', false);
          spawnEnemy(0, 34, 'Rusting Mascot', false, '', 'raider');
          showToast('🎡 CARNIVAL OF RUIN — Collect 6 Golden Tickets, dodge the coaster and dodgems!');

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
              const beacon = new THREE.Mesh(
                new THREE.CylinderGeometry(0.28, 0.5, 22, 8, 1, true),
                new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.18, side: THREE.DoubleSide })
              );
              beacon.position.set(sp.x, sp.y + 11, sp.z);
              levelGroup.add(beacon);
              if (!parkourState.beacons) parkourState.beacons = [];
              parkourState.beacons.push(beacon);
            }

            parkourState.platforms.push({
              mesh: plat, baseX: sp.x, y: sp.y, z: sp.z,
              halfW: sp.w * 0.54, halfD: sp.d * 0.54,
              moveX: sp.moveX, bounce: sp.bounce, cp: sp.cp, phase: i * 1.3, crumble: (i === 1 || i === 5)
            });
          });

          // Wind Tunnel Updrafts
          parkourState.updrafts = [];
          [{ x: 0, z: -20, r: 4.6, top: 11 }, { x: 0, z: -64, r: 5.2, top: 18 }].forEach(ud => {
            const col = new THREE.Mesh(
              new THREE.CylinderGeometry(ud.r, ud.r * 0.75, 16, 18, 1, true),
              new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.13, side: THREE.DoubleSide })
            );
            col.position.set(ud.x, ud.top - 8, ud.z);
            levelGroup.add(col);
            parkourState.updrafts.push(Object.assign({ mesh: col }, ud));
          });
          parkourState.runTime = 0;
          parkourState.pb = parseFloat(localStorage.getItem('nuggiesParkourPB') || '0') || 0;
          parkourState.trophyTaken = false;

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

        } else if (idx === 9) {
          // ========================================================
          // SECTOR 9: KAIJU BREACH — A COLOSSUS WALKS THE CITY
          // ========================================================
          kaijuState.active = true;
          scene.background.setHex(0x180e14);
          scene.fog = new THREE.FogExp2(0x2b1a22, 0.0068);
          hemiLight.intensity = 0.5; dirLight.intensity = 0.8; rimLight.intensity = 0.55;
          player.root.position.set(0, 0, 26);

          const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.95, metalness: 0.05 }));
          asphalt.rotation.x = -Math.PI / 2; levelGroup.add(asphalt);
          const roadMat = new THREE.MeshBasicMaterial({ color: 0x2b3446 });
          for (let i = -2; i <= 2; i++) {
            const r1 = new THREE.Mesh(new THREE.PlaneGeometry(260, 1.7), roadMat);
            r1.rotation.x = -Math.PI / 2; r1.position.set(0, 0.02, i * 44); levelGroup.add(r1);
            const r2 = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 260), roadMat);
            r2.rotation.x = -Math.PI / 2; r2.position.set(i * 44, 0.02, 0); levelGroup.add(r2);
          }

          const winCv = document.createElement('canvas'); winCv.width = 64; winCv.height = 128;
          { const g = winCv.getContext('2d'); g.fillStyle = '#080c18'; g.fillRect(0, 0, 64, 128);
            for (let y = 5; y < 126; y += 11) for (let x = 5; x < 62; x += 11) {
              const on = Math.random() > 0.45;
              g.fillStyle = on ? ['#fde68a', '#93c5fd', '#f9a8d4'][Math.floor(Math.random() * 3)] : '#1e293b';
              g.fillRect(x, y, 6, 7);
            } }
          const winTex = new THREE.CanvasTexture(winCv);
          winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping; winTex.repeat.set(2, 3);
          const bMats = [0x39404f, 0x2b3240, 0x4a4038].map(c => new THREE.MeshStandardMaterial({
            color: c, roughness: .85, metalness: .15, map: winTex, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: .45
          }));
          const spots = [];
          for (let i = 0; i < 26; i++) {
            const bx = -66 + (i % 7) * 22 + (Math.random() - .5) * 5;
            const bz = -78 + Math.floor(i / 7) * 25 + (Math.random() - .5) * 5;
            if (Math.abs(bx) < 13 && Math.abs(bz - 4) < 16) continue;
            spots.push([bx, bz]);
          }
          spots.forEach(([bx, bz], i) => {
            const h = 15 + Math.random() * 46, w = 9 + Math.random() * 6, d = 9 + Math.random() * 6;
            const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMats[i % 3]);
            b.position.set(bx, h / 2, bz); levelGroup.add(b);
            const cap = new THREE.Mesh(new THREE.BoxGeometry(w * .42, 1.2, d * .42), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: .8, roughness: .3 }));
            cap.position.set(bx, h + .6, bz); levelGroup.add(cap);
            kaijuState.buildings.push({ mesh: b, cap, x: bx, z: bz, w, d, h, down: false });
          });

          // ---------- the colossus ----------
          const kg = new THREE.Group();
          const hideMat = new THREE.MeshStandardMaterial({ color: 0x2b3a2f, roughness: .78, metalness: .28, emissive: 0x0b2016, emissiveIntensity: .5 });
          const kBody = new THREE.Mesh(new THREE.BoxGeometry(11, 15, 19), hideMat);
          kBody.position.y = 24; kg.add(kBody);
          const kChest = new THREE.Mesh(new THREE.BoxGeometry(8.5, 8, 2), new THREE.MeshStandardMaterial({ color: 0x33463a, roughness: .7, metalness: .3 }));
          kChest.position.set(0, 24, 9.6); kg.add(kChest);
          const core = new THREE.Mesh(new THREE.SphereGeometry(2.1, 18, 14), new THREE.MeshStandardMaterial({ color: 0xff5a00, emissive: 0xff5a00, emissiveIntensity: 1.2, roughness: .3 }));
          core.position.set(0, 25, 10.4); kg.add(core);
          const head = new THREE.Group();
          const skull = new THREE.Mesh(new THREE.BoxGeometry(7, 6.4, 8), hideMat);
          head.add(skull);
          const jaw = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2, 6), new THREE.MeshStandardMaterial({ color: 0x1f2c24, roughness: .85 }));
          jaw.position.set(0, -3.1, 1.6); head.add(jaw);
          [-2.1, 2.1].forEach(ex => {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(.72, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff2d2d }));
            eye.position.set(ex, .9, 3.6); head.add(eye);
            const el = new THREE.PointLight(0xff2d2d, 2.2, 16); el.position.set(ex, .9, 4.4); head.add(el);
          });
          head.position.set(0, 35, 4); kg.add(head);
          const legs = [];
          [-4.6, 4.6].forEach((lx, i) => {
            const pivot = new THREE.Group(); pivot.position.set(lx, 16, 0);
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3.4, 16, 12), hideMat);
            leg.position.y = -8; pivot.add(leg);
            const foot = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x1f2c24, roughness: .9 }));
            foot.position.set(0, -16.8, 1.6); pivot.add(foot);
            kg.add(pivot); legs.push(pivot);
          });
          [-7.6, 7.6].forEach(ax => {
            const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, 13, 10), hideMat);
            arm.position.set(ax, 24, 2); arm.rotation.z = ax > 0 ? -0.22 : 0.22; kg.add(arm);
            const claw = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.4, 8), hideMat);
            claw.position.set(ax * 1.16, 17, 2.6); claw.rotation.x = Math.PI; kg.add(claw);
          });
          for (let i = 0; i < 6; i++) {
            const spike = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5 + i * .6, 6), new THREE.MeshStandardMaterial({ color: 0x16211a, roughness: .9 }));
            spike.position.set(0, 30 + i * 1.1, -8 + i * 2.4); kg.add(spike);
          }
          const tail = new THREE.Mesh(new THREE.ConeGeometry(3.4, 22, 9), hideMat);
          tail.position.set(0, 20, -16); tail.rotation.x = -1.15; kg.add(tail);
          kg.position.set(0, 0, -46);
          kg.rotation.y = Math.PI;
          levelGroup.add(kg);

          const khb = createHealthBar(); khb.position.y = 44; khb.scale.setScalar(5.5); kg.add(khb);
          const ken = {
            root: kg, visual: kg, bodyMat: hideMat, name: 'THE BEHEMOTH — CITY BREAKER', isBoss: true,
            hp: 9000, maxHp: 9000, hb: khb, hitR: 9, hitY: 22, __custom: true,
            archetype: 'raider', bulletColor: 0xff6b1a, strafeDir: 1, moveSpeed: 0, shootCd: 99
          };
          enemies.push(ken);
          kaijuState.kaiju = ken; kaijuState.rig = kg; kaijuState.legs = legs;
          kaijuState.core = core; kaijuState.head = head; kaijuState.phase = 1;
          showToast('🏙️ KAIJU BREACH — Shoot the glowing core. Knock it into a kneel and unload!');
        } else if (idx === 10) {
          // ========================================================
          // SECTOR 10: DERELICT SKY TRAIN — ROOFTOPS AT 200 KM/H
          // ========================================================
          trainState.active = true;
          scene.background.setHex(0x07101d);
          scene.fog = new THREE.FogExp2(0x38506b, 0.0075);
          hemiLight.intensity = 0.62; dirLight.intensity = 0.9; rimLight.intensity = 0.5;

          const clouds = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshBasicMaterial({ color: 0x6b8fb5, transparent: true, opacity: .5 }));
          clouds.rotation.x = -Math.PI / 2; clouds.position.y = -40; levelGroup.add(clouds);

          const carMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: .78, roughness: .34 });
          const deckMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: .7, roughness: .45 });
          const railMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: .6, roughness: .35, emissive: 0x78350f, emissiveIntensity: .3 });
          const winMat = new THREE.MeshStandardMaterial({ color: 0x0ea5b7, emissive: 0x22d3ee, emissiveIntensity: .8, metalness: .5, roughness: .2 });
          const carW = 9.4, carL = 15.5, gap = 5.5;
          for (let i = 0; i < 7; i++) {
            const g = new THREE.Group();
            const body = new THREE.Mesh(new THREE.BoxGeometry(carW, 3.2, carL), carMat);
            body.position.y = -1.7; g.add(body);
            const deck = new THREE.Mesh(new THREE.BoxGeometry(carW, .28, carL), deckMat);
            deck.position.y = 0.05; g.add(deck);
            [-1, 1].forEach(sx => {
              const rail = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.25, carL), railMat);
              rail.position.set(sx * (carW / 2 - 0.18), 0.68, 0); g.add(rail);
              const win = new THREE.Mesh(new THREE.PlaneGeometry(carL - 2, .95), winMat);
              win.position.set(sx * (carW / 2 + 0.02), -0.5, 0);
              win.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(win);
            });
            const roof = new THREE.Mesh(new THREE.BoxGeometry(carW - 1.2, .5, carL - 1.2), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: .8, roughness: .35 }));
            roof.position.y = 2.1; g.add(roof);
            for (let k = -2; k <= 2; k++) {
              const rib = new THREE.Mesh(new THREE.BoxGeometry(carW, .22, .32), deckMat);
              rib.position.set(0, .24, k * 3.4); g.add(rib);
            }
            const z = -i * (carL + gap);
            g.position.set(0, 20, z);
            levelGroup.add(g);
            trainState.cars.push({ grp: g, x: 0, z, baseZ: z, halfW: carW / 2, halfD: carL / 2, top: 20.2, sway: i * 0.8, dx: 0, detached: false, fallV: 0, tilt: 0 });
          }
          // distant skyline for speed parallax
          const skyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: .9, metalness: .1, emissive: 0x0b1220, emissiveIntensity: .6 });
          for (let i = 0; i < 22; i++) {
            const h = 30 + Math.random() * 90;
            const b = new THREE.Mesh(new THREE.BoxGeometry(12 + Math.random() * 10, h, 12), skyMat);
            b.position.set(-120 - Math.random() * 90 + (i % 2) * 240, h / 2 - 60, -60 + i * 18);
            levelGroup.add(b);
          }

          const c3 = trainState.cars[3];
          player.root.position.set(0, c3.top + 0.2, c3.z);

          // rooftop snipers riding the carriages
          [[1, -3.5], [2, 3.2], [4, -2.8], [5, 3.6]].forEach(([ci, off], i) => {
            const car = trainState.cars[ci];
            const cfg = ENEMY_ARCHETYPES.sniper;
            const ch = createNuggieCharacter(NUGGIE_SKINS[cfg.skin], true, 1.0);
            levelGroup.add(ch.root);
            const hb = createHealthBar(); hb.position.y = 2.3; ch.root.add(hb);
            enemies.push({
              ...ch, name: 'Carriage Marksman', isBoss: false, archetype: 'sniper', __custom: true, __car: car, __off: off,
              hp: 420, maxHp: 420, hb, shootCd: 1.5 + i * 0.4, strafeDir: 1, bulletColor: 0xa78bfa, bulletDamage: 14, moveSpeed: 0
            });
          });
          showToast('🚄 DERELICT SKY TRAIN — Clear the marksmen, mind the gaps, watch for the detach!');
        } else if (idx === 11) {
          // ========================================================
          // SECTOR 11: MIRROR DUEL — FIGHT YOUR OWN REFLECTION
          // ========================================================
          mirrorState.active = true;
          scene.background.setHex(0x05060d);
          scene.fog = new THREE.FogExp2(0x0b1024, 0.012);
          hemiLight.intensity = 0.55; dirLight.intensity = 0.8; rimLight.intensity = 0.6;
          player.root.position.set(0, 0, 16);

          const glassFloor = new THREE.Mesh(new THREE.CylinderGeometry(34, 34, 1.2, 64), new THREE.MeshStandardMaterial({ color: 0x0b1024, metalness: .98, roughness: .08, envMapIntensity: 1.4 }));
          glassFloor.position.y = -0.7; levelGroup.add(glassFloor);
          const ringA = new THREE.Mesh(new THREE.RingGeometry(30, 33.4, 64), new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide, transparent: true, opacity: .7 }));
          ringA.rotation.x = -Math.PI / 2; ringA.position.y = 0.06; levelGroup.add(ringA);
          const ringB = new THREE.Mesh(new THREE.RingGeometry(12, 12.6, 48), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: .45 }));
          ringB.rotation.x = -Math.PI / 2; ringB.position.y = 0.05; levelGroup.add(ringB);
          mirrorState.rings = [ringA, ringB];
          for (let i = 0; i < 10; i++) {
            const a = i / 10 * Math.PI * 2;
            const shard = new THREE.Mesh(new THREE.PlaneGeometry(5, 9), new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: .95, roughness: .1, transparent: true, opacity: .35, side: THREE.DoubleSide }));
            shard.position.set(Math.cos(a) * 27, 6 + Math.sin(i) * 2, Math.sin(a) * 27);
            shard.rotation.y = -a; levelGroup.add(shard);
            mirrorState.shards = mirrorState.shards || [];
            mirrorState.shards.push(shard);
          }

          const clone = createNuggieCharacter(NUGGIE_SKINS[state.selectedSkinIdx], true, 1.0);
          applySkinAndDrip(clone, state.selectedSkinIdx, state.selectedDripIdx);
          clone.root.position.set(0, 0, -12);
          levelGroup.add(clone.root);
          const mhb = createHealthBar(); mhb.position.y = 2.6; clone.root.add(mhb);
          const men = {
            root: clone.root, visual: clone.visual, bodyMat: clone.bodyMat, name: 'YOUR REFLECTION', isBoss: true,
            hp: 5200, maxHp: 5200, hb: mhb, hitR: 1.9, hitY: 1.1, __custom: true,
            archetype: 'raider', bulletColor: 0xa855f7, strafeDir: 1, moveSpeed: 0, shootCd: 1.4
          };
          enemies.push(men);
          mirrorState.clone = men; mirrorState.rig = clone;
          showToast('🪞 MIRROR DUEL — It moves the way you moved. Break your own habits.');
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
        // ===== PERF: cull shadow casting from tiny props =====
        try {
          levelGroup.traverse(o => {
            if (!o.isMesh || o.isInstancedMesh || !o.geometry) return;
            if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
            const r = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius : 99;
            const ox = o.position.x, oz = o.position.z;
            const far = Math.hypot(ox, oz) > 56;
            if (r < 1.2) { o.castShadow = false; o.receiveShadow = false; }
            else if (r < 2.4 || far) { o.castShadow = false; }
          });
        } catch (e) {}

        showSectorBanner(idx);
        updateHud();
        try { META.onSectorEnter(idx); } catch (e) {}
        if (buildVersion === sectorBuildVersion) {
          sectorLoading = false;
        }
      }

      function damageEnemy(en, amount) {
        if (!en || en.hp <= 0) return;
        FX_hit(en, amount);
        const chHit = document.getElementById('crosshair');
        if (chHit) { chHit.classList.add('hit'); clearTimeout(chHit._ht); chHit._ht = setTimeout(() => chHit.classList.remove('hit'), 130); }
        en.hp = Math.max(0, en.hp - amount);
        try { if (amount >= 180 || en.isBoss) META.hitStop(en.isBoss ? 0.08 : 0.05); } catch (e) {}
        try { en.__flinch = 0.32; en.__flash = 0.22; } catch (e) {}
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
          en.root.visible = false; AP_onKill(en);
          if (en.isBoss) { try { META.onBossKill(); } catch (e) {} }
          try { AN.dying.push({ root: en.root, t: 0, dir: Math.random() < 0.5 ? 1 : -1, y0: en.root.position.y }); en.root.visible = true; } catch (e) {}
          try { comboKill(); } catch (e) {}
          const reward = Math.round((en.isBoss ? 5000 : 350) * UPG.coin() * comboMult() * (window.META ? META.rewardMult() : 1));
          state.coins += reward;
          spawnShockwave(en.root.position, 0xfacc15, en.isBoss ? 12 : 4.5);
          updateHud();
          if (en.isBoss) {
            document.getElementById('boss-hud').classList.remove('active');
            showToast(`👑 BOSS DEFEATED: ${en.name}! (+${reward.toLocaleString()} Coins!)`);
          } else {
            showToast(`💥 Defeated ${en.name}! (+${reward} Coins)`);
          }
          try { window.NUGGIE_STORY && NUGGIE_STORY.onEnemyKill(en); } catch (e) {}
        }
      }

      function showSectorBanner(idx) {
        try {
          const old = document.getElementById('sector-banner');
          if (old) old.remove();
          const el = document.createElement('div');
          el.id = 'sector-banner';
          const sub = {
            0: 'Build • Defend • Explore', 1: 'Survive the Arena', 2: 'Drift • Boost • Win',
            3: 'Keep the light alive', 4: 'Score the winner', 5: 'Face the Abyss',
            6: 'Reach the Summit', 7: 'Purge the rot', 8: 'Survive the rides'
          }[idx] || '';
          el.innerHTML = `<div>${SECTOR_NAMES[idx]}</div><div style="font:600 13px system-ui;margin-top:6px;letter-spacing:3px;color:#93c5fd;text-transform:uppercase">${sub}</div>`;
          document.body.appendChild(el);
          setTimeout(() => { if (el.parentNode) el.remove(); }, 2400);
        } catch (e) {}
      }

      function buildSectorSafely(idx) {
        const build = buildSector(idx);
        const buildVersion = sectorBuildVersion;
        build.then(maybeStartRuntime).catch(error => {
          if (buildVersion === sectorBuildVersion) {
            sectorLoading = false;
          }
          console.error('Sector build failed:', error);
          showToast('Sector could not be loaded. See the browser console.');
        });
      }

      window.switchSector = function(idx) {
        if (window.NUGGIE_STORY && !NUGGIE_STORY.canEnterSector(idx)) {
          showToast(`🔒 ${NUGGIE_STORY.getSectorLockReason(idx)}`);
          return;
        }
        buildSectorSafely(idx);
      };

      function maybeStartRuntime() {
        if (runtimeStarted || !window.__studioIntroEnded || sectorLoading) return;
        runtimeStarted = true;
        if (window.updateControlsUi) window.updateControlsUi();
        requestAnimationFrame(animate);
      }

      // =====================================================================
      // META LAYER — hype juice, the Vault, relic runs, replay theatre,
      // persistent world memory, radio announcer, hub boardwalk & gamepad
      // =====================================================================
      window.META = (function () {
        const LS = { vault: 'nuggies_vault_v1', relic: 'nuggies_relicbest_v1', world: 'nuggies_world_v1' };
        function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); if (v && typeof v === 'object') return Object.assign({}, d, v); } catch (e) {} return Object.assign({}, d); }
        function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

        // ---------------- persistent world memory ----------------
        const WORLD = load(LS.world, { cleared: {}, deaths: {}, visited: {}, bossKills: 0, bestStreak: 0 });
        WORLD.cleared = WORLD.cleared || {}; WORLD.deaths = WORLD.deaths || {}; WORLD.visited = WORLD.visited || {};

        // ---------------- the Vault ----------------
        const VAULT_ITEMS = [
          { id: 'speed', name: "Runner's Legacy", ds: '+6% move speed per rank', max: 5, base: 6000, step: 4200, icon: '🏃' },
          { id: 'hp', name: 'Iron Constitution', ds: '+7% max HP per rank', max: 5, base: 7000, step: 4600, icon: '❤️' },
          { id: 'dmg', name: 'Vault-Forged Rounds', ds: '+8% all weapon damage per rank', max: 5, base: 8500, step: 5200, icon: '🔫' },
          { id: 'mag', name: 'Bottomless Pockets', ds: '+15% magazine size per rank', max: 4, base: 5000, step: 3800, icon: '🎒' },
          { id: 'coin', name: 'Golden Touch', ds: '+10% coin gain per rank', max: 5, base: 9000, step: 6000, icon: '🪙' },
          { id: 'jump', name: 'Feather Boots', ds: 'One extra mid-air jump (up to 3)', max: 3, base: 13000, step: 9500, icon: '🕊️' },
          { id: 'regen', name: 'Vault Ward', ds: 'Regenerate 2 HP/s per rank', max: 4, base: 11000, step: 7200, icon: '✨' }
        ];
        const VAULT = load(LS.vault, {});
        const vl = id => VAULT[id] || 0;
        const vaultCost = it => it.base + it.step * vl(it.id);

        // ---------------- relic runs ----------------
        const RELICS = [
          { id: 'clean', name: 'Clean Run', ic: '⚪', ds: 'No modifiers. Pure skill, pure payout.' },
          { id: 'lowgrav', name: 'Low Gravity', ic: '🌙', ds: 'Gravity at 45%. Float like a moon nugget. Coins +15%.' },
          { id: 'horde', name: 'Horde Protocol', ic: '👥', ds: 'Enemies fire 45% faster. Coins +80%.' },
          { id: 'melee', name: 'Blade Only', ic: '⚔️', ds: 'Guns disabled. Melee damage +60%, coins +25%.' },
          { id: 'fog', name: 'Smothering Fog', ic: '🌫️', ds: 'Thick fog swallows the arena. Coins doubled.' },
          { id: 'glass', name: 'Glass Cannon', ic: '💥', ds: 'Take double damage, deal +60%, coins +50%.' }
        ];
        const RUN = { relic: null, startCoins: 0, score: 0, bests: load(LS.relic, {}) };
        const relicOn = id => RUN.relic === id;

        // ---------------- hype juice ----------------
        function ensure(id, tag, css) {
          let el = document.getElementById(id);
          if (!el) { el = document.createElement(tag || 'div'); el.id = id; if (css) el.style.cssText = css; document.body.appendChild(el); }
          return el;
        }
        window.hitStop = function (sec) {
          window.__hitstopT = Math.max(window.__hitstopT || 0, sec || 0.05);
          state.fovKick = Math.max(state.fovKick || 0, 4.5);
          const f = ensure('hitflash');
          f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
        };

        // ---------------- radio announcer ----------------
        const RADIO = { on: true, last: 0 };
        let radioEl = null;
        function radio(text, force) {
          if (!RADIO.on) return;
          const now = performance.now();
          if (!force && now - RADIO.last < 3200) return;
          RADIO.last = now;
          radioEl = radioEl || ensure('radio-sub');
          radioEl.textContent = '📻 ' + text;
          radioEl.style.opacity = '1';
          clearTimeout(RADIO._t);
          RADIO._t = setTimeout(() => { radioEl.style.opacity = '0'; }, 4600);
          try {
            const S = window.speechSynthesis;
            if (S) {
              S.cancel();
              const u = new SpeechSynthesisUtterance(text);
              u.rate = 1.04; u.pitch = 0.72; u.volume = 0.5;
              S.speak(u);
            }
          } catch (e) {}
        }
        function toggleRadio() {
          RADIO.on = !RADIO.on;
          const b = document.getElementById('btn-radio');
          if (b) b.textContent = '📻 Radio: ' + (RADIO.on ? 'On' : 'Off');
          if (!RADIO.on) { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} if (radioEl) radioEl.style.opacity = '0'; }
          else radio('Radio is live. Stay sharp.', true);
        }

        // ---------------- streak titles ----------------
        const TITLES = [[1, 'BRUISER'], [3, 'BUTCHER'], [5, 'REAPER'], [7, 'EXTERMINATOR'], [10, 'NUGGIE DEITY']];
        let streakEl = null, lastTitle = '';
        function streakTitle() {
          let name = '';
          for (const t of TITLES) if (COMBO.n >= t[0]) name = t[1];
          if (!name) { if (streakEl) streakEl.style.opacity = '0'; lastTitle = ''; return; }
          streakEl = streakEl || ensure('streak-pill');
          if (name !== lastTitle) {
            lastTitle = name;
            streakEl.textContent = name + '  •  x' + COMBO.mult + ' COINS';
            streakEl.style.opacity = '1';
            streakEl.style.transform = 'translateX(-50%) scale(1.08)';
            setTimeout(() => { if (streakEl) streakEl.style.transform = 'translateX(-50%) scale(1)'; }, 140);
            if (COMBO.n >= 5) radio('Kill streak confirmed. ' + name + '.', true);
            if (COMBO.n > (WORLD.bestStreak || 0)) { WORLD.bestStreak = COMBO.n; save(LS.world, WORLD); }
          } else if (streakEl) {
            streakEl.textContent = name + '  •  x' + COMBO.mult + ' COINS';
            streakEl.style.opacity = '1';
          }
        }

        // ---------------- replay theatre ----------------
        const REPLAY = { buf: [], max: 720, acc: 0, active: false, t: 0, restore: null };
        let replayHud = null, replayTc = null;
        function openReplay() {
          if (REPLAY.buf.length < 12) { showToast('🎞️ Not enough footage yet — move around for a few seconds first.'); return; }
          REPLAY.active = true; REPLAY.t = 0;
          REPLAY.restore = { x: player.root.position.x, y: player.root.position.y, z: player.root.position.z, r: player.root.rotation.y };
          replayHud = ensure('replay-hud');
          replayHud.style.display = 'block';
          replayHud.innerHTML = '<div class="bar t"></div><div class="bar b"></div><div class="vig"></div><div class="tag">● REEL — LAST 30 SECONDS</div><div class="tc" id="replay-tc">00.0s</div>';
          replayTc = document.getElementById('replay-tc');
          const skip = ensure('replay-skip', 'button');
          skip.textContent = '✖ Exit Reel [ESC]';
          skip.style.display = 'block';
          skip.onclick = closeReplay;
          document.getElementById('top-hud').style.opacity = '0';
          showToast('🎞️ Replay rolling — ' + REPLAY.buf.length + ' frames captured.');
        }
        function closeReplay() {
          if (!REPLAY.active) return;
          REPLAY.active = false;
          if (replayHud) replayHud.style.display = 'none';
          const skip = document.getElementById('replay-skip'); if (skip) skip.style.display = 'none';
          document.getElementById('top-hud').style.opacity = '';
          if (REPLAY.restore) {
            player.root.position.set(REPLAY.restore.x, REPLAY.restore.y, REPLAY.restore.z);
            player.root.rotation.y = REPLAY.restore.r;
          }
          camera.fov = 58; camera.updateProjectionMatrix();
          state.fovKick = 0;
        }
        window.openReplay = openReplay;
        window.closeReplay = closeReplay;
        window.addEventListener('keydown', e => { if (e.key === 'Escape' && REPLAY.active) closeReplay(); });

        function sampleAt(k) {
          const b = REPLAY.buf;
          const a = Math.floor(k), f = k - a;
          const p = b[Math.max(0, Math.min(b.length - 1, a))];
          const q = b[Math.max(0, Math.min(b.length - 1, a + 1))] || p;
          return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, z: p.z + (q.z - p.z) * f, r: p.r + (q.r - p.r) * f };
        }

        // ---------------- hub boardwalk ----------------
        let doors = [];
        function signTex(label, colHex) {
          const c = document.createElement('canvas'); c.width = 512; c.height = 144;
          const g = c.getContext('2d');
          g.fillStyle = 'rgba(2,6,23,.94)'; g.fillRect(0, 0, 512, 144);
          g.strokeStyle = colHex; g.lineWidth = 7; g.strokeRect(4, 4, 504, 136);
          g.fillStyle = colHex; g.font = '900 40px Inter, sans-serif'; g.textAlign = 'center';
          const words = label.split(' & ');
          if (words.length > 1) { g.fillText(words[0], 256, 62); g.fillText(words.slice(1).join(' & '), 256, 112); }
          else g.fillText(label, 256, 88);
          const t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
        }
        const DOOR_COLS = [0x38bdf8, 0xef4444, 0x22d3ee, 0x22c55e, 0xfacc15, 0xa855f7, 0x67e8f9, 0xd946ef, 0xf97316, 0x84cc16, 0x60a5fa, 0xf472b6];
        function buildHubDoors() {
          doors = [];
          for (let i = 0; i < 12; i++) {
            const g = new THREE.Group();
            const x = -44 + (i % 6) * 17.6, z = i < 6 ? -34 : -52;
            g.position.set(x, getTerrainHeight(x, z), z);
            const col = DOOR_COLS[i];
            const lit = !!WORLD.visited[i] || !!WORLD.cleared[i];
            const mat = new THREE.MeshStandardMaterial({ color: 0x172033, metalness: .75, roughness: .34, emissive: col, emissiveIntensity: lit ? .55 : .16 });
            [-2.2, 2.2].forEach(px => { const p = new THREE.Mesh(new THREE.BoxGeometry(.55, 5.8, .55), mat); p.position.set(px, 2.9, 0); g.add(p); });
            const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, .6, .65), mat); lintel.position.y = 5.8; g.add(lintel);
            const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 1.32), new THREE.MeshBasicMaterial({ map: signTex((i + 1) + '. ' + SECTOR_NAMES[i], '#e2e8f0'), transparent: true }));
            sign.position.set(0, 6.9, 0); g.add(sign);
            const veil = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: lit ? .34 : .1, side: THREE.DoubleSide }));
            veil.position.y = 2.9; g.add(veil);
            const light = new THREE.PointLight(col, lit ? 3.2 : 1.1, 20); light.position.set(0, 3.2, 1); g.add(light);
            levelGroup.add(g);
            doors.push({ i, grp: g, veil, x, z, col });
          }
          // memorial wall: one marker per recorded knockout
          try {
            const deaths = WORLD.deaths || {}; let total = 0;
            for (const k in deaths) total += deaths[k] || 0;
            total = Math.min(24, total);
            for (let i = 0; i < total; i++) {
              const st = new THREE.Mesh(new THREE.BoxGeometry(.34, 1.1, .16), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: .9 }));
              st.position.set(-6 + (i % 12) * 1.05, getTerrainHeight(-6 + (i % 12) * 1.05, -62) + .55, -62 - Math.floor(i / 12) * 1.6);
              st.rotation.z = (Math.random() - .5) * .12;
              levelGroup.add(st);
            }
          } catch (e) {}
        }

        // ---------------- gamepad ----------------
        let padPrev = {};
        function pad() {
          const list = navigator.getGamepads ? navigator.getGamepads() : null;
          const gp = list && list[0];
          if (!gp) return null;
          const dz = v => Math.abs(v) < 0.16 ? 0 : v;
          const out = { x: dz(gp.axes[0] || 0), y: dz(gp.axes[1] || 0), rx: dz(gp.axes[2] || 0), ry: dz(gp.axes[3] || 0) };
          const down = idx => !!(gp.buttons[idx] && gp.buttons[idx].pressed);
          const edge = (idx, fn) => { const d = down(idx); if (d && !padPrev[idx]) { try { fn(); } catch (e) {} } padPrev[idx] = d; };
          edge(0, () => window.triggerJump());
          edge(2, () => window.toggleWeaponMode());
          edge(3, () => window.unjamOrRepairGun && window.unjamOrRepairGun());
          edge(1, () => window.toggleVehicle());
          edge(4, () => window.toggleScope && window.toggleScope());
          edge(5, () => window.triggerEmote && window.triggerEmote(state.selectedEmoteIdx));
          const rt = gp.buttons[7] && gp.buttons[7].value || 0;
          if (rt > 0.35 && window.fireAction) window.fireAction();
          const lt = gp.buttons[6] && gp.buttons[6].value || 0;
          if (lt > 0.5 && window.triggerSpecialAction) { if (!padPrev[6]) window.triggerSpecialAction(); }
          padPrev[6] = lt > 0.5;
          return out;
        }

        // ---------------- modal shell ----------------
        let modal = null;
        function shell(title) {
          modal = modal || ensure('meta-modal');
          modal.classList.add('open');
          modal.innerHTML = '<div class="hd"><h1>' + title + '</h1><button class="x" onclick="META.close()">✖ Close</button></div><div class="bd" id="meta-body"></div>';
          return document.getElementById('meta-body');
        }
        function close() { if (modal) modal.classList.remove('open'); }

        const fmt = n => Math.round(n).toLocaleString();

        function openVault() {
          const b = shell('🏛️ The Vault — permanent upgrades');
          b.innerHTML = '<p class="sub">Vault upgrades are permanent, apply to every mode, and survive a refresh. Coins: <b style="color:#fde047">🪙 ' + fmt(state.coins) + '</b></p><div class="grid" id="vault-grid"></div>';
          const grid = document.getElementById('vault-grid');
          VAULT_ITEMS.forEach(it => {
            const lv = vl(it.id), maxed = lv >= it.max, cost = vaultCost(it);
            const card = document.createElement('div');
            card.className = 'card' + (maxed ? ' max' : '');
            card.innerHTML = '<div class="nm">' + it.icon + ' ' + it.name + '</div><div class="ds">' + it.ds + '</div>' +
              '<div class="pips">' + Array.from({ length: it.max }, (_, i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '</div>';
            const btn = document.createElement('button');
            btn.className = 'buy';
            btn.textContent = maxed ? 'MAXED' : 'Upgrade — 🪙 ' + fmt(cost);
            btn.disabled = maxed || state.coins < cost;
            btn.onclick = () => {
              const c = vaultCost(it);
              if (state.coins < c) { showToast('❌ Not enough coins — need 🪙 ' + fmt(c)); return; }
              state.coins -= c; VAULT[it.id] = vl(it.id) + 1;
              save(LS.vault, VAULT); updateHud(); openVault();
              spawnShockwave(player.root.position, 0x22c55e, 8);
              showToast('🏛️ Vault upgraded: ' + it.name + ' rank ' + VAULT[it.id]);
              radio('Vault upgrade installed. ' + it.name + ', rank ' + VAULT[it.id] + '.', true);
            };
            card.appendChild(btn);
            grid.appendChild(card);
          });
        }

        function openRelicMenu() {
          const b = shell('🎲 Relic Runs — pick your poison');
          b.innerHTML = '<p class="sub">Start a run with a modifier. Score is coins earned during the run; best scores are saved per relic.</p><div class="grid" id="relic-grid"></div>';
          const grid = document.getElementById('relic-grid');
          RELICS.forEach(r => {
            const card = document.createElement('div');
            card.className = 'relic';
            const best = RUN.bests[r.id];
            card.innerHTML = '<div class="ic">' + r.ic + '</div><div class="rn">' + r.name + '</div><div class="rd">' + r.ds + '</div>' +
              '<div class="rd" style="color:#fde047;margin-top:8px">BEST: ' + (best ? '🪙 ' + fmt(best) : '—') + '</div>';
            card.onclick = () => startRelic(r.id);
            grid.appendChild(card);
          });
        }

        function startRelic(id) {
          RUN.relic = id; RUN.startCoins = state.coins; RUN.score = 0;
          const r = RELICS.find(x => x.id === id) || RELICS[0];
          if (id === 'melee') { state.weaponMode = 'melee'; player.gunMesh.visible = false; player.bladeMesh.visible = state.vehicleType === 'none'; }
          if (id === 'fog') { try { if (scene.fog) scene.fog.density = Math.max(0.012, scene.fog.density || 0.002); } catch (e) {} }
          close();
          if (state.sector === 0 || state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6) window.switchSector(1);
          showToast('🎲 RELIC RUN: ' + r.name + ' — ' + r.ds);
          radio('Relic run engaged. ' + r.name + '.', true);
        }
        window.startRelicRun = startRelic;

        function openRecords() {
          const b = shell('📜 Records & world memory');
          const auto = AP.s || {};
          const rows = [
            ['Best kill streak', (WORLD.bestStreak || 0) + ' kills'],
            ['Bosses defeated (all time)', WORLD.bossKills || 0],
            ['Parkour personal best', (parkourState.pb || 0).toFixed(2) + 's'],
            ['Total knockouts recorded', Object.keys(WORLD.deaths || {}).reduce((a, k) => a + WORLD.deaths[k], 0)],
            ['Sectors visited', Object.keys(WORLD.visited || {}).length + ' / 12']
          ];
          RELICS.forEach(r => rows.push(['Relic best — ' + r.name, RUN.bests[r.id] ? '🪙 ' + fmt(RUN.bests[r.id]) : '—']));
          b.innerHTML = '<div class="big">' + (auto.kills || 0).toLocaleString() + ' lifetime kills</div><p class="sub">Everything here persists across refreshes.</p><table>' +
            rows.map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '</table>' +
            '<p class="sub" style="margin-top:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">' +
            '<button class="buy" style="padding:8px 14px" onclick="META.close();playStudioIntro()">▶ Replay studio intro</button>' +
            '<span style="opacity:.7">NUGGIES — made with love by the Nuggie Team.</span></p>';
        }

        // ---------------- world bookkeeping ----------------
        function markDeath(sector) {
          WORLD.deaths[sector] = (WORLD.deaths[sector] || 0) + 1;
          save(LS.world, WORLD);
        }
        function visit(idx) { if (idx === 0) return; if (!WORLD.visited[idx]) { WORLD.visited[idx] = 1; save(LS.world, WORLD); } }
        function onBossKill() { WORLD.bossKills = (WORLD.bossKills || 0) + 1; save(LS.world, WORLD); }

        // ---------------- per-frame ----------------
        let hpLast = state.hp, lowHpWarned = false, acc = 0, streakAcc = 0;
        function update(dt, t, rawDt) {
          // damage feedback: any meaningful hp drop triggers a micro hitstop
          if (state.hp < hpLast - 0.5) {
            const dmg = hpLast - state.hp;
            if (dmg > 6) { window.hitStop(dmg > 15 ? 0.06 : 0.035); state.screenShake = Math.max(state.screenShake || 0, 0.2); }
            if (state.hp / state.maxHp < 0.25 && !lowHpWarned) { lowHpWarned = true; radio('Vitals critical. Break contact and heal.', true); }
            if (state.hp / state.maxHp > 0.45) lowHpWarned = false;
          }
          hpLast = state.hp;

          // vault regen
          const rg = vl('regen');
          if (rg && state.hp < state.maxHp) state.hp = Math.min(state.maxHp, state.hp + rg * 2 * dt);

          // fov kick decay
          if (state.fovKick) state.fovKick *= Math.max(0, 1 - 7 * dt);

          // streak pill
          if ((streakAcc += dt) > 0.1) { streakAcc = 0; streakTitle(); }

          // relic upkeep
          if (runActive()) {
            RUN.score = Math.max(0, state.coins - RUN.startCoins);
            if (relicOn('fog') && scene.fog && state.sector !== 3) scene.fog.density = Math.max(0.011, scene.fog.density || 0.002);
            if ((acc += dt) > 2) {
              acc = 0;
              const best = RUN.bests[RUN.relic] || 0;
              if (RUN.score > best) { RUN.bests[RUN.relic] = RUN.score; save(LS.relic, RUN.bests); }
            }
          }

          // hub boardwalk portals
          if (state.sector === 0 && doors.length) {
            if (state.hubDoorCooldown > 0) state.hubDoorCooldown -= dt;
            doors.forEach(d => {
              d.veil.material.opacity = (WORLD.cleared[d.i] ? .4 : .12) + Math.sin(t * 2 + d.i) * .06;
              if (state.hubDoorCooldown <= 0 && Math.hypot(player.root.position.x - d.x, player.root.position.z - d.z) < 2.6) {
                state.hubDoorCooldown = 4;
                if (window.NUGGIE_STORY && !NUGGIE_STORY.canEnterSector(d.i)) {
                  showToast(`🔒 ${NUGGIE_STORY.getSectorLockReason(d.i)}`);
                  return;
                }
                window.hitStop(0.05);
                showToast('🌀 Entering ' + SECTOR_NAMES[d.i] + '...');
                window.switchSector(d.i);
              }
            });
          }

          // world flags for the two "clear the park" sectors
          try {
            if (state.sector === 7 && gardenState && gardenState.cleared && !WORLD.cleared[7]) { WORLD.cleared[7] = 1; save(LS.world, WORLD); radio('Sector clear. Outstanding.', true); }
            if (state.sector === 8 && parkState && parkState.cleared && !WORLD.cleared[8]) { WORLD.cleared[8] = 1; save(LS.world, WORLD); radio('Sector clear. Outstanding.', true); }
          } catch (e) {}

          // replay capture
          if (!REPLAY.active) {
            REPLAY.acc += rawDt;
            if (REPLAY.acc >= 0.05) {
              REPLAY.acc = 0;
              const p = player.root.position;
              REPLAY.buf.push({ x: p.x, y: p.y, z: p.z, r: player.root.rotation.y });
              if (REPLAY.buf.length > REPLAY.max) REPLAY.buf.shift();
            }
          }
        }

        function replayActive() { return REPLAY.active; }
        function replayTick(dt) {
          REPLAY.t += dt;
          const total = (REPLAY.buf.length - 1) * 0.05;
          const k = Math.min(REPLAY.buf.length - 1, REPLAY.t / 0.05);
          if (REPLAY.t > total + 0.9) { closeReplay(); return; }
          const p = sampleAt(k);
          player.root.position.set(p.x, p.y, p.z);
          player.root.rotation.y = p.r;
          const a = REPLAY.t * 0.55;
          const dist = 7.5 + Math.sin(REPLAY.t * 0.4) * 2.4;
          camera.position.set(p.x + Math.cos(a) * dist, p.y + 3.4 + Math.sin(REPLAY.t * 0.3) * 1.1, p.z + Math.sin(a) * dist);
          camera.lookAt(p.x, p.y + 1.35, p.z);
          if (Math.abs(camera.fov - 52) > 0.1) { camera.fov = 52; camera.updateProjectionMatrix(); }
          if (replayTc) replayTc.textContent = REPLAY.t.toFixed(1) + 's / ' + total.toFixed(1) + 's';
          renderer.shadowMap.autoUpdate = true;
          if (GFX.postOK && composer) composer.render(dt); else renderer.render(scene, camera);
        }

        function onSectorBuild(idx) { REPLAY.buf.length = 0; REPLAY.acc = 0; }
        function onSectorEnter(idx) {
          visit(idx);
          const tag = {
            0: 'Home again. The boardwalk is lit.', 1: 'Arena hot. Weapons free.', 2: 'Lights out. Drive.',
            3: 'Keep the beam alive.', 4: 'Stadium open. Score one.', 5: 'The abyss is listening.',
            6: 'Mind the gap.', 7: 'The garden remembers every grave.', 8: 'The rides are still running.',
            9: 'City breach. Something enormous inbound.', 10: "Train's moving. Don't miss the gap.", 11: 'It wears your face.'
          };
          if (idx === 0) buildHubDoors();
        try { window.NUGGIE_STORY && NUGGIE_STORY.onSectorEnter(idx); } catch (e) {}
          if (idx === 7) radio('The garden keeps a marker for every knockout. ' + (WORLD.deaths[7] || 0) + ' so far.', true);
          else radio(tag[idx] || 'Moving.', true);
        }

        // ---------------- accessors ----------------
        function runActive() { return !!RUN.relic; }
        const f = {
          speedMult: () => 1,
          hpMult: () => 1,
          dmgMult: () => (relicOn('glass') ? 1.6 : 1),
          magMult: () => 1,
          coinMult: () => (relicOn('horde') ? 1.8 : 1) * (relicOn('fog') ? 2 : 1) * (relicOn('glass') ? 1.5 : 1) * (relicOn('melee') ? 1.25 : 1) * (relicOn('lowgrav') ? 1.15 : 1),
          extraJumps: () => UPG.extraJumps(),
          gravity: () => (relicOn('lowgrav') || (window.NUGGIE_STORY && NUGGIE_STORY.getSandboxFlags().lowGrav)) ? .45 : 1,
          enemyRate: () => (relicOn('horde') ? 1.45 : 1) * (window.NUGGIE_STORY ? NUGGIE_STORY.getEnemyRateMult() : 1),
          rewardMult: () => 1,
          incoming: () => (relicOn('glass') ? 2 : 1) * (window.NUGGIE_STORY ? NUGGIE_STORY.getIncomingDmgMult() : 1),
          meleeOnly: () => relicOn('melee'),
          meleeMult: () => relicOn('melee') ? 1.6 : 1
        };
        return Object.assign({
          update, replayActive, replayTick, onSectorBuild, onSectorEnter,
          radio, toggleRadio, openVault, openRelicMenu, openRecords,
          markDeath, onBossKill, pad, close,
          _state: () => ({ WORLD, VAULT, RUN, RELAY: REPLAY, doors }),
          _buildHubDoors: buildHubDoors
        }, f);
      })();


      window.toggleWeaponMode = function() {
        if (state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6) {
          window.fireAction();
          return;
        }
        if (state.vehicleType !== 'none') {
          window.exitVehicle();
          return;
        }
        if (state.weaponMode === 'gun' && window.NUGGIE_STORY && !NUGGIE_STORY.canUseFeature('melee')) {
          showToast(`🔒 ${NUGGIE_STORY.getFeatureLockReason('melee')}`);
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
        if (state.vehicleType === 'none') return;
        const wasBoat = state.vehicleType === 'boat';
        state.vehicleType = 'none';
        state.mechFlying = false;
        if (wasBoat) {
          boatBoostTimer = 0;
          player.velX *= 0.35;
          player.velZ *= 0.35;
        }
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
        const gun = GUN_MODELS[state.selectedGunIdx] || GUN_MODELS[0];
        state.maxAmmo = Math.round(gun.magSize * UPG.mag());
        state.ammo = state.maxAmmo;
        state.reloadingTimer = 0;
        state.gunJammed = false;
        state.gunCondition = 100;
        updateHud();
        showToast(`🔄 Reloaded ${gun.name} (${state.ammo}/${state.maxAmmo})!`);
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
        if ([2, 3, 4, 6, 9, 10, 11].includes(state.sector)) {
          showToast('⚠️ Tanks and mechs are available in Central Camp and Combat Arenas!');
          return;
        }
        const canTank = !window.NUGGIE_STORY || NUGGIE_STORY.canUseFeature('tank');
        const canMech = !window.NUGGIE_STORY || NUGGIE_STORY.canUseFeature('mech');
        if (!canTank && !canMech) {
          showToast(`🔒 ${NUGGIE_STORY.getFeatureLockReason('tank')}`);
          return;
        }

        if (state.vehicleType === 'none' || state.vehicleType === 'boat') {
          state.vehicleType = canTank ? 'tank' : 'mech';
          state.mechFlying = false;
          vehicleRig.visible = true;
          player.gunMesh.visible = false;
          player.bladeMesh.visible = false;
          rebuildVehicleMesh();
          try { window.NUGGIE_STORY && NUGGIE_STORY.onVehicleEnter(state.vehicleType); } catch (e) {}
          updateHud();
          showToast(state.vehicleType === 'tank'
            ? `🚜 Driving ${TANK_MODELS[state.selectedTankIdx].name}! WASD to drive • E to exit`
            : `🤖 Piloting ${MECH_MODELS[state.selectedMechIdx].name}! WASD to move • Space to fly • E to exit`);
        } else if (state.vehicleType === 'tank') {
          if (!canMech) {
            window.exitVehicle();
            showToast(`🔒 ${NUGGIE_STORY.getFeatureLockReason('mech')}`);
            return;
          }
          state.vehicleType = 'mech';
          state.mechFlying = false;
          vehicleRig.visible = true;
          rebuildVehicleMesh();
          try { window.NUGGIE_STORY && NUGGIE_STORY.onVehicleEnter('mech'); } catch (e) {}
          showToast(`🤖 Piloting ${MECH_MODELS[state.selectedMechIdx].name}! WASD to move • Space to fly • E to exit`);
        } else if (state.vehicleType === 'mech') {
          if (!canTank) { window.exitVehicle(); return; }
          state.vehicleType = 'tank';
          state.mechFlying = false;
          vehicleRig.visible = true;
          rebuildVehicleMesh();
          showToast(`🚜 Driving ${TANK_MODELS[state.selectedTankIdx].name}! WASD to drive • E to exit`);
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

      // =====================================================================
      // ANIMATION JUICE LAYER — locomotion, impact squash, reactions, micro-motion
      // =====================================================================
      const AN = {
        stride: 0, squash: 1, lastGround: true, lastVelY: 0, lastRot: 0,
        yawRate: 0, dying: [], lastCoins: null, lastHp: null, stepFlip: 1,
        idleT: Math.random() * 10, lookT: 0, lookDir: 0
      };

      function animUpdate(dt, t) {
        try {
          const onFoot = state.vehicleType === 'none' && state.sector !== 2;
          const spd = Math.hypot(player.velX || 0, player.velZ || 0);
          const moving = spd > 0.8;

          // ---- yaw rate (for lean / turn roll) ----
          let dYaw = player.root.rotation.y - AN.lastRot;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          AN.lastRot = player.root.rotation.y;
          AN.yawRate += ((dt > 0 ? dYaw / dt : 0) - AN.yawRate) * Math.min(1, 10 * dt);

          // ---- landing squash / airborne stretch ----
          if (!AN.lastGround && player.onGround && onFoot) {
            const impact = Math.min(1, Math.abs(AN.lastVelY) / 17);
            AN.squash = 1 - 0.26 * impact;
            if (impact > 0.35) {
              state.screenShake = Math.max(state.screenShake || 0, 0.06 + impact * 0.13);
              spawnDust(player.root.position, 0xe2e8f0, 3 + Math.round(impact * 4));
            }
          }
          AN.lastVelY = player.velY;
          AN.lastGround = player.onGround;
          AN.squash += (1 - AN.squash) * Math.min(1, 13 * dt);

          if (onFoot) {
            const airK = player.onGround ? 0 : Math.min(1, Math.abs(player.velY) / 13);
            const sy = AN.squash * (1 + airK * 0.11);
            const sxz = 1 / Math.sqrt(Math.max(0.4, sy));
            player.visual.scale.set(sxz, sy, sxz);

            // ---- stride-synced walk / run cycle ----
            const strideRate = moving ? 5.6 + Math.min(10, spd * 0.8) : 0;
            const amp = Math.min(1, spd / 11);
            AN.stride += strideRate * dt;

            const prevStep = AN.stepFlip;
            AN.stepFlip = Math.sin(AN.stride) >= 0 ? 1 : -1;
            if (moving && player.onGround && prevStep !== AN.stepFlip && strideRate > 6) {
              spawnDust(player.root.position.clone().add(new THREE.Vector3(0, 0.06, 0)), 0xcbd5e1, 1);
            }

            const bob = Math.abs(Math.sin(AN.stride)) * 0.09 * amp;
            const idleBreath = Math.sin(t * 1.9) * 0.014;
            const baseY = Math.abs(player.visual.position.y) < 0.2 ? 0 : player.visual.position.y;
            player.visual.position.y = baseY + bob + idleBreath;

            const legAmp = 0.1 + amp * 0.46;
            player.leftLeg.position.z = Math.sin(AN.stride) * legAmp;
            player.rightLeg.position.z = -Math.sin(AN.stride) * legAmp;
            player.leftLeg.position.y = Math.max(0, Math.sin(AN.stride)) * amp * 0.07;
            player.rightLeg.position.y = Math.max(0, -Math.sin(AN.stride)) * amp * 0.07;

            player.armL.rotation.x = -Math.sin(AN.stride) * amp * 1.05;
            player.armR.rotation.x = Math.sin(AN.stride) * amp * 1.05;
            player.armL.position.z = 0.1 + Math.cos(AN.stride) * amp * 0.2;
            player.armR.position.z = 0.1 - Math.cos(AN.stride) * amp * 0.2;
            player.armL.position.y = 1.05 + Math.abs(Math.cos(AN.stride)) * amp * 0.05;
            player.armR.position.y = 1.05 + Math.abs(Math.cos(AN.stride)) * amp * 0.05;

            // ---- torso lean forward with speed, roll into turns ----
            const leanTarget = Math.min(0.22, spd * 0.014) + (moving ? 0.03 : 0);
            player.visual.rotation.x += (leanTarget - player.visual.rotation.x) * Math.min(1, 8 * dt);
            const rollTarget = THREE.MathUtils.clamp(-AN.yawRate * 0.055, -0.3, 0.3);
            player.visual.rotation.z += (rollTarget - player.visual.rotation.z) * Math.min(1, 9 * dt);

            // ---- idle life: slow weight shift + occasional glance ----
            if (!moving) {
              AN.idleT += dt;
              AN.lookT -= dt;
              if (AN.lookT <= 0) { AN.lookT = 2.2 + Math.random() * 3.6; AN.lookDir = (Math.random() - 0.5) * 0.9; }
              player.visual.rotation.y += (AN.lookDir * 0.35 - player.visual.rotation.y) * Math.min(1, 2.2 * dt);
              player.visual.position.x = Math.sin(AN.idleT * 0.9) * 0.035;
              player.visual.rotation.z += (Math.sin(AN.idleT * 0.9) * 0.035 - player.visual.rotation.z) * Math.min(1, 3 * dt);
            } else {
              player.visual.rotation.y += (0 - player.visual.rotation.y) * Math.min(1, 6 * dt);
              player.visual.position.x += (0 - player.visual.position.x) * Math.min(1, 6 * dt);
            }
          } else if (player.visual) {
            // keep vehicle modes tidy: relax the on-foot squash back to neutral
            player.visual.scale.x += (1 - player.visual.scale.x) * Math.min(1, 10 * dt);
            player.visual.scale.z = player.visual.scale.x;
            player.visual.scale.y += (1 - player.visual.scale.y) * Math.min(1, 10 * dt);
            player.visual.rotation.x *= Math.max(0, 1 - 8 * dt);
            player.visual.rotation.z *= Math.max(0, 1 - 8 * dt);
            player.visual.rotation.y *= Math.max(0, 1 - 8 * dt);
            player.visual.position.x *= Math.max(0, 1 - 8 * dt);
          }

          // ---- enemy reactions: spawn pop-in, hit flinch, breathing ----
          enemies.forEach(en => {
            if (!en.visual || en.hp <= 0) return;
            if (en.__pop === undefined) en.__pop = 0;
            if (en.__pop < 1) {
              en.__pop = Math.min(1, en.__pop + dt * 3.4);
              const s = 0.35 + 0.65 * en.__pop;
              const over = 1 + Math.sin(en.__pop * Math.PI) * 0.16;
              en.visual.scale.setScalar(s * over);
            } else if (en.__pop < 1.2) {
              en.__pop = 1.2;
              en.visual.scale.setScalar(1);
            }
            if ((en.__flinch || 0) > 0) {
              en.__flinch -= dt;
              const k = 1 - Math.max(0, en.__flinch) / 0.32;
              en.visual.rotation.x = -Math.sin(k * Math.PI) * (en.isBoss ? 0.16 : 0.3);
              const push = Math.sin(k * Math.PI) * 0.28;
              en.root.position.x -= Math.sin(en.root.rotation.y) * push * dt * 12;
              en.root.position.z -= Math.cos(en.root.rotation.y) * push * dt * 12;
            } else if (Math.abs(en.visual.rotation.x) > 0.001) {
              en.visual.rotation.x *= Math.max(0, 1 - 9 * dt);
            }
            if ((en.__flash || 0) > 0) {
              en.__flash -= dt;
              const f = Math.max(0, en.__flash) / 0.22;
              if (en.bodyMat && en.bodyMat.emissive) {
                if (en.__flashBase === undefined) en.__flashBase = en.bodyMat.emissive.getHex();
                en.bodyMat.emissive.setHex(0xff5555);
                en.bodyMat.emissiveIntensity = 0.15 + f * 1.1;
              }
            } else if (en.bodyMat && en.bodyMat.emissive && en.__flashBase !== undefined) {
              en.bodyMat.emissive.setHex(en.__flashBase);
              en.bodyMat.emissiveIntensity = en.__flashBase === 0 ? 0 : 0.2;
              en.__flashBase = undefined;
            }
          });

          // ---- death topple ----
          AN.dying = AN.dying.filter(d => {
            d.t += dt;
            const k = Math.min(1, d.t / 0.9);
            if (d.root) {
              d.root.visible = true;
              d.root.rotation.z = d.dir * k * Math.PI * 0.5;
              d.root.position.y = d.y0 - k * k * 1.1;
              d.root.scale.setScalar(Math.max(0.02, 1 - k * 0.45));
              if (k >= 1) { d.root.visible = false; d.root.scale.setScalar(1); d.root.rotation.z = 0; return false; }
            }
            return true;
          });

          // ---- FIFA players lean & arm pumping ----
          if (state.sector === 4 && fifaState && fifaState.players) {
            fifaState.players.forEach((pl, i) => {
              if (!pl.visual) return;
              const sp = pl.__lastX === undefined ? 0 : Math.hypot(pl.root.position.x - pl.__lastX, pl.root.position.z - pl.__lastZ) / Math.max(0.001, dt);
              pl.__lastX = pl.root.position.x; pl.__lastZ = pl.root.position.z;
              const runA = Math.min(1, sp / 9);
              pl.leftLeg.position.z = Math.sin(t * 13 + i) * (0.12 + runA * 0.4);
              pl.rightLeg.position.z = -Math.sin(t * 13 + i) * (0.12 + runA * 0.4);
              if (pl.armL) { pl.armL.rotation.x = -Math.sin(t * 13 + i) * runA * 0.9; pl.armR.rotation.x = Math.sin(t * 13 + i) * runA * 0.9; }
              pl.visual.rotation.x = Math.min(0.18, sp * 0.012);
            });
          }

          // ---- Drip animation: cape flutter + aura orbit ----
          try {
            if (player.capeMesh && player.capeMesh.parent) {
              const pos = player.capeMesh.geometry.attributes.position;
              const base = player.capeBase;
              const sway = Math.min(1, 0.25 + spd * 0.09);
              for (let i = 0; i < pos.count; i++) {
                const bx = base[i * 3], by = base[i * 3 + 1];
                const k = Math.max(0, -by) / 1.15;
                pos.setZ(i, Math.sin(t * 6 + by * 3 + bx * 2) * 0.12 * k * sway - k * 0.22 * sway);
              }
              pos.needsUpdate = true;
            }
            if (player.auraRings) {
              player.auraRings[0].rotation.z += dt * 1.1;
              player.auraRings[1].rotation.y += dt * 0.8;
              player.auraRings.forEach(r => { if (r.material) r.material.opacity = 0.55 + Math.sin(t * 3) * 0.25; });
            }
          } catch (e) {}

          // ---- HUD micro-animations ----
          const coinEl = (AN.coinEl || (AN.coinEl = document.getElementById('hud-coins')));
          if (coinEl) {
            if (AN.lastCoins === null) AN.lastCoins = state.coins;
            else if (state.coins !== AN.lastCoins) {
              const up = state.coins > AN.lastCoins;
              AN.lastCoins = state.coins;
              coinEl.style.transition = 'transform .12s ease-out, color .2s';
              coinEl.style.transform = up ? 'scale(1.16)' : 'scale(0.94)';
              coinEl.style.color = up ? '#fde047' : '#fda4af';
              setTimeout(() => { coinEl.style.transform = 'scale(1)'; coinEl.style.color = ''; }, 150);
            }
          }
          const hpEl = (AN.hpEl || (AN.hpEl = document.getElementById('hud-hp')));
          if (hpEl && state.hp !== AN.lastHp) {
            if (AN.lastHp !== null && state.hp < AN.lastHp) {
              hpEl.style.transition = 'transform .1s';
              hpEl.style.transform = 'translateX(-4px)';
              setTimeout(() => { hpEl.style.transform = 'translateX(3px)'; }, 90);
              setTimeout(() => { hpEl.style.transform = 'translateX(0)'; }, 190);
            }
            AN.lastHp = state.hp;
          }
        } catch (e) {}
      }

      function executeJumpImpulse() {
        const isAirJump = !player.onGround && player.coyoteTimer <= 0;
        if (isAirJump) {
          if ((player.airJumps || 0) <= 0) return;
          player.airJumps--;
          player.velY = 13.4;
          spawnSparks(player.root.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0x38bdf8, 12, 3.2);
          fxLightPulse(player.root.position, 0x38bdf8, 5, 14, 0.3);
          showToast('🚀 JETPACK DOUBLE JUMP!');
        } else {
          player.velY = 14.8;
          player.coyoteTimer = 0;
          spawnDust(player.root.position, 0x38bdf8, 5);
        }
        player.onGround = false;
        player.jumpBufferTimer = 0;
      }

      window.triggerJump = function() {
        if (player.onGround || player.coyoteTimer > 0 || (state.vehicleType === 'mech' && state.mechFlying)) {
          executeJumpImpulse();
        } else if ((player.airJumps || 0) > 0) {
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

      window.triggerSpecialAction = function() {
        if (state.vehicleType === 'mech') { window.triggerMechSignature(); return; }
        if (state.vehicleType === 'tank') { window.triggerTankAbility(); return; }
        if (state.vehicleType === 'boat') { window.activateBoatAbility(); return; }
        if (state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6) {
          window.fireAction();
          return;
        }
        if (window.NUGGIE_STORY && !NUGGIE_STORY.canUseFeature('special')) {
          showToast(`🔒 ${NUGGIE_STORY.getFeatureLockReason('special')}`);
          return;
        }
        window.triggerEraseAbility();
        if (typeof L === 'function' && L('aNova') && AP.nova <= 0) {
          UPG.nova();
        }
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

      window.triggerTankAbility = function() {
        if (state.vehicleType !== 'tank' || tankAbilityCooldown > 0) return;
        const tank = TANK_MODELS[state.selectedTankIdx];
        const f = new THREE.Vector3(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y)).normalize();
        const muzzle = player.root.position.clone().add(new THREE.Vector3(0, 1.8, 0)).addScaledVector(f, 3.4);
        const right = new THREE.Vector3(f.z, 0, -f.x);
        const mod = MOD_MODELS[state.selectedModIdx] || { bonusDmg: 0 };
        const dmg = tank.dmg + mod.bonusDmg;
        const idx = state.selectedTankIdx % 5;
        if (idx === 0) {
          spawnBullet(muzzle, f, 112, dmg * 4.2, 0xfde68a, 0.58);
          spawnShockwave(muzzle, 0xfbbf24, 4.2);
        } else if (idx === 1) {
          for (let i=-2;i<=2;i++) {
            const d=f.clone().addScaledVector(right,i*0.13).normalize();
            const b=spawnBullet(muzzle.clone().addScaledVector(right,i*0.25),d,82,dmg*1.8,0x22d3ee,0.3);
            if (b) { b.home=true; b.turn=3.8; b.life=4.5; }
          }
        } else if (idx === 2) {
          spawnBullet(muzzle.clone().add(new THREE.Vector3(0,2,0)),f.clone().add(new THREE.Vector3(0,-0.28,0)).normalize(),72,dmg*5.5,0xa78bfa,0.8);
          spawnShockwave(muzzle,0xa78bfa,5.5);
        } else if (idx === 3) {
          for(let i=-2;i<=2;i++) {
            const d=f.clone().addScaledVector(right,i*0.2).normalize();
            spawnBullet(muzzle,d,62,dmg*1.65,0xfb923c,0.42);
            spawnDust(muzzle,0xff6b22,5);
          }
        } else {
          player.velX += f.x*32; player.velZ += f.z*32;
          spawnShockwave(player.root.position,0x38bdf8,7);
          spawnDust(player.root.position,0x7dd3fc,22);
        }
        tankAbilityCooldown = [13,16,18,15,11][idx];
        showToast(`🚜 ${tank.ability} ACTIVATED — ${tank.weapon}!`);
        updateHud();
      };

      window.triggerMechSignature = function() {
        if (state.vehicleType !== 'mech' || mechFlightCooldown > 0) return;
        const mech = MECH_MODELS[state.selectedMechIdx];
        const f = new THREE.Vector3(Math.sin(player.root.rotation.y),0,Math.cos(player.root.rotation.y)).normalize();
        const right = new THREE.Vector3(f.z,0,-f.x);
        const origin = player.root.position.clone().add(new THREE.Vector3(0,3.8,0));
        const idx = state.selectedMechIdx % 10;
        if (idx === 2 || idx === 5 || idx === 6 || idx === 9) {
          for(let i=-3;i<=3;i++) {
            const d=f.clone().addScaledVector(right,i*0.12).normalize();
            spawnBullet(origin.clone().addScaledVector(right,i*0.8),d,112,mech.dmg*2.5,idx===6?0x22d3ee:0x60a5fa,0.38);
          }
        } else if (idx === 3 || idx === 4 || idx === 8) {
          for(let i=0;i<5;i++) {
            const target=enemies.filter(e=>e.hp>0).sort((a,b)=>a.root.position.distanceTo(player.root.position)-b.root.position.distanceTo(player.root.position))[i];
            if(target) damageEnemy(target,mech.dmg*2.2);
          }
          spawnShockwave(origin,0xf43f5e,8);
        } else {
          for(let i=-1;i<=1;i++) {
            const d=f.clone().addScaledVector(right,i*0.18).normalize();
            spawnBullet(origin,d,125,mech.dmg*3.4,idx===1?0x38bdf8:0xfef08a,0.52);
          }
          spawnShockwave(origin,0x38bdf8,6);
        }
        mechFlightCooldown = 16;
        showToast(`🤖 ${mech.ability} — ${mech.weapon}!`);
        updateHud();
      };

      window.toggleMechFly = function() {
        if (state.vehicleType !== 'mech') return;
        state.mechFlying = !state.mechFlying;
        mechJetFlames.forEach(flame => { flame.material.color.setHex(state.mechFlying ? 0xff8a24 : 0x60dfff); });
        state.screenShake = Math.max(state.screenShake || 0, 0.3);
        spawnShockwave(player.root.position, state.mechFlying ? 0xffa12b : 0x38bdf8, 7);
        updateHud();
        showToast(state.mechFlying ? '🚀 TRANSFORMATION COMPLETE — JETPACKS IGNITED!' : '🛬 FLIGHT MODE RETRACTED — LANDING!');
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

      function mechBladeStrike() {
        const forward = new THREE.Vector3(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y));
        spawnSwordSlashArc(player.root.position, forward, 0xec4899, 10);
        enemies.forEach(en => {
          if (en.hp > 0 && en.root.position.distanceTo(player.root.position) < 12) {
            damageEnemy(en, 520);
          }
        });
        state.screenShake = Math.max(state.screenShake || 0, 0.25);
      }
      window.triggerMechBlade = function() {
        if (state.vehicleType !== 'mech') return;
        if (!mechRig) { mechBladeStrike(); return; }
        if (mechRig.bladeT > 0) return;
        mechRig.bladeT = 0.7; mechRig.bladeHit = true;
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
        const aimInfo = computeSmartAimPoint(player.root.position.clone().add(new THREE.Vector3(0, state.vehicleType === 'mech' ? 4.2 : 1.15, 0)));
        if (state.vehicleType === 'none' && !SC.on) {
          const faceDx = aimInfo.point.x - player.root.position.x;
          const faceDz = aimInfo.point.z - player.root.position.z;
          if (faceDx * faceDx + faceDz * faceDz > 0.05) {
            player.root.rotation.y = Math.atan2(faceDx, faceDz);
            lastFireAimYaw = player.root.rotation.y;
            fireFaceHoldTimer = 0.45;
          }
        }
        const forward = new THREE.Vector3(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y)).normalize();

        // Directional Melee Sword / Hammer / Scythe Slash (Forward Cleave Arc + Knockback + Bullet Parry!)
        if (state.weaponMode === 'melee' && state.vehicleType === 'none') {
          if (state.slashCooldown > 0) return;
          const melee0 = MELEE_MODELS[state.selectedMeleeIdx], melee = Object.assign({}, melee0, { reach: melee0.reach * UPG.reach(), cooldown: melee0.cooldown * UPG.cd() }); AP.s.swings++;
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
                damageEnemy(en, (melee.dmg + mod.bonusDmg) * UPG.melee()); UPG.lifeHit();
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

        let aimDir = aimInfo.point.clone().sub(muzzlePos);
        if (aimDir.lengthSq() < 0.01) aimDir.copy(forward);
        else aimDir.normalize();

        if (SC.on && state.vehicleType === 'none') {
          aimDir.copy(SC.dir); muzzlePos.copy(SC.eye).addScaledVector(SC.dir, 1.0);
          SC.kick += GUN_MODELS[state.selectedGunIdx].archetype === 'sniper' ? 0.02 : 0.007;
        }
        const ch = document.getElementById('crosshair');
        if (ch) { ch.classList.add('firing'); clearTimeout(ch._ft); ch._ft = setTimeout(() => ch.classList.remove('firing'), 90); }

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
          const colors = [0x38bdf8,0x60a5fa,0xffd166,0xf97316,0x22d3ee,0x93c5fd,0x67e8f9,0xef4444,0xf43f5e,0x34d399];
          const idx = state.selectedMechIdx % 10;
          const shots = (idx === 4 || idx === 5 || idx === 9) ? [-2,-1,0,1,2] : [-1,1];
          shots.forEach((side) => {
            const dir = aimDir.clone().addScaledVector(rightVec,side*0.035).normalize();
            spawnBullet(muzzlePos.clone().addScaledVector(rightVec,side*0.68),dir,idx===2?130:105,mech.dmg+mod.bonusDmg,colors[idx],idx===2?0.48:0.34);
          });
          spawnDust(muzzlePos, colors[idx], 5);
          return;
        }

        if (state.vehicleType === 'boat') { fireBoatWeapon(forward, mod); return; }
        if (state.vehicleType === 'tank') {
          const tank = TANK_MODELS[state.selectedTankIdx];
          const idx = state.selectedTankIdx % 5;
          const tankMuzzle = player.root.position.clone().add(new THREE.Vector3(0,1.8,0)).addScaledVector(forward,3.4);
          const tankColors = [0xfde68a,0x22d3ee,0xa78bfa,0xfb923c,0x38bdf8];
          if (idx === 1) {
            const right = new THREE.Vector3(forward.z,0,-forward.x);
            [-1,0,1].forEach(side=>spawnBullet(tankMuzzle.clone().addScaledVector(right,side*0.45),forward.clone().addScaledVector(right,side*0.055).normalize(),82,tank.dmg+mod.bonusDmg,tankColors[idx],0.27));
          } else {
            spawnBullet(tankMuzzle,forward,idx===2?118:88,tank.dmg+mod.bonusDmg,tankColors[idx],idx===2?0.48:0.36);
          }
          spawnDust(tankMuzzle,tankColors[idx],4);
          tankRecoil = 1; state.screenShake = Math.max(state.screenShake || 0, 0.18);
          return;
        }
        // Standard On-Foot / Tank / Boat Firing with Magazine Ammo, Spread & Gun Recoil
        const gun = GUN_MODELS[state.selectedGunIdx];
        if (state.vehicleType === 'none') {
          if (state.reloadingTimer > 0) return;
          if (state.ammo <= 0) {
            state.reloadingTimer = gun.reloadTime * UPG.reload();
            updateHud();
            showToast(`🔄 Magazine Empty! Reloading ${gun.name}...`);
            return;
          }
          const infAmmo = !!(window.NUGGIE_STORY && NUGGIE_STORY.getSandboxFlags().infAmmo);
          if (!infAmmo) {
            state.ammo--; AP.s.shots++;
            if (state.ammo === 0) {
              state.reloadingTimer = gun.reloadTime * UPG.reload();
              showToast(`🔄 Auto-reloading ${gun.name}...`);
            }
          } else {
            AP.s.shots++;
          }
          state.gunRecoil = gun.archetype === 'sniper' ? 0.35 : gun.archetype === 'heavy' ? 0.28 : 0.14;
          try { window.NUGGIE_STORY && NUGGIE_STORY.onPlayerShot(); } catch (e) {}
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

        const shotDmg = baseDmg + mod.bonusDmg;
        const themedColor = gun.color;
        if (gun.theme === 'fire' || gun.theme === 'electric') {
          for (const side of [-1, 0, 1]) {
            const d = aimDir.clone().add(new THREE.Vector3(side * 0.045, side === 0 ? 0 : 0.012, 0)).normalize();
            spawnBullet(muzzlePos.clone(), d, projSpeed * 0.96, shotDmg * 0.62, themedColor, projRadius * 0.82);
          }
          spawnShockwave(muzzlePos, themedColor, gun.theme === 'fire' ? 2.8 : 1.8);
        } else if (gun.theme === 'ice' || gun.theme === 'valkyrie') {
          for (const side of [-1, 1]) {
            const d = aimDir.clone().add(new THREE.Vector3(side * 0.035, 0.008, 0)).normalize();
            spawnBullet(muzzlePos.clone().add(new THREE.Vector3(side * 0.12,0,0)), d, projSpeed * 1.08, shotDmg * 0.72, themedColor, projRadius * 0.9);
          }
          if (gun.theme === 'ice') spawnShockwave(muzzlePos, themedColor, 2.2);
        } else if (gun.theme === 'gold' || gun.theme === 'nova') {
          spawnBullet(muzzlePos, aimDir, projSpeed * 0.82, shotDmg * 1.28, themedColor, projRadius * 1.55);
          spawnShockwave(muzzlePos, themedColor, gun.theme === 'nova' ? 4.2 : 3.2);
        } else {
          spawnBullet(muzzlePos, aimDir, gun.theme === 'rail' || gun.theme === 'barrett' ? 185 : projSpeed * (gun.theme === 'plasma' ? 1.22 : 1.05), shotDmg * (gun.theme === 'rail' || gun.theme === 'barrett' ? 1.42 : 1), themedColor, projRadius * (gun.theme === 'rail' ? 0.72 : 1));
          if (gun.theme === 'solar' || gun.theme === 'plasma') spawnDust(muzzlePos, themedColor, 5);
        }
        spawnDust(muzzlePos, themedColor, gun.theme === 'fire' ? 5 : 3);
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
        if (window.updateControlsUi) window.updateControlsUi();
      };

      window.openShopModal = function(tab) {
        if (window.NUGGIE_STORY && !NUGGIE_STORY.canUseFeature('shops')) {
          showToast(`🔒 ${NUGGIE_STORY.getFeatureLockReason('shops')}`);
          return;
        }
        if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch (_) {} }
        if (window.stopFiring) window.stopFiring();
        document.getElementById('shop-modal').classList.add('open');
        window.renderShopTab(tab || 'guns');
      };

      window.renderShopTab = function(tab) {
        const grid = document.getElementById('shop-grid');
        grid.innerHTML = '';
        ['guns', 'melee', 'mods', 'tanks', 'mechs', 'boats'].forEach(t => {
          const tb = document.getElementById(`shop-tab-${t}`);
          if (tb) tb.classList.toggle('active', t === tab);
        });
        let list = GUN_MODELS;
        let selectedIdx = state.selectedGunIdx;

        if (tab === 'melee') { list = MELEE_MODELS; selectedIdx = state.selectedMeleeIdx; }
        else if (tab === 'mods') { list = MOD_MODELS; selectedIdx = state.selectedModIdx; }
        else if (tab === 'tanks') { list = TANK_MODELS; selectedIdx = state.selectedTankIdx; }
        else if (tab === 'mechs') { list = MECH_MODELS; selectedIdx = state.selectedMechIdx; }
        else if (tab === 'boats') { list = BOAT_MODELS; selectedIdx = state.selectedBoatIdx; }

        const isFree = !!(window.NUGGIE_STORY && NUGGIE_STORY.isFreeMode());
        const ownedSet = state.owned[tab] || new Set([0]);

        list.forEach((item, i) => {
          const lockInfo = !isFree && window.NUGGIE_STORY ? NUGGIE_STORY.getShopLockInfo(tab, i) : null;
          const isLocked = !!(lockInfo && lockInfo.locked);
          const isOwned = isFree || ownedSet.has(i);
          const isEquipped = isOwned && selectedIdx === i;
          const cost = isFree ? 0 : (item.price !== undefined ? item.price : (i === 0 ? 0 : 400 + i * 250));
          const rolePill = item.role ? `<span class="shop-role">${item.role}</span>` : '';
          const statTag = tab === 'guns'
            ? `DMG ${item.dmg} • Mag ${item.magSize} • ${item.ability || ''}`
            : tab === 'melee'
            ? `DMG ${item.dmg} • Reach ${item.reach}m`
            : tab === 'mods'
            ? `+${item.bonusDmg} Bonus DMG`
            : `DMG ${item.dmg} • SPD ${item.speed}${item.ability ? ' • ' + item.ability : ''}`;

          const btn = document.createElement('button');
          btn.className = 'ui-btn text-left p-3 rounded-xl flex items-center justify-between gap-2' + (isLocked ? ' opacity-60' : '');
          btn.innerHTML = `
            <div>
              <div class="font-black text-slate-100 flex items-center gap-2 flex-wrap">${item.name} ${rolePill}</div>
              <div class="text-[10px] text-slate-400 mt-0.5">${isLocked ? `🔒 ${lockInfo.reason}` : statTag}</div>
            </div>
            <span class="${isLocked ? 'text-rose-300' : isEquipped ? 'text-emerald-300' : isOwned ? 'text-sky-300' : 'text-amber-300'} font-black whitespace-nowrap">
              ${isLocked ? '🔒 LOCKED' : isEquipped ? 'EQUIPPED' : isOwned ? (isFree ? 'FREE EQUIP' : 'EQUIP') : `🪙 ${cost.toLocaleString()}`}
            </span>`;

          btn.onclick = () => {
            if (isLocked) {
              showToast(`🔒 ${lockInfo.reason}`);
              return;
            }
            if (!isOwned) {
              if (state.coins < cost) {
                showToast(`❌ Need 🪙 ${cost.toLocaleString()} Coins! Complete Story goals, chests or minigames!`);
                return;
              }
              state.coins -= cost;
              ownedSet.add(i);
            } else {
              ownedSet.add(i);
            }

            if (tab === 'guns') {
              state.selectedGunIdx = i;
              state.weaponMode = 'gun';
              state.maxAmmo = Math.round(item.magSize * UPG.mag());
              state.ammo = state.maxAmmo;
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
              try { window.NUGGIE_STORY && NUGGIE_STORY.onVehicleEnter('tank'); } catch (e) {}
              updateHud();
            } else if (tab === 'mechs') {
              state.selectedMechIdx = i;
              state.vehicleType = 'mech';
              state.mechFlying = false;
              vehicleRig.visible = true;
              player.gunMesh.visible = false;
              player.bladeMesh.visible = false;
              rebuildVehicleMesh();
              try { window.NUGGIE_STORY && NUGGIE_STORY.onVehicleEnter('mech'); } catch (e) {}
              updateHud();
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
              try { window.NUGGIE_STORY && NUGGIE_STORY.onVehicleEnter('boat'); } catch (e) {}
            }
            updateHud();
            try { window.NUGGIE_STORY && NUGGIE_STORY.saveProgress(); } catch (e) {}
            showToast(`✅ ${isOwned ? 'Equipped' : 'Unlocked & Deployed'} ${item.name}!`);
            closeModal('shop-modal');
          };
          grid.appendChild(btn);
        });
      };

      window.autoEquipBest = function() {
        const isFree = !!(window.NUGGIE_STORY && NUGGIE_STORY.isFreeMode());
        const pickBest = (tab, list, scoreFn) => {
          const owned = state.owned[tab] || new Set([0]);
          let bestIdx = 0, bestScore = -1;
          list.forEach((it, i) => {
            const unlocked = isFree || (owned.has(i) && !(window.NUGGIE_STORY && NUGGIE_STORY.getShopLockInfo(tab, i)?.locked));
            if (unlocked && scoreFn(it) > bestScore) { bestScore = scoreFn(it); bestIdx = i; }
          });
          return bestIdx;
        };
        state.selectedGunIdx = pickBest('guns', GUN_MODELS, g => g.dmg);
        state.selectedMeleeIdx = pickBest('melee', MELEE_MODELS, m => m.dmg);
        state.selectedModIdx = pickBest('mods', MOD_MODELS, m => m.bonusDmg);
        state.selectedTankIdx = pickBest('tanks', TANK_MODELS, t => t.dmg);
        state.selectedMechIdx = pickBest('mechs', MECH_MODELS, m => m.dmg);
        state.selectedBoatIdx = pickBest('boats', BOAT_MODELS, b => b.dmg);
        const gun = GUN_MODELS[state.selectedGunIdx] || GUN_MODELS[0];
        state.maxAmmo = Math.round(gun.magSize * UPG.mag());
        state.ammo = state.maxAmmo;
        state.reloadingTimer = 0;
        rebuildEquippedWeaponMeshes(player, state.selectedGunIdx, state.selectedMeleeIdx);
        if (state.vehicleType !== 'none') rebuildVehicleMesh();
        updateHud();
        try { window.NUGGIE_STORY && NUGGIE_STORY.saveProgress(); } catch (e) {}
        showToast(`⚡ Auto-Equipped Best Loadout: ${gun.name} + ${MELEE_MODELS[state.selectedMeleeIdx].name}!`);
        closeModal('shop-modal');
      };

      window.openBoutiqueModal = function(tab) {
        if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch (_) {} }
        if (window.stopFiring) window.stopFiring();
        document.getElementById('boutique-modal').classList.add('open');
        window.renderBoutiqueTab(tab || 'skins');
      };

      window.renderBoutiqueTab = function(tab) {
        const grid = document.getElementById('boutique-grid');
        grid.innerHTML = '';
        const list = tab === 'skins' ? NUGGIE_SKINS : tab === 'drip' ? NUGGIE_DRIP : EMOTE_LIST;
        const ownedSet = state.owned[tab] || new Set([0]);
        const selectedIdx = tab === 'skins' ? state.selectedSkinIdx : tab === 'drip' ? state.selectedDripIdx : state.selectedEmoteIdx;

        const isFree = !!(window.NUGGIE_STORY && NUGGIE_STORY.isFreeMode());
        list.forEach((item, i) => {
          const isOwned = isFree || ownedSet.has(i);
          const isEquipped = isOwned && selectedIdx === i;
          const cost = isFree || i === 0 ? 0 : (item.price !== undefined ? item.price : (tab === 'skins' ? 400 + i * 150 : tab === 'drip' ? 350 + i * 140 : 300 + i * 120));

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
      // USER-FRIENDLY INPUT CONTROLS: PC MOUSE-LOOK, FLOATING JOYSTICK,
      // UNIVERSAL HOTKEYS, SMART AIM-ASSIST & COMFORT SETTINGS
      // ========================================================
      const CTRL_LS_KEY = 'nuggies_ctrl_v1';
      const isCoarseDefault = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      const CTRL = Object.assign({
        mouseLook: !isCoarseDefault,
        sensitivity: 1.0,
        invertY: false,
        aimAssist: true,
        autoFire: false,
        touchMode: 'auto' // 'auto' | 'on' | 'off'
      }, (() => { try { return JSON.parse(localStorage.getItem(CTRL_LS_KEY) || '{}'); } catch (_) { return {}; } })());
      window.CTRL = CTRL;
      function saveCtrl() { try { localStorage.setItem(CTRL_LS_KEY, JSON.stringify(CTRL)); } catch (_) {} }

      let detectedInput = isCoarseDefault ? 'touch' : 'desktop';
      let touchSprintHeld = false;
      let autoFireCd = 0;
      let crosshairCheckAcc = 0;
      let fireFaceHoldTimer = 0;
      let lastFireAimYaw = 0;
      let mouseNdc = { x: 0, y: 0 };
      let rightDragMoved = false;
      let rightDragDown = false;
      let lockedEnemyRef = null;
      let targetLockRing = null;
      const aimRaycaster = new THREE.Raycaster();
      const aimTmpVec = new THREE.Vector3();

      function findScreenLockTarget(maxDist) {
        const useCursorNdc = detectedInput === 'desktop' && document.pointerLockElement !== canvas && !CTRL.mouseLook;
        const cx = useCursorNdc ? mouseNdc.x : 0;
        const cy = useCursorNdc ? mouseNdc.y : 0;
        const maxRad = detectedInput === 'touch' ? 0.34 : 0.25;
        let best = null, bestScore = Infinity;
        const pp = player.root.position;
        for (let i = 0; i < enemies.length; i++) {
          const en = enemies[i];
          if (!en || en.hp <= 0 || !en.root) continue;
          const tp = aimTmpVec.copy(en.root.position);
          tp.y += en.isBoss ? 2.2 : 1.15;
          const dist = tp.distanceTo(pp);
          if (dist < 1.0 || dist > (maxDist || 92)) continue;
          tp.project(camera);
          if (tp.z < -1 || tp.z > 1) continue;
          const sDist = Math.hypot(tp.x - cx, tp.y - cy);
          if (sDist <= maxRad) {
            const score = sDist * 3.2 + (dist / 92) * 0.45 - (en.isBoss ? 0.08 : 0);
            if (score < bestScore) { bestScore = score; best = en; }
          }
        }
        return best;
      }

      function computeSmartAimPoint(muzzleOrigin) {
        const nonCombat = state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6;
        if (!nonCombat && window.CTRL && CTRL.aimAssist) {
          const locked = findScreenLockTarget(92);
          if (locked) {
            lockedEnemyRef = locked;
            const pt = locked.root.position.clone().add(new THREE.Vector3(0, locked.isBoss ? 2.2 : 1.15, 0));
            return { point: pt, enemy: locked };
          }
        }
        lockedEnemyRef = null;
        // True 3D raycast from crosshair (or cursor in unlocked Drag mode) so bullets never dive into the dirt!
        const useCursorNdc = detectedInput === 'desktop' && document.pointerLockElement !== canvas && !CTRL.mouseLook;
        aimRaycaster.setFromCamera(useCursorNdc ? mouseNdc : { x: 0, y: 0 }, camera);
        const ray = aimRaycaster.ray;
        // Intersect with player height plane or pick a crisp point 52m ahead along the crosshair ray
        let aimPt = ray.origin.clone().addScaledVector(ray.direction, 52);
        if (ray.direction.y < -0.04) {
          const targetY = player.root.position.y + 1.1;
          const tHit = (targetY - ray.origin.y) / ray.direction.y;
          if (tHit > 4 && tHit < 90) {
            aimPt = ray.origin.clone().addScaledVector(ray.direction, tHit);
          }
        }
        if (aimPt.y < player.root.position.y + 0.5) aimPt.y = player.root.position.y + 1.05;
        return { point: aimPt, enemy: null };
      }

      function updateTargetLockRing(dt, t) {
        const nonCombat = state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6;
        const target = (!nonCombat && CTRL.aimAssist) ? findScreenLockTarget(92) : null;
        lockedEnemyRef = target;
        const ch = document.getElementById('crosshair');
        if (ch) ch.classList.toggle('locked-target', !!target);
        if (!target || !target.root) {
          if (targetLockRing) targetLockRing.visible = false;
          return;
        }
        if (!targetLockRing || !targetLockRing.parent) {
          targetLockRing = new THREE.Mesh(
            new THREE.RingGeometry(0.95, 1.32, 20),
            new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
          );
          targetLockRing.rotation.x = -Math.PI / 2;
          levelGroup.add(targetLockRing);
        }
        targetLockRing.visible = true;
        const sc = target.isBoss ? 2.1 : 1.05;
        const pulse = sc * (1 + Math.sin(t * 9) * 0.1);
        targetLockRing.scale.set(pulse, pulse, 1);
        targetLockRing.rotation.z += dt * 2.5;
        targetLockRing.position.set(target.root.position.x, target.root.position.y + 0.16, target.root.position.z);
      }

      window.setTouchSprint = function(v) {
        touchSprintHeld = !!v;
        const b = document.getElementById('btn-sprint');
        if (b) b.classList.toggle('active-hold', touchSprintHeld);
      };

      function isAnyOverlayOpen() {
        if (window.__gameMenuOpen || window.__apOpen) return true;
        if (document.querySelector('.modal-backdrop.open')) return true;
        const mm = document.getElementById('meta-modal');
        if (mm && mm.classList.contains('open')) return true;
        const si = document.getElementById('studio-intro');
        if (si && si.style.display !== 'none' && !window.__studioIntroEnded) return true;
        return false;
      }

      function applyInputMode() {
        const useDesktop = CTRL.touchMode === 'off' ? true : CTRL.touchMode === 'on' ? false : detectedInput === 'desktop';
        document.body.classList.toggle('input-desktop', useDesktop);
        document.body.classList.toggle('input-touch', !useDesktop);
      }

      function findAimAssistTarget(origin, dir, maxDist, minDot) {
        let best = null;
        let bestScore = -1;
        const dNorm = dir.clone().normalize();
        for (let i = 0; i < enemies.length; i++) {
          const en = enemies[i];
          if (!en || en.hp <= 0 || !en.root) continue;
          const targetPt = en.root.position.clone().add(new THREE.Vector3(0, en.isBoss ? 2.4 : 1.15, 0));
          const toEn = targetPt.sub(origin);
          const dist = toEn.length();
          if (dist < 1.2 || dist > maxDist) continue;
          const dot = toEn.divideScalar(dist).dot(dNorm);
          if (dot >= minDot) {
            const score = dot * 2.2 - (dist / maxDist) * 0.5 + (en.isBoss ? 0.12 : 0);
            if (score > bestScore) { bestScore = score; best = en; }
          }
        }
        return best;
      }

      window.updateControlsUi = function() {
        applyInputMode();
        const nonCombat = state.sector === 2 || state.sector === 3 || state.sector === 4 || state.sector === 6;
        const locked = document.pointerLockElement === canvas;
        document.body.classList.toggle('pointer-locked', locked);
        const showCh = !nonCombat && (state.vehicleType !== 'none' || state.weaponMode === 'gun') && (document.body.classList.contains('input-desktop') || locked);
        document.body.classList.toggle('show-crosshair', showCh);
        document.body.classList.toggle('show-lock-hint', document.body.classList.contains('input-desktop') && CTRL.mouseLook && !locked && !isAnyOverlayOpen());

        const bar = document.getElementById('pc-control-bar');
        if (bar) {
          const chip = (k, lbl) => `<span class="kchip"><kbd>${k}</kbd> ${lbl}</span>`;
          let chips = [];
          if (state.sector === 2) {
            chips = [chip('WASD', 'Drive'), chip('Shift/Space', 'Drift'), chip(CTRL.mouseLook ? 'L-Click/F' : 'F', 'Item/Boost'), chip('M', 'Map'), chip('H', 'Controls')];
          } else if (state.sector === 4) {
            chips = [chip('WASD', 'Run'), chip('Shift', 'Sprint'), chip('Space', 'Jump'), chip(CTRL.mouseLook ? 'L-Click/F' : 'F', 'Power Kick'), chip('H', 'Controls')];
          } else if (state.sector === 3) {
            chips = [chip('WASD', 'Move'), chip('Shift', 'Sprint'), chip(CTRL.mouseLook ? 'L-Click/F' : 'F', 'High Beam Stun'), chip('M', 'Map'), chip('H', 'Controls')];
          } else if (state.sector === 6) {
            chips = [chip('WASD', 'Move'), chip('Shift', 'Sprint'), chip('Space', 'Jump'), chip('F', 'Dash'), chip('H', 'Controls')];
          } else if (state.vehicleType === 'mech') {
            chips = [chip('WASD', 'Pilot'), chip('L-Click/F', 'Beam'), chip('Space', 'Fly'), chip('Q', 'Special'), chip('C', 'Bomb'), chip('X', 'Blade'), chip('E', 'Exit')];
          } else if (state.vehicleType === 'tank') {
            chips = [chip('WASD', 'Drive'), chip('L-Click/F', 'Cannon'), chip('Q', 'Special'), chip('E', 'Exit'), chip('H', 'Controls')];
          } else if (state.vehicleType === 'boat') {
            chips = [chip('WASD', 'Sail'), chip('L-Click/F', 'Deck Guns'), chip('Q', 'Ability'), chip('E', 'Exit'), chip('H', 'Controls')];
          } else {
            chips = [
              chip('WASD', 'Move'), chip('Shift', 'Sprint'), chip('Space', 'Jump'),
              chip(CTRL.mouseLook ? 'L-Click' : 'F', state.weaponMode === 'melee' ? 'Slash' : 'Fire'),
              chip('R-Click', 'Scope'), chip('1/2', 'Gun/Melee'), chip('Q', 'Special'),
              chip('T', 'Vehicle'), chip('M', 'Map'), chip('B', 'Shop'), chip('H', 'Help')
            ];
          }
          bar.innerHTML = chips.join('');
        }
      };

      const joyZone = document.getElementById('joy-zone');
      const joyKnob = document.getElementById('joy-knob');
      const joyTouchPad = document.getElementById('joy-touch-pad');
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
        joyZone.classList.remove('floating-active');
        joyZone.style.left = '';
        joyZone.style.top = '';
        joyZone.style.bottom = '';
      }

      function beginJoystick(e, floatToFinger) {
        e.preventDefault();
        e.stopPropagation();
        if (e.pointerType === 'touch') { detectedInput = 'touch'; window.updateControlsUi(); }
        joyPointerId = e.pointerId;
        if (floatToFinger) {
          const size = joyZone.offsetWidth || 112;
          const x = Math.max(8, Math.min(window.innerWidth * 0.45 - size / 2, e.clientX - size / 2));
          const y = Math.max(window.innerHeight * 0.42, Math.min(window.innerHeight - size - 8, e.clientY - size / 2));
          joyZone.style.left = `${x}px`;
          joyZone.style.top = `${y}px`;
          joyZone.style.bottom = 'auto';
        }
        joyZone.classList.add('floating-active');
        if (e.currentTarget && e.currentTarget.setPointerCapture) {
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
        }
        applyJoystickCoords(e.clientX, e.clientY);
      }

      joyZone.addEventListener('pointerdown', (e) => beginJoystick(e, false));
      if (joyTouchPad) {
        joyTouchPad.addEventListener('pointerdown', (e) => {
          if (joyPointerId !== null) return;
          beginJoystick(e, true);
        });
        joyTouchPad.addEventListener('pointermove', (e) => {
          if (e.pointerId === joyPointerId) { e.preventDefault(); applyJoystickCoords(e.clientX, e.clientY); }
        });
      }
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
      if (joyTouchPad) {
        joyTouchPad.addEventListener('pointerup', resetJoystick);
        joyTouchPad.addEventListener('pointercancel', resetJoystick);
      }
      window.addEventListener('pointerup', resetJoystick);
      window.addEventListener('pointercancel', resetJoystick);
      window.addEventListener('blur', () => { clearJoystickState(); window.stopFiring(); window.setTouchSprint(false); Object.keys(keys).forEach(k => { keys[k] = false; }); });

      // True Spherical Camera Orbit: Pointer Lock Mouse-Look (PC) + Multi-Touch Drag Fallback
      let camYaw = Math.PI;
      let camPitch = 0.34;
      let camPointerId = null;
      let lastCamX = 0, lastCamY = 0;

      function applyCameraDelta(dx, dy, scale) {
        const sm = SC.on ? Math.max(0.08, Math.tan(camera.fov * Math.PI / 360) / 0.554) : 1;
        const sens = (CTRL.sensitivity || 1.0) * (scale || 1);
        const ySign = CTRL.invertY ? -1 : 1;
        camYaw -= dx * 0.0045 * sm * sens;
        if (SC.on) SC.pitch = Math.max(-0.7, Math.min(1.0, SC.pitch - dy * 0.004 * sm * sens * ySign));
        else camPitch = Math.max(0.08, Math.min(1.28, camPitch + dy * 0.004 * sens * ySign));
      }

      document.addEventListener('pointerlockchange', () => {
        if (document.pointerLockElement !== canvas) window.stopFiring();
        window.updateControlsUi();
      });

      canvas.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') {
          detectedInput = 'touch';
          window.updateControlsUi();
        } else if (e.pointerType === 'mouse') {
          detectedInput = 'desktop';
          mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
          mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
          window.updateControlsUi();
        }
        if (isAnyOverlayOpen()) return;

        // Right-Click: in Mouse-Look toggles Scope; in Drag-Camera, hold & drag to turn camera (or tap for Scope!)
        if (e.button === 2) {
          if (CTRL.mouseLook && document.pointerLockElement === canvas) {
            toggleScope();
          } else {
            rightDragDown = true;
            rightDragMoved = false;
            camPointerId = e.pointerId;
            lastCamX = e.clientX;
            lastCamY = e.clientY;
          }
          return;
        }

        // Left-Click on PC: ALWAYS fires immediately (zero wasted clicks!)
        if (e.pointerType === 'mouse' && e.button === 0) {
          if (CTRL.mouseLook && document.pointerLockElement !== canvas && canvas.requestPointerLock) {
            try { canvas.requestPointerLock(); } catch (_) {}
          }
          window.startFiring();
          return;
        }

        // Touch drag on right side of screen orbits camera
        if (camPointerId === null && e.pointerId !== joyPointerId) {
          camPointerId = e.pointerId;
          lastCamX = e.clientX;
          lastCamY = e.clientY;
        }
      });

      window.addEventListener('mousemove', (e) => {
        mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
        if (document.pointerLockElement === canvas) {
          applyCameraDelta(e.movementX || 0, e.movementY || 0, 0.72);
        }
      });

      window.addEventListener('pointermove', (e) => {
        if (document.pointerLockElement === canvas) return;
        if (e.pointerId === camPointerId) {
          const dx = e.clientX - lastCamX;
          const dy = e.clientY - lastCamY;
          if (rightDragDown && Math.hypot(dx, dy) > 3) rightDragMoved = true;
          lastCamX = e.clientX;
          lastCamY = e.clientY;
          applyCameraDelta(dx, dy, 1.35);
        }
      });
      window.addEventListener('pointerup', (e) => {
        if (e.button === 0 && e.pointerType === 'mouse') window.stopFiring();
        if (e.button === 2 && rightDragDown) {
          if (!rightDragMoved) toggleScope();
          rightDragDown = false;
          rightDragMoved = false;
        }
        if (e.pointerId === camPointerId) camPointerId = null;
      });
      window.addEventListener('pointercancel', (e) => {
        if (e.pointerId === camPointerId) camPointerId = null;
      });

      const keys = {};
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) return;
        const k = e.key.toLowerCase();
        if (detectedInput !== 'desktop') { detectedInput = 'desktop'; window.updateControlsUi(); }

        if (k === 'escape') {
          const cm = document.getElementById('controls-modal');
          if (cm && cm.classList.contains('open')) { e.preventDefault(); closeControlsModal(); return; }
          ['shop-modal', 'boutique-modal', 'cinema-modal'].forEach(id => {
            const el = document.getElementById(id);
            if (el && el.classList.contains('open')) closeModal(id);
          });
          if (window.META) META.close();
          return;
        }
        if ((k === 'h' || e.key === '?') && !e.repeat) {
          e.preventDefault();
          const cm = document.getElementById('controls-modal');
          if (cm && cm.classList.contains('open')) closeControlsModal(); else openControlsModal();
          return;
        }
        if (k === 'm' && !e.repeat) {
          e.preventDefault();
          if (window.__gameMenuOpen) closeGameDrawer(); else openGameDrawer('maps');
          return;
        }
        if (k === 'j' && !e.repeat) {
          e.preventDefault();
          if (window.NUGGIE_STORY) NUGGIE_STORY.openPrimaryPanel();
          return;
        }
        if (k === 'b' && !e.repeat) {
          e.preventDefault();
          const sm = document.getElementById('shop-modal');
          if (sm && sm.classList.contains('open')) closeModal('shop-modal'); else openShopModal('guns');
          return;
        }
        if (isAnyOverlayOpen()) return;

        if (k === ' ' || e.code === 'Space') {
          e.preventDefault();
          keys[' '] = true;
          if (!e.repeat) {
            if (state.vehicleType === 'mech') toggleMechFly();
            else triggerJump();
          }
          return;
        }
        keys[k] = true;
        if (e.repeat) return;
        if (k === 'f') { window.startFiring(); }
        else if (k === 'v') { toggleScope(); }
        else if (k === 'r') { unjamOrRepairGun(); }
        else if (k === 'q') { window.triggerSpecialAction(); }
        else if (k === 'g') { triggerEmote(state.selectedEmoteIdx); }
        else if (k === 't') { toggleVehicle(); }
        else if (k === '1' && state.vehicleType === 'none') {
          if (state.weaponMode !== 'gun') toggleWeaponMode();
        } else if (k === '2') {
          if (state.vehicleType === 'mech') triggerMechBlade();
          else if (state.vehicleType === 'none' && state.weaponMode !== 'melee') toggleWeaponMode();
        } else if (k === 'x') {
          if (state.vehicleType === 'mech') triggerMechBlade();
          else toggleWeaponMode();
        } else if (k === 'c' && state.vehicleType === 'mech') {
          triggerMechBomb();
        } else if (k === 'e' && state.vehicleType !== 'none') {
          e.preventDefault(); exitVehicle();
        }
      });
      window.addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        if (k === ' ' || e.code === 'Space') keys[' '] = false;
        keys[k] = false;
        if (k === 'f') window.stopFiring();
      });

      // Controls & Comfort Modal API
      function syncCtrlModalButtons() {
        const setBtn = (id, text, on) => {
          const el = document.getElementById(id);
          if (!el) return;
          el.textContent = text;
          el.classList.toggle('on', !!on);
        };
        setBtn('ctrl-mouselook', `🖱️ PC Aim: ${CTRL.mouseLook ? 'Mouse-Look' : 'Drag-Camera'}`, CTRL.mouseLook);
        setBtn('ctrl-aimassist', `🎯 Smart Aim-Assist: ${CTRL.aimAssist ? 'ON' : 'OFF'}`, CTRL.aimAssist);
        setBtn('ctrl-autofire', `🔥 Auto-Fire: ${CTRL.autoFire ? 'ON' : 'OFF'}`, CTRL.autoFire);
        setBtn('ctrl-inverty', `↕️ Invert Y-Axis: ${CTRL.invertY ? 'ON' : 'OFF'}`, CTRL.invertY);
        const tmLabel = CTRL.touchMode === 'auto' ? 'Auto' : CTRL.touchMode === 'on' ? 'Always On' : 'Hidden';
        setBtn('ctrl-touchmode', `📱 Touch Buttons: ${tmLabel}`, CTRL.touchMode === 'on');
        const sl = document.getElementById('ctrl-sens');
        const sv = document.getElementById('ctrl-sens-val');
        if (sl) sl.value = String(CTRL.sensitivity);
        if (sv) sv.textContent = `${Number(CTRL.sensitivity).toFixed(1)}×`;
      }
      window.toggleCtrlSetting = function(key) {
        CTRL[key] = !CTRL[key];
        if (key === 'mouseLook' && !CTRL.mouseLook && document.pointerLockElement && document.exitPointerLock) {
          try { document.exitPointerLock(); } catch (_) {}
        }
        saveCtrl(); syncCtrlModalButtons(); window.updateControlsUi();
      };
      window.cycleTouchMode = function() {
        CTRL.touchMode = CTRL.touchMode === 'auto' ? 'on' : CTRL.touchMode === 'on' ? 'off' : 'auto';
        saveCtrl(); syncCtrlModalButtons(); window.updateControlsUi();
      };
      window.setCtrlSensitivity = function(val) {
        CTRL.sensitivity = Math.max(0.4, Math.min(2.2, parseFloat(val) || 1.0));
        saveCtrl(); syncCtrlModalButtons();
      };
      window.renderControlsGuide = function(tab) {
        ['pc', 'touch', 'pad'].forEach(t => {
          const b = document.getElementById(`ctrl-tab-${t}`);
          if (b) b.classList.toggle('active', t === tab);
        });
        const guide = document.getElementById('controls-guide');
        if (!guide) return;
        const rows = tab === 'pc' ? [
          ['Move / Drive', 'WASD / Arrows'],
          ['Aim Camera', CTRL.mouseLook ? 'Move Mouse (Mouse-Look)' : 'Hold Right-Click & Drag'],
          ['Fire / Slash / Action', 'Hold Left-Click or F (Auto-Locks!)'],
          ['Scope / Zoom', 'Right-Click / V + Wheel'],
          ['Sprint / Drift / Breath', 'Hold Shift'],
          ['Jump / Mech Fly', 'Space'],
          ['Gun / Melee Switch', '1 / 2 or X / Wheel'],
          ['Special Ability', 'Q'],
          ['Reload Gun', 'R (or Auto-Reload)'],
          ['Tank / Mech Ride', 'T (Exit: E)'],
          ['Emote Dance', 'G'],
          ['Maps / Shop / Help', 'M / B / H (Esc: Cursor)']
        ] : tab === 'touch' ? [
          ['Move / Steer', 'Touch anywhere on Left half'],
          ['Look Around', 'Drag anywhere on Right half'],
          ['Shoot / Slash / Kick', 'Hold big red FIRE button'],
          ['Gun ↔ Melee', 'Tap ⚔️ SWAP button'],
          ['Special Ability', 'Tap 🌀 SPECIAL button'],
          ['Drift / Sprint', 'Hold ⚡ DRIFT / 💨 SPRINT'],
          ['Easy Aiming', 'Turn ON Aim-Assist & Auto-Fire above!']
        ] : [
          ['Move / Camera', 'Left Stick / Right Stick'],
          ['Fire / Action', 'Right Trigger (RT)'],
          ['Jump', 'A / Cross'],
          ['Swap Gun / Melee', 'X / Square'],
          ['Reload', 'Y / Triangle'],
          ['Tank / Mech Toggle', 'B / Circle'],
          ['Scope / Emote', 'LB / RB'],
          ['Special Ability', 'Left Trigger (LT)']
        ];
        guide.innerHTML = rows.map(([a, k]) => `<div class="ctrl-row"><span>${a}</span><kbd>${k}</kbd></div>`).join('');
      };
      window.openControlsModal = function() {
        if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch (_) {} }
        if (window.stopFiring) window.stopFiring();
        const cm = document.getElementById('controls-modal');
        if (!cm) return;
        cm.classList.add('open');
        syncCtrlModalButtons();
        window.renderControlsGuide(detectedInput === 'touch' ? 'touch' : 'pc');
        window.updateControlsUi();
      };
      window.closeControlsModal = function() {
        const cm = document.getElementById('controls-modal');
        if (cm) cm.classList.remove('open');
        window.updateControlsUi();
      };
      window.updateControlsUi();

      // ========================================================
      // MAIN 60 FPS ANIMATION & PHYSICS LOOP
      // ========================================================
      const clock = new THREE.Clock();
      let dustTimer = 0;


      // ================= ACHIEVEMENTS + LEVEL-UP PAGE =================
      const AP = (function () { let d = null; try { d = JSON.parse(localStorage.getItem('nuggies_ap_v1')); } catch (e) {}
        d = d || {}; return Object.assign({ ap: 0, spent: 0, s: {}, un: {}, up: {}, sec: {}, nova: 0, bought: 0 }, d, { s: Object.assign({ kills: 0, bosses: 0, coins: 0, shots: 0, swings: 0, days: 0, chests: 0, clues: 0, dist: 0, play: 0, guns: 0, melee: 0, tanks: 0, mechs: 0, boats: 0, skins: 0, drip: 0, emotes: 0, sectors: 0, tankT: 0, mechT: 0, boatT: 0, fly: 0, night: 0, nova: 0, upg: 0, scope: 0 }, (d && d.s) || {}) }); })();
      const RANKS = ['Rookie', 'Apprentice', 'Adept', 'Veteran', 'Expert', 'Elite', 'Master', 'Grandmaster', 'Legend', 'Mythic'];
      const ACH_CATS = [ // key, icon, title, description, goals, divisor (time stats are stored in seconds)
        ['kills','💥','Nugget Slayer',n=>'Defeat '+n+' enemies',[1,10,25,50,100,250,500,1000,2500,5000]],
        ['bosses','👑','Boss Hunter',n=>'Defeat '+n+' bosses',[1,3,5,10,25,50]],
        ['coins','🪙','Coin Collector',n=>'Earn '+n+' coins in total',[1e3,5e3,1e4,25e3,5e4,1e5,25e4,5e5,1e6,5e6]],
        ['shots','🔫','Sharpshooter',n=>'Fire '+n+' shots on foot',[10,50,100,250,500,1000,2500,5000]],
        ['swings','⚔️','Blade Dancer',n=>'Swing your melee weapon '+n+' times',[5,25,50,100,250,500,1000,2500]],
        ['days','🌅','Survivor',n=>'Survive '+n+' days at the Camp',[2,3,5,7,10,15,20,30]],
        ['chests','📦','Treasure Hunter',n=>'Open '+n+' chests',[1,3,5,8,12,20]],
        ['clues','🧩','Detective',n=>'Find '+n+' clues',[1,2,3,5,8]],
        ['dist','👟','Wanderer',n=>'Travel '+n+' meters on foot',[100,500,1000,2500,5000,10000,25000,50000]],
        ['play','⏱️','Dedicated',n=>'Play for '+n+' minutes',[1,5,10,20,30,60,120,240],60],
        ['guns','🔫','Armory',n=>'Own '+n+' guns',[2,4,6,8,10]],
        ['melee','🗡️','Bladesmith',n=>'Own '+n+' melee weapons',[2,4,7,11]],
        ['tanks','🚜','Tank Collector',n=>'Own '+n+' tanks',[2,3,5]],
        ['mechs','🤖','Mech Collector',n=>'Own '+n+' Gundam mechs',[2,4,7,10]],
        ['boats','🚤','Fleet Admiral',n=>'Own '+n+' boats',[2,4,6]],
        ['skins','🎨','Fashionista',n=>'Own '+n+' skins',[2,5,10,20]],
        ['drip','💎','Drip Lord',n=>'Own '+n+' drip items',[2,5,10,20]],
        ['emotes','💃','Dancer',n=>'Own '+n+' emotes',[4,6,10]],
        ['sectors','🗺️','Explorer',n=>'Visit '+n+' different sectors',[3,4,5,6,7]],
        ['tankT','🚜','Armored Division',n=>'Drive a tank for '+n+' minutes',[1,5,15,30],60],
        ['mechT','🤖','Pilot Ace',n=>'Pilot a mech for '+n+' minutes',[1,5,15,30],60],
        ['boatT','🌊','Sea Dog',n=>'Sail a boat for '+n+' minutes',[1,5,15,30],60],
        ['fly','🚀','Sky Walker',n=>'Fly your mech for '+n+' minutes',[1,3,10,20],60],
        ['night','🌙','Night Owl',n=>'Be out at night for '+n+' minutes',[1,5,15,30],60],
        ['nova','✨','Nova Caster',n=>'Cast Nova Burst '+n+' times',[1,5,15,40]],
        ['upg','⭐','Power Up',n=>'Buy '+n+' upgrade levels',[1,3,6,10,20,35]],
        ['scope','🔭','Eagle Eye',n=>'Aim through the scope for '+n+' minutes',[1,5,10],60]
      ];
      const ACH = []; ACH_CATS.forEach(c => c[4].forEach((g, i) => ACH.push({ id: c[0] + i, cat: c[0], icon: c[1], name: RANKS[Math.min(i + (10 - c[4].length > 4 ? 1 : 0), 9)] + ' ' + c[2], desc: c[3](g.toLocaleString()), stat: c[0], goal: g, div: c[5] || 1, pts: Math.min(3, 1 + Math.floor(i * 3 / c[4].length)) })));
      // upgrades: id, group, icon, name, description, max level, base cost, effect text per level
      const UP_DEFS = [
        ['gDmg','guns','💥','Firepower','Bullet damage (all projectiles)',10,2,l=>'+'+l*6+'% damage'],
        ['gCrit','guns','🎯','Critical Rounds','Chance for double-damage hits',10,2,l=>Math.min(40,l*4)+'% crit chance'],
        ['gRel','guns','🔄','Quick Hands','Faster reloads',8,2,l=>'-'+l*7+'% reload time'],
        ['gMag','guns','🧲','Extended Mags','Bigger magazines (applies on next reload)',8,2,l=>'+'+l*10+'% magazine'],
        ['mDmg','melee','🗡️','Sharpened Edge','Melee damage',10,2,l=>'+'+l*8+'% melee damage'],
        ['mReach','melee','📏','Long Reach','Wider slash reach',8,2,l=>'+'+l*5+'% reach'],
        ['mCd','melee','⚡','Swift Strikes','Faster melee swings',8,2,l=>'-'+l*5+'% cooldown'],
        ['mLife','melee','🩸','Soul Drain','Heal on every melee hit',5,3,l=>'heal '+(l*1.5).toFixed(1)+'% max HP per hit'],
        ['aHp','abil','❤️','Vitality','Maximum health',10,2,l=>'+'+l*8+'% max HP'],
        ['aRegen','abil','💚','Regeneration','Passive health regen',10,2,l=>'+'+l+' HP / second'],
        ['aArmor','abil','🛡️','Iron Skin','Take less damage',8,2,l=>'-'+l*4+'% damage taken'],
        ['aSpeed','abil','👟','Fleet Foot','Move faster',8,2,l=>'+'+l*4+'% speed'],
        ['aCoin','abil','🪙','Treasure Hunter','More coins from kills',10,2,l=>'+'+l*5+'% coins'],
        ['aJump','abil','🕊️','Feather Boots','Extra mid-air jumps',3,3,l=>'+'+l+' mid-air jump'+(l>1?'s':'')],
        ['aVamp','abil','🧛','Vampiric Kills','Heal when you defeat an enemy',5,3,l=>'heal '+l*3+'% max HP per kill'],
        ['aNova','abil','💥','Special Pulse Power','Powers up your Q / Special Pulse',5,3,l=>l?'Blast '+Math.round(250*(1+.35*l))+' dmg, radius 14, cooldown '+Math.max(8,20-2*l)+'s':'Locked']
      ];
      // One-time safe migration from legacy Vault upgrades into unified Upgrade Tree
      try {
        if (!localStorage.getItem('nuggies_vault_migrated_v1')) {
          const oldV = JSON.parse(localStorage.getItem('nuggies_vault_v1') || '{}');
          const mapV = { speed: 'aSpeed', hp: 'aHp', dmg: 'gDmg', mag: 'gMag', coin: 'aCoin', jump: 'aJump', regen: 'aRegen' };
          Object.keys(mapV).forEach(k => {
            if (oldV[k] > 0) {
              const def = UP_DEFS.find(u => u[0] === mapV[k]);
              if (def) AP.up[mapV[k]] = Math.min(def[5], Math.max(AP.up[mapV[k]] || 0, oldV[k]));
            }
          });
          localStorage.setItem('nuggies_vault_migrated_v1', '1');
          localStorage.setItem('nuggies_ap_v1', JSON.stringify(AP));
        }
      } catch (e) {}
      const L = id => AP.up[id] || 0;
      const UPG = {
        shot: d => { const c = Math.random() < Math.min(.4, .04 * L('gCrit')); UPG.crit = c; const stMult = window.NUGGIE_STORY ? NUGGIE_STORY.getDamageMult() : 1; return d * (1 + .06 * L('gDmg')) * (c ? 2 : 1) * stMult * (window.META && META.relicOn ? 1 : (window.META ? META.dmgMult() : 1)); },
        reload: () => 1 - .07 * L('gRel'), mag: () => (1 + .1 * L('gMag')),
        melee: () => (1 + .08 * L('mDmg')) * (window.NUGGIE_STORY ? NUGGIE_STORY.getDamageMult() : 1), reach: () => 1 + .05 * L('mReach'), cd: () => Math.max(.4, 1 - .05 * L('mCd')),
        lifeHit: () => { if (L('mLife')) state.hp = Math.min(state.maxHp, state.hp + state.maxHp * .015 * L('mLife')); },
        speed: () => (1 + .04 * L('aSpeed')) * (window.NUGGIE_STORY && NUGGIE_STORY.getSandboxFlags().superSpeed ? 1.55 : 1),
        armor: () => 1 - .04 * L('aArmor'),
        coin: () => (1 + .05 * L('aCoin')) * (window.META ? META.coinMult() : 1) * (window.NUGGIE_STORY ? NUGGIE_STORY.getCoinMult() : 1),
        extraJumps: () => L('aJump'),
        nova: () => {
          const l = L('aNova'); if (window.__apOpen) return;
          if (!l) return;
          const instCd = !!(window.NUGGIE_STORY && NUGGIE_STORY.getSandboxFlags().instCd);
          if (!instCd && AP.nova > 0) return;
          AP.nova = instCd ? 0.4 : Math.max(8, 20 - 2 * l); AP.s.nova++;
          spawnShockwave(player.root.position, 0xfacc15, 14); spawnShockwave(player.root.position, 0xffffff, 8); state.screenShake = 0.35; FX_burst(player.root.position.x, player.root.position.y + 1, player.root.position.z, [1, .8, .2], 160, 16, 3); FX_pulse('250,204,21', .4); sfx('nova');
          enemies.forEach(en => { if (en.hp > 0 && en.root.position.distanceTo(player.root.position) < 14) damageEnemy(en, 250 * (1 + .35 * l)); });
        }
      };
      function AP_onKill(en) { FX_kill(en); AP.s.kills++; if (en.isBoss) AP.s.bosses++; if (L('aVamp')) state.hp = Math.min(state.maxHp, state.hp + state.maxHp * .03 * L('aVamp')); }
      let apLastCoins = state.coins, apLastPos = null, apCheck = 0, apSave = 0, apHud = 0, apQ = [], apQT = 0;
      const apPill = document.createElement('button'); apPill.type = 'button'; apPill.className = 'drawer-item'; apPill.style.cssText = 'border-color:#facc15;color:#fde047'; apPill.setAttribute('aria-label', 'Achievements and level up'); apPill.onclick = () => { closeGameDrawer(); openAPPage(); };
      apPill.textContent = '🏆 Achievements & Level Up';
      document.getElementById('shops-tools').appendChild(apPill);
      const apPop = document.createElement('div');
      apPop.style.cssText = 'position:fixed;top:-120px;left:50%;transform:translateX(-50%);z-index:90;padding:10px 18px;border-radius:14px;background:linear-gradient(135deg,#78350f,#1e293b);border:2px solid #facc15;color:#fef3c7;font:800 13px Inter,sans-serif;box-shadow:0 10px 40px rgba(250,204,21,.4);transition:top .45s cubic-bezier(.2,1.4,.4,1);text-align:center;pointer-events:none';
      document.body.appendChild(apPop);
      function AP_tick(dt, t) {
        if (dt <= 0) return; const s = AP.s, pr = player.root.position; FX_tick(dt, t);
        s.play += dt; AP.nova = Math.max(0, AP.nova - dt);
        if (state.coins > apLastCoins) s.coins += state.coins - apLastCoins; apLastCoins = state.coins;
        if (apLastPos) { const d = Math.hypot(pr.x - apLastPos.x, pr.z - apLastPos.z); if (d < 20 && state.vehicleType === 'none') s.dist += d; } apLastPos = { x: pr.x, z: pr.z };
        const vt = state.vehicleType; if (vt === 'tank') s.tankT += dt; else if (vt === 'mech') { s.mechT += dt; if (state.mechFlying) s.fly += dt; } else if (vt === 'boat') s.boatT += dt;
        if (state.scoped) s.scope += dt; if (state.sector === 0 && state.hubDayTime >= state.hubDayLength * 0.55) s.night += dt;
        AP.sec[state.sector] = 1; s.sectors = Object.keys(AP.sec).length;
        s.days = Math.max(s.days, state.hubDay - 1); s.chests = Math.max(s.chests, state.chestsOpened || 0); s.clues = Math.max(s.clues, state.cluesFound || 0);
        ['guns','melee','tanks','mechs','boats','skins','drip','emotes'].forEach(k => { if (state.owned[k]) s[k] = Math.max(s[k], state.owned[k].size); });
        // passives
        state.maxHp = Math.round(500 * (1 + .08 * L('aHp')) * (window.META ? META.hpMult() : 1));
        if (L('aRegen') && state.hp > 0 && state.hp < state.maxHp) state.hp = Math.min(state.maxHp, state.hp + L('aRegen') * dt);
        // achievements
        if ((apCheck += dt) > 0.5) { apCheck = 0; ACH.forEach(a => { if (!AP.un[a.id] && s[a.stat] / a.div >= a.goal) { AP.un[a.id] = 1; AP.ap += a.pts; apQ.push(a); } }); }
        if (apQ.length && (apQT -= dt) <= 0) { const a = apQ.shift(); apQT = 3.2; apPop.innerHTML = '🏆 Achievement Unlocked!<br><span style="font-size:15px">' + a.icon + ' ' + a.name + '</span><br><span style="color:#fde047">+' + a.pts + ' Achievement Point' + (a.pts > 1 ? 's' : '') + '</span>'; apPop.style.top = '70px'; FX_confetti(innerWidth / 2, 90, 70); sfx('ach'); setTimeout(() => apPop.style.top = '-120px', 2900); if (apPageEl.style.display === 'block') apRender(); }
        if ((apHud += dt) > 0.3) { apHud = 0; apPill.textContent = '⭐ ' + (AP.ap - AP.spent) + ' AP • 🏆 ' + Object.keys(AP.un).length + '/' + ACH.length; const nb = document.getElementById('btn-nova'); if (nb) { nb.style.display = L('aNova') ? '' : 'none';         nb.textContent = AP.nova > 0 ? '💥 Nova ' + Math.ceil(AP.nova) + 's' : '💥 Nova Burst'; } }
        if ((apSave += dt) > 5) { apSave = 0; try { localStorage.setItem('nuggies_ap_v1', JSON.stringify(AP)); } catch (e) {} }
      }
      // ---------- full-page UI ----------
      const apStyle = document.createElement('style');
      apStyle.textContent = '#ap-page{display:none;position:fixed;inset:0;z-index:70;overflow:auto;background:radial-gradient(circle at 20% 0%,#1e1b4b,#0b1220 60%);color:#f1f5f9;font-family:Inter,system-ui,sans-serif}#ap-page .hd{position:sticky;top:0;z-index:2;padding:14px 18px;background:rgba(11,18,32,.94);border-bottom:1px solid rgba(250,204,21,.35)}#ap-page h1{font-size:20px;font-weight:900;margin:0}#ap-page .tabs{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#ap-page .tab{padding:8px 14px;border-radius:999px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-weight:800;font-size:12px;cursor:pointer}#ap-page .tab.on{background:linear-gradient(135deg,#f59e0b,#d97706);color:#111;border-color:#fde047}#ap-page .bd{padding:16px 18px 60px;max-width:1200px;margin:0 auto}#ap-page .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}#ap-page .card{padding:12px;border-radius:14px;background:rgba(30,41,59,.85);border:1px solid #334155}#ap-page .card.done{border-color:#facc15;background:linear-gradient(135deg,rgba(120,53,15,.5),rgba(30,41,59,.9))}#ap-page .bar{height:7px;border-radius:9px;background:#0f172a;margin-top:8px;overflow:hidden}#ap-page .bar i{display:block;height:100%;background:linear-gradient(90deg,#22d3ee,#facc15)}#ap-page .cat{font-size:13px;font-weight:900;color:#fde047;margin:16px 0 8px}#ap-page .pts{float:right;font-weight:900;color:#fde047;font-size:12px}#ap-page .pip{display:inline-block;width:14px;height:6px;margin-right:2px;border-radius:3px;background:#334155}#ap-page .pip.on{background:#facc15}#ap-page .buy{width:100%;margin-top:8px;padding:8px;border-radius:10px;border:0;font-weight:900;cursor:pointer;background:linear-gradient(135deg,#22c55e,#15803d);color:#fff}#ap-page .buy:disabled{background:#334155;color:#94a3b8;cursor:not-allowed}#ap-page .x{float:right;padding:8px 14px;border-radius:10px;border:1px solid #f87171;background:#450a0a;color:#fecaca;font-weight:900;cursor:pointer}';
      document.head.appendChild(apStyle);
      const apPageEl = document.createElement('div'); apPageEl.id = 'ap-page'; document.body.appendChild(apPageEl);
      let apTab = 'ach', apFilter = 'all';
      window.openAPPage = () => { window.__apOpen = true; apPageEl.style.display = 'block'; apRender(); };
      window.closeAPPage = () => { window.__apOpen = false; apPageEl.style.display = 'none'; try { localStorage.setItem('nuggies_ap_v1', JSON.stringify(AP)); } catch (e) {} };
      window.apSet = (k, v) => { if (k === 'tab') apTab = v; else apFilter = v; apRender(); };
      window.apBuy = id => {
        const d = UP_DEFS.find(u => u[0] === id), l = L(id), cost = d[6] + l;
        if (l >= d[5] || AP.ap - AP.spent < cost) return; AP.spent += cost; AP.up[id] = l + 1; AP.s.upg++; FX_confetti(innerWidth / 2, innerHeight * .4, 45); sfx('buy'); apRender();
      };
      window.apRespec = () => { if (!confirm('Refund ALL spent points and reset upgrades?')) return; AP.up = {}; AP.spent = 0; apRender(); };
      function apRender() {
        const s = AP.s, free = AP.ap - AP.spent, un = Object.keys(AP.un).length, sc = apPageEl.scrollTop;
        const tabs = [['ach','🏆 Achievements'],['guns','🔫 Guns'],['melee','⚔️ Melee'],['abil','✨ Abilities']];
        let h = '<div class="hd"><button class="x" onclick="closeAPPage()">✕ Close [Esc]</button><h1>🏆 Achievements &amp; Level Up</h1><div style="font-size:13px;margin-top:4px">⭐ <b style="color:#fde047">' + free + ' points to spend</b> • ' + AP.ap + ' earned • ' + un + '/' + ACH.length + ' achievements</div><div class="tabs">' + tabs.map(t => '<button class="tab' + (apTab === t[0] ? ' on' : '') + '" onclick="apSet(\'tab\',\'' + t[0] + '\')">' + t[1] + '</button>').join('') + '</div></div><div class="bd">';
        if (apTab === 'ach') {
          h += '<div class="tabs">' + [['all','All'],['open','In progress'],['done','Unlocked']].map(f => '<button class="tab' + (apFilter === f[0] ? ' on' : '') + '" onclick="apSet(\'f\',\'' + f[0] + '\')">' + f[1] + '</button>').join('') + '</div>';
          ACH_CATS.forEach(c => {
            const list = ACH.filter(a => a.cat === c[0] && (apFilter === 'all' || (apFilter === 'done') === !!AP.un[a.id])); if (!list.length) return;
            h += '<div class="cat">' + c[1] + ' ' + c[2] + '</div><div class="grid">' + list.map(a => { const cur = Math.min(a.goal, s[a.stat] / a.div), pc = Math.round(cur / a.goal * 100), d = !!AP.un[a.id];
              return '<div class="card' + (d ? ' done' : '') + '"><span class="pts">' + (d ? '✔ ' : '') + '+' + a.pts + ' AP</span><b>' + a.icon + ' ' + a.name + '</b><div style="font-size:11px;color:#cbd5e1;margin-top:3px">' + a.desc + '</div><div class="bar"><i style="width:' + pc + '%"></i></div><div style="font-size:10px;color:#94a3b8;margin-top:3px">' + (d ? 'Completed' : (a.div > 1 ? cur.toFixed(1) : Math.floor(cur).toLocaleString()) + ' / ' + a.goal.toLocaleString()) + '</div></div>'; }).join('') + '</div>';
          });
        } else {
          h += '<div style="margin:6px 0 12px;font-size:12px;color:#cbd5e1">Spend achievement points to level up. Costs rise with every level.' + (apTab === 'abil' ? ' Passive bonuses apply everywhere.' : '') + ' <button class="tab" style="margin-left:8px" onclick="apRespec()">↺ Respec all</button></div><div class="grid">';
          UP_DEFS.filter(u => u[1] === apTab).forEach(u => { const l = L(u[0]), mx = l >= u[5], cost = u[6] + l;
            h += '<div class="card' + (mx ? ' done' : '') + '"><b>' + u[2] + ' ' + u[3] + '</b><span class="pts">Lv ' + l + '/' + u[5] + '</span><div style="font-size:11px;color:#cbd5e1;margin:3px 0 6px">' + u[4] + '</div><div>' + Array.from({ length: u[5] }, (_, i) => '<span class="pip' + (i < l ? ' on' : '') + '"></span>').join('') + '</div><div style="font-size:11px;margin-top:6px;color:#86efac">Now: ' + (l ? u[7](l) : '—') + '</div>' + (mx ? '' : '<div style="font-size:11px;color:#fde047">Next: ' + u[7](l + 1) + '</div>') + '<button class="buy" ' + (mx || free < cost ? 'disabled' : '') + ' onclick="apBuy(\'' + u[0] + '\')">' + (mx ? 'MAXED' : 'Upgrade — ⭐ ' + cost) + '</button></div>'; });
          h += '</div>';
        }
        apPageEl.innerHTML = h + '</div>'; apPageEl.scrollTop = sc;
      }
      window.addEventListener('keydown', e => { if (e.key === 'Escape' && window.__apOpen) closeAPPage(); });


      // ================= FX PACK: damage numbers, sparks, storms, lens flare, grading, sound, UI polish =================
      let fxStorm = 0, fxFlash = 0, fxStormT = 70 + Math.random() * 80, fxStormOn = false, fxLT = 4, fxSound = true, fxHurt = 0, fxLastHp = state.hp, _ac = null;
      function sfx(k) { if (!fxSound) return; try {
        const c = _ac || (_ac = new (window.AudioContext || window.webkitAudioContext)()), n = c.currentTime; if (c.state === 'suspended') c.resume();
        const tone = (f, d, ty, v, w, f2) => { const o = c.createOscillator(), g = c.createGain(); o.type = ty; o.frequency.setValueAtTime(f, n + w); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + w + d); g.gain.setValueAtTime(v, n + w); g.gain.exponentialRampToValueAtTime(0.001, n + w + d); o.connect(g); g.connect(c.destination); o.start(n + w); o.stop(n + w + d + .02); };
        const noise = (d, f, v, w) => { const b = c.createBuffer(1, Math.floor(c.sampleRate * d), c.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length); const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); fl.type = 'lowpass'; fl.frequency.value = f; g.gain.value = v; s.buffer = b; s.connect(fl); fl.connect(g); g.connect(c.destination); s.start(n + w); };
        if (k === 'ach') [523, 659, 784, 1047].forEach((f, i) => tone(f, .35, 'triangle', .12, i * .09));
        else if (k === 'buy') { tone(440, .18, 'square', .05, 0, 880); tone(880, .25, 'triangle', .08, .12); }
        else if (k === 'nova') { tone(300, .6, 'sawtooth', .08, 0, 40); noise(.7, 900, .25, 0); }
        else if (k === 'thunder') noise(1.8, 260, .5, .3 + Math.random() * .4);
        else if (k === 'kill') tone(220, .12, 'square', .04, 0, 520);
      } catch (e) {} }
      const sndPill = document.createElement('button'); sndPill.type = 'button'; sndPill.className = 'drawer-item'; sndPill.textContent = '🔊 Audio: On'; sndPill.setAttribute('aria-pressed', 'true');
      sndPill.onclick = () => { fxSound = !fxSound; sndPill.textContent = fxSound ? '🔊 Audio: On' : '🔇 Audio: Muted'; sndPill.setAttribute('aria-pressed', String(fxSound)); };
      document.getElementById('settings-tools').appendChild(sndPill);
      // screen overlay: grade, vignette, low-HP/hurt pulse, flash, sun lens flare
      const fxOv = document.createElement('div'); fxOv.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:10;overflow:hidden';
      const flr = 'position:absolute;border-radius:50%;mix-blend-mode:screen;transform:translate(-50%,-50%);opacity:0;left:0;top:0;';
      fxOv.innerHTML = '<div id="fx-grade" style="position:absolute;inset:0;mix-blend-mode:multiply;background:transparent"></div><div style="position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.42) 100%)"></div><div id="fx-hurt" style="position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(220,38,38,.65) 100%)"></div><div id="fx-flash" style="position:absolute;inset:0;opacity:0"></div>'
        + '<div id="fl0" style="' + flr + 'width:620px;height:620px;background:radial-gradient(circle,rgba(255,236,180,.95) 0%,rgba(255,170,80,.34) 24%,transparent 60%)"></div><div id="fl1" style="' + flr + 'width:110px;height:110px;background:radial-gradient(circle,transparent 52%,rgba(255,210,130,.55) 62%,transparent 72%)"></div><div id="fl2" style="' + flr + 'width:190px;height:190px;background:radial-gradient(circle,transparent 55%,rgba(150,200,255,.4) 64%,transparent 74%)"></div>';
      document.body.appendChild(fxOv);
      const $g = id => fxOv.querySelector('#' + id), fxGrade = $g('fx-grade'), fxHurtEl = $g('fx-hurt'), fxFlashEl = $g('fx-flash'), fl = [$g('fl0'), $g('fl1'), $g('fl2')], fxV = new THREE.Vector3();
      let fxPulseA = 0;
      function FX_pulse(rgb, a) { fxFlashEl.style.background = 'rgb(' + rgb + ')'; fxPulseA = Math.max(fxPulseA, a); }
      // sparks / coin bursts
      const PN = 500, pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3), pBase = new Float32Array(PN * 3), pLife = new Float32Array(PN), pMax = new Float32Array(PN);
      const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
      const pPts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 4.5, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); pPts.frustumCulled = false; scene.add(pPts);
      let pI = 0;
      function FX_burst(x, y, z, rgb, n, sp, up) { for (let k = 0; k < n; k++) { const i = (pI++) % PN, a = Math.random() * 6.283, b = Math.random() * 2 - 1, r = Math.sqrt(1 - b * b), m = sp * (.35 + Math.random() * .65);
        pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z; pVel[i * 3] = Math.cos(a) * r * m; pVel[i * 3 + 1] = b * m * .8 + up; pVel[i * 3 + 2] = Math.sin(a) * r * m;
        pBase[i * 3] = rgb[0]; pBase[i * 3 + 1] = rgb[1]; pBase[i * 3 + 2] = rgb[2]; pLife[i] = pMax[i] = .5 + Math.random() * .7; } }
      // floating damage numbers
      const NUMS = []; for (let i = 0; i < 24; i++) { const c = document.createElement('canvas'); c.width = 160; c.height = 80; const tx = new THREE.CanvasTexture(c), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, fog: false })); sp.visible = false; sp.renderOrder = 999; scene.add(sp); NUMS.push({ sp, c, tx, life: 0, s: 1 }); }
      let numI = 0;
      function FX_num(p, a, crit) { const n = NUMS[(numI++) % NUMS.length], g = n.c.getContext('2d'); g.clearRect(0, 0, 160, 80); g.font = '900 ' + (crit ? 54 : 44) + 'px Inter,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = 'rgba(15,23,42,.95)';
        const txt = Math.round(a) + (crit ? '!' : ''); g.strokeText(txt, 80, 42); g.fillStyle = crit ? '#fde047' : '#ffffff'; g.fillText(txt, 80, 42); n.tx.needsUpdate = true;
        n.s = crit ? 4.4 : 2.8; n.sp.position.set(p.x + (Math.random() - .5) * 1.2, p.y + 2.5, p.z + (Math.random() - .5) * 1.2); n.sp.scale.set(n.s, n.s / 2, 1); n.sp.material.opacity = 1; n.sp.visible = true; n.life = 1; }
      function FX_hit(en, a) { if (a < 5 || !en.root) return; const c = UPG.crit, p = en.root.position; UPG.crit = false; FX_num(p, a, c); FX_burst(p.x, p.y + 1.2, p.z, c ? [1, .85, .2] : [1, .35, .25], c ? 14 : 6, c ? 7 : 4, 2); }
      function FX_kill(en) { if (!en || !en.root) return; const p = en.root.position; FX_burst(p.x, p.y + 1.2, p.z, [1, .8, .2], en.isBoss ? 140 : 36, en.isBoss ? 16 : 9, 4); if (en.isBoss) { FX_pulse('250,204,21', .35); sfx('nova'); } else sfx('kill'); }
      // weather: rain storms + lightning
      const RN = 900, rP = new Float32Array(RN * 6), rS = []; for (let i = 0; i < RN; i++) rS.push([Math.random() * 80, Math.random() * 34, Math.random() * 80, 38 + Math.random() * 14]);
      const rGeo = new THREE.BufferGeometry(); rGeo.setAttribute('position', new THREE.BufferAttribute(rP, 3));
      const rain = new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({ color: 0xbcd0ff, transparent: true, opacity: 0, fog: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
      function FX_stormOff() { fxStorm = 0; fxFlash = 0; fxStormOn = false; rain.visible = false; }
      function FX_weather(dt, t, v) {
        if ((fxStormT -= dt) <= 0) { fxStormOn = !fxStormOn; fxStormT = fxStormOn ? 45 + Math.random() * 35 : 110 + Math.random() * 140; showToast(fxStormOn ? '⛈️ A storm rolls in…' : '🌤️ The storm clears'); }
        fxStorm += ((fxStormOn ? 1 : 0) - fxStorm) * Math.min(1, dt * .35); fxFlash = Math.max(0, fxFlash - dt * 3.2);
        if (fxStorm > .5 && (fxLT -= dt) <= 0) { fxLT = 3 + Math.random() * 7; fxFlash = 1; FX_pulse('220,230,255', .55); sfx('thunder'); }
        const sg = fxStorm;
        if (sg > .01) { for (let i = 0; i < 9; i += 3) { const l = v[i] * .3 + v[i + 1] * .59 + v[i + 2] * .11; for (let j = 0; j < 3; j++) v[i + j] = (v[i + j] * (1 - .6 * sg) + l * .6 * sg) * (1 - .35 * sg); } v[15] *= 1 - .25 * sg; v[17] += .0035 * sg; }
        rain.visible = sg > .03; if (!rain.visible) return;
        rain.material.opacity = .45 * Math.min(1, sg * 1.5); const pr = player.root.position;
        for (let i = 0; i < RN; i++) { const s = rS[i]; s[1] -= s[3] * dt; if (s[1] < 0) s[1] += 34;
          const x = pr.x + ((s[0] - pr.x) % 80 + 120) % 80 - 40, z = pr.z + ((s[2] - pr.z) % 80 + 120) % 80 - 40, y = pr.y + s[1] - 2, k = i * 6;
          rP[k] = x; rP[k + 1] = y; rP[k + 2] = z; rP[k + 3] = x - .12; rP[k + 4] = y + 1.3; rP[k + 5] = z - .05; }
        rGeo.attributes.position.needsUpdate = true;
      }
      const GR = [[-.3, 80, 100, 190, .28], [-.05, 255, 140, 90, .2], [.12, 255, 200, 140, .12], [.4, 255, 255, 255, 0]];
      function FX_tick(dt, t) {
        for (let i = 0; i < PN; i++) { if (pLife[i] > 0) { pLife[i] -= dt; const k = i * 3; pVel[k + 1] -= 14 * dt; pPos[k] += pVel[k] * dt; pPos[k + 1] += pVel[k + 1] * dt; pPos[k + 2] += pVel[k + 2] * dt; const f = Math.max(0, pLife[i] / pMax[i]); pCol[k] = pBase[k] * f; pCol[k + 1] = pBase[k + 1] * f; pCol[k + 2] = pBase[k + 2] * f; } else { const k = i * 3; pCol[k] = pCol[k + 1] = pCol[k + 2] = 0; } }
        pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
        NUMS.forEach(n => { if (!n.sp.visible) return; n.life -= dt * 1.1; if (n.life <= 0) { n.sp.visible = false; return; } n.sp.position.y += 2.4 * dt; n.sp.material.opacity = Math.min(1, n.life * 2.5); const pop = 1 + Math.max(0, n.life - .8) * 1.5; n.sp.scale.set(n.s * pop, n.s / 2 * pop, 1); });
        // overlays
        const hr = state.hp / state.maxHp; if (state.hp < fxLastHp - 0.5) fxHurt = Math.min(1, fxHurt + .6); fxLastHp = state.hp; fxHurt = Math.max(0, fxHurt - dt * 2.5);
        fxHurtEl.style.opacity = Math.max(fxHurt * .8, hr < .35 ? (1 - hr / .35) * (.45 + .35 * Math.sin(t * 6)) : 0).toFixed(3);
        fxPulseA = Math.max(0, fxPulseA - dt * 2.2); fxFlashEl.style.opacity = fxPulseA.toFixed(3);
        let ga = 0, gc = '255,255,255'; if (state.sector === 0) { const e = Math.sin(state.hubDayTime / state.hubDayLength * 6.2832) * .9 + .15; let K = GR[3]; if (e <= GR[0][0]) K = GR[0]; else for (let i = 0; i < 3; i++) if (e < GR[i + 1][0]) { const u = (e - GR[i][0]) / (GR[i + 1][0] - GR[i][0]), a = GR[i], b = GR[i + 1]; K = a.map((x, j) => x + (b[j] - x) * u); break; } gc = Math.round(K[1]) + ',' + Math.round(K[2]) + ',' + Math.round(K[3]); ga = K[4]; }
        fxGrade.style.background = 'rgba(' + gc + ',' + ga.toFixed(3) + ')';
        // sun lens flare
        const sd = SUN_DIR; let fa = 0, fx = 0, fy = 0;
        if (skyDome.visible && sd.y > -.04 && fxStorm < .8) { fxV.copy(camera.position).addScaledVector(sd, 380).project(camera); if (fxV.z < 1) { const W = innerWidth, H = innerHeight; fx = (fxV.x + 1) / 2 * W; fy = (1 - fxV.y) / 2 * H; fa = fxSS(-.02, .2, sd.y) * (1 - fxSS(.9, 1.5, Math.max(Math.abs(fxV.x), Math.abs(fxV.y)))) * (1 - fxStorm); } }
        const W2 = innerWidth / 2, H2 = innerHeight / 2;
        fl[0].style.left = fx + 'px'; fl[0].style.top = fy + 'px'; fl[0].style.opacity = (fa * .75).toFixed(3);
        fl[1].style.left = (W2 + (W2 - fx) * .5) + 'px'; fl[1].style.top = (H2 + (H2 - fy) * .5) + 'px'; fl[1].style.opacity = (fa * .5).toFixed(3);
        fl[2].style.left = (W2 + (W2 - fx) * 1.0) + 'px'; fl[2].style.top = (H2 + (H2 - fy) * 1.0) + 'px'; fl[2].style.opacity = (fa * .4).toFixed(3);
        apPill.classList.toggle('apglow', AP.ap - AP.spent > 0);
      }
      // confetti
      const cfC = document.createElement('canvas'); cfC.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:95'; document.body.appendChild(cfC);
      const cfX = cfC.getContext('2d'); let cfP = [], cfOn = false;
      function FX_confetti(x, y, n) { cfC.width = innerWidth; cfC.height = innerHeight; for (let i = 0; i < n; i++) cfP.push({ x, y, vx: (Math.random() - .5) * 13, vy: -Math.random() * 12 - 3, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: ['#facc15', '#f97316', '#22d3ee', '#a78bfa', '#4ade80', '#f472b6'][i % 6], l: 1 + Math.random() }); cfOn = true; }
      function cfTick() {
        if (!cfOn) return;
        cfX.clearRect(0, 0, cfC.width, cfC.height);
        let write = 0;
        for (let i = 0; i < cfP.length; i++) {
          const p = cfP[i];
          p.vy += .35; p.x += p.vx; p.y += p.vy; p.vx *= .99; p.r += p.vr; p.l -= .012;
          if (p.l <= 0) continue;
          cfX.save(); cfX.globalAlpha = Math.min(1, p.l); cfX.translate(p.x, p.y); cfX.rotate(p.r); cfX.fillStyle = p.c; cfX.fillRect(-4, -2, 8, 4); cfX.restore();
          cfP[write++] = p;
        }
        cfP.length = write;
        if (!cfP.length) { cfOn = false; cfX.clearRect(0, 0, cfC.width, cfC.height); }
      }
      // animated Level Up page
      const fxCss = document.createElement('style');
      fxCss.textContent = '#ap-page{animation:apIn .35s ease-out}@keyframes apIn{from{opacity:0;transform:scale(1.03)}to{opacity:1;transform:none}}#ap-page .card{transition:transform .15s,box-shadow .15s}#ap-page .card:hover{transform:translateY(-3px);box-shadow:0 8px 24px rgba(250,204,21,.25)}#ap-page.fresh .card{animation:cardIn .45s both}@keyframes cardIn{from{opacity:0;transform:translateY(12px)}}#ap-page .card.done{position:relative;overflow:hidden}#ap-page .card.done::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 35%,rgba(255,255,255,.13) 50%,transparent 65%);transform:translateX(-100%);animation:shine 3.5s infinite}@keyframes shine{to{transform:translateX(100%)}}#ap-page .bar i{transition:width .6s}#ap-page .buy:not(:disabled){animation:buyGlow 1.6s infinite}@keyframes buyGlow{50%{box-shadow:0 0 16px #22c55e}}#ap-page .pip.on{box-shadow:0 0 6px #facc15}.apglow{animation:apGlow 1.4s infinite}@keyframes apGlow{50%{box-shadow:0 0 14px #facc15}}';
      document.head.appendChild(fxCss);
      { const o1 = window.openAPPage, o2 = window.apSet; const fresh = () => { apPageEl.classList.add('fresh'); setTimeout(() => apPageEl.classList.remove('fresh'), 700); };
        window.openAPPage = () => { fresh(); o1(); }; window.apSet = (k, v) => { if (k === 'tab') fresh(); o2(k, v); }; }

      // ======================= ENHANCEMENT PROPOSAL V2.4 MODULE =======================
      const ENH = (() => {
        const T = THREE, V3 = T.Vector3, LSK = 'nuggieEnhV1';
        const S = { kills: 0, dist: 0, treats: 2, hunger: 70, hat: 'none', aura: 'none', evo: 'base', rp: 0, un: {}, nt: {}, mg: {} };
        try { Object.assign(S, JSON.parse(localStorage.getItem(LSK) || '{}')); } catch (e) {}
        S.un = S.un || {}; S.nt = S.nt || {}; S.mg = Object.assign({ best: 0, played: 0, ghost: [], board: [] }, S.mg);
        const sv = () => { try { localStorage.setItem(LSK, JSON.stringify(S)); } catch (e) {} };
        const toast = m => { try { showToast(m); } catch (e) {} };
        const cfg = { taa: false, vol: false, pbr: false, trails: true, hit: false, dof: false, dofP: false, rig: true, ex: 1, co: 1, lut: 0, rs: 1, paused: false };
        let clock = 0, frame = 0, buffUntil = 0, taa, grade, bokeh;
        const rel = () => { try { return META._state().RELAY; } catch (e) { return null; } };
        const rp = { on: false, t0: 0, seen: new WeakSet() };

        // ---------- 1. GRAPHICS: PBR detail maps, volumetrics, fake GI bounce, TAA ----------
        function noiseTex(kind) {
          const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
          const x = c.getContext('2d'), im = x.createImageData(n, n), h = new Float32Array(n * n), s = new Float32Array(n * n);
          for (let k = 0; k < n * n; k++) h[k] = Math.random();
          const g = (i, j) => h[((j + n) % n) * n + ((i + n) % n)];
          for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) s[j * n + i] = (g(i, j) * 4 + g(i + 1, j) + g(i - 1, j) + g(i, j + 1) + g(i, j - 1)) / 8;
          const q = (i, j) => s[((j + n) % n) * n + ((i + n) % n)];
          for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
            const p = (j * n + i) * 4, d = im.data;
            if (kind === 'n') { const dx = (q(i + 1, j) - q(i - 1, j)) * 3, dy = (q(i, j + 1) - q(i, j - 1)) * 3, l = Math.hypot(dx, dy, 1); d[p] = (-dx / l * .5 + .5) * 255; d[p + 1] = (-dy / l * .5 + .5) * 255; d[p + 2] = (1 / l * .5 + .5) * 255; }
            else { d[p] = 255; d[p + 1] = (.78 + q(i, j) * .22) * 255; d[p + 2] = (.82 + q(i, j) * .18) * 255; }
            d[p + 3] = 255;
          }
          x.putImageData(im, 0, 0);
          const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(2, 2); return t;
        }
        let NT, RT;
        function pbr() {
          if (!cfg.pbr) return; NT = NT || noiseTex('n'); RT = RT || noiseTex('r'); let n = 0;
          scene.traverse(o => {
            if (n > 140 || !o.isMesh || !o.geometry || !o.geometry.attributes.uv || Array.isArray(o.material)) return;
            const m = o.material; if (!m || !m.isMeshStandardMaterial || m.__pbr || m.normalMap || m.transparent || m === player.bodyMat || m === pocketNuggie.bodyMat) return;
            m.__pbr = 1; n++; m.normalMap = NT; m.normalScale.set(.45, .45);
            if (!m.roughnessMap) m.roughnessMap = RT; if (!m.metalnessMap && m.metalness > .05) m.metalnessMap = RT; m.needsUpdate = true;
          });
        }
        const dust = (() => {
          const N = 260, g = new T.BufferGeometry(), p = new Float32Array(N * 3);
          for (let i = 0; i < N; i++) { p[i * 3] = (Math.random() - .5) * 28; p[i * 3 + 1] = Math.random() * 10; p[i * 3 + 2] = (Math.random() - .5) * 28; }
          g.setAttribute('position', new T.BufferAttribute(p, 3));
          const o = new T.Points(g, new T.PointsMaterial({ color: 0xfff1c9, size: .09, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
          o.frustumCulled = false; scene.add(o); return o;
        })();
        const shafts = (() => {
          const c = document.createElement('canvas'); c.width = 32; c.height = 128; const x = c.getContext('2d');
          let gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,240,200,0)'); gr.addColorStop(.3, 'rgba(255,240,200,.9)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
          x.fillStyle = gr; x.fillRect(0, 0, 32, 128); x.globalCompositeOperation = 'destination-in';
          gr = x.createLinearGradient(0, 0, 32, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 128);
          const mat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, opacity: .07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
          const grp = new T.Group();
          for (let i = 0; i < 7; i++) { const m = new T.Mesh(new T.PlaneGeometry(3 + Math.random() * 2, 34), mat); m.position.set((Math.random() - .5) * 30, 10, (Math.random() - .5) * 30); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), SUN_DIR.clone().normalize()); m.rotateY(Math.random() * 3); grp.add(m); }
          grp.frustumCulled = false; scene.add(grp); return grp;
        })();
        const bounce = new T.DirectionalLight(0xffd9b0, .2); scene.add(bounce, bounce.target);
        const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
        function mkTAA() {
          const p = new T.Pass(); p.needsSwap = true; p.use = 0; p.a = .15; p.h = null;
          const mat = new T.ShaderMaterial({ uniforms: { c: { value: null }, h: { value: null }, a: { value: .15 }, use: { value: 0 }, px: { value: new T.Vector2() } }, vertexShader: VS,
            fragmentShader: 'uniform sampler2D c,h;uniform float a,use;uniform vec2 px;varying vec2 v;void main(){vec3 C=texture2D(c,v).rgb,mn=C,mx=C;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 s=texture2D(c,v+vec2(float(i),float(j))*px).rgb;mn=min(mn,s);mx=max(mx,s);}vec3 H=clamp(texture2D(h,v).rgb,mn,mx);gl_FragColor=vec4(mix(C,H,use*(1.-a)),1.);}' });
          const cp = new T.ShaderMaterial({ uniforms: { c: { value: null } }, vertexShader: VS, fragmentShader: 'uniform sampler2D c;varying vec2 v;void main(){gl_FragColor=texture2D(c,v);}' });
          const q = new T.Pass.FullScreenQuad(mat);
          p.render = function (r, wb, rb) {
            const w = rb.width, h = rb.height;
            if (!this.h || this.h.width !== w || this.h.height !== h) { if (this.h) this.h.dispose(); this.h = new T.WebGLRenderTarget(w, h, { type: rb.texture.type, format: T.RGBAFormat }); this.use = 0; }
            const u = mat.uniforms; u.c.value = rb.texture; u.h.value = this.h.texture; u.a.value = this.a; u.use.value = this.use; u.px.value.set(1 / w, 1 / h);
            r.setRenderTarget(wb); r.clear(); q.material = mat; q.render(r);
            cp.uniforms.c.value = wb.texture; r.setRenderTarget(this.h); q.material = cp; q.render(r); q.material = mat; this.use = 1;
          };
          return p;
        }
        function mkGrade() {
          return new T.ShaderPass({ uniforms: { tDiffuse: { value: null }, ex: { value: 1 }, co: { value: 1 }, lut: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
            fragmentShader: 'uniform sampler2D tDiffuse;uniform float ex,co;uniform int lut;varying vec2 v;void main(){vec3 c=texture2D(tDiffuse,v).rgb*ex;float l=dot(c,vec3(.299,.587,.114));c=(c-.5)*co+.5;if(lut==1){c+=vec3(-.04,.02,.08)*(1.-l)+vec3(.10,.04,-.05)*l;}else if(lut==2){c=vec3(l)*1.08;c=(c-.5)*1.25+.5;}else if(lut==3){c*=vec3(1.12,.94,.78);c+=vec3(.05,.01,-.02);}gl_FragColor=vec4(max(c,0.),1.);}' });
        }
        function ensure() {
          if (!composer || !GFX.postOK) return; const P = composer.passes;
          if (!grade) grade = mkGrade();
          if (!P.includes(grade)) { const gi = P.indexOf(gammaPass); gi >= 0 ? P.splice(gi, 0, grade) : P.push(grade); }
          if (cfg.taa && !(window.__PERF && __PERF.noTaa()) && T.Pass && T.Pass.FullScreenQuad) { if (!taa) taa = mkTAA(); if (!P.includes(taa)) { const bi = P.indexOf(bloomPass); P.splice(bi >= 0 ? bi + 1 : P.length, 0, taa); } }
          else if (taa && P.includes(taa)) P.splice(P.indexOf(taa), 1);
          if (T.BokehPass) { if (!bokeh) bokeh = new T.BokehPass(scene, camera, { focus: 8, aperture: .0007, maxblur: .012, width: innerWidth, height: innerHeight }); if (!P.includes(bokeh)) P.splice(1, 0, bokeh); bokeh.enabled = !!(rp.on && cfg.dof); }
        }
        const H = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
        const lastCam = { p: new V3(), q: new T.Quaternion() };
        function aa() {
          const on = cfg.taa && !(window.__PERF && __PERF.noTaa()) && GFX.postOK && composer && !cfg.paused;
          if (on) { const k = (frame % 8) + 1; camera.setViewOffset(innerWidth, innerHeight, (H(k, 2) - .5) * .9, (H(k, 3) - .5) * .9, innerWidth, innerHeight); }
          else if (camera.view && camera.view.enabled) camera.clearViewOffset();
          if (taa) { const m = camera.position.distanceTo(lastCam.p) + camera.quaternion.angleTo(lastCam.q) * 2; taa.a = Math.min(1, .12 + m * .9); if (m > 3) taa.use = 0; }
          lastCam.p.copy(camera.position); lastCam.q.copy(camera.quaternion);
        }
        function atmos(dt) {
          const on = cfg.vol && !(window.__PERF && __PERF.noVol()), cp = camera.position, pp = player.root.position;
          dust.visible = on; shafts.visible = on && state.sector === 0; bounce.visible = on;
          if (!on) return;
          dust.position.set(cp.x, cp.y - 4, cp.z); const a = dust.geometry.attributes.position;
          const A = a.array; for (let i = 0; i < a.count; i++) { let y = A[i * 3 + 1] + dt * .12; if (y > 10) y = 0; A[i * 3 + 1] = y; A[i * 3] += Math.sin(clock * .5 + i) * dt * .15; }
          a.needsUpdate = true; shafts.position.set(pp.x, pp.y, pp.z);
          bounce.position.set(pp.x, pp.y - 40, pp.z); bounce.target.position.copy(pp);
        }

        // ---------- 2. REPLAY: shots, trails, impacts, hitboxes, lighting rigs, DoF, grading ----------
        const shots = [], hits = [], live = [], parts = [], PN = 500;
        const _sb = spawnBullet; spawnBullet = function () { const b = _sb.apply(this, arguments); try { const o = arguments[0].clone(); shots.push({ t: clock, o, v: b.vel.clone(), c: arguments[4] }); live.push({ b, o, c: arguments[4] }); while (shots.length && clock - shots[0].t > 40) shots.shift(); } catch (e) {} return b; };
        const _sp = spawnSparks; spawnSparks = function () { const r = _sp.apply(this, arguments); try { const p = arguments[0].clone(); hits.push({ t: clock, p, c: arguments[1] }); while (hits.length && clock - hits[0].t > 40) hits.shift(); if (!rp.on) burst(p, arguments[1], 5, .9); } catch (e) {} return r; };
        const _de = damageEnemy; damageEnemy = function (en) { const hp = en && en.hp; const r = _de.apply(this, arguments); try { if (en && hp > 0 && en.hp <= 0) onKill(); } catch (e) {} return r; };
        const pg = new T.BufferGeometry(), pp3 = new Float32Array(PN * 3), pc3 = new Float32Array(PN * 3);
        pg.setAttribute('position', new T.BufferAttribute(pp3, 3)); pg.setAttribute('color', new T.BufferAttribute(pc3, 3));
        const pts = new T.Points(pg, new T.PointsMaterial({ size: .2, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
        function burst(p, c, n, life) { const col = new T.Color(c); for (let i = 0; i < n && parts.length < PN; i++) parts.push({ p: p.clone(), v: new V3((Math.random() - .5) * 6, Math.random() * 5, (Math.random() - .5) * 6), l: life * (.6 + Math.random() * .6), L: life, c: col }); }
        function updParts(dt) {
          for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.l -= dt; if (q.l <= 0) { parts.splice(i, 1); continue; } q.v.y -= 9 * dt; q.p.addScaledVector(q.v, dt); }
          for (let i = 0; i < PN; i++) { const q = parts[i]; if (q) { const f = q.l / q.L; pp3[i * 3] = q.p.x; pp3[i * 3 + 1] = q.p.y; pp3[i * 3 + 2] = q.p.z; pc3[i * 3] = q.c.r * f; pc3[i * 3 + 1] = q.c.g * f; pc3[i * 3 + 2] = q.c.b * f; } else { pp3[i * 3 + 1] = -9999; pc3[i * 3] = pc3[i * 3 + 1] = pc3[i * 3 + 2] = 0; } }
          pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true;
        }
        const cyl = new T.CylinderGeometry(.035, .035, 1, 6, 1, true), trails = [], Y = new V3(0, 1, 0), tv = new V3();
        for (let i = 0; i < 48; i++) { const m = new T.Mesh(cyl, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; m.frustumCulled = false; scene.add(m); trails.push(m); }
        function seg(i, a, b, c, op) { const m = trails[i]; if (!m) return; tv.subVectors(b, a); const len = tv.length(); if (len < .05) { m.visible = false; return; } m.visible = true; m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(Y, tv.multiplyScalar(1 / len)); m.scale.set(1, len, 1); m.material.color.set(c); m.material.opacity = op; }
        const rayGeo = new T.BufferGeometry(); rayGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(120 * 3), 3));
        const rays = new T.LineSegments(rayGeo, new T.LineBasicMaterial({ color: 0xff4455, transparent: true, opacity: .8, fog: false })); rays.frustumCulled = false; rays.visible = false; scene.add(rays);
        const boxes = new Map();
        const rig = [[0xfff0d8, 3.2, 3, 3.5, 4], [0x8ab4ff, 1.4, -4, 1.2, 3], [0xffffff, 3, 0, 3, -5]].map(a => { const l = new T.PointLight(a[0], 0, 22, 2); l.userData = { i: a[1], o: a.slice(2) }; scene.add(l); return l; });
        let focusPt = new V3();
        function replayFx(R, rdt) {
          const absT = rp.t0 + R.t, on = cfg.trails; let n = 0, rv = 0; const rarr = rayGeo.attributes.position.array;
          focusPt.copy(player.root.position).y += 1.3;
          shots.forEach(s => {
            const d = absT - s.t;
            if (cfg.hit && rv < 60) { tv.copy(s.o).addScaledVector(s.v, 1.8); rarr.set([s.o.x, s.o.y, s.o.z, tv.x, tv.y, tv.z], rv * 6); rv++; }
            if (d < 0 || d > 1.8) return;
            const head = s.o.clone().addScaledVector(s.v, d), tail = s.o.clone().addScaledVector(s.v, Math.max(0, d - .3));
            if (on) seg(n++, tail, head, s.c, .75); if (cfg.dofP) focusPt.copy(head);
          });
          for (let i = n; i < trails.length; i++) trails[i].visible = false;
          hits.forEach(h => { if (!rp.seen.has(h) && absT >= h.t) { rp.seen.add(h); burst(h.p, h.c, 18, 2.8); } });
          rayGeo.setDrawRange(0, rv * 2); rayGeo.attributes.position.needsUpdate = true; rays.visible = cfg.hit && rv > 0;
          const seenE = new Set();
          if (cfg.hit) enemies.forEach(en => { if (!en.root || en.hp <= 0) return; let b = boxes.get(en); if (!b) { b = new T.Box3Helper(new T.Box3(), 0x22ff88); scene.add(b); boxes.set(en, b); } b.box.setFromObject(en.root); b.visible = true; seenE.add(en); });
          boxes.forEach((b, en) => { if (!seenE.has(en)) b.visible = false; });
          const p = player.root.position, f = new V3(p.x - camera.position.x, 0, p.z - camera.position.z).normalize(), r = new V3(-f.z, 0, f.x);
          rig.forEach(l => { const o = l.userData.o; l.position.set(p.x, p.y + 1.2 + o[1], p.z).addScaledVector(r, o[0]).addScaledVector(f, -o[2]); l.intensity = cfg.rig ? l.userData.i : 0; });
          if (bokeh) { bokeh.uniforms.focus.value = camera.position.distanceTo(focusPt); }
        }
        function liveTrails() {
          let n = 0;
          for (let i = live.length - 1; i >= 0; i--) { const l = live[i]; if (!l.b.alive) { live.splice(i, 1); continue; } if (!cfg.trails) continue; const hd = l.b.mesh.position; tv.copy(l.b.vel).normalize(); const tail = hd.clone().addScaledVector(tv, -Math.min(9, hd.distanceTo(l.o))); seg(n++, tail, hd, l.c, .55); }
          for (let i = n; i < trails.length; i++) trails[i].visible = false;
        }
        function openRp() { rp.on = true; const R = rel(); rp.t0 = clock - (R.buf.length - 1) * .05; rp.seen = new WeakSet(); rpUi.style.display = 'block'; S.rp++; sv(); chk(); }
        function closeRp() { rp.on = false; rpUi.style.display = 'none'; rig.forEach(l => l.intensity = 0); boxes.forEach(b => b.visible = false); rays.visible = false; cfg.paused = false; cfg.rs = Math.max(cfg.rs, .05); if (bokeh) bokeh.enabled = false; }
        const css = document.createElement('style');
        css.textContent = '#enh-rp button,#enh-ui button{background:#1e293b;border:1px solid #475569;color:#f1f5f9;border-radius:8px;padding:3px 7px;font:800 10px Inter,system-ui;margin:2px;cursor:pointer}#enh-ui button.on{background:#0ea5e9}#enh-ui button.lk{opacity:.45}#enh-rp label{display:block;margin:3px 0}#enh-rp input[type=range]{width:100%}#enh-rp select{background:#1e293b;color:#f1f5f9;border-radius:6px}';
        document.head.appendChild(css);
        const rpUi = document.createElement('div'); rpUi.id = 'enh-rp';
        rpUi.style.cssText = 'position:fixed;left:10px;bottom:14px;z-index:9999;display:none;width:232px;padding:10px;border-radius:14px;background:rgba(15,23,42,.96);border:1px solid rgba(148,163,184,.35);font:700 11px Inter,system-ui;color:#e2e8f0';
        const sl = (id, t, a, b, s, v) => `<label>${t}<input type=range id=${id} min=${a} max=${b} step=${s} value=${v}></label>`;
        const ck = (id, t) => `<label><input type=checkbox id=${id}${cfg[id] ? ' checked' : ''}> ${t}</label>`;
        rpUi.innerHTML = '<div style="font-weight:900;margin-bottom:4px">🎬 CINEMA CONTROLS</div><button id=r-pp>⏸ Pause</button>' + sl('r-rs', '🕒 Bullet time', .05, 1, .05, 1) + sl('r-ex', '☀ Exposure', .5, 2, .05, 1) + sl('r-co', '◐ Contrast', .7, 1.6, .05, 1) +
          '<label>🎞 Grade <select id=r-lut><option value=0>Neutral</option><option value=1>Teal &amp; Orange</option><option value=2>Noir</option><option value=3>Sunset</option></select></label>' +
          ck('trails', '✨ Vapor trails') + ck('hit', '🟩 Hitbox / raycasts') + ck('rig', '💡 Key/Fill/Rim rig') + ck('dof', '🔍 Depth of field') + ck('dofP', '🎯 Focus on projectile');
        document.body.appendChild(rpUi);
        rpUi.addEventListener('input', e => { const i = e.target.id; if (i === 'r-rs') cfg.rs = +e.target.value; else if (i === 'r-ex') cfg.ex = +e.target.value; else if (i === 'r-co') cfg.co = +e.target.value; else if (i === 'r-lut') cfg.lut = +e.target.value; else if (i in cfg) cfg[i] = e.target.checked; });
        rpUi.querySelector('#r-pp').onclick = e => { cfg.paused = !cfg.paused; e.target.textContent = cfg.paused ? '▶ Play' : '⏸ Pause'; };

        // ---------- 3. POCKET NUGGIE: reactions, care, evolution, wardrobe ----------
        const root = pocketNuggie.root, base = root.scale.x;
        let top = 1.9; try { const bb = new T.Box3().setFromObject(root), wp = new V3(); root.getWorldPosition(wp); const t = (bb.max.y - wp.y) / root.scale.y; if (isFinite(t) && t > .3) top = t; } catch (e) {}
        const hatG = new T.Group(); hatG.position.y = top; root.add(hatG);
        const M = (c, e) => new T.MeshStandardMaterial({ color: c, emissive: e || 0, emissiveIntensity: e ? .8 : 0, metalness: .4, roughness: .45 });
        const HATS = { party: () => { const m = new T.Mesh(new T.ConeGeometry(.24, .5, 12), M(0xec4899)); m.position.y = .25; return m; }, tophat: () => { const g = new T.Group(), a = new T.Mesh(new T.CylinderGeometry(.22, .22, .38, 14), M(0x111827)), b = new T.Mesh(new T.CylinderGeometry(.36, .36, .04, 16), M(0x111827)); a.position.y = .21; g.add(a, b); return g; },
          halo: () => { const m = new T.Mesh(new T.TorusGeometry(.26, .04, 8, 20), M(0xfacc15, 0xfacc15)); m.rotation.x = Math.PI / 2; m.position.y = .3; return m; }, crown: () => { const m = new T.Mesh(new T.CylinderGeometry(.3, .2, .22, 5), M(0xfacc15, 0xd97706)); m.position.y = .12; return m; } };
        function setHat(id) { while (hatG.children.length) hatG.remove(hatG.children[0]); if (HATS[id]) hatG.add(HATS[id]()); }
        const auraG = new T.BufferGeometry(); auraG.setAttribute('position', new T.BufferAttribute(new Float32Array(16 * 3), 3));
        const auraM = new T.PointsMaterial({ size: .12, color: 0xfacc15, transparent: true, blending: T.AdditiveBlending, depthWrite: false }); const aura = new T.Points(auraG, auraM); aura.frustumCulled = false; root.add(aura);
        const AC = { gold: 0xfacc15, cyan: 0x22d3ee, pink: 0xf472b6 };
        const evoG = new T.Group(); root.add(evoG); let evoDone = '';
        function applyEvo() {
          if (evoDone === S.evo) return; evoDone = S.evo; while (evoG.children.length) evoG.remove(evoG.children[0]);
          if (S.evo === 'spiky') for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, m = new T.Mesh(new T.ConeGeometry(.09, .4, 6), M(0xdc2626, 0x7f1d1d)); m.position.set(Math.cos(a) * .7, top * .55, Math.sin(a) * .7); m.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); evoG.add(m); }
          if (S.evo === 'stealth') root.traverse(o => { if (o.isMesh && o.material && !o.material.__st && !Array.isArray(o.material)) { o.material = o.material.clone(); o.material.__st = 1; o.material.transparent = true; o.material.opacity = .55; o.material.color.multiplyScalar(.55); } });
        }
        setHat(S.hat);
        const CAN = { hat: { none: () => 1, party: () => S.kills >= 5, tophat: () => S.mg.played >= 1, halo: () => S.rp >= 1, crown: () => !!S.un.crown }, aura: { none: () => 1, gold: () => S.kills >= 15, cyan: () => S.mg.best >= 10, pink: () => !!S.un.pink } };
        const REQ = { party: '5 kills', tophat: 'play Reflex Rush', halo: 'watch a replay', crown: 'win Double or Nothing', gold: '15 kills', cyan: 'Rush score 10+', pink: 'win Double or Nothing' };
        function chk() { for (const k in CAN) for (const id in CAN[k]) { const key = k + id; if (id !== 'none' && CAN[k][id]() && !S.nt[key]) { S.nt[key] = 1; toast('🎁 Pocket Nuggie ' + k + ' unlocked: ' + id.toUpperCase()); } } }
        let celeb = 0, cow = 0, lastCoins = state.coins, lastP = new V3().copy(player.root.position), passive = 0, evoT = 0, sparkT = 0;
        function onKill() { S.kills++; if (Math.random() < .4) { S.treats++; toast('🍗 Nuggie treat found! (' + S.treats + ')'); } celeb = 1.4; chk(); sv(); }
        function feed() { if (S.treats <= 0) return toast('No treats! Eliminate enemies or play Reflex Rush.'); S.treats--; S.hunger = 100; buffUntil = Math.max(buffUntil, clock + 60); state.coins += 120; celeb = 1.6; spawnSparks(root.position.clone().add(new V3(0, 1, 0)), 0xfacc15, 16); try { updateHud(); } catch (e) {} toast('😋 Treat Boost! +15% Speed for 60s & +120 🪙'); }
        function care(dt) {
          S.hunger = Math.max(70, S.hunger);
          const pp = player.root.position, dx = pp.x - lastP.x, dz = pp.z - lastP.z, d = Math.hypot(dx, dz); if (d < 5) S.dist += d; lastP.copy(pp);
          if (state.coins - lastCoins >= 200) celeb = Math.max(celeb, 1.2); lastCoins = state.coins;
          passive += dt; if (passive > 25 && state.pocketNuggieActive) { passive = 0; state.coins += 60; toast('🐣 Pocket Nuggie scavenged +60 🪙'); try { updateHud(); } catch (e) {} }
          evoT += dt; if (evoT > 5) { evoT = 0; const ag = S.kills * 40; let e = S.evo; if (S.kills >= 20 && ag >= S.dist) e = 'spiky'; else if (S.dist >= 1200 && S.dist > ag) e = 'stealth'; if (e !== S.evo) { S.evo = e; toast('✨ Your Pocket Nuggie evolved: ' + e.toUpperCase() + '!'); sv(); } }
          applyEvo();
          let near = 99; enemies.forEach(en => { if (en.hp > 0 && en.root) near = Math.min(near, en.root.position.distanceTo(root.position)); });
          cow += ((near < 24 ? 1 : 0) - cow) * Math.min(1, 6 * dt);
          const es = S.evo === 'spiky' ? 1.12 : 1; let pulse = 1, rz = Math.sin(clock * 38) * .06 * cow;
          if (celeb > 0) { celeb -= dt; pulse += Math.sin(clock * 16) * .18; rz += Math.sin(clock * 18) * .3; sparkT -= dt; if (sparkT < 0 && state.pocketNuggieActive) { sparkT = .3; spawnSparks(root.position.clone().add(new V3(0, 1.1, 0)), 0xfacc15, 4); } }
          root.scale.set(base * es * pulse, base * es * pulse * (1 - .2 * cow), base * es * pulse); root.rotation.z = rz;
          const a = auraG.attributes.position; const on = S.aura !== 'none'; aura.visible = on;
          if (on) { auraM.color.setHex(AC[S.aura]); for (let i = 0; i < 16; i++) { const t = clock * 1.6 + i / 16 * 6.283; a.setXYZ(i, Math.cos(t) * 1.1, top * (.5 + .4 * Math.sin(t * 2 + i)), Math.sin(t) * 1.1); } a.needsUpdate = true; }
        }
        const lab = document.createElement('div'); lab.id = 'enh-ui';
        lab.style.cssText = 'position:fixed;right:10px;top:64px;z-index:9990;display:none;width:250px;max-height:72vh;overflow:auto;padding:10px;border-radius:14px;background:rgba(15,23,42,.96);border:1px solid rgba(148,163,184,.35);font:700 11px Inter,system-ui;color:#e2e8f0';
        document.body.appendChild(lab);
        function draw() {
          const b = (a, t, on, lk) => `<button data-a="${a}" class="${on ? 'on' : ''} ${lk ? 'lk' : ''}">${t}</button>`;
          const hats = Object.keys(CAN.hat).map(id => b('hat:' + id, CAN.hat[id]() ? id : '🔒 ' + REQ[id], S.hat === id, !CAN.hat[id]())).join('');
          const aur = Object.keys(CAN.aura).map(id => b('aura:' + id, CAN.aura[id]() ? id : '🔒 ' + REQ[id], S.aura === id, !CAN.aura[id]())).join('');
          const g = (k, t) => b('cfg:' + k, t + (cfg[k] ? ' ON' : ' OFF'), cfg[k]);
          lab.innerHTML = `<div style="font-weight:900">🐣 NUGGIE LAB</div><div style="margin:6px 0">Form: <b>${S.evo.toUpperCase()}</b> • Kills ${S.kills} • 🍗 ${S.treats}</div><div style="font-size:10px;opacity:.85;margin-bottom:4px">Active perks: +5% speed &amp; +60🪙/25s. Treats trigger a 60s turbo boost!</div>${b('feed', '🍗 Give Treat Boost', 0)}${b('mg', '🎮 Reflex Rush', 0)}<div style="margin-top:6px">Hats</div>${hats}<div>Auras</div>${aur}<div style="margin-top:6px">Graphics</div>${g('taa', 'TAA')}${g('vol', 'Atmos+GI')}${g('pbr', 'PBR detail')}<div style="font-size:10px;opacity:.7;margin-top:4px">Replay controls appear in 🎞 Replay.</div>`;
        }
        lab.addEventListener('click', e => { const bt = e.target.closest('[data-a]'); if (!bt) return; const [k, v] = bt.dataset.a.split(':');
          if (k === 'feed') feed(); else if (k === 'mg') openMG(); else if (k === 'hat' && CAN.hat[v]()) { S.hat = v; setHat(v); } else if (k === 'aura' && CAN.aura[v]()) S.aura = v; else if (k === 'cfg') { cfg[v] = !cfg[v]; if (v === 'pbr' && cfg.pbr) pbr(); }
          sv(); draw(); });
        const hb = document.querySelector('button[onclick="togglePocketNuggie()"]');
        if (hb && hb.parentNode) { const mk = (t, f) => { const x = document.createElement('button'); x.className = 'drawer-item'; x.textContent = t; x.onclick = f; hb.parentNode.insertBefore(x, hb.nextSibling); }; mk('🎮 Rush', () => openMG()); mk('🐣 Lab', () => { lab.style.display = lab.style.display === 'none' ? 'block' : 'none'; draw(); }); }

        // ---------- 4. MINIGAME: Nugget Reflex Rush ----------
        const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;background:rgba(2,6,23,.86);font:800 13px Inter,system-ui;color:#f8fafc';
        ov.innerHTML = '<div style="position:relative"><canvas id=mg-cv width=360 height=520 style="width:min(92vw,360px);max-height:84vh;border-radius:16px;border:2px solid #38bdf8;touch-action:none;background:#0b1220"></canvas><div id=mg-mp style="position:absolute;inset:0;padding:18px;border-radius:16px;background:rgba(2,6,23,.9);overflow:auto"></div></div>';
        document.body.appendChild(ov);
        const cv = ov.querySelector('#mg-cv'), mp = ov.querySelector('#mg-mp'), MG = { on: false, k: {}, frame: null, pend: 0 };
        const RIV = [{ n: '⚡ Zap (sim)', s: 22 }, { n: '🔥 Crisp (sim)', s: 34 }, { n: '👑 Golden Tender (sim)', s: 47 }];
        addEventListener('keydown', e => { if (MG.on) { e.stopPropagation(); if (e.key === 'Escape') closeMG(); MG.k[e.key] = 1; } }, true);
        addEventListener('keyup', e => { if (MG.on) { e.stopPropagation(); MG.k[e.key] = 0; } }, true);
        function openMG() { if (MG.on) return; MG.on = true; MG.pw = window.__timeWarp; window.__timeWarp = 0.0001; ov.style.display = 'flex'; menu(); }
        function closeMG() { MG.on = false; MG.frame = null; ov.style.display = 'none'; if (MG.pw === undefined) delete window.__timeWarp; else window.__timeWarp = MG.pw; }
        window.__MINIGAME_TICK = now => { if (MG.frame) MG.frame(now); };
        const btn = (id, t) => `<button id=${id} style="display:block;width:100%;margin:8px 0;padding:10px;border-radius:12px;border:1px solid #38bdf8;background:#0c4a6e;color:#fff;font:800 13px Inter,system-ui">${t}</button>`;
        function menu(msg) {
          const rows = RIV.concat((S.mg.board || []).map(s => ({ n: '🐣 YOU', s }))).sort((a, b) => b.s - a.s).slice(0, 7).map((r, i) => `<div>${i + 1}. ${r.n} — ${r.s}</div>`).join('');
          mp.style.display = 'block'; mp.innerHTML = `<div style="font-size:18px;font-weight:900">🍗 NUGGET REFLEX RUSH</div><div style="margin:6px 0;opacity:.85">Catch 🍗 ⭐, dodge 💣. ←/→ or drag. Curveballs hit when you're on a streak! Your best run races you as a ghost 👻</div>${msg || ''}<div style="margin:8px 0;padding:8px;background:#0f172a;border-radius:10px"><b>Leaderboard</b> (rivals are simulated)${rows}</div>${btn('mg-go', '▶ Play (30s)')}${btn('mg-x', '✖ Close')}`;
          mp.querySelector('#mg-go').onclick = () => run(false); mp.querySelector('#mg-x').onclick = closeMG;
        }
        function run(sudden) {
          const W = 360, Hh = 520, c = cv.getContext('2d'), gh = S.mg.ghost || [];
          mp.style.display = 'none'; MG.k = {};
          let px = W / 2, tx = W / 2, score = 0, lives = sudden ? 1 : 3, time = 30, items = [], sp = 0, streak = 0, diff = sudden ? 1.6 : 1, inv = 0, surge = 0, sway = 0, ct = 6, catches = 0, rec = [], rt = 0, el = 0, ban = '', bt = 0, last = performance.now(), done = false;
          cv.onpointermove = e => { const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * W; tx = inv > 0 ? W - x : x; };
          const finish = () => { done = true; MG.frame = null; sudden ? endSudden(catches >= 12) : endNormal(score, rec); };
          const loop = now => {
            const dt = Math.min(.05, (now - last) / 1000); last = now; el += dt;
            const dir = ((MG.k.ArrowRight || MG.k.d || MG.k.D) ? 1 : 0) - ((MG.k.ArrowLeft || MG.k.a || MG.k.A) ? 1 : 0); tx += dir * 380 * dt * (inv > 0 ? -1 : 1);
            tx = Math.max(24, Math.min(W - 24, tx)); px += (tx - px) * Math.min(1, 12 * dt);
            inv -= dt; surge -= dt; sway -= dt; bt -= dt; if (!sudden) time -= dt;
            ct -= dt; if (ct <= 0 && streak >= 3) { ct = 8 + Math.random() * 4; const k = Math.floor(Math.random() * 3); if (k === 0) { inv = 5; ban = '🔄 INVERTED CONTROLS!'; } else if (k === 1) { surge = 4; ban = '⚡ SPEED SURGE!'; } else { sway = 5; ban = '〰 ZIG-ZAG!'; } bt = 1.6; }
            sp -= dt; if (sp <= 0) { sp = Math.max(.28, .8 / diff); const r = Math.random(), bomb = sudden ? .25 : .18; items.push({ x: 20 + Math.random() * (W - 40), y: -20, vy: (150 + Math.random() * 60) * diff, ph: Math.random() * 6, t: r < bomb ? 'b' : r < bomb + .08 ? 's' : 'n' }); }
            let itemWrite = 0;
            const itemCount = items.length;
            for (let i = 0; i < itemCount; i++) {
              const it = items[i];
              it.y += it.vy * (surge > 0 ? 1.6 : 1) * dt; if (sway > 0) it.x += Math.sin(it.y / 30 + it.ph) * 60 * dt;
              if (it.y > Hh - 70 && it.y < Hh - 25 && Math.abs(it.x - px) < 36) { if (it.t === 'b') { lives--; streak = 0; diff = Math.max(.8, diff * .9); } else { const v = it.t === 's' ? 3 : 1; score += v; catches += v; streak++; if (streak % 5 === 0) diff = Math.min(2.4, diff * 1.12); } continue; }
              if (it.y > Hh + 10) { if (it.t === 'n') { streak = 0; diff = Math.max(.8, diff * .95); } continue; }
              items[itemWrite++] = it;
            }
            items.length = itemWrite;
            rt -= dt; if (rt <= 0) { rt = .1; rec.push(Math.round(px)); }
            c.fillStyle = '#0b1220'; c.fillRect(0, 0, W, Hh); c.font = '26px serif'; c.textAlign = 'center';
            const gi = gh[Math.floor(el / .1)]; if (gi !== undefined && !sudden) { c.globalAlpha = .35; c.fillText('👻', gi, Hh - 36); c.globalAlpha = 1; }
            items.forEach(it => c.fillText(it.t === 'b' ? '💣' : it.t === 's' ? '⭐' : '🍗', it.x, it.y)); c.font = '36px serif'; c.fillText('🐣', px, Hh - 34);
            c.font = '800 14px Inter,system-ui'; c.textAlign = 'left'; c.fillStyle = '#f8fafc';
            c.fillText(`Score ${score}   ${'❤'.repeat(Math.max(0, lives))}   ${sudden ? `Goal ${catches}/12` : Math.max(0, time).toFixed(1) + 's'}   🔥${streak}`, 10, 22); c.fillStyle = '#38bdf8'; c.fillRect(10, 30, 100 * (diff / 2.4), 4);
            if (bt > 0) { c.textAlign = 'center'; c.fillStyle = '#facc15'; c.font = '900 22px Inter,system-ui'; c.fillText(ban, W / 2, 200); }
            if (!done && (lives <= 0 || (!sudden && time <= 0) || (sudden && catches >= 12))) { finish(); return; }
          };
          MG.frame = loop;
        }
        function endNormal(score, rec) {
          S.mg.played++; (S.mg.board = S.mg.board || []).push(score); S.mg.board.sort((a, b) => b - a); S.mg.board.length = Math.min(5, S.mg.board.length);
          const nb = score > S.mg.best; if (nb) { S.mg.best = score; S.mg.ghost = rec; }
          MG.pend = score * 40; let extra = '';
          if (score >= 15) { buffUntil = clock + 90; extra += '<div>⚡ Reflex buff: +15% movement for 90s!</div>'; }
          if (score >= 25) { S.treats += 2; extra += '<div>📻 Nuggie HQ: "Nice reflexes, operative." (+2 treats)</div>'; }
          chk(); sv();
          menu(`<div style="padding:8px;background:#0f172a;border-radius:10px"><div style="font-size:16px">Score: ${score} ${nb ? '🏆 NEW BEST (ghost saved)' : ''}</div>${extra}</div>`);
          mp.querySelector('#mg-go').insertAdjacentHTML('beforebegin', btn('mg-c', '🪙 Cash out +' + MG.pend) + btn('mg-d', '🎲 Double or Nothing: catch 12, 1 life → ×2 coins + 👑'));
          mp.querySelector('#mg-c').onclick = () => { state.coins += MG.pend; try { updateHud(); } catch (e) {} toast('🪙 Cashed out +' + MG.pend); MG.pend = 0; closeMG(); };
          mp.querySelector('#mg-d').onclick = () => run(true);
        }
        function endSudden(win) {
          if (win) { state.coins += MG.pend * 2; S.un.crown = 1; S.un.pink = 1; try { updateHud(); } catch (e) {} chk(); sv(); toast('🎲 DOUBLED! +' + MG.pend * 2 + ' 🪙 and 👑 Crown + pink aura unlocked!'); }
          else toast('💥 Sudden death lost — the pot is gone.');
          MG.pend = 0; closeMG();
        }

        // ---------- per-frame driver ----------
        const E = {
          rs: () => rp.on ? (cfg.paused ? 0 : cfg.rs) : 1,
          speedMul: () => (S.hunger > 40 ? 1.05 : 1) * (clock < buffUntil ? 1.15 : 1) * (window.__HERO ? __HERO.spd() : 1),
          tick(rawDt) {
            clock += rawDt; frame++; const R = rel(), on = !!(R && R.active);
            if (on && !rp.on) openRp(); else if (!on && rp.on) closeRp();
            const rdt = on ? rawDt * E.rs() : rawDt;
            if (frame % 30 === 1) ensure(); if (frame % 900 === 5) pbr(); if (frame % 60 === 0 && lab.style.display !== 'none') draw();
            if (grade) { grade.enabled = on; const u = grade.uniforms; u.ex.value = on ? cfg.ex : 1; u.co.value = on ? cfg.co : 1; u.lut.value = on ? cfg.lut : 0; }
            aa(); atmos(rawDt); if (!MG.on) care(rawDt); if (on) replayFx(R, rdt); else liveTrails(); updParts(rdt);
          }
        };
        window.__ENH = E; chk(); return E;
      })();

      // ======================= PERF GOVERNOR =======================
      const NG_PERF = (() => {
        let chk = 0, tier = (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4) ? 1 : 0, ema = 60, acc = 0, n = 0, lo = 0, hi = 0, last = performance.now(), auto = true;
        const DPR = Math.min(window.devicePixelRatio || 1, 1.5), PR = [DPR, Math.min(DPR, 1.25), 1, .8], CAP = [220, 160, 100, 60];
        const pill = document.createElement('div'); pill.style.cssText = 'position:fixed;right:8px;bottom:6px;z-index:40;font:800 10px Inter,system-ui;color:#94a3b8;opacity:.7;cursor:pointer;padding:4px'; pill.title = 'Click to change quality'; pill.onclick = () => P.cycle(); document.body.appendChild(pill);
        const _ss = spawnSparks; spawnSparks = function (o, c, k, s) { if (particles.length > CAP[tier]) return; return _ss.call(this, o, c, tier > 1 ? Math.ceil(k / 2) : k, s); };
        function shadowCasters(off) { scene.traverse(o => { if (!o.isMesh) return; if (off) { if (o.castShadow && !o.userData.__cs) { const g = o.geometry; if (g && g.boundingSphere && g.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) < 1.2) { o.castShadow = false; o.userData.__cs = 1; } } } else if (o.userData.__cs) { o.castShadow = true; o.userData.__cs = 0; } }); }
        function apply() {
          const wantMode = tier >= 1 ? 'perf' : 'ultra'; if (GFX.mode !== wantMode) setGraphicsMode(wantMode);
          renderer.setPixelRatio(PR[tier]); renderer.setSize(window.innerWidth, window.innerHeight); resizePost();
          renderer.shadowMap.enabled = tier < 3;
          GFX.postOK = tier < 3 && !!composer; shadowCasters(tier >= 2);
          try { const sz = tier >= 2 ? 512 : 768; if (rRT.width !== sz) rRT.setSize(sz, sz); } catch (e) {}
        }
        const P = {
          get tier() { return tier; }, noTaa: () => tier >= 1, noVol: () => tier >= 1,
          water: f => tier === 0 && f % 3 === 0,
          shadow: f => f % (tier === 0 ? 2 : tier === 1 ? 3 : 5) === 0,
          setAuto(v) { auto = v; }, isAuto: () => auto,
          cycle() { if (auto) { auto = false; tier = 0; } else if (tier < 3) tier++; else { auto = true; tier = 0; } apply(); pill.textContent = 'Q' + tier + (auto ? ' auto' : ' manual'); },
          tick() {
            const now = performance.now(), d = now - last; last = now; if (d > 500) return; acc += d; n++;
            if (acc < 1000) return; const fps = n * 1000 / acc; acc = 0; n = 0; ema = ema * .5 + fps * .5;
            if (auto) { if (ema < 38) { lo++; hi = 0; } else if (ema > 57) { hi++; lo = 0; } else lo = hi = 0;
              if (lo >= 2 && tier < 3) { tier++; lo = 0; apply(); } else if (hi >= 8 && tier > 0) { tier--; hi = 0; apply(); } }
            pill.textContent = 'Q' + tier + ' • ' + Math.round(ema) + ' fps' + (auto ? ' auto' : ' manual'); if (tier >= 2 && ++chk % 20 === 0) shadowCasters(true);
          }
        };
        const bg = {}, bm = {}; window.__bg = r => bg[r] || (bg[r] = new THREE.SphereGeometry(r, 8, 8)); window.__bm = c => bm[c] || (bm[c] = new THREE.MeshBasicMaterial({ color: c }));
        window.__PERF = P; if (tier) apply(); return P;
      })();

      // ======================= NUGGET HEROES + EGG HATCHING (v2) =======================
      const NG_HERO = (() => {
        const T = THREE, V3 = T.Vector3, LSK = 'nuggieHeroesV2', PW = 'nuggies rule 122334', toast = m => { try { showToast(m); } catch (e) {} };
        const S = { own: {}, eggs: { basic: 1, golden: 0 }, cur: null, pity: 0, adminOk: false };
        try { const o = JSON.parse(localStorage.getItem(LSK) || localStorage.getItem('nuggieHeroesV1') || '{}'); Object.assign(S, o); if (!o.adminOk) S.adminOk = false; } catch (e) {}
        const sv = () => { try { localStorage.setItem(LSK, JSON.stringify(S)); } catch (e) {} };
        // pow = tier damage multiplier, spd = % speed passive, reg = hp/s passive, fx = aura spark interval, sc = body scale
        const H = [
          { id: 'lame', n: 'Lame Nuggie', r: 'LAME', col: '#9ca3af', hex: 0x9ca3af, cd: 10, ab: 'Sticky Syrup', d: 'Drops a syrup puddle that slows enemies for 7s.', body: 0xf2c112, metal: .02, rough: .75, pow: 1, spd: 0, reg: 0, fx: 0, sc: .92, lid: 0xd9a90e, face: { ec: 0xffffff, eh: 1.05, pc: 0x111827, lid: 1, mouth: 'frown' } },
          { id: 'burnt', n: 'Burnt Nuggie', r: 'LAME', col: '#78716c', hex: 0x78716c, cd: 12, ab: 'Smoke Screen', d: 'Blinds and stuns nearby enemies for 3s.', body: 0x2e2420, metal: .02, rough: .95, pow: 1.1, spd: 0, reg: 0, fx: 0, sc: .92, lid: 0x1c1512, face: { ec: 0xffffff, eh: 1.05, pc: 0x111827, lid: 1, mouth: 'frown' } },
          { id: 'common', n: 'Common Nuggie', r: 'COMMON', col: '#60a5fa', hex: 0x60a5fa, cd: 5, ab: 'Blade Dash', d: 'Dash forward, slicing every enemy in your path.', body: 0x2f8cf0, metal: .05, rough: .6, pow: 1.3, spd: 4, reg: 0, fx: 0, sc: 1, lid: 0x1e6fcc, face: { ec: 0x1e2a78, eh: 1.25, ew: 1.05, shine: 1, tilt: .3 } },
          { id: 'cheese', n: 'Cheese Nuggie', r: 'COMMON', col: '#f59e0b', hex: 0xf59e0b, cd: 14, ab: 'Cheese Trap', d: 'Plant a cheese mine that blows up when enemies step close.', body: 0xf08a1c, metal: .05, rough: .6, pow: 1.4, spd: 4, reg: 0, fx: 0, sc: 1, lid: 0xc96d0c, face: { ec: 0x1e2a78, eh: 1.2, shine: 1, mouth: 'smile' } },
          { id: 'rare', n: 'Rare Nuggie', r: 'RARE', col: '#ef4444', hex: 0xef4444, cd: 6, ab: 'Brain Blast', d: 'Shotgun burst of 9 pink pellets.', body: 0xc8342f, metal: .05, rough: .55, pow: 1.7, spd: 8, reg: 0, fx: 0, sc: 1.03, lid: 0x9a2420, face: { ec: 0x070707, eh: 1.15, ew: 1.1, hole: 1, mouth: 'tooth' } },
          { id: 'ice', n: 'Ice Nuggie', r: 'RARE', col: '#7dd3fc', hex: 0x7dd3fc, cd: 12, ab: 'Frost Nova', d: 'Freezes and chills all enemies around you for 3.5s.', body: 0xa5e1ff, metal: .1, rough: .12, pow: 1.8, spd: 8, reg: 0, fx: 0, sc: 1.03, lid: 0x7cc4ea, face: { ec: 0x0c3a63, eh: 1.2, shine: 1, tilt: .2 } },
          { id: 'epic', n: 'Epic Nuggie', r: 'EPIC', col: '#22c55e', hex: 0x22c55e, cd: 9, ab: 'Royal Rocket', d: 'Fires a rocket that explodes in a wide area.', body: 0x1fa84f, metal: .9, rough: .12, pow: 2.2, spd: 12, reg: .5, fx: .5, sc: 1.08, lid: 0x146b32, face: { ec: 0xff2a2a, tilt: .5, glow: 1 } },
          { id: 'thunder', n: 'Thunder Nuggie', r: 'EPIC', col: '#facc15', hex: 0xfacc15, cd: 10, ab: 'Chain Lightning', d: 'Lightning jumps between up to 6 enemies.', body: 0xf5d20a, metal: .85, rough: .15, pow: 2.4, spd: 12, reg: .5, fx: .45, sc: 1.08, lid: 0xb59300, face: { ec: 0xffffff, pc: 0x111827, tilt: .5 } },
          { id: 'myth', n: 'Myth Nuggie', r: 'MYTH', col: '#a855f7', hex: 0xa855f7, cd: 25, ab: 'Phantom Duo', d: 'Your tiny sidekick opens fire on enemies for 12s.', body: 0xffffff, metal: .9, rough: .15, pow: 2.9, spd: 16, reg: 1, fx: .3, sc: 1.12, lid: 0x4c1d95, face: { ec: 0xffffff, tilt: .55 } },
          { id: 'lava', n: 'Lava Nuggie', r: 'MYTH', col: '#f97316', hex: 0xf97316, cd: 22, ab: 'Meteor Rain', d: 'Calls down 7 meteors on your enemies.', body: 0x24201e, metal: .3, rough: .6, pow: 3.1, spd: 16, reg: 1, fx: .25, sc: 1.12, lid: 0x1a1412, face: { ec: 0xff3b1f, tilt: .6, mouth: 'frown', glow: 1 } },
          { id: 'immortal', n: 'Immortal Nuggie', r: 'IMMORTAL', col: '#38bdf8', hex: 0x38bdf8, cd: 20, ab: 'Rift Storm', d: 'A glitch ring shreds nearby enemies and heals you for 6s.', body: 0xffffff, metal: .4, rough: .3, pow: 3.8, spd: 22, reg: 2.5, fx: .12, sc: 1.18, lid: 0x1b1448, face: { ec: 0xffffff, tilt: .45, glow: 1 } },
          { id: 'void', n: 'Void Nuggie', r: 'IMMORTAL', col: '#c084fc', hex: 0xc084fc, cd: 24, ab: 'Black Hole', d: 'Opens a black hole that drags enemies in and crushes them.', body: 0x0d0719, metal: .9, rough: .1, pow: 4, spd: 22, reg: 2.5, fx: .12, sc: 1.18, lid: 0x05020b, face: { ec: 0xe9d5ff, tilt: .5, glow: 1 } },
          { id: 's1', n: 'Send-You-To-Hell Nuggie', r: 'SECRET 1', col: '#f59e0b', hex: 0xf59e0b, cd: 15, ab: 'Hammer Slam', d: 'Twin hammers slam the ground, hurting and flinging enemies.', body: 0xf6cb1a, metal: .05, rough: .45, pow: 3.4, spd: 18, reg: 1.5, fx: .2, sc: 1.2, lid: 0xc79d0a, face: { ec: 0xffffff, pc: 0xdc2626, tilt: .65, mouth: 'lips' } },
          { id: 's2', n: 'Developer Nuggie', r: 'SECRET 2', col: '#facc15', hex: 0xfacc15, cd: 40, ab: 'Admin Smite', d: '🔐 Needs the password. Smites every enemy nearby and pays 1,500 coins.', body: 0xf0b90a, metal: .97, rough: .1, pow: 4.5, spd: 25, reg: 3, fx: .1, sc: 1.22, lid: 0xa67c00, face: { ec: 0x2563eb, ew: 1.3, eh: 1.3, shine: 1 } },
          { id: 'chick', n: 'Chick Nuggie', r: 'SECRET 3', col: '#fde047', hex: 0xfde047, cd: 30, ab: 'Egg Rain', d: 'Rains egg bombs on enemies and lays you a free egg.', body: 0xffe44d, metal: .02, rough: .5, pow: 3.6, spd: 18, reg: 1.5, fx: .2, sc: 1.2, lid: 0xd9bb1a, face: { ec: 0x111827, eh: 1.3, shine: 1 } }
        ];
        const ODDS = { basic: [24, 14, 18, 12, 11, 7, 5, 3.5, 2, 1.5, .9, .6, .35, .1, .05], golden: [0, 0, 0, 0, 16, 12, 18, 16, 12, 10, 6, 5, 2.5, 1, 1.5] }, PRICE = { basic: 600, golden: 3000 };
        const mm = (c, m, r, e, ei) => new T.MeshStandardMaterial({ color: c, metalness: m === undefined ? .2 : m, roughness: r === undefined ? .5 : r, emissive: e || 0, emissiveIntensity: e ? (ei || .8) : 0 });
        const bs = c => new T.MeshBasicMaterial({ color: c });
        const B = (w, h, d, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
        const Cy = (r1, r2, h, mat, x, y, z, rx) => { const m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, 14), mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; return m; };
        const Sp = (r, mat, x, y, z) => { const m = new T.Mesh(new T.SphereGeometry(r, 16, 12), mat); m.position.set(x, y, z); return m; };
        const Co = (r, h, mat, x, y, z) => { const m = new T.Mesh(new T.ConeGeometry(r, h, 10), mat); m.position.set(x, y, z); return m; };
        let galTex, glTex;
        function galaxy() { if (galTex) return galTex; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#0b1030'; x.fillRect(0, 0, 256, 256);
          for (let i = 0; i < 14; i++) { const g = x.createRadialGradient(Math.random() * 256, Math.random() * 256, 0, Math.random() * 256, Math.random() * 256, 90); g.addColorStop(0, `hsla(${[270, 300, 220, 190][i % 4]},90%,55%,.5)`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
          x.fillStyle = '#fff'; for (let i = 0; i < 170; i++) x.fillRect(Math.random() * 256, Math.random() * 256, Math.random() < .1 ? 2 : 1, Math.random() < .1 ? 2 : 1); return galTex = new T.CanvasTexture(c); }
        function glitch() { if (glTex) return glTex; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { x.fillStyle = `hsl(${Math.random() * 360},85%,${45 + Math.random() * 25}%)`; x.fillRect(i * 8, j * 8, 8, 8); }
          for (let k = 0; k < 14; k++) { x.fillStyle = Math.random() < .5 ? '#fff' : '#00ffe1'; x.fillRect(Math.random() * 128, Math.random() * 128, 16 + Math.random() * 40, 2); } const t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; return glTex = t; }
        const gm = () => new T.MeshStandardMaterial({ map: galaxy(), emissiveMap: galaxy(), emissive: 0xffffff, emissiveIntensity: .7, metalness: .4, roughness: .3 });
        // ---- held weapons (right hand ~ (.66,1.05,.2), left hand ~ (-.66,1.05,.1)) ----
        const sword = (bl, hi) => { const g = new T.Group(); g.add(B(.07, .04, .95, mm(bl || 0xe5e7eb, .9, .12), 0, 0, .55), B(.3, .05, .06, mm(hi || 0xfacc15, .8, .3), 0, 0, .1), Cy(.04, .04, .22, mm(0x78350f), 0, 0, 0, 1.57)); g.position.set(.7, 1.15, .25); g.rotation.x = -.9; return g; };
        const shotgun = () => { const g = new T.Group(), gr = mm(0xd1d5db, .9, .25); g.add(Cy(.04, .04, 1.2, gr, 0, .05, .6, 1.57), Cy(.04, .04, 1.1, gr, 0, -.02, .55, 1.57), B(.1, .14, .5, mm(0x9ca3af, .8, .3), 0, 0, -.1)); g.position.set(.62, 1.1, .1); g.rotation.set(-.15, -.1, 0); return g; };
        const rpg = (gal) => { const g = new T.Group(), tube = gal ? gm() : mm(0x3f3f46, .6, .4), wh = new T.Mesh(new T.ConeGeometry(.17, .45, 12), gal ? gm() : mm(0x7c2d12, .3, .5)); wh.rotation.x = 1.57; wh.position.z = 1.5; g.add(Cy(.11, .11, 1.5, tube, 0, 0, .8, 1.57), wh, B(.08, .22, .08, mm(0x18181b), 0, -.16, .5)); g.position.set(.6, 1.45, .0); g.rotation.x = -.05; return g; };
        const hammer = s => { const h = new T.Group(); h.add(Cy(.05, .05, 1.15, mm(0x92400e), 0, 0, 0), B(.42, .3, .3, mm(0xdc2626, .3, .3, 0x7f1d1d, .3), 0, .62, 0)); h.position.set(s * .85, 1.55, .15); h.rotation.z = -s * .35; return h; };
        const GEAR = {
          lame() { const g = new T.Group(), s = mm(0x7a431a, .05, .15); const cap = new T.Mesh(new T.SphereGeometry(.64, 20, 12, 0, 6.283, 0, 1.75), s); cap.scale.set(1.1, 1, .95); cap.position.y = 1.5; g.add(cap);
            [[-.62, .1, .75], [.6, .05, .8], [-.45, -.35, .6], [.4, -.4, .55], [0, .45, .5]].forEach(a => g.add(Cy(.09, .06, a[2], s, a[0], 1.3 - a[2] * .35, a[1]))); g.add(Cy(1.05, 1.2, .04, s, 0, .03, 0), Cy(.55, .6, .05, s, .9, .03, .6)); return g; },
          burnt() { const g = new T.Group(), sm = new T.MeshStandardMaterial({ color: 0x57534e, transparent: true, opacity: .6, roughness: 1 }); [[0, 2.2, 0, .24], [.15, 2.55, .05, .19], [-.1, 2.85, 0, .14]].forEach(a => g.add(Sp(a[3], sm, a[0], a[1], a[2]))); g.add(B(.05, .5, .05, mm(0x111111), .75, 1.4, .2), B(.05, .05, .5, mm(0x111111), .75, 1.65, .4)); return g; },
          common() { const g = new T.Group(); g.add(sword()); return g; },
          cheese() { const g = new T.Group(), ch = mm(0xfde047, .1, .5), w = new T.Mesh(new T.CylinderGeometry(.5, .5, .38, 3), ch); w.position.y = 2.2; w.rotation.y = .5; g.add(w); [[.1, 2.25, .3], [-.2, 2.15, .15]].forEach(a => g.add(Sp(.07, mm(0xca8a04), a[0], a[1], a[2]))); g.add(B(.3, .12, .3, ch, .7, 1.1, .3)); return g; },
          rare() { const g = new T.Group(), p = mm(0xf5a3c7, 0, .35); [[-.18, 0, 0], [.18, 0, 0], [0, .12, .08], [-.1, -.1, .15], [.1, -.1, .15], [0, .02, -.14]].forEach(a => g.add(Sp(.22, p, a[0], 2.08 + a[1], a[2]))); g.add(B(.03, .3, .44, mm(0xc2417e), 0, 2.15, 0), shotgun()); return g; },
          ice() { const g = new T.Group(), ic = new T.MeshStandardMaterial({ color: 0xcaf0ff, transparent: true, opacity: .85, roughness: .05, metalness: .3, emissive: 0x38bdf8, emissiveIntensity: .35 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, c = Co(.09, .3 + (i % 2) * .15, ic, Math.cos(a) * .3, 2.15, Math.sin(a) * .3); c.rotation.set(Math.sin(a) * .35, 0, -Math.cos(a) * .35); g.add(c); } const cr = new T.Mesh(new T.OctahedronGeometry(.28), ic); cr.position.set(.7, 1.35, .3); g.add(cr); return g; },
          epic() { const g = new T.Group(), gold = mm(0xfacc15, .95, .2, 0x7a5200, .4); g.add(Cy(.34, .3, .22, gold, 0, 2.05, 0)); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.add(Co(.07, .24, gold, Math.cos(a) * .31, 2.27, Math.sin(a) * .31)); } g.add(Sp(.06, mm(0xdc2626, .2, .1, 0xff0000), 0, 2.08, .33), rpg()); return g; },
          thunder() { const g = new T.Group(), y = mm(0xfff176, .3, .2, 0xffd400, 1); g.add(B(.12, .34, .06, y, .08, 2.25, 0), B(.14, .06, .06, y, 0, 2.08, 0), B(.12, .3, .06, y, -.05, 1.92, 0)); g.children.forEach(c => c.rotation.z = .35);
            g.add(Cy(.04, .04, 1.3, mm(0x78350f), .75, 1.1, .3), Sp(.16, mm(0xfff176, .2, .1, 0xffd400, 1), .75, 1.8, .3)); return g; },
          myth() { const g = new T.Group(), br = mm(0x6b3a17, .1, .55); g.add(Cy(.74, .74, .05, br, 0, 1.97, 0), Cy(.33, .38, .32, br, 0, 2.13, 0), Cy(.385, .385, .06, mm(0xfacc15, .8, .3), 0, 2.03, 0)); orb = Sp(.22, mm(0xa855f7, .2, .08, 0x9333ea, 1), .7, 1.25, .45); g.add(orb); return g; },
          lava() { const g = new T.Group(), hm = mm(0x1c1917, .3, .5, 0xf97316, .6); [-1, 1].forEach(s => { const h = Co(.12, .5, hm, s * .38, 2.1, 0); h.rotation.z = -s * .35; g.add(h); }); [[.2, 1.5, .5], [-.25, 1.2, .52], [.05, .95, .5]].forEach(a => g.add(B(.22, .03, .02, bs(0xff6a00), a[0], a[1], a[2]))); g.add(Sp(.24, mm(0xf97316, 0, .3, 0xff5a00, 1.2), .72, 1.25, .45)); return g; },
          immortal() { const g = new T.Group(); g.add(rpg(true)); ring = new T.Group(); const cols = [0xef4444, 0x3b82f6, 0xffffff]; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, s = B(.4 + Math.random() * .5, .05, .05, bs(cols[i % 3]), Math.cos(a) * 1.2, .4 + (i % 6) * .3, Math.sin(a) * 1.2); s.rotation.y = -a; ring.add(s); } g.add(ring); return g; },
          void() { const g = new T.Group(), dk = mm(0x000000, .9, .1, 0x7e22ce, .6); const hr = new T.Mesh(new T.TorusGeometry(.4, .05, 8, 24), mm(0xc084fc, .3, .2, 0xa855f7, 1)); hr.rotation.x = 1.4; hr.position.y = 2.25; g.add(hr, Sp(.26, dk, .72, 1.3, .45)); const rg = new T.Mesh(new T.TorusGeometry(.4, .03, 8, 20), mm(0xc084fc, .3, .2, 0xa855f7, 1)); rg.position.set(.72, 1.3, .45); rg.rotation.x = 1.2; g.add(rg); return g; },
          s1() { const g = new T.Group(), br = mm(0x6e3b17, .05, .35); [[.42, 2.02], [.3, 2.2], [.17, 2.36]].forEach(a => { const t = new T.Mesh(new T.TorusGeometry(a[0] * .82, .12, 10, 18), br); t.rotation.x = 1.57; t.position.y = a[1]; g.add(t); }); g.add(Co(.06, .16, br, 0, 2.52, 0), hammer(-1), hammer(1)); return g; },
          s2() { const g = new T.Group(); const k = new T.Group(); k.add(B(.14, .05, 1.35, gm(), 0, 0, .75), B(.06, .26, .1, mm(0xfacc15, .9, .2), 0, 0, .1)); k.position.set(.7, 1.15, .25); k.rotation.x = -.7; g.add(k); return g; },
          chick() { const g = new T.Group(), sh = new T.MeshStandardMaterial({ color: 0xfffaf0, roughness: .5 }); const top = new T.Mesh(new T.SphereGeometry(.6, 18, 10, 0, 6.283, 0, 1.3), sh); top.position.y = 1.85; g.add(top); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, c = Co(.09, .16, sh, Math.cos(a) * .5, 2.0, Math.sin(a) * .5); c.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); g.add(c); }
            const bk = Co(.1, .26, mm(0xf97316, 0, .4), 0, 1.25, .56); bk.rotation.x = 1.57; g.add(bk); [-1, 1].forEach(s => { const w = Sp(.2, mm(0xfacc15), s * .68, 1.0, 0); w.scale.set(.4, 1, .8); g.add(w); }); return g; }
        };
        // ---- face ----
        function face(h, g) {
          const f = h.face, lc = new T.Color(h.lid), lm = bs(lc);
          [-1, 1].forEach(s => {
            const ex = s * .22, ew = f.ew || 1, eh = f.eh || 1.2;
            if (f.hole) { const r = Sp(.14, bs(0x4a1d1d), ex, 1.4, .455); r.scale.set(ew, eh, .35); g.add(r); }
            const e = Sp(.12, bs(f.ec), ex, 1.4, .48); e.scale.set(.95 * ew, eh, .4); g.add(e);
            if (f.glow) { const o = Sp(.15, new T.MeshBasicMaterial({ color: f.ec, transparent: true, opacity: .3 }), ex, 1.4, .47); o.scale.set(ew, eh, .3); g.add(o); }
            if (f.pc) g.add(Sp(.05, bs(f.pc), ex, 1.36, .515));
            if (f.shine) g.add(Sp(.035, bs(0xffffff), ex + .04, 1.46, .52));
            if (f.tilt) { const b = B(.3, .09, .05, lm, ex + s * -.02, 1.4 + .13 * eh, .515); b.rotation.z = s * f.tilt; g.add(b); }
            if (f.lid) g.add(B(.34, .14, .05, lm, ex, 1.4 + .08 * eh, .515));
          });
          if (f.mouth === 'frown') { const m = new T.Mesh(new T.TorusGeometry(.09, .018, 8, 18, 3.14), bs(0x3b2a1a)); m.position.set(0, 1.15, .5); g.add(m); }
          else if (f.mouth === 'smile') { const m = new T.Mesh(new T.TorusGeometry(.09, .018, 8, 18, 3.14), bs(0x3b2a1a)); m.rotation.z = 3.14; m.position.set(0, 1.22, .5); g.add(m); }
          else if (f.mouth === 'tooth') { g.add(B(.18, .025, .03, bs(0x2a0a0a), 0, 1.2, .5), B(.06, .09, .03, bs(0xffffff), -.03, 1.15, .5)); }
          else if (f.mouth === 'lips') { const l = Sp(.2, mm(0xdc2626, .2, .15, 0x7f1d1d, .4), 0, 1.17, .42); l.scale.set(1.15, .42, .55); g.add(l, B(.3, .012, .03, bs(0x7f1d1d), 0, 1.17, .52)); }
        }
        // ---- paint / restore ----
        const gear = new T.Group(); player.visual.add(gear); let ring = null, orb = null; const sk = { g: null, until: 0, cd: 0 }; let saved = null;
        const hid = () => player.visual.children.filter(o => o.isMesh && o.material && o.material.isMeshBasicMaterial);
        function unpaint() { hid().forEach(o => o.visible = true); const c = player.visual.children.find(o => o.material === player.collarMat); if (c) c.visible = true; if (saved) { const L = player.leftLeg.children; L[0].material.color.setHex(saved.shoe); L[1].material.color.setHex(saved.sole); saved = null; } player.visual.scale.setScalar(1); }
        function paint() {
          const h = H.find(x => x.id === S.cur), bm = player.bodyMat; while (gear.children.length) gear.remove(gear.children[0]); ring = orb = null; if (sk.g) sk.g.visible = false;
          if (!h) { unpaint(); return; }
          hid().forEach(o => o.visible = false); const col = player.visual.children.find(o => o.material === player.collarMat); if (col) col.visible = false;
          const L = player.leftLeg.children; if (!saved) saved = { shoe: L[0].material.color.getHex(), sole: L[1].material.color.getHex() }; L[0].material.color.setHex(h.id === 'immortal' || h.id === 'myth' ? 0x241a55 : h.body); L[1].material.color.setHex(h.id === 'immortal' || h.id === 'myth' ? 0x241a55 : h.body);
          bm.color.setHex(h.body); bm.map = null; bm.bumpMap = null; bm.roughnessMap = null; bm.metalness = h.metal; bm.roughness = h.rough; bm.emissive.setHex(0); bm.emissiveIntensity = 0;
          if (h.id === 'immortal') { bm.map = galaxy(); bm.emissive.setHex(0x3b1d8f); bm.emissiveIntensity = .5; } else if (h.id === 'myth') { bm.map = glitch(); bm.emissive.setHex(0x3b0764); bm.emissiveIntensity = .35; }
          else if (h.id === 'lava') { bm.emissive.setHex(0xf97316); bm.emissiveIntensity = .35; } else if (h.id === 'void') { bm.emissive.setHex(0x3b0764); bm.emissiveIntensity = .5; } else if (h.id === 'epic') { bm.emissive.setHex(0x064e1f); bm.emissiveIntensity = .3; } else if (h.id === 's2') { bm.emissive.setHex(0x553300); bm.emissiveIntensity = .3; } else if (h.id === 'thunder') { bm.emissive.setHex(0x665500); bm.emissiveIntensity = .3; }
          bm.needsUpdate = true; player.visual.scale.setScalar(h.sc); face(h, gear); gear.add(GEAR[h.id]());
          if (h.id === 'myth') { if (!sk.g) { const g = new T.Group(), y = mm(0xf5c518, .05, .6); g.add(Sp(.22, y, 0, .25, 0), Sp(.05, bs(0x111827), -.08, .3, .19), Sp(.05, bs(0x111827), .08, .3, .19), Cy(.2, .2, .03, mm(0x6b3a17), 0, .5, 0), Cy(.1, .12, .1, mm(0x6b3a17), 0, .56, 0)); sk.g = g; scene.add(g); } sk.g.visible = true; }
        }
        const _asd = applySkinAndDrip; applySkinAndDrip = function (c) { const r = _asd.apply(this, arguments); if (c === player && S.cur) { try { paint(); } catch (e) {} } return r; };
        // ---- abilities ----
        const puddles = [], rockets = [], mines = [], drops = [], links = []; let dash = null, storm = 0, stormT = 0, sideT = 0, hole = null, rainQ = { n: 0 }, auraT = 0;
        const cur = () => H.find(x => x.id === S.cur), lvl = () => S.own[S.cur] || 1, pw = () => (cur() ? cur().pow : 1) * (1 + .15 * (lvl() - 1));
        const alive = (p, r) => enemies.filter(e => e.hp > 0 && e.root && e.root.position.distanceTo(p) < r);
        const fwd = () => { const d = new V3(player.root.position.x - camera.position.x, 0, player.root.position.z - camera.position.z); return d.lengthSq() < 1e-4 ? new V3(0, 0, 1) : d.normalize(); };
        const eye = () => player.root.position.clone().add(new V3(0, 1.2, 0));
        const stun = (e, t) => { if (!e.__sy) e.__sy = { v: e.moveSpeed }; e.moveSpeed = 0.001; e.__syT = Math.max(e.__syT || 0, t); e.shootCd = (e.shootCd || 0) + t * .8; };
        const Yv = new V3(0, 1, 0);
        function link(a, b, c) { const d = b.clone().sub(a), len = d.length(); if (len < .1) return; const m = new T.Mesh(__bg(.5), __bm(c)); m.geometry = new T.CylinderGeometry(.09, .09, 1, 6); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(Yv, d.normalize()); m.scale.set(1, len, 1); scene.add(m); links.push({ m, t: .25 }); }
        function rain(n, gap, dmg, r, col, around) { rainQ = { n, t: 0, gap, dmg, r, col, around }; }
        const CAST = {
          lame() { const p = player.root.position, m = new T.Mesh(new T.CircleGeometry(6, 28), new T.MeshBasicMaterial({ color: 0x7c4a1e, transparent: true, opacity: .75, depthWrite: false })); m.rotation.x = -1.57; m.position.set(p.x, p.y + .08, p.z); scene.add(m); puddles.push({ m, p: p.clone(), t: 7 }); },
          burnt() { const p = player.root.position; spawnSparks(p.clone().add(new V3(0, 1, 0)), 0x78716c, 16, 8); alive(p, 14).forEach(e => stun(e, 3)); },
          common() { dash = { t: .18, d: fwd(), hit: new Set() }; },
          cheese() { const p = player.root.position, m = new T.Mesh(new T.CylinderGeometry(.5, .5, .25, 3), mm(0xfde047, .1, .5)); m.position.set(p.x, p.y + .15, p.z); scene.add(m); mines.push({ m, p: p.clone(), t: 0 }); },
          rare() { const o = eye().addScaledVector(fwd(), 1), f = fwd(); for (let i = 0; i < 9; i++) { const a = (Math.random() - .5) * .55, c = Math.cos(a), s = Math.sin(a); spawnBullet(o, new V3(f.x * c - f.z * s, (Math.random() - .5) * .08, f.x * s + f.z * c), 70, 34 * pw(), 0xf472b6, .18); } },
          ice() { const p = player.root.position; spawnShockwave(p, 0x7dd3fc, 10); alive(p, 11).forEach(e => { damageEnemy(e, 60 * pw()); stun(e, 3.5); }); },
          epic() { const o = eye().addScaledVector(fwd(), 1.2), b = spawnBullet(o, fwd(), 42, 90 * pw(), 0x22c55e, .5); rockets.push({ b, last: o.clone() }); },
          thunder() { let from = eye(); alive(player.root.position, 30).sort((a, b) => a.root.position.distanceTo(from) - b.root.position.distanceTo(from)).slice(0, 6).forEach(e => { const to = e.root.position.clone().add(new V3(0, 1, 0)); link(from, to, 0xfff176); damageEnemy(e, 90 * pw()); spawnSparks(to, 0xfff176, 6); from = to; }); },
          myth() { sk.until = performance.now() + 12000; },
          lava() { rain(7, .35, 110 * pw(), 5, 0xf97316, true); },
          immortal() { storm = 6; stormT = 0; },
          void() { const p = player.root.position.clone().addScaledVector(fwd(), 8), m = new T.Mesh(new T.SphereGeometry(1.3, 16, 12), bs(0x000000)), r = new T.Mesh(new T.TorusGeometry(1.8, .12, 8, 28), bs(0xa855f7)); m.position.copy(p).y += 1.5; r.position.copy(m.position); r.rotation.x = 1.3; scene.add(m, r); hole = { p, m, r, t: 4, tick: 0 }; },
          s1() { const p = player.root.position; spawnShockwave(p, 0xef4444, 12); alive(p, 13).forEach(e => { damageEnemy(e, 240 * pw()); e.root.position.addScaledVector(e.root.position.clone().sub(p).setY(0).normalize(), 6); }); },
          s2() { const p = player.root.position; spawnShockwave(p, 0xfacc15, 14); alive(p, 50).forEach(e => damageEnemy(e, 350 * pw())); state.coins += 1500; try { updateHud(); } catch (e) {} toast('👨‍💻 DEV CONSOLE: smite() — +1,500 🪙'); },
          chick() { rain(14, .15, 80 * pw(), 4, 0xfffaf0, true); S.eggs.basic++; sv(); toast('🥚 The Chick laid you a free Basic egg!'); }
        };
        const abBtn = document.createElement('button'); abBtn.className = 'drawer-item'; abBtn.textContent = '⚡ Ability';
        function cast() {
          const h = cur(); if (!h) return toast('🥚 Hatch and equip a hero first!');
          try { if (META._state().RELAY.active) return; } catch (e) {}
          if (h.id === 's2' && !S.adminOk) return askPw();
          if (sk.cd > 0) return toast('⏳ ' + h.ab + ' ready in ' + sk.cd.toFixed(1) + 's');
          CAST[h.id](); sk.cd = h.cd * (1 - .05 * (lvl() - 1)); toast('✨ ' + h.ab + '!');
        }
        abBtn.onclick = cast; addEventListener('keydown', e => { if ((e.key === 'q' || e.key === 'Q') && !e.repeat) { const m = document.getElementById('mg-cv'); if ((m && m.offsetParent) || pwUi.style.display !== 'none' || ui.style.display !== 'none') return; cast(); } });
        // ---- password gate for Admin Smite ----
        const pwUi = document.createElement('div'); pwUi.style.cssText = 'position:fixed;inset:0;z-index:9997;display:none;align-items:center;justify-content:center;background:rgba(2,6,23,.88);font:800 13px Inter,system-ui;color:#f8fafc';
        pwUi.innerHTML = '<div style="width:min(92vw,320px);padding:18px;border-radius:16px;background:#0f172a;border:2px solid #facc15;text-align:center"><div style="font-size:16px">🔐 DEVELOPER ACCESS</div><div style="margin:8px 0;opacity:.8">Type the password to use Admin Smite</div><input id=pw-in type=password autocomplete=off style="width:100%;padding:8px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#fff"><div id=pw-msg style="min-height:18px;margin:6px 0;color:#f87171"></div><button class=hb id=pw-ok>Unlock</button><button class=hb id=pw-x>Cancel</button></div>';
        document.body.appendChild(pwUi); let pwp;
        function askPw() { pwUi.style.display = 'flex'; pwp = window.__timeWarp; window.__timeWarp = 0.0001; const i = pwUi.querySelector('#pw-in'); i.value = ''; pwUi.querySelector('#pw-msg').textContent = ''; setTimeout(() => i.focus(), 50); }
        function closePw() { pwUi.style.display = 'none'; if (pwp === undefined) delete window.__timeWarp; else window.__timeWarp = pwp; }
        function tryPw() { const i = pwUi.querySelector('#pw-in'); if (i.value.trim().toLowerCase() === PW) { S.adminOk = true; sv(); closePw(); toast('✅ Developer access granted — Admin Smite unlocked!'); } else { pwUi.querySelector('#pw-msg').textContent = '❌ Wrong password'; i.value = ''; } }
        pwUi.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') tryPw(); if (e.key === 'Escape') closePw(); }); pwUi.addEventListener('keyup', e => e.stopPropagation());
        pwUi.querySelector('#pw-ok').onclick = tryPw; pwUi.querySelector('#pw-x').onclick = closePw;
        // ---- eggs & UI ----
        const roll = kind => { let o = ODDS[kind].slice(); if (S.pity >= 20) o = o.map((v, i) => i >= 6 ? v + 1 : 0); const t = o.reduce((a, b) => a + b, 0); let r = Math.random() * t; for (let i = 0; i < o.length; i++) { r -= o[i]; if (r <= 0) return i; } return 0; };
        const ui = document.createElement('div'); ui.style.cssText = 'position:fixed;inset:0;z-index:9995;display:none;align-items:center;justify-content:center;background:rgba(2,6,23,.82);font:700 12px Inter,system-ui;color:#f1f5f9';
        const st = document.createElement('style'); st.textContent = '@keyframes eggshake{0%,100%{transform:rotate(0)}25%{transform:rotate(-14deg) scale(1.05)}75%{transform:rotate(14deg) scale(1.05)}}@keyframes pop{0%{transform:scale(.2);opacity:0}70%{transform:scale(1.15)}100%{transform:scale(1);opacity:1}}.hb{background:#1e293b;border:1px solid #475569;color:#f8fafc;border-radius:10px;padding:6px 10px;font:800 11px Inter,system-ui;cursor:pointer;margin:2px}.hb:disabled{opacity:.4}'; document.head.appendChild(st); document.body.appendChild(ui);
        let pw0, busy = false;
        const openUi = o => { ui.style.display = o ? 'flex' : 'none'; if (o) { pw0 = window.__timeWarp; window.__timeWarp = 0.0001; list(); } else if (pw0 === undefined) delete window.__timeWarp; else window.__timeWarp = pw0; };
        function list() {
          ui.innerHTML = `<div style="width:min(94vw,460px);max-height:88vh;overflow:auto;background:#0f172a;border:1px solid #475569;border-radius:16px;padding:14px"><div style="display:flex;justify-content:space-between;font-size:16px;font-weight:900"><span>🥚 NUGGET HEROES (${Object.keys(S.own).length}/${H.length})</span><button class=hb id=hx>✖</button></div>
          <div style="margin:8px 0">🪙 ${state.coins.toLocaleString()} • 🥚 Basic ×${S.eggs.basic} • 🌟 Golden ×${S.eggs.golden}</div>
          <div><button class=hb data-e="h:basic">Hatch Basic</button><button class=hb data-e="h:golden">Hatch Golden</button><button class=hb data-e="b:basic">Buy Basic 🪙${PRICE.basic}</button><button class=hb data-e="b:golden">Buy Golden 🪙${PRICE.golden}</button></div>
          <div style="font-size:10px;opacity:.7;margin:4px 0">Enemies drop eggs (bosses drop Golden). Duplicates level a hero up (max 5). Higher tiers hit much harder, run faster and regenerate health.</div>
          ${H.map(h => { const lv = S.own[h.id]; return `<div style="display:flex;gap:8px;align-items:center;margin:5px 0;padding:6px;border-radius:10px;background:#111c33;opacity:${lv ? 1 : .5}"><div style="width:26px;height:26px;border-radius:50%;flex:none;background:${h.col}"></div><div style="flex:1"><b style="color:${h.col}">${h.n}</b> <span style="opacity:.7">${h.r}${lv ? ' • Lv' + lv : ''}</span><div style="font-size:10px">⚡ ${h.ab}: ${lv ? h.d : '???'} (${h.cd}s)</div>${lv ? `<div style="font-size:10px;opacity:.75">Power ×${h.pow} • Speed +${h.spd}% • Regen ${h.reg}/s</div>` : ''}</div>${lv ? `<button class=hb data-e="q:${h.id}">${S.cur === h.id ? 'Equipped' : 'Equip'}</button>` : '🔒'}</div>`; }).join('')}
          ${S.cur ? '<button class=hb data-e="q:none">Unequip hero</button>' : ''}</div>`;
        }
        function equip(id) { S.cur = id === 'none' ? null : id; try { _asd(player, state.selectedSkinIdx, state.selectedDripIdx); } catch (e) {} paint(); sv(); list(); toast(S.cur ? '🦸 Equipped ' + cur().n + ' — press Q' : 'Hero unequipped'); }
        function hatch(kind) {
          if (busy) return; if (S.eggs[kind] <= 0) return toast('No ' + kind + ' eggs! Buy one or defeat enemies.'); busy = true; S.eggs[kind]--;
          const i = roll(kind); S.pity = i >= 6 ? 0 : S.pity + 1; const h = H[i], lv = S.own[h.id] || 0, isNew = !lv; if (lv < 5) S.own[h.id] = lv + 1; else state.coins += 400; sv();
          ui.innerHTML = `<div style="text-align:center"><div id=egg style="font-size:110px;animation:eggshake .3s infinite">${kind === 'golden' ? '🌟' : '🥚'}</div><div>Something is moving…</div></div>`;
          setTimeout(() => { const e = ui.querySelector('#egg'); if (e) { e.textContent = '💥'; e.style.animation = 'pop .4s'; } }, 2200);
          setTimeout(() => { ui.innerHTML = `<div style="text-align:center;animation:pop .5s;padding:24px;border-radius:18px;background:#0f172a;border:3px solid ${h.col};box-shadow:0 0 40px ${h.col};width:min(90vw,320px)"><div style="font-size:11px;letter-spacing:2px;color:${h.col}">${h.r}</div><div style="width:90px;height:90px;border-radius:50%;margin:10px auto;background:radial-gradient(circle at 35% 30%,#fff8,${h.col})"></div><div style="font-size:18px;font-weight:900">${h.n}</div><div style="margin:6px 0">${isNew ? '🎉 NEW HERO!' : lv < 5 ? '⬆ Duplicate → Level ' + (lv + 1) : '🪙 Max level → +400 coins'}</div><div style="font-size:11px">⚡ ${h.ab}: ${h.d}</div><button class=hb data-e="q:${h.id}" style="margin-top:10px">Equip</button><button class=hb data-e="back">Back</button></div>`; busy = false; }, 2900);
        }
        ui.addEventListener('click', e => { if (e.target.id === 'hx') return openUi(false); const b = e.target.closest('[data-e]'); if (!b || busy) return; const [k, v] = b.dataset.e.split(':');
          if (k === 'h') hatch(v); else if (k === 'q') equip(v); else if (k === 'back') list(); else if (k === 'b') { if (state.coins < PRICE[v]) return toast('Need 🪙 ' + PRICE[v]); state.coins -= PRICE[v]; S.eggs[v]++; sv(); try { updateHud(); } catch (x) {} list(); } });
        const anchor = document.querySelector('button[onclick="togglePocketNuggie()"]');
        if (anchor && anchor.parentNode) { const eb = document.createElement('button'); eb.className = 'drawer-item'; eb.textContent = '🥚 Heroes'; eb.onclick = () => openUi(true); anchor.parentNode.insertBefore(eb, anchor.nextSibling); anchor.parentNode.insertBefore(abBtn, anchor.nextSibling); }
        const _de2 = damageEnemy; damageEnemy = function (en) { const hp = en && en.hp, r = _de2.apply(this, arguments); try { if (en && hp > 0 && en.hp <= 0) { if (en.isBoss) { S.eggs.golden++; toast('🌟 Boss dropped a GOLDEN EGG!'); sv(); } else if (Math.random() < .07) { S.eggs.basic++; toast('🥚 An enemy dropped an egg!'); sv(); } } } catch (e) {} return r; };
        // ---- per frame ----
        let lastTxt = '';
        const API = {
          spd: () => { const h = cur(); return h ? 1 + h.spd / 100 : 1; },
          tick(dt) {
            const h = cur(), pos = player.root.position, now = performance.now(); if (sk.cd > 0) sk.cd = Math.max(0, sk.cd - dt);
            const txt = h ? (sk.cd > 0 ? '⏳ ' + Math.ceil(sk.cd) + 's' : (h.id === 's2' && !S.adminOk ? '🔐 Locked' : '⚡ Ready')) : '⚡ Ability'; if (txt !== lastTxt) { abBtn.textContent = txt; lastTxt = txt; }
            player.gunPivot.scale.setScalar(h ? .001 : 1);
            if (h) {
              if (h.reg) state.hp = Math.min(state.maxHp, state.hp + h.reg * dt);
              if (h.fx) { auraT -= dt; if (auraT <= 0) { auraT = h.fx; spawnSparks(pos.clone().add(new V3((Math.random() - .5) * 1.2, .3 + Math.random(), (Math.random() - .5) * 1.2)), h.id === 'myth' ? new T.Color().setHSL(Math.random(), 1, .6).getHex() : h.hex, 1, 1.5); } }
              if (h.id === 'myth') { player.bodyMat.emissive.setHSL((now / 5000) % 1, .9, .3); if (orb) orb.rotation.y += dt * 3; }
              if (h.id === 'lava') player.bodyMat.emissiveIntensity = .3 + Math.sin(now / 250) * .15;
            }
            if (ring) { ring.rotation.y += dt * (storm > 0 ? 7 : 2.2); ring.scale.setScalar(storm > 0 ? 1.3 : 1); }
            if (sk.g && sk.g.visible) { const t = now / 1000; sk.g.position.lerp(pos.clone().add(new V3(-1.1, 1.3 + Math.sin(t * 3) * .12, .8)), Math.min(1, 5 * dt));
              if (now < sk.until) { sideT -= dt; if (sideT <= 0) { sideT = .3; const near = alive(sk.g.position, 40).sort((a, b) => a.root.position.distanceTo(pos) - b.root.position.distanceTo(pos))[0]; if (near) spawnBullet(sk.g.position.clone(), near.root.position.clone().add(new V3(0, 1, 0)).sub(sk.g.position).normalize(), 60, 28 * pw(), 0xa855f7, .16); } } }
            for (let i = puddles.length - 1; i >= 0; i--) { const p = puddles[i]; p.t -= dt; alive(p.p, 6).forEach(e => { if (!e.__sy) e.__sy = { v: e.moveSpeed }; if (e.moveSpeed > 0.01) e.moveSpeed = 2; e.__syT = Math.max(e.__syT || 0, .2); }); if (p.t <= 0) { scene.remove(p.m); puddles.splice(i, 1); } else p.m.material.opacity = Math.min(.75, p.t * .4); }
            enemies.forEach(e => { if (e.__sy) { e.__syT -= dt; if (e.__syT <= 0) { e.moveSpeed = e.__sy.v; e.__sy = null; } } });
            if (dash) { pos.addScaledVector(dash.d, 7.5 * pw() / .18 * dt / Math.max(1, pw() * .5)); alive(pos, 2.4).forEach(e => { if (!dash.hit.has(e)) { dash.hit.add(e); damageEnemy(e, 110 * pw()); spawnSparks(e.root.position.clone().add(new V3(0, 1, 0)), 0xe5e7eb, 8); } }); dash.t -= dt; if (dash.t <= 0) dash = null; }
            for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i]; if (r.b.alive) r.last.copy(r.b.mesh.position); else { spawnShockwave(r.last, 0x22c55e, 8); alive(r.last, 9).forEach(e => damageEnemy(e, 170 * pw())); rockets.splice(i, 1); } }
            if (storm > 0) { storm -= dt; stormT -= dt; if (stormT <= 0) { stormT = .25; alive(pos, 6.5).forEach(e => damageEnemy(e, 45 * pw())); state.hp = Math.min(state.maxHp, state.hp + 3); spawnSparks(pos.clone().add(new V3(0, 1, 0)), 0x38bdf8, 3, 6); } }
            for (let i = mines.length - 1; i >= 0; i--) { const m = mines[i]; m.t += dt; if ((m.t > 1 && alive(m.p, 3.2).length) || m.t > 25) { if (m.t <= 25) { spawnShockwave(m.p, 0xfde047, 7); alive(m.p, 6).forEach(e => damageEnemy(e, 200 * pw())); } scene.remove(m.m); mines.splice(i, 1); } }
            if (rainQ.n > 0) { rainQ.t -= dt; if (rainQ.t <= 0) { rainQ.t = rainQ.gap; rainQ.n--; const es = alive(pos, 45), p = es.length ? es[Math.floor(Math.random() * es.length)].root.position.clone() : pos.clone().add(new V3((Math.random() - .5) * 20, 0, (Math.random() - .5) * 20)); const m = new T.Mesh(__bg(.5), __bm(rainQ.col)); m.scale.setScalar(1.6); scene.add(m); drops.push({ m, p, s: p.clone().add(new V3(5, 28, 5)), t: .45, dmg: rainQ.dmg, r: rainQ.r, col: rainQ.col }); } }
            for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t -= dt; d.m.position.lerpVectors(d.p, d.s, Math.max(0, d.t / .45)); if (d.t <= 0) { spawnShockwave(d.p, d.col, d.r + 2); alive(d.p, d.r).forEach(e => damageEnemy(e, d.dmg)); scene.remove(d.m); drops.splice(i, 1); } }
            for (let i = links.length - 1; i >= 0; i--) { links[i].t -= dt; if (links[i].t <= 0) { scene.remove(links[i].m); links[i].m.geometry.dispose(); links.splice(i, 1); } }
            if (hole) { hole.t -= dt; hole.tick -= dt; hole.r.rotation.z += dt * 6; alive(hole.p, 16).forEach(e => { const d = hole.p.clone().sub(e.root.position).setY(0); if (d.length() > 1) e.root.position.addScaledVector(d.normalize(), 9 * dt); });
              if (hole.tick <= 0) { hole.tick = .5; alive(hole.p, 5).forEach(e => damageEnemy(e, 40 * pw())); spawnSparks(hole.p.clone().add(new V3(0, 1.5, 0)), 0xa855f7, 4, 5); } if (hole.t <= 0) { scene.remove(hole.m, hole.r); hole = null; } }
          }
        };
        window.__HERO = API; if (S.cur) { try { paint(); } catch (e) {} } return API;
      })();

      // ======================= NEW ENEMY TYPES =======================
      const NG_FOES = (() => {
        const T = THREE, V3 = T.Vector3;
        const TYPES = {
          bomber: { n: 'Kamikaze Nuggie', w: 3, body: 0xf97316 }, medic: { n: 'Medic Nuggie', w: 2, body: 0xf1f5f9 }, shield: { n: 'Riot Nuggie', w: 3, body: 0x64748b },
          summoner: { n: 'Summoner Nuggie', w: 2, body: 0x6d28d9 }, ghost: { n: 'Phantom Nuggie', w: 2, body: 0xe2e8f0 }, splitter: { n: 'Blob Nuggie', w: 2, body: 0x84cc16 },
          mortar: { n: 'Mortar Nuggie', w: 2, body: 0x78716c }, berserker: { n: 'Berserker Nuggie', w: 2, body: 0xb91c1c }
        };
        Object.assign(ENEMY_ARCHETYPES, {
          bomber: { skin: 4, hp: 90, speed: 11.5, fireRate: 999, damage: 0, color: 0xf97316, scale: .9 },
          medic: { skin: 5, hp: 160, speed: 5.2, fireRate: 2.4, damage: 6, color: 0x4ade80, scale: 1 },
          shield: { skin: 3, hp: 380, speed: 4.3, fireRate: 2.2, damage: 11, color: 0x94a3b8, scale: 1.15 },
          summoner: { skin: 6, hp: 230, speed: 3.8, fireRate: 2.6, damage: 9, color: 0xa78bfa, scale: 1.05 },
          ghost: { skin: 2, hp: 140, speed: 8.2, fireRate: 1.6, damage: 9, color: 0xe2e8f0, scale: 1 },
          splitter: { skin: 5, hp: 340, speed: 4, fireRate: 2, damage: 8, color: 0x84cc16, scale: 1.3 },
          mortar: { skin: 8, hp: 210, speed: 2.2, fireRate: 999, damage: 0, color: 0xf59e0b, scale: 1.1 },
          berserker: { skin: 9, hp: 460, speed: 5.2, fireRate: 999, damage: 0, color: 0xef4444, scale: 1.2 }
        });
        const M = (c, m, r, e, ei) => new T.MeshStandardMaterial({ color: c, metalness: m === undefined ? .2 : m, roughness: r === undefined ? .5 : r, emissive: e || 0, emissiveIntensity: e ? (ei || .8) : 0 });
        const B = (w, h, d, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
        const Cy = (r1, r2, h, mat, x, y, z) => { const m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, 10), mat); m.position.set(x, y, z); return m; };
        const Sp = (r, mat, x, y, z) => { const m = new T.Mesh(new T.SphereGeometry(r, 12, 10), mat); m.position.set(x, y, z); return m; };
        const Co = (r, h, mat, x, y, z) => { const m = new T.Mesh(new T.ConeGeometry(r, h, 8), mat); m.position.set(x, y, z); return m; };
        const pick = () => { const ks = Object.keys(TYPES), t = ks.reduce((a, k) => a + TYPES[k].w, 0); let r = Math.random() * t; for (const k of ks) { r -= TYPES[k].w; if (r <= 0) return k; } return ks[0]; };
        const GEAR = {
          bomber(en, v) { const red = M(0xdc2626, .1, .5); [-.2, 0, .2].forEach(x => v.add(Cy(.07, .07, .5, red, x, 1.05, .56))); en.__fuse = Sp(.08, M(0xfde047, 0, .3, 0xffaa00, 1.5), 0, 1.45, .56); v.add(en.__fuse, B(.6, .05, .05, M(0x111111), 0, 1.12, .6)); },
          medic(en, v) { const r = M(0xdc2626, 0, .4); v.add(B(.28, .08, .04, r, 0, 1.08, .56), B(.08, .28, .04, r, 0, 1.08, .56)); const h = new T.Mesh(new T.TorusGeometry(.3, .04, 8, 20), M(0x4ade80, 0, .3, 0x22c55e, 1)); h.rotation.x = 1.57; h.position.y = 2.2; v.add(h); },
          shield(en, v) { const s = B(1.15, 1.5, .14, M(0x94a3b8, .8, .25), 0, 1.1, .9); v.add(s, B(.3, .3, .06, M(0xfacc15, .9, .2), 0, 1.2, .98)); const hl = new T.Mesh(new T.SphereGeometry(.62, 14, 8, 0, 6.283, 0, 1.4), M(0x475569, .8, .3)); hl.position.y = 1.62; hl.scale.set(1.08, .9, .9); v.add(hl); },
          summoner(en, v) { v.add(Co(.45, .8, M(0x2e1065), 0, 2.35, 0), Cy(.7, .7, .05, M(0x2e1065), 0, 1.98, 0)); en.__orb = Sp(.2, M(0xa855f7, .2, .1, 0x9333ea, 1.2), .75, 1.4, .3); v.add(en.__orb); },
          ghost(en, v) { const t = Co(.45, .9, new T.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: .4 }), 0, .35, 0); t.rotation.x = Math.PI; v.add(t); },
          splitter(en, v) { const g = M(0xa3e635, .05, .2); [[.35, 1.9, .2, .22], [-.4, 1.75, -.1, .18], [.05, 1.95, -.3, .16]].forEach(a => v.add(Sp(a[3], g, a[0], a[1], a[2]))); },
          mortar(en, v) { const c = Cy(.18, .24, 1.1, M(0x1f2937, .7, .35), 0, 1.7, -.5); c.rotation.x = -.6; v.add(c, Cy(.2, .2, .08, M(0xf59e0b, .5, .3, 0xf59e0b, .6), 0, 2.15, -.78)); },
          berserker(en, v) { const h = M(0xf5f5f4, .1, .5); [-1, 1].forEach(s => { const c = Co(.12, .55, h, s * .42, 2.1, 0); c.rotation.z = -s * .45; v.add(c); const sp = Co(.1, .4, M(0x7f1d1d), s * .75, 1.35, 0); sp.rotation.z = -s * 1.2; v.add(sp); }); }
        };
        function decorate(en, k) {
          const t = TYPES[k], bm = en.bodyMat; en.name = t.n; en.__ft = k; en.__t = Math.random() * 3;
          bm.map = null; bm.color.setHex(t.body); bm.roughness = .55; bm.needsUpdate = true;
          try { GEAR[k](en, en.visual); } catch (e) {}
          if (k === 'bomber' || k === 'berserker' || k === 'mortar') en.shootCd = 1e9;
          if (k === 'shield') en.__dr = .5; if (k === 'splitter') en.__split = 1;
          if (k === 'ghost') { bm.transparent = true; bm.opacity = .45; }
          if (k === 'berserker') { bm.emissive.setHex(0x450a0a); bm.emissiveIntensity = .4; }
        }
        let bypass = false;
        const STD = [undefined, 'raider', 'scout', 'sniper', 'pyro', 'frost', 'shock'];
        const _se = spawnEnemy;
        spawnEnemy = function (x, z, name, isBoss, bossTitle, arch) {
          let a = arch; if (!bypass && !isBoss && STD.includes(a) && Math.random() < .3) a = pick();
          const n0 = enemies.length, r = _se.call(this, x, z, name, isBoss, bossTitle, a);
          if (a && TYPES[a] && enemies.length > n0) { try { decorate(enemies[enemies.length - 1], a); } catch (e) {} }
          return r;
        };
        function mini(x, z, nm, hp, sc, col) {
          bypass = true; const n0 = enemies.length; try { spawnEnemy(x, z, nm, false, '', 'scout'); } finally { bypass = false; }
          if (enemies.length > n0) { const m = enemies[enemies.length - 1]; m.root.scale.multiplyScalar(sc); m.hp = m.maxHp = hp; m.name = nm; m.__lblText = nm; m.bodyMat.map = null; m.bodyMat.color.setHex(col); m.bodyMat.needsUpdate = true; }
        }
        const _dd = damageEnemy;
        damageEnemy = function (en, amount) {
          if (en && en.__dr) amount *= en.__dr; const hp0 = en && en.hp; const r = _dd.call(this, en, amount);
          try { if (en && hp0 > 0 && en.hp <= 0 && en.__split && !en.__sd) { en.__sd = 1; const p = en.root.position; for (let i = 0; i < 3; i++) { const a = i * 2.1; mini(p.x + Math.cos(a) * 2, p.z + Math.sin(a) * 2, 'Blobling', 60, .6, 0x84cc16); } toast('🟢 The Blob split into 3!'); } } catch (e) {}
          return r;
        };
        const toast = m => { try { showToast(m); } catch (e) {} };
        const LC = new Map(), ANAME = { raider: 'Raider', scout: 'Scout', sniper: 'Sniper', pyro: 'Pyro', frost: 'Frost', shock: 'Shock', juggernaut: 'Juggernaut' };
        function labelMat(txt, col) {
          const key = txt + col; let m = LC.get(key); if (m) return m;
          const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); let fs = 30; x.font = '800 ' + fs + 'px Inter,system-ui,sans-serif';
          while (x.measureText(txt).width > 236 && fs > 12) { fs -= 2; x.font = '800 ' + fs + 'px Inter,system-ui,sans-serif'; }
          x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 7; x.lineJoin = 'round'; x.strokeStyle = 'rgba(0,0,0,.85)'; x.strokeText(txt, 128, 34); x.fillStyle = col; x.fillText(txt, 128, 34);
          m = new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }); LC.set(key, m); return m;
        }
        function lbl(en) {
          const k = en.__ft, A = ENEMY_ARCHETYPES[en.archetype];
          const txt = en.__lblText || (k && TYPES[k] && TYPES[k].n) || ((en.__custom || en.isBoss) ? en.name : null) || ANAME[en.archetype] || en.name || 'Enemy';
          const col = k && TYPES[k] ? TYPES[k].body : en.isBoss ? 0xfacc15 : (A && A.color) || 0xffffff;
          const sp = new T.Sprite(labelMat(txt, new T.Color(col).lerp(new T.Color(1, 1, 1), .4).getStyle())), sc = en.root.scale.x || 1;
          sp.scale.set(2.8 / sc, .7 / sc, 1); sp.position.y = (en.hb ? en.hb.position.y : 2.6) + .55; sp.renderOrder = 5; en.root.add(sp); en.__lbl = sp;
        }
        const mortars = [];
        const hurt = (n, msg) => { state.hp = Math.max(1, state.hp - n); state.screenShake = .4; if (msg) toast(msg); try { updateHud(); } catch (e) {} };
        return {
          tick(dt) {
            const P = player.root.position;
            for (let i = 0, n = enemies.length; i < n; i++) {
              const en = enemies[i]; if (!en.root) continue; if (!en.__lbl) { try { lbl(en); } catch (e) { en.__lbl = { visible: false }; } } if (en.hp <= 0) { en.__lbl.visible = false; continue; } const d = en.root.position.distanceTo(P); en.__lbl.visible = d < 55; if (!en.__ft) continue; const k = en.__ft; en.__t += dt;
              if (k === 'bomber' || k === 'berserker') { if (d < 14 && d > 1.6) { const dir = new V3(P.x - en.root.position.x, 0, P.z - en.root.position.z).normalize(); en.root.position.addScaledVector(dir, (en.moveSpeed > .01 ? en.moveSpeed : 3) * (k === 'bomber' ? .8 : .6) * dt); en.root.position.y = getTerrainHeight(en.root.position.x, en.root.position.z); } }
              if (k === 'bomber') { if (en.__fuse) en.__fuse.scale.setScalar(1 + Math.sin(en.__t * 30) * .4); if (d < 3.4) { hurt(22, '💥 A Kamikaze blew up on you!'); spawnShockwave(en.root.position, 0xf97316, 7); damageEnemy(en, 99999); } }
              else if (k === 'berserker') { if (!en.__rage && en.hp < en.maxHp * .5) { en.__rage = 1; en.moveSpeed = Math.max(en.moveSpeed, 3) * 1.8; en.bodyMat.emissiveIntensity = 1.1; toast('😡 A Berserker is ENRAGED!'); } en.__m = (en.__m || 0) - dt; if (d < 2.8 && en.__m <= 0) { en.__m = .8; hurt(en.__rage ? 16 : 10); } }
              else if (k === 'medic') { en.__c = (en.__c === undefined ? 1 : en.__c) - dt; if (en.__c <= 0) { en.__c = 1; for (let j = 0; j < n; j++) { const a = enemies[j]; if (a !== en && a.hp > 0 && a.hp < a.maxHp && !a.isBoss && a.root && a.root.position.distanceTo(en.root.position) < 14) { a.hp = Math.min(a.maxHp, a.hp + 30); updateHealthBar(a.hb, a.hp / a.maxHp); spawnSparks(a.root.position.clone().add(new V3(0, 1.4, 0)), 0x4ade80, 2, 2); } } } }
              else if (k === 'summoner') { if (en.__orb) en.__orb.position.y = 1.4 + Math.sin(en.__t * 3) * .15; en.__c = (en.__c === undefined ? 4 : en.__c) - dt; if (en.__c <= 0 && d < 60) { en.__c = 9; if (enemies.length < 60) { const p = en.root.position; mini(p.x + 2, p.z, 'Imp', 60, .6, 0x7c3aed); mini(p.x - 2, p.z, 'Imp', 60, .6, 0x7c3aed); spawnSparks(p.clone().add(new V3(0, 1.5, 0)), 0xa855f7, 10, 6); } } }
              else if (k === 'ghost') { en.__c = (en.__c === undefined ? 3 : en.__c) - dt; if (en.__c <= 0 && d > 8 && d < 55) { en.__c = 4; spawnSparks(en.root.position.clone().add(new V3(0, 1, 0)), 0xe2e8f0, 8, 5); const a = Math.random() * 6.283; en.root.position.set(P.x + Math.cos(a) * 9, 0, P.z + Math.sin(a) * 9); en.root.position.y = getTerrainHeight(en.root.position.x, en.root.position.z); spawnSparks(en.root.position.clone().add(new V3(0, 1, 0)), 0xe2e8f0, 8, 5); } }
              else if (k === 'mortar') { en.__c = (en.__c === undefined ? 3 : en.__c) - dt; if (en.__c <= 0 && d > 12 && d < 62) { en.__c = 5; const p = P.clone(), ring = new T.Mesh(new T.RingGeometry(.6, 1, 28), new T.MeshBasicMaterial({ color: 0xff3b1f, transparent: true, opacity: .6, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -1.57; ring.position.set(p.x, getTerrainHeight(p.x, p.z) + .2, p.z); ring.scale.setScalar(5); scene.add(ring); mortars.push({ ring, p, t: 0 }); } }
            }
            for (let i = mortars.length - 1; i >= 0; i--) { const m = mortars[i]; m.t += dt; m.ring.material.opacity = .4 + .3 * Math.sin(m.t * 14); if (m.t >= 1.4) { if (P.distanceTo(m.p) < 5.2) hurt(18, '🎯 Mortar shell hit — keep moving!'); spawnShockwave(m.p, 0xf59e0b, 6); scene.remove(m.ring); m.ring.geometry.dispose(); m.ring.material.dispose(); mortars.splice(i, 1); } }
          }
        };
      })();
      window.__FOES = NG_FOES;

      const hubLabelProjection = new THREE.Vector3();
      function projectHubLabel(x, y, z) {
        hubLabelProjection.set(x, y, z).project(camera);
        return hubLabelProjection.z < 1;
      }

      function animate(now) {
        requestAnimationFrame(animate);
        if (sectorLoading || window.__studioIntroActive || window.__gameMenuOpen) { clock.getDelta(); return; }
        const rawDt = window.__apOpen ? (clock.getDelta(), 0) : Math.min(clock.getDelta(), 0.05);
        if (window.__timeWarpT > 0) { window.__timeWarpT -= rawDt; if (window.__timeWarpT <= 0) window.__timeWarp = 1; }
        if (window.__hitstopT > 0) window.__hitstopT = Math.max(0, window.__hitstopT - rawDt);
        const dt = rawDt * (window.__timeWarp || 1) * (window.__hitstopT > 0 ? 0.045 : 1);
        const t = clock.getElapsedTime();
        if (window.__MINIGAME_TICK) window.__MINIGAME_TICK(now);
        try { window.__PERF && __PERF.tick(); } catch (e) {}
        try { window.__ENH && __ENH.tick(rawDt); } catch (e) {}
        try { window.__HERO && __HERO.tick(dt); } catch (e) {}
        try { window.__FOES && __FOES.tick(dt); } catch (e) {}
        cfTick();
        if (window.META && META.replayActive()) { META.replayTick(rawDt * (window.__ENH ? __ENH.rs() : 1)); return; }
        AP_tick(dt, t);
        try { META.update(dt, t, rawDt); } catch (e) {}
        try { window.NUGGIE_STORY && NUGGIE_STORY.onTick(dt, t); } catch (e) {}

        if (isFiring) {
          fireCooldown -= dt;
          if (fireCooldown <= 0) {
            window.fireAction();
            fireCooldown = state.weaponMode === 'melee'
              ? MELEE_MODELS[state.selectedMeleeIdx].cooldown
              : (state.vehicleType === 'boat' ? boatRate() : GUN_MODELS[state.selectedGunIdx].rate);
          }
        }
        if (fireFaceHoldTimer > 0) fireFaceHoldTimer = Math.max(0, fireFaceHoldTimer - dt);
        updateTargetLockRing(dt, t);
        if (!isFiring && window.CTRL && CTRL.autoFire && !isAnyOverlayOpen() && ![2, 3, 4, 6].includes(state.sector)) {
          autoFireCd -= dt;
          if (autoFireCd <= 0) {
            const maxR = state.weaponMode === 'melee' && state.vehicleType === 'none' ? 7 : 62;
            if (lockedEnemyRef && lockedEnemyRef.root.position.distanceTo(player.root.position) <= maxR) {
              window.fireAction();
              autoFireCd = state.weaponMode === 'melee'
                ? MELEE_MODELS[state.selectedMeleeIdx].cooldown
                : (state.vehicleType === 'boat' ? boatRate() : GUN_MODELS[state.selectedGunIdx].rate);
            } else {
              autoFireCd = 0.08;
            }
          }
        }

        // Handle Gun Reload Timer & Sword Cooldown
        if (state.reloadingTimer > 0) {
          state.reloadingTimer = Math.max(0, state.reloadingTimer - dt);
          if (state.reloadingTimer === 0) {
            const gun = GUN_MODELS[state.selectedGunIdx];
            state.maxAmmo = Math.round(gun.magSize * UPG.mag());
            state.ammo = state.maxAmmo;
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
          player.airJumps = 1 + UPG.extraJumps();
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
        try { const pd = META.pad(); if (pd) { moveX += pd.x; moveY += pd.y; camYaw -= pd.rx * 2.3 * dt; camPitch = Math.max(0.08, Math.min(1.28, camPitch + pd.ry * 1.7 * dt)); } } catch (e) {}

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

            // ===== DRIFT CHARGE & MINI-TURBO (hold SHIFT / SPACE while steering) =====
            try {
              const driftHeld = (keys['shift'] || keys[' '] || touchSprintHeld) && Math.abs(steer) > 0.25 && racingState.kartSpeed > 10;
              if (driftHeld) {
                racingState.driftCharge = Math.min(1, (racingState.driftCharge || 0) + dt * (0.5 + Math.abs(steer) * 0.45));
                racingState.driftDir = steer > 0 ? 1 : -1;
                player.root.rotation.y += racingState.driftDir * 0.85 * dt;
                racingState.kartSpeed = Math.max(6, racingState.kartSpeed - 9 * dt);
                if (Math.random() < 0.6) {
                  const dcol = racingState.driftCharge > 0.66 ? 0xff7a00 : racingState.driftCharge > 0.33 ? 0x22d3ee : 0x60a5fa;
                  spawnSparks(player.root.position.clone().add(new THREE.Vector3(0, 0.25, 0)), dcol, 2, 2.4);
                }
              } else if ((racingState.driftCharge || 0) > 0.1) {
                const dch = racingState.driftCharge || 0;
                const dcol = dch > 0.66 ? 0xff7a00 : dch > 0.33 ? 0x22d3ee : 0x60a5fa;
                racingState.boostTimer = Math.max(racingState.boostTimer, 0.45 + dch * 1.7);
                fxLightPulse(player.root.position, dcol, 8, 22, 0.45);
                spawnSparks(player.root.position.clone().add(new THREE.Vector3(0, 0.4, 0)), dcol, 16, 6);
                if (dch > 0.33) showToast(dch > 0.66 ? '🔥 SUPER MINI-TURBO BOOST!' : '⚡ MINI-TURBO BOOST!');
                racingState.driftCharge = 0;
              } else { racingState.driftCharge = 0; }
            } catch (e) {}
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
          player.velY -= 34 * (window.META ? META.gravity() : 1) * dt;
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
                try { window.NUGGIE_STORY && NUGGIE_STORY.onSectorClear(2, { rank: racingState.rank }); } catch (e) {}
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
              const _gap = (racingState.progressScore || 0) - (rv.progressScore || 0);
              const _rubber = _gap > 300 ? 1.15 : _gap > 110 ? 1.07 : _gap < -340 ? 0.87 : _gap < -130 ? 0.94 : 1;
              rv.root.position.addScaledVector(toWp, rv.baseSpeed * _rubber * dt);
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

          // ===== LIVE MINIMAP, WRONG-WAY DETECTOR & SPEED STREAK FX =====
          try {
            if (!window.__mmCv) {
              const mm = document.createElement('canvas');
              mm.id = 'race-minimap'; mm.width = 150; mm.height = 118;
              mm.style.cssText = 'position:fixed;right:14px;bottom:88px;width:150px;height:118px;border-radius:12px;border:1px solid rgba(56,189,248,.5);background:rgba(2,6,23,.55);z-index:9998;pointer-events:none;box-shadow:0 0 18px rgba(56,189,248,.25)';
              document.body.appendChild(mm);
              window.__mmCv = mm;
            }
            window.__mmCv.style.display = 'block';
            const cx = window.__mmCv.getContext('2d');
            cx.clearRect(0, 0, 150, 118);
            cx.save(); cx.translate(75, 59); cx.scale(0.72, 0.72);
            cx.strokeStyle = 'rgba(56,189,248,.85)'; cx.lineWidth = 3; cx.beginPath();
            racingState.waypoints.forEach((wp, i) => { const X = wp.x, Y = wp.z; if (i) cx.lineTo(X, Y); else cx.moveTo(X, Y); });
            cx.closePath(); cx.stroke();
            const twp = racingState.waypoints[racingState.nextWpIdx];
            cx.fillStyle = 'rgba(250,204,21,.95)'; cx.beginPath(); cx.arc(twp.x, twp.z, 5, 0, 7); cx.fill();
            racingState.rivals.forEach(rv => { cx.fillStyle = '#f472b6'; cx.beginPath(); cx.arc(rv.root.position.x, rv.root.position.z, 4, 0, 7); cx.fill(); });
            cx.fillStyle = '#38bdf8'; cx.beginPath(); cx.arc(player.root.position.x, player.root.position.z, 5.4, 0, 7); cx.fill();
            cx.restore();

            const toWp2 = racingState.waypoints[racingState.nextWpIdx].clone().sub(player.root.position); toWp2.y = 0;
            const fwd2 = new THREE.Vector3(Math.sin(player.root.rotation.y), 0, Math.cos(player.root.rotation.y));
            const wrongWay = toWp2.length() > 12 && fwd2.dot(toWp2.normalize()) < -0.35 && racingState.kartSpeed > 8;
            window.__wrongT = wrongWay ? (window.__wrongT || 0) + dt : 0;
            if (window.__wrongT > 0.8 && window.__wrongT - dt <= 0.8) showToast('⚠️ WRONG WAY! Turn around!');

            state.boostLine = racingState.boostTimer > 0 ? Math.min(1, (state.boostLine || 0) + dt * 3) : Math.max(0, (state.boostLine || 0) - dt * 3);
            if (!window.__streakEl) {
              const el = document.createElement('div');
              el.id = 'speed-streaks';
              el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9996;opacity:0;transition:opacity .18s;background:radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 36%, rgba(56,189,248,.17) 78%, rgba(56,189,248,.04) 100%)';
              document.body.appendChild(el);
              window.__streakEl = el;
            }
            window.__streakEl.style.opacity = state.boostLine.toFixed(2);
          } catch (e) {}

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
        if (state.vehicleType === 'tank' || state.vehicleType === 'mech') {
          vehicleHudRefresh = (vehicleHudRefresh || 0) + dt;
          if (vehicleHudRefresh > 0.2) { vehicleHudRefresh = 0; updateHud(); }
        }
        if (state.vehicleType === 'boat') {
          boatHudRefresh = (boatHudRefresh || 0) + dt;
          if (boatHudRefresh > 0.2) { boatHudRefresh = 0; updateHud(); }
        }
        if (tankAbilityCooldown > 0) tankAbilityCooldown = Math.max(0, tankAbilityCooldown - dt);
        if (mechFlightCooldown > 0) mechFlightCooldown = Math.max(0, mechFlightCooldown - dt);
        if (state.vehicleType === 'mech' && state.mechFlying) {
          mechJetTrailTimer -= dt;
          if (mechJetTrailTimer <= 0) {
            mechJetTrailTimer = 0.075;
            const back = new THREE.Vector3(-Math.sin(player.root.rotation.y),0,-Math.cos(player.root.rotation.y));
            [-0.48,0.48].forEach(side=>{
              const jet = player.root.position.clone().add(new THREE.Vector3(0,2.6,0)).add(new THREE.Vector3(Math.cos(player.root.rotation.y)*side,0,0)).addScaledVector(back,1.5);
              spawnDust(jet, Math.random()<0.62?0xff8a24:0xffd6a0, 2);
              if (Math.random()<0.55) spawnDust(jet.clone().add(new THREE.Vector3(0,-0.35,0)),0x94a3b8,2);
            });
          }
        }
        if (boatAbilityCooldown > 0) {
          boatAbilityCooldown = Math.max(0, boatAbilityCooldown - dt);
          if (boatAbilityCooldown === 0) updateHud();
        }
        if (boatBoostTimer > 0) boatBoostTimer = Math.max(0, boatBoostTimer - dt);
        const groundY = getTerrainHeight(player.root.position.x, player.root.position.z);
        const inWater = state.sector === 0 && groundY < -0.25;

        let baseSpeed = state.vehicleType === 'mech'
          ? MECH_MODELS[state.selectedMechIdx].speed
          : state.vehicleType === 'tank'
          ? TANK_MODELS[state.selectedTankIdx].speed
          : state.vehicleType === 'boat'
          ? (inWater ? BOAT_MODELS[state.selectedBoatIdx].speed * 1.65 * (boatBoostTimer > 0 ? 2.15 : 1) : 1.5)
          : (inWater ? 8.2 : 13.8) * (window.__ENH ? window.__ENH.speedMul() : 1);
        baseSpeed *= UPG.speed();
        if (SC.on) baseSpeed *= 0.4;
        else if (state.vehicleType === 'none' && (keys['shift'] || touchSprintHeld)) baseSpeed *= 1.32;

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
          } else if (state.vehicleType === 'none' && (isFiring || fireFaceHoldTimer > 0)) {
            // Keep facing target / crosshair while strafing or backing up during combat!
            player.root.rotation.y = lastFireAimYaw;
          } else {
            player.root.rotation.y = worldAngle;
          }

          // Articulated Chibi Run & Mid-Air Jump Pose
          if (player.onGround && state.vehicleType === 'none') {
            player.leftLeg.position.z = 0.05 + Math.sin(t * 16) * 0.24;
            player.rightLeg.position.z = 0.05 - Math.sin(t * 16) * 0.24;
            player.armL.position.z = 0.1 - Math.sin(t * 16) * 0.18;
            player.visual.position.y = Math.abs(Math.sin(t * 16)) * 0.14;

            dustTimer += dt;
            if (dustTimer > 0.18) {
              dustTimer = 0;
              spawnDust(player.root.position, 0xe2e8f0, 2);
            }
          } else if (state.vehicleType === 'none') {
            // Dynamic airborne stride pose while jumping and moving simultaneously
            player.leftLeg.position.z = 0.22;
            player.rightLeg.position.z = -0.14;
            player.armL.position.z = 0.24;
          }
        } else if (player.onGround && state.vehicleType === 'none') {
          player.leftLeg.position.z = 0.05;
          player.rightLeg.position.z = 0.05;
          player.visual.position.y = Math.sin(t * 3.5) * 0.05;
        }

        // Preserve momentum and allow responsive mid-air steering
        const accelRate = state.vehicleType === 'boat' ? 4.5 : state.vehicleType === 'tank' ? 13 : state.vehicleType === 'mech' ? 16 : player.onGround ? 22 : 12;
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
        const maxSide = state.sector === 0 ? 420 : state.sector === 4 ? 38 : state.sector === 6 ? 140
          : state.sector === 9 ? 108 : state.sector === 10 ? 26 : state.sector === 11 ? 34 : 72;
        const minZ = state.sector === 0 ? -920 : state.sector === 10 ? -140
          : state.sector === 9 ? -108 : state.sector === 11 ? -34 : -maxSide;
        const maxZ = state.sector === 0 ? 268 : state.sector === 9 ? 108 : state.sector === 10 ? 40 : maxSide;
        player.root.position.x = Math.max(-maxSide, Math.min(maxSide, player.root.position.x));
        player.root.position.z = Math.max(minZ, Math.min(maxZ, player.root.position.z));

        // Vertical / Terrain / Sky Parkour / Boat Buoyancy / Mech Hover Physics
        if (state.sector === 6 && parkourState.active) {
          parkourState.platforms.forEach(pl => {
            if (pl.falling) {
              pl.fallT = (pl.fallT || 0) + dt;
              pl.mesh.position.y -= dt * (1.4 + pl.fallT * 5.5);
              pl.mesh.rotation.z += dt * 1.1;
              if (pl.fallT > 2.2) { pl.falling = false; pl.fallT = 0; pl.mesh.position.y = pl.y - 0.7; pl.mesh.rotation.z = 0; }
            }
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
              parkourState.trophyTaken = true;
              try {
                const rt = parkourState.runTime || 0;
                if (!parkourState.pb || rt < parkourState.pb) {
                  parkourState.pb = rt;
                  localStorage.setItem('nuggiesParkourPB', rt.toFixed(2));
                  showToast(`🏅 NEW SPEEDRUN PB: ${rt.toFixed(2)}s!`);
                } else {
                  showToast(`⏱️ Run: ${rt.toFixed(2)}s (PB ${parkourState.pb.toFixed(2)}s)`);
                }
              } catch (e) {}
              state.coins += 5000;
              spawnShockwave(parkourState.trophy.position, 0xfacc15, 12);
              updateHud();
              showToast('🏆 SKY PARKOUR SUMMIT CONQUERED! (+5,000 Coins!)');
              try { window.NUGGIE_STORY && NUGGIE_STORY.onSectorClear(6, { time: parkourState.runTime || 999 }); } catch (e) {}
            }
          }

          // Wind tunnel updraft lift
          try {
            (parkourState.updrafts || []).forEach(ud => {
              if (Math.hypot(player.root.position.x - ud.x, player.root.position.z - ud.z) < ud.r &&
                  player.root.position.y < ud.top && player.root.position.y > ud.top - 18) {
                player.velY = Math.min(player.velY + 52 * dt, 18);
                if (Math.random() < 0.35) spawnDust(player.root.position.clone().add(new THREE.Vector3(0, 0.4, 0)), 0x67e8f9, 1);
              }
            });
            (parkourState.beacons || []).forEach(b => { b.material.opacity = 0.12 + Math.sin(t * 2.4) * 0.06; });
            if (!parkourState.trophyTaken) parkourState.runTime = (parkourState.runTime || 0) + dt;
            window.__pTimer = (window.__pTimer || 0) - dt;
            if (window.__pTimer <= 0) { window.__pTimer = 0.3; updateHud(); }
          } catch (e) {}

          player.velY -= 32 * (window.META ? META.gravity() : 1) * dt;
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
              if (pl.crumble && !pl.falling && (pl.crumbleT || 0) <= 0) {
                pl.crumbleT = 0.55;
                showToast('🪨 CRUMBLING PLATFORM — MOVE!');
              }
              if ((pl.crumbleT || 0) > 0) {
                pl.crumbleT -= dt;
                if (pl.crumbleT <= 0 && pl.crumble) pl.falling = true;
              }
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
        } else if (state.sector === 10 && trainState.active) {
          // Sky Train: stand on swaying carriages, fall if you miss
          player.velY -= 34 * (window.META ? META.gravity() : 1) * dt;
          player.root.position.y += player.velY * dt;
          player.onGround = false;
          let support = null;
          for (let ci = 0; ci < trainState.cars.length; ci++) {
            const c = trainState.cars[ci];
            if (c.detached && c.top < 12) continue;
            if (Math.abs(player.root.position.x - c.x) < c.halfW + 0.5 &&
                Math.abs(player.root.position.z - c.z) < c.halfD + 0.5 &&
                player.velY <= 0.2 && player.root.position.y >= c.top - 1.3 && player.root.position.y <= c.top + 1.8) { support = c; break; }
          }
          if (support) {
            player.root.position.y = support.top;
            player.velY = 0;
            player.onGround = true;
            player.root.position.x += support.dx || 0;
            trainState.onCar = support;
          } else trainState.onCar = null;
          if (player.root.position.y < 6) {
            const c = trainState.cars[3] || trainState.cars[0];
            if (c) { player.root.position.set(c.x, c.top + 0.2, c.z); player.velY = 0; }
            state.hp = Math.max(1, state.hp - 28);
            state.screenShake = 0.5;
            showToast('🚃 You fell off the train! −28 HP');
            updateHud();
          }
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
          player.velY -= 34 * (window.META ? META.gravity() : 1) * dt;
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
            // ===== WAVE INTERMISSION COUNTDOWN & TURRET LEVEL 1-3 UPGRADES =====
            try {
              const alive = enemies.filter(e => e.hp > 0).length;
              if (alive === 0) hubDefenseState.interT = Math.min(6, (hubDefenseState.interT || 0) + dt);
              else hubDefenseState.interT = 0;
              if (!window.__interEl) {
                const el = document.createElement('div');
                el.style.cssText = 'position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:9997;padding:8px 16px;border-radius:12px;background:rgba(2,6,23,.72);border:1px solid rgba(239,68,68,.5);color:#fca5a5;font:600 13px system-ui;opacity:0;transition:opacity .2s;pointer-events:none';
                document.body.appendChild(el);
                window.__interEl = el;
              }
              if (hubDefenseState.interT > 0.4 && hubDefenseState.interT < 6) {
                const secs = Math.ceil(6 - hubDefenseState.interT);
                window.__interEl.textContent = `⚔️ NEXT WAVE IN ${secs}s — Raiders + Day ${state.hubDay} Captain incoming`;
                window.__interEl.style.opacity = '1';
              } else window.__interEl.style.opacity = '0';

              (hubDefenseState.turrets || []).forEach(t => {
                const tier = Math.max(1, Math.min(3, state.hubDay >= 3 ? 3 : state.hubDay >= 2 ? 2 : 1));
                if (t.tier !== tier) {
                  t.tier = tier;
                  if (t.mesh) { t.mesh.scale.setScalar(1 + (tier - 1) * 0.1); }
                  if (typeof t.cd === 'number') t.cd = t.cd / (1 + (tier - 1) * 0.35);
                  if (typeof t.fireRate === 'number') t.fireRate = t.fireRate * (1 + (tier - 1) * 0.4);
                }
              });
            } catch (e) {}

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

            // Auto-Collect Magnet: nearby cash bricks home toward the collector
            try {
              hubDefenseState.cashBricks.forEach(b => {
                if (b.position.distanceTo(player.root.position) < 10) b.position.lerp(hubDefenseState.collectorPos, 3 * dt);
              });
            } catch (e) {}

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
              const isFreePad = !!(window.NUGGIE_STORY && NUGGIE_STORY.isFreeMode());
              if (distP <= pad.radius + 0.45 && Math.abs(player.root.position.y) < 1.5) {
                if (isFreePad || state.coins >= pad.cost) {
                  pad.stepProgress += dt * 3.0;
                  pad.fillRing.scale.set(pad.stepProgress, pad.stepProgress, 1);
                  if (pad.stepProgress >= 1.0) {
                    pad.stepProgress = 0;
                    pad.fillRing.scale.set(0.01, 0.01, 1);
                    if (!isFreePad) state.coins -= pad.cost;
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
                      try { window.NUGGIE_STORY && NUGGIE_STORY.onTurretBuilt(); } catch (e) {}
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
          window.__ghostNear = 999;
          horrorFlashlight.position.copy(player.root.position).add(new THREE.Vector3(0, 1.6, 0));

          // ===== FLASHLIGHT BATTERY, HIGH-BEAM STUN & BATTERY CELLS =====
          try {
            if (!horrorState.batteries) {
              horrorState.batteries = [];
              horrorState.battery = 100;
              const bmat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.9 });
              for (let bi = 0; bi < 6; bi++) {
                const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.9, 10), bmat);
                const bx = (Math.random() - 0.5) * 90, bz = (Math.random() - 0.5) * 90;
                bm.position.set(bx, getTerrainHeight(bx, bz) + 0.8, bz);
                scene.add(bm);
                horrorState.batteries.push({ mesh: bm, taken: false });
              }
            }
            const highBeam = !!keys['f'] && horrorState.battery > 0;
            horrorState.battery = Math.max(0, horrorState.battery - dt * (highBeam ? 7 : 2.0));
            horrorFlashlight.intensity = horrorState.battery > 0 ? (highBeam ? 9.5 : 3.4) : 0.15;
            horrorState.batteries.forEach(b => {
              if (!b.taken) {
                b.mesh.rotation.y += dt * 2;
                b.mesh.position.y += Math.sin(t * 3) * 0.004;
                if (player.root.position.distanceTo(b.mesh.position) < 2.4) {
                  b.taken = true; b.mesh.visible = false;
                  horrorState.battery = Math.min(100, horrorState.battery + 45);
                  spawnShockwave(b.mesh.position, 0x22c55e, 4);
                  showToast(`🔋 Battery Cell +45% (${Math.round(horrorState.battery)}%)`);
                }
              }
            });
            if (highBeam) {
              horrorState.ghosts.forEach(gh => {
                if (gh.grp.position.distanceTo(player.root.position) < 15) {
                  gh.stun = 1.6; gh.mode = 'patrol';
                  spawnSparks(gh.grp.position.clone(), 0xfef9c3, 6, 4);
                }
              });
            }
          } catch (e) {}
          horrorFlashlight.target.position.copy(horrorFlashlight.position).addScaledVector(lookFwd, 14).add(new THREE.Vector3(0, -1.2, 0));

          horrorState.lanterns.forEach(lt => {
            if (!lt.collected) {
              lt.grp.rotation.y += dt * 2.2;
              if (player.root.position.distanceTo(lt.grp.position) < 2.6) {
                lt.collected = true;
                lt.grp.visible = false;
                horrorState.collected++;
                state.coins += 800;
                // Each lantern makes the remaining specters more aggressive.
                horrorState.ghosts.forEach(g => { g.speed = 6.2 + horrorState.collected * 0.65; });
                spawnShockwave(lt.grp.position, 0x34d399, 6);
                updateHud();
                if (horrorState.collected >= horrorState.total) {
                  state.coins += 4000;
                  updateHud();
                  showToast('🕯️ ALL 5 SOUL LANTERNS COLLECTED! The Haunted Swamp Curse is Banished! (+4,000 Coins)');
                  try { window.NUGGIE_STORY && NUGGIE_STORY.onSectorClear(3, { collected: horrorState.collected }); } catch (e) {}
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
              // ===== DISTINCT GHOST AI STATES: PATROL / INVESTIGATE / CHASE =====
              try {
                const distGhost = gh.grp.position.distanceTo(player.root.position);
                const dirToGhost = gh.grp.position.clone().sub(player.root.position).normalize();
                const beamOn = horrorFlashlight.visible && horrorFlashlight.intensity > 1.2;
                const lit = beamOn && distGhost < 30 && lookFwd.dot(dirToGhost) > 0.72;
                let spd = gh.speed;
                if ((gh.stun || 0) > 0) { gh.stun -= dt; spd = 0; gh.mode = 'patrol'; }
                if (spd > 0) {
                  if (gh.mode === 'chase') {
                    spd = gh.speed * 1.45;
                    if (distGhost > 42) gh.mode = 'patrol';
                  } else if (gh.mode === 'investigate') {
                    spd = gh.speed * 0.8;
                    if (lit) gh.mode = 'chase';
                    else if (distGhost > 34) gh.mode = 'patrol';
                  } else {
                    spd = gh.speed * 0.42;
                    if (lit) gh.mode = 'chase';
                    else if (distGhost < 24) gh.mode = 'investigate';
                    else if (gh.grp.position.distanceTo(gh.home) > 16) {
                      toP.copy(gh.home).sub(gh.grp.position); toP.y = 0;
                    }
                  }
                }
                if (spd > 0 && d < 50) {
                  toP.y = 0;
                  if (toP.lengthSq() > 0.0001) toP.normalize();
                  gh.grp.position.addScaledVector(toP, spd * dt);
                  gh.grp.rotation.y = Math.atan2(toP.x, toP.z);
                }
                gh.grp.traverse(o => {
                  if (o.material && o.material.emissive) o.material.emissiveIntensity = gh.mode === 'chase' ? 1.4 : gh.mode === 'investigate' ? 0.7 : 0.28;
                });
                if (distGhost < (window.__ghostNear || 999)) window.__ghostNear = distGhost;
                if (!gh.cueT || gh.cueT <= 0) {
                  if (distGhost < 9 && gh.mode === 'chase') { gh.cueT = 4; showToast('👻 It hears you... RUN!'); }
                } else gh.cueT -= dt;
              } catch (e) {}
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

        // Ghost proximity vignette + Soul Lantern compass pulse
        try {
          if (!window.__ghostVig) {
            const v = document.createElement('div');
            v.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9995;opacity:0;transition:opacity .15s;box-shadow:inset 0 0 160px 40px rgba(220,38,38,.55)';
            document.body.appendChild(v);
            window.__ghostVig = v;
          }
          if (!window.__compassEl) {
            const c = document.createElement('div');
            c.style.cssText = 'position:fixed;left:50%;bottom:120px;transform:translateX(-50%);z-index:9997;color:#34d399;font:600 13px system-ui;text-shadow:0 0 12px rgba(52,211,153,.8);pointer-events:none;opacity:0';
            document.body.appendChild(c);
            window.__compassEl = c;
          }
          if (state.sector === 3 && horrorState.active) {
            const near = window.__ghostNear === undefined ? 999 : window.__ghostNear;
            window.__ghostVig.style.opacity = near < 18 ? Math.min(0.95, (18 - near) / 16).toFixed(2) : '0';
            const remaining = horrorState.lanterns.filter(l => !l.collected);
            if (remaining.length) {
              let best = remaining[0], bd = 1e9;
              remaining.forEach(l => { const dd = l.grp.position.distanceTo(player.root.position); if (dd < bd) { bd = dd; best = l; } });
              const ang = Math.atan2(best.grp.position.x - player.root.position.x, best.grp.position.z - player.root.position.z) - player.root.rotation.y;
              window.__compassEl.style.opacity = '1';
              window.__compassEl.textContent = `🧭 ${bd.toFixed(0)}m  ${'➤'.replace('➤', ang > 0.35 ? '↱' : ang < -0.35 ? '↰' : '↑')}  🕯️ ${remaining.length} left`;
            } else window.__compassEl.style.opacity = '0';
          } else {
            window.__ghostVig.style.opacity = '0';
            window.__compassEl.style.opacity = '0';
          }
          if (state.sector !== 2 && window.__mmCv) window.__mmCv.style.display = 'none';
        } catch (e) {}

        // ===== SECTOR 7: DEATH GARDEN — CHOMPERS, ROT FOG & BLOOM HUNT =====
        if (state.sector === 7 && gardenState.active) {
          try {
            const inSanct = player.root.position.length() < gardenState.sanctuaryR;
            gardenState.sanctMesh.material.opacity = 0.35 + Math.sin(t * 2.4) * 0.18;
            gardenState.sanctMesh.rotation.z += dt * 0.35;

            // Man-eating plants
            gardenState.chompers.forEach(ch => {
              ch.cd = Math.max(0, ch.cd - dt);
              const d = player.root.position.distanceTo(ch.grp.position);
              const wake = d < 11 ? 1 : 0.25;
              const chew = Math.abs(Math.sin(t * 3.4 + ch.phase)) * wake;
              ch.jawU.rotation.x = Math.PI - chew * 0.75;
              ch.jawL.rotation.x = chew * 0.75;
              ch.head.rotation.y = Math.sin(t * 1.1 + ch.phase) * 0.4 * wake;
              ch.head.position.y = 2.5 + chew * 0.18;
              // sway toward player when close
              if (d < 11) {
                const ang = Math.atan2(player.root.position.x - ch.grp.position.x, player.root.position.z - ch.grp.position.z);
                ch.grp.rotation.y += (ang - ch.grp.rotation.y) * Math.min(1, 2.2 * dt);
                if (d < 3.4 && ch.cd <= 0) {
                  ch.cd = 2.2;
                  state.hp = Math.max(1, state.hp - 12);
                  state.screenShake = 0.35;
                  player.velX += Math.sin(ch.grp.rotation.y) * 12;
                  player.velZ += Math.cos(ch.grp.rotation.y) * 12;
                  spawnSparks(player.root.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0x22c55e, 12, 4);
                  showToast('🌱 A Gravevine chomps you!');
                  updateHud();
                }
              }
            });

            // Rot fog drift
            gardenState.fog.forEach(f => {
              f.mesh.position.x = f.ox + Math.sin(t * 0.22 + f.phase) * 9;
              f.mesh.position.z = f.oz + Math.cos(t * 0.19 + f.phase) * 9;
              f.mesh.rotation.z += dt * 0.05;
            });

            // Rot damage outside sanctuary / heal inside
            if (!gardenState.cleared) {
              gardenState.rotTick += dt;
              if (gardenState.rotTick >= 0.5) {
                gardenState.rotTick = 0;
                if (inSanct) {
                  state.hp = Math.min(state.maxHp, state.hp + 8);
                } else {
                  state.hp = Math.max(1, state.hp - 9);
                  state.screenShake = Math.max(state.screenShake || 0, 0.12);
                }
                updateHud();
              }
            }

            // Bloom pickups
            gardenState.blooms.forEach(bl => {
              if (bl.taken) return;
              bl.mesh.rotation.y += dt * 1.8;
              bl.mesh.position.y += Math.sin(t * 2.6 + bl.mesh.position.x) * 0.004;
              bl.halo.intensity = 2 + Math.sin(t * 3 + bl.mesh.position.z) * 0.8;
              if (player.root.position.distanceTo(bl.mesh.position) < 3.4) {
                bl.taken = true;
                bl.mesh.visible = false; bl.halo.visible = false;
                gardenState.collected++;
                state.coins += 1200;
                spawnShockwave(bl.mesh.position, 0xd946ef, 8);
                spawnSparks(bl.mesh.position.clone(), 0xf9a8d4, 18, 5);
                fxLightPulse(bl.mesh.position, 0xd946ef, 9, 20, 0.5);
                updateHud();
                if (gardenState.collected >= gardenState.total && !gardenState.bossSpawned) {
                  gardenState.bossSpawned = true;
                  spawnEnemy(0, -44, 'The Rot Warden', true, 'Warden of the Death Garden');
                  showToast('👑 THE ROT WARDEN AWAKENS! Defeat it to purify the garden!');
                } else {
                  showToast(`🌹 Grave Bloom ${gardenState.collected}/${gardenState.total} claimed (+1,200)`);
                }
              }
            });

            if (!gardenState.cleared && gardenState.bossSpawned && !enemies.some(e => e.isBoss && e.hp > 0)) {
              gardenState.cleared = true;
              try { window.NUGGIE_STORY && NUGGIE_STORY.onSectorClear(7, {}); } catch (e) {}
              state.coins += 6000;
              gardenState.fog.forEach(f => { f.mesh.material.opacity = 0.05; });
              gardenState.chompers.forEach(ch => { ch.grp.visible = false; });
              spawnShockwave(player.root.position, 0x34d399, 16);
              showToast('🌸 DEATH GARDEN PURIFIED! The rot recedes... (+6,000 Coins)');
              updateHud();
            }
          } catch (e) {}
        }

        // ===== SECTOR 8: CARNIVAL OF RUIN — RIDES, DODGEMS & TICKETS =====
        if (state.sector === 8 && parkState.active) {
          try {
            // Ferris wheel spins; gondolas stay level
            if (parkState.wheelHub) {
              parkState.wheelHub.rotation.z += dt * 0.22;
              parkState.gondolas.forEach(g => { g.node.rotation.z = -parkState.wheelHub.rotation.z; });
            }
            // Roller coaster cart runs the loop
            if (parkState.curve && parkState.cart) {
              parkState.cartT = (parkState.cartT + dt * 0.055) % 1;
              const p = parkState.curve.getPointAt(parkState.cartT);
              const p2 = parkState.curve.getPointAt((parkState.cartT + 0.01) % 1);
              parkState.cart.position.copy(p);
              parkState.cart.lookAt(p2);
              if (player.root.position.distanceTo(p) < 3.2) {
                state.hp = Math.max(1, state.hp - 16);
                state.screenShake = 0.45;
                player.velX += (player.root.position.x - p.x) * 2.4;
                player.velZ += (player.root.position.z - p.z) * 2.4;
                showToast('🎢 The runaway coaster clips you!');
                updateHud();
              }
            }
            // Carousel turns
            if (parkState.carousel) parkState.carousel.rotation.y += dt * 0.55;

            // Dodgem cars bounce inside the arena
            parkState.dodgems.forEach(dm => {
              dm.mesh.position.x += dm.vx * dt;
              dm.mesh.position.z += dm.vz * dt;
              dm.mesh.rotation.y += dt * 1.6;
              if (dm.mesh.position.x > 26 || dm.mesh.position.x < -26) { dm.vx *= -1; dm.mesh.position.x = THREE.MathUtils.clamp(dm.mesh.position.x, -26, 26); }
              if (dm.mesh.position.z > 46 || dm.mesh.position.z < 4) { dm.vz *= -1; dm.mesh.position.z = THREE.MathUtils.clamp(dm.mesh.position.z, 4, 46); }
              if (player.root.position.distanceTo(dm.mesh.position) < 2.6) {
                state.hp = Math.max(1, state.hp - 8);
                state.screenShake = 0.28;
                player.velX += dm.vx * 0.9;
                player.velZ += dm.vz * 0.9;
                spawnSparks(dm.mesh.position.clone(), 0x22d3ee, 8, 4);
                updateHud();
              }
            });

            // Golden ticket pickups
            parkState.tickets.forEach(tk => {
              if (tk.taken) return;
              tk.mesh.rotation.y += dt * 2.4;
              tk.mesh.position.y += Math.sin(t * 3 + tk.mesh.position.x) * 0.005;
              tk.halo.intensity = 1.8 + Math.sin(t * 4 + tk.mesh.position.z) * 0.7;
              if (player.root.position.distanceTo(tk.mesh.position) < 3.2) {
                tk.taken = true;
                tk.mesh.visible = false; tk.halo.visible = false;
                parkState.collected++;
                state.coins += 1000;
                spawnShockwave(tk.mesh.position, 0xfacc15, 7);
                spawnSparks(tk.mesh.position.clone(), 0xfacc15, 16, 5);
                updateHud();
                if (parkState.collected >= parkState.total && !parkState.bossSpawned) {
                  parkState.bossSpawned = true;
                  spawnEnemy(40, 36, 'The Ringmaster', true, 'Ringmaster of the Ruined Carnival');
                  showToast('🤡 THE RINGMASTER STEPS OUT! Defeat him to claim the park!');
                } else {
                  showToast(`🎟️ Golden Ticket ${parkState.collected}/${parkState.total} (+1,000)`);
                }
              }
            });

            if (!parkState.cleared && parkState.bossSpawned && !enemies.some(e => e.isBoss && e.hp > 0)) {
              parkState.cleared = true;
              try { window.NUGGIE_STORY && NUGGIE_STORY.onSectorClear(8, {}); } catch (e) {}
              state.coins += 6000;
              spawnShockwave(player.root.position, 0xfacc15, 16);
              showToast('🎪 CARNIVAL OF RUIN CONQUERED! The lights flicker back on... (+6,000 Coins)');
              updateHud();
            }
          } catch (e) {}
        }


        // ===== SECTOR 9: KAIJU BREACH — WALK, CRUSH, KNEEL, BREATHE =====
        if (state.sector === 9 && kaijuState.active && kaijuState.rig) {
          try {
            const K = kaijuState.kaiju, R = kaijuState.rig;
            if (K.hp > 0) {
              const hpR = K.hp / K.maxHp;
              const ph = hpR > .65 ? 1 : hpR > .32 ? 2 : 3;
              if (ph !== kaijuState.phase) {
                kaijuState.phase = ph;
                kaijuState.kneelT = 3.6;
                kaijuState.breathCd = 2.0;
                state.screenShake = 0.85;
                spawnShockwave(player.root.position, 0xff5a00, 16);
                showToast(ph === 2 ? '👹 PHASE 2 — THE BEHEMOTH IS ENRAGED' : '💀 FINAL PHASE — CORE FULLY EXPOSED!');
                try { META.radio(ph === 2 ? 'It is enraged. Keep moving.' : 'Core exposed. Finish it.', true); } catch (e) {}
              }
              kaijuState.walkT += dt;

              if (kaijuState.kneelT > 0) {
                kaijuState.kneelT -= dt;
                R.position.y += (-3.4 - R.position.y) * Math.min(1, 6 * dt);
                R.rotation.z = Math.sin(t * 26) * 0.012;
                if (Math.random() < 0.25) spawnDust(R.position.clone().add(new THREE.Vector3(0, 2, 0)), 0x64748b, 2);
              } else {
                R.position.y += (0 - R.position.y) * Math.min(1, 3 * dt);
                R.rotation.z = 0;
                const spd = kaijuState.phase === 1 ? 2.3 : kaijuState.phase === 2 ? 3.5 : 4.4;
                const dx = player.root.position.x - R.position.x, dz = player.root.position.z - R.position.z;
                const dd = Math.hypot(dx, dz);
                if (dd > 13) { R.position.x += (dx / dd) * spd * dt; R.position.z += (dz / dd) * spd * dt; }
                R.rotation.y = Math.atan2(dx, dz);
                kaijuState.legs.forEach((lg, i) => { lg.rotation.x = Math.sin(kaijuState.walkT * 1.7 + i * Math.PI) * 0.32; });

                // buildings collapse underfoot
                kaijuState.buildings.forEach(bd => {
                  if (bd.down) return;
                  if (Math.hypot(bd.x - R.position.x, bd.z - R.position.z) < 12.5) {
                    bd.down = true; bd.mesh.visible = false; bd.cap.visible = false;
                    spawnSparks(new THREE.Vector3(bd.x, bd.h * 0.5, bd.z), 0xf59e0b, 24, 9);
                    spawnShockwave(new THREE.Vector3(bd.x, 1, bd.z), 0x94a3b8, 13);
                    state.screenShake = 0.6;
                    if (player.root.position.distanceTo(new THREE.Vector3(bd.x, 0, bd.z)) < 13) {
                      state.hp = Math.max(1, state.hp - 22);
                      showToast('🏚️ Falling rubble smashes you!');
                      updateHud();
                    }
                  }
                });

                // fire breath / molten spit
                kaijuState.breathCd -= dt;
                if (kaijuState.breathCd <= 0) {
                  kaijuState.breathCd = kaijuState.phase === 3 ? 2.5 : 4.0;
                  const o = R.position.clone().add(new THREE.Vector3(0, 30, 0));
                  const shots = kaijuState.phase === 3 ? 7 : 4;
                  for (let i = 0; i < shots; i++) {
                    const aim = player.root.position.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(o).normalize();
                    aim.x += (i - (shots - 1) / 2) * 0.07; aim.y += 0.02; aim.normalize();
                    spawnEnemyBullet(o, aim, 34, 14, 0xff7a18);
                  }
                  spawnDust(o, 0xff7a18, 18);
                  spawnShockwave(o, 0xff5a00, 8);
                }
              }

              if (kaijuState.core) {
                kaijuState.core.material.emissiveIntensity = 0.8 + Math.sin(t * 4) * 0.4 + (kaijuState.kneelT > 0 ? 1.6 : 0);
                kaijuState.core.rotation.y += dt * 1.6;
              }
              if (kaijuState.head) kaijuState.head.rotation.x = Math.sin(t * 1.3) * 0.05;
              try { updateHealthBar(K.hb, K.hp / K.maxHp); } catch (e) {}
            } else if (!kaijuState.cleared) {
              kaijuState.cleared = true;
              try { window.NUGGIE_STORY && NUGGIE_STORY.onSectorClear(9, {}); } catch (e) {}
              state.coins += 14000;
              spawnShockwave(player.root.position, 0xfacc15, 20);
              spawnSparks(new THREE.Vector3(0, 24, -40), 0xffa12b, 60, 16);
              showToast('👑 THE BEHEMOTH HAS FALLEN — THE CITY IS SAVED! (+14,000 Coins)');
              try { META.radio('Colossus down. The city is ours.', true); } catch (e) {}
              updateHud();
            }
          } catch (e) {}
        }

        // ===== SECTOR 10: SKY TRAIN — SWAY, GAPS, MARKSMEN & THE DETACH =====
        if (state.sector === 10 && trainState.active) {
          try {
            trainState.t += dt;
            trainState.cars.forEach((c, i) => {
              const px = c.x;
              c.x = Math.sin(t * 1.05 + i * 0.22) * 2.6;
              c.dx = c.x - px;
              c.grp.position.x = c.x;
              c.grp.position.y = 20 + Math.sin(t * 2.6 + i) * 0.14;
              c.top = c.grp.position.y + 0.2;
              c.grp.rotation.z = Math.sin(t * 1.05 + i * 0.22) * 0.012;
              if (c.detached) {
                c.fallV += 26 * dt;
                c.grp.position.y -= c.fallV * dt;
                c.tilt += dt * 0.85;
                c.grp.rotation.z = Math.min(1.15, c.tilt);
                if (Math.random() < 0.2) spawnDust(c.grp.position.clone().add(new THREE.Vector3(0, 1, 0)), 0x64748b, 2);
              }
            });
            if (Math.random() < 0.12) state.screenShake = Math.max(state.screenShake || 0, 0.025);

            // wind streaks screaming past
            if (Math.random() < 0.35) {
              const side = Math.random() < 0.5 ? -1 : 1;
              const p = player.root.position.clone().add(new THREE.Vector3(side * (6 + Math.random() * 6), 1.2 + Math.random() * 4, -18 - Math.random() * 14));
              spawnDust(p, 0xbae6fd, 1);
            }

            // marksmen ride their carriages
            const living = enemies.filter(e => e.hp > 0 && e.__car);
            living.forEach(en => {
              const c = en.__car;
              en.root.position.set(c.x + en.__off * 0.35, c.top + (c.detached ? c.grp.position.y - 20 : 0), c.z + en.__off);
              en.root.rotation.y = Math.atan2(player.root.position.x - en.root.position.x, player.root.position.z - en.root.position.z);
              en.shootCd -= dt;
              if (en.shootCd <= 0 && player.root.position.distanceTo(en.root.position) < 58) {
                en.shootCd = 2.0;
                const o = en.root.position.clone().add(new THREE.Vector3(0, 1.4, 0));
                const aim = player.root.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(o).normalize();
                spawnEnemyBullet(o, aim, 40, 12, 0xa78bfa);
              }
            });

            // boss arrives once the carriages are cleared
            if (!trainState.bossSpawned && living.length === 0) {
              trainState.bossSpawned = true;
              trainState.detachT = 2.2;
              const car = trainState.cars[0];
              const bs = createNuggieCharacter(NUGGIE_SKINS[9], true, 1.75);
              levelGroup.add(bs.root);
              const bhb = createHealthBar(); bhb.position.y = 2.6; bs.root.add(bhb);
              const ben = {
                root: bs.root, visual: bs.visual, bodyMat: bs.bodyMat, name: 'THE CONDUCTOR', isBoss: true,
                hp: 3600, maxHp: 3600, hb: bhb, __custom: true, __car: car, __off: 2, hitR: 2.4, hitY: 1.4,
                archetype: 'raider', bulletColor: 0xf97316, strafeDir: 1, moveSpeed: 0, shootCd: 1.2
              };
              enemies.push(ben);
              trainState.boss = ben;
              state.screenShake = 0.6;
              showToast('👑 THE CONDUCTOR CLIMBS ABOARD — the last carriage is coming loose!');
              try { META.radio('Conductor on the roof. Last carriage is going down.', true); } catch (e) {}
            }
            if (trainState.detachT > 0) {
              trainState.detachT -= dt;
              if (trainState.detachT <= 0) {
                const last = trainState.cars[trainState.cars.length - 1];
                if (last && !last.detached) {
                  last.detached = true;
                  state.screenShake = 0.55;
                  showToast('🚃 THE LAST CARRIAGE SHEARS OFF AND PLUMMETS!');
                }
              }
            }
            if (trainState.boss && trainState.boss.hp > 0) {
              const c = trainState.boss.__car;
              trainState.boss.root.position.set(c.x + 1.2, c.top, c.z + 2);
              trainState.boss.root.rotation.y = Math.atan2(player.root.position.x - c.x, player.root.position.z - c.z);
              trainState.boss.shootCd -= dt;
              if (trainState.boss.shootCd <= 0) {
                trainState.boss.shootCd = 1.15;
                const o = trainState.boss.root.position.clone().add(new THREE.Vector3(0, 1.6, 0));
                const aim = player.root.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(o).normalize();
                spawnEnemyBullet(o, aim, 44, 16, 0xf97316);
              }
            } else if (trainState.bossSpawned && !trainState.cleared) {
              trainState.cleared = true;
              try { window.NUGGIE_STORY && NUGGIE_STORY.onSectorClear(10, {}); } catch (e) {}
              state.coins += 9000;
              spawnShockwave(player.root.position, 0xfacc15, 16);
              showToast('🚄 TRAIN SECURED — THE CONDUCTOR IS DOWN! (+9,000 Coins)');
              try { META.radio('Train secured. Nice work.', true); } catch (e) {}
              updateHud();
            }
          } catch (e) {}
        }

        // ===== SECTOR 11: MIRROR DUEL — IT COPIES YOUR PATH =====
        if (state.sector === 11 && mirrorState.active && mirrorState.clone) {
          try {
            const m = mirrorState.clone;
            mirrorState.rings.forEach((r, i) => { r.material.opacity = (i ? 0.3 : 0.55) + Math.sin(t * 1.8 + i) * 0.15; r.rotation.z += dt * (i ? -0.12 : 0.08); });
            (mirrorState.shards || []).forEach((sh, i) => { sh.position.y = 6 + Math.sin(t * 1.1 + i) * 1.6; sh.rotation.z = Math.sin(t * 0.6 + i) * 0.12; });

            mirrorState.hist.push({ x: player.root.position.x, z: player.root.position.z });
            if (mirrorState.hist.length > 120) mirrorState.hist.shift();

            if (m.hp > 0) {
              const past = mirrorState.hist[Math.max(0, mirrorState.hist.length - 50)] || mirrorState.hist[0];
              const target = new THREE.Vector3(-past.x * 0.92, 0, -past.z * 0.92);
              const dx = target.x - m.root.position.x, dz = target.z - m.root.position.z;
              const dd = Math.hypot(dx, dz);
              if (dd > 1.2) {
                const spd = Math.min(11, 2.4 + dd * 0.9);
                m.root.position.x += (dx / dd) * spd * dt;
                m.root.position.z += (dz / dd) * spd * dt;
              }
              const toP = Math.hypot(player.root.position.x - m.root.position.x, player.root.position.z - m.root.position.z);
              m.root.rotation.y = Math.atan2(player.root.position.x - m.root.position.x, player.root.position.z - m.root.position.z);
              if (m.visual) m.visual.position.y = Math.abs(Math.sin(t * 7)) * 0.05;

              // melee telegraph when it closes in
              mirrorState.telCd -= dt;
              if (toP < 8 && mirrorState.telCd <= 0 && !mirrorState.tel) {
                mirrorState.telCd = 5.5;
                const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.2, 28), new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: .65, side: THREE.DoubleSide }));
                ring.rotation.x = -Math.PI / 2;
                ring.position.set(player.root.position.x, 0.12, player.root.position.z);
                scene.add(ring);
                mirrorState.tel = { ring, t: 0 };
              }
              if (mirrorState.tel) {
                const T = mirrorState.tel; T.t += dt;
                const k = Math.min(1, T.t / 0.95);
                T.ring.scale.setScalar(1 + k * 6);
                T.ring.material.opacity = .65 * (1 - k * .5);
                if (k >= 1) {
                  if (player.root.position.distanceTo(m.root.position) < 7.5) {
                    state.hp = Math.max(1, state.hp - 26);
                    state.screenShake = 0.45;
                    spawnSparks(player.root.position.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xa855f7, 20, 6);
                    showToast('🪞 Your reflection lands the hit you would have thrown.');
                    updateHud();
                  }
                  spawnShockwave(T.ring.position, 0xa855f7, 8);
                  scene.remove(T.ring); T.ring.geometry.dispose(); T.ring.material.dispose();
                  mirrorState.tel = null;
                }
              }

              // shadow bolts at range
              m.shootCd -= dt;
              if (m.shootCd <= 0 && toP > 5) {
                m.shootCd = 1.7;
                const o = m.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));
                const aim = player.root.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(o).normalize();
                spawnEnemyBullet(o, aim, 38, 11, 0xa855f7);
                spawnDust(o, 0x38bdf8, 3);
              }

              // phase two: the mirror splinters
              if (mirrorState.phase === 1 && m.hp < m.maxHp * 0.5) {
                mirrorState.phase = 2;
                state.screenShake = 0.6;
                showToast('🪞 PHASE 2 — THE MIRROR SPLINTERS INTO ECHOES!');
                for (let i = 0; i < 2; i++) {
                  const ec = createNuggieCharacter(NUGGIE_SKINS[state.selectedSkinIdx], true, 0.82);
                  applySkinAndDrip(ec, state.selectedSkinIdx, state.selectedDripIdx);
                  levelGroup.add(ec.root);
                  const ehb = createHealthBar(); ehb.position.y = 2.2; ec.root.add(ehb);
                  const een = {
                    root: ec.root, visual: ec.visual, bodyMat: ec.bodyMat, name: 'SHATTERED ECHO', isBoss: false,
                    hp: 1300, maxHp: 1300, hb: ehb, __custom: true, __echo: true, __ang: i * Math.PI,
                    hitR: 1.6, hitY: 1.1, archetype: 'raider', bulletColor: 0x38bdf8, strafeDir: 1, moveSpeed: 0, shootCd: 2
                  };
                  enemies.push(een);
                  mirrorState.echoes.push(een);
                }
                try { META.radio('It splintered. Three of you. Choose carefully.', true); } catch (e) {}
              }
            }

            // echoes orbit and harass
            mirrorState.echoes.forEach((e, i) => {
              if (e.hp <= 0) return;
              e.__ang += dt * (1.1 + i * 0.2);
              const r = 9 + Math.sin(t * 0.8 + i) * 2;
              e.root.position.set(player.root.position.x + Math.cos(e.__ang) * r, 0, player.root.position.z + Math.sin(e.__ang) * r);
              e.root.rotation.y = Math.atan2(player.root.position.x - e.root.position.x, player.root.position.z - e.root.position.z);
              e.shootCd -= dt;
              if (e.shootCd <= 0) {
                e.shootCd = 2.6;
                const o = e.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));
                const aim = player.root.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(o).normalize();
                spawnEnemyBullet(o, aim, 34, 8, 0x38bdf8);
              }
            });

            if (m.hp <= 0 && mirrorState.echoes.every(e => e.hp <= 0) && !mirrorState.cleared) {
              mirrorState.cleared = true;
              try { window.NUGGIE_STORY && NUGGIE_STORY.onSectorClear(11, {}); } catch (e) {}
              state.coins += 11000;
              spawnShockwave(player.root.position, 0xa855f7, 20);
              spawnSparks(player.root.position.clone().add(new THREE.Vector3(0, 1, 0)), 0x38bdf8, 50, 12);
              showToast('🪞 YOUR REFLECTION SHATTERS — YOU WIN THE DUEL! (+11,000 Coins)');
              try { META.radio('Reflection shattered. You were always going to win.', true); } catch (e) {}
              updateHud();
            }
          } catch (e) {}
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

          // ===== MAGNUS EFFECT: curved shots from side spin =====
          try {
            if (fifaState.ballSpin) {
              const bv = fifaState.ballVel;
              const perp = new THREE.Vector3(-bv.z, 0, bv.x);
              if (perp.lengthSq() > 0.001) {
                perp.normalize().multiplyScalar(fifaState.ballSpin * 9 * dt);
                bv.add(perp);
              }
              fifaState.ballSpin *= Math.max(0, 1 - 0.7 * dt);
              if (Math.abs(fifaState.ballSpin) < 0.05) fifaState.ballSpin = 0;
            }
          } catch (e) {}

          if (player.root.position.distanceTo(ball.position) < 2.2) {
            const push = ball.position.clone().sub(player.root.position);
            push.y = 0;
            if (push.lengthSq() > 0.001) {
              push.normalize();
              fifaState.ballVel.x = push.x * 18;
              fifaState.ballVel.z = push.z * 18;
              fifaState.ballSpin = (Math.random() - 0.5) * 7.5;
            }
          }

          // The ball gets a subtle stadium pulse while in play.
          if (ball.material && ball.material.emissive) {
            ball.material.emissive.setHex(0x1e293b);
            ball.material.emissiveIntensity = 0.08 + Math.sin(t * 7) * 0.045;
          }
          fifaState.players.forEach(pl => {
            const distBall = pl.root.position.distanceTo(ball.position);
            const targetPos = distBall < 32 ? ball.position : pl.home;
            const dir = targetPos.clone().sub(pl.root.position);
            dir.y = 0;
            if (dir.length() > 1.2) {
              dir.normalize();
              pl.root.position.addScaledVector(dir, 8.8 * dt);
              pl.root.rotation.y = Math.atan2(dir.x, dir.z);
              pl.leftLeg.position.z = Math.sin(t * 14) * 0.3;
              pl.rightLeg.position.z = -Math.sin(t * 14) * 0.3;
              pl.visual.position.y = Math.abs(Math.sin(t * 14)) * 0.055;
            } else {
              pl.leftLeg.position.z *= 0.82;
              pl.rightLeg.position.z *= 0.82;
              pl.visual.position.y = 0;
            }
            if (distBall < 1.9) {
              const goalZ = pl.team === 'blue' ? -40 : 40;
              const kickDir = new THREE.Vector3((Math.random() - 0.5) * 6, 0, goalZ).sub(ball.position).normalize();
              fifaState.ballVel.set(kickDir.x * 24, 5.5, kickDir.z * 24);
            }
          });

          // ===== AI GOALKEEPERS: track the ball and dive at shots =====
          try {
            fifaState.keeperSaveCd = Math.max(0, (fifaState.keeperSaveCd || 0) - dt);
            fifaState.players.forEach(pl => {
              const gz = pl.team === 'blue' ? -40 : 40;
              if (Math.abs(pl.root.position.z - gz) > 10) return;
              const incoming = gz < 0 ? fifaState.ballVel.z < -5 : fifaState.ballVel.z > 5;
              const targetX = Math.max(-5.2, Math.min(5.2, ball.position.x));
              pl.root.position.x += (targetX - pl.root.position.x) * Math.min(1, 3.4 * dt);
              pl.root.position.z += (gz + (gz < 0 ? 1.4 : -1.4) - pl.root.position.z) * Math.min(1, 2.2 * dt);
              if (incoming && Math.abs(ball.position.z - gz) < 22) {
                pl.root.rotation.z = (ball.position.x > pl.root.position.x ? -1 : 1) * 1.05;
                pl.root.position.y = 0.5 + Math.sin(Math.min(1, 1 - Math.abs(ball.position.z - gz) / 22) * Math.PI) * 0.9;
              } else {
                pl.root.rotation.z *= 0.9;
                pl.root.position.y *= 0.9;
              }
              if (incoming && Math.abs(ball.position.x - pl.root.position.x) < 2.1 && Math.abs(ball.position.z - gz) < 4.8) {
                fifaState.ballVel.z *= -0.62;
                fifaState.ballVel.x += (Math.random() - 0.5) * 9;
                fifaState.ballSpin = (Math.random() - 0.5) * 7;
                spawnSparks(ball.position.clone(), 0xfacc15, 8, 4);
                if (fifaState.keeperSaveCd <= 0) { fifaState.keeperSaveCd = 2.5; showToast('🧤 The keeper dives and saves it!'); }
              }
            });
          } catch (e) {}

          if (Math.abs(ball.position.x) > 25.5) {
            ball.position.x = Math.sign(ball.position.x) * 25.5;
            fifaState.ballVel.x *= -0.75;
          }
          if (ball.position.z < -39.5 && Math.abs(ball.position.x) < 6.4) {
            fifaState.scoreYou++;
            try { window.NUGGIE_STORY && NUGGIE_STORY.onFifaGoal(fifaState.scoreYou, fifaState.scoreCpu); } catch (e) {}
            state.coins += 1000;
            spawnShockwave(ball.position, 0x38bdf8, 9);
            try {
              [0xf43f5e, 0x22d3ee, 0xfacc15, 0x34d399].forEach((cc, ci) => {
                spawnSparks(ball.position.clone().add(new THREE.Vector3(0, 2 + ci * 1.2, 0)), cc, 22, 9);
              });
              window.__timeWarp = 0.35; window.__timeWarpT = 1.0;
              showToast('🎬 SLOW-MO GOAL REPLAY!');
            } catch (e) {}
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

        // ===== BOSS TELEGRAPHED ATTACK ZONES (red danger ring + laser line) =====
        enemies.forEach(en => {
          if (!en.isBoss || en.hp <= 0) return;
          try {
            if (en.telCd === undefined) en.telCd = 4.5;
            en.telCd = Math.max(0, en.telCd - dt);
            if (en.telCd === 0) {
              en.telCd = 5.5;
              const target = player.root.position.clone();
              const gy = getTerrainHeight(target.x, target.z) + 0.14;
              const ring = new THREE.Mesh(
                new THREE.RingGeometry(0.7, 1.3, 32),
                new THREE.MeshBasicMaterial({ color: 0xff2d2d, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
              );
              ring.rotation.x = -Math.PI / 2; ring.position.set(target.x, gy, target.z);
              scene.add(ring);
              const line = new THREE.Mesh(
                new THREE.PlaneGeometry(1.6, 24),
                new THREE.MeshBasicMaterial({ color: 0xff2d2d, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
              );
              line.rotation.x = -Math.PI / 2;
              line.position.set((en.root.position.x + target.x) / 2, gy, (en.root.position.z + target.z) / 2);
              line.rotation.z = Math.atan2(target.x - en.root.position.x, target.z - en.root.position.z);
              scene.add(line);
              en.__tel = { ring: ring, line: line, t: 0, target: target };
            }
            if (en.__tel) {
              const T = en.__tel; T.t += dt;
              const k = Math.min(1, T.t / 1.35);
              T.ring.scale.setScalar(1 + k * 5.5);
              T.ring.material.opacity = 0.6 * (1 - k * 0.55);
              T.line.material.opacity = 0.28 + Math.sin(T.t * 18) * 0.18;
              if (k >= 1) {
                if (player.root.position.distanceTo(T.target) < 6.2) {
                  state.hp = Math.max(1, state.hp - 14);
                  state.screenShake = 0.5;
                  showToast('💥 Boss slam caught you — dodge the red zones!');
                  updateHud();
                }
                spawnShockwave(T.target, 0xff2d2d, 9);
                fxLightPulse(T.target, 0xff2d2d, 12, 26, 0.4);
                scene.remove(T.ring); scene.remove(T.line);
                T.ring.geometry.dispose(); T.ring.material.dispose();
                T.line.geometry.dispose(); T.line.material.dispose();
                en.__tel = null;
              }
            }
          } catch (e) {}
        });

        // Pocket Nuggie Companion Follow & Auto-Support
        if (state.pocketNuggieActive) {
          const followTarget = player.root.position.clone().add(new THREE.Vector3(-1.6, 0, -1.2));
          followTarget.y = getTerrainHeight(followTarget.x, followTarget.z);
          pocketNuggie.root.position.lerp(followTarget, 6 * dt);
          pocketNuggie.root.rotation.y = player.root.rotation.y;
        }

        // Smart Tactical Enemy AI (3 Weapons, Flanking, Jumping, Dash-Dodge)
        enemies.forEach(en => {
          if (en.hp <= 0 || en.__custom) return;
          const toPlayer = player.root.position.clone().sub(en.root.position);
          const dist = toPlayer.length();
          if (dist < 62) {
            const dir = new THREE.Vector3(toPlayer.x, 0, toPlayer.z).normalize();
            en.root.rotation.y = Math.atan2(dir.x, dir.z);

            if (dist > 14) {
              en.root.position.addScaledVector(dir, (en.isBoss ? 5.2 : (en.moveSpeed || 6.4)) * dt);
            } else {
              const strafe = new THREE.Vector3(-dir.z * en.strafeDir, 0, dir.x * en.strafeDir);
              en.root.position.addScaledVector(strafe, 4.5 * dt);
            }
            en.root.position.y = getTerrainHeight(en.root.position.x, en.root.position.z);
            const gait = Math.sin(t * (en.isBoss ? 9 : 13) + (en.phase || 0));
            en.leftLeg.position.z = Math.sin(t * 14) * 0.22;
            en.rightLeg.position.z = -Math.sin(t * 14) * 0.22;
            if (en.armL) en.armL.rotation.x = gait * 0.28;
            if (en.armR) en.armR.rotation.x = -gait * 0.28;
            if (en.visual) en.visual.position.y = Math.abs(gait) * 0.045;

            en.shootCd -= dt;
            if (en.shootCd <= 0 && dist < 48) {
              en.shootCd = (en.isBoss ? 1.1 : (en.fireRate || 1.85)) / (window.META ? META.enemyRate() : 1);
              const aim = player.root.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(en.root.position).normalize();
              spawnEnemyBullet(en.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), aim, en.archetype === 'sniper' ? 43 : 32, en.isBoss ? 22 : (en.bulletDamage || 10), en.bulletColor || 0xef4444);
            }
          }
        });

        // Ambient enemy idle motion keeps distant patrols alive without changing their AI paths.
        enemies.forEach(en => {
          if (en.hp <= 0 || en.root.position.distanceTo(player.root.position) < 62) return;
          const idle = Math.sin(t * 2.2 + en.root.position.x * 0.03 + en.root.position.z * 0.02);
          if (en.visual) en.visual.position.y = idle * 0.035;
          if (en.armL) en.armL.rotation.x = idle * 0.06;
          if (en.armR) en.armR.rotation.x = -idle * 0.06;
        });

        // Update Player Bullets
        let bulletWrite = 0;
        const bulletCount = bullets.length;
        playerBulletLoop:
        for (let bulletIdx = 0; bulletIdx < bulletCount; bulletIdx++) {
          const b = bullets[bulletIdx];
          b.life -= dt;
          b.mesh.rotation.x += dt * 8;
          b.mesh.rotation.y += dt * 11;
          const bulletPulse = 1 + Math.sin(t * 22 + b.life * 7) * 0.08;
          b.mesh.scale.setScalar(bulletPulse);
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
            spawnShockwave(b.mesh.position, 0xe0f2fe, 2.5); spawnDust(b.mesh.position, 0xe0f2fe, 4); levelGroup.remove(b.mesh); b.alive = false; continue playerBulletLoop;
          }
          const gY = getTerrainHeight(b.mesh.position.x, b.mesh.position.z);
          if (b.mesh.position.y <= gY || b.life <= 0) {
            spawnShockwave(b.mesh.position, 0xfacc15, 2.5);
            levelGroup.remove(b.mesh);
            b.alive = false; continue playerBulletLoop;
          }
          for (let i = 0; i < enemies.length; i++) {
            const en = enemies[i];
            if (en.hp <= 0) continue;
            const _hy = en.hitY || 1.1, _hr = en.hitR || (en.isBoss ? 2.6 : 1.55);
            const dx = b.mesh.position.x - en.root.position.x;
            const dy = b.mesh.position.y - (en.root.position.y + _hy);
            const dz = b.mesh.position.z - en.root.position.z;
            if (dx * dx + dy * dy + dz * dz < _hr * _hr) {
              damageEnemy(en, UPG.shot(b.dmg));
              levelGroup.remove(b.mesh);
              b.alive = false; continue playerBulletLoop;
            }
          }
          for (let i = 0; i < seaShips.length; i++) {
            const sh = seaShips[i]; if (sh.dead) continue;
            const dx = b.mesh.position.x - sh.grp.position.x, dz = b.mesh.position.z - sh.grp.position.z, ry = sh.grp.rotation.y;
            const lx = dx * Math.cos(ry) - dz * Math.sin(ry), lz = dx * Math.sin(ry) + dz * Math.cos(ry);
            if (Math.abs(lx) < sh.hitW * 0.55 * sh.scale && Math.abs(lz) < (sh.hitL * 0.5 + 1) * sh.scale && b.mesh.position.y > -1 && b.mesh.position.y < 8 * sh.scale) {
              damageSeaShip(sh, b.dmg); levelGroup.remove(b.mesh); b.alive = false; continue playerBulletLoop;
            }
          }
          bullets[bulletWrite++] = b;
        }
        bullets.length = bulletWrite;

        // Update Enemy Bullets
        let enemyBulletWrite = 0;
        const enemyBulletCount = enemyBullets.length;
        const playerPos = player.root.position;
        for (let enemyBulletIdx = 0; enemyBulletIdx < enemyBulletCount; enemyBulletIdx++) {
          const eb = enemyBullets[enemyBulletIdx];
          eb.life -= dt;
          eb.mesh.rotation.x += dt * 9;
          eb.mesh.rotation.y += dt * 13;
          eb.mesh.position.addScaledVector(eb.vel, dt);
          if (eb.life <= 0) {
            levelGroup.remove(eb.mesh);
            continue;
          }
          const playerHitY = playerPos.y + 1.1;
          const dx = eb.mesh.position.x - playerPos.x;
          const dy = eb.mesh.position.y - playerHitY;
          const dz = eb.mesh.position.z - playerPos.z;
          if (dx * dx + dy * dy + dz * dz < 1.45 * 1.45) {
            const godMode = !!(window.NUGGIE_STORY && NUGGIE_STORY.getSandboxFlags().godMode);
            const armorMult = state.vehicleType === 'mech' ? 0.35 : state.vehicleType === 'tank' ? 0.45 : 1.0;
            if (!godMode) state.hp = Math.max(0, state.hp - eb.dmg * armorMult * UPG.armor() * (window.META ? META.incoming() : 1));
            state.combatRegenDelay = 4.0;
            state.screenShake = 0.18;
            if (state.hp <= 0) {
              state.hp = state.maxHp;
              player.root.position.set(0, 0, 0);
              spawnShockwave(player.root.position, 0x38bdf8, 8);
              try { META.markDeath(state.sector); } catch (e) {}
              try { window.NUGGIE_STORY && NUGGIE_STORY.onPlayerDeath(state.sector); } catch (e) {}
              showToast('💫 Knocked Out! Respawned safely at Central Camp Hub!');
            }
            updateHud();
            levelGroup.remove(eb.mesh);
            continue;
          }
          enemyBullets[enemyBulletWrite++] = eb;
        }
        enemyBullets.length = enemyBulletWrite;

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
              try { window.NUGGIE_STORY && NUGGIE_STORY.onChestOpen(state.chestsOpened); } catch (e) {}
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
              try { window.NUGGIE_STORY && NUGGIE_STORY.onClueFound(state.cluesFound); } catch (e) {}
            }
          }
        });

        // Vehicle animation rig: suspension, moving tracks, articulated mech, propellers and wake.
        if (state.vehicleType === 'tank') {
          const speedNow = Math.hypot(player.velX, player.velZ);
          const movingTank = speedNow > 0.65;
          const ry = player.root.rotation.y;
          let yawD = Math.atan2(Math.sin(ry - tankPrevYaw), Math.cos(ry - tankPrevYaw)); tankPrevYaw = ry;
          const fwdV = player.velX * Math.sin(ry) + player.velZ * Math.cos(ry);
          tankTrackPh[0] += fwdV * dt + yawD * 1.45; tankTrackPh[1] += fwdV * dt - yawD * 1.45;
          tankTrackWheels.forEach(w => { w.g.rotation.x = tankTrackPh[w.si] / w.r; });
          tankTreads.forEach(tr => {
            const sPos = (((tr.k * TREAD.P / TREAD.N + tankTrackPh[tr.si]) % TREAD.P) + TREAD.P) % TREAD.P;
            const pz = treadPose(sPos); tr.mesh.position.set(tr.x === undefined ? tr.side * 1.84 : tr.x, pz[0], pz[1]); tr.mesh.rotation.x = pz[2];
          });
          // Heavy suspension compresses under acceleration and rocks over rough ground.
          const throttle = Math.min(1, speedNow / Math.max(1, TANK_MODELS[state.selectedTankIdx].speed));
          tankRecoil = Math.max(0, tankRecoil - dt * 3.2);
          const rk = tankRecoil * tankRecoil;
          vehicleRig.position.y = Math.sin(t * (movingTank ? 12 : 2.2)) * (movingTank ? 0.075 : 0.018);
          vehicleRig.position.z = -rk * 0.16;
          vehicleRig.rotation.z = THREE.MathUtils.lerp(vehicleRig.rotation.z,
            -Math.max(-0.055, Math.min(0.055, player.velX * 0.004)), 5 * dt);
          vehicleRig.rotation.x = THREE.MathUtils.lerp(vehicleRig.rotation.x, -throttle * 0.025 - rk * 0.05, 4 * dt);
          if (tankGun) {
            tankGun.position.z = 0.9 - rk * 0.8;
            if (tankFlash) tankFlash.scale.setScalar(tankRecoil > 0.8 ? 0.25 + (tankRecoil - 0.8) * 6 : 0.001);
          }
          if (tankTurret) {
            let nearest = null, nearestDist = 150;
            enemies.forEach(en => {
              if (en.hp <= 0) return;
              const d = en.root.position.distanceTo(player.root.position);
              if (d < nearestDist) { nearestDist = d; nearest = en; }
            });
            if (nearest) {
              const worldAim = Math.atan2(nearest.root.position.x - player.root.position.x, nearest.root.position.z - player.root.position.z);
              let localAim = worldAim - player.root.rotation.y;
              while (localAim > Math.PI) localAim -= Math.PI * 2;
              while (localAim < -Math.PI) localAim += Math.PI * 2;
              tankTurret.rotation.y += (Math.max(-1.15, Math.min(1.15, localAim)) - tankTurret.rotation.y) * Math.min(1, 2.8 * dt);
              if (tankGun) tankGun.rotation.x += ((-Math.atan2(nearest.root.position.y + 1 - (player.root.position.y + 1.9), Math.max(8, nearestDist))) - tankGun.rotation.x) * Math.min(1, 3 * dt);
            } else {
              tankTurret.rotation.y = Math.sin(t * 0.38) * 0.24;
              if (tankGun) tankGun.rotation.x *= (1 - Math.min(1, 3 * dt));
            }
          }
          tankExhaustTimer -= dt;
          if (movingTank && tankExhaustTimer <= 0) {
            tankExhaustTimer = 0.18;
            const exhaustPos = player.root.position.clone().add(new THREE.Vector3(0, 1.1, 0))
              .add(new THREE.Vector3(-Math.sin(player.root.rotation.y) * 1.6, 0, -Math.cos(player.root.rotation.y) * 1.6));
            spawnDust(exhaustPos, 0x94a3b8, 1);
          }
        } else if (state.vehicleType === 'mech' && mechRig) {
          const Rg = mechRig, speedNow = Math.hypot(player.velX, player.velZ), moving = speedNow > 0.8, fl = !!state.mechFlying;
          // Transformation progress: 0 = walker, 1 = flight mode (1.2s, staged).
          Rg.tf = Math.max(0, Math.min(1, Rg.tf + (fl ? 1 : -1) * dt / 1.2));
          const a = fxSS(0, 0.55, Rg.tf), b = fxSS(0.4, 1, Rg.tf);
          Rg.walkAmt += (((moving && !fl) ? 1 : 0) - Rg.walkAmt) * Math.min(1, 8 * dt);
          Rg.phase += dt * (6 + speedNow * 0.35);
          const w = Rg.walkAmt * (1 - a);
          vehicleRig.position.y = 0; vehicleRig.rotation.set(0, 0, 0);
          // --- body: footfall bob while walking, forward pitch + lift when transformed ---
          Rg.pivot.rotation.x = b * 1.32 + Math.sin(t * 2.2) * 0.02 * b;
          Rg.pivot.rotation.z = THREE.MathUtils.lerp(Rg.pivot.rotation.z, -Math.max(-0.06, Math.min(0.06, player.velX * 0.005)), 5 * dt);
          let lunge = 0, twist = Math.sin(Rg.phase) * -0.09 * w;
          // --- legs: hip swing, knee lift, flat foot; fold back and join in flight ---
          Rg.legs.forEach((L, i) => {
            const ph = Rg.phase + (i ? Math.PI : 0), s = Math.sin(ph), c = Math.cos(ph);
            L.hip.rotation.x = -s * 0.62 * w + a * 0.2;
            L.hip.rotation.z = -L.side * a * 0.12;
            L.knee.rotation.x = Math.max(0, c) * 0.95 * w + a * 0.12;
            L.foot.rotation.x = -(L.hip.rotation.x + L.knee.rotation.x) * 0.9 + a * 0.6;
          });
          Rg.pivot.position.y = 2.15 + b * 1.25 + (fl ? Math.sin(t * 3) * 0.1 : Math.abs(Math.sin(Rg.phase)) * 0.11 * w + Math.sin(t * 3.2) * 0.02);
          // --- arms: counter-swing, rifle raise while firing, tuck back when transformed ---
          Rg.fireT = isFiring ? 0.35 : Math.max(0, Rg.fireT - dt);
          Rg.aim += ((Rg.fireT > 0 ? 1 : 0) - Rg.aim) * Math.min(1, 10 * dt);
          Rg.arms.forEach((A, i) => {
            const swing = Math.sin(Rg.phase + (A.side > 0 ? Math.PI : 0)) * 0.5 * w;
            let sx = swing + Math.sin(t * 1.6 + i) * 0.02, ex = -0.15 - Math.max(0, -swing) * 0.5, sz = A.side * 0.06;
            if (A.side > 0) {
              sx = fxMix(sx - 0.3, -1.35 + Math.sin(t * 38) * 0.02 * Rg.fireT, Rg.aim); ex = fxMix(ex - 0.2, -0.1, Rg.aim);
            }
            sx = fxMix(sx, 0.25, a); ex = fxMix(ex, -0.2, a); sz = fxMix(sz, A.side * 0.15, a);
            if (A.side > 0 && Rg.bladeT > 0) {                       // beam-saber slash: windup -> cut -> recover
              const p = 1 - Rg.bladeT / 0.7; Rg.bladeT = Math.max(0, Rg.bladeT - dt);
              if (p >= 0.3 && Rg.bladeHit) { Rg.bladeHit = false; mechBladeStrike(); }
              if (p < 0.28) { const u = fxSS(0, 1, p / 0.28); sx = fxMix(sx, -2.7, u); ex = fxMix(ex, -0.35, u); twist = fxMix(twist, -0.5, u); sz = fxMix(sz, 0.5, u); }
              else if (p < 0.6) { const u = (p - 0.28) / 0.32, e = 1 - (1 - u) * (1 - u); sx = fxMix(-2.7, -0.55, e); ex = fxMix(-0.35, -0.15, e); twist = fxMix(-0.5, 0.7, e); sz = fxMix(0.5, -0.1, e); lunge = e; }
              else { const u = fxSS(0, 1, (p - 0.6) / 0.4); sx = fxMix(-0.55, sx, u); ex = fxMix(-0.15, ex, u); twist = fxMix(0.7, twist, u); sz = fxMix(-0.1, sz, u); lunge = 1 - u; }
              Rg.beam.scale.y = Math.max(0.001, p < 0.12 ? p / 0.12 : p > 0.86 ? (1 - p) / 0.14 : 1);
              Rg.bladeRoot.visible = true; Rg.rifle.visible = false;
              if (Rg.bladeT === 0) { Rg.bladeRoot.visible = false; Rg.rifle.visible = true; Rg.beam.scale.y = 0.001; }
            }
            A.sh.rotation.set(sx, 0, sz); A.fore.rotation.x = ex;
          });
          Rg.torso.rotation.y = twist; Rg.torso.rotation.x = b * 0.12 + Math.sin(t * 1.4) * 0.012;
          Rg.pivot.position.z = lunge * 0.9;
          // --- head & flight binders (wings) unfold; pilot hides during flight ---
          Rg.head.rotation.y = Math.sin(t * 0.85) * 0.12 * (1 - b); Rg.head.rotation.x = -b * 1.0 + Math.sin(t * 1.6) * 0.025;
          Rg.binders.forEach((B, i) => {
            B.hinge.rotation.z = B.side * (0.12 + b * 1.25); B.hinge.rotation.x = -0.16 - b * 0.5 + Math.sin(t * 5 + i) * 0.03 * b;
            B.hinge.scale.y = 1 + b * 0.55;
          });
          player.visual.visible = Rg.tf < 0.25;
          // --- thruster flames ---
          mechJetFlames.forEach((flame, i) => {
            flame.visible = fl || moving || Rg.tf > 0.02;
            const power = fl ? 0.5 + b * 0.9 : moving ? 0.5 : Rg.tf > 0.02 ? Rg.tf : 0;
            const flicker = power * (0.86 + Math.sin(t * 34 + i * 2.1) * 0.16 + Math.random() * 0.08);
            flame.scale.set(0.9 + flicker * 0.12, Math.max(0.05, flicker), 0.9 + flicker * 0.12);
            flame.material.opacity = power > 0 ? 0.72 + Math.sin(t * 25 + i) * 0.2 : 0;
          });
          // --- footfalls: dust + camera thump when a foot plants ---
          const stepIdx = Math.floor(Rg.phase / Math.PI);
          if (Rg.walkAmt > 0.6 && stepIdx !== Rg.lastStep) {
            spawnDust(player.root.position.clone().add(new THREE.Vector3(0, 0.15, 0)), 0x67e8f9, 2);
            state.screenShake = Math.max(state.screenShake || 0, 0.035);
          }
          Rg.lastStep = stepIdx;
        } else if (state.vehicleType === 'boat') {
          const boatSpeed = Math.hypot(player.velX, player.velZ);
          const speedRatio = Math.min(1, boatSpeed / Math.max(1, BOAT_MODELS[state.selectedBoatIdx].speed));
          vehicleRig.position.y = Math.sin(t * 2.8) * (0.035 + speedRatio * 0.025);
          vehicleRig.rotation.y = Math.sin(t * 1.4) * 0.018;
          vehicleRig.rotation.z = Math.sin(t * 2.2 + player.root.position.x * 0.025) * (0.018 + speedRatio * 0.025);
          vehicleRig.rotation.x = Math.sin(t * 1.7 + player.root.position.z * 0.018) * 0.012;
          boatPropellers.forEach((prop, i) => {
            prop.rotation.z += dt * (8 + speedRatio * 38) * (i === 0 ? 1 : -1);
          });
          boatWakeTimer -= dt;
          if (boatSpeed > 2.2 && boatWakeTimer <= 0) {
            boatWakeTimer = 0.09;
            const wake = player.root.position.clone().add(new THREE.Vector3(
              -Math.sin(player.root.rotation.y) * (2.6 + speedRatio),
              0.15,
              -Math.cos(player.root.rotation.y) * (2.6 + speedRatio)
            ));
            spawnDust(wake, 0x7dd3fc, 2);
          }
        } else {
          vehicleRig.position.y += (0 - vehicleRig.position.y) * Math.min(1, 8 * dt);
        }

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

        let shockwaveWrite = 0;
        for (let i = 0; i < shockwaves.length; i++) {
          const sw = shockwaves[i];
          sw.age += dt;
          const p = sw.age / sw.maxAge;
          sw.mesh.scale.setScalar(1 + p * sw.maxScale);
          if (p >= 1) {
            levelGroup.remove(sw.mesh);
            continue;
          }
          shockwaves[shockwaveWrite++] = sw;
        }
        shockwaves.length = shockwaveWrite;

        let particleWrite = 0;
        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          pt.life -= dt;
          pt.mesh.position.addScaledVector(pt.vel, dt);
          if (pt.spark) {
            pt.vel.y -= 15 * dt;
            pt.vel.multiplyScalar(Math.max(0, 1 - 2.1 * dt));
            pt.mesh.rotation.x += (pt.spin || 0) * dt;
            pt.mesh.scale.multiplyScalar(Math.max(0.05, 1 - 2.0 * dt));
          } else {
            pt.mesh.scale.setScalar(Math.max(0.05, pt.life * 2.2));
          }
          if (pt.life <= 0) {
            levelGroup.remove(pt.mesh);
            continue;
          }
          particles[particleWrite++] = pt;
        }
        particles.length = particleWrite;

        // Distinct per-character animation feel for all enemies!
        if (window.NUGGIE_CHARACTERS) {
          for (let i = 0; i < enemies.length; i++) {
            const en = enemies[i];
            if (en && en.hp > 0 && en.feel) window.NUGGIE_CHARACTERS.animateFeel(en, dt, t + i * 0.7);
          }
        }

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

        state.shakeTrauma = Math.max(0, (state.shakeTrauma || 0) - dt * 1.9);
        if (state.screenShake > 0) {
          state.screenShake = Math.max(0, state.screenShake - dt);
          state.shakeTrauma = Math.max(state.shakeTrauma, state.screenShake * 0.85);
          desiredCam.x += (Math.random() - 0.5) * state.screenShake * 2.4;
          desiredCam.y += (Math.random() - 0.5) * state.screenShake * 2.4;
          desiredCam.z += (Math.random() - 0.5) * state.screenShake * 1.2;
        }

        scopeUpdate(dt, t, desiredCam, focusTarget);

        const sprintFov = (state.vehicleType === 'none' || state.vehicleType === 'tank')
          ? Math.min(1, Math.hypot(player.velX || 0, player.velZ || 0) / 13) * 7 : 0;
        const targetFov = SC.on
          ? scopeFov()
          : (state.sector === 2 && racingState.boostTimer > 0)
          ? 82
          : (state.vehicleType === 'mech' && state.mechFlying)
          ? 72
          : 58 + sprintFov + (state.fovKick || 0);
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov += (targetFov - camera.fov) * 7.5 * dt;
          camera.updateProjectionMatrix();
        }

        animUpdate(dt, t);
        comboDecay(dt);

        // FX: follow-camera sky/sun, following shadow frustum, planar water reflection
        skyDome.position.set(camera.position.x, 0, camera.position.z);
        fxSkyMat.uniforms.time.value = t; fxWaterMat.uniforms.time.value = t; fxWind.value = t;
        FXW.a = 0.6 + 0.5 * Math.sin(t * 0.03) + 0.2 * Math.sin(t * 0.11);
        FXW.s = Math.max(1.5, 5 + 2.5 * Math.sin(t * 0.07) + 1.5 * Math.sin(t * 0.31 + 1) + 2.5 * Math.max(0, Math.sin(t * 0.9 + Math.sin(t * 0.17) * 3)));
        FXW.x = Math.sin(FXW.a); FXW.z = -Math.cos(FXW.a);
        fxWindU.value.set(FXW.x, FXW.z, FXW.s / 6); fxWaterMat.uniforms.amp.value = fxAmp();
        if (fxWaterMesh) { fxWaterMesh.position.x = Math.round(camera.position.x / 5) * 5; fxWaterMesh.position.z = Math.round(camera.position.z / 5) * 5; }
        fxLeaves.visible = state.sector === 0 || state.sector === 1; fxLeaves.position.copy(player.root.position);
        { const gz = fxWindU.value.z;
          for (let i = 0; i < fxSwayers.length; i++) { const o = fxSwayers[i]; if (!o.parent) continue; const ph = o.userData.ph;
            o.rotation.z = Math.sin(t * 1.3 + ph) * 0.03 * (0.5 + gz) + FXW.x * 0.035 * gz;
            o.rotation.x = Math.cos(t * 1.1 + ph * 1.3) * 0.025 * (0.5 + gz) + FXW.z * 0.035 * gz; } }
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
        starField.position.copy(camera.position);
        if (state.sector === 0) dnTick(dt, t); else if (dnOn) { dnOn = false; dnReset(); }
        sunDisc.position.copy(camera.position).addScaledVector(SUN_DIR, 380); sunHalo.position.copy(sunDisc.position);
        dirLight.position.copy(player.root.position).add(SUN_OFF); dirLight.target.position.copy(player.root.position);
        if ((fxN++ % 30) === 0) fxFlag();
        // PERF: refresh shadow map every other frame instead of every frame
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = (window.__PERF ? __PERF.shadow(fxN) : (fxN % 2 === 0));
        // PERF: Only run expensive planar water double-render in PS5 Ultra when near the northern sea!
        if (GFX.mode === 'ultra' && state.sector === 0 && player.root.position.z < -65 && fxWaterMesh && fxWaterMesh.parent && (window.__PERF ? __PERF.water(fxN) : (fxN % 3 === 0))) {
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
        updateFxLights(dt);
        if (state.vehicleType === 'mech' && state.mechFlying && (fxN % 3) === 0) {
          fxLightPulse(player.root.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0x60a5fa, 2.6, 13, 0.16);
        }
        if (GFX.postOK && composer) composer.render(dt); else renderer.render(scene, camera);

        // Project 3D-to-2D Floating Labels for Central Camp Hub Tycoon Pads & Collector
        if (state.sector === 0 && hubDefenseState.active) {
          if (hubDefenseState.collectorTag) {
            const pos = hubDefenseState.collectorPos;
            const dx = camera.position.x - pos.x, dy = camera.position.y - pos.y, dz = camera.position.z - pos.z;
            if (projectHubLabel(pos.x, pos.y + 1.35, pos.z) && dx * dx + dy * dy + dz * dz < 12 * 12) {
              hubDefenseState.collectorTag.style.display = 'block';
              hubDefenseState.collectorTag.style.left = `${(hubLabelProjection.x * 0.5 + 0.5) * window.innerWidth}px`;
              hubDefenseState.collectorTag.style.top = `${(-hubLabelProjection.y * 0.5 + 0.5) * window.innerHeight}px`;
              if (hubDefenseState.collectorTag.__lastBankedCoins !== state.hubBankedCoins) {
                hubDefenseState.collectorTag.__lastBankedCoins = state.hubBankedCoins;
                hubDefenseState.collectorTag.innerHTML = `<div class="px-2 py-0.5 rounded-md bg-emerald-950/90 border border-emerald-400 shadow-lg"><div class="font-black text-[9px] text-emerald-300 leading-tight">COLLECT COINS</div><div class="text-[11px] font-black text-white">🪙 ${state.hubBankedCoins.toLocaleString()}</div></div>`;
              }
            } else {
              hubDefenseState.collectorTag.style.display = 'none';
            }
          }

          for (let i = 0; i < hubDefenseState.pads.length; i++) {
            const pad = hubDefenseState.pads[i];
            if (!pad.tagEl) continue;
            const dx = camera.position.x - pad.x, dy = camera.position.y - 1.25, dz = camera.position.z - pad.z;
            const distSq = dx * dx + dy * dy + dz * dz;
            if (projectHubLabel(pad.x, 1.25, pad.z) && distSq < 12 * 12) {
              pad.tagEl.style.display = 'block';
              pad.tagEl.style.left = `${(hubLabelProjection.x * 0.5 + 0.5) * window.innerWidth}px`;
              pad.tagEl.style.top = `${(-hubLabelProjection.y * 0.5 + 0.5) * window.innerHeight}px`;
              pad.tagEl.style.opacity = '1';
            } else {
              pad.tagEl.style.display = 'none';
            }
          }
        }
      }

      window.addEventListener('resize', () => {
        const w = window.innerWidth || 800;
        const h = window.innerHeight || 600;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        resizePost();
        drawScope();
      });

      drawScope();
      canvas.addEventListener('wheel', e => {
        if (SC.on) { e.preventDefault(); scopeStep(e.deltaY < 0 ? 1 : -1); }
        else if (document.pointerLockElement === canvas && state.vehicleType === 'none' && ![2, 3, 4, 6].includes(state.sector)) {
          e.preventDefault(); toggleWeaponMode();
        }
      }, { passive: false });
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      window.addEventListener('keydown', e => { if (e.key.toLowerCase() === 'z' && SC.on) scopeStep(SC.zi >= SC.mags.length - 1 ? -9 : 1); });
      window.NUGGIE_API = {
        THREE, state, scene, levelGroup, player, camera,
        get enemies() { return enemies; },
        set enemies(v) { enemies = v; },
        get enemyBullets() { return enemyBullets; },
        set enemyBullets(v) { enemyBullets = v; },
        get chests() { return chests; },
        get clues() { return clues; },
        get seaShips() { return seaShips; },
        get camYaw() { return camYaw; },
        SECTOR_NAMES, GUN_MODELS, MELEE_MODELS, MOD_MODELS, TANK_MODELS, MECH_MODELS, BOAT_MODELS, NUGGIE_SKINS,
        AP, UPG, META,
        hubDefenseState, racingState, horrorState, fifaState, parkourState, gardenState, parkState,
        get kaijuState() { return kaijuState; },
        get trainState() { return trainState; },
        get mirrorState() { return mirrorState; },
        dirLight, hemiLight, rimLight, skyDome,
        spawnEnemy, damageEnemy, spawnShockwave, spawnSparks, spawnDust, fxLightPulse,
        createNuggieCharacter, getTerrainHeight, rebuildEquippedWeaponMeshes, rebuildVehicleMesh,
        buildSectorSafely, updateHud, showToast, sfx,
        clearAllEnemies: () => {
          enemies.forEach(en => { if (en.root) levelGroup.remove(en.root); });
          enemies.length = 0;
          enemyBullets.forEach(eb => { if (eb.mesh) levelGroup.remove(eb.mesh); });
          enemyBullets.length = 0;
          document.getElementById('boss-hud')?.classList.remove('active');
        },
        resetCooldowns: () => {
          tankAbilityCooldown = 0; mechFlightCooldown = 0; boatAbilityCooldown = 0; AP.nova = 0;
        },
        addUpgradeStars: (n) => {
          AP.ap = (AP.ap || 0) + n;
          try { localStorage.setItem('nuggies_ap_v1', JSON.stringify(AP)); } catch (e) {}
        },
        getTotalUpgradeLevels: () => Object.values(AP.up || {}).reduce((a, b) => a + (b || 0), 0)
      };
      try { window.dispatchEvent(new CustomEvent('nuggie-api-ready')); } catch (e) {}

      window.addEventListener('studio-intro-ended', maybeStartRuntime);
      buildSectorSafely(0);
      maybeStartRuntime();
    });
