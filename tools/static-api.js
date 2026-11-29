/* Singgah Lah (situs statis): pengganti api.js milik Laravel. Antarmuka window.SLAPP sama persis dengan versi server,
   tetapi seluruh akun dan ulasan disimpan di localStorage peramban pengunjung. Tidak ada server, tidak ada data bersama.
   Kata sandi di-hash (SHA-256 + garam) di klien; ini BUKAN keamanan sungguhan. Teks pengguna tidak pernah disisipkan sebagai HTML di sini. */
(function () {
  var BOOT = window.SL_BOOT || { routes: { etape: {} }, user: null, mine: null };
  var R = BOOT.routes || {};
  var NAMES = { medan: 'Medan', lawang: 'Bukit Lawang', karo: 'Tanah Karo', toba: 'Danau Toba', nias: 'Nias' };
  var ETAPES = Object.keys(NAMES).map(function (s) { return { slug: s, name: NAMES[s], page: (R.etape || {})[s] || (s + '.html') }; });
  var K = { users: 'sl-app-users', reviews: 'sl-app-reviews', session: 'sl-app-session', seq: 'sl-app-seq' };

  /* Pesan galat dwibahasa [id, en], sama dengan app/Support/Bi.php */
  var BI = {
    NAME: ['Nama 2 sampai 50 karakter.', 'Name must be 2 to 50 characters.'],
    EMAIL_INVALID: ['Format email tidak valid.', 'Invalid email format.'],
    EMAIL_TAKEN: ['Email sudah terdaftar.', 'Email is already registered.'],
    PW_MIN: ['Kata sandi minimal 8 karakter.', 'Password must be at least 8 characters.'],
    PW_MAX: ['Kata sandi maksimal 72 karakter.', 'Password must be at most 72 characters.'],
    PW_OLD: ['Kata sandi lama salah.', 'Current password is incorrect.'],
    PW_NEW_MIN: ['Kata sandi baru minimal 8 karakter.', 'New password must be at least 8 characters.'],
    RATING: ['Pilih rating 1 sampai 5.', 'Choose a rating from 1 to 5.'],
    COMMENT: ['Komentar maksimal 1000 karakter.', 'Comment is limited to 1000 characters.'],
    PHOTOS_MAX: ['Maksimal 4 foto per ulasan.', 'A review can have up to 4 photos.'],
    PHOTO_BAD: ['Foto harus JPG, PNG, atau WebP (maks. 2 MB).', 'Photos must be JPG, PNG or WebP (max 2 MB).'],
    PHOTO_OFF: ['Unggah foto belum tersedia di peramban ini.', 'Photo upload is not available in this browser.'],
    FULL: ['Penyimpanan peramban penuh. Kurangi jumlah atau ukuran foto.', 'Browser storage is full. Use fewer or smaller photos.']
  };
  var PER_PAGE = 4;

  /* ---------- penyimpanan (localStorage, cadangan memori bila diblokir) ---------- */
  var mem = {};
  function rd(k, d) { var t = null; try { t = localStorage.getItem(k); } catch (e) { t = mem[k] == null ? null : mem[k]; } if (t == null) return d; try { return JSON.parse(t); } catch (e) { return d; } }
  function wr(k, v) {
    var t = JSON.stringify(v);
    try { localStorage.setItem(k, t); return true; } catch (e) {
      var q = e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
      if (q) return false;
      mem[k] = t; return true; /* penyimpanan diblokir: bertahan selama tab terbuka saja */
    }
  }
  function users() { return rd(K.users, []); }
  function reviewsAll() { return rd(K.reviews, []); }
  function nextId() { var n = (rd(K.seq, 0) | 0) + 1; wr(K.seq, n); return n; }
  function fail(status, errors, message) { return Promise.reject({ status: status, message: message || '', errors: errors || {} }); }
  function len(s) { return Array.from(s).length; }
  function bytes(s) { return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : unescape(encodeURIComponent(s)).length; }
  function pub(u) { return { id: u.id, name: u.name, email: u.email, role: u.role }; }
  function validSlug(s) { return Object.prototype.hasOwnProperty.call(NAMES, s); }
  function nowIso() { return new Date().toISOString(); }

  /* ---------- hash kata sandi ---------- */
  function hex(buf) { return [].map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function salt() { var a = new Uint8Array(16); if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a); else for (var i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256); return hex(a); }
  function fbHash(s) { /* cadangan sederhana bila crypto.subtle tidak tersedia (mis. http biasa): bukan pengaman */
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return ('00000000' + (h2 >>> 0).toString(16)).slice(-8) + ('00000000' + (h1 >>> 0).toString(16)).slice(-8);
  }
  function digest(sl, pw) {
    var s = sl + ':' + pw;
    if (window.crypto && crypto.subtle && window.TextEncoder) return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) { return 's256$' + sl + '$' + hex(b); }, function () { return 'fb$' + sl + '$' + fbHash(s); });
    return Promise.resolve('fb$' + sl + '$' + fbHash(s));
  }
  function makeHash(pw) { return digest(salt(), pw); }
  function checkHash(stored, pw) { var p = String(stored || '').split('$'); if (p.length !== 3) return Promise.resolve(false); return digest(p[1], pw).then(function (h) { return h === stored; }); }

  /* ---------- sesi ---------- */
  var state = { user: null, mine: {} };
  function loadSession() {
    var id = rd(K.session, null); state.user = null;
    if (id != null) { var u = users().filter(function (x) { return x.id === id; })[0]; if (u) state.user = pub(u); }
    return state.user;
  }
  function setSession(u) { if (u) wr(K.session, u.id); else { try { localStorage.removeItem(K.session); } catch (e) {} delete mem[K.session]; } state.user = u ? pub(u) : null; state.mine = {}; return state.user; }
  loadSession();

  /* ---------- bentuk ulasan (sama dengan ReviewView.php) ---------- */
  function item(r) {
    var u = users().filter(function (x) { return x.id === r.user_id; })[0];
    return { id: r.id, rating: r.rating | 0, comment: r.comment || '', photos: (r.photos || []).map(function (p) { return { id: p.id, path: p.path }; }), name: u ? u.name : '?', sample: false, is_hidden: !!r.is_hidden, etape_slug: r.etape_slug, created_at: r.created_at, updated_at: r.updated_at };
  }
  function newest(a, b) { return a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : b.id - a.id; }
  function summary(slug) {
    var v = reviewsAll().filter(function (r) { return r.etape_slug === slug && !r.is_hidden; });
    var avg = v.length ? Math.round(v.reduce(function (s, r) { return s + (r.rating | 0); }, 0) / v.length * 10) / 10 : 0;
    return { average: avg, count: v.length };
  }
  function mineOf(uid, slug) {
    if (uid == null) return null;
    var r = reviewsAll().filter(function (x) { return x.user_id === uid && x.etape_slug === slug; })[0];
    return r ? item(r) : null;
  }
  if (BOOT.photos === undefined) BOOT.photos = true;
  (function () { var ok = false; try { var c = document.createElement('canvas'); ok = !!(c.getContext && c.getContext('2d') && c.toDataURL); } catch (e) {} BOOT.photos = ok; })();
  BOOT.user = state.user;
  var here = document.body && document.body.dataset.etape;
  if (here && validSlug(here) && state.user) { BOOT.mine = mineOf(state.user.id, here); if (BOOT.mine) state.mine[here] = BOOT.mine; }

  /* ---------- foto: perkecil dengan canvas (sisi terpanjang 1000 px, JPEG), metadata otomatis hilang ---------- */
  function squash(u) {
    return new Promise(function (ok, no) {
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(u || '') || u.length > 2.9 * 1024 * 1024) return no('bad');
      var im = new Image();
      im.onload = function () {
        try {
          var w = im.naturalWidth, h = im.naturalHeight; if (!w || !h || w * h > 25000000) return no('bad');
          var k = Math.min(1, 1000 / Math.max(w, h)), nw = Math.max(1, Math.round(w * k)), nh = Math.max(1, Math.round(h * k));
          var c = document.createElement('canvas'); c.width = nw; c.height = nh; var x = c.getContext('2d');
          x.fillStyle = '#fff'; x.fillRect(0, 0, nw, nh); x.drawImage(im, 0, 0, nw, nh);
          ok(c.toDataURL('image/jpeg', 0.82));
        } catch (e) { no('bad'); }
      };
      im.onerror = function () { no('bad'); };
      im.src = u;
    });
  }

  function requireUser() { return state.user ? null : fail(401); }
  function requireAdmin() { var e = requireUser(); if (e) return e; return state.user.role === 'admin' ? null : fail(403); }

  var SLAPP = {
    ETAPES: ETAPES,
    ready: Promise.resolve(),
    safeNext: function (n) { var m = /^(medan|lawang|karo|toba|nias)\.html(#ulasan)?$/.exec(typeof n === 'string' ? n : ''); return m ? n : (R.home || 'index.html'); },
    me: function () { return state.user; },
    myReview: function (slug) { return state.mine[slug] || null; },

    register: function (d) {
      var name = String(d.name == null ? '' : d.name).trim(), email = String(d.email == null ? '' : d.email).trim().toLowerCase(), pw = String(d.password == null ? '' : d.password), err = {};
      if (len(name) < 2 || len(name) > 50) err.name = BI.NAME;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || len(email) > 191) err.email = BI.EMAIL_INVALID;
      else if (users().some(function (u) { return u.email === email; })) err.email = BI.EMAIL_TAKEN;
      if (bytes(pw) < 8) err.password = BI.PW_MIN; else if (bytes(pw) > 72) err.password = BI.PW_MAX;
      if (Object.keys(err).length) return fail(422, err);
      return makeHash(pw).then(function (h) {
        var all = users(); if (all.some(function (u) { return u.email === email; })) return fail(422, { email: BI.EMAIL_TAKEN });
        var u = { id: nextId(), name: name, email: email, role: 'user', password: h, created_at: nowIso() }; all.push(u);
        if (!wr(K.users, all)) return fail(413, {}, 'quota');
        return setSession(u);
      });
    },
    login: function (d) {
      var email = String(d.email == null ? '' : d.email).trim().toLowerCase(), pw = String(d.password == null ? '' : d.password);
      var u = users().filter(function (x) { return x.email === email; })[0];
      if (!u) return makeHash(pw).then(function () { return fail(422, {}, 'generic'); }); /* pesan selalu generik */
      return checkHash(u.password, pw).then(function (ok) { return ok ? setSession(u) : fail(422, {}, 'generic'); });
    },
    logout: function () { setSession(null); return Promise.resolve(); },
    updateName: function (name) {
      var e = requireUser(); if (e) return e;
      name = String(name == null ? '' : name).trim(); if (len(name) < 2 || len(name) > 50) return fail(422, { name: BI.NAME });
      var all = users(), u = all.filter(function (x) { return x.id === state.user.id; })[0]; if (!u) return fail(401);
      u.name = name; if (!wr(K.users, all)) return fail(413, {}, 'quota');
      state.user = pub(u); return Promise.resolve(state.user);
    },
    changePassword: function (oldPw, newPw) {
      var e = requireUser(); if (e) return e;
      var all = users(), u = all.filter(function (x) { return x.id === state.user.id; })[0]; if (!u) return fail(401);
      newPw = String(newPw == null ? '' : newPw);
      return checkHash(u.password, String(oldPw == null ? '' : oldPw)).then(function (ok) {
        if (!ok) return fail(422, { old: BI.PW_OLD });
        if (bytes(newPw) < 8) return fail(422, { password: BI.PW_NEW_MIN });
        if (bytes(newPw) > 72) return fail(422, { password: BI.PW_MAX });
        return makeHash(newPw).then(function (h) { u.password = h; if (!wr(K.users, all)) return fail(413, {}, 'quota'); return true; });
      });
    },

    reviews: function (slug, page) {
      if (!validSlug(slug)) return fail(404);
      page = Math.max(1, parseInt(page, 10) || 1);
      var s = summary(slug);
      var vis = reviewsAll().filter(function (r) { return r.etape_slug === slug && !r.is_hidden; }).sort(newest);
      var d = { average: s.average, count: s.count, items: vis.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(item), has_more: s.count > page * PER_PAGE, mine: mineOf(state.user && state.user.id, slug) };
      state.mine[slug] = d.mine || null; return Promise.resolve(d);
    },
    saveReview: function (slug, d) {
      if (!validSlug(slug)) return fail(404);
      var e = requireUser(); if (e) return e;
      if (state.user.role === 'admin') return fail(403);
      d = d || {};
      var rating = d.rating, comment = String(d.comment == null ? '' : d.comment).trim(), err = {};
      var rn = (rating === '' || rating == null) ? NaN : Number(rating);
      if (!isFinite(rn) || Math.floor(rn) !== rn || rn < 1 || rn > 5) err.rating = BI.RATING;
      if (len(comment) > 1000) err.comment = BI.COMMENT;
      var uid = state.user.id, all = reviewsAll(), mine = all.filter(function (r) { return r.user_id === uid && r.etape_slug === slug; })[0] || null;
      var remove = (d.removePhotos || []).map(function (x) { return parseInt(x, 10); });
      var files = (d.photos || []).filter(Boolean);
      var keep = mine ? mine.photos.filter(function (p) { return remove.indexOf(p.id) < 0; }).length : 0;
      if (files.length && !BOOT.photos) err.photos = BI.PHOTO_OFF;
      else if (keep + files.length > 4) err.photos = BI.PHOTOS_MAX;
      else if (files.some(function (u) { return !/^data:image\/(jpeg|png|webp);base64,/.test(u || ''); })) err.photos = BI.PHOTO_BAD;
      if (Object.keys(err).length) return fail(422, err);
      return Promise.all(files.map(squash)).then(function (done) {
        var cur = reviewsAll(), r = cur.filter(function (x) { return x.user_id === uid && x.etape_slug === slug; })[0], isNew = !r, t = nowIso();
        if (isNew) { r = { id: nextId(), user_id: uid, etape_slug: slug, is_hidden: false, created_at: t, photos: [] }; cur.push(r); }
        r.rating = rn; r.comment = comment === '' ? null : comment; r.updated_at = t;
        r.photos = r.photos.filter(function (p) { return remove.indexOf(p.id) < 0; });
        done.forEach(function (u) { r.photos.push({ id: nextId(), path: u }); });
        if (!wr(K.reviews, cur)) return fail(files.length ? 422 : 413, files.length ? { photos: BI.FULL } : {}, 'quota');
        var it = item(r); state.mine[slug] = it;
        return { review: it, summary: summary(slug), stamp: { is_new: isNew, stamped_at: null } };
      }, function () { return fail(422, { photos: BI.PHOTO_BAD }); });
    },

    adminReviews: function (f) {
      var e = requireAdmin(); if (e) return e;
      f = f || {}; var rs = reviewsAll();
      if (f.etape && validSlug(f.etape)) rs = rs.filter(function (r) { return r.etape_slug === f.etape; });
      if (f.hidden) rs = rs.filter(function (r) { return r.is_hidden; });
      return Promise.resolve(rs.sort(newest).map(item));
    },
    adminToggle: function (id) {
      var e = requireAdmin(); if (e) return e;
      var all = reviewsAll(), r = all.filter(function (x) { return x.id === id; })[0]; if (!r) return fail(404);
      r.is_hidden = !r.is_hidden; if (!wr(K.reviews, all)) return fail(413, {}, 'quota'); return Promise.resolve(true);
    },
    adminDeletePhoto: function (id) {
      var e = requireAdmin(); if (e) return e;
      var all = reviewsAll(), hit = false;
      all.forEach(function (r) { var n = r.photos.filter(function (p) { return p.id !== id; }); if (n.length !== r.photos.length) { hit = true; r.photos = n; } });
      if (!hit) return fail(404); wr(K.reviews, all); return Promise.resolve(true);
    },

    /* Pembantu konsol untuk demo moderasi: SLAPP.makeAdmin('email@contoh.id', 'kata-sandi-8+'). Hanya berlaku di peramban ini. */
    makeAdmin: function (email, password) {
      email = String(email == null ? '' : email).trim().toLowerCase(); password = String(password == null ? '' : password);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(422, { email: BI.EMAIL_INVALID });
      if (bytes(password) < 8 || bytes(password) > 72) return fail(422, { password: bytes(password) < 8 ? BI.PW_MIN : BI.PW_MAX });
      return makeHash(password).then(function (h) {
        var all = users(), u = all.filter(function (x) { return x.email === email; })[0];
        if (u) { u.role = 'admin'; u.password = h; } else { u = { id: nextId(), name: 'Admin', email: email, role: 'admin', password: h, created_at: nowIso() }; all.push(u); }
        if (!wr(K.users, all)) return fail(413, {}, 'quota');
        try { console.info('Admin lokal siap: ' + email + '. Masuk lewat tombol Masuk, lalu buka admin.html.'); } catch (e) {}
        return pub(u);
      });
    }
  };
  window.SLAPP = SLAPP;
})();
