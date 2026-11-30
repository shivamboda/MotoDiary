package com.speedtrack.app.ui.screens.settings

import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch

enum class OdometerUnit { KM, MI }

class SettingsViewModel(private val dataStore: DataStore<Preferences>) : ViewModel() {

    companion object {
        val NOTIFICATIONS_ENABLED = booleanPreferencesKey("notifications_enabled")
        val ODOMETER_UNIT = stringPreferencesKey("odometer_unit")
    }

    val notificationsEnabled: StateFlow<Boolean> = dataStore.data
        .map { prefs -> prefs[NOTIFICATIONS_ENABLED] ?: true }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), true)

    val odometerUnit: StateFlow<OdometerUnit> = dataStore.data
        .map { prefs ->
            try { OdometerUnit.valueOf(prefs[ODOMETER_UNIT] ?: "KM") }
            catch (_: Exception) { OdometerUnit.KM }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), OdometerUnit.KM)

    fun setNotificationsEnabled(enabled: Boolean) {
        viewModelScope.launch {
            dataStore.edit { prefs -> prefs[NOTIFICATIONS_ENABLED] = enabled }
        }
    }

    fun setOdometerUnit(unit: OdometerUnit) {
        viewModelScope.launch {
            dataStore.edit { prefs -> prefs[ODOMETER_UNIT] = unit.name }
        }
    }

    class Factory(private val dataStore: DataStore<Preferences>) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return SettingsViewModel(dataStore) as T
        }
    }
}
