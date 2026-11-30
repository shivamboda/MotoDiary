package com.speedtrack.app.ui.screens.fuel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.speedtrack.app.data.model.FuelLog
import com.speedtrack.app.data.repository.SpeedTrackRepository
import com.speedtrack.app.util.ChainLubeTracker
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch

data class FuelLogUiState(
    val isLoading: Boolean = true,
    val fuelLogs: List<FuelLog> = emptyList(),
    val fuelLogsAscending: List<FuelLog> = emptyList(),
    val showManualEntry: Boolean = false,
    val showScanner: Boolean = false,
    // Scanner extracted fields
    val scannedAmount: String = "",
    val scannedDate: String = "",
    val scannedStation: String = "",
)

class FuelLogViewModel(
    private val repository: SpeedTrackRepository,
    private val chainLubeTracker: ChainLubeTracker,
) : ViewModel() {

    private val _uiState = MutableStateFlow(FuelLogUiState())
    val uiState: StateFlow<FuelLogUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            combine(
                repository.getAllFuelLogs(),
                repository.getAllFuelLogsAscending(),
            ) { desc, asc ->
                FuelLogUiState(
                    isLoading = false,
                    fuelLogs = desc,
                    fuelLogsAscending = asc,
                )
            }.collect { state ->
                _uiState.value = state
            }
        }
    }

    fun showManualEntry() {
        _uiState.update { it.copy(showManualEntry = true) }
    }

    fun hideManualEntry() {
        _uiState.update { it.copy(showManualEntry = false) }
    }

    fun showScanner() {
        _uiState.update { it.copy(showScanner = true) }
    }

    fun hideScanner() {
        _uiState.update { it.copy(showScanner = false, scannedAmount = "", scannedDate = "", scannedStation = "") }
    }

    fun updateScannedData(amount: String, date: String, station: String) {
        _uiState.update { it.copy(scannedAmount = amount, scannedDate = date, scannedStation = station) }
    }

    fun saveFuelLog(
        date: Long,
        litres: Double,
        totalAmount: Double,
        odometerReading: Double,
        stationName: String,
    ) {
        viewModelScope.launch {
            val costPerLitre = if (litres > 0) totalAmount / litres else 0.0
            val previousLog = repository.getPreviousFuelLog(date)
            val efficiency = if (previousLog != null && previousLog.odometerReading > 0 && odometerReading > previousLog.odometerReading) {
                (odometerReading - previousLog.odometerReading) / litres
            } else null

            repository.insertFuelLog(
                FuelLog(
                    date = date,
                    litres = litres,
                    totalAmount = totalAmount,
                    odometerReading = odometerReading,
                    stationName = stationName,
                    costPerLitre = costPerLitre,
                    efficiency = efficiency,
                )
            )

            // Check if the new odometer crosses a chain-lube milestone
            if (odometerReading > 0) {
                chainLubeTracker.checkAndNotify(odometerReading)
            }

            hideManualEntry()
            hideScanner()
        }
    }

    fun deleteFuelLog(fuelLog: FuelLog) {
        viewModelScope.launch {
            repository.deleteFuelLog(fuelLog)
        }
    }

    class Factory(
        private val repository: SpeedTrackRepository,
        private val chainLubeTracker: ChainLubeTracker,
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return FuelLogViewModel(repository, chainLubeTracker) as T
        }
    }
}

