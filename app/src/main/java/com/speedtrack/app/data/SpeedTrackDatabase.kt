package com.speedtrack.app.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import com.speedtrack.app.data.dao.*
import com.speedtrack.app.data.model.*

@Database(
    entities = [
        Accessory::class,
        FuelLog::class,
        Photo::class,
        Ride::class,
        ServiceReminder::class,
    ],
    version = 1,
    exportSchema = false,
)
abstract class SpeedTrackDatabase : RoomDatabase() {
    abstract fun accessoryDao(): AccessoryDao
    abstract fun fuelLogDao(): FuelLogDao
    abstract fun photoDao(): PhotoDao
    abstract fun rideDao(): RideDao
    abstract fun serviceReminderDao(): ServiceReminderDao

    companion object {
        @Volatile
        private var INSTANCE: SpeedTrackDatabase? = null

        fun getDatabase(context: Context): SpeedTrackDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    SpeedTrackDatabase::class.java,
                    "speedtrack_database"
                )
                    // TODO: Replace with proper Migration objects before production release.
                    // Using destructive migration for early development convenience.
                    .fallbackToDestructiveMigration()
                    .build()
                INSTANCE = instance
                instance
            }
        }
    }
}
