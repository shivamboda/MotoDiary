package com.speedtrack.app.data.model

import androidx.room.Entity
import androidx.room.PrimaryKey

enum class AccessoryCategory {
    PROTECTION, LIGHTING, TYRES, AESTHETICS, ELECTRONICS, MISCELLANEOUS
}

@Entity(tableName = "accessories")
data class Accessory(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val amount: Double,
    val category: AccessoryCategory,
    val date: Long, // epoch millis
    val photoUri: String? = null,
)
