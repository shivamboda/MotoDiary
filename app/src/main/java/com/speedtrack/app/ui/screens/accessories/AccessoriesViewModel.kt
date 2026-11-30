package com.speedtrack.app.ui.screens.accessories

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.speedtrack.app.data.model.Accessory
import com.speedtrack.app.data.model.AccessoryCategory
import com.speedtrack.app.data.repository.SpeedTrackRepository
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch

data class AccessoriesUiState(
    val isLoading: Boolean = true,
    val accessories: List<Accessory> = emptyList(),
    val groupedAccessories: Map<AccessoryCategory, List<Accessory>> = emptyMap(),
    val categoryTotals: Map<AccessoryCategory, Double> = emptyMap(),
    val showForm: Boolean = false,
    val editingAccessory: Accessory? = null,
)

class AccessoriesViewModel(private val repository: SpeedTrackRepository) : ViewModel() {

    private val _uiState = MutableStateFlow(AccessoriesUiState())
    val uiState: StateFlow<AccessoriesUiState> = _uiState.asStateFlow()

    private var _lastDeleted: Accessory? = null

    init {
        viewModelScope.launch {
            repository.getAllAccessories().collect { list ->
                val grouped = list.groupBy { it.category }
                val totals = grouped.mapValues { (_, items) -> items.sumOf { it.amount } }
                _uiState.value = AccessoriesUiState(
                    isLoading = false,
                    accessories = list,
                    groupedAccessories = grouped,
                    categoryTotals = totals,
                )
            }
        }
    }

    fun showAddForm() {
        _uiState.update { it.copy(showForm = true, editingAccessory = null) }
    }

    fun showEditForm(accessory: Accessory) {
        _uiState.update { it.copy(showForm = true, editingAccessory = accessory) }
    }

    fun hideForm() {
        _uiState.update { it.copy(showForm = false, editingAccessory = null) }
    }

    fun saveAccessory(
        name: String,
        amount: Double,
        category: AccessoryCategory,
        date: Long,
        photoUri: String?,
    ) {
        viewModelScope.launch {
            val editing = _uiState.value.editingAccessory
            if (editing != null) {
                repository.updateAccessory(
                    editing.copy(
                        name = name,
                        amount = amount,
                        category = category,
                        date = date,
                        photoUri = photoUri,
                    )
                )
            } else {
                repository.insertAccessory(
                    Accessory(
                        name = name,
                        amount = amount,
                        category = category,
                        date = date,
                        photoUri = photoUri,
                    )
                )
            }
            hideForm()
        }
    }

    fun deleteAccessory(accessory: Accessory) {
        _lastDeleted = accessory
        viewModelScope.launch {
            repository.deleteAccessory(accessory)
        }
    }

    fun undoDelete() {
        _lastDeleted?.let { acc ->
            viewModelScope.launch {
                repository.insertAccessory(acc)
            }
            _lastDeleted = null
        }
    }

    class Factory(private val repository: SpeedTrackRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return AccessoriesViewModel(repository) as T
        }
    }
}
