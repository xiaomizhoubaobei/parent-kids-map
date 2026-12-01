package com.xiaomizhou.parentkids.data

/**
 * 活动点位模型，字段与 H5 版 data/venues.js 保持一致。
 * 坐标为 WGS84 经纬度。
 */
data class Venue(
    val id: String,
    val name: String,
    val category: String,
    val tags: List<String>,
    val lat: Double,
    val lng: Double,
    val address: String,
    val hours: String,
    val price: String,
    val age: String,
    val rating: Double,
    val phone: String,
    val color: String,
    val desc: String
)

data class Category(
    val key: String,
    val name: String,
    val icon: String,
    val color: String
)
