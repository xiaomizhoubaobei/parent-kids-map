/* 遛娃地图 · 亲子活动地图 App
 * 纯前端实现，依赖 Leaflet + OpenStreetMap 瓦片，无需后端。
 */
(function () {
  'use strict';

  var CATS = window.CATEGORIES || [];
  var VENUES = window.VENUES || [];
  var STORE_FAV = 'pkm.favorites.v1';
  var STORE_POS = 'pkm.lastPos.v1';

  var state = {
    cat: 'all',
    keyword: '',
    activeId: null,
    userPos: null,
    listMode: false,
    favorites: loadFav()
  };

  var el = {};
  var map, searchTimer, copyTimer;
  var markers = {};      // id -> { m, data }
  var meMarker = null;

  /* ------------------------------ 工具函数 ------------------------------ */
  function $(id) { return document.getElementById(id); }

  function loadFav() {
    try {
      var arr = JSON.parse(localStorage.getItem(STORE_FAV));
      return Array.isArray(arr) ? arr.filter(function (id) {
        return VENUES.some(function (v) { return v.id === id; });
      }) : [];
    } catch (e) { return []; }
  }
  function saveFav() {
    try { localStorage.setItem(STORE_FAV, JSON.stringify(state.favorites)); } catch (e) {}
  }
  function isFav(id) { return state.favorites.indexOf(id) > -1; }

  // Haversine 距离（km）
  function distance(a, b) {
    if (!a || !b) return null;
    var R = 6371, toRad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toRad, dLng = (b.lng - a.lng) * toRad;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(s));
  }
  function fmtDist(km) {
    if (km == null) return '';
    return km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km';
  }
  function catOf(key) {
    for (var i = 0; i < CATS.length; i++) if (CATS[i].key === key) return CATS[i];
    return { key: key, name: key, icon: '📍', color: '#ff7b54' };
  }
  function venueOf(id) {
    for (var i = 0; i < VENUES.length; i++) if (VENUES[i].id === id) return VENUES[i];
    return null;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toast(msg, ms, copied) {
    var t = el.toast;
    t.textContent = copied ? '✅ ' + msg : msg;
    t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.hidden = true; }, ms || (copied ? 3200 : 2000));
    if (el.liveRegion) el.liveRegion.textContent = msg;
  }

  /* ------------------------------ 过滤逻辑 ------------------------------ */
  function match(v) {
    if (state.cat !== 'all') {
      if (state.cat === 'fav') { if (!isFav(v.id)) return false; }
      else if (v.cat !== state.cat) return false;
    }
    if (!state.keyword) return true;
    var k = state.keyword.toLowerCase();
    var hay = [v.name, v.address, v.desc, v.age, v.price, (v.tags || []).join(' '),
      catOf(v.cat).name].join(' ').toLowerCase();
    return hay.indexOf(k) > -1;
  }
  function currentList() {
    var list = VENUES.filter(match);
    if (state.userPos) {
      list.forEach(function (v) { v._dist = distance(state.userPos, v); });
    }
    list.sort(function (a, b) {
      if (state.userPos) return (a._dist || 9e9) - (b._dist || 9e9);
      return (b.rating || 0) - (a.rating || 0);
    });
    return list;
  }

  /* ------------------------------ 地图初始化 ------------------------------ */
  function initMap() {
    map = L.map('map', {
      zoomControl: false,
      attributionControl: true,
      center: [39.945, 116.45],
      zoom: 12
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      crossOrigin: true,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
    }).addTo(map);
    L.control.zoom({ position: 'bottomleft' }).addTo(map);
    renderChips();
    renderMarkers();
    syncTopOffset();
  }

  // 计算顶部栏高度，供筛选栏与列表定位
  function syncTopOffset() {
    var bar = el.topbar || document.querySelector('.topbar');
    if (!bar) return;
    document.documentElement.style.setProperty('--topbar-h', bar.offsetHeight + 'px');
  }

  function makeIcon(v, active) {
    var c = catOf(v.cat);
    return L.divIcon({
      className: 'kid-pin' + (active ? ' active' : ''),
      html: '<div class="dot" style="background:' + esc(v.color || c.color) + '">' +
        '<span>' + c.icon + '</span></div>',
      iconSize: [34, 34],
      iconAnchor: [17, 34],
      popupAnchor: [0, -32]
    });
  }

  function bindMarker(v) {
    return L.marker([v.lat, v.lng], { icon: makeIcon(v, v.id === state.activeId), title: v.name })
      .addTo(map).on('click', function () { openDetail(v.id, true); });
  }

  function renderMarkers() {
    Object.keys(markers).forEach(function (id) {
      markers[id].m.remove();
      delete markers[id];
    });
    currentList().forEach(function (v) { markers[v.id] = { m: bindMarker(v), data: v }; });
  }

  function refreshMarkers() {
    var list = currentList();
    var keep = {};
    list.forEach(function (v) {
      keep[v.id] = true;
      if (markers[v.id]) {
        markers[v.id].data = v;
        markers[v.id].m.setIcon(makeIcon(v, v.id === state.activeId));
      } else {
        markers[v.id] = { data: v, m: bindMarker(v) };
      }
    });
    Object.keys(markers).forEach(function (id) {
      if (!keep[id]) { markers[id].m.remove(); delete markers[id]; }
    });
    highlight(state.activeId);
  }

  function fitVisible(items) {
    if (!items || !items.length) return;
    var bounds = L.latLngBounds(items.map(function (v) { return [v.lat, v.lng]; }));
    map.fitBounds(bounds, { padding: [70, 70], maxZoom: 14, animate: true });
  }

  /* ------------------------------ 渲染：筛选 chips ------------------------------ */
  function renderChips() {
    var box = el.filters;
    box.innerHTML = '';
    CATS.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'chip' + (state.cat === c.key ? ' active' : '');
      b.type = 'button';
      b.setAttribute('aria-pressed', state.cat === c.key ? 'true' : 'false');
      b.innerHTML = '<span aria-hidden="true">' + c.icon + '</span>' + esc(c.name);
      b.addEventListener('click', function () {
        state.cat = c.key;
        state.activeId = null;
        renderChips();
        applyFilter(true);
      });
      box.appendChild(b);
    });
  }

  /* ------------------------------ 渲染：卡片 ------------------------------ */
  function cardHTML(v) {
    var c = catOf(v.cat);
    var d = state.userPos ? v._dist : null;
    return '' +
      '<div class="card-cover" style="background:linear-gradient(135deg,' +
        (v.color || c.color) + ',' + (v.color || c.color) + 'bb)">' +
        '<span class="ico" aria-hidden="true">' + c.icon + '</span>' +
        '<span class="rate">★ ' + (v.rating || 0).toFixed(1) + (d != null ? ' · ' + fmtDist(d) : '') + '</span>' +
      '</div>' +
      '<div class="card-body">' +
        '<h3 class="card-title">' + esc(v.name) + '</h3>' +
        '<div class="card-sub"><span>' + esc(c.name) + '</span>' +
          '<span class="price">' + esc(v.price) + '</span>' +
          '<span>' + esc(v.age) + '</span></div>' +
        '<div class="card-tags">' + (v.tags || []).slice(0, 3).map(function (t) {
          return '<span class="tag">' + esc(t) + '</span>';
        }).join('') + '</div>' +
      '</div>';
  }

  function renderCards() {
    var list = currentList();
    el.resultBadge.textContent = list.length ? ('共 ' + list.length + ' 个活动') : '暂无结果';
    el.cardList.innerHTML = '';
    if (!list.length) {
      el.cardList.innerHTML = '<div class="empty">😶‍🌫️ 没有找到匹配的活动<br/>试试换个关键词或分类</div>';
      return;
    }
    list.forEach(function (v) {
      var d = document.createElement('article');
      d.className = 'card' + (v.id === state.activeId ? ' active' : '');
      d.dataset.id = v.id;
      d.setAttribute('role', 'button');
      d.setAttribute('tabindex', '0');
      d.setAttribute('aria-label', '查看 ' + v.name + ' 详情');
      d.innerHTML = cardHTML(v);
      d.addEventListener('click', function () { openDetail(v.id, true); });
      d.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(v.id, true); }
      });
      el.cardList.appendChild(d);
    });
    syncCardScroll();
  }

  function syncCardScroll() {
    if (!state.activeId) return;
    var node = el.cardList.querySelector('.card[data-id="' + state.activeId + '"]');
    if (node && node.scrollIntoView) {
      try { node.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); }
      catch (e) { node.scrollIntoView(); }
    }
  }

  /* ------------------------------ 渲染：列表模式 ------------------------------ */
  function renderList() {
    var list = currentList();
    var catName = state.cat === 'all' ? '全部活动' : catOf(state.cat).name;
    el.listTitle.textContent = state.keyword ? ('搜索「' + state.keyword + '」') : catName;
    el.listCount.textContent = list.length + ' 个结果';
    el.listScroll.innerHTML = '';
    if (!list.length) {
      el.listScroll.innerHTML = '<div class="empty">没有匹配的活动</div>';
      return;
    }
    list.forEach(function (v) {
      var c = catOf(v.cat);
      var row = document.createElement('div');
      row.className = 'row';
      row.setAttribute('role', 'button');
      row.setAttribute('tabindex', '0');
      row.innerHTML =
        '<div class="thumb" style="background:' + esc(v.color || c.color) + '22;color:' + esc(v.color || c.color) + '" aria-hidden="true">' + c.icon + '</div>' +
        '<div class="info">' +
          '<h3>' + esc(v.name) + (isFav(v.id) ? ' ⭐' : '') + '</h3>' +
          '<p>' + esc(v.address) + '</p>' +
          '<div class="mini"><b>' + esc(v.price) + '</b><span>★ ' + (v.rating || 0).toFixed(1) + '</span><span>' + esc(v.age) + '</span></div>' +
        '</div>' +
        (state.userPos && v._dist != null ? '<span class="dist">' + fmtDist(v._dist) + '</span>' : '');
      function go() { openDetail(v.id, true); }
      row.addEventListener('click', go);
      row.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
      });
      el.listScroll.appendChild(row);
    });
  }

  /* ------------------------------ 选中 / 详情 ------------------------------ */
  // 仅同步地图标记与卡片的高亮，不触发详情弹层
  function highlight(id) {
    Object.keys(markers).forEach(function (key) {
      var mm = markers[key];
      var isActive = (key === id);
      mm.m.setIcon(makeIcon(mm.data, isActive));
      mm.m.setZIndexOffset(isActive ? 1000 : 0);
    });
    Array.prototype.forEach.call(el.cardList.querySelectorAll('.card'), function (n) {
      n.classList.toggle('active', n.dataset.id === id);
    });
    syncCardScroll();
  }

  function openDetail(id, fly) {
    var v = venueOf(id);
    if (!v) { toast('未找到该活动'); return; }
    var c = catOf(v.cat);
    state.activeId = id;
    el.routeMenu.hidden = true;

    el.detailCover.style.background = 'linear-gradient(135deg,' + (v.color || c.color) + ',' + (v.color || c.color) + 'bb)';
    el.detailCover.textContent = c.icon;
    el.detailTitle.textContent = v.name;
    el.detailBadge.textContent = c.name;
    el.detailBadge.style.background = v.color || c.color;
    var d = state.userPos ? distance(state.userPos, v) : null;
    el.detailMeta.innerHTML =
      '📍 ' + esc(v.address) + '<br/>' +
      '🕐 ' + esc(v.hours) + '<br/>' +
      '🎟️ ' + esc(v.price) + '　👶 ' + esc(v.age) + '<br/>' +
      '★ ' + (v.rating || 0).toFixed(1) + (d != null ? '　📏 距您 ' + fmtDist(d) : '') +
      (v.phone && v.phone !== '—' ? '<br/>☎️ ' + esc(v.phone) : '');
    el.detailDesc.textContent = v.desc;
    el.detailTags.innerHTML = (v.tags || []).map(function (t) {
      return '<span class="tag">' + esc(t) + '</span>';
    }).join('');
    el.favBtn.textContent = isFav(v.id) ? '⭐ 已收藏' : '⭐ 收藏';
    el.detailTip.textContent = '温馨提示：出行前请电话确认开放时间，注意孩子的防晒与补水。';

    el.detailMask.hidden = false;
    highlight(id);
    if (fly) map.flyTo([v.lat, v.lng], Math.max(map.getZoom(), 14), { duration: 0.6 });
  }
  function closeDetail() { el.detailMask.hidden = true; el.routeMenu.hidden = true; }

  /* ------------------------------ 路线导航 ------------------------------ */
  function routeURL(kind, v) {
    var pos = state.userPos;
    var lat = v.lat, lng = v.lng, name = encodeURIComponent(v.name);
    if (kind === 'apple') {
      return pos
        ? 'https://maps.apple.com/?dirflg=d&saddr=' + pos.lat + '%2C' + pos.lng + '&daddr=' + lat + '%2C' + lng
        : 'https://maps.apple.com/?q=' + lat + '%2C' + lng;
    }
    if (kind === 'osm') {
      return pos
        ? 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=' + pos.lat + '%2C' + pos.lng + '%3B' + lat + '%2C' + lng
        : 'https://www.openstreetmap.org/?mlat=' + lat + '&mlon=' + lng + '#map=16/' + lat + '/' + lng;
    }
    // 高德 / 百度无定位时只能展示点位，仍需借助地址文本
    var addr = encodeURIComponent(v.address || v.name);
    if (kind === 'amap') {
      return pos
        ? 'https://uri.amap.com/navigation?from=' + pos.lng + ',' + pos.lat + '&to=' + lng + ',' + lat + ',' + name + '&mode=car&policy=1&src=parent-kids-map&coordinate=wgs84&callnative=1'
        : 'https://uri.amap.com/marker?position=' + lng + ',' + lat + '&name=' + name + '&src=parent-kids-map&coordinate=wgs84&callnative=1';
    }
    if (kind === 'baidu') {
      return pos
        ? 'https://api.map.baidu.com/direction?origin=latlng:' + pos.lat + ',' + pos.lng + '|name:我的位置&destination=latlng:' + lat + ',' + lng + '|name:' + name + '&mode=driving&region=北京&output=html&coord_type=wgs84&src=parent-kids-map'
        : 'https://api.map.baidu.com/marker?location=' + lat + ',' + lng + '&title=' + name + '&content=' + addr + '&output=html&coord_type=wgs84&src=parent-kids-map';
    }
    return 'https://www.openstreetmap.org/?mlat=' + lat + '&mlon=' + lng + '#map=16/' + lat + '/' + lng;
  }

  function isiOS() {
    return /iPad|iPhone|iPod/.test(navigator.platform) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function openRoute(kind) {
    var v = venueOf(state.activeId);
    if (!v) return;
    window.open(routeURL(kind, v), '_blank', 'noopener');
    el.routeMenu.hidden = true;
    toast('已打开路线，可复制地址到其他地图');
  }

  function routeTo() {
    openRoute(isiOS() ? 'apple' : 'osm');
    el.routeMenu.hidden = false;
  }

  function toggleFav() {
    var id = state.activeId;
    if (!id) return;
    var i = state.favorites.indexOf(id);
    if (i > -1) { state.favorites.splice(i, 1); toast('已取消收藏'); }
    else { state.favorites.push(id); toast('已加入收藏 ⭐'); }
    saveFav();
    el.favBtn.textContent = isFav(id) ? '⭐ 已收藏' : '⭐ 收藏';
    refreshMarkers();
    renderCards();
    if (state.listMode) renderList();
  }

  /* ------------------------------ 搜索 / 定位 ------------------------------ */
  function applyFilter(fit) {
    refreshMarkers();
    renderCards();
    if (state.listMode) renderList();
    if (fit) fitVisible(currentList());
  }
  function onSearch() {
    var val = el.searchInput.value.trim();
    el.clearSearch.hidden = !val;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      state.keyword = val;
      state.activeId = null;
      applyFilter(true);
    }, 180);
  }

  function locate() {
    if (!navigator.geolocation) { toast('当前浏览器不支持定位'); return; }
    toast('正在定位…', 1200);
    navigator.geolocation.getCurrentPosition(function (pos) {
      var p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      state.userPos = p;
      try { localStorage.setItem(STORE_POS, JSON.stringify(p)); } catch (e) {}
      drawMe(p);
      map.flyTo([p.lat, p.lng], 14, { duration: .7 });
      toast('定位成功，已按距离排序');
      applyFilter(false);
    }, function () {
      toast('定位失败，请检查浏览器授权');
    }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
  }

  function drawMe(p) {
    if (meMarker) meMarker.remove();
    meMarker = L.marker([p.lat, p.lng], {
      icon: L.divIcon({ className: '', html: '<div class="me-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }),
      zIndexOffset: 2000
    }).addTo(map).bindPopup('我的位置');
  }

  function toggleList() {
    state.listMode = !state.listMode;
    el.listView.hidden = !state.listMode;
    el.listBtn.textContent = state.listMode ? '🗺️' : '📋';
    el.listBtn.title = state.listMode ? '地图模式' : '列表模式';
    el.listBtn.setAttribute('aria-label', el.listBtn.title);
    if (state.listMode) renderList();
  }

  /* ------------------------------ 抽屉拖拽 ------------------------------ */
  function initSheetGestures() {
    var startY = null;
    function down(e) { startY = (e.touches ? e.touches[0].clientY : e.clientY); }
    function move(e) {
      if (startY == null) return;
      var y = (e.touches ? e.touches[0].clientY : e.clientY);
      if (y - startY > 34) { el.sheet.classList.add('collapsed'); startY = null; }
      else if (startY - y > 34) { el.sheet.classList.remove('collapsed'); startY = null; }
    }
    function toggle() { el.sheet.classList.toggle('collapsed'); }
    el.sheetHandle.addEventListener('touchstart', down, { passive: true });
    el.sheetHandle.addEventListener('touchmove', move, { passive: true });
    el.sheetHandle.addEventListener('mousedown', down);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', function () { startY = null; });
    el.sheetHandle.addEventListener('click', toggle);
    el.sheetHandle.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    });
  }

  /* ------------------------------ 复制地址（兼容 file://） ------------------------------ */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast('地址已复制：' + text, 3200, true); }, fallback);
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      toast(ok ? ('地址已复制：' + text) : ('请手动复制地址：' + text), 4000, ok);
    }
  }

  /* ------------------------------ 启动 ------------------------------ */
  function boot() {
    ['topbar', 'filters', 'searchInput', 'clearSearch', 'toast', 'liveRegion', 'sheet', 'sheetHandle',
      'cardList', 'listView', 'listScroll', 'listTitle', 'listCount', 'listBtn', 'locateBtn',
      'resultBadge', 'detailMask', 'detail', 'detailClose', 'detailCover', 'detailTitle',
      'detailBadge', 'detailMeta', 'detailDesc', 'detailTags', 'favBtn', 'routeBtn', 'routeMenu', 'detailTip']
      .forEach(function (id) { el[id] = $(id); });

    if (!window.L) {
      document.getElementById('map').innerHTML =
        '<div style="padding:80px 20px;text-align:center;color:#7d7973">地图库加载失败，请刷新页面重试</div>';
      return;
    }

    initMap();
    renderCards();
    initSheetGestures();

    el.searchInput.addEventListener('input', onSearch);
    el.clearSearch.addEventListener('click', function () {
      el.searchInput.value = '';
      el.clearSearch.hidden = true;
      state.keyword = '';
      state.activeId = null;
      applyFilter(true);
    });
    el.locateBtn.addEventListener('click', locate);
    el.listBtn.addEventListener('click', toggleList);
    el.detailClose.addEventListener('click', closeDetail);
    el.detailMask.addEventListener('click', function (e) { if (e.target === el.detailMask) closeDetail(); });
    el.favBtn.addEventListener('click', toggleFav);
    el.routeBtn.addEventListener('click', routeTo);
    el.routeMenu.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-map]');
      if (!b) return;
      var kind = b.dataset.map;
      var v = venueOf(state.activeId);
      if (!v) return;
      if (kind === 'amap' || kind === 'baidu') {
        el.routeMenu.hidden = true;
        copyText(v.address || v.name);
        toast('已复制地址，粘贴到高德/百度地图即可导航', 3200, true);
      } else { openRoute(kind); }
    });

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDetail(); });
    window.addEventListener('resize', syncTopOffset);
    window.addEventListener('orientationchange', function () { setTimeout(syncTopOffset, 200); });

    // 恢复上次定位
    try {
      var last = JSON.parse(localStorage.getItem(STORE_POS));
      if (last && last.lat && last.lng) { state.userPos = last; drawMe(last); }
    } catch (e) {}

    applyFilter(false);
    setTimeout(function () { map.invalidateSize(); syncTopOffset(); }, 200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
