package com.xiaomizhou.parentkids.ui

import android.graphics.Color
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView
import com.xiaomizhou.parentkids.R
import com.xiaomizhou.parentkids.data.Category
import com.xiaomizhou.parentkids.data.Venue
import com.xiaomizhou.parentkids.databinding.ItemCardBinding
import com.xiaomizhou.parentkids.databinding.ItemCategoryBinding
import com.xiaomizhou.parentkids.databinding.ItemVenueBinding
import com.xiaomizhou.parentkids.util.formatDistance
import com.xiaomizhou.parentkids.util.parseColor

class CategoryAdapter(
    private val onSelect: (Category) -> Unit
) : RecyclerView.Adapter<CategoryAdapter.VH>() {

    private val items = mutableListOf<Category>()
    private var selectedKey = "all"

    fun submit(list: List<Category>, selected: String) {
        items.clear(); items.addAll(list); selectedKey = selected
        notifyDataSetChanged()
    }

    inner class VH(val binding: ItemCategoryBinding) : RecyclerView.ViewHolder(binding.root)

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH =
        VH(ItemCategoryBinding.inflate(LayoutInflater.from(parent.context), parent, false))

    override fun onBindViewHolder(holder: VH, position: Int) {
        val c = items[position]
        val selected = c.key == selectedKey
        holder.binding.categoryText.text = "${c.icon} ${c.name}"
        holder.binding.categoryText.setTextColor(if (selected) Color.WHITE else parseColor("#7D7973"))
        holder.binding.categoryText.setBackgroundResource(
            if (selected) R.drawable.bg_chip_active else R.drawable.bg_chip
        )
        holder.itemView.setOnClickListener { onSelect(c) }
    }

    override fun getItemCount(): Int = items.size
}

class CardAdapter(
    private val onClick: (Venue) -> Unit
) : RecyclerView.Adapter<CardAdapter.VH>() {

    private val items = mutableListOf<Venue>()
    private val distances = mutableMapOf<String, Double?>()
    private val categories = mutableMapOf<String, Category>()
    private var activeId: String? = null

    fun submit(list: List<Venue>, distanceOf: (Venue) -> Double?, categories: Map<String, Category>, activeId: String?) {
        items.clear(); items.addAll(list)
        distances.clear(); list.forEach { distances[it.id] = distanceOf(it) }
        this.categories.clear(); this.categories.putAll(categories)
        this.activeId = activeId
        notifyDataSetChanged()
    }

    inner class VH(val binding: ItemCardBinding) : RecyclerView.ViewHolder(binding.root)

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH =
        VH(ItemCardBinding.inflate(LayoutInflater.from(parent.context), parent, false))

    override fun onBindViewHolder(holder: VH, position: Int) {
        val v = items[position]
        val c = categories[v.category] ?: Category(v.category, v.category, "📍", "#ff7b54")
        val color = parseColor(v.color, parseColor(c.color))
        holder.binding.cardCover.setBackgroundColor(color)
        holder.binding.cardIcon.text = c.icon
        val dist = formatDistance(distances[v.id])
        holder.binding.cardMeta.text = "★ ${String.format("%.1f", v.rating)}${if (dist.isNotBlank()) " · $dist" else ""}"
        holder.binding.cardTitle.text = v.name
        holder.binding.cardCategory.text = "${c.name} · ${v.price} · ${v.age}"
        holder.binding.cardTags.text = if (v.tags.isEmpty()) v.address else v.tags.joinToString(" · ")
        holder.binding.cardRoot.setContentDescription(if (activeId == v.id) "已选中：${v.name}" else v.name)
        holder.itemView.setOnClickListener { onClick(v) }
    }

    override fun getItemCount(): Int = items.size
}

class VenueListAdapter(
    private val onClick: (Venue) -> Unit
) : RecyclerView.Adapter<VenueListAdapter.VH>() {

    private val items = mutableListOf<Venue>()
    private val distances = mutableMapOf<String, Double?>()
    private val categories = mutableMapOf<String, Category>()
    private val favorites = mutableSetOf<String>()

    fun submit(
        list: List<Venue>, distanceOf: (Venue) -> Double?,
        categories: Map<String, Category>, favorites: Set<String>
    ) {
        items.clear(); items.addAll(list)
        distances.clear(); list.forEach { distances[it.id] = distanceOf(it) }
        this.categories.clear(); this.categories.putAll(categories)
        this.favorites.clear(); this.favorites.addAll(favorites)
        notifyDataSetChanged()
    }

    inner class VH(val binding: ItemVenueBinding) : RecyclerView.ViewHolder(binding.root)

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH =
        VH(ItemVenueBinding.inflate(LayoutInflater.from(parent.context), parent, false))

    override fun onBindViewHolder(holder: VH, position: Int) {
        val v = items[position]
        val c = categories[v.category] ?: Category(v.category, v.category, "📍", "#ff7b54")
        val color = parseColor(v.color, parseColor(c.color))
        holder.binding.rowThumb.text = c.icon
        holder.binding.rowThumb.setBackgroundColor(color)
        holder.binding.rowTitle.text = v.name + if (v.id in favorites) " ⭐" else ""
        holder.binding.rowAddress.text = v.address
        holder.binding.rowMeta.text = "${c.name} · ${v.price} · ★ ${String.format("%.1f", v.rating)} · ${v.age}"
        holder.binding.rowDistance.text = formatDistance(distances[v.id])
        holder.itemView.setOnClickListener { onClick(v) }
    }

    override fun getItemCount(): Int = items.size
}
