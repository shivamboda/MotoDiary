package com.speedtrack.app.data.dao

import androidx.room.*
import com.speedtrack.app.data.model.Ride
import kotlinx.coroutines.flow.Flow

@Dao
interface RideDao {
    @Query("SELECT * FROM rides ORDER BY date DESC")
    fun getAll(): Flow<List<Ride>>

    @Query("SELECT COALESCE(SUM(distance), 0.0) FROM rides")
    fun getTotalDistance(): Flow<Double>

    @Query("SELECT * FROM rides ORDER BY date DESC LIMIT :limit")
    fun getRecent(limit: Int = 5): Flow<List<Ride>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(ride: Ride): Long

    @Update
    suspend fun update(ride: Ride)

    @Delete
    suspend fun delete(ride: Ride)

    @Query("SELECT * FROM rides WHERE id = :id")
    suspend fun getById(id: Long): Ride?
}
