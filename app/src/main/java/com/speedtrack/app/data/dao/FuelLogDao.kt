package com.speedtrack.app.data.dao

import androidx.room.*
import com.speedtrack.app.data.model.FuelLog
import kotlinx.coroutines.flow.Flow

@Dao
interface FuelLogDao {
    @Query("SELECT * FROM fuel_logs ORDER BY date DESC")
    fun getAll(): Flow<List<FuelLog>>

    @Query("SELECT COALESCE(SUM(totalAmount), 0.0) FROM fuel_logs")
    fun getTotalFuelCost(): Flow<Double>

    @Query("SELECT COALESCE(SUM(totalAmount), 0.0) FROM fuel_logs WHERE date >= :startOfMonth")
    fun getMonthTotal(startOfMonth: Long): Flow<Double>

    @Query("SELECT * FROM fuel_logs ORDER BY date DESC LIMIT 1")
    suspend fun getLatest(): FuelLog?

    @Query("SELECT * FROM fuel_logs WHERE date < :date ORDER BY date DESC LIMIT 1")
    suspend fun getPreviousEntry(date: Long): FuelLog?

    @Query("SELECT * FROM fuel_logs ORDER BY date ASC")
    fun getAllAscending(): Flow<List<FuelLog>>

    @Query("SELECT * FROM fuel_logs ORDER BY date DESC LIMIT :limit")
    fun getRecent(limit: Int = 5): Flow<List<FuelLog>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(fuelLog: FuelLog): Long

    @Update
    suspend fun update(fuelLog: FuelLog)

    @Delete
    suspend fun delete(fuelLog: FuelLog)

    @Query("SELECT * FROM fuel_logs WHERE id = :id")
    suspend fun getById(id: Long): FuelLog?
}
