/* MJ Harbor v0.2 — 시간 따라 바뀌는 MJ 항구 머리 그림
   MJ Tinkering Lab in collaboration with Claude · 2026-12-27
   MJHarbor.mount(요소, { base:'그림 폴더 주소/', focusY:0.5, button:true })
   시험: 주소 끝에 ?harbor=18:20 (그 시각으로) · ?harbor=cycle (하루를 60초에) */
(function () {
  'use strict';
  var LAT = 37.5665, LON = 126.978, TZ = 540;           // 서울, KST(+9h)

  /* ---------- 해 뜨고 지는 시각 (NOAA 간이식, 서울 분 단위) ---------- */
  function sunTimes(d) {
    var start = Date.UTC(d.getUTCFullYear(), 0, 1), doy = Math.floor((d - start) / 864e5) + 1;
    var g = 2 * Math.PI / 365 * (doy - 1);
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var de = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var la = LAT * Math.PI / 180;
    var ha = Math.acos(Math.cos(90.833 * Math.PI / 180) / (Math.cos(la) * Math.cos(de)) - Math.tan(la) * Math.tan(de)) * 180 / Math.PI;
    return { rise: 720 - 4 * (LON + ha) - eq + TZ, set: 720 - 4 * (LON - ha) - eq + TZ };
  }
  function seoulMinutes(d) { return ((d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + TZ) % 1440 + 1440) % 1440; }
  function ss(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function bell(a, p, b, x) { return x < p ? ss(a, p, x) : 1 - ss(p, b, x); }

  /* 시각(분) → 장면 값. n: 어두움 · p: 불 켜진 정도 · dk: 노을 · dw: 새벽빛 */
  function phase(m, sun) {
    var sr = sun.rise, st = sun.set;
    var n = m < 720 ? 1 - ss(sr - 60, sr + 12, m) : ss(st - 12, st + 55, m);
    var p = m < 720 ? 1 - ss(sr - 45, sr + 8, m) : ss(st - 30, st + 45, m);
    var sleep = m < 720 ? ss(60, 150, m) * (1 - ss(270, 330, m)) : 0;   // 새벽엔 객실 일부가 잠들어요
    p *= 1 - 0.28 * sleep;
    var dk = bell(st - 95, st - 4, st + 40, m), dw = bell(sr - 55, sr + 4, sr + 60, m);
    return { n: n, p: p, dk: Math.max(dk, dw), dw: dw > dk ? 1 : 0 };
  }

  var VS = 'attribute vec2 a;varying vec2 p;void main(){p=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  var FS = [
    'precision highp float;varying vec2 p;',
    'uniform sampler2D D,N,L,M;uniform vec4 C;uniform float t,n,lp,dk,dw,mo,hz;',
    'float h(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5453);}',
    'float ns(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}',
    'float on(float o){return smoothstep(o-.05,o+.005,lp);}',
    'void main(){vec2 v=C.xy+p*C.zw;vec3 m=texture2D(M,v).rgb;float w=m.r,sk=smoothstep(.2,.45,m.b),cl=clamp(m.b*2.-1.,0.,1.);',
    ' vec2 q=v*vec2(1264.,842.);float z=clamp((v.y-hz)/.6,.15,1.2);vec2 e=q/z;',
    ' vec2 o=vec2(ns(e*vec2(.05,.16)+vec2(t*.30,t*.18))-.5,ns(e*vec2(.045,.17)+vec2(-t*.24,t*.26)+9.)-.5)*vec2(2.4,1.6)*z*w*mo/vec2(1264.,842.);',
    ' float gl=ns(e*vec2(.12,.40)+vec2(t*.45,-t*.3))*ns(e*vec2(.17,.55)+vec2(-t*.4,t*.35)+31.);float sp=smoothstep(.30,.62,gl)*mo;',
    ' vec3 d=texture2D(D,v+o).rgb;d+=w*sp*vec3(.07,.075,.07);',
    /* 노을 · 새벽빛 */
    ' vec3 warm=mix(vec3(1.07,.86,.70),vec3(.92,.86,.98),dw);vec3 dg=mix(d,d*warm*.93,dk);',
    ' float yt=clamp(v.y/hz,0.,1.);vec3 sTop=mix(vec3(.30,.33,.62),vec3(.36,.42,.70),dw),sBot=mix(vec3(1.,.62,.36),vec3(1.,.74,.70),dw);',
    ' vec3 sc=mix(sTop,sBot,pow(yt,1.6));sc=mix(sc,mix(vec3(1.,.78,.62),vec3(.98,.86,.90),dw),cl*.85);',
    ' dg=mix(dg,sc,sk*dk*.82);vec3 wd=d*mix(vec3(.92,.84,1.02),vec3(.95,.90,1.04),dw)+mix(vec3(.10,.03,.05),vec3(.07,.04,.07),dw)*smoothstep(.15,.7,1.-(v.y-hz)/.5);dg=mix(dg,wd,w*dk*.85);',
    /* 밤 */
    ' vec3 nc=texture2D(N,v+o).rgb;nc+=w*sp*vec3(.010,.022,.045);',
    ' nc*=1.+sk*(1.-cl)*.35*(ns(q*.9+t*2.)-.5);',
    ' vec3 c=mix(dg,nc,smoothstep(0.,1.,n));',
    /* 불빛 + 물에 비친 불빛 */
    ' vec3 l=texture2D(L,v).rgb*1.5;c+=l*on(m.g);',
    ' if(w>.05&&lp>0.){vec3 r=vec3(0.);for(int k=1;k<8;k++){float fk=float(k);vec2 u=v-vec2((ns(vec2(q.y*.08+fk,t*.7))-.5)*.004*mo,fk*.0055);',
    '  r+=texture2D(L,u).rgb*on(texture2D(M,u).g)*(1.-fk/8.);}c+=r*w*.34*lp*(.8+.4*ns(q*vec2(.05,.4)+t));}',
    ' gl_FragColor=vec4(c,1.);}'
  ].join('\n');

  function mount(el, opt) {
    opt = opt || {};
    var base = opt.base || '';
    var small = Math.min(screen.width, screen.height) < 820 || matchMedia('(pointer:coarse)').matches;
    var sfx = (small || el.clientWidth * Math.min(devicePixelRatio || 1, 1.5) < 1500) ? '-m' : '';   // 작은 화면엔 작은 그림 (계단 현상 방지)
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var motion = !small && !still;
    var q = (location.search.match(/[?&]harbor=([^&]+)/) || [])[1];

    var cv = document.createElement('canvas');
    cv.className = 'mj-harbor';
    cv.setAttribute('aria-hidden', 'true');
    el.appendChild(cv);
    var gl = cv.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) { cv.remove(); return fallback(el, base, sfx, q); }

    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(o); return o; }
    var P = gl.createProgram();
    try { gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); } catch (e) { console.error(e); cv.remove(); return fallback(el, base, sfx, q); }
    gl.linkProgram(P); gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var al = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['D', 'N', 'L', 'M', 'C', 't', 'n', 'lp', 'dk', 'dw', 'mo', 'hz'].forEach(function (k) { U[k] = gl.getUniformLocation(P, k); });
    gl.uniform1f(U.mo, motion ? 1 : 0); gl.uniform1f(U.hz, 0.196);
    ['D', 'N', 'L', 'M'].forEach(function (k, i) { gl.uniform1i(U[k], i); });

    var have = {}, want = {};
    function tex(i, url, key) {
      if (want[key]) return want[key];
      return want[key] = new Promise(function (res, rej) {
        var im = new Image(); im.crossOrigin = 'anonymous';
        im.onload = function () {
          gl.activeTexture(gl.TEXTURE0 + i); var tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
          gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
          [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, key === 'M' ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, key === 'M' ? gl.NEAREST : gl.LINEAR]]
            .forEach(function (a) { gl.texParameteri(gl.TEXTURE_2D, a[0], a[1]); });
          have[key] = 1; res(); kick();
        };
        im.onerror = rej; im.src = base + url;
      });
    }
    function needNight() { tex(1, 'night' + sfx + '.webp', 'N'); tex(2, 'lights' + sfx + '.webp', 'L'); }

    var focusY = opt.focusY == null ? 0.5 : opt.focusY;
    function size() {
      var w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      var r = Math.min(devicePixelRatio || 1, small ? 2 : 1.5);
      cv.width = Math.round(w * r); cv.height = Math.round(h * r); gl.viewport(0, 0, cv.width, cv.height);
      var A = 1.5, B = w / h, x = 1, y = 1; if (B > A) y = A / B; else x = B / A;
      gl.uniform4f(U.C, (1 - x) / 2, (1 - y) * focusY, x, y); kick();
    }
    addEventListener('resize', size);

    /* 시계: 실제 서울 시각, 또는 시험·미리보기용 가상 시각 */
    var fixed = null, cycle = false, anim = null;
    if (q === 'cycle') cycle = true;
    else if (q && /^\d{1,2}:\d{2}$/.test(q)) { var hm = q.split(':'); fixed = +hm[0] * 60 + +hm[1]; }
    var t0 = performance.now();
    function nowMin() {
      if (anim) {
        var k = Math.min(1, (performance.now() - anim.s) / anim.d), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        var m = ((anim.a + anim.span * e) % 1440 + 1440) % 1440; if (k >= 1) { fixed = anim.to; anim = null; } return m;
      }
      if (cycle) return (720 + (performance.now() - t0) / 60000 * 1440) % 1440;
      return fixed != null ? fixed : seoulMinutes(new Date());
    }
    var sun = sunTimes(new Date()), cur = null;

    var raf = 0, visible = true, lastDraw = 0, T = 0, lastT = performance.now();
    function frame(x) {
      raf = 0;
      var d = Math.min(.05, (x - lastT) / 1000); lastT = x; if (motion) T += d;
      var m = nowMin(); cur = phase(m, sun); cur.m = m;
      if (cur.n > 0.001 || cur.dk > 0.3) needNight();
      if (!have.D || !have.M) return;
      var night = have.N && have.L;
      gl.uniform1f(U.t, T); gl.uniform1f(U.n, night ? cur.n : 0); gl.uniform1f(U.lp, night ? cur.p : 0);
      gl.uniform1f(U.dk, cur.dk); gl.uniform1f(U.dw, cur.dw);
      gl.drawArrays(gl.TRIANGLES, 0, 3); lastDraw = x;
      if (!cv.classList.contains('on')) cv.classList.add('on');
      if (btn) { var ic = icon(); if (btn.textContent !== ic) btn.textContent = ic; }
      if (opt.onPhase) opt.onPhase(cur, sun);
      if (visible && (motion || anim || cycle)) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }
    setInterval(function () { sun = sunTimes(new Date()); if (scene && !anim && fixed != null) fixed = sceneMin(scene); kick(); }, 30000);
    document.addEventListener('visibilitychange', function () { visible = !document.hidden; if (visible) kick(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting && !document.hidden; if (visible) kick(); }).observe(cv);

    /* 장면 고르기: Auto · Dawn · Day · Sunset · Night — 고른 장면은 이 브라우저가 기억해요 (자동을 누르면 지워짐) */
    var KEY = 'mj-harbor-scene', btn = null, menu = null;
    var SCENES = [['auto', 'Auto'], ['dawn', 'Dawn'], ['day', 'Day'], ['dusk', 'Sunset'], ['night', 'Night']];
    function sceneMin(k) { return k === 'dawn' ? sun.rise + 2 : k === 'day' ? 13 * 60 : k === 'dusk' ? sun.set - 6 : k === 'night' ? 21 * 60 + 30 : null; }
    function load() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
    function store(k) { try { if (k === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, k); } catch (e) {} }
    var scene = load(); if (!sceneMin(scene)) scene = null;
    if (scene && fixed == null && !cycle) fixed = sceneMin(scene);
    function go(k) {
      needNight(); cycle = false;
      var from = cur ? cur.m : nowMin(), to = k === 'auto' ? seoulMinutes(new Date()) : sceneMin(k);
      var span = ((to - from) % 1440 + 1440) % 1440; if (span > 720) span -= 1440;        // 가까운 쪽으로 시간을 돌려요
      anim = { a: from, to: k === 'auto' ? null : to, span: span, s: performance.now(), d: still ? 1 : Math.max(2500, Math.abs(span) / 600 * 7000) };
      scene = k === 'auto' ? null : k; store(k); paintMenu(); kick();
    }
    function icon() { return !cur ? '☾' : cur.n > .5 ? '☾' : cur.dk > .35 ? '◒' : '☀'; }
    function paintMenu() {
      if (!menu) return;
      [].forEach.call(menu.children, function (b) { b.setAttribute('aria-pressed', String((scene || 'auto') === b.dataset.k)); });
      btn.classList.toggle('pinned', !!scene);
    }
    if (opt.button !== false) {
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mj-harbor-btn';
      btn.setAttribute('aria-label', 'Harbor scene'); btn.setAttribute('aria-expanded', 'false'); btn.textContent = '☾';
      menu = document.createElement('div'); menu.className = 'mj-harbor-menu'; menu.hidden = true; menu.setAttribute('translate', 'no'); menu.classList.add('notranslate');
      SCENES.forEach(function (s) {
        var b = document.createElement('button'); b.type = 'button'; b.dataset.k = s[0]; b.textContent = s[1];
        b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); go(s[0]); setTimeout(function () { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }, 450); });
        menu.appendChild(b);
      });
      btn.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation(); needNight();
        menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden));
      });
      document.addEventListener('click', function (ev) { if (!menu.hidden && !menu.contains(ev.target)) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
      document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !menu.hidden) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); } });
      el.appendChild(menu); el.appendChild(btn); paintMenu();
    }
    var api = {
      set: function (m) { anim = null; cycle = false; fixed = m; kick(); },
      live: function () { anim = null; cycle = false; fixed = null; kick(); },
      cycle: function () { anim = null; fixed = null; cycle = true; t0 = performance.now(); needNight(); kick(); },
      sun: function () { return sun; },
      focus: function (y) { focusY = y; size(); }
    };
    tex(0, 'day' + sfx + '.webp', 'D'); tex(3, 'data.webp', 'M');
    size(); return api;
  }

  /* WebGL이 없을 때: 낮·밤 두 그림을 부드럽게 겹치기 */
  function fallback(el, base, sfx, q) {
    var d = document.createElement('div'); d.className = 'mj-harbor mj-harbor-fb on';
    d.style.backgroundImage = 'url(' + base + 'night' + sfx + '.webp)';
    el.appendChild(d);
    function upd() { var m = seoulMinutes(new Date()); if (q && /^\d{1,2}:\d{2}$/.test(q)) { var a = q.split(':'); m = +a[0] * 60 + +a[1]; } d.style.opacity = phase(m, sunTimes(new Date())).n; }
    upd(); setInterval(upd, 60000);
    return { set: function () {}, live: function () {}, cycle: function () {}, sun: function () { return sunTimes(new Date()); } };
  }

  window.MJHarbor = { mount: mount, sunTimes: sunTimes, phase: phase };
})();
