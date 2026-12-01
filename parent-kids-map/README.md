# 🧸 遛娃地图 · 亲子活动地图 App

一个开箱即用的**亲子活动地图 H5 应用**：在地图上发现身边的遛娃好去处，按分类筛选、关键字搜索、按距离排序，还能一键收藏与发起路线导航。

纯前端实现，无需后端、无需构建，双击 `index.html` 即可运行。

## ✨ 功能特性

- 🗺️ **活动地图**：Leaflet + OpenStreetMap，免费瓦片，无需申请 Key
- 🏷️ **分类筛选**：公园户外 / 博物馆 / 手作艺术 / 运动体能 / 科学探索 / 绘本阅读 / 我的收藏
- 🔍 **模糊搜索**：名称、地址、标签、简介、适合年龄、价格全字段匹配
- 📍 **附近排序**：一键定位，按距离从近到远排列，卡片与列表均显示距离
- 🎴 **双视图**：地图模式（底部滑动卡片）+ 列表模式（按距离浏览）
- 📄 **详情弹层**：开放时间、价格、适合年龄、评分、电话、标签与温馨提示
- ⭐ **收藏**：本地存储收藏列表，可单独筛选
- 🧭 **路线导航**：一键跳转 OpenStreetMap 路线规划，可复制地址到高德/百度地图
- 📱 **移动端优先**：安全区适配、抽屉手势、大按钮友好触控；桌面端自动切换为侧栏布局

## 📂 目录结构

```
parent-kids-map/
├── index.html                      # 页面结构
├── css/style.css                   # 样式（含移动端 / 桌面端响应式）
├── js/app.js                       # 应用逻辑（地图、筛选、搜索、定位、收藏）
├── data/venues.js                  # 活动点位数据（可自由替换）
├── vendor/leaflet/                 # 内置 Leaflet（控件不依赖 CDN）
│   ├── css/leaflet.css
│   ├── js/leaflet.js
│   └── images/
└── README.md
```

## 🚀 运行方式

**方式一：直接打开**

解压后双击 `index.html`，用浏览器打开即可（需要联网加载地图瓦片与 Leaflet）。

**方式二：本地服务（推荐，定位功能更稳定）**

```bash
cd parent-kids-map
python3 -m http.server 8080
# 浏览器访问 http://localhost:8080
```

> 提示：浏览器定位（📍 按钮）在 `https://` 或 `localhost` 下才可用；用 `file://` 打开时定位会被浏览器拦截，此时仍可正常浏览与搜索。

## 🛠️ 自定义数据

编辑 `data/venues.js` 中的 `window.VENUES` 即可换成你所在城市的活动点位：

```js
{ id:'v001', name:'朝阳公园儿童乐园', cat:'park',
  tags:['攀爬','沙池'], lat:39.9425, lng:116.4758,
  address:'北京市朝阳区朝阳公园南路1号',
  hours:'06:00-21:00', price:'免费', age:'1-12岁',
  rating:4.8, phone:'010-xxxx-xxxx', color:'#3fae6b',
  desc:'超大草坪与组合滑梯…' }
```

- `cat` 取值对应 `window.CATEGORIES` 里的 `key`
- `lat` / `lng` 为 WGS84 经纬度（可在地图右键「这是哪儿」获取）
- 想新增分类，只需往 `CATEGORIES` 数组里加一项，筛选栏会自动渲染

## ⚠️ 注意事项

1. 地图瓦片来自 OpenStreetMap 公共服务，仅适合演示与轻量使用；正式上线请自建瓦片或切换商用地图服务。
2. 距离为球面直线距离（Haversine），非实际路线距离。
3. 收藏与上次定位保存在浏览器 `localStorage`，清理浏览器数据会丢失。
4. 示例点位信息仅供演示，出行前请以场馆官方信息为准。
5. Leaflet 已内置在 `vendor/leaflet/`，地图控件不依赖 CDN；但地图瓦片与路线规划仍需联网。

## 📄 License

MIT

原项目来源：[cnb.cool/npc/CodeBuddy#529](https://cnb.cool/npc/CodeBuddy/-/issues/529)
