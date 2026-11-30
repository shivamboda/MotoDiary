package com.speedtrack.app.ui.screens.dashboard

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.speedtrack.app.data.model.*
import com.speedtrack.app.data.repository.SpeedTrackRepository
import com.speedtrack.app.util.PdfExporter
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import java.util.Calendar

data class RecentTransaction(
    val name: String,
    val amount: Double,
    val category: String,
    val date: Long,
    val type: String, // "accessory" or "fuel"
)

data class DashboardUiState(
    val isLoading: Boolean = true,
    val totalSpent: Double = 0.0,
    val monthTotal: Double = 0.0,
    val fuelTotal: Double = 0.0,
    val accessoriesTotal: Double = 0.0,
    val recentTransactions: List<RecentTransaction> = emptyList(),
    val categoryBreakdown: Map<String, Double> = emptyMap(),
    val serviceReminders: List<ServiceReminder> = emptyList(),
    val exportSuccess: String? = null,
)

class DashboardViewModel(private val repository: SpeedTrackRepository) : ViewModel() {

    private val _uiState = MutableStateFlow(DashboardUiState())
    val uiState: StateFlow<DashboardUiState> = _uiState.asStateFlow()

    init {
        loadDashboardData()
    }

    private fun loadDashboardData() {
        val startOfMonth = Calendar.getInstance().apply {
            set(Calendar.DAY_OF_MONTH, 1)
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }.timeInMillis

        viewModelScope.launch {
            combine(
                repository.getAccessoriesTotalSpent(),
                repository.getFuelLogsTotalCost(),
                repository.getAccessoriesMonthTotal(startOfMonth),
                repository.getFuelLogsMonthTotal(startOfMonth),
                repository.getRecentAccessories(5),
                repository.getRecentFuelLogs(5),
                repository.getEnabledReminders(),
            ) { values ->
                val accTotal = values[0] as Double
                val fuelTotal = values[1] as Double
                val accMonth = values[2] as Double
                val fuelMonth = values[3] as Double
                @Suppress("UNCHECKED_CAST")
                val recentAcc = values[4] as List<Accessory>
                @Suppress("UNCHECKED_CAST")
                val recentFuel = values[5] as List<FuelLog>
                @Suppress("UNCHECKED_CAST")
                val reminders = values[6] as List<ServiceReminder>

                val transactions = mutableListOf<RecentTransaction>()
                recentAcc.forEach {
                    transactions.add(
                        RecentTransaction(it.name, it.amount, it.category.name, it.date, "accessory")
                    )
                }
                recentFuel.forEach {
                    transactions.add(
                        RecentTransaction(
                            it.stationName.ifEmpty { "Fuel" },
                            it.totalAmount, "FUEL", it.date, "fuel"
                        )
                    )
                }
                transactions.sortByDescending { it.date }

                DashboardUiState(
                    isLoading = false,
                    totalSpent = accTotal + fuelTotal,
                    monthTotal = accMonth + fuelMonth,
                    fuelTotal = fuelTotal,
                    accessoriesTotal = accTotal,
                    recentTransactions = transactions.take(5),
                    categoryBreakdown = mapOf(
                        "Accessories" to accTotal,
                        "Fuel" to fuelTotal,
                    ),
                    serviceReminders = reminders,
                )
            }.collect { state ->
                _uiState.value = state
            }
        }
    }

    fun exportPdf(context: Context) {
        viewModelScope.launch {
            try {
                val accessories = repository.getAllAccessories().first()
                val fuelLogs = repository.getAllFuelLogs().first()
                val rides = repository.getAllRides().first()

                val exporter = PdfExporter(context)
                val file = exporter.exportReport(
                    PdfExporter.ReportData(
                        totalSpent = _uiState.value.totalSpent,
                        fuelTotal = _uiState.value.fuelTotal,
                        accessoriesTotal = _uiState.value.accessoriesTotal,
                        accessories = accessories,
                        fuelLogs = fuelLogs,
                        rides = rides,
                    )
                )
                _uiState.update { it.copy(exportSuccess = file.absolutePath) }
            } catch (e: Exception) {
                _uiState.update { it.copy(exportSuccess = "Error: ${e.message}") }
            }
        }
    }

    fun clearExportMessage() {
        _uiState.update { it.copy(exportSuccess = null) }
    }

    class Factory(private val repository: SpeedTrackRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return DashboardViewModel(repository) as T
        }
    }
}
