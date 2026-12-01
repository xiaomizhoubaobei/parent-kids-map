package com.xiaomizhou.parentkids.ui

import android.Manifest
import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.TextWatcher
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.LinearLayoutManager
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.xiaomizhou.parentkids.R
import com.xiaomizhou.parentkids.data.Category
import com.xiaomizhou.parentkids.data.Venue
import com.xiaomizhou.parentkids.data.VenueData
import com.xiaomizhou.parentkids.databinding.ActivityMainBinding
import com.xiaomizhou.parentkids.map.VenueMarker
import com.xiaomizhou.parentkids.util.Prefs
import com.xiaomizhou.parentkids.util.distanceKm
import com.xiaomizhou.parentkids.util.formatDistance
import com.xiaomizhou.parentkids.util.matchesKeyword
import com.xiaomizhou.parentkids.util.parseColor
import org.osmdroid.config.Configuration
import org.osmdroid.tileprovider.tilesource.TileSourceFactory
import org.osmdroid.util.GeoPoint
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.mylocation.GpsMyLocationProvider
import org.osmdroid.views.overlay.mylocation.MyLocationNewOverlay

class MainActivity : AppCompatActivity(), LocationListener {

    private lateinit var binding: ActivityMainBinding
    private lateinit var prefs: Prefs
    private lateinit var map: MapView
    private lateinit var categoryAdapter: CategoryAdapter
    private lateinit var cardAdapter: CardAdapter
    private lateinit var listAdapter: VenueListAdapter
    private lateinit var locationOverlay: MyLocationNewOverlay

    private val handler = Handler(Looper.getMainLooper())
    private val searchRunnable = Runnable { applyFilter(fitMap = true) }
    private val markers = mutableMapOf<String, VenueMarker>()
    private val categoryMap: Map<String, Category> = VenueData.categories.associateBy { it.key }

