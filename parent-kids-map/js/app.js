/* 遛娃地图 · 亲子活动地图 App
 * 纯前端实现，依赖 Leaflet + OpenStreetMap 瓦片，无需后端。
 */
(function () {
  'use strict';

  var CATS = window.CATEGORIES || [];
  var VENUES = (window.VENUES || []).slice();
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
  var map, clusterLayer;
  var markers = {};      // id -> marker
  var meMarker = null;

  /* ------------------------------ 工具函数 ------------------------------ */
  function $(id) { return document.getElementById(id); }

  function loadFav() {
    try { return JSON.parse(localStorage.getItem(STORE_FAV)) || []; }
    catch (e) { return []; }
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
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toast(msg, ms) {
    var t = el.toast;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.hidden = true; }, ms || 2000);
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
      list.sort(function (a, b) { return (a._dist || 9e9) - (b._dist || 9e9); });
    } else {
      list.sort(function (a, b) { return b.rating - a.rating; });
    }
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

    // 兼容旧数据：给分类补上「收藏」入口
    if (!CATS.some(function (c) { return c.key === 'fav'; })) {
      CATS.push({ key: 'fav', name: '我的收藏', icon: '⭐', color: '#f0b429' });
    }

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
      html: '<div class="dot" style="background:' + (v.color || c.color) + '">' +
        '<span>' + c.icon + '</span></div>',
      iconSize: [34, 34],
      iconAnchor: [17, 34],
      popupAnchor: [0, -32]
    });
  }

  function renderMarkers() {
    Object.keys(markers).forEach(function (id) {
      markers[id].m.remove();
      delete markers[id];
    });
    var list = currentList();
    list.forEach(function (v) {
      var m = L.marker([v.lat, v.lng], { icon: makeIcon(v, v.id === state.activeId), title: v.name })
        .addTo(map)
        .on('click', function () { select(v.id, true); });
      markers[v.id] = { m: m, data: v };
    });
  }

  function refreshMarkers() {
    var list = currentList();
    var keep = {};
    list.forEach(function (v) {
      keep[v.id] = true;
      var c = catOf(v.cat);
      if (markers[v.id]) {
        markers[v.id].m.setIcon(makeIcon(v, v.id === state.activeId));
      } else {
        markers[v.id] = {
          data: v,
          m: L.marker([v.lat, v.lng], { icon: makeIcon(v, v.id === state.activeId), title: v.name })
            .addTo(map).on('click', function () { select(v.id, true); })
        };
      }
    });
    Object.keys(markers).forEach(function (id) {
      if (!keep[id]) { markers[id].m.remove(); delete markers[id]; }
    });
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
      b.innerHTML = '<span>' + c.icon + '</span>' + esc(c.name);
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
        '<span class="ico">' + c.icon + '</span>' +
        '<span class="rate">★ ' + v.rating.toFixed(1) + (d != null ? ' · ' + fmtDist(d) : '') + '</span>' +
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
      d.innerHTML = cardHTML(v);
      d.addEventListener('click', function () { openCard(v.id); });
      el.cardList.appendChild(d);
    });
    syncCardScroll();
  }

  function syncCardScroll() {
    if (!state.activeId) return;
    var node = el.cardList.querySelector('.card[data-id="' + state.activeId + '"]');
    if (node && node.scrollIntoView) {
      node.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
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
      el.listScroll.innerHTML = '<div class="empty" style="padding:40px 0;text-align:center;color:#7d7973">没有匹配的活动</div>';
      return;
    }
    list.forEach(function (v) {
      var c = catOf(v.cat);
      var row = document.createElement('div');
      row.className = 'row';
      row.innerHTML =
        '<div class="thumb" style="background:' + (v.color || c.color) + '22;color:' + (v.color || c.color) + '">' + c.icon + '</div>' +
        '<div class="info">' +
          '<h3>' + esc(v.name) + (isFav(v.id) ? ' ⭐' : '') + '</h3>' +
          '<p>' + esc(v.address) + '</p>' +
          '<div class="mini"><b>' + esc(v.price) + '</b><span>★ ' + v.rating.toFixed(1) + '</span><span>' + esc(v.age) + '</span></div>' +
        '</div>' +
        (state.userPos && v._dist != null ? '<span class="dist">' + fmtDist(v._dist) + '</span>' : '');
      row.addEventListener('click', function () { openDetail(v.id); });
      el.listScroll.appendChild(row);
    });
  }

  /* ------------------------------ 选中 / 详情 ------------------------------ */
  // 内部方法：仅负责地图标记与卡片的高亮同步，不触发详情弹层，避免相互递归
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

  // 地图标记点击：高亮 + 飞行定位 + 打开详情
  function select(id, fly) {
    var v = VENUES.filter(function (x) { return x.id === id; })[0];
    if (!v) return;
    state.activeId = id;
    highlight(id);
    if (fly) {
      map.flyTo([v.lat, v.lng], Math.max(map.getZoom(), 14), { duration: 0.6 });
    }
    openDetail(id);
  }

  // 卡片点击：选中态只做高亮与滚动，不弹详情（避免误触遮挡地图）
  function openCard(id) {
    var v = VENUES.filter(function (x) { return x.id === id; })[0];
    if (!v) return;
    state.activeId = id;
    highlight(id);
  }

  function openDetail(id) {
    var v = VENUES.filter(function (x) { return x.id === id; })[0];
    if (!v) { toast('未找到该活动'); return; }
    var c = catOf(v.cat);
    state.activeId = id;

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
      '★ ' + v.rating.toFixed(1) + (d != null ? '　📏 距您 ' + fmtDist(d) : '') +
      (v.phone && v.phone !== '—' ? '<br/>☎️ ' + esc(v.phone) : '');
    el.detailDesc.textContent = v.desc;
    el.detailTags.innerHTML = (v.tags || []).map(function (t) {
      return '<span class="tag">' + esc(t) + '</span>';
    }).join('');
    el.favBtn.textContent = isFav(v.id) ? '⭐ 已收藏' : '⭐ 收藏';
    el.detailTip.textContent = '温馨提示：出行前请电话确认开放时间，注意孩子的防晒与补水。';

    el.detailMask.hidden = false;
    highlight(id);
  }
  function closeDetail() { el.detailMask.hidden = true; }

  function routeTo() {
    var v = VENUES.filter(function (x) { return x.id === state.activeId; })[0];
    if (!v) return;
    var url;
    if (state.userPos) {
      var endpoint = navigator.platform && /iPhone|iPad|iPod/i.test(navigator.platform)
        ? 'https://maps.apple.com/?dirflg=d&saddr=' + state.userPos.lat + '%2C' + state.userPos.lng +
          '&daddr=' + v.lat + '%2C' + v.lng
        : 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=' +
          state.userPos.lat + '%2C' + state.userPos.lng + '%3B' + v.lat + '%2C' + v.lng;
      url = endpoint;
    } else {
      url = 'https://www.openstreetmap.org/?mlat=' + v.lat + '&mlon=' + v.lng + '#map=16/' + v.lat + '/' + v.lng;
    }
    window.open(url, '_blank', 'noopener');
    toast('已打开路线规划，可复制地址到高德/百度地图');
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
    state.keyword = val;
    el.clearSearch.hidden = !val;
    applyFilter(true);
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
    if (state.listMode) renderList();
  }

  /* ------------------------------ 抽屉拖拽 ------------------------------ */
  function initSheetGestures() {
    var startY = null;
    function down(e) {
      startY = (e.touches ? e.touches[0].clientY : e.clientY);
    }
    function move(e) {
      if (startY == null) return;
      var y = (e.touches ? e.touches[0].clientY : e.clientY);
      if (y - startY > 34) { el.sheet.classList.add('collapsed'); startY = null; }
      else if (startY - y > 34) { el.sheet.classList.remove('collapsed'); startY = null; }
    }
    el.sheetHandle.addEventListener('touchstart', down, { passive: true });
    el.sheetHandle.addEventListener('touchmove', move, { passive: true });
    el.sheetHandle.addEventListener('mousedown', down);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', function () { startY = null; });
    el.sheetHandle.addEventListener('click', function () { el.sheet.classList.toggle('collapsed'); });
  }

  /* ------------------------------ 启动 ------------------------------ */
  function boot() {
    ['topbar', 'filters', 'searchInput', 'clearSearch', 'toast', 'sheet', 'sheetHandle',
      'cardList', 'listView', 'listScroll', 'listTitle', 'listCount', 'listBtn', 'locateBtn',
      'resultBadge', 'detailMask', 'detail', 'detailClose', 'detailCover', 'detailTitle',
      'detailBadge', 'detailMeta', 'detailDesc', 'detailTags', 'favBtn', 'routeBtn', 'detailTip']
      .forEach(function (id) { el[id] = $(id); });

    if (!window.L) {
      document.getElementById('map').innerHTML =
        '<div style="padding:80px 20px;text-align:center;color:#7d7973">地图库加载失败，请检查网络后刷新页面</div>';
      return;
    }

    initMap();
    renderCards();
    initSheetGestures();

    el.searchInput.addEventListener('input', onSearch);
    el.clearSearch.addEventListener('click', function () {
      el.searchInput.value = ''; state.keyword = ''; el.clearSearch.hidden = true; applyFilter(true);
    });
    el.locateBtn.addEventListener('click', locate);
    el.listBtn.addEventListener('click', toggleList);
    el.detailClose.addEventListener('click', closeDetail);
    el.detailMask.addEventListener('click', function (e) { if (e.target === el.detailMask) closeDetail(); });
    el.favBtn.addEventListener('click', toggleFav);
    el.routeBtn.addEventListener('click', routeTo);

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDetail(); });
    window.addEventListener('resize', syncTopOffset);
    window.addEventListener('orientationchange', function () { setTimeout(syncTopOffset, 200); });

    // 恢复上次定位
    try {
      var last = JSON.parse(localStorage.getItem(STORE_POS));
      if (last && last.lat) { state.userPos = last; drawMe(last); applyFilter(false); }
    } catch (e) {}

    setTimeout(function () { map.invalidateSize(); syncTopOffset(); }, 200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
