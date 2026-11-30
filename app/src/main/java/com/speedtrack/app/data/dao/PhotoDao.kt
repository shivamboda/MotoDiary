package com.speedtrack.app.data.dao

import androidx.room.*
import com.speedtrack.app.data.model.Photo
import com.speedtrack.app.data.model.PhotoAlbum
import kotlinx.coroutines.flow.Flow

@Dao
interface PhotoDao {
    @Query("SELECT * FROM photos ORDER BY dateTaken DESC")
    fun getAll(): Flow<List<Photo>>

    @Query("SELECT * FROM photos WHERE album = :album ORDER BY dateTaken DESC")
    fun getByAlbum(album: PhotoAlbum): Flow<List<Photo>>

    @Query("SELECT COUNT(*) FROM photos")
    fun getCount(): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(photo: Photo): Long

    @Update
    suspend fun update(photo: Photo)

    @Delete
    suspend fun delete(photo: Photo)

    @Query("SELECT * FROM photos WHERE id = :id")
    suspend fun getById(id: Long): Photo?
}
