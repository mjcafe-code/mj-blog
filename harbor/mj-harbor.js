/* MJ Harbor v1.0 — 시간 따라 바뀌는 MJ 항구 머리 그림 (MJ가 그린 다섯 장면)
   MJ Tinkering Lab in collaboration with Claude · 2026-12-28
   Dawn · Sunrise · Day · Sunset · Night 다섯 그림이 서울의 실제 해 뜨고 지는 시각을 따라 부드럽게 바뀝니다.
   MJHarbor.mount(요소, { base:'그림 폴더 주소/', focusY:0.5, button:true })
   시험: 주소 끝에 ?harbor=18:20 (그 시각으로) · ?harbor=cycle (하루를 60초에) */
(function () {
  'use strict';
  var LAT = 37.5665, LON = 126.978, TZ = 540;            // 서울, KST(+9h)
  var VER = '1.0';
  var SCENES = [                                           // 순서 = 하루의 차례
    { k: 'dawn',    name: 'Dawn',    file: 'h1-dawn',    icon: '\u25D2' },
    { k: 'sunrise', name: 'Sunrise', file: 'h2-sunrise', icon: '\u2600' },
    { k: 'day',     name: 'Day',     file: 'h3-day',     icon: '\u2600' },
    { k: 'sunset',  name: 'Sunset',  file: 'h4-sunset',  icon: '\u25D2' },
    { k: 'night',   name: 'Night',   file: 'h5-night',   icon: '\u263E' }
  ];
  var FADE = 0;                                            // 시간으로 겹치지 않음 (바뀌는 순간 2.4초 페이드)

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

  /* 장면이 시작하는 시각(분). 앞뒤 FADE/2 분 동안 이전 장면과 겹칩니다.
     Dawn: 해 뜨기 80분 전 · Sunrise: 해 뜨기 15분 전 · Day: 해 뜬 뒤 90분
     Sunset: 해 지기 80분 전 · Night: 해 진 뒤 35분 */
  function starts(sun) { return [sun.rise - 80, sun.rise - 15, sun.rise + 90, sun.set - 80, sun.set + 35]; }
  function wrap(m) { return ((m % 1440) + 1440) % 1440; }
  /* 시각 → { a: 지금 장면, b: 다음 장면, f: 다음 장면 비율 0~1 } */
  function blend(m, sun) {
    var st = starts(sun), n = st.length, cur = n - 1;
    for (var i = 0; i < n; i++) if (wrap(m - st[i]) < wrap(st[(i + 1) % n] - st[i])) { cur = i; break; }
    var nxt = (cur + 1) % n, toNext = wrap(st[nxt] - m), sinceCur = wrap(m - st[cur]), half = FADE / 2;
    if (FADE && toNext < half) return { a: cur, b: nxt, f: 0.5 - toNext / FADE };            // 다음 장면으로 넘어가는 중
    if (FADE && sinceCur < half) return { a: (cur + n - 1) % n, b: cur, f: 0.5 + sinceCur / FADE };   // 막 넘어온 참
    return { a: cur, b: cur, f: 0 };
  }

  function mount(el, opt) {
    opt = opt || {};
    var base = opt.base || '', focusY = opt.focusY == null ? 0.5 : opt.focusY;
    var small = Math.min(screen.width, screen.height) < 820 || el.clientWidth * Math.min(devicePixelRatio || 1, 2) < 1100;
    var sfx = small ? '-m' : '';
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var q = (location.search.match(/[?&]harbor=([^&]+)/) || [])[1];

    /* 겹쳐 놓을 두 장 (아래 A, 위 B) */
    function layer() {
      var d = document.createElement('div');
      d.className = 'mj-harbor';
      d.setAttribute('aria-hidden', 'true');
      d.style.cssText = 'background:center ' + (focusY * 100) + '%/cover no-repeat;transition:opacity ' + (still ? 0 : 2.4) + 's ease';
      el.appendChild(d); return d;
    }
    var A = layer(), B = layer();
    var loaded = {}, shownA = -1, shownB = -1;
    function url(i) { return base + SCENES[i].file + sfx + '.webp?v=' + VER; }
    function load(i, cb) {
      if (loaded[i] === true) return cb && cb();
      if (loaded[i]) return cb && loaded[i].push(cb);
      loaded[i] = cb ? [cb] : [];
      var im = new Image();
      im.onload = im.onerror = function () { var l = loaded[i]; loaded[i] = true; l.forEach(function (f) { f && f(); }); };
      im.src = url(i);
    }
    function setLayer(d, i) { d.style.backgroundImage = 'url("' + url(i) + '")'; }

    /* 시계: 실제 서울 시각, 또는 시험 · 고른 장면 */
    var sun = sunTimes(new Date()), fixed = null, cycle = false, t0 = Date.now();
    if (q === 'cycle') cycle = true;
    else if (q && /^\d{1,2}:\d{2}$/.test(q)) { var hm = q.split(':'); fixed = +hm[0] * 60 + +hm[1]; }
    var KEY = 'mj-harbor-scene', scene = null;
    try { scene = localStorage.getItem(KEY); } catch (e) {}
    var si = -1; SCENES.forEach(function (s, i) { if (s.k === scene) si = i; });
    if (si < 0) scene = null;

    function state() {
      if (scene && fixed == null && !cycle) return { a: si, b: si, f: 0 };
      var m = cycle ? wrap(720 + (Date.now() - t0) / 60000 * 1440) : fixed != null ? fixed : seoulMinutes(new Date());
      return blend(m, sun);
    }
    /* 그림마다 배 위치가 조금씩 달라 오래 겹치면 두 겹으로 보이므로,
       장면이 바뀌는 순간에 2.4초 동안만 새 그림을 서서히 덮습니다. */
    var cur = null, busy = false, want = -1;
    function fadeTo(i) {
      want = i;
      if (busy) return;
      if (shownA < 0) { load(i, function () { setLayer(A, i); shownA = i; A.classList.add('on'); A.style.opacity = 1; }); return; }
      if (i === shownA) return;
      busy = true;
      load(i, function () {
        B.style.transition = 'none'; B.style.opacity = 0; setLayer(B, i); B.classList.add('on');
        void B.offsetWidth; B.style.transition = 'opacity ' + (still ? 0 : 2.4) + 's ease'; B.style.opacity = 1;
        setTimeout(function () {
          setLayer(A, i); shownA = i;
          B.style.transition = 'none'; B.style.opacity = 0; busy = false;
          if (want !== shownA) fadeTo(want);
        }, still ? 30 : 2500);
      });
    }
    function render() {
      var s = state(); cur = s;
      var i = s.f >= 0.5 ? s.b : s.a;
      fadeTo(i);
      if (btn) { var ic = SCENES[i].icon; if (btn.textContent !== ic) btn.textContent = ic; }
      paintMenu();
    }
    function go(k) {
      try { if (k === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, k); } catch (e) {}
      cycle = false; fixed = null;
      scene = k === 'auto' ? null : k;
      si = -1; SCENES.forEach(function (s, i) { if (s.k === scene) si = i; });
      render();
    }

    /* 장면 고르기 버튼: Auto · Dawn · Sunrise · Day · Sunset · Night (고른 장면은 이 브라우저가 기억) */
    var btn = null, menu = null;
    function paintMenu() {
      if (!menu) return;
      [].forEach.call(menu.children, function (b) { b.setAttribute('aria-pressed', String((scene || 'auto') === b.dataset.k)); });
      btn.classList.toggle('pinned', !!scene);
    }
    function close() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    if (opt.button !== false) {
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mj-harbor-btn';
      btn.setAttribute('aria-label', 'Harbor scene'); btn.setAttribute('aria-expanded', 'false');
      menu = document.createElement('div'); menu.className = 'mj-harbor-menu notranslate'; menu.hidden = true; menu.setAttribute('translate', 'no');
      [{ k: 'auto', name: 'Auto' }].concat(SCENES).forEach(function (s) {
        var b = document.createElement('button'); b.type = 'button'; b.dataset.k = s.k; b.textContent = s.name;
        b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); go(s.k); setTimeout(close, 450); });
        menu.appendChild(b);
      });
      btn.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden));
        if (!menu.hidden) SCENES.forEach(function (s, i) { load(i); });   // 고르기 전에 미리 받아 둠
      });
      document.addEventListener('click', function (ev) { if (!menu.hidden && !menu.contains(ev.target)) close(); });
      document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !menu.hidden) { close(); btn.focus(); } });
      el.appendChild(menu); el.appendChild(btn);
    }

    render();
    setInterval(function () { sun = sunTimes(new Date()); if (!cycle) render(); }, 30000);
    var tick = cycle ? setInterval(render, 250) : 0;
    return {
      set: function (m) { cycle = false; fixed = m; scene = null; si = -1; render(); },
      live: function () { cycle = false; fixed = null; render(); },
      cycle: function () { fixed = null; scene = null; si = -1; cycle = true; t0 = Date.now(); SCENES.forEach(function (s, i) { load(i); }); if (!tick) tick = setInterval(render, 250); },
      sun: function () { return sun; },
      focus: function (y) { focusY = y; A.style.backgroundPosition = B.style.backgroundPosition = 'center ' + (y * 100) + '%'; },
      state: function () { return cur; }
    };
  }

  window.MJHarbor = { mount: mount, sunTimes: sunTimes, blend: blend, scenes: SCENES };
})();
