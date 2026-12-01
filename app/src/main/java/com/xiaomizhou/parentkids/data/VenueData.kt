package com.xiaomizhou.parentkids.data

/**
 * 活动点位与分类数据，迁移自 H5 版 data/venues.js。
 * 新增分类只需在 CATEGORIES 中添加，筛选栏会自动渲染。
 */
object VenueData {

    val categories = listOf(
        Category("all", "全部", "🌈", "#ff7b54"),
        Category("park", "公园户外", "🌳", "#3fae6b"),
        Category("museum", "博物馆", "🏛️", "#5a7ee8"),
        Category("art", "手作艺术", "🎨", "#e86aa6"),
        Category("sport", "运动体能", "⚽", "#f2953b"),
        Category("science", "科学探索", "🔬", "#22a8c9"),
        Category("library", "绘本阅读", "📚", "#8b6bd8"),
        Category("fav", "我的收藏", "⭐", "#f0b429"),
    )

    val venues = listOf(
        Venue(
            id = "v001", name = "朝阳公园儿童乐园", category = "park",
            tags = listOf("攀爬", "沙池", "草地野餐"), lat = 39.9425, lng = 116.4758,
            address = "北京市朝阳区朝阳公园南路1号", hours = "06:00-21:00",
            price = "免费（园内项目另付）", age = "1-12岁", rating = 4.8,
            phone = "010-6595-0000", color = "#3fae6b",
            desc = "超大草坪与组合滑梯，沙池有遮阳棚，适合遛娃一整天。周末有亲子市集。",
        ),
        Venue(
            id = "v002", name = "中国科学技术馆", category = "science",
            tags = listOf("互动展项", "动手实验", "恐龙"), lat = 39.9976, lng = 116.3867,
            address = "北京市朝阳区北辰东路5号", hours = "09:30-17:00（周一闭馆）",
            price = "主展厅30元，儿童探索馆需预约", age = "3-14岁", rating = 4.9,
            phone = "010-5904-1000", color = "#22a8c9",
            desc = "儿童科学乐园专为低龄设计，水力、光影、机械互动区排队短、可玩度高。",
        ),
        Venue(
            id = "v003", name = "北京自然博物馆", category = "museum",
            tags = listOf("恐龙化石", "标本", "免费预约"), lat = 39.8885, lng = 116.4005,
            address = "北京市东城区天桥南大街126号", hours = "09:00-17:00（周一闭馆）",
            price = "免费（需提前预约）", age = "3-12岁", rating = 4.7,
            phone = "010-6702-4434", color = "#5a7ee8",
            desc = "恐龙大厅震撼，四层展线丰富，建议上午前往人较少，馆内有母婴室。",
        ),
        Venue(
            id = "v004", name = "陶艺手作工坊", category = "art",
            tags = listOf("拉坯", "上釉", "亲子双人"), lat = 39.9086, lng = 116.4612,
            address = "北京市朝阳区建国路88号SOHO现代城B2", hours = "10:00-20:00",
            price = "168元起/人", age = "4岁以上", rating = 4.6,
            phone = "010-8580-1234", color = "#e86aa6",
            desc = "老师一对一指导拉坯，作品两周后取，适合雨天室内活动。",
        ),
        Venue(
            id = "v005", name = "奥森公园亲子跑道", category = "sport",
            tags = listOf("骑行", "平衡车", "跑步"), lat = 40.0089, lng = 116.3889,
            address = "北京市朝阳区科荟路33号", hours = "全天开放",
            price = "免费", age = "2-12岁", rating = 4.7,
            phone = "—", color = "#f2953b",
            desc = "塑胶跑道平整，适合平衡车与滑板车，南园有儿童骑行区。",
        ),
        Venue(
            id = "v006", name = "首都图书馆少儿馆", category = "library",
            tags = listOf("绘本", "故事会", "免费"), lat = 39.8825, lng = 116.4423,
            address = "北京市朝阳区华威桥甲9号", hours = "09:00-17:00",
            price = "免费", age = "0-12岁", rating = 4.8,
            phone = "010-6735-8114", color = "#8b6bd8",
            desc = "低幼绘本区垫子柔软，周末有志愿者故事会，需提前领号。",
        ),
        Venue(
            id = "v007", name = "迷你运动体能馆", category = "sport",
            tags = listOf("跑酷", "攀岩", "体适能"), lat = 39.9205, lng = 116.4401,
            address = "北京市朝阳区东三环中路39号", hours = "09:00-21:00",
            price = "120元/次（含教练）", age = "3-10岁", rating = 4.5,
            phone = "010-5869-7788", color = "#f2953b",
            desc = "室内恒温，课程按年龄分班，家长可在休息区观察。",
        ),
        Venue(
            id = "v008", name = "城市农场采摘园", category = "park",
            tags = listOf("采摘", "喂小动物", "农事体验"), lat = 40.0425, lng = 116.5321,
            address = "北京市朝阳区崔各庄乡", hours = "08:30-18:00",
            price = "50元入园，采摘称重", age = "2-12岁", rating = 4.6,
            phone = "010-8470-5566", color = "#3fae6b",
            desc = "可采摘草莓与蔬菜，有羊驼和小兔子，建议穿耐脏的衣服。",
        ),
        Venue(
            id = "v009", name = "艺术启蒙画室", category = "art",
            tags = listOf("水彩", "黏土", "亲子共绘"), lat = 39.9635, lng = 116.4368,
            address = "北京市朝阳区望京SOHO塔1三层", hours = "10:00-19:00",
            price = "199元/2小时", age = "3-10岁", rating = 4.7,
            phone = "010-6478-3322", color = "#e86aa6",
            desc = "小班制，提供围裙与材料，主题每月更换，作品可带走。",
        ),
        Venue(
            id = "v010", name = "城市博物馆·儿童探索角", category = "museum",
            tags = listOf("城市历史", "角色扮演", "手工"), lat = 39.9036, lng = 116.4132,
            address = "北京市东城区东交民巷", hours = "09:00-16:30",
            price = "免费", age = "4-11岁", rating = 4.5,
            phone = "010-6525-3344", color = "#5a7ee8",
            desc = "儿童探索角有老北京胡同积木与换装区，讲解友好。",
        ),
        Venue(
            id = "v011", name = "水乐园亲子池", category = "sport",
            tags = listOf("游泳", "戏水", "恒温"), lat = 39.9812, lng = 116.489,
            address = "北京市朝阳区酒仙桥路甲10号", hours = "10:00-21:30",
            price = "98元/人", age = "6个月以上", rating = 4.4,
            phone = "010-6437-9911", color = "#22a8c9",
            desc = "水深30cm幼儿池与浅水滑梯，提供救生圈租赁，注意保暖。",
        ),
        Venue(
            id = "v012", name = "社区绘本馆·周末故事会", category = "library",
            tags = listOf("亲子共读", "故事会", "低价"), lat = 39.931, lng = 116.452,
            address = "北京市朝阳区三里屯街道社区中心2层", hours = "周二至周日 10:00-18:00",
            price = "免费", age = "0-8岁", rating = 4.6,
            phone = "—", color = "#8b6bd8",
            desc = "每周末两场中英文故事会，可现场借阅，社区友好。",
        ),
    )
}