    private var keyword = ""
    private var selectedCategory = "all"
    private var activeId: String? = null
    private var userPosition: Pair<Double, Double>? = null
    private var listMode = false
    private var currentList: List<Venue> = emptyList()
    private var detailDialog: AlertDialog? = null
    private var waitingForLocation = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Configuration.getInstance().load(this, getSharedPreferences("osmdroid", Context.MODE_PRIVATE))
        Configuration.getInstance().userAgentValue = packageName
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        prefs = Prefs(this)
        userPosition = prefs.lastPosition
        setupMap()
        setupFilters()
        setupCards()
        setupListView()
        setupSearch()
        setupButtons()
        applyFilter(fitMap = false)
        restoreLastPosition()
    }

    private fun setupMap() {
        map = MapView(this).apply {
            setTileSource(TileSourceFactory.MAPNIK)
            setMultiTouchControls(true)
            controller.setZoom(12.0)
            controller.setCenter(GeoPoint(39.945, 116.45))
            minZoomLevel = 4.0
            maxZoomLevel = 19.0
        }
        binding.mapContainer.addView(map)
        locationOverlay = MyLocationNewOverlay(GpsMyLocationProvider(this), map).apply {
            enableMyLocation()
        }
        map.overlays.add(locationOverlay)
    }

    private fun setupFilters() {
        categoryAdapter = CategoryAdapter { category ->
            selectedCategory = category.key
            activeId = null
            categoryAdapter.submit(VenueData.categories, selectedCategory)
            applyFilter(fitMap = true)
        }
        binding.filterBar.apply {
            layoutManager = LinearLayoutManager(this@MainActivity, LinearLayoutManager.HORIZONTAL, false)
            adapter = categoryAdapter
        }
        categoryAdapter.submit(VenueData.categories, selectedCategory)
    }

    private fun setupCards() {
        cardAdapter = CardAdapter { openDetail(it) }
        binding.cardList.apply {
            layoutManager = LinearLayoutManager(this@MainActivity, LinearLayoutManager.HORIZONTAL, false)
            adapter = cardAdapter
            setHasFixedSize(true)
        }
        BottomSheetBehavior.from(binding.cardSheet).apply {
            peekHeight = (210 * resources.displayMetrics.density).toInt()
            state = BottomSheetBehavior.STATE_COLLAPSED
            isHideable = false
        }
    }

    private fun setupListView() {
        listAdapter = VenueListAdapter { openDetail(it) }
        binding.listView.apply {
            layoutManager = LinearLayoutManager(this@MainActivity)
            adapter = listAdapter
        }
    }

    private fun setupSearch() {
        binding.searchInput.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) {
                keyword = s?.toString().orEmpty()
                activeId = null
                handler.removeCallbacks(searchRunnable)
                handler.postDelayed(searchRunnable, 180)
            }
        })
    }

    private fun setupButtons() {
        binding.btnLocate.setOnClickListener { locateMe() }
        binding.btnToggleView.setOnClickListener { toggleView() }
    }

    private fun applyFilter(fitMap: Boolean) {
        currentList = VenueData.venues.filter { venue ->
            val categoryOk = when (selectedCategory) {
                "all" -> true
                "fav" -> venue.id in prefs.favorites
                else -> venue.category == selectedCategory
            }
            categoryOk && matchesKeyword(venue, keyword, categoryMap[venue.category]?.name.orEmpty())
        }.sortedWith { a, b ->
            val pos = userPosition
            if (pos != null) {
                distanceKm(pos.first, pos.second, a.lat, a.lng)
                    .compareTo(distanceKm(pos.first, pos.second, b.lat, b.lng))
            } else {
                b.rating.compareTo(a.rating)
            }
        }

        binding.resultBadge.text = if (currentList.isEmpty()) {
            getString(R.string.no_result)
        } else {
            getString(R.string.result_count, currentList.size)
        }
        binding.emptyView.visibility = if (currentList.isEmpty() && !listMode) View.VISIBLE else View.GONE

        distanceOf = { venue ->
            userPosition?.let { distanceKm(it.first, it.second, venue.lat, venue.lng) }
        }
        cardAdapter.submit(currentList, distanceOf, categoryMap, activeId)
        listAdapter.submit(currentList, distanceOf, categoryMap, prefs.favorites)
        syncMarkers()

        if (fitMap && currentList.isNotEmpty()) {
            val points = currentList.map { GeoPoint(it.lat, it.lng) }
            val box = org.osmdroid.util.BoundingBox.fromGeoPoints(points)
            map.zoomToBoundingBox(box, true, 80, 14.0, 500)
        }
    }

    private lateinit var distanceOf: (Venue) -> Double?

    private fun syncMarkers() {
        val keep = mutableSetOf<String>()
        currentList.forEach { venue ->
            keep.add(venue.id)
            val marker = markers[venue.id]
            if (marker == null) {
                val c = categoryMap[venue.category] ?: Category(venue.category, venue.category, "📍", "#ff7b54")
                val newMarker = VenueMarker(map, venue, parseColor(venue.color, parseColor(c.color)), c.icon)
                newMarker.position = GeoPoint(venue.lat, venue.lng)
                newMarker.setOnMarkerClickListener { _, _ -> openDetail(venue); true }
                map.overlays.add(newMarker)
                markers[venue.id] = newMarker
                newMarker.setActive(venue.id == activeId)
            } else {
                marker.setActive(venue.id == activeId)
            }
        }
        markers.keys.toList().forEach { id ->
            if (id !in keep) {
                map.overlays.remove(markers[id])
                markers.remove(id)
            }
        }
        map.invalidate()
    }

    private fun restoreLastPosition() {
        val pos = userPosition ?: return
        locationOverlay.disableFollowLocation()
        map.controller.setCenter(GeoPoint(pos.first, pos.second))
        map.controller.setZoom(14.0)
    }

    private fun locateMe() {
        if (!hasLocationPermission()) {
            requestPermissions(
                arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION),
                REQ_LOCATION
            )
            return
        }
        val manager = getSystemService(Context.LOCATION_SERVICE) as LocationManager
        val last = try {
            val network = manager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
            val gps = manager.getLastKnownLocation(LocationManager.GPS_PROVIDER)
            listOfNotNull(gps, network).maxByOrNull { it.time }
        } catch (e: SecurityException) {
            null
        }
        if (last != null && System.currentTimeMillis() - last.time < 5 * 60 * 1000) {
            onLocationResult(last)
            return
        }
        waitingForLocation = true
        toast(getString(R.string.locating))
        try {
            if (manager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                manager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 0L, 0f, this)
            }
            if (manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                manager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 0L, 0f, this)
            }
        } catch (e: SecurityException) {
            waitingForLocation = false
            toast(getString(R.string.locate_denied))
            return
        }
        handler.postDelayed({
            if (waitingForLocation) {
                waitingForLocation = false
                stopLocationUpdates()
                if (userPosition == null) toast(getString(R.string.locate_failed))
            }
        }, 10_000)
    }

    private fun hasLocationPermission(): Boolean =
        ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
        ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

    private fun stopLocationUpdates() {
        val manager = getSystemService(Context.LOCATION_SERVICE) as LocationManager
        try { manager.removeUpdates(this) } catch (_: SecurityException) {}
    }

    private fun onLocationResult(location: Location) {
        waitingForLocation = false
        stopLocationUpdates()
        val pos = location.latitude to location.longitude
        userPosition = pos
        prefs.lastPosition = pos
        locationOverlay.enableFollowLocation()
        map.controller.setZoom(14.0)
        toast(getString(R.string.locate_success))
        applyFilter(fitMap = false)
        stopLocationUpdates()
    }

    override fun onLocationChanged(location: Location) = onLocationResult(location)
    override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_LOCATION) {
            if (grantResults.any { it == PackageManager.PERMISSION_GRANTED }) locateMe()
            else toast(getString(R.string.locate_denied))
        }
    }

    private fun toggleView() {
        listMode = !listMode
        binding.listView.visibility = if (listMode) View.VISIBLE else View.GONE
        binding.cardSheet.visibility = if (listMode) View.GONE else View.VISIBLE
        binding.emptyView.visibility = if (currentList.isEmpty() && !listMode) View.VISIBLE else View.GONE
        binding.btnToggleView.setImageResource(if (listMode) R.drawable.ic_locate else R.drawable.ic_list)
        binding.btnToggleView.contentDescription = getString(if (listMode) R.string.map_view else R.string.list_view)
        if (!listMode) cardAdapter.submit(currentList, distanceOf, categoryMap, activeId)
    }

    private fun openDetail(venue: Venue) {
        activeId = venue.id
        syncMarkers()
        cardAdapter.submit(currentList, distanceOf, categoryMap, activeId)

        val view = LayoutInflater.from(this).inflate(R.layout.activity_detail, null)
        val c = categoryMap[venue.category] ?: Category(venue.category, venue.category, "📍", "#ff7b54")
        val color = parseColor(venue.color, parseColor(c.color))
        view.findViewById<View>(R.id.detailCover).setBackgroundColor(color)
        view.findViewById<TextView>(R.id.detailIcon).text = c.icon
        view.findViewById<TextView>(R.id.detailTitle).text = venue.name
        view.findViewById<TextView>(R.id.detailBadge).apply {
            text = c.name
            setBackgroundColor(color)
        }
        val dist = userPosition?.let { distanceKm(it.first, it.second, venue.lat, venue.lng) }
        val distanceText = formatDistance(dist)
        val phoneLine = if (venue.phone.isNotBlank() && venue.phone != "—") "☎️ ${venue.phone}\n" else ""
        view.findViewById<TextView>(R.id.detailMeta).text = buildString {
            append("📍 ${venue.address}\n")
            append("🕐 ${venue.hours}\n")
            append("🎟️ ${venue.price}　👶 ${venue.age}\n")
            append("★ ${String.format("%.1f", venue.rating)}")
            if (distanceText.isNotBlank()) append("　📏 距您 $distanceText")
            append("\n$phoneLine")
        }
        view.findViewById<TextView>(R.id.detailDesc).text = venue.desc
        view.findViewById<TextView>(R.id.detailTags).text = venue.tags.joinToString(" · ")

        val favBtn = view.findViewById<Button>(R.id.btnFavorite)
        fun refreshFavLabel() {
            favBtn.text = getString(if (venue.id in prefs.favorites) R.string.favorited else R.string.favorite)
        }
        refreshFavLabel()
        favBtn.setOnClickListener {
            val favorites = prefs.favorites.toMutableSet()
            if (venue.id in favorites) {
                favorites.remove(venue.id)
                toast(getString(R.string.favorite_removed))
            } else {
                favorites.add(venue.id)
                toast(getString(R.string.favorite_added))
            }
            prefs.favorites = favorites
            refreshFavLabel()
            applyFilter(fitMap = false)
        }
        view.findViewById<View>(R.id.btnRoute).setOnClickListener { showRouteOptions(venue) }
        view.findViewById<View>(R.id.detailClose).setOnClickListener { detailDialog?.dismiss() }
        view.findViewById<View>(R.id.detailMask).setOnClickListener { detailDialog?.dismiss() }

        map.controller.setCenter(GeoPoint(venue.lat, venue.lng))
        if (map.zoomLevelDouble < 14.0) map.controller.setZoom(14.0)

        detailDialog = AlertDialog.Builder(this)
            .setView(view)
            .setCancelable(true)
            .create()
            .also { dialog ->
                dialog.window?.apply {
                    setBackgroundDrawableResource(android.R.color.transparent)
                    setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
                    attributes = attributes.apply { gravity = android.view.Gravity.BOTTOM }
                }
                dialog.setOnDismissListener { activeId = null; cardAdapter.submit(currentList, distanceOf, categoryMap, null) }
                dialog.show()
            }
    }

    private fun showRouteOptions(venue: Venue) {
        val options = arrayOf("系统默认地图", "高德地图", "百度地图", "复制地址")
        AlertDialog.Builder(this)
            .setTitle("🧭 到这去 · ${venue.name}")
            .setItems(options) { _, which ->
                when (which) {
                    0 -> openMap(venue, null)
                    1 -> openMap(venue, "com.autonavi.minimap")
                    2 -> openMap(venue, "com.baidu.BaiduMap")
                    3 -> copyAddress(venue.address)
                }
            }
            .show()
    }

    private fun openMap(venue: Venue, packageName: String?) {
        val name = Uri.encode(venue.name)
        val uri = when (packageName) {
            "com.autonavi.minimap" ->
                Uri.parse("androidamap://navi?sourceApplication=parentkids&poiname=$name&lat=${venue.lat}&lon=${venue.lng}&dev=0&style=2")
            "com.baidu.BaiduMap" ->
                Uri.parse("baidumap://map/direction?destination=latlng:${venue.lat},${venue.lng}|name:$name&mode=driving&src=parentkids")
            else -> Uri.parse("geo:${venue.lat},${venue.lng}?q=${venue.lat},${venue.lng}($name)")
        }
        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
            if (packageName != null) setPackage(packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            startActivity(intent)
        } catch (e: android.content.ActivityNotFoundException) {
            if (packageName != null) {
                toast("未安装该地图应用，已切换系统地图")
                openMap(venue, null)
            } else {
                toast(getString(R.string.map_unavailable))
            }
        }
    }

    private fun copyAddress(address: String) {
        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("遛娃地图地址", address))
        toast("地址已复制：$address")
    }

    private fun toast(message: String) = Toast.makeText(this, message, Toast.LENGTH_SHORT).show()

    override fun onResume() {
        super.onResume()
        map.onResume()
    }

    override fun onPause() {
        super.onPause()
        map.onPause()
    }

    override fun onDestroy() {
        stopLocationUpdates()
        handler.removeCallbacks(searchRunnable)
        detailDialog?.dismiss()
        super.onDestroy()
    }

    companion object {
        private const val REQ_LOCATION = 1001
    }
}
