package com.speedtrack.app.ui.screens.gallery

import android.net.Uri
import android.os.Environment
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.speedtrack.app.data.model.Photo
import com.speedtrack.app.data.model.PhotoAlbum
import com.speedtrack.app.data.repository.SpeedTrackRepository
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import java.io.File

data class GalleryUiState(
    val isLoading: Boolean = true,
    val photos: List<Photo> = emptyList(),
    val selectedAlbum: PhotoAlbum = PhotoAlbum.ALL,
    val viewingPhotoIndex: Int? = null,
)

class GalleryViewModel(private val repository: SpeedTrackRepository) : ViewModel() {

    private val _uiState = MutableStateFlow(GalleryUiState())
    val uiState: StateFlow<GalleryUiState> = _uiState.asStateFlow()

    private val _selectedAlbum = MutableStateFlow(PhotoAlbum.ALL)

    init {
        viewModelScope.launch {
            _selectedAlbum.flatMapLatest { album ->
                if (album == PhotoAlbum.ALL) repository.getAllPhotos()
                else repository.getPhotosByAlbum(album)
            }.collect { photos ->
                _uiState.update { it.copy(isLoading = false, photos = photos) }
            }
        }
    }

    fun selectAlbum(album: PhotoAlbum) {
        _uiState.update { it.copy(selectedAlbum = album, isLoading = true) }
        _selectedAlbum.value = album
    }

    fun viewPhoto(index: Int) {
        _uiState.update { it.copy(viewingPhotoIndex = index) }
    }

    fun dismissViewer() {
        _uiState.update { it.copy(viewingPhotoIndex = null) }
    }

    fun addPhoto(uri: Uri, album: PhotoAlbum = _uiState.value.selectedAlbum) {
        viewModelScope.launch {
            repository.insertPhoto(
                Photo(
                    uri = uri.toString(),
                    album = if (album == PhotoAlbum.ALL) PhotoAlbum.ALL else album,
                    dateTaken = System.currentTimeMillis(),
                )
            )
        }
    }

    fun deletePhoto(photo: Photo) {
        viewModelScope.launch {
            repository.deletePhoto(photo)
        }
    }

    class Factory(private val repository: SpeedTrackRepository) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return GalleryViewModel(repository) as T
        }
    }
}
