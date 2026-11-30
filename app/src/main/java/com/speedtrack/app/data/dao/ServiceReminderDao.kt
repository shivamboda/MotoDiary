package com.speedtrack.app.data.dao

import androidx.room.*
import com.speedtrack.app.data.model.ServiceReminder
import kotlinx.coroutines.flow.Flow

@Dao
interface ServiceReminderDao {
    @Query("SELECT * FROM service_reminders ORDER BY type ASC")
    fun getAll(): Flow<List<ServiceReminder>>

    @Query("SELECT * FROM service_reminders WHERE isEnabled = 1")
    fun getEnabled(): Flow<List<ServiceReminder>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(reminder: ServiceReminder): Long

    @Update
    suspend fun update(reminder: ServiceReminder)

    @Delete
    suspend fun delete(reminder: ServiceReminder)

    @Query("SELECT * FROM service_reminders WHERE id = :id")
    suspend fun getById(id: Long): ServiceReminder?
}
