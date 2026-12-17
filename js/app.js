/* WebGIS Aksesibilitas Rumah Sakit & Kepadatan Penduduk Jakarta Barat 2025
   Olivia Nada (NPM 2306208930) – Tugas Pengganti UAS */
(function () {
  'use strict';
  var STATS = META.stats, TOT = META.total, BR = META.breaks;
  var DENS_COL = ['#fff1d6', '#fdc982', '#f08a3e', '#b84a17'];
  var GOV = '#1c6ed4', PVT = '#8a3ffc', WARN = '#e8590c';
  var BUF_COL = { 1: '#0ca678', 2: '#1098ad', 3: '#4263eb' };
  var ROAD = {
    'Jalan Tol': { color: '#7a2a1a', weight: 3.2, z: 9 },
    'Jalan Nasional': { color: '#c92a2a', weight: 2.6, z: 8 },
    'Jalan Arteri': { color: '#d9480f', weight: 2.3, z: 7 },
    'Jalan Layang': { color: '#d9480f', weight: 2.3, z: 7, dashArray: '6 3' },
    'Jalan Kolektor': { color: '#495057', weight: 1.5, z: 6 },
    'Jalan Lokal': { color: '#868e96', weight: .7, z: 4 },
    'Jalan Lain': { color: '#adb5bd', weight: .6, z: 3 },
    'Jalan Setapak': { color: '#adb5bd', weight: .6, z: 3, dashArray: '2 3' },
    'Tidak ada keterangan': { color: '#ced4da', weight: .6, z: 2 }
  };
  var ROAD_K = json_Jalan.kelas;

  /* ---------- helpers ---------- */
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n, d) { return Number(n).toLocaleString('id-ID', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function densClass(v) { for (var i = 1; i < BR.length; i++) if (v <= BR[i] + 1e-6) return i - 1; return BR.length - 2; }
  var toastEl = document.getElementById('toast'), toastT;
  function toast(m) { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 3500); }
  function hav(a, b) {
    var R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(s));
  }
  function km(m) { return m < 1000 ? fmt(m) + ' m' : fmt(m / 1000, 2) + ' km'; }
  var mobile = function () { return window.innerWidth <= 760; };

  /* ---------- peta & basemap ---------- */
  var map = L.map('map', { zoomControl: false, minZoom: 9, maxZoom: 19, zoomSnap: 0.25 });
  var base = {
    'CARTO Positron (terang)': L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', maxZoom: 19, attribution: '&copy; OpenStreetMap contributors &copy; CARTO' }),
    'OpenStreetMap': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }),
    'Citra satelit (Esri)': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Esri, Maxar, Earthstar Geographics' })
  };
  base['CARTO Positron (terang)'].addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a> | Data: BPS 2025, RBI 1:25.000');

  map.createPane('pKec').style.zIndex = 400;
  map.createPane('pBuf').style.zIndex = 410;
  map.createPane('pJalan').style.zIndex = 420;
  map.createPane('pNear').style.zIndex = 640;
  var roadRenderer = L.canvas({ pane: 'pJalan', tolerance: 4 });

  var nearMode = false;

  /* ---------- layer poligon kecamatan (choropleth) ---------- */
  function kecStyle(f) {
    return { pane: 'pKec', color: '#3d4a57', weight: 1.4, opacity: .9, fillColor: DENS_COL[densClass(f.properties.kepadatan)], fillOpacity: .72 };
  }
  function kecPopup(p) {
    return '<div class="pop"><h3>Kecamatan ' + esc(p.nama) + '</h3><div class="sub">Kota Administrasi Jakarta Barat</div><table>' +
      '<tr><th>Jumlah penduduk (2025)</th><td>' + fmt(p.penduduk) + ' jiwa</td></tr>' +
      '<tr><th>Luas (geometri)</th><td>' + fmt(p.luas_km2, 2) + ' km²</td></tr>' +
      '<tr><th>Kepadatan penduduk</th><td>' + fmt(p.kepadatan) + ' jiwa/km²</td></tr>' +
      '<tr><th>Jumlah rumah sakit</th><td>' + p.rs + ' (pemerintah ' + p.rs_pemerintah + ', swasta ' + p.rs_swasta + ')</td></tr>' +
      '<tr><th>RS per 100.000 penduduk</th><td>' + fmt(p.rs_per100k, 2) + '</td></tr>' +
      '<tr><th>Penduduk di luar 1 km</th><td>' + fmt(p.luar1_jiwa) + ' (' + fmt(p.luar1_pct, 1) + '%)</td></tr>' +
      '<tr><th>Penduduk di luar 2 km</th><td>' + fmt(p.luar2_jiwa) + ' (' + fmt(p.luar2_pct, 1) + '%)</td></tr>' +
      '<tr><th>Penduduk di luar 3 km</th><td>' + fmt(p.luar3_jiwa) + ' (' + fmt(p.luar3_pct, 1) + '%)</td></tr>' +
      '</table>' + (p.rs === 0 ? '<div class="warn">Tidak ada rumah sakit di kecamatan ini menurut data sumber.</div>' : '') +
      '<div class="note">Angka di luar jangkauan memakai asumsi penduduk tersebar merata.</div></div>';
  }
  var kecIndex = {};
  var layerKec = L.geoJSON(json_Kecamatan, {
    style: kecStyle,
    onEachFeature: function (f, l) {
      kecIndex[f.properties.nama] = l;
      l.on({
        mouseover: function () { if (!nearMode) { l.setStyle({ weight: 3.5, color: '#10283b', fillOpacity: .85 }); l.bringToFront(); } },
        mouseout: function () { layerKec.resetStyle(l); },
        click: function (e) {
          if (window.__pick) { L.DomEvent.stop(e); window.__pick(e.latlng); return; }
          if (nearMode) { runNearest(e.latlng); return; }
          L.popup({ maxWidth: 320 }).setLatLng(e.latlng).setContent(kecPopup(f.properties)).openOn(map);
        }
      });
    }
  }).addTo(map);
  var labelsKec = L.layerGroup(json_Kecamatan.features.map(function (f) {
    return L.tooltip({ permanent: true, direction: 'center', className: 'kec-label', interactive: false })
      .setLatLng(f.properties.lbl).setContent(esc(f.properties.nama));
  })).addTo(map);
  var HOME = layerKec.getBounds();
  map.fitBounds(HOME, { padding: [10, 10] });

  /* ---------- layer garis jalan ---------- */
  function roadName(k) { return ROAD_K[k]; }
  var layerJalan = L.geoJSON(json_Jalan, {
    renderer: roadRenderer,
    style: function (f) { var s = ROAD[roadName(f.properties.k)]; return { renderer: roadRenderer, color: s.color, weight: s.weight, opacity: .95, dashArray: s.dashArray || null, lineCap: 'round' }; },
    onEachFeature: function (f, l) {
      l.on('click', function (e) {
        L.DomEvent.stop(e);
        if (window.__pick) { window.__pick(e.latlng); return; }
        if (nearMode) { runNearest(e.latlng); return; }
        var p = f.properties;
        L.popup().setLatLng(e.latlng).setContent('<div class="pop"><h3>' + esc(p.n || 'Jalan tanpa nama') + '</h3><div class="sub">Jaringan jalan RBI 1:25.000</div><table>' +
          '<tr><th>Kelas jalan</th><td>' + esc(roadName(p.k)) + '</td></tr>' +
          (p.r ? '<tr><th>Keterangan asli</th><td>' + esc(p.r) + '</td></tr>' : '') +
          '<tr><th>Panjang segmen</th><td>' + km(p.p) + '</td></tr></table></div>').openOn(map);
      });
      l.on('mouseover', function () { if (!nearMode) l.setStyle({ color: '#00b4d8', weight: Math.max(3, l.options.weight + 2) }); });
      l.on('mouseout', function () { layerJalan.resetStyle(l); });
    }
  }).addTo(map);

  /* ---------- layer buffer ---------- */
  var bufLayers = {};
  json_BufferRS.features.slice().reverse().forEach(function (f) {
    var d = f.properties.radius_km;
    bufLayers[d] = L.geoJSON(f, {
      pane: 'pBuf',
      style: { pane: 'pBuf', color: BUF_COL[d], weight: 2, dashArray: d === 1 ? null : (d === 2 ? '6 4' : '2 5'), fillColor: BUF_COL[d], fillOpacity: .08 },
      onEachFeature: function (ff, l) {
        l.on('click', function (e) {
          if (window.__pick) { L.DomEvent.stop(e); window.__pick(e.latlng); return; }
          if (nearMode) { runNearest(e.latlng); return; }
          L.popup().setLatLng(e.latlng).setContent('<div class="pop"><h3>Buffer ' + d + ' km dari rumah sakit</h3><table>' +
            '<tr><th>Luas total buffer</th><td>' + fmt(ff.properties.luas_km2, 2) + ' km²</td></tr>' +
            '<tr><th>Luas di dalam Jakarta Barat</th><td>' + fmt(ff.properties.luas_dlm_jakbar_km2, 2) + ' km² (' + fmt(ff.properties.luas_dlm_jakbar_km2 / TOT.luas * 100, 1) + '% wilayah)</td></tr>' +
            '<tr><th>Penduduk di luar buffer</th><td>± ' + fmt(TOT['luar' + d + '_jiwa']) + ' jiwa (' + fmt(TOT['luar' + d + '_pct'], 1) + '%)</td></tr></table>' +
            '<div class="note">Gabungan (dissolve) lingkaran ' + d + ' km dari 30 rumah sakit; jarak garis lurus.</div></div>').openOn(map);
        });
      }
    });
  });

  /* ---------- layer titik rumah sakit ---------- */
  function rsIcon(p) {
    var c = p.milik_g === 'Pemerintah' ? GOV : PVT;
    var shape = p.jenis_g === 'Umum'
      ? '<circle cx="14" cy="14" r="12" fill="' + c + '" stroke="#fff" stroke-width="2.5"/>'
      : '<rect x="2.5" y="2.5" width="23" height="23" rx="6" fill="' + c + '" stroke="#fff" stroke-width="2.5"/>';
    var flag = p.status === 'Perlu dicek' ? '<span class="flag" style="background:' + WARN + '">!</span>' : (p.status === 'Info belum lengkap' ? '<span class="flag" style="background:#868e96">i</span>' : '');
    return L.divIcon({ className: 'rs-ico', html: '<svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">' + shape + '<path d="M14 8v12M8 14h12" stroke="#fff" stroke-width="3.4"/></svg>' + flag, iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14] });
  }
  function rsPopup(p, ll) {
    var rows = [['Jenis', p.jenis], ['Kepemilikan', p.milik], ['Kecamatan', p.kec], ['Kelurahan', p.kel], ['Layanan 24 jam', p.jam24], ['Telepon', p.telp], ['BPJS', p.bpjs], ['Status data', p.status], ['Koordinat', ll.lat.toFixed(5) + ', ' + ll.lng.toFixed(5)]];
    var h = '<div class="pop"><h3>' + esc(p.nama) + '</h3><div class="sub">' + esc(p.id) + '</div><table>';
    rows.forEach(function (r) { h += '<tr><th>' + r[0] + '</th><td>' + esc(r[1]) + '</td></tr>'; });
    h += '</table>';
    if (p.catatan) h += '<div class="' + (p.status === 'Perlu dicek' ? 'warn' : 'note') + '">' + esc(p.catatan) + '</div>';
    return h + '</div>';
  }
  var allRS = [];
  L.geoJSON(json_RumahSakit, {
    pointToLayer: function (f, ll) {
      var m = L.marker(ll, { icon: rsIcon(f.properties), title: f.properties.nama, riseOnHover: true });
      m.bindPopup(rsPopup(f.properties, ll), { maxWidth: 320 });
      m.bindTooltip(esc(f.properties.nama), { permanent: true, direction: 'right', offset: [14, 0], className: 'rs-label' });
      m.on('click', function () { if (nearMode) { m.closePopup(); runNearest(ll); } });
      m.feature = f;
      allRS.push(m);
      return m;
    }
  });
  var cluster = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 40, disableClusteringAtZoom: 15, spiderfyOnMaxZoom: true });
  cluster.addTo(map);

  /* ---------- filter ---------- */
  var F = { jenis: {}, milik: {}, kec: {} };
  function uniq(key) { var o = {}; allRS.forEach(function (m) { var v = m.feature.properties[key]; o[v] = (o[v] || 0) + 1; }); return o; }
  function buildChecks(elId, key, values, counts) {
    var el = document.getElementById(elId);
    values.forEach(function (v) {
      F[key][v] = true;
      var lab = document.createElement('label');
      lab.innerHTML = '<input type="checkbox" checked> <span>' + esc(v) + '</span><span class="cnt">' + (counts[v] || 0) + '</span>';
      lab.querySelector('input').addEventListener('change', function (e) { F[key][v] = e.target.checked; applyFilter(); });
      el.appendChild(lab);
    });
  }
  var cJ = uniq('jenis'), cM = uniq('milik'), cK = uniq('kec');
  buildChecks('fJenis', 'jenis', Object.keys(cJ).sort(function (a, b) { return a === 'Umum' ? -1 : b === 'Umum' ? 1 : a.localeCompare(b); }), cJ);
  buildChecks('fMilik', 'milik', Object.keys(cM).sort(), cM);
  buildChecks('fKec', 'kec', STATS.map(function (s) { return s.nama; }), cK);
  function visibleRS() {
    return allRS.filter(function (m) { var p = m.feature.properties; return F.jenis[p.jenis] && F.milik[p.milik] && F.kec[p.kec]; });
  }
  function applyFilter() {
    cluster.clearLayers();
    var v = visibleRS();
    cluster.addLayers(v);
    document.getElementById('filterCount').textContent = 'Menampilkan ' + v.length + ' dari ' + allRS.length + ' rumah sakit.';
  }
  function setAll(on) {
    document.querySelectorAll('#t-filter input[type=checkbox]').forEach(function (c) { c.checked = on; });
    ['jenis', 'milik', 'kec'].forEach(function (k) { Object.keys(F[k]).forEach(function (v) { F[k][v] = on; }); });
    applyFilter();
  }
  document.getElementById('fAll').onclick = function () { setAll(true); };
  document.getElementById('fNone').onclick = function () { setAll(false); };
  applyFilter();

  /* ---------- daftar layer + legenda ---------- */
  var ov = {};
  ov['<span class="lg-dot" style="background:' + GOV + '"></span>Rumah sakit (titik)'] = cluster;
  ov['<span class="lg-line" style="border-color:#d9480f"></span>Jaringan jalan (garis)'] = layerJalan;
  ov['<span class="sw" style="background:' + DENS_COL[2] + ';border:1px solid #3d4a57"></span>Kepadatan per kecamatan (poligon)'] = layerKec;
  ov['<span class="sw" style="background:none;border:0;font-weight:700">Aa</span>Label kecamatan'] = labelsKec;
  [1, 2, 3].forEach(function (d) { ov['<span class="lg-line" style="border-color:' + BUF_COL[d] + '"></span>Buffer ' + d + ' km'] = bufLayers[d]; });
  var layersCtl = L.control.layers(base, ov, { collapsed: mobile(), position: 'topright' }).addTo(map);

  var Legend = L.Control.extend({
    options: { position: 'bottomright' },
    onAdd: function () {
      var d = L.DomUtil.create('details', 'legend'); d.open = !mobile();
      var h = '<summary>Legenda</summary><h4>Kepadatan penduduk 2025 (jiwa/km²)<br>Natural breaks (Jenks), 4 kelas</h4>';
      for (var i = 0; i < DENS_COL.length; i++) {
        var lo = i === 0 ? Math.round(BR[0]) : Math.round(BR[i]) + 1, hi = Math.round(BR[i + 1]);
        var names = STATS.filter(function (s) { return densClass(s.kepadatan) === i; }).length;
        h += '<div class="it"><i style="background:' + DENS_COL[i] + '"></i>' + fmt(lo) + ' – ' + fmt(hi) + ' <span class="muted">(' + names + ' kec.)</span></div>';
      }
      h += '<h4>Rumah sakit</h4>' +
        '<div class="it"><span class="lg-dot" style="background:' + GOV + '"></span>Pemerintah</div>' +
        '<div class="it"><span class="lg-dot" style="background:' + PVT + '"></span>Swasta</div>' +
        '<div class="it"><span class="lg-dot" style="background:#adb5bd"></span>Bulat = umum</div>' +
        '<div class="it"><span class="lg-dot" style="background:#adb5bd;border-radius:3px"></span>Kotak = khusus</div>' +
        '<div class="it"><span class="badge b-cek">!</span> Perlu dicek</div>' +
        '<h4>Jaringan jalan</h4>';
      ['Jalan Tol', 'Jalan Nasional', 'Jalan Arteri', 'Jalan Kolektor', 'Jalan Lokal', 'Tidak ada keterangan'].forEach(function (k) {
        h += '<div class="it"><span class="lg-line" style="border-top-width:' + Math.max(1.5, ROAD[k].weight) + 'px;border-color:' + ROAD[k].color + '"></span>' + k + '</div>';
      });
      h += '<h4>Buffer jangkauan</h4>';
      [1, 2, 3].forEach(function (k) { h += '<div class="it"><span class="lg-line" style="border-top-style:' + (k === 1 ? 'solid' : 'dashed') + ';border-color:' + BUF_COL[k] + '"></span>' + k + ' km dari RS</div>'; });
      d.innerHTML = h;
      L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
      return d;
    }
  });
  new Legend().addTo(map);

  /* ---------- kontrol: zoom, alat, ukur, skala ---------- */
  L.control.zoom({ position: 'topleft', zoomInTitle: 'Perbesar', zoomOutTitle: 'Perkecil' }).addTo(map);
  var ICON = {
    home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>',
    full: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    locate: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
    near: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><path d="M12 6.5v6M9 9.5h6"/></svg>'
  };
  var btnNearMap;
  var Tools = L.Control.extend({
    options: { position: 'topleft' },
    onAdd: function () {
      var box = L.DomUtil.create('div', 'leaflet-bar');
      function btn(title, svg, fn) {
        var a = L.DomUtil.create('a', 'tool-btn', box);
        a.href = '#'; a.title = title; a.setAttribute('role', 'button'); a.setAttribute('aria-label', title); a.innerHTML = svg;
        L.DomEvent.on(a, 'click', function (e) { L.DomEvent.stop(e); fn(); });
        return a;
      }
      btn('Tampilan awal', ICON.home, function () { map.fitBounds(HOME, { padding: [10, 10] }); });
      btn('Lokasi saya', ICON.locate, function () { toast('Mencari lokasi Anda…'); map.locate({ setView: true, maxZoom: 16, enableHighAccuracy: true }); });
      btnNearMap = btn('Mode RS terdekat (klik peta)', ICON.near, function () { setNear(!nearMode); });
      btn('Layar penuh', ICON.full, function () {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
        else toast('Browser ini tidak mendukung layar penuh.');
      });
      L.DomEvent.disableClickPropagation(box);
      return box;
    }
  });
  new Tools().addTo(map);
  new L.Control.Measure({
    position: 'topleft', primaryLengthUnit: 'kilometers', secondaryLengthUnit: 'meters',
    primaryAreaUnit: 'hectares', secondaryAreaUnit: 'sqmeters', activeColor: '#e8590c', completedColor: '#c2255c'
  }).addTo(map);
  L.control.scale({ metric: true, imperial: false, position: 'bottomleft', maxWidth: 140 }).addTo(map);
  var Coords = L.Control.extend({
    options: { position: 'bottomleft' },
    onAdd: function () {
      var d = L.DomUtil.create('div', 'coords'); d.textContent = 'Lat, Lon';
      map.on('mousemove', function (e) { d.textContent = e.latlng.lat.toFixed(5) + ', ' + e.latlng.lng.toFixed(5); });
      return d;
    }
  });
  if (!mobile()) new Coords().addTo(map);

  /* ---------- lokasi saya ---------- */
  var locLayer = L.layerGroup().addTo(map);
  map.on('locationfound', function (e) {
    locLayer.clearLayers();
    L.circle(e.latlng, { radius: e.accuracy, color: '#1971c2', weight: 1, fillOpacity: .1, interactive: false }).addTo(locLayer);
    L.circleMarker(e.latlng, { radius: 8, color: '#fff', weight: 3, fillColor: '#1971c2', fillOpacity: 1 }).bindPopup('Lokasi Anda (akurasi ± ' + fmt(e.accuracy) + ' m)').addTo(locLayer);
    runNearest(e.latlng, true);
  });
  map.on('locationerror', function () { toast('Lokasi tidak bisa diakses. Izinkan akses lokasi di browser (perlu HTTPS).'); });

  /* ---------- analisis: RS terdekat ---------- */
  var nearLayer = L.layerGroup().addTo(map);
  var btnNear = document.getElementById('btnNear');
  function setNear(on) {
    if (on && window.__cancelPick) window.__cancelPick();
    nearMode = on;
    document.body.classList.toggle('near-mode', on);
    btnNear.setAttribute('aria-pressed', on ? 'true' : 'false');
    btnNear.textContent = on ? 'Matikan mode RS terdekat' : 'Aktifkan mode RS terdekat';
    if (btnNearMap) btnNearMap.classList.toggle('on', on);
    map.closePopup();
    if (on) toast('Klik lokasi mana saja di peta untuk mencari rumah sakit terdekat.');
  }
  btnNear.onclick = function () { setNear(!nearMode); if (nearMode && mobile()) closePanel(); };
  function runNearest(ll, quiet) {
    var v = visibleRS();
    if (!v.length) { toast('Tidak ada rumah sakit yang tampil. Periksa filter.'); return; }
    var res = v.map(function (m) { return { m: m, d: hav(ll, m.getLatLng()) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 3);
    nearLayer.clearLayers();
    L.circleMarker(ll, { pane: 'pNear', radius: 6, color: '#fff', weight: 2, fillColor: WARN, fillOpacity: 1 }).addTo(nearLayer);
    res.forEach(function (r, i) {
      L.polyline([ll, r.m.getLatLng()], { pane: 'pNear', color: i === 0 ? WARN : '#868e96', weight: i === 0 ? 3.5 : 2, dashArray: i === 0 ? '8 6' : '3 6', opacity: i === 0 ? 1 : .8 })
        .bindTooltip(km(r.d), { permanent: i === 0, direction: 'center', className: i === 0 ? 'near-label' : '' }).addTo(nearLayer);
    });
    var h = '<b>Titik:</b> ' + ll.lat.toFixed(5) + ', ' + ll.lng.toFixed(5) + '<ol>';
    res.forEach(function (r) { h += '<li><a href="#" data-id="' + r.m.feature.properties.id + '">' + esc(r.m.feature.properties.nama) + '</a> – <b>' + km(r.d) + '</b> <span class="muted">(' + esc(r.m.feature.properties.kec) + ')</span></li>'; });
    h += '</ol><span class="muted small">Jarak garis lurus, bukan jarak tempuh. <a href="#" id="nearClear">Hapus hasil</a></span>';
    var out = document.getElementById('nearOut'); out.innerHTML = h;
    out.querySelectorAll('a[data-id]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); goRS(a.getAttribute('data-id')); }; });
    document.getElementById('nearClear').onclick = function (e) { e.preventDefault(); nearLayer.clearLayers(); out.innerHTML = ''; };
    var best = res[0];
    L.popup({ autoPan: true }).setLatLng(ll).setContent('<div class="pop"><h3>RS terdekat</h3><table>' +
      res.map(function (r, i) { return '<tr><th>' + (i + 1) + '. ' + esc(r.m.feature.properties.nama) + '</th><td>' + km(r.d) + '</td></tr>'; }).join('') +
      '</table><div class="note">Jarak garis lurus (haversine) ke ' + v.length + ' RS yang tampil.</div></div>').openOn(map);
    if (!quiet) map.fitBounds(L.latLngBounds([ll, best.m.getLatLng()]).pad(.6), { maxZoom: 16 });
  }
  map.on('click', function (e) { if (window.__pick) { window.__pick(e.latlng); return; } if (nearMode) runNearest(e.latlng); });

  /* ---------- buffer checkbox di panel ---------- */
  var bc = document.getElementById('bufChecks');
  [1, 2, 3].forEach(function (d) {
    var lab = document.createElement('label');
    lab.innerHTML = '<input type="checkbox"> <span class="lg-line" style="border-color:' + BUF_COL[d] + '"></span>Tampilkan buffer ' + d + ' km';
    var cb = lab.querySelector('input');
    cb.onchange = function () { if (cb.checked) bufLayers[d].addTo(map); else map.removeLayer(bufLayers[d]); };
    map.on('overlayadd overlayremove', function () { cb.checked = map.hasLayer(bufLayers[d]); });
    bc.appendChild(lab);
  });

  /* ---------- KPI, grafik, tabel ---------- */
  document.getElementById('kpis').innerHTML = [
    [fmt(TOT.penduduk), 'penduduk 2025 (jiwa)'], [fmt(TOT.rs), 'rumah sakit'],
    [fmt(TOT.kepadatan), 'jiwa/km² (rata-rata kota)'], [fmt(TOT.rs_per100k, 2), 'RS per 100.000 penduduk'],
    ['± ' + fmt(TOT.luar2_pct, 1) + '%', 'penduduk > 2 km dari RS'], ['8', 'kecamatan; Tambora 0 RS']
  ].map(function (k) { return '<div class="kpi"><b>' + k[0] + '</b><span>' + k[1] + '</span></div>'; }).join('');
  document.getElementById('gvf').textContent = 'batas kelas: ' + BR.map(function (b) { return fmt(b); }).join(' | ') + '; GVF = ' + fmt(META.gvf, 3);

  var DEC = { kepadatan: 0, rs_per100k: 2, rs: 0, penduduk: 0, luar1_pct: 1, luar2_pct: 1, luar3_pct: 1 };
  function drawChart() {
    var key = document.getElementById('metric').value, d = DEC[key];
    var rows = STATS.slice().sort(function (a, b) { return b[key] - a[key]; });
    var max = Math.max.apply(null, rows.map(function (r) { return r[key]; })) || 1;
    var col = key === 'kepadatan' ? null : (key.indexOf('luar') === 0 ? WARN : (key === 'penduduk' ? '#495057' : '#0f5f8c'));
    document.getElementById('chart').innerHTML = rows.map(function (r) {
      var c = col || DENS_COL[densClass(r.kepadatan)];
      return '<div class="bar-row" data-kec="' + esc(r.nama) + '"><span class="bar-name">' + esc(r.nama) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + (r[key] / max * 100).toFixed(1) + '%;background:' + c + (key === 'kepadatan' ? ';outline:1px solid rgba(0,0,0,.15)' : '') + '"></div></div><span class="bar-val">' + fmt(r[key], d) + (key.indexOf('pct') > 0 ? '%' : '') + '</span></div>';
    }).join('');
    document.querySelectorAll('#chart .bar-row').forEach(function (b) { b.onclick = function () { goKec(b.getAttribute('data-kec')); }; });
  }
  document.getElementById('metric').onchange = drawChart; drawChart();

  var st = '<thead><tr><th>Kecamatan</th><th class="n">Penduduk</th><th class="n">Luas km²</th><th class="n">Kepadatan</th><th class="n">RS</th><th class="n">RS/100rb</th></tr></thead><tbody>';
  STATS.forEach(function (s) { st += '<tr><td>' + esc(s.nama) + '</td><td class="n">' + fmt(s.penduduk) + '</td><td class="n">' + fmt(s.luas_km2, 2) + '</td><td class="n">' + fmt(s.kepadatan) + '</td><td class="n">' + s.rs + '</td><td class="n">' + fmt(s.rs_per100k, 2) + '</td></tr>'; });
  st += '<tr class="tot"><td>Jakarta Barat</td><td class="n">' + fmt(TOT.penduduk) + '</td><td class="n">' + fmt(TOT.luas, 2) + '</td><td class="n">' + fmt(TOT.kepadatan) + '</td><td class="n">' + TOT.rs + '</td><td class="n">' + fmt(TOT.rs_per100k, 2) + '</td></tr></tbody>';
  document.getElementById('statTable').innerHTML = st;

  var ct = '<thead><tr><th>Kecamatan</th><th class="n">&gt;1 km</th><th class="n">&gt;2 km</th><th class="n">&gt;3 km</th></tr></thead><tbody>';
  function cell(j, p) { return '<td class="n">' + fmt(j) + '<br><span class="muted">' + fmt(p, 1) + '%</span></td>'; }
  STATS.forEach(function (s) { ct += '<tr><td>' + esc(s.nama) + '</td>' + cell(s.luar1_jiwa, s.luar1_pct) + cell(s.luar2_jiwa, s.luar2_pct) + cell(s.luar3_jiwa, s.luar3_pct) + '</tr>'; });
  ct += '<tr class="tot"><td>Total</td>' + cell(TOT.luar1_jiwa, TOT.luar1_pct) + cell(TOT.luar2_jiwa, TOT.luar2_pct) + cell(TOT.luar3_jiwa, TOT.luar3_pct) + '</tr></tbody>';
  document.getElementById('covTable').innerHTML = ct;

  var rt = '<thead><tr><th>ID</th><th>Nama</th><th>Kecamatan</th><th>Kelurahan</th><th>Jenis</th><th>Kepemilikan</th><th>Status</th></tr></thead><tbody>';
  allRS.forEach(function (m) {
    var p = m.feature.properties, b = p.status === 'Perlu dicek' ? ' <span class="badge b-cek">!</span>' : (p.status === 'Info belum lengkap' ? ' <span class="badge b-info">i</span>' : '');
    rt += '<tr data-id="' + p.id + '"' + (p.status === 'Perlu dicek' ? ' class="flag"' : '') + ' title="' + esc(p.catatan) + '"><td>' + p.id + '</td><td>' + esc(p.nama) + b + '</td><td>' + esc(p.kec) + '</td><td>' + esc(p.kel) + '</td><td>' + esc(p.jenis) + '</td><td>' + esc(p.milik) + '</td><td>' + esc(p.status) + '</td></tr>';
  });
  document.getElementById('rsTable').innerHTML = rt + '</tbody>';
  document.querySelectorAll('#rsTable tbody tr').forEach(function (tr) { tr.onclick = function () { goRS(tr.getAttribute('data-id')); }; });

  /* ---------- navigasi & pencarian ---------- */
  function goRS(id) {
    var m = allRS.filter(function (x) { return x.feature.properties.id === id; })[0]; if (!m) return;
    if (cluster.getLayers().indexOf(m) < 0) { toast('Rumah sakit ini sedang disembunyikan filter. Filter direset.'); setAll(true); }
    if (!map.hasLayer(cluster)) cluster.addTo(map);
    if (mobile()) closePanel();
    cluster.zoomToShowLayer(m, function () { map.setView(m.getLatLng(), Math.max(map.getZoom(), 16)); m.openPopup(); });
  }
  function goKec(name) {
    var l = kecIndex[name]; if (!l) return;
    if (!map.hasLayer(layerKec)) layerKec.addTo(map);
    if (mobile()) closePanel();
    map.flyToBounds(l.getBounds(), { padding: [30, 30], duration: .8 });
    setTimeout(function () { L.popup({ maxWidth: 320 }).setLatLng(l.feature.properties.lbl).setContent(kecPopup(l.feature.properties)).openOn(map); }, 900);
  }
  var idx = [], dl = document.getElementById('q-list'), q = document.getElementById('q');
  allRS.forEach(function (m) { idx.push({ label: m.feature.properties.nama, go: function () { goRS(m.feature.properties.id); } }); });
  STATS.forEach(function (s) { idx.push({ label: 'Kecamatan ' + s.nama, go: function () { goKec(s.nama); } }); });
  idx.sort(function (a, b) { return a.label.localeCompare(b.label); });
  idx.forEach(function (k) { var o = document.createElement('option'); o.value = k.label; dl.appendChild(o); k.key = k.label.toLowerCase(); });
  function find(v) {
    v = v.trim().toLowerCase(); if (!v) return null;
    return idx.filter(function (k) { return k.key === v; })[0] || idx.filter(function (k) { return k.key.indexOf(v) === 0 || k.key.replace('kecamatan ', '').indexOf(v) === 0; })[0] || idx.filter(function (k) { return k.key.indexOf(v) !== -1; })[0] || null;
  }
  q.addEventListener('input', function () { var e = idx.filter(function (k) { return k.key === q.value.trim().toLowerCase(); })[0]; if (e) { e.go(); q.blur(); } });
  q.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; var h = find(q.value); if (h) { q.value = h.label; h.go(); q.blur(); } else if (q.value.trim()) toast('Tidak ditemukan: "' + q.value + '"'); });

  /* ---------- panel ---------- */
  var bp = document.getElementById('btnPanel');
  function openPanel() { document.body.classList.remove('panel-closed'); bp.setAttribute('aria-expanded', 'true'); setTimeout(function () { map.invalidateSize(); }, 300); }
  function closePanel() { document.body.classList.add('panel-closed'); bp.setAttribute('aria-expanded', 'false'); setTimeout(function () { map.invalidateSize(); }, 300); }
  bp.onclick = function () { document.body.classList.contains('panel-closed') ? openPanel() : closePanel(); };
  document.getElementById('btnClose').onclick = closePanel;
  if (mobile()) closePanel();
  function fitHome() { map.invalidateSize(); map.fitBounds(HOME, { padding: mobile() ? [8, 8] : [10, 10] }); }
  setTimeout(fitHome, 50);
  window.addEventListener('orientationchange', function () { setTimeout(fitHome, 300); });
  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.onclick = function () {
      var already = b.classList.contains('on') && !document.body.classList.contains('panel-closed');
      if (already) { closePanel(); return; }
      if (document.body.classList.contains('panel-closed')) openPanel();
      var pt = document.getElementById('panelTitle'); if (pt) pt.textContent = b.title;
      document.querySelectorAll('.tabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
      document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('on', t.id === b.getAttribute('data-tab')); });
    };
  });

  /* ---------- label RS saat zoom dekat ---------- */
  function lbl() { map.getContainer().classList.toggle('z-rs', map.getZoom() >= 16); }
  map.on('zoomend', lbl); lbl();

  window.__webgis = { setNear: setNear, layersCtl: layersCtl, goRS: goRS, goKec: goKec, toast: toast, kecIndex: kecIndex, map: map, allRS: allRS, cluster: cluster, runNearest: runNearest, visibleRS: visibleRS, layers: { kec: layerKec, jalan: layerJalan, buf: bufLayers }, setAll: setAll };
})();
