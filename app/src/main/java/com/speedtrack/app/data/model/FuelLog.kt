package com.speedtrack.app.data.model

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "fuel_logs")
data class FuelLog(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val date: Long, // epoch millis
    val litres: Double,
    val totalAmount: Double,
    val odometerReading: Double,
    val stationName: String = "",
    val costPerLitre: Double = 0.0,
    val efficiency: Double? = null, // km/L, null if no previous entry
)
