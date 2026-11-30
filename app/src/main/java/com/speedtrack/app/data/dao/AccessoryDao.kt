package com.speedtrack.app.data.dao

import androidx.room.*
import com.speedtrack.app.data.model.Accessory
import com.speedtrack.app.data.model.AccessoryCategory
import kotlinx.coroutines.flow.Flow

@Dao
interface AccessoryDao {
    @Query("SELECT * FROM accessories ORDER BY date DESC")
    fun getAll(): Flow<List<Accessory>>

    @Query("SELECT * FROM accessories WHERE category = :category ORDER BY date DESC")
    fun getByCategory(category: AccessoryCategory): Flow<List<Accessory>>

    @Query("SELECT COALESCE(SUM(amount), 0.0) FROM accessories")
    fun getTotalSpent(): Flow<Double>

    @Query("SELECT COALESCE(SUM(amount), 0.0) FROM accessories WHERE category = :category")
    fun getTotalByCategory(category: AccessoryCategory): Flow<Double>

    @Query("SELECT * FROM accessories ORDER BY date DESC LIMIT :limit")
    fun getRecent(limit: Int = 5): Flow<List<Accessory>>

    @Query("SELECT COALESCE(SUM(amount), 0.0) FROM accessories WHERE date >= :startOfMonth")
    fun getMonthTotal(startOfMonth: Long): Flow<Double>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(accessory: Accessory): Long

    @Update
    suspend fun update(accessory: Accessory)

    @Delete
    suspend fun delete(accessory: Accessory)

    @Query("SELECT * FROM accessories WHERE id = :id")
    suspend fun getById(id: Long): Accessory?
}
