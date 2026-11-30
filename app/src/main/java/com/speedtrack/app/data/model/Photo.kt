package com.speedtrack.app.data.model

import androidx.room.Entity
import androidx.room.PrimaryKey

enum class PhotoAlbum {
    ALL, MODIFICATIONS, RIDES, EVENTS, BEFORE_AND_AFTER
}

@Entity(tableName = "photos")
data class Photo(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val uri: String,
    val album: PhotoAlbum = PhotoAlbum.ALL,
    val dateTaken: Long, // epoch millis
    val description: String = "",
)
