package com.speedtrack.app.di

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.preferencesDataStore
import com.speedtrack.app.data.SpeedTrackDatabase
import com.speedtrack.app.data.repository.SpeedTrackRepository
import com.speedtrack.app.util.ChainLubeTracker

val Context.settingsDataStore: DataStore<Preferences> by preferencesDataStore(name = "settings")

class AppContainer(context: Context) {
    private val database = SpeedTrackDatabase.getDatabase(context)

    val repository = SpeedTrackRepository(
        accessoryDao = database.accessoryDao(),
        fuelLogDao = database.fuelLogDao(),
        photoDao = database.photoDao(),
        rideDao = database.rideDao(),
        serviceReminderDao = database.serviceReminderDao(),
    )

    val dataStore: DataStore<Preferences> = context.settingsDataStore

    val chainLubeTracker = ChainLubeTracker(
        dataStore = dataStore,
        context = context,
    )
}

