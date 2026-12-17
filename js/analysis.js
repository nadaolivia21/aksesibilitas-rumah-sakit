/* Modul Analisis Spasial – buffer, clip, overlay, query atribut, select by location
   Dijalankan di peramban dengan Turf.js. Olivia Nada (NPM 2306208930). */
(function () {
  'use strict';
  var W = window.__webgis, map = W.map, T = window.turf;
  var KEC = json_Kecamatan, ROADS = json_Jalan, RK = json_Jalan.kelas;
  var $ = function (id) { return document.getElementById(id); };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n, d) { return Number(n).toLocaleString('id-ID', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  var KM2 = function (f) { return T.area(f) / 1e6; };

  /* ---------- lapisan hasil ---------- */
  map.createPane('pHasil').style.zIndex = 430;
  var hasil = L.featureGroup().addTo(map);
  W.layersCtl.addOverlay(hasil, '<span class="lg-line" style="border-color:#e64980"></span>Hasil analisis spasial');
  var lastGeo = null, lastName = '';
  function setResult(geojson, name, style, popupFn, keep) {
    if (!keep) hasil.clearLayers();
    var lyr = L.geoJSON(geojson, {
      pane: 'pHasil',
      style: function () { return Object.assign({ pane: 'pHasil', color: '#e64980', weight: 2.5, fillColor: '#f783ac', fillOpacity: .25 }, style || {}); },
      pointToLayer: function (f, ll) { return L.circleMarker(ll, { pane: 'pHasil', radius: 11, color: '#e64980', weight: 3, fillColor: '#fff', fillOpacity: .2 }); },
      onEachFeature: function (f, l) { if (popupFn) l.bindPopup(popupFn(f)); }
    }).addTo(hasil);
    lastGeo = geojson; lastName = name;
    $('anDownload').disabled = false;
    return lyr;
  }
  function out(html) { $('anOut').innerHTML = html; $('anOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  function fit() { if (hasil.getLayers().length) map.fitBounds(hasil.getBounds(), { padding: [30, 30], maxZoom: 16 }); }
  function closeMobile() { if (window.innerWidth <= 760) document.body.classList.add('panel-closed'); }

  /* ---------- pilih titik di peta ---------- */
  var pickCb = null;
  function pickPoint(msg, cb) {
    W.setNear(false);
    pickCb = cb;
    window.__pick = function (ll) { var c = pickCb; cancelPick(); c(ll); };
    document.body.classList.add('near-mode');
    W.toast(msg); closeMobile();
  }
  function cancelPick() { window.__pick = null; pickCb = null; document.body.classList.remove('near-mode'); }
  window.__cancelPick = cancelPick;
  W.allRS.forEach(function (m) {
    m.on('click', function () { if (window.__pick) { m.closePopup(); window.__pick(m.getLatLng()); } });
  });

  /* ---------- data bantu ---------- */
  function rsPoints(onlyVisible) {
    var src = onlyVisible ? W.visibleRS() : W.allRS;
    return T.featureCollection(src.map(function (m) { var ll = m.getLatLng(); return T.point([ll.lng, ll.lat], m.feature.properties); }));
  }
  function kecByName(n) { return KEC.features.filter(function (f) { return f.properties.nama === n; })[0]; }
  function dissolve(fc) {
    if (!fc.features.length) return null;
    if (fc.features.length === 1) return fc.features[0];
    try { return T.union(fc); } catch (e) {
      var u = fc.features[0];
      for (var i = 1; i < fc.features.length; i++) u = T.union(T.featureCollection([u, fc.features[i]])) || u;
      return u;
    }
  }
  function bufferOf(fc, km) {
    return dissolve(T.featureCollection(fc.features.map(function (p) { return T.circle(p, km, { steps: 64, units: 'kilometers' }); })));
  }
  function popInside(poly) { // estimasi penduduk di dalam poligon (asumsi merata)
    var tot = 0, rows = [];
    KEC.features.forEach(function (k) {
      var ix = null; try { ix = T.intersect(T.featureCollection([k, poly])); } catch (e) { ix = null; }
      var a = ix ? KM2(ix) : 0, ak = KM2(k), share = a / ak;
      tot += share * k.properties.penduduk;
      rows.push({ nama: k.properties.nama, luas: a, pct: share * 100, jiwa: share * k.properties.penduduk, geom: ix });
    });
    return { total: tot, rows: rows };
  }
  function roadsClip(poly) { // clip tingkat vertex: hanya bagian garis yang verteksnya di dalam poligon
    var bb = T.bbox(poly), feats = [], len = {};
    ROADS.features.forEach(function (f) {
      var lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
      lines.forEach(function (line) {
        var run = [];
        function flush() {
          if (run.length > 1) {
            var g = T.lineString(run, { kelas: RK[f.properties.k], nama: f.properties.n || '' });
            var l = T.length(g, { units: 'kilometers' }); g.properties.panjang_km = +l.toFixed(3);
            len[g.properties.kelas] = (len[g.properties.kelas] || 0) + l; feats.push(g);
          }
          run = [];
        }
        line.forEach(function (c) {
          var inside = c[0] >= bb[0] && c[0] <= bb[2] && c[1] >= bb[1] && c[1] <= bb[3] && T.booleanPointInPolygon(c, poly);
          if (inside) run.push(c); else flush();
        });
        flush();
      });
    });
    return { fc: T.featureCollection(feats), len: len };
  }
  function lenTable(len) {
    var keys = Object.keys(len).sort(function (a, b) { return len[b] - len[a]; }), tot = 0;
    var h = '<table class="tbl"><thead><tr><th>Kelas jalan</th><th class="n">Panjang (km)</th></tr></thead><tbody>';
    keys.forEach(function (k) { tot += len[k]; h += '<tr><td>' + esc(k) + '</td><td class="n">' + fmt(len[k], 2) + '</td></tr>'; });
    return h + '<tr class="tot"><td>Total</td><td class="n">' + fmt(tot, 2) + '</td></tr></tbody></table>';
  }
  function rsList(fc) {
    if (!fc.features.length) return '<p class="muted">Tidak ada rumah sakit.</p>';
    return '<ol class="res-list">' + fc.features.map(function (f) { return '<li><a href="#" data-id="' + f.properties.id + '">' + esc(f.properties.nama) + '</a> <span class="muted">' + esc(f.properties.kec) + (f.properties._d != null ? ' · ' + fmt(f.properties._d, 2) + ' km' : '') + '</span></li>'; }).join('') + '</ol>';
  }
  function bindList() { document.querySelectorAll('#anOut a[data-id]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); W.goRS(a.getAttribute('data-id')); }; }); }
  function kecOptions(el, withAll) {
    el.innerHTML = (withAll ? '<option value="__ALL__">Seluruh Jakarta Barat</option>' : '') +
      KEC.features.map(function (f) { return f.properties.nama; }).sort().map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('');
  }
  function busy(btn, fn) {
    var t = btn.textContent; btn.disabled = true; btn.textContent = 'Memproses…';
    setTimeout(function () { try { fn(); } catch (e) { console.error(e); W.toast('Analisis gagal: ' + e.message); } btn.disabled = false; btn.textContent = t; }, 30);
  }

  /* ---------- isi pilihan ---------- */
  var rsSel = $('bfRS');
  rsSel.innerHTML = W.allRS.map(function (m) { return m.feature.properties; }).sort(function (a, b) { return a.nama.localeCompare(b.nama); })
    .map(function (p) { return '<option value="' + p.id + '">' + esc(p.nama) + '</option>'; }).join('');
  kecOptions($('clKec'), true); kecOptions($('slKec'), false);
  $('bfSrc').onchange = function () { $('bfRSWrap').hidden = this.value !== 'one'; };

  /* ---------- 1. BUFFER ---------- */
  var lastBuffer = null;
  $('bfRun').onclick = function () {
    var btn = this, km = parseFloat($('bfKm').value);
    if (!(km > 0 && km <= 20)) { W.toast('Isi jarak buffer 0,1–20 km.'); return; }
    var src = $('bfSrc').value;
    function go(fc, label) {
      busy(btn, function () {
        var buf = bufferOf(fc, km); lastBuffer = buf;
        var pop = popInside(buf), area = KM2(buf);
        var inRS = T.pointsWithinPolygon(rsPoints(false), buf);
        buf.properties = { analisis: 'Buffer', sumber: label, jarak_km: km, luas_km2: +area.toFixed(3), penduduk_estimasi: Math.round(pop.total) };
        setResult(T.featureCollection([buf].concat(fc.features.length === 1 && src === 'click' ? [fc.features[0]] : [])), 'buffer_' + km + 'km', { color: '#d6336c', fillColor: '#f783ac', fillOpacity: .22 },
          function () { return '<div class="pop"><h3>Buffer ' + fmt(km, 1) + ' km</h3><div class="sub">' + esc(label) + '</div><table><tr><th>Luas</th><td>' + fmt(area, 2) + ' km²</td></tr><tr><th>Penduduk (estimasi)</th><td>± ' + fmt(pop.total) + ' jiwa</td></tr><tr><th>RS di dalam</th><td>' + inRS.features.length + '</td></tr></table></div>'; });
        fit(); closeMobile();
        var rows = pop.rows.filter(function (r) { return r.luas > 0; }).sort(function (a, b) { return b.jiwa - a.jiwa; });
        out('<h4>Hasil buffer ' + fmt(km, 1) + ' km</h4><p class="small">' + esc(label) + '</p>' +
          '<div class="kpis mini"><div class="kpi"><b>' + fmt(area, 2) + '</b><span>km² luas buffer</span></div><div class="kpi"><b>± ' + fmt(pop.total) + '</b><span>jiwa di dalam buffer</span></div><div class="kpi"><b>' + inRS.features.length + '</b><span>RS di dalam buffer</span></div><div class="kpi"><b>' + fmt(pop.total / 2525856 * 100, 1) + '%</b><span>penduduk Jakarta Barat</span></div></div>' +
          '<table class="tbl"><thead><tr><th>Kecamatan</th><th class="n">Luas km²</th><th class="n">% luas</th><th class="n">Jiwa (est.)</th></tr></thead><tbody>' +
          rows.map(function (r) { return '<tr><td>' + esc(r.nama) + '</td><td class="n">' + fmt(r.luas, 2) + '</td><td class="n">' + fmt(r.pct, 1) + '</td><td class="n">' + fmt(r.jiwa) + '</td></tr>'; }).join('') + '</tbody></table>' +
          (src === 'click' ? '<h4>RS di dalam buffer</h4>' + rsList(inRS) : '') +
          '<p class="muted small">Estimasi penduduk: proporsi luas kecamatan × penduduk kecamatan (asumsi merata).</p>');
        bindList();
      });
    }
    if (src === 'all') go(rsPoints(true), 'Dari ' + W.visibleRS().length + ' RS yang tampil (sesuai filter)');
    else if (src === 'one') { var m = W.allRS.filter(function (x) { return x.feature.properties.id === rsSel.value; })[0], ll = m.getLatLng(); go(T.featureCollection([T.point([ll.lng, ll.lat], m.feature.properties)]), 'Dari ' + m.feature.properties.nama); }
    else pickPoint('Klik satu titik di peta sebagai pusat buffer.', function (ll) { go(T.featureCollection([T.point([ll.lng, ll.lat], { nama: 'Titik pilihan' })]), 'Dari titik ' + ll.lat.toFixed(5) + ', ' + ll.lng.toFixed(5)); });
  };

  /* ---------- 2. CLIP ---------- */
  $('clRun').onclick = function () {
    var btn = this, input = $('clIn').value, mask = $('clKec').value, maskMode = $('clMask').value;
    var poly, label;
    if (maskMode === 'buffer') {
      if (!lastBuffer) { W.toast('Buat buffer dulu di alat Buffer.'); return; }
      poly = lastBuffer; label = 'buffer terakhir (' + fmt(lastBuffer.properties.jarak_km, 1) + ' km)';
    } else if (mask === '__ALL__') { poly = dissolve(KEC); label = 'seluruh Jakarta Barat'; }
    else { poly = kecByName(mask); label = 'Kecamatan ' + mask; }
    busy(btn, function () {
      if (input === 'jalan') {
        var r = roadsClip(poly);
        setResult(r.fc, 'clip_jalan', { color: '#c2255c', weight: 2.2 }, function (f) { return '<div class="pop"><h3>' + esc(f.properties.nama || 'Jalan tanpa nama') + '</h3><table><tr><th>Kelas</th><td>' + esc(f.properties.kelas) + '</td></tr><tr><th>Panjang terpotong</th><td>' + fmt(f.properties.panjang_km, 3) + ' km</td></tr></table></div>'; });
        L.geoJSON(poly, { pane: 'pHasil', style: { color: '#212529', weight: 2, dashArray: '6 4', fill: false } }).addTo(hasil);
        var luas = KM2(poly), tot = Object.keys(r.len).reduce(function (s, k) { return s + r.len[k]; }, 0);
        out('<h4>Clip jaringan jalan oleh ' + esc(label) + '</h4><div class="kpis mini"><div class="kpi"><b>' + fmt(r.fc.features.length) + '</b><span>segmen terpotong</span></div><div class="kpi"><b>' + fmt(tot, 1) + ' km</b><span>panjang jalan</span></div><div class="kpi"><b>' + fmt(tot / luas, 2) + '</b><span>km jalan per km² (kerapatan)</span></div><div class="kpi"><b>' + fmt(luas, 2) + '</b><span>km² luas batas</span></div></div>' + lenTable(r.len) + '<p class="muted small">Clip dilakukan per verteks: bagian garis yang verteksnya berada di dalam batas.</p>');
      } else if (input === 'rs') {
        var pts = T.pointsWithinPolygon(rsPoints(true), poly);
        setResult(pts, 'clip_rs', null, function (f) { return '<b>' + esc(f.properties.nama) + '</b><br>' + esc(f.properties.jenis) + ' · ' + esc(f.properties.milik); });
        L.geoJSON(poly, { pane: 'pHasil', style: { color: '#212529', weight: 2, dashArray: '6 4', fill: false } }).addTo(hasil);
        out('<h4>Clip rumah sakit oleh ' + esc(label) + '</h4><p><b>' + pts.features.length + '</b> RS berada di dalam batas.</p>' + rsList(pts)); bindList();
      } else {
        if (!lastBuffer) { W.toast('Buat buffer dulu di alat Buffer.'); return; }
        var ix = T.intersect(T.featureCollection([lastBuffer, poly]));
        if (!ix) { out('<p>Buffer tidak beririsan dengan ' + esc(label) + '.</p>'); hasil.clearLayers(); return; }
        ix.properties = { analisis: 'Clip buffer', batas: label, luas_km2: +KM2(ix).toFixed(3) };
        setResult(ix, 'clip_buffer');
        out('<h4>Clip buffer oleh ' + esc(label) + '</h4><p>Luas hasil: <b>' + fmt(KM2(ix), 2) + ' km²</b> (' + fmt(KM2(ix) / KM2(poly) * 100, 1) + '% dari luas batas).</p>');
      }
      fit(); closeMobile();
    });
  };
  $('clMask').onchange = function () { $('clKecWrap').hidden = this.value === 'buffer'; };

  /* ---------- 3. OVERLAY ---------- */
  $('ovRun').onclick = function () {
    var btn = this, km = parseFloat($('ovKm').value), op = $('ovOp').value;
    if (!(km > 0 && km <= 20)) { W.toast('Isi jarak 0,1–20 km.'); return; }
    busy(btn, function () {
      var buf = bufferOf(rsPoints(true), km), feats = [], rows = [], totJ = 0;
      KEC.features.forEach(function (k) {
        var g = null;
        try { g = op === 'intersect' ? T.intersect(T.featureCollection([k, buf])) : T.difference(T.featureCollection([k, buf])); } catch (e) { g = null; }
        var a = g ? KM2(g) : 0, ak = KM2(k), j = a / ak * k.properties.penduduk; totJ += j;
        rows.push({ nama: k.properties.nama, a: a, pct: a / ak * 100, j: j });
        if (g) { g.properties = { kecamatan: k.properties.nama, operasi: op, jarak_km: km, luas_km2: +a.toFixed(3), persen_luas: +(a / ak * 100).toFixed(1), penduduk_estimasi: Math.round(j) }; feats.push(g); }
      });
      var col = op === 'intersect' ? { color: '#2b8a3e', fillColor: '#40c057', fillOpacity: .35 } : { color: '#c92a2a', fillColor: '#fa5252', fillOpacity: .35 };
      setResult(T.featureCollection(feats), 'overlay_' + op + '_' + km + 'km', Object.assign({ weight: 1.5 }, col), function (f) {
        var p = f.properties; return '<div class="pop"><h3>' + esc(p.kecamatan) + '</h3><div class="sub">' + (op === 'intersect' ? 'Terjangkau' : 'Tidak terjangkau') + ' ≤ ' + fmt(km, 1) + ' km</div><table><tr><th>Luas</th><td>' + fmt(p.luas_km2, 2) + ' km² (' + fmt(p.persen_luas, 1) + '%)</td></tr><tr><th>Penduduk (est.)</th><td>± ' + fmt(p.penduduk_estimasi) + ' jiwa</td></tr></table></div>';
      });
      fit(); closeMobile();
      rows.sort(function (a, b) { return b.pct - a.pct; });
      var title = op === 'intersect' ? 'Intersect: wilayah kecamatan yang ≤ ' + fmt(km, 1) + ' km dari RS' : 'Difference: wilayah kecamatan yang > ' + fmt(km, 1) + ' km dari RS';
      out('<h4>' + title + '</h4><div class="kpis mini"><div class="kpi"><b>± ' + fmt(totJ) + '</b><span>jiwa (estimasi)</span></div><div class="kpi"><b>' + fmt(totJ / 2525856 * 100, 1) + '%</b><span>penduduk Jakarta Barat</span></div></div>' +
        '<table class="tbl"><thead><tr><th>Kecamatan</th><th class="n">Luas km²</th><th class="n">% luas</th><th class="n">Jiwa (est.)</th></tr></thead><tbody>' +
        rows.map(function (r) { return '<tr><td>' + esc(r.nama) + '</td><td class="n">' + fmt(r.a, 2) + '</td><td class="n">' + fmt(r.pct, 1) + '</td><td class="n">' + fmt(r.j) + '</td></tr>'; }).join('') + '</tbody></table><p class="muted small">Overlay poligon kecamatan dengan buffer gabungan dari ' + W.visibleRS().length + ' RS yang tampil. Penduduk diestimasi dengan asumsi sebaran merata.</p>');
    });
  };

  /* ---------- 4. QUERY ATRIBUT ---------- */
  var QF = {
    rs: [['nama', 'Nama', 't'], ['jenis', 'Jenis', 't'], ['jenis_g', 'Kelompok jenis (Umum/Khusus)', 't'], ['milik', 'Kepemilikan', 't'], ['milik_g', 'Pemerintah/Swasta', 't'], ['kec', 'Kecamatan', 't'], ['kel', 'Kelurahan', 't'], ['jam24', 'Layanan 24 jam', 't'], ['bpjs', 'BPJS', 't']],
    kec: [['nama', 'Nama kecamatan', 't'], ['penduduk', 'Jumlah penduduk (jiwa)', 'n'], ['luas_km2', 'Luas (km²)', 'n'], ['kepadatan', 'Kepadatan (jiwa/km²)', 'n'], ['rs', 'Jumlah RS', 'n'], ['rs_per100k', 'RS per 100.000 penduduk', 'n'], ['luar1_pct', '% penduduk > 1 km dari RS', 'n'], ['luar2_pct', '% penduduk > 2 km dari RS', 'n'], ['luar3_pct', '% penduduk > 3 km dari RS', 'n']]
  };
  function qFields() {
    var L_ = $('qLayer').value;
    $('qField').innerHTML = QF[L_].map(function (f) { return '<option value="' + f[0] + '" data-t="' + f[2] + '">' + f[1] + '</option>'; }).join('');
    qVals();
  }
  function qVals() {
    var L_ = $('qLayer').value, fld = $('qField').value, t = $('qField').selectedOptions[0].getAttribute('data-t');
    var vals = {};
    (L_ === 'rs' ? W.allRS.map(function (m) { return m.feature.properties; }) : KEC.features.map(function (f) { return f.properties; })).forEach(function (p) { vals[p[fld]] = 1; });
    $('qValList').innerHTML = Object.keys(vals).sort().map(function (v) { return '<option value="' + esc(v) + '">'; }).join('');
    $('qOp').innerHTML = (t === 'n' ? ['>', '>=', '<', '<=', '=', '!='] : ['=', '!=', 'mengandung']).map(function (o) { return '<option>' + o + '</option>'; }).join('');
    $('qVal').value = ''; $('qVal').placeholder = t === 'n' ? 'angka, mis. 20000' : 'pilih atau ketik nilai';
  }
  $('qLayer').onchange = qFields; $('qField').onchange = qVals;
  qFields();
  function test(v, op, x, num) {
    if (num) { v = +v; x = parseFloat(String(x).replace(/\./g, '').replace(',', '.')); }
    else { v = String(v).toLowerCase(); x = String(x).toLowerCase().trim(); }
    switch (op) { case '>': return v > x; case '>=': return v >= x; case '<': return v < x; case '<=': return v <= x; case '=': return v === x; case '!=': return v !== x; default: return v.indexOf(x) !== -1; }
  }
  $('qRun').onclick = function () {
    var L_ = $('qLayer').value, fld = $('qField').value, op = $('qOp').value, val = $('qVal').value, num = $('qField').selectedOptions[0].getAttribute('data-t') === 'n';
    if (val === '') { W.toast('Isi nilai query.'); return; }
    var lbl = $('qField').selectedOptions[0].textContent + ' ' + op + ' "' + val + '"';
    if (L_ === 'rs') {
      var hits = W.allRS.filter(function (m) { return test(m.feature.properties[fld], op, val, num); });
      var fc = T.featureCollection(hits.map(function (m) { var ll = m.getLatLng(); return T.point([ll.lng, ll.lat], m.feature.properties); }));
      setResult(fc, 'query_rs', null, function (f) { return '<b>' + esc(f.properties.nama) + '</b>'; });
      out('<h4>Query rumah sakit</h4><p class="small"><code>' + esc(lbl) + '</code> → <b>' + hits.length + '</b> dari ' + W.allRS.length + ' RS</p>' + rsList(fc)); bindList();
    } else {
      var kh = KEC.features.filter(function (f) { return test(f.properties[fld], op, val, num); });
      setResult(T.featureCollection(kh), 'query_kecamatan', { color: '#f59f00', weight: 4, fillColor: '#ffd43b', fillOpacity: .35 }, function (f) { return '<b>Kecamatan ' + esc(f.properties.nama) + '</b>'; });
      out('<h4>Query kecamatan</h4><p class="small"><code>' + esc(lbl) + '</code> → <b>' + kh.length + '</b> dari 8 kecamatan</p>' +
        (kh.length ? '<table class="tbl"><thead><tr><th>Kecamatan</th><th class="n">' + esc($('qField').selectedOptions[0].textContent) + '</th></tr></thead><tbody>' + kh.map(function (f) { return '<tr><td><a href="#" data-kec="' + esc(f.properties.nama) + '">' + esc(f.properties.nama) + '</a></td><td class="n">' + (num ? fmt(f.properties[fld], 2) : esc(f.properties[fld])) + '</td></tr>'; }).join('') + '</tbody></table>' : ''));
      document.querySelectorAll('#anOut a[data-kec]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); W.goKec(a.getAttribute('data-kec')); }; });
    }
    fit(); closeMobile();
  };

  /* ---------- 5. SELECT BY LOCATION ---------- */
  $('slMode').onchange = function () { $('slKecWrap').hidden = this.value !== 'kec'; $('slKmWrap').hidden = this.value !== 'radius'; };
  $('slRun').onclick = function () {
    var mode = $('slMode').value;
    if (mode === 'kec') {
      var k = kecByName($('slKec').value), pts = T.pointsWithinPolygon(rsPoints(true), k);
      setResult(pts, 'select_rs_kecamatan'); L.geoJSON(k, { pane: 'pHasil', style: { color: '#e64980', weight: 3, fill: false } }).addTo(hasil);
      out('<h4>RS di dalam Kecamatan ' + esc(k.properties.nama) + '</h4><p><b>' + pts.features.length + '</b> RS (penduduk ' + fmt(k.properties.penduduk) + ' jiwa; ' + fmt(k.properties.rs_per100k, 2) + ' RS per 100.000).</p>' + rsList(pts)); bindList(); fit(); closeMobile();
    } else {
      var km = parseFloat($('slKm').value);
      if (!(km > 0 && km <= 20)) { W.toast('Isi radius 0,1–20 km.'); return; }
      pickPoint('Klik titik pusat pencarian di peta.', function (ll) {
        var c = T.point([ll.lng, ll.lat]), circ = T.circle(c, km, { steps: 64, units: 'kilometers' });
        var pts = T.pointsWithinPolygon(rsPoints(true), circ);
        pts.features.forEach(function (f) { f.properties = Object.assign({}, f.properties, { _d: T.distance(c, f, { units: 'kilometers' }) }); });
        pts.features.sort(function (a, b) { return a.properties._d - b.properties._d; });
        circ.properties = { analisis: 'Select by location', radius_km: km };
        setResult(T.featureCollection([circ].concat(pts.features)), 'select_rs_radius', { color: '#e64980', fillOpacity: .08, dashArray: '6 4' }, function (f) { return f.geometry.type === 'Point' ? '<b>' + esc(f.properties.nama) + '</b><br>' + fmt(f.properties._d, 2) + ' km' : 'Radius ' + fmt(km, 1) + ' km'; });
        L.circleMarker(ll, { pane: 'pHasil', radius: 6, color: '#fff', weight: 2, fillColor: '#e64980', fillOpacity: 1 }).addTo(hasil);
        out('<h4>RS dalam radius ' + fmt(km, 1) + ' km</h4><p class="small">Pusat: ' + ll.lat.toFixed(5) + ', ' + ll.lng.toFixed(5) + '</p><p><b>' + pts.features.length + '</b> RS ditemukan (jarak garis lurus).</p>' + rsList(pts)); bindList(); fit();
      });
    }
  };

  /* ---------- hapus & unduh ---------- */
  $('anClear').onclick = function () { hasil.clearLayers(); cancelPick(); lastGeo = null; $('anOut').innerHTML = ''; $('anDownload').disabled = true; };
  $('anDownload').onclick = function () {
    if (!lastGeo) return;
    var blob = new Blob([JSON.stringify(lastGeo)], { type: 'application/geo+json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'hasil_' + lastName + '.geojson'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  document.querySelectorAll('.tool summary').forEach(function (s) {
    s.addEventListener('click', function () { var d = s.parentNode; document.querySelectorAll('.tool').forEach(function (x) { if (x !== d) x.open = false; }); });
  });
  W.analysis = { hasil: hasil, run: function (id) { $(id).click(); } };
})();
