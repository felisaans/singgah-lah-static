/* Singgah Lah: language, passport, rantang, journey transition. No dependencies. */
(function () {
  var store = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var ETAPE = [
    { id: 'medan', n: 'Medan', hi: 'Ahoi!', hiNote: 'Sedang / medium', c: '#0B8A6A', page: SL_BOOT.routes.etape.medan, veh: 'betor' },
    { id: 'lawang', n: 'Bukit Lawang', hi: 'Tiba!', hiNote: 'sapaan khas belum ditemukan di riset', c: '#3D5AFE', page: SL_BOOT.routes.etape.lawang, veh: 'bus' },
    { id: 'karo', n: 'Tanah Karo', hi: 'Mejuah-juah!', hiNote: 'Tinggi / high', c: '#E8620C', page: SL_BOOT.routes.etape.karo, veh: 'jip' },
    { id: 'toba', n: 'Danau Toba', hi: 'Horas!', hiNote: 'Tinggi / high', c: '#D81E36', page: SL_BOOT.routes.etape.toba, veh: 'feri' },
    { id: 'nias', n: 'Nias', hi: "Ya'ahowu!", hiNote: 'Tinggi / high', c: '#A87400', page: SL_BOOT.routes.etape.nias, veh: 'kapal' }
  ];
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };

  /* language */
  var lang = store.get('sl-lang', 'id');
  function setLang(l) {
    lang = l; store.set('sl-lang', l);
    document.documentElement.setAttribute('data-lang', l);
    document.documentElement.lang = l;
    document.querySelectorAll('[data-setlang]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.setlang === l); });
  }
  setLang(lang);
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-setlang]'); if (b) setLang(b.dataset.setlang);
  });

  /* passport + rantang */
  /* paspor disimpan di peramban (misi etape) / passport is kept in the browser (stage missions) */
  var passport = {}, mem = {};
  /* cap = lokal (hasil misi, tanpa login) + cap lama dari akun; tanggal paling awal menang
     stamps = local mission stamps + legacy account stamps, earliest date wins */
  function stamps() {
    var all = {}, acc = {}, loc = store.get('sl-passport', {});
    [acc, mem, loc].forEach(function (src) { Object.keys(src).forEach(function (k) { var v = (src[k] && src[k].at) || src[k]; if (typeof v === 'string' && (!all[k] || v < all[k])) all[k] = v; }); });
    return all;
  }
  function loadPassport() {
    var p = stamps(), o = {};
    Object.keys(p).forEach(function (k) { var d = new Date(p[k]); o[k] = d.getDate() + '/' + (d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2); });
    passport = o;
  }
  loadPassport();
  var rantang = store.get('sl-rantang', []);
  var drawer, scrim, countEl;
  function stampSvgLabel(e) { return '<b>' + e.n + '</b>' + (passport[e.id] || ''); }
  function renderDrawer(landId) {
    if (!drawer) return;
    loadPassport();
    var note = $('#passNote', drawer), u = window.SLAPP && SLAPP.me();
    if (note) note.innerHTML = '<span data-l="id">Selesaikan misi di tiap etape untuk mendapat cap. Tidak perlu masuk akun.</span><span data-l="en">Complete each stage\u2019s mission to earn its stamp. No account needed.</span>';
    var n = Object.keys(passport).length;
    countEl && (countEl.textContent = n + '/5');
    $('#slots', drawer).innerHTML = ETAPE.map(function (e, i) {
      var on = passport[e.id];
      return '<div class="slot' + (on ? ' on' : '') + (landId === e.id ? ' land' : '') + '" style="--c:' + e.c + ';--r:' + (i % 2 ? 7 : -8) + 'deg">' +
        (on ? '<i class="stm">' + STAMPICON[e.id] + '</i><b>' + e.n + '</b><em>' + passport[e.id] + '</em>' : '<i class="stm">' + STAMPICON[e.id] + '</i><span>' + e.n + '</span>') + '</div>';
    }).join('');
    var list = $('#rantangList', drawer);
    list.innerHTML = rantang.length ? rantang.map(function (r, i) {
      return '<li><span>' + r + '</span><button data-rm="' + i + '" aria-label="Keluarkan ' + r + '">keluarkan</button></li>';
    }).join('') : '<li><span class="conf">Rantang masih kosong. / Your lunchbox is empty.</span></li>';
    document.querySelectorAll('[data-rantang]').forEach(function (b) {
      var has = rantang.indexOf(b.dataset.rantang) > -1;
      b.setAttribute('aria-pressed', has);
      var t = b.querySelector('[data-l="' + lang + '"]');
      b.classList.toggle('on', has);
    });
  }
  function stamp(id) { /* hanya animasi: cap berasal dari misi etape dan tersimpan di peramban, bukan dari ulasan / animation only: stamps come from the stage mission and live in the browser, not from reviews */
    var wasOpen = drawer.classList.contains('open');
    drawer.classList.toggle('late', !wasOpen); /* tunggu laci terbuka dulu / wait for the drawer to slide in */
    toggleDrawer(true); renderDrawer(id); /* render ulang = animasi cap diputar dari awal / re-render restarts the animation */
    drawer.classList.remove('thud'); void drawer.offsetWidth;
    if (!reduce) setTimeout(function () { drawer.classList.add('thud'); }, wasOpen ? 380 : 880);
  }
  function toggleDrawer(open) {
    var o = open === undefined ? !drawer.classList.contains('open') : open;
    drawer.classList.toggle('open', o); scrim.classList.toggle('on', o);
    drawer.setAttribute('aria-hidden', !o);
    if (o) $('#closeDrawer', drawer).focus();
  }
  function buildChrome() {
    var bar = $('.bar nav');
    if (bar) {
      var b = document.createElement('button');
      b.className = 'pill'; b.id = 'passBtn'; b.type = 'button';
      b.innerHTML = '<span data-l="id">Paspor</span><span data-l="en">Passport</span>&nbsp;<span id="passCount">0/5</span>';
      bar.appendChild(b); countEl = b.querySelector('#passCount');
      b.addEventListener('click', function () { toggleDrawer(); });
    }
    scrim = document.createElement('div'); scrim.className = 'scrim'; document.body.appendChild(scrim);
    drawer = document.createElement('aside'); drawer.className = 'drawer'; drawer.setAttribute('aria-label', 'Paspor dan rantang'); drawer.setAttribute('aria-hidden', 'true');
    drawer.innerHTML = '<button class="pill" id="closeDrawer" type="button" style="float:right">Tutup / Close</button>' +
      '<h2><span data-l="id">Paspor</span><span data-l="en">Passport</span></h2>' +
      '<p class="conf" id="passNote"></p>' +
      '<div class="slots" id="slots"></div>' +
      '<h2 style="font-size:26px"><span data-l="id">Rantang</span><span data-l="en">Lunchbox</span></h2>' +
      '<ul class="rantang" id="rantangList" style="list-style:none;padding:0;margin:8px 0"></ul>';
    document.body.appendChild(drawer);
    var fl = document.createElement('div'); fl.setAttribute('aria-hidden', 'true'); fl.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    fl.innerHTML = '<svg width="0" height="0"><filter id="inkrough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" result="d"/><feComponentTransfer in="d"><feFuncA type="discrete" tableValues="0 .55 .8 1 1 1"/></feComponentTransfer></filter></svg>';
    document.body.appendChild(fl);
    scrim.addEventListener('click', function () { toggleDrawer(false); });
    drawer.addEventListener('click', function (e) {
      if (e.target.id === 'closeDrawer') toggleDrawer(false);
      var rm = e.target.closest('[data-rm]');
      if (rm) { rantang.splice(+rm.dataset.rm, 1); store.set('sl-rantang', rantang); renderDrawer(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('open')) toggleDrawer(false); });
    document.addEventListener('click', function (e) {
      var r = e.target.closest('[data-rantang]');
      if (r) {
        var k = r.dataset.rantang, i = rantang.indexOf(k);
        if (i > -1) rantang.splice(i, 1); else rantang.push(k);
        store.set('sl-rantang', rantang); renderDrawer();
        if (i === -1) fly(r);
        pop(r);
      }
    });
    renderDrawer();
    /* bar hides on scroll down, returns on scroll up */
    var last = 0, barEl = $('.bar');
    if (barEl) addEventListener('scroll', function () {
      var y = scrollY; barEl.classList.toggle('hide', y > last && y > 160); last = y;
    }, { passive: true });
  }

  /* vehicles: flat, one-colour, original shapes */
  var VEH = {
    betor: '<svg viewBox="0 0 200 100" fill="currentColor"><circle cx="45" cy="78" r="14"/><circle cx="150" cy="78" r="14"/><circle cx="105" cy="78" r="12"/><path d="M20 70 L38 40 H58 L66 52 H84 L92 70Z"/><path d="M96 70 V44 Q96 30 112 30 H152 Q172 30 176 52 V70Z"/><rect x="108" y="38" width="30" height="16" fill="#fff" opacity=".35"/></svg>',
    bus: '<svg viewBox="0 0 240 100" fill="currentColor"><rect x="10" y="22" width="215" height="52" rx="8"/><circle cx="60" cy="78" r="15"/><circle cx="180" cy="78" r="15"/><g fill="#fff" opacity=".4"><rect x="24" y="30" width="30" height="20"/><rect x="62" y="30" width="30" height="20"/><rect x="100" y="30" width="30" height="20"/><rect x="138" y="30" width="30" height="20"/><rect x="178" y="30" width="38" height="20"/></g></svg>',
    jip: '<svg viewBox="0 0 220 100" fill="currentColor"><rect x="12" y="34" width="190" height="38" rx="6"/><path d="M40 34 L56 12 H130 L142 34Z"/><circle cx="55" cy="76" r="17"/><circle cx="160" cy="76" r="17"/><rect x="62" y="17" width="28" height="15" fill="#fff" opacity=".4"/><rect x="96" y="17" width="28" height="15" fill="#fff" opacity=".4"/></svg>',
    feri: '<svg viewBox="0 0 260 110" fill="currentColor"><path d="M6 62 H250 L230 92 H30Z"/><rect x="50" y="36" width="120" height="26"/><rect x="82" y="14" width="56" height="22"/><rect x="190" y="44" width="40" height="18"/><g fill="#fff" opacity=".4"><rect x="60" y="44" width="16" height="10"/><rect x="84" y="44" width="16" height="10"/><rect x="108" y="44" width="16" height="10"/><rect x="132" y="44" width="16" height="10"/></g></svg>',
    kapal: '<svg viewBox="0 0 260 110" fill="currentColor"><path d="M6 66 H238 Q252 66 256 50 L246 92 H34Z"/><path d="M40 66 L60 38 H168 L196 66Z"/><rect x="92" y="18" width="58" height="20"/><g fill="#fff" opacity=".4"><rect x="70" y="46" width="18" height="12"/><rect x="96" y="46" width="18" height="12"/><rect x="122" y="46" width="18" height="12"/><rect x="148" y="46" width="18" height="12"/></g></svg>'
  };
  function etape(id) { return ETAPE.filter(function (e) { return e.id === id; })[0]; }

  function go(id) {
    var e = etape(id); if (!e) return;
    var url = e.page;
    if (url.indexOf('#') > -1 && url.split('#')[0] === location.pathname) { location.hash = url.split('#')[1]; return; }
    if (reduce) { sessionStorage.setItem('sl-arrive', id); location.href = url; return; }
    var tx = document.createElement('div'); tx.className = 'tx'; tx.style.setProperty('--tx', e.c);
    tx.setAttribute('role', 'status');
    tx.setAttribute('aria-label', (document.documentElement.lang === 'en' ? 'Travelling to ' : 'Menuju ') + e.n);
    tx.innerHTML = '<div class="txsay"><span data-l="id">Singgah lah ke</span><span data-l="en">On to</span> ' + (e.id === 'toba' ? '<span data-l="id">Danau Toba</span><span data-l="en">Lake Toba</span>' : e.n) + '!</div><div class="road"></div><div class="veh">' + VEH[e.veh] + '</div><button class="skipbtn" type="button">Lewati / Skip</button>';
    document.body.appendChild(tx);
    var done = false;
    function leave() { if (done) return; done = true; sessionStorage.setItem('sl-arrive', id); location.href = url; }
    tx.querySelector('.skipbtn').addEventListener('click', leave);
    tx.querySelector('.skipbtn').focus();
    tx.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
    var v = tx.querySelector('.veh');
    /* kendaraan: darat memantul cepat, air mengayun pelan / road vehicles bounce, boats bob */
    var sea = e.veh === 'feri' || e.veh === 'kapal';
    v.firstElementChild.animate(sea ? [{ translate: '0 -3px', rotate: '-1.5deg' }, { translate: '0 5px', rotate: '1.5deg' }] : [{ translate: '0 0' }, { translate: '0 -4px' }], { duration: sea ? 900 : 230, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    var DUR = 1500, DEL = 300, W = Math.min(260, innerWidth * .52), X0 = -1.2 * W, X1 = innerWidth * 1.15;
    function bez(p) { /* cubic-bezier(.45,0,.4,1): posisi kendaraan pada waktu p / vehicle position at time p */
      var x1 = .45, y1 = 0, x2 = .4, y2 = 1, lo = 0, hi = 1, t = p;
      for (var k = 0; k < 24; k++) { t = (lo + hi) / 2; var x = 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t; if (x < p) lo = t; else hi = t; }
      return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
    }
    v.animate([{ transform: 'translateX(' + X0 + 'px)' }, { transform: 'translateX(' + X1 + 'px)' }], { duration: DUR, delay: DEL, easing: 'cubic-bezier(.45,0,.4,1)', fill: 'forwards' });
    /* asap keluar dari knalpot (belakang kendaraan) lalu melebar dan memudar / smoke from the exhaust, billowing and fading */
    var N = 26;
    for (var i = 0; i < N; i++) {
      var p = .04 + (i / N) * .86, x = X0 + (X1 - X0) * bez(p) + W * .06;
      var d = document.createElement('i'); d.className = 'dust'; tx.appendChild(d);
      var sz = 16 + Math.random() * 18; d.style.width = d.style.height = sz + 'px'; d.style.left = x + 'px';
      d.animate([
        { transform: 'translate(0,0) scale(.35)', opacity: 0 },
        { transform: 'translate(' + (-14 - Math.random() * 14) + 'px,' + (-10 - Math.random() * 8) + 'px) scale(.8)', opacity: .8, offset: .18 },
        { transform: 'translate(' + (-50 - Math.random() * 50) + 'px,' + (-46 - Math.random() * 50) + 'px) scale(' + (2 + Math.random() * 1.3) + ')', opacity: 0 }
      ], { duration: 950 + Math.random() * 350, delay: DEL + p * DUR, easing: 'ease-out', fill: 'both' });
    }
    setTimeout(leave, 1700);
  }
  document.addEventListener('click', function (ev) {
    var g = ev.target.closest('[data-go]');
    if (g && !g.disabled) { ev.preventDefault(); go(g.dataset.go); }
  });

  /* arrival: greeting, stamp lands, curtain lifts */
  function arrive() {
    var id = sessionStorage.getItem('sl-arrive'); if (!id) return;
    sessionStorage.removeItem('sl-arrive');
    var page = document.body.dataset.etape; if (page !== id) return;
    var e = etape(id);
    if (!reduce) {
      var tx = document.createElement('div'); tx.className = 'tx'; tx.style.setProperty('--tx', e.c); tx.style.transform = 'none';
      document.body.appendChild(tx);
      tx.animate([{ transform: 'none' }, { transform: 'none', offset: .2 }, { transform: 'translateX(-100%)' }], { duration: 800, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' }).onfinish = function () { tx.remove(); peek(); };
    } else { peek(); }
  }
  function peek() { /* panel terbuka sekilas lalu menutup; tanpa cap otomatis (FR-12) */
    toggleDrawer(true); renderDrawer(); setTimeout(function () { toggleDrawer(false); }, 2600);
  }


  /* === Gerak / Motion helpers === */
  function pop(el) { if (!el || reduce) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); el.addEventListener('animationend', function f() { el.classList.remove('pop'); el.removeEventListener('animationend', f); }); }
  function fly(from) { /* titik kecil terbang dari tombol ke paspor / a dot flies from the button to the passport */
    if (reduce) return;
    var pb = $('#passBtn'), bar = $('.bar'); if (!pb) return;
    if (bar) bar.classList.remove('hide');
    var a = from.getBoundingClientRect(), b = pb.getBoundingClientRect(), d = document.createElement('i'); d.className = 'fly'; document.body.appendChild(d);
    var x1 = a.left + a.width / 2, y1 = a.top + a.height / 2, x2 = b.left + b.width / 2, y2 = b.top + b.height / 2;
    d.animate([{ transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(1)' }, { transform: 'translate(' + ((x1 + x2) / 2) + 'px,' + (Math.min(y1, y2) - 70) + 'px) scale(1.3)', offset: .5 }, { transform: 'translate(' + x2 + 'px,' + y2 + 'px) scale(.3)' }], { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = function () { d.remove(); pop(pb); };
  }
  var RV = '.blk h2,.pg h2,.sec h2,.blk .wrap > p,.dish,.cd,.ticket,.sack,.kamus > div,.routes > div,.cards > *,.acts .act,.entry,.stop,.seg,.slot-t > h2,.horas,.ev,.mc';
  function motion() { /* muncul bertahap saat discroll / staggered scroll reveal */
    if (reduce || !('IntersectionObserver' in window)) return;
    var els = [].slice.call(document.querySelectorAll(RV)); if (!els.length) return;
    els.forEach(function (el) { el.classList.add('rv'); });
    els.forEach(function (el) {
      var idx = [].filter.call(el.parentNode.children, function (c) { return c.classList.contains('rv'); }).indexOf(el);
      el.style.setProperty('--d', Math.min(idx, 6) * 70 + 'ms');
    });
    document.documentElement.classList.add('sl-motion');
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); en.target.classList.add('in'); } }); }, { threshold: .1, rootMargin: '0px 0px -5% 0px' });
    els.forEach(function (el) { io.observe(el); });
    document.addEventListener('animationend', function (e) { if (e.animationName === 'rv') { e.target.classList.remove('rv', 'in'); e.target.style.removeProperty('--d'); } });
  }
  var ORN = {
    medan: ['.top', '<svg viewBox="0 0 92 92"><path d="M30 24 Q24 16 30 8"/><path d="M46 26 Q40 16 46 6"/><path d="M62 24 Q56 16 62 8"/><path class="c" d="M14 40 H78 V58 Q78 80 46 80 Q14 80 14 58Z"/><path class="c" style="fill:none" d="M78 46 Q94 46 92 58 Q90 68 76 68"/></svg>'],
    lawang: ['.cover', [14, 38, 62, 84].map(function (l, i) { return '<svg viewBox="0 0 30 30" style="left:' + l + '%;animation-duration:' + (14 + i * 3) + 's;animation-delay:-' + (i * 4) + 's"><path d="M4 26 C2 12 12 3 27 3 C27 17 18 27 4 26Z"/><path d="M4 26 L20 10" fill="none"/></svg>'; }).join('')],
    nias: ['.top', '<svg viewBox="0 0 1200 34" preserveAspectRatio="none"><path d="M0 17' + ' q25 -12 50 0 t50 0'.repeat(12) + '"/></svg>']
  };
  function ornaments() { /* hiasan idle di hero tiap etape / idle hero ornament per stage */
    if (reduce) return;
    var id = document.body.dataset.etape, o = ORN[id]; if (!o) return;
    var host = $(o[0]); if (!host) return;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    var w = document.createElement('div'); w.className = 'orn orn-' + id; w.setAttribute('aria-hidden', 'true'); w.innerHTML = o[1]; host.appendChild(w);
  }


  /* === Personality layer: kendaraan etape menempuh halaman saat discroll; garis tinta di bawah judul === */
  function trip() {
    if (reduce) return;
    var e = etape(document.body.dataset.etape); if (!e) return;
    var sea = e.veh === 'feri' || e.veh === 'kapal';
    var t = document.createElement('div'); t.className = 'trip' + (sea ? ' sea' : ''); t.setAttribute('aria-hidden', 'true');
    t.innerHTML = '<i class="tv">' + VEH[e.veh] + '</i>'; document.body.appendChild(t);
    var v = t.firstChild, last = scrollY, dir = 1, tick = false;
    function upd() { tick = false; var h = document.documentElement.scrollHeight - innerHeight, p = h > 0 ? Math.min(1, Math.max(0, scrollY / h)) : 0; v.style.transform = 'translateX(' + (p * (t.clientWidth - 56)) + 'px) scaleX(' + dir + ')'; }
    addEventListener('scroll', function () {
      var y = scrollY; if (Math.abs(y - last) > 2) { dir = y > last ? 1 : -1; last = y; }
      t.classList.add('go'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('go'); }, 160);
      if (!tick) { tick = true; requestAnimationFrame(upd); }
    }, { passive: true }); upd();
  }
  function ink() {
    if (reduce || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); en.target.classList.add('ink'); } }); }, { threshold: .6 });
    [].forEach.call(document.querySelectorAll('.blk>h2'), function (h) { io.observe(h); });
  }

  var STAMPICON = {"medan": "<svg viewBox=\"0 0 64 64\" aria-hidden=\"true\" focusable=\"false\"><path class=\"n\" d=\"M2 56H62\"/><path class=\"p\" d=\"M7 56V42H23V56Z\"/><path class=\"f\" d=\"M9 42a6 6 0 0 1 12 0Z\"/><path class=\"n\" d=\"M15 36V32\"/><path class=\"f\" d=\"M24 56V12H40V56Z\"/><path class=\"n\" d=\"M32 12V3\"/><path class=\"p\" d=\"M42 56V28H58V56Z\"/><rect class=\"w tw\" x=\"11\" y=\"47\" width=\"3\" height=\"3\"/><rect class=\"w tw\" x=\"17\" y=\"47\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"28\" y=\"18\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"34\" y=\"18\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"28\" y=\"26\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"34\" y=\"26\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"28\" y=\"34\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"34\" y=\"34\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"28\" y=\"42\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"34\" y=\"42\" width=\"3\" height=\"3\"/><rect class=\"w tw\" x=\"46\" y=\"33\" width=\"3\" height=\"3\"/><rect class=\"w tw\" x=\"52\" y=\"33\" width=\"3\" height=\"3\"/><rect class=\"w tw\" x=\"46\" y=\"41\" width=\"3\" height=\"3\"/><rect class=\"w tw\" x=\"52\" y=\"41\" width=\"3\" height=\"3\"/></svg>", "lawang": "<svg viewBox=\"0 0 64 64\" aria-hidden=\"true\" focusable=\"false\"><path class=\"k\" d=\"M28 56V32H35V56Z\"/><g class=\"cn\"><circle class=\"s\" cx=\"20\" cy=\"28\" r=\"11.2\"/><circle class=\"s\" cx=\"44\" cy=\"27\" r=\"12.2\"/><circle class=\"s\" cx=\"32\" cy=\"15\" r=\"13.2\"/><circle class=\"g\" cx=\"20\" cy=\"28\" r=\"10\"/><circle class=\"g\" cx=\"44\" cy=\"27\" r=\"11\"/><circle class=\"g\" cx=\"32\" cy=\"15\" r=\"12\"/></g><g class=\"vn\"><path class=\"n\" d=\"M47 36V46\"/><circle class=\"og\" cx=\"47\" cy=\"49\" r=\"4.5\"/><circle class=\"p\" cx=\"47\" cy=\"50\" r=\"2.1\" style=\"stroke-width:1\"/></g><path class=\"n wv\" d=\"M2 59q5-4 10 0t10 0t10 0t10 0t10 0t10 0\"/></svg>", "karo": "<svg viewBox=\"0 0 64 64\" aria-hidden=\"true\" focusable=\"false\"><path class=\"p\" d=\"M32 56L47 28L62 56Z\"/><path class=\"f\" d=\"M3 56L23 13L43 56Z\"/><g class=\"sm\"><circle class=\"p\" cx=\"23\" cy=\"9\" r=\"3\" style=\"stroke-width:1.4\"/><circle class=\"p\" cx=\"27\" cy=\"6\" r=\"2.4\" style=\"stroke-width:1.4\"/><circle class=\"p\" cx=\"20\" cy=\"5\" r=\"2\" style=\"stroke-width:1.4\"/></g><path class=\"n ms\" d=\"M-2 44q10-5 20 0t20 0t20 0t12 0\" style=\"stroke:#fff;stroke-width:4;opacity:.9\"/><path class=\"n\" d=\"M2 56H62\"/></svg>", "toba": "<svg viewBox=\"0 0 64 64\" aria-hidden=\"true\" focusable=\"false\"><path class=\"gr\" d=\"M10 46Q20 27 34 29Q48 29 56 46Z\"/><path class=\"p\" d=\"M29 41V34H41V41Z\"/><path class=\"f\" d=\"M25 34Q28 28 33 31H37Q42 28 45 34Z\"/><path class=\"wt\" d=\"M2 46H62V54Q62 58 58 58H6Q2 58 2 54Z\"/><path class=\"n wv\" d=\"M6 51q4-3 8 0t8 0t8 0t8 0t8 0\" style=\"stroke-width:1.6\"/><path class=\"n wv\" d=\"M14 55q4-3 8 0t8 0t8 0t8 0\" style=\"stroke-width:1.6;animation-delay:calc(var(--dl) + .8s)\"/></svg>", "nias": "<svg viewBox=\"0 0 64 64\" aria-hidden=\"true\" focusable=\"false\"><path class=\"n\" d=\"M2 58H62\"/><path class=\"f\" d=\"M14 58V46H20V38H26V31H38V38H44V46H50V58Z\"/><path class=\"n\" d=\"M30 36l3 4l-2 4\" style=\"stroke-width:1.4\"/><g class=\"jp\"><circle class=\"k\" cx=\"32\" cy=\"10\" r=\"3.4\"/><path class=\"n\" d=\"M32 14V23M32 17L25 13M32 17L39 13M32 23L26 28M32 23L38 27\"/></g></svg>"};
  var MAPHTML = "<svg viewBox=\"0 0 520 640\" aria-hidden=\"true\" focusable=\"false\"><path id=\"mdrd\" d=\"M90 70 C300 40 470 90 400 170 S80 230 110 300 S470 360 410 430 S80 510 140 570\" class=\"rb\"/><path d=\"M90 70 C300 40 470 90 400 170 S80 230 110 300 S470 360 410 430 S80 510 140 570\" class=\"rm\"/></svg><a class=\"pinb b\" style=\"--x:17.3%;--y:10.9%;--c:var(--c-medan);--dl:0s\"   href=\"" + SL_BOOT.routes.etape.medan + "\" data-go=\"medan\"  aria-label=\"Medan, etape 1\"><span class=\"mk\" aria-hidden=\"true\"><span class=\"nb\">1</span><svg viewBox=\"0 0 64 64\" focusable=\"false\"><path class=\"n\" d=\"M2 56H62\"/><path class=\"p\" d=\"M7 56V42H23V56Z\"/><path class=\"f\" d=\"M9 42a6 6 0 0 1 12 0Z\"/><path class=\"n\" d=\"M15 36V32\"/><path class=\"f\" d=\"M24 56V12H40V56Z\"/><path class=\"n\" d=\"M32 12V3\"/><path class=\"p\" d=\"M42 56V28H58V56Z\"/><rect class=\"w tw\" x=\"11\" y=\"47\" width=\"3\" height=\"3\"/><rect class=\"w tw\" x=\"17\" y=\"47\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"28\" y=\"18\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"34\" y=\"18\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"28\" y=\"26\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"34\" y=\"26\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"28\" y=\"34\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"34\" y=\"34\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"28\" y=\"42\" width=\"3\" height=\"3\"/><rect class=\"wc tw\" x=\"34\" y=\"42\" width=\"3\" height=\"3\"/><rect class=\"w tw\" x=\"46\" y=\"33\" width=\"3\" height=\"3\"/><rect class=\"w tw\" x=\"52\" y=\"33\" width=\"3\" height=\"3\"/><rect class=\"w tw\" x=\"46\" y=\"41\" width=\"3\" height=\"3\"/><rect class=\"w tw\" x=\"52\" y=\"41\" width=\"3\" height=\"3\"/></svg></span><span class=\"lb\">Medan</span></a><a class=\"pinb l\" style=\"--x:76.9%;--y:26.6%;--c:var(--c-lawang);--dl:.7s\" href=\"" + SL_BOOT.routes.etape.lawang + "\" data-go=\"lawang\" aria-label=\"Bukit Lawang, etape 2\"><span class=\"mk\" aria-hidden=\"true\"><span class=\"nb\">2</span><svg viewBox=\"0 0 64 64\" focusable=\"false\"><path class=\"k\" d=\"M28 56V32H35V56Z\"/><g class=\"cn\"><circle class=\"s\" cx=\"20\" cy=\"28\" r=\"11.2\"/><circle class=\"s\" cx=\"44\" cy=\"27\" r=\"12.2\"/><circle class=\"s\" cx=\"32\" cy=\"15\" r=\"13.2\"/><circle class=\"g\" cx=\"20\" cy=\"28\" r=\"10\"/><circle class=\"g\" cx=\"44\" cy=\"27\" r=\"11\"/><circle class=\"g\" cx=\"32\" cy=\"15\" r=\"12\"/></g><g class=\"vn\"><path class=\"n\" d=\"M47 36V46\"/><circle class=\"og\" cx=\"47\" cy=\"49\" r=\"4.5\"/><circle class=\"p\" cx=\"47\" cy=\"50\" r=\"2.1\" style=\"stroke-width:1\"/></g><path class=\"n wv\" d=\"M2 59q5-4 10 0t10 0t10 0t10 0t10 0t10 0\"/></svg></span><span class=\"lb\">Bukit Lawang</span></a><a class=\"pinb\"  style=\"--x:21.2%;--y:46.9%;--c:var(--c-karo);--dl:1.4s\" href=\"" + SL_BOOT.routes.etape.karo + "\" data-go=\"karo\"   aria-label=\"Tanah Karo, etape 3\"><span class=\"mk\" aria-hidden=\"true\"><span class=\"nb\">3</span><svg viewBox=\"0 0 64 64\" focusable=\"false\"><path class=\"p\" d=\"M32 56L47 28L62 56Z\"/><path class=\"f\" d=\"M3 56L23 13L43 56Z\"/><g class=\"sm\"><circle class=\"p\" cx=\"23\" cy=\"9\" r=\"3\" style=\"stroke-width:1.4\"/><circle class=\"p\" cx=\"27\" cy=\"6\" r=\"2.4\" style=\"stroke-width:1.4\"/><circle class=\"p\" cx=\"20\" cy=\"5\" r=\"2\" style=\"stroke-width:1.4\"/></g><path class=\"n ms\" d=\"M-2 44q10-5 20 0t20 0t20 0t12 0\" style=\"stroke:#fff;stroke-width:4;opacity:.9\"/><path class=\"n\" d=\"M2 56H62\"/></svg></span><span class=\"lb\">Tanah Karo</span></a><a class=\"pinb l\" style=\"--x:78.8%;--y:67.2%;--c:var(--c-toba);--dl:2.1s\" href=\"" + SL_BOOT.routes.etape.toba + "\" data-go=\"toba\" aria-label=\"Danau Toba, etape 4\"><span class=\"mk\" aria-hidden=\"true\"><span class=\"nb\">4</span><svg viewBox=\"0 0 64 64\" focusable=\"false\"><path class=\"gr\" d=\"M10 46Q20 27 34 29Q48 29 56 46Z\"/><path class=\"p\" d=\"M29 41V34H41V41Z\"/><path class=\"f\" d=\"M25 34Q28 28 33 31H37Q42 28 45 34Z\"/><path class=\"wt\" d=\"M2 46H62V54Q62 58 58 58H6Q2 58 2 54Z\"/><path class=\"n wv\" d=\"M6 51q4-3 8 0t8 0t8 0t8 0t8 0\" style=\"stroke-width:1.6\"/><path class=\"n wv\" d=\"M14 55q4-3 8 0t8 0t8 0t8 0\" style=\"stroke-width:1.6;animation-delay:calc(var(--dl) + .8s)\"/></svg></span><span class=\"lb\">Danau Toba</span></a><a class=\"pinb\"  style=\"--x:26.9%;--y:89.1%;--c:var(--c-nias);--dl:2.8s\" href=\"" + SL_BOOT.routes.etape.nias + "\" data-go=\"nias\"   aria-label=\"Nias, etape 5\"><span class=\"mk\" aria-hidden=\"true\"><span class=\"nb\">5</span><svg viewBox=\"0 0 64 64\" focusable=\"false\"><path class=\"n\" d=\"M2 58H62\"/><path class=\"f\" d=\"M14 58V46H20V38H26V31H38V38H44V46H50V58Z\"/><path class=\"n\" d=\"M30 36l3 4l-2 4\" style=\"stroke-width:1.4\"/><g class=\"jp\"><circle class=\"k\" cx=\"32\" cy=\"10\" r=\"3.4\"/><path class=\"n\" d=\"M32 14V23M32 17L25 13M32 17L39 13M32 23L26 28M32 23L38 27\"/></g></svg></span><span class=\"lb\">Nias</span></a>";
  var mapd;
  function toggleMap(open) {
    var o = open === undefined ? !mapd.classList.contains('open') : open;
    mapd.classList.toggle('open', o); scrim.classList.toggle('on', o);
    mapd.setAttribute('aria-hidden', !o); var t = $('#mapBtn'); if (t) { t.setAttribute('aria-expanded', o); t.classList.toggle('off', o); }
    if (o) $('#closeMap', mapd).focus();
  }
  function buildMap() {
    if ($('#stage')) return; /* beranda sudah punya peta / home already has the map */
    var bar = $('.bar nav'), home = bar && bar.querySelector('a.pill[href="' + SL_BOOT.routes.home + '"]'), cur = document.body.dataset.etape || '';
    if (bar) {
      var mb = document.createElement('button'); mb.className = 'maptab'; mb.id = 'mapBtn'; mb.type = 'button'; mb.setAttribute('aria-controls', 'mapDrawer'); mb.setAttribute('aria-expanded', 'false');
      mb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20c0-6 14-4 14-10S9 8 9 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 4.5"/><circle cx="9" cy="4.5" r="2.4" fill="currentColor"/><circle cx="5" cy="20" r="2.4" fill="currentColor"/></svg><span><span data-l="id">Peta</span><span data-l="en">Map</span></span>';
      mb.addEventListener('click', function () { toggleMap(); });
      document.body.appendChild(mb);
      if (home) home.innerHTML = '<span data-l="id">Beranda</span><span data-l="en">Home</span>';
    }
    mapd = document.createElement('aside'); mapd.className = 'drawer mapd'; mapd.id = 'mapDrawer'; mapd.setAttribute('aria-label', 'Peta perjalanan / Route map'); mapd.setAttribute('aria-hidden', 'true');
    mapd.innerHTML = '<button class="pill" id="closeMap" type="button" style="float:right">Tutup / Close</button>' +
      '<h2><span data-l="id">Peta</span><span data-l="en">Map</span></h2>' +
      '<p class="conf"><span data-l="id">Lima etape, satu jalur. Ketuk untuk berpindah.</span><span data-l="en">Five stages, one road. Tap to travel.</span></p>' +
      '<div class="mstage">' + MAPHTML + '</div>' +
      '<a class="pill mhome" href="' + SL_BOOT.routes.home + '"><span data-l="id">Beranda</span><span data-l="en">Home</span></a>';
    document.body.appendChild(mapd);
    var a = cur && mapd.querySelector('[data-go="' + cur + '"]'); if (a) { a.classList.add('here'); a.setAttribute('aria-current', 'page'); }
    mapd.addEventListener('click', function (e) {
      if (e.target.closest('#closeMap')) toggleMap(false);
      var g = e.target.closest('[data-go]'); if (g && g.dataset.go === cur) { e.preventDefault(); e.stopPropagation(); toggleMap(false); }
    });
    scrim.addEventListener('click', function () { toggleMap(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mapd.classList.contains('open')) toggleMap(false); });
  }
    document.addEventListener('DOMContentLoaded', function () { buildChrome(); buildMap(); setLang(lang); arrive(); motion(); ornaments(); trip(); ink(); });

  /* === Misi & upacara cap / missions and the stamp ceremony === */
  function earn(id) { /* idempoten: cap pertama saja yang tersimpan / idempotent, only the first stamp is stored */
    var cur = store.get('sl-passport', {}), isNew = !stamps()[id];
    if (isNew) { cur[id] = mem[id] = { at: new Date().toISOString(), via: 'mission' }; store.set('sl-passport', cur); }
    loadPassport(); renderDrawer();
    document.dispatchEvent(new Event('sl:stamped'));
    ceremony(id, isNew);
  }
  function ceremony(id, isNew) { /* cap mendarat di tengah layar, lalu terbang ke tombol Paspor / stamp lands mid-screen, then flies to the Passport button */
    var e = ETAPE.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    var en = document.documentElement.lang === 'en', n = Object.keys(passport).length, nx = ETAPE[ETAPE.indexOf(e) + 1], prev = document.activeElement;
    var title = isNew ? (en ? 'You earned the ' + e.n + ' stamp!' : 'Cap ' + e.n + ' didapat!') : (en ? 'This stamp is already in your passport' : 'Cap ini sudah ada di paspormu');
    var o = document.createElement('div'); o.className = 'cer'; o.style.setProperty('--c', e.c);
    o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', title);
    var ink = ''; for (var i = 0; i < 12; i++) ink += '<i style="--a:' + (i * 30 + (i % 2 ? 8 : -6)) + 'deg;--d:' + (105 + (i % 3) * 24) + 'px"></i>';
    var d = new Date(); d = d.getDate() + '/' + (d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2);
    /* hadiah pencapaian: penanda misi selesai, judul cap, progres paspor lima cap. Tanpa sapaan etape. / achievement reward: mission-complete kicker, stamp title, five-stamp passport progress. No stage greeting. */
    var kicker = en ? 'Mission complete' : 'Misi selesai';
    var dots = ETAPE.map(function (x, i) { return '<i class="' + (passport[x.id] ? 'on' : '') + (isNew && x.id === id ? ' now' : '') + '" style="--d:' + x.c + '"><b>' + (i + 1) + '</b></i>'; }).join('');
    var sub = n >= 5 ? (en ? 'Passport complete: all five stages.' : 'Paspor penuh: lima etape selesai.') : '';
    o.innerHTML = '<div class="cer-in"><div class="cer-stamp"><i class="stm">' + (typeof STAMPICON !== 'undefined' && STAMPICON[e.id] || '') + '</i><b>' + e.n + '</b><small>' + d + '</small><span class="cer-ink">' + ink + '</span></div>' +
      '<p class="cer-k">' + kicker + '</p><h2 class="cer-t">' + title + '</h2>' +
      '<div class="cer-prog' + (n >= 5 ? ' full' : '') + '" role="img" aria-label="' + n + '/5 ' + (en ? 'stamps' : 'cap') + '">' + dots + '</div>' + (sub ? '<p class="cer-s">' + sub + '</p>' : '') +
      '<div class="cer-b">' + (nx ? '<button class="btn" type="button" data-c="next">' + (en ? 'On to ' : 'Singgah lah ke ') + nx.n + ' \u2192</button>' : '<button class="btn" type="button" data-c="map">' + (en ? 'Back to the map' : 'Kembali ke peta') + '</button>') +
      '<button class="pill" type="button" data-c="pass">' + (en ? 'View passport' : 'Lihat paspor') + '</button></div></div>';
    document.body.appendChild(o);
    var bs = o.querySelectorAll('button'); (o.querySelector('[data-c="pass"]') || bs[0]).focus();
    if (!reduce && navigator.vibrate) setTimeout(function () { navigator.vibrate(30); }, 620);
    function close(act) {
      document.removeEventListener('keydown', key);
      var st = o.querySelector('.cer-stamp'), pb = $('#passBtn'), bar = $('.bar');
      function done() { o.remove(); if (prev && prev.focus && act !== 'next') prev.focus(); if (act === 'pass') stamp(id); else if (act === 'next') go(nx.id); else if (act === 'map') location.href = SL_BOOT.routes.home; }
      if (reduce || act === 'next' || act === 'map' || !pb || !st.animate) return done();
      if (bar) bar.classList.remove('hide');
      var a = st.getBoundingClientRect(), b = pb.getBoundingClientRect(); o.classList.add('out');
      st.animate([{ transform: 'rotate(-8deg) scale(1)' }, { transform: 'translate(' + (b.left + b.width / 2 - a.left - a.width / 2) + 'px,' + (b.top + b.height / 2 - a.top - a.height / 2) + 'px) rotate(12deg) scale(' + (b.height / a.height * .8) + ')', opacity: .35 }], { duration: 650, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).onfinish = function () { pop(pb); done(); };
    }
    function key(ev) {
      if (ev.key === 'Escape') close();
      if (ev.key === 'Tab') { var f = bs[0], l = bs[bs.length - 1]; if (ev.shiftKey && document.activeElement === f) { ev.preventDefault(); l.focus(); } else if (!ev.shiftKey && document.activeElement === l) { ev.preventDefault(); f.focus(); } }
    }
    document.addEventListener('keydown', key);
    o.addEventListener('click', function (ev) { var b = ev.target.closest('[data-c]'); if (b) close(b.dataset.c); else if (ev.target === o) close(); });
  }
  function mission(slug, host, goal, onReset) { /* penanda ●●○ + hitung keberhasilan; cap diberi saat target tercapai / pips + success counter; stamp when goal is met */
    goal = goal || 3; var n = 0, en = document.documentElement.lang === 'en';
    host.setAttribute('aria-live', 'polite');
    host.innerHTML = '<span class="mpips" aria-hidden="true">' + new Array(goal + 1).join('<i></i>') + '</span> <b class="mn">0/' + goal + '</b> <button class="pill" type="button" hidden>' + (en ? 'Play again' : 'Main lagi') + '</button>' +
      (stamps()[slug] ? ' <span class="conf">' + (en ? 'Stamp already earned' : 'Cap sudah kamu dapat') + '</span>' : '');
    var pips = host.querySelectorAll('i'), c = host.querySelector('.mn'), again = host.querySelector('button');
    again.addEventListener('click', function () { api.reset(); onReset && onReset(); });
    var api = {
      hit: function () { if (n >= goal) return n; pips[n].classList.add('on'); n++; c.textContent = n + '/' + goal; if (n >= goal) { again.hidden = false; setTimeout(function () { earn(slug); }, reduce ? 0 : 650); } return n; },
      reset: function () { n = 0; [].forEach.call(pips, function (p) { p.classList.remove('on'); }); c.textContent = '0/' + goal; again.hidden = true; },
      done: function () { return n >= goal; }
    };
    return api;
  }
  window.addEventListener('storage', function (ev) { if (ev.key === 'sl-passport') { loadPassport(); renderDrawer(); } });
  window.SL = { earn: earn, mission: mission, stamps: stamps, VEH: VEH, go: go, stamp: stamp, ETAPE: ETAPE, store: store, reduce: reduce, refreshPassport: function () { renderDrawer(); }, openPassport: function () { toggleDrawer(true); renderDrawer(); }, closePassport: function () { toggleDrawer(false); }, passport: function () { loadPassport(); return passport; } };
})();
