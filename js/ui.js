/* Singgah Lah: antarmuka akun, rating & ulasan, moderasi. Memakai SLAPP (api.js) untuk bicara dengan server.
   Teks pengguna selalu lewat textContent (NFR-09). */
(function () {
  var A = window.SLAPP; if (!A) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var isEn = function () { return document.documentElement.lang === 'en'; };
  function T(id, en) { return '<span data-l="id">' + id + '</span><span data-l="en">' + en + '</span>'; }
  function TA(a) { return T(a[0], a[1]); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function fmtDate(iso) { try { return new Date(iso).toLocaleDateString(isEn() ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  function fmtAvg(n) { return n.toLocaleString(isEn() ? 'en-US' : 'id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function stars(n) { var s = el('span', 'rv-st'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', n + ' / 5'); s.textContent = '★★★★★'.slice(0, Math.round(n)) ; var d = el('span', 'rv-st-off', '★★★★★'.slice(Math.round(n))); s.appendChild(d); return s; }
  var etapeName = function (slug) { var e = A.ETAPES.filter(function (x) { return x.slug === slug; })[0]; return e ? e.name : slug; };
  var rerender = [];
  document.addEventListener('click', function (e) { if (e.target.closest('[data-setlang]')) setTimeout(function () { rerender.forEach(function (f) { f(); }); }, 0); });
  function qs(k) { return new URLSearchParams(location.search).get(k); }
  function here() { var p = location.pathname.replace(/\/+$/, '').split('/').pop().replace(/\.html$/, '') || 'index'; return p; }
  function errMsg(e) {
    var s = e && e.status;
    if (s === 401 || s === 419) return T('Sesi habis. Masuk kembali; isi formulirmu tetap ada.', 'Session expired. Sign in again; your form is kept.');
    if (s === 429) return T('Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.', 'Too many attempts. Wait a moment and try again.');
    if (s === 413) return T('Foto terlalu besar. Kurangi jumlah atau ukuran foto.', 'Photos are too large. Use fewer or smaller photos.');
    if (s === 403) return T('Akses ditolak.', 'Access denied.');
    return T('Terjadi kesalahan. Coba lagi.', 'Something went wrong. Try again.');
  }
  function fieldErrors(form, errors) {
    $$('.fe', form).forEach(function (n) { n.innerHTML = ''; });
    $$('[aria-invalid]', form).forEach(function (i) { i.removeAttribute('aria-invalid'); });
    Object.keys(errors || {}).forEach(function (k) { var n = $('[data-fe="' + k + '"]', form); if (n) n.innerHTML = TA(errors[k]); var i = form.elements[k]; if (i && i.setAttribute) i.setAttribute('aria-invalid', 'true'); });
  }

  /* ---------- header: masuk / nama ---------- */
  function headerAuth() {
    var nav = $('.bar nav'); if (!nav) return;
    $$('[data-auth]', nav).forEach(function (n) { n.remove(); });
    var u = A.me(), before = $('#passBtn', nav) || null, cur = here(), isEtape = !!document.body.dataset.etape;
    function add(node) { node.setAttribute('data-auth', ''); nav.insertBefore(node, before); }
    if (!u) {
      var a = el('button', 'pill'); a.type = 'button'; a.setAttribute('data-open-auth', 'login'); a.innerHTML = T('Masuk', 'Sign in'); add(a);
    } else {
      if (u.role === 'admin') { var m = el('a', 'pill hide-s'); m.href = SL_BOOT.routes.admin; m.innerHTML = T('Moderasi', 'Moderation'); add(m); }
      var b = el('a', 'pill pill-user'); b.href = SL_BOOT.routes.akun; b.title = u.name; b.textContent = u.name; add(b);
    }
  }

  /* ---------- bagian Rating & Ulasan di tiap etape ---------- */
  function buildReviews(sec) {
    var slug = sec.dataset.ulasan, name = etapeName(slug), page = here();
    var nested = !!sec.closest('.wrap');
    sec.classList.add('rvw');
    sec.innerHTML = (nested ? '' : '<div class="wrap">') +
      '<h2 id="ulasan-h">' + T('Rating &amp; ulasan', 'Ratings &amp; reviews') + '</h2>' +
      '<div class="rv-grid"><div class="rv-left">' +
        '<div class="rv-sum"><div class="rv-avg" id="rvAvg">–</div><div><div id="rvStars"></div><div class="rv-cnt" id="rvCnt"></div></div></div>' +
        '<ul class="rv-list" id="rvList"></ul><button class="pill" type="button" id="rvMore" hidden>' + T('Muat ulasan berikutnya', 'Load more reviews') + '</button>' +
      '</div><div class="rv-right" id="rvFormBox"></div></div>' + (nested ? '' : '</div>');
    var page_ = 1, list = $('#rvList', sec), more = $('#rvMore', sec);

    function paintSummary(s) {
      $('#rvAvg', sec).textContent = s.count ? fmtAvg(s.average) : '–';
      var st = $('#rvStars', sec); st.innerHTML = ''; st.appendChild(stars(s.average));
      $('#rvCnt', sec).innerHTML = s.count ? '<b>' + s.count + '</b> ' + T('ulasan', s.count === 1 ? 'review' : 'reviews') : T('Belum ada ulasan', 'No reviews yet');
    }
    function item(r) {
      var li = el('li', 'rv-item');
      var top = el('div', 'rv-top'); top.appendChild(el('b', 'rv-name', r.name));
      top.appendChild(stars(r.rating)); top.appendChild(el('time', 'rv-date', fmtDate(r.updated_at))); li.appendChild(top);
      if (r.comment) li.appendChild(el('p', 'rv-c', r.comment));
      if (r.photos.length) { var ph = el('div', 'rv-ph'); r.photos.forEach(function (p) { var i = el('img'); i.src = p.path; i.alt = (isEn() ? 'Photo in review by ' : 'Foto dalam ulasan ') + r.name; i.loading = 'lazy'; ph.appendChild(i); }); li.appendChild(ph); }
      return li;
    }
    function load(reset) {
      if (reset) { page_ = 1; list.innerHTML = ''; }
      return A.reviews(slug, page_).then(function (d) {
        paintSummary(d); d.items.forEach(function (r) { list.appendChild(item(r)); });
        if (!list.children.length) { var li = el('li', 'rv-empty'); li.innerHTML = T('Belum ada ulasan untuk etape ini. Jadilah yang pertama.', 'No reviews for this stage yet. Be the first.'); list.appendChild(li); }
        more.hidden = !d.has_more;
      }, function () { list.innerHTML = '<li class="rv-empty">' + T('Ulasan tidak dapat dimuat.', 'Reviews could not be loaded.') + '</li>'; });
    }
    more.addEventListener('click', function () { page_++; load(false); });

    /* form */
    var box = $('#rvFormBox', sec);
    function paintForm() {
      var u = A.me(); box.innerHTML = '';
      var card = el('div', 'rv-card'); box.appendChild(card);
      if (!u) {
        card.innerHTML = '<h3>' + T('Beri rating ' + name, 'Rate ' + name) + '</h3><p>' + T('Masuk untuk memberi rating dan ulasan. Cap paspor didapat lewat misi etape, tanpa perlu masuk.', 'Sign in to rate and review. The passport stamp comes from the stage mission, no account needed.') + '</p>' +
          '<div class="rv-row"><button class="btn" type="button" data-open-auth="login">' + T('Masuk untuk memberi rating', 'Sign in to rate') + '</button><button class="pill" type="button" data-open-auth="register">' + T('Daftar', 'Register') + '</button></div>';
        return;
      }
      if (u.role === 'admin') { card.innerHTML = '<h3>' + T('Mode admin', 'Admin mode') + '</h3><p>' + T('Admin tidak memberi rating. Kelola ulasan di halaman moderasi.', 'Admins do not rate. Manage reviews on the moderation page.') + '</p><a class="btn" href="' + SL_BOOT.routes.admin + '">' + T('Buka moderasi', 'Open moderation') + '</a>'; return; }
      var mine = A.myReview(slug), keepIds = mine ? mine.photos.map(function (p) { return p.id; }) : [], removed = [], added = [];
      card.innerHTML = '<h3>' + (mine ? T('Ulasanmu', 'Your review') : T('Beri rating ' + name, 'Rate ' + name)) + '</h3>' +
        (mine ? '<p class="rv-stamped">' + T('Cap paspor didapat lewat misi etape, bukan lewat rating.', 'The passport stamp comes from the stage mission, not from rating.') + '</p>' : '<p class="rv-stamped">' + T('Cap paspor didapat lewat misi etape, bukan lewat rating.', 'The passport stamp comes from the stage mission, not from rating.') + '</p>') +
        '<form id="rvForm" novalidate>' +
        '<fieldset class="rv-stars"><legend>' + T('Rating (wajib)', 'Rating (required)') + '</legend><div class="rv-stin">' +
        [5, 4, 3, 2, 1].map(function (n) { return '<input type="radio" class="sr" name="rating" id="rs' + n + '" value="' + n + '"' + (mine && mine.rating === n ? ' checked' : '') + '><label for="rs' + n + '" title="' + n + '"><span class="sr">' + n + '</span>★</label>'; }).join('') +
        '</div><div class="fe" data-fe="rating" role="alert"></div></fieldset>' +
        '<label class="rv-lab" for="rvComment">' + T('Komentar (opsional)', 'Comment (optional)') + '</label>' +
        '<textarea id="rvComment" name="comment" rows="4" maxlength="1200"></textarea><div class="rv-cc"><span id="rvCc">0</span>/1000</div><div class="fe" data-fe="comment" role="alert"></div>' +
        '<div class="rv-lab">' + T('Foto (opsional, maks. 4)', 'Photos (optional, up to 4)') + '</div>' +
        '<div class="rv-photos" id="rvPhotos"></div>' +
        '<input type="file" id="rvFile" accept="image/jpeg,image/png,image/webp" multiple class="sr">' +
        '<label class="pill" for="rvFile" id="rvFileBtn" tabindex="0">' + T('Pilih foto', 'Choose photos') + '</label>' +
        '<p class="rv-hint">' + T('JPG, PNG, atau WebP, maks. 2 MB per foto. Foto diperkecil dan metadata lokasi dibuang.', 'JPG, PNG or WebP, up to 2 MB each. Photos are resized and location metadata is removed.') + '</p>' +
        '<div class="fe" data-fe="photos" role="alert"></div>' +
        '<div class="rv-row"><button class="btn" type="submit" id="rvSubmit">' + (mine ? T('Simpan perubahan', 'Save changes') : T('Kirim ulasan', 'Submit review')) + '</button></div>' +
        '<div class="rv-status" id="rvStatus" role="status" aria-live="polite"></div></form>';
      var form = $('#rvForm', card), ta = $('#rvComment', card), cc = $('#rvCc', card), pbox = $('#rvPhotos', card);
      if (window.SL_BOOT && SL_BOOT.photos === false) { $$('#rvPhotos, #rvFileBtn, .rv-hint, [data-fe="photos"]', card).forEach(function (n) { n.style.display = 'none'; }); var fl = $$('.rv-lab', card)[1]; if (fl) fl.style.display = 'none'; }
      ta.value = mine ? mine.comment : ''; cc.textContent = ta.value.length;
      ta.addEventListener('input', function () { cc.textContent = ta.value.length; cc.parentNode.classList.toggle('over', ta.value.length > 1000); });
      $('#rvFileBtn', card).addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#rvFile', card).click(); } });
      function total() { return keepIds.length - removed.length + added.length; }
      function paintPhotos() {
        pbox.innerHTML = '';
        if (mine) mine.photos.forEach(function (p) {
          if (removed.indexOf(p.id) > -1) return;
          pbox.appendChild(thumb(p.path, function () { removed.push(p.id); paintPhotos(); }));
        });
        added.forEach(function (src, i) { pbox.appendChild(thumb(src, function () { added.splice(i, 1); paintPhotos(); })); });
      }
      function thumb(src, onRemove) {
        var w = el('div', 'rv-th'), i = el('img'); i.src = src; i.alt = isEn() ? 'Selected photo' : 'Foto terpilih'; w.appendChild(i);
        var b = el('button', 'rv-x'); b.type = 'button'; b.setAttribute('aria-label', isEn() ? 'Remove photo' : 'Hapus foto'); b.textContent = '×'; b.addEventListener('click', onRemove); w.appendChild(b); return w;
      }
      paintPhotos();
      $('#rvFile', card).addEventListener('change', function (e) {
        var errs = [], files = [].slice.call(e.target.files); e.target.value = '';
        var jobs = files.map(function (f) {
          if (['image/jpeg', 'image/png', 'image/webp'].indexOf(f.type) < 0) { errs.push(['Jenis berkas tidak didukung: ' + f.name, 'Unsupported file type: ' + f.name]); return null; }
          if (f.size > 2 * 1024 * 1024) { errs.push(['Foto lebih dari 2 MB: ' + f.name, 'Photo over 2 MB: ' + f.name]); return null; }
          if (total() + 1 > 4) { errs.push(['Maksimal 4 foto per ulasan.', 'A review can have up to 4 photos.']); return null; }
          return shrink(f).then(function (d) { if (total() < 4) added.push(d); }, function () { errs.push(['Foto tidak dapat dibaca: ' + f.name, 'Could not read photo: ' + f.name]); });
        }).filter(Boolean);
        Promise.all(jobs).then(function () { paintPhotos(); fieldErrors(form, errs.length ? { photos: errs[0] } : {}); });
      });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var st = $('#rvStatus', card), btn = $('#rvSubmit', card); fieldErrors(form, {}); st.innerHTML = '';
        var rating = (form.rating && form.rating.value) || '';
        btn.disabled = true; /* tombol dikunci selama pengiriman */
        A.saveReview(slug, { rating: rating, comment: ta.value, photos: added, removePhotos: removed }).then(function (res) {
          st.className = 'rv-status ok'; st.innerHTML = T('Ulasan tersimpan.', 'Review saved.');
          paintSummary(res.summary); load(true);
          /* cap tidak lagi dari rating / stamps no longer come from ratings */
          paintForm();
          var s2 = $('#rvStatus', box); if (s2) { s2.className = 'rv-status ok'; s2.innerHTML = T('Ulasan tersimpan.', 'Review saved.') + ''; }
        }, function (er) {
          st.className = 'rv-status bad';
          if (er.status === 422) { fieldErrors(form, er.errors); st.innerHTML = T('Periksa isian yang bertanda.', 'Check the highlighted fields.'); }
          else st.innerHTML = errMsg(er);
          btn.disabled = false;
        });
      });
    }
    function shrink(file) {
      return new Promise(function (res, rej) {
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () { var m = 800, r = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .7)); };
        img.onerror = function () { URL.revokeObjectURL(url); rej(); }; img.src = url;
      });
    }
    paintForm(); load(true);
    document.addEventListener('sl:auth', function () {
      var u2 = A.me(), f = $('#rvForm', box);
      if (f && u2 && u2.role !== 'admin') { var b = $('#rvSubmit', box), s = $('#rvStatus', box); if (b) b.disabled = false; if (s) { s.className = 'rv-status ok'; s.innerHTML = T('Kamu sudah masuk lagi. Kirim ulasannya sekali lagi.', 'You are signed in again. Submit your review once more.'); } return; }
      paintForm();
    });
    rerender.push(function () { load(true); });
  }

  /* ---------- halaman akun ---------- */
  /* ---------- modal masuk / daftar: tampil di halaman yang sedang dibuka ---------- */
  var dlg = null, lastFocus = null, closeCb = null, authMode = 'login';
  function toast(html) {
    var t = $('#slToast'); if (!t) { t = el('div', 'toast'); t.id = 'slToast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    t.innerHTML = html; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 2800);
  }
  function openAuth(mode, opts) {
    opts = opts || {}; authMode = mode === 'register' ? 'register' : 'login'; closeCb = opts.onClose || null;
    lastFocus = document.activeElement;
    if (!dlg) {
      dlg = el('dialog', 'authd'); dlg.setAttribute('aria-labelledby', 'authT'); document.body.appendChild(dlg);
      dlg.addEventListener('click', function (e) { if (e.target === dlg) closeAuth(); });
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); closeAuth(); });
    }
    renderAuth();
    if (window.SL && SL.closePassport) SL.closePassport();
    if (!dlg.open) { dlg.showModal(); document.documentElement.classList.add('lock'); }
    var f = $('input', dlg); if (f) f.focus();
  }
  function closeAuth(silent) {
    if (!dlg || !dlg.open) return;
    dlg.close(); document.documentElement.classList.remove('lock');
    if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
    var cb = closeCb; closeCb = null; if (!silent && cb) cb();
  }
  var STATIC_NOTE = ['Di situs statis ini, akun dan ulasan hanya tersimpan di peramban kamu.', 'On this static site, accounts and reviews are only stored in your browser.'];
  function renderAuth() {
    var reg = authMode === 'register', dots = ['#0B8A6A', '#3D5AFE', '#E8620C', '#D81E36', '#A87400'].map(function (c, i) { return '<li style="--c:' + c + ';--i:' + i + '"></li>'; }).join('');
    dlg.innerHTML = '<div class="authd-in"><button class="authd-x" type="button" aria-label="Tutup / Close">×</button>' +
      '<ul class="st5 mini" aria-hidden="true">' + dots + '</ul>' +
      '<h2 id="authT">' + (reg ? T('Daftar', 'Register') : T('Masuk', 'Sign in')) + '</h2>' +
      '<p class="lead">' + (reg ? T('Buat akun untuk memberi rating dan ulasan. Cap paspor didapat dari misi, tanpa perlu akun.', 'Create an account to rate and review. Passport stamps come from missions, no account needed.') : T('Masuk untuk memberi rating dan ulasan.', 'Sign in to rate and review.')) + '</p>' +
      '<p class="hint" id="staticNote">' + T(STATIC_NOTE[0], STATIC_NOTE[1]) + '</p>' +
      '<form id="authForm" class="auth-card" novalidate>' +
      (reg ? '<label class="f" for="adName">' + T('Nama', 'Name') + '</label><input id="adName" name="name" type="text" autocomplete="nickname" maxlength="50" required><p class="hint">' + T('Nama tampil publik pada ulasanmu. Nama panggilan boleh.', 'Your name is shown publicly on your reviews. A nickname is fine.') + '</p><div class="fe" data-fe="name" role="alert"></div>' : '') +
      '<label class="f" for="adEmail">Email</label><input id="adEmail" name="email" type="email" autocomplete="email" inputmode="email" required><div class="fe" data-fe="email" role="alert"></div>' +
      '<label class="f" for="adPw">' + T('Kata sandi', 'Password') + '</label><input id="adPw" name="password" type="password" autocomplete="' + (reg ? 'new-password' : 'current-password') + '" required>' +
      (reg ? '<p class="hint" id="pwHint"><i aria-hidden="true">○</i> ' + T('Minimal 8 karakter', 'At least 8 characters') + '</p>' : '') +
      '<div class="fe" data-fe="password" role="alert"></div>' +
      '<div class="rv-status" id="authStatus" role="alert" aria-live="polite"></div>' +
      '<button class="btn wide" type="submit">' + (reg ? T('Buat akun', 'Create account') : T('Masuk', 'Sign in')) + '</button></form>' +
      '<p class="auth-alt">' + (reg ? T('Sudah punya akun?', 'Already registered?') + ' <button type="button" class="linkbtn" data-swap="login">' + T('Masuk', 'Sign in') + '</button>' : T('Belum punya akun?', 'No account yet?') + ' <button type="button" class="linkbtn" data-swap="register">' + T('Daftar', 'Register') + '</button>') + '</p>' +
      '</div>';
    var form = $('#authForm', dlg);
    pwToggles(dlg);
    $('.authd-x', dlg).addEventListener('click', function () { closeAuth(); });
    $$('[data-swap]', dlg).forEach(function (b) { b.addEventListener('click', function () { authMode = b.dataset.swap; renderAuth(); var f = $('input', dlg); if (f) f.focus(); }); });
    var hint = $('#pwHint', dlg); if (hint) form.password.addEventListener('input', function () { var ok = form.password.value.length >= 8; hint.classList.toggle('ok', ok); hint.firstElementChild.textContent = ok ? '✓' : '○'; });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); fieldErrors(form, {}); var st = $('#authStatus', dlg); st.innerHTML = ''; st.className = 'rv-status';
      var btn = $('button[type=submit]', form); btn.disabled = true; btn.classList.add('busy');
      var data = { name: form.name && form.name.value, email: form.email.value, password: form.password.value };
      (reg ? A.register(data) : A.login(data)).then(function (u) {
        closeCb = null; closeAuth(true); afterAuth(u, reg);
      }, function (er) {
        btn.disabled = false; btn.classList.remove('busy'); st.className = 'rv-status bad';
        if (er.status === 422 && er.message === 'generic') { st.innerHTML = T('Email atau kata sandi tidak cocok.', 'Email or password did not match.'); form.email.setAttribute('aria-invalid', 'true'); form.password.setAttribute('aria-invalid', 'true'); }
        else if (er.status === 422) { fieldErrors(form, er.errors); st.innerHTML = T('Periksa isian yang bertanda.', 'Check the highlighted fields.'); }
        else st.innerHTML = errMsg(er);
      });
    });
  }
  /* setelah masuk: tetap di halaman, segarkan bagian yang bergantung pada akun */
  function afterAuth(u, reg) {
    var pg = document.body.dataset.page;
    if (pg === 'akun' || pg === 'admin') { location.reload(); return; }
    headerAuth();
    if (window.SL && SL.refreshPassport) SL.refreshPassport();
    document.dispatchEvent(new CustomEvent('sl:auth', { detail: u }));
    var nm = u.name.replace(/[<>&]/g, '');
    toast(reg ? T('Akun dibuat. Selamat datang, ' + nm + '!', 'Account created. Welcome, ' + nm + '!') : T('Halo, ' + nm + '. Kamu sudah masuk.', 'Hi, ' + nm + '. You are signed in.'));
  }
  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open-auth]'); if (o) { e.preventDefault(); openAuth(o.getAttribute('data-open-auth')); }
  });

  function pageAccount() {
    var u = A.me(); if (!u) { openAuth('login', { onClose: function () { location.replace(SL_BOOT.routes.home); } }); return; }
    $('#acName').textContent = u.name; $('#acEmail').textContent = u.email;
    $('#nameForm').name.value = u.name;
    $('#nameForm').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, st = $('#nameStatus'); fieldErrors(f, {});
      A.updateName(f.name.value).then(function (nu) { st.className = 'rv-status ok'; st.innerHTML = T('Nama diperbarui.', 'Name updated.'); $('#acName').textContent = nu.name; headerAuth(); }, function (er) { st.className = 'rv-status bad'; if (er.status === 422) fieldErrors(f, er.errors); st.innerHTML = er.status === 422 ? '' : errMsg(er); });
    });
    $('#pwForm').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, st = $('#pwStatus'); fieldErrors(f, {});
      A.changePassword(f.old.value, f.password.value).then(function () { f.reset(); st.className = 'rv-status ok'; st.innerHTML = T('Kata sandi diganti.', 'Password changed.'); }, function (er) { st.className = 'rv-status bad'; if (er.status === 422) { fieldErrors(f, er.errors); st.innerHTML = ''; } else st.innerHTML = errMsg(er); });
    });
    $('#logoutBtn').addEventListener('click', function () { A.logout().then(function () { location.href = SL_BOOT.routes.home; }); });
    function paintStamps() {
      var p = (window.SL && SL.stamps && SL.stamps()) || {}, ul = $('#acStamps'); ul.innerHTML = '';
      A.ETAPES.forEach(function (e) { var li = el('li'); li.className = p[e.slug] ? 'on' : ''; li.appendChild(el('b', '', e.name)); var s = el('span'); if (p[e.slug]) s.textContent = fmtDate(p[e.slug]); else s.innerHTML = T('belum didapat', 'not earned yet'); li.appendChild(s); ul.appendChild(li); });
    }
    paintStamps(); rerender.push(paintStamps);
  }
  function pageAdmin() {
    var u = A.me(); if (!u) { openAuth('login', { onClose: function () { location.replace(SL_BOOT.routes.home); } }); return; }
    if (u.role !== 'admin') { location.replace(SL_BOOT.routes.galat403); return; }
    var list = $('#adList'), fe = $('#fEtape'), fh = $('#fHidden');
    fe.innerHTML = '<option value="">' + (isEn() ? 'All stages' : 'Semua etape') + '</option>' + A.ETAPES.map(function (e) { return '<option value="' + e.slug + '">' + e.name + '</option>'; }).join('');
    function paint() {
      A.adminReviews({ etape: fe.value, hidden: fh.checked }).then(function (rs) {
        list.innerHTML = ''; $('#adCount').textContent = rs.length;
        if (!rs.length) { var li = el('li', 'rv-empty'); li.innerHTML = T('Tidak ada ulasan untuk filter ini.', 'No reviews for this filter.'); list.appendChild(li); return; }
        rs.forEach(function (r) {
          var li = el('li', 'rv-item ad-item' + (r.is_hidden ? ' hid' : ''));
          var top = el('div', 'rv-top'); top.appendChild(el('b', 'rv-name', r.name)); top.appendChild(el('span', 'rv-tag', etapeName(r.etape_slug)));
          if (r.is_hidden) { var h = el('span', 'rv-tag bad'); h.innerHTML = T('tersembunyi', 'hidden'); top.appendChild(h); }
          top.appendChild(stars(r.rating)); top.appendChild(el('time', 'rv-date', fmtDate(r.updated_at))); li.appendChild(top);
          if (r.comment) li.appendChild(el('p', 'rv-c', r.comment));
          if (r.photos.length) { var ph = el('div', 'rv-ph'); r.photos.forEach(function (p) { var w = el('div', 'rv-th'), i = el('img'); i.src = p.path; i.alt = ''; w.appendChild(i); var b = el('button', 'rv-x'); b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', isEn() ? 'Delete photo' : 'Hapus foto'); b.addEventListener('click', function () { if (confirm(isEn() ? 'Delete this photo?' : 'Hapus foto ini?')) A.adminDeletePhoto(p.id).then(paint); }); w.appendChild(b); ph.appendChild(w); }); li.appendChild(ph); }
          var act = el('div', 'rv-row'), tb = el('button', 'pill'); tb.type = 'button'; tb.innerHTML = r.is_hidden ? T('Tampilkan kembali', 'Show again') : T('Sembunyikan', 'Hide'); tb.addEventListener('click', function () { A.adminToggle(r.id).then(paint); }); act.appendChild(tb); li.appendChild(act);
          list.appendChild(li);
        });
      });
    }
    fe.addEventListener('change', paint); fh.addEventListener('change', paint); paint(); rerender.push(paint);
  }
  var ERR = {
    403: ['Bukan jalurmu', 'Not your road', 'Halaman ini hanya untuk admin.', 'This page is for admins only.'],
    404: ['Jalan buntu', 'Dead end', 'Halaman yang kamu cari tidak ada di peta.', 'The page you are looking for is not on the map.'],
    419: ['Sesi habis', 'Session expired', 'Masuk kembali untuk melanjutkan. Isian formulir tidak hilang bila kamu kembali ke halaman etape.', 'Sign in again to continue. Your form is kept when you return to the stage page.'],
    429: ['Terlalu banyak percobaan', 'Too many attempts', 'Tunggu sebentar lalu coba lagi.', 'Wait a moment and try again.']
  };
  function pageError() {
    var k = qs('kode') || document.body.dataset.kode; if (!ERR[k]) k = '404'; var e = ERR[k];
    $('#errCode').textContent = k; $('#errTitle').innerHTML = T(e[0], e[1]); $('#errText').innerHTML = T(e[2], e[3]); document.title = 'Singgah Lah · ' + k;
  }

  /* ---------- footer: kredit ---------- */
  function footerLink() {
    var f = $('.foot .wrap'); if (!f || $('[data-kredit]', f) || here() === 'kredit') return;
    var a = el('a'); a.href = SL_BOOT.routes.kredit; a.setAttribute('data-kredit', ''); a.innerHTML = T('Kredit foto dan sumber', 'Photo credits and sources'); a.style.cssText = 'display:inline-block;margin-left:14px;color:inherit'; f.appendChild(a);
  }

  function pwToggles(root) {
    $$('.auth-card input[type=password]', root || document).forEach(function (i) {
      var wrap = i.parentNode; if (!wrap.classList.contains('pw')) { wrap = el('div', 'pw'); i.parentNode.insertBefore(wrap, i); wrap.appendChild(i); }
      var b = el('button', 'pill'); b.type = 'button'; b.innerHTML = T('Lihat', 'Show'); b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { var show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.setAttribute('aria-pressed', show); b.innerHTML = show ? T('Sembunyi', 'Hide') : T('Lihat', 'Show'); });
      wrap.appendChild(b);
    });
  }
  /* ---------- navigasi bab atas / top chapter nav (Toba punya versi sendiri) ---------- */
  var CHAP = {
    medan: { menu: ['Menu', 'Menu'], 'k-h': ['Kamus kedai', 'Phrasebook'], 'p-h': ['Tiket', 'Tickets'], 'misi-h': ['Misi', 'Mission'], 'ulasan-h': ['Ulasan', 'Reviews'], 'f-h': ['Lanjut', 'Next'] },
    lawang: { catatan: ['Catatan', 'Field notes'], 'misi-h': ['Misi', 'Mission'], 'ulasan-h': ['Ulasan', 'Reviews'], 'f-h': ['Lanjut', 'Next'] },
    karo: { 'l-h': ['Ladang', 'Fields'], 's-h': ['Label karung', 'Sack labels'], 'a-h': ['Naik dari Medan', 'Climb'], 'b-h': ['Budaya', 'Culture'], 'p-h': ['Stasiun', 'Stops'], 'c-h': ['Legenda', 'Legend'], 'k-h': ['Cakap Karo', 'Cakap Karo'], 't-h': ['Naik ke sini', 'Getting here'], 'misi-h': ['Misi', 'Mission'], 'ulasan-h': ['Ulasan', 'Reviews'], 'f-h': ['Lanjut', 'Next'] },
    nias: { 'r-h': ['Tiga babak', 'Three acts'], 'k-h': ['Katalog', 'Catalogue'], 'j-h': ['Misi', 'Mission'], 'f-h': ['Bekal', 'Provisions'], 'c-h': ['Warna', 'Colour'], 's-h': ['Cerita', 'Stories'], 'm-h': ['Kapan berlabuh', 'When to land'], 'ulasan-h': ['Ulasan', 'Reviews'] }
  };
  function buildChap() {
    var ul = $('[data-ulasan]'), nav = $('#chap'), map = ul && CHAP[ul.dataset.ulasan];
    if (!nav || !map || nav.children.length) return;
    var items = [];
    $$('main #menu, main #catatan, main section.blk').forEach(function (s) {
      var h = s.id === 'menu' || s.id === 'catatan' ? null : s.querySelector('h2');
      var key = h ? h.id : s.id, lab = map[key];
      if (!lab) return;
      if (!s.id) s.id = 'c-' + key;
      items.push({ s: s, lab: lab });
    });
    var slug = ul.dataset.ulasan, ec = (window.SL && SL.ETAPE || []).filter(function (x) { return x.id === slug; })[0];
    nav.innerHTML = items.map(function (it) { var m = it.lab[0] === 'Misi'; return '<a href="#' + it.s.id + '"' + (m ? ' class="is-misi" style="--mc:' + (ec ? ec.c : '#E8620C') + '"' : '') + '>' + T(it.lab[0], it.lab[1]) + '</a>'; }).join('');
    function misiDone() { var st = (window.SL && SL.stamps && SL.stamps()) || {}; $$('a.is-misi', nav).forEach(function (a) { a.classList.toggle('done', !!st[slug]); }); }
    misiDone(); document.addEventListener('sl:stamped', misiDone);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          $$('a', nav).forEach(function (a) { a.setAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id); });
          var cur = $('a[aria-current="true"]', nav);
          if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: cur.offsetLeft - 16, behavior: 'smooth' });
        });
      }, { rootMargin: '-35% 0px -60% 0px' });
      items.forEach(function (it) { io.observe(it.s); });
    }
  }
  function init() {
    A.ready.then(function () {
      headerAuth(); footerLink();
      $$('[data-ulasan]').forEach(buildReviews); buildChap();
      var pg = document.body.dataset.page;
      if (pg === 'akun') pageAccount(); else if (pg === 'admin') pageAdmin(); else if (pg === 'galat') pageError();
      if (window.SL && SL.refreshPassport) SL.refreshPassport();
      if (location.hash === '#ulasan') { var s = $('#ulasan'); if (s) setTimeout(function () { s.scrollIntoView(); }, 60); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
