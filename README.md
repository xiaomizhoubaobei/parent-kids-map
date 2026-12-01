# 🧸 遛娃地图 · 亲子活动地图 App（Android 原生版）

在地图上发现身边的遛娃好去处：分类筛选、关键词搜索、按距离排序、本地收藏，一键唤起系统/高德/百度地图导航。

这是 **Android 原生 Kotlin 应用**（非 H5），基于 ViewBinding + RecyclerView + osmdroid（OpenStreetMap）。

> H5 版本仍在 `h5/` 目录保留，可继续用浏览器直接打开 `h5/index.html`；App 与 H5 共用同一份点位数据（迁移至 `VenueData.kt`）。

## ✨ 功能

- 🗺️ 原生地图：osmdroid / OpenStreetMap 瓦片，双指缩放、拖动、我的位置图层
- 🏷️ 分类筛选：公园户外 / 博物馆 / 手作艺术 / 运动体能 / 科学探索 / 绘本阅读 / 我的收藏
- 🔍 模糊搜索：名称、地址、标签、简介、价格、年龄全字段匹配，180ms 防抖
- 📍 定位排序：运行时申请定位权限，按 Haversine 直线距离由近到远排序；上次位置本地保存
- 🎴 地图 + 底部卡片抽屉 / 列表双视图，卡片点击直达详情
- 📄 详情弹层：开放时间、价格、适合年龄、评分、电话、标签与温馨提示
- ⭐ 收藏：SharedPreferences 持久化，可单独筛选收藏列表
- 🧭 路线导航：系统默认地图（geo:）、高德、百度，一键复制地址

## 🛠️ 构建

环境：Android Studio（Ladybug 或更高）、JDK 17、Android SDK 35（自动通过 Gradle 下载依赖）。

```bash
./gradlew assembleDebug
# 产物：app/build/outputs/apk/debug/app-debug.apk
```

也可用 Android Studio 直接打开项目根目录，点击 Run 安装到模拟器或真机。

> 国内网络已配置阿里云 Maven 镜像优先；如在海外，可删除 `settings.gradle.kts` 中的 `maven.aliyun.com` 仓库。

## 📂 结构

```
.
├── app/
│   ├── src/main/java/com/xiaomizhou/parentkids/
│   │   ├── data/        # Venue 模型 + 12 个点位数据（原 H5 的 venues.js）
│   │   ├── ui/          # MainActivity、RecyclerView 适配器
│   │   ├── map/         # 自定义地图标记
│   │   └── util/        # 本地存储、距离与过滤工具
│   ├── src/main/res/    # 布局、drawable、主题、图标
│   └── build.gradle.kts
├── h5/                  # 历史 H5 版本（保留供对照）
├── build.gradle.kts
└── settings.gradle.kts
```

## ⚠️ 说明

- 地图瓦片来自 OpenStreetMap 公共服务，正式上线请自建瓦片或切换商用服务（高德/腾讯地图 SDK）。
- 定位权限为运行时申请；拒绝后仍可浏览、搜索，按评分排序。
- 距离为球面直线距离（Haversine），非实际驾车/步行距离。
- 点位数据仅供演示，出行前请以场馆官方信息为准。
