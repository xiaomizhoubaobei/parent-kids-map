package com.xiaomizhou.parentkids.map

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.drawable.Drawable
import com.xiaomizhou.parentkids.R
import com.xiaomizhou.parentkids.data.Venue
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker

/** 分类色圆点 + emoji 的地图标记，替代 H5 的 L.divIcon。 */
class VenueMarker(
    mapView: MapView,
    val venue: Venue,
    private val color: Int,
    private val emoji: String
) : Marker(mapView) {

    private var active = false

    init {
        setAnchor(ANCHOR_CENTER, ANCHOR_BOTTOM)
        infoWindow = org.osmdroid.views.overlay.infowindow.MarkerInfoWindow(R.layout.item_category, mapView)
        title = venue.name
        refreshMarkerIcon()
    }

    fun setActive(value: Boolean) {
        if (active != value) {
            active = value
            refreshMarkerIcon()
        }
    }

    fun refreshMarkerIcon() {
        setIcon(PinDrawable(color, emoji, active))
        setAnchor(ANCHOR_CENTER, ANCHOR_BOTTOM)
    }

    private class PinDrawable(
        private val color: Int,
        private val emoji: String,
        private val active: Boolean
    ) : Drawable() {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textAlign = Paint.Align.CENTER
            textSize = 36f
        }
        private val boundsRect = Rect()

        override fun draw(canvas: Canvas) {
            boundsRect.set(bounds)
            val scale = if (active) 1.18f else 1f
            val cx = boundsRect.centerX().toFloat()
            val cy = boundsRect.centerY().toFloat() - 4
            val radius = boundsRect.width() * 0.36f * scale
            paint.color = color
            canvas.drawCircle(cx, cy, radius + 3, paint)
            paint.color = Color.WHITE
            canvas.drawCircle(cx, cy, radius, paint)
            paint.color = color
            canvas.drawCircle(cx, cy, radius - 3, paint)
            val fm = textPaint.fontMetrics
            val baseline = cy - (fm.ascent + fm.descent) / 2
            textPaint.textSize = radius * 1.1f
            textPaint.color = Color.WHITE
            canvas.drawText(emoji, cx, baseline, textPaint)
        }

        override fun setAlpha(alpha: Int) { paint.alpha = alpha }
        override fun setColorFilter(colorFilter: android.graphics.ColorFilter?) { paint.colorFilter = colorFilter }
        override fun getOpacity(): Int = android.graphics.PixelFormat.TRANSLUCENT
        override fun getIntrinsicWidth(): Int = 72
        override fun getIntrinsicHeight(): Int = 78
    }
}
