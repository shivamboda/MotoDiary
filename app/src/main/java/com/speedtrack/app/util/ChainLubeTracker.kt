package com.speedtrack.app.util

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.doublePreferencesKey
import androidx.datastore.preferences.core.edit
import kotlinx.coroutines.flow.first
import kotlin.math.floor

/**
 * Tracks odometer milestones and fires chain-lube notifications
 * every time the rider crosses a multiple of [INTERVAL_KM].
 *
 * The baseline is persisted in DataStore so it survives app restarts.
 * Default seed is [DEFAULT_BASELINE_KM] (4 000 km — the user's last refuel reading).
 */
class ChainLubeTracker(
    private val dataStore: DataStore<Preferences>,
    private val context: Context,
) {
    /**
     * Call after every fuel-log save with the new odometer reading.
     * If the reading has crossed a new [INTERVAL_KM] milestone, a notification is posted
     * and the stored baseline is advanced.
     */
    suspend fun checkAndNotify(newOdometerKm: Double) {
        val prefs = dataStore.data.first()
        val lastNotifiedKm = prefs[KEY_LAST_CHAIN_LUBE_KM] ?: DEFAULT_BASELINE_KM

        val lastMilestone = floor(lastNotifiedKm / INTERVAL_KM).toLong()
        val newMilestone = floor(newOdometerKm / INTERVAL_KM).toLong()

        if (newMilestone > lastMilestone) {
            val milestoneKm = (newMilestone * INTERVAL_KM).toInt()

            NotificationHelper.showChainLubeReminder(
                context = context,
                milestoneKm = milestoneKm,
            )

            // Advance the stored baseline so we don't re-notify for this bracket
            dataStore.edit { settings ->
                settings[KEY_LAST_CHAIN_LUBE_KM] = newMilestone * INTERVAL_KM
            }
        }
    }

    companion object {
        private const val INTERVAL_KM = 500.0
        private const val DEFAULT_BASELINE_KM = 4000.0
        val KEY_LAST_CHAIN_LUBE_KM = doublePreferencesKey("last_chain_lube_notified_km")
    }
}
