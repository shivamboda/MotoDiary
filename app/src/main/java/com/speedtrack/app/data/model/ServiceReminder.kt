package com.speedtrack.app.data.model

import androidx.room.Entity
import androidx.room.PrimaryKey

enum class ServiceType {
    OIL_CHANGE, CHAIN_LUBE, TYRE_PRESSURE, GENERAL_SERVICE, KEY_SWITCH
}

@Entity(tableName = "service_reminders")
data class ServiceReminder(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val type: ServiceType,
    val intervalKm: Double? = null,
    val intervalDays: Int? = null,
    val lastCompletedDate: Long? = null, // epoch millis
    val lastCompletedKm: Double? = null,
    val isEnabled: Boolean = true,
)
