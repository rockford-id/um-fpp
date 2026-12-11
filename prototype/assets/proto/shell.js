/* shell.js — membangun layout Portal v3 secara sinkron SEBELUM portal-ui.js dimuat. */
(function () {
  'use strict';

  var MENU = [
    { nama: 'Uang Muka & FPP', icon: 'bi-wallet2', children: [
      { nama: 'Pengajuan UM', href: 'um/pengajuan.html', menu: 'um/pengajuan' },
      { nama: 'Pertanggungjawaban UM', href: 'um/pj.html', menu: 'um/pj' },
      { nama: 'Form Permohonan Pembayaran (FPP)', href: 'fpp/permohonan.html', menu: 'fpp/permohonan' },
      { nama: 'Perpanjangan UM', href: 'um/perpanjangan.html', menu: 'um/perpanjangan' }
    ] },
    { nama: 'Approval', icon: 'bi-check2-square', children: [
      { nama: 'Approval Kabag', href: 'approval/kabag.html', menu: 'approval/kabag' },
      { nama: 'Verifikasi Dokumen', href: 'approval/verifikasi.html', menu: 'approval/verifikasi' }
    ] },
    { nama: 'Laporan', icon: 'bi-bar-chart', children: [
      { nama: 'UM Outstanding', href: 'laporan/um-outstanding.html', menu: 'laporan/um-outstanding' },
      { nama: 'UM Belum PJ', href: 'laporan/um-belum-pj.html', menu: 'laporan/um-belum-pj' },
      { nama: 'Pengajuan', href: 'laporan/pengajuan.html', menu: 'laporan/pengajuan' },
      { nama: 'Pertanggungjawaban', href: 'laporan/pertanggungjawaban.html', menu: 'laporan/pertanggungjawaban' },
      { nama: 'Transaksi', href: 'laporan/transaksi.html', menu: 'laporan/transaksi' },
      { nama: 'JMU', href: 'laporan/jmu.html', menu: 'laporan/jmu' },
      { nama: 'Dokumen Batal', href: 'laporan/batal.html', menu: 'laporan/batal' },
      { nama: 'Saldo Bulanan', href: 'laporan/saldo-bulanan.html', menu: 'laporan/saldo-bulanan' },
      { nama: 'Konsolidasi', href: 'laporan/konsolidasi.html', menu: 'laporan/konsolidasi' },
      { nama: 'Budget Event', href: 'laporan/budget-event.html', menu: 'laporan/budget-event' }
    ] },
    { nama: 'Master', icon: 'bi-gear', children: [
      { nama: 'Hak Approve', href: 'master/hak-approve.html', menu: 'master/hak-approve' },
      { nama: 'Limit Outstanding', href: 'master/limit-outstanding.html', menu: 'master/limit-outstanding' },
      { nama: 'User Departemen', href: 'master/user-departemen.html', menu: 'master/user-departemen' },
      { nama: 'Jenis Biaya', href: 'master/jenis-biaya.html', menu: 'master/jenis-biaya' },
      { nama: 'Template Cetak', href: 'master/template-cetak.html', menu: 'master/template-cetak' },
      { nama: 'Penomoran', href: 'master/penomoran.html', menu: 'master/penomoran' },
      { nama: 'Ubah Kepemilikan', href: 'master/ubah-kepemilikan.html', menu: 'master/ubah-kepemilikan' },
      { nama: 'Sinkronisasi', href: 'master/sinkronisasi.html', menu: 'master/sinkronisasi' }
    ] },
    { nama: 'Simulasi', icon: 'bi-diagram-3', children: [
      { nama: 'Sistem Eksternal', href: 'simulasi/eksternal.html', menu: 'simulasi/eksternal' }
    ] }
  ];

  var PERAN = ['Pengaju', 'Kabag', 'Verifikator', 'Admin'];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function changed() { window.dispatchEvent(new Event('proto:changed')); }

  // Akses peran / flag BM: lewat Proto bila ada, jika tidak localStorage.
  var S = {
    peran: function () {
      if (window.Proto && window.Proto.peran) return window.Proto.peran();
      return localStorage.getItem('proto.peran') || 'Pengaju';
    },
    setPeran: function (p) {
      if (window.Proto && window.Proto.setPeran) window.Proto.setPeran(p);
      else localStorage.setItem('proto.peran', p);
      changed();
    },
    flagBM: function () {
      if (window.Proto && window.Proto.flagBM) return !!window.Proto.flagBM();
      var v = localStorage.getItem('proto.flagBM');
      return v === null ? true : v === 'true';
    },
    setFlagBM: function (b) {
      if (window.Proto && window.Proto.setFlagBM) window.Proto.setFlagBM(b);
      else localStorage.setItem('proto.flagBM', String(!!b));
      changed();
    },
    reset: function () {
      if (window.Proto && window.Proto.reset) window.Proto.reset();
      else { localStorage.removeItem('proto.peran'); localStorage.removeItem('proto.flagBM'); }
    }
  };

  var body = document.body;
  var root = body.getAttribute('data-root') || '';
  var activeMenu = body.getAttribute('data-menu') || '';
  var title = body.getAttribute('data-title') || '';

  // Demo: halaman yang dikunci per peran langsung dibuka dengan peran yang sesuai, supaya data contohnya terlihat.
  // Peran masih bisa diganti manual di header (halaman lalu menampilkan pesan "khusus peran ...").
  var PERAN_HALAMAN = { 'approval/kabag': 'Kabag', 'approval/verifikasi': 'Verifikator' };
  var perluPeran = PERAN_HALAMAN[activeMenu] || (activeMenu.indexOf('master/') === 0 ? 'Admin' : '');
  if (perluPeran && S.peran() !== perluPeran) {
    if (window.Proto && window.Proto.setPeran) window.Proto.setPeran(perluPeran); else localStorage.setItem('proto.peran', perluPeran);
    window.addEventListener('load', function () {
      if (window.Portal && Portal.toast && Portal.toast.info) Portal.toast.info('Peran diganti ke ' + perluPeran + ' untuk halaman ini.');
    });
  }
  var tpl = document.getElementById('page');

  document.title = (title ? title + ' — ' : '') + 'Prototype UM & FPP';

  // Tema tersimpan diterapkan sinkron (hindari kedipan).
  var theme = localStorage.getItem('smra-theme');

  // Sidebar
  var activeGroup = '';
  var navHtml = '<li class="nav-item"><a href="' + root + 'index.html" class="nav-link' + (activeMenu === 'beranda' ? ' active' : '') +
    '"><i class="bi bi-house-door nav-icon"></i><p>Beranda</p></a></li>';
  MENU.forEach(function (g) {
    var open = g.children.some(function (c) { return c.menu === activeMenu; });
    if (open) activeGroup = g.nama;
    navHtml += '<li class="nav-item has-treeview' + (open ? ' menu-open' : '') + '">' +
      '<a href="#" class="nav-link"><i class="bi ' + g.icon + ' nav-icon"></i><p>' + esc(g.nama) +
      '<i class="right bi bi-caret-left-fill"></i></p></a><ul class="nav nav-treeview">' +
      g.children.map(function (c) {
        return '<li class="nav-item"><a href="' + root + c.href + '" class="nav-link' + (c.menu === activeMenu ? ' active' : '') +
          '"><i class="bi bi-dot nav-icon"></i><p>' + esc(c.nama) + '</p></a></li>';
      }).join('') + '</ul></li>';
  });

  // Breadcrumb
  var crumb = '<a href="' + root + 'index.html">Beranda</a>';
  if (activeGroup) crumb += '<span class="crumb-sep">▸</span><a href="#" onclick="return false">' + esc(activeGroup) + '</a>';
  if (title && activeMenu !== 'beranda') crumb += '<span class="crumb-sep">▸</span><b>' + esc(title) + '</b>';
  else crumb = '<b>Beranda</b>';

  var peranOpts = PERAN.map(function (p) { return '<option value="' + p + '">' + p + '</option>'; }).join('');

  var html =
    '<aside class="main-sidebar">' +
      '<a href="' + root + 'index.html" class="sidebar-brand"><div class="brand-logo-wrap">' +
        '<img src="' + root + 'assets/portal-ui/summarecon.png" alt="Summarecon" class="proto-brand-logo"></div>' +
        '<div class="brand-label"><div class="brand-name">Portal</div><div class="brand-tagline">Summarecon</div></div></a>' +
      '<div class="sidebar-search"><div class="sidebar-search-box"><i class="bi bi-search"></i>' +
        '<input type="search" class="sidebar-search-input" id="sidebarSearchInput" placeholder="Cari menu..."></div></div>' +
      '<div class="sidebar-nav-wrap"><nav><ul class="nav nav-sidebar flex-column" id="sidebarNav">' + navHtml + '</ul></nav></div>' +
      '<div class="sidebar-bottom"><a href="#" class="nav-link" onclick="return false" title="Prototype UM &amp; FPP"><i class="bi bi-info-circle nav-icon"></i><p>Prototype UM &amp; FPP</p></a></div>' +
    '</aside>' +
    '<div id="smra-sidebar-backdrop"></div>' +
    '<div class="content-wrapper-offset">' +
      '<nav class="main-header">' +
        '<div class="header-left"><button class="btn-icon" id="sidebarToggle" type="button" aria-label="Buka/tutup sidebar"><i class="bi bi-list"></i></button>' +
          '<div class="crumb">' + crumb + '</div></div>' +
        '<div class="header-right">' +
          '<span class="proto-badge">PROTOTYPE</span>' +
          '<span id="unit-pill" class="unit-picker proto-unit"><span class="unit-pill-icon">SP</span><span class="unit-pill-content">' +
            '<span class="unit-pill-title">SPCK</span><span class="unit-pill-subtitle">Lokasi: Scientia Garden</span></span></span>' +
          '<label class="proto-ctl" for="protoPeran">Peran <select id="protoPeran" aria-label="Peran">' + peranOpts + '</select></label>' +
          '<label class="proto-ctl proto-switch" for="protoFlagBM"><input type="checkbox" id="protoFlagBM"> Unit pakai Budget Monitoring</label>' +
          '<button type="button" class="proto-reset" id="protoReset"><i class="bi bi-arrow-counterclockwise"></i> Reset data</button>' +
          '<div class="theme-toggle-wrap"><button class="btn-icon" id="themeToggle" type="button" title="Ganti tema" aria-label="Ganti tema"><i class="bi bi-moon-stars" id="themeIcon"></i></button>' +
            '<div class="theme-picker" id="themePicker">' +
              '<button class="theme-option" type="button" data-theme="light"><span class="theme-swatch theme-swatch-light"></span><span>Light</span><i class="bi bi-check2 theme-check"></i></button>' +
              '<button class="theme-option" type="button" data-theme="dark"><span class="theme-swatch theme-swatch-dark"></span><span>Dark</span><i class="bi bi-check2 theme-check"></i></button>' +
              '<button class="theme-option" type="button" data-theme="warm"><span class="theme-swatch theme-swatch-warm"></span><span>Warm</span><i class="bi bi-check2 theme-check"></i></button>' +
            '</div></div>' +
        '</div>' +
      '</nav>' +
      '<div class="content-wrapper ds-content" id="protoContent"></div>' +
      '<footer class="main-footer"><span>Prototype UM &amp; FPP · Portal v3</span></footer>' +
    '</div>';

  var wrapper = document.createElement('div');
  wrapper.className = 'wrapper';
  wrapper.id = 'smra-wrapper';
  wrapper.innerHTML = html;
  if (theme && theme !== 'light') { wrapper.classList.add(theme); body.classList.add(theme); }

  var content = wrapper.querySelector('#protoContent');
  if (tpl) content.appendChild(tpl.content.cloneNode(true));
  body.insertBefore(wrapper, body.firstChild);

  // Kontrol header
  var sel = document.getElementById('protoPeran');
  var chk = document.getElementById('protoFlagBM');
  function sync() { sel.value = S.peran(); chk.checked = S.flagBM(); }
  sync();
  sel.addEventListener('change', function () { S.setPeran(sel.value); });
  chk.addEventListener('change', function () { S.setFlagBM(chk.checked); });
  window.addEventListener('proto:changed', sync);
  document.getElementById('protoReset').addEventListener('click', function () {
    var run = function () { S.reset(); location.reload(); };
    if (window.Portal && Portal.confirm) {
      Portal.confirm({ title: 'Reset data?', message: 'Semua data prototype dikembalikan ke data contoh awal.', variant: 'danger' })
        .then(function (ok) { if (ok) run(); });
    }
  });

  window.Shell = { MENU: MENU, PERAN: PERAN };
})();
