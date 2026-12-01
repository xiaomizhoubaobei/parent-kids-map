package com.xiaomizhou.parentkids.util

import android.content.Context
import android.content.SharedPreferences
import com.xiaomizhou.parentkids.data.Venue
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

private const val PREFS = "pkm_native_v1"
private const val KEY_FAVS = "favorites"
private const val KEY_LAT = "last_lat"
private const val KEY_LNG = "last_lng"

/** 收藏与上次定位的本地存储，替代 H5 版 localStorage。 */
class Prefs(context: Context) {
    private val sp: SharedPreferences = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    var favorites: Set<String>
        get() = sp.getStringSet(KEY_FAVS, emptySet()) ?: emptySet()
        set(value) = sp.edit().putStringSet(KEY_FAVS, value).apply()

    var lastPosition: Pair<Double, Double>?
        get() {
            if (!sp.contains(KEY_LAT) || !sp.contains(KEY_LNG)) return null
            val lat = sp.getFloat(KEY_LAT, 0f).toDouble()
            val lng = sp.getFloat(KEY_LNG, 0f).toDouble()
            return if (lat == 0.0 && lng == 0.0) null else lat to lng
        }
        set(value) {
            val editor = sp.edit()
            if (value != null) {
                editor.putFloat(KEY_LAT, value.first.toFloat())
                editor.putFloat(KEY_LNG, value.second.toFloat())
            } else {
                editor.remove(KEY_LAT).remove(KEY_LNG)
            }
            editor.apply()
        }
}

/** Haversine 球面直线距离（km），非实际路线距离。 */
fun distanceKm(fromLat: Double, fromLng: Double, toLat: Double, toLng: Double): Double {
    val radius = 6371.0
    val toRad = Math.PI / 180.0
    val dLat = (toLat - fromLat) * toRad
    val dLng = (toLng - fromLng) * toRad
    val a = sin(dLat / 2) * sin(dLat / 2) +
        cos(fromLat * toRad) * cos(toLat * toRad) * sin(dLng / 2) * sin(dLng / 2)
    return 2 * radius * asin(sqrt(a))
}

fun formatDistance(km: Double?): String = when {
    km == null -> ""
    km < 1 -> "${(km * 1000).roundToInt()} m"
    else -> String.format("%.1f km", km)
}

fun matchesKeyword(venue: Venue, keyword: String, categoryName: String): Boolean {
    if (keyword.isBlank()) return true
    val haystack = listOf(
        venue.name, venue.address, venue.desc, venue.age, venue.price,
        venue.tags.joinToString(" "), categoryName
    ).joinToString(" ").lowercase()
    return keyword.trim().lowercase() in haystack
}

fun parseColor(hex: String, fallback: Int = 0xFF7B54): Int =
    runCatching { android.graphics.Color.parseColor(hex) }.getOrDefault(fallback)
