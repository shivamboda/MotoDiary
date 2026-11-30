package com.speedtrack.app.ui.screens.rides

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.speedtrack.app.data.model.Ride
import com.speedtrack.app.data.repository.SpeedTrackRepository
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch

data class RideLogUiState(
    val isLoading: Boolean = true,
    val rides: List<Ride> = emptyList(),
    val showForm: Boolean = false,
)

class RideLogViewModel(private val repository: SpeedTrackRepository) : ViewModel() {

    private val _uiState = MutableStateFlow(RideLogUiState())
    val uiState: StateFlow<RideLogUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            repository.getAllRides().collect { rides ->
                _uiState.value = RideLogUiState(isLoading = false, rides = rides)
            }
        }
    }

    fun showForm() {
        _uiState.update { it.copy(showForm = true) }
    }

    fun hideForm() {
        _uiState.update { it.copy(showForm = false) }
    }

    fun saveRide(date: Long, startKm: Double, endKm: Double, notes: String) {
        viewModelScope.launch {
            repository.insertRide(
                Ride(
                    date = date,
                    startKm = startKm,
                    endKm = endKm,
                    distance = (endKm - startKm).coerceAtLeast(0.0),
                    notes = notes,
                )
            )
            hideForm()
        }
    }

    fun deleteRide(ride: Ride) {
        viewModelScope.launch { repository.deleteRide(ride) }
    }

    class Factory(private val repository: SpeedTrackRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return RideLogViewModel(repository) as T
        }
    }
}
