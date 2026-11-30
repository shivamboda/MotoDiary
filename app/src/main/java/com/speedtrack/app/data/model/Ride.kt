package com.speedtrack.app.data.model

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "rides")
data class Ride(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val date: Long, // epoch millis
    val startKm: Double,
    val endKm: Double,
    val distance: Double = 0.0, // auto-calculated
    val notes: String = "",
)
