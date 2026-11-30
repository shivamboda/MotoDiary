package com.speedtrack.app.data.repository

import com.speedtrack.app.data.dao.*
import com.speedtrack.app.data.model.*
import kotlinx.coroutines.flow.Flow

class SpeedTrackRepository(
    private val accessoryDao: AccessoryDao,
    private val fuelLogDao: FuelLogDao,
    private val photoDao: PhotoDao,
    private val rideDao: RideDao,
    private val serviceReminderDao: ServiceReminderDao,
) {
    // ── Accessories ──
    fun getAllAccessories(): Flow<List<Accessory>> = accessoryDao.getAll()
    fun getAccessoriesByCategory(cat: AccessoryCategory): Flow<List<Accessory>> = accessoryDao.getByCategory(cat)
    fun getAccessoriesTotalSpent(): Flow<Double> = accessoryDao.getTotalSpent()
    fun getAccessoriesTotalByCategory(cat: AccessoryCategory): Flow<Double> = accessoryDao.getTotalByCategory(cat)
    fun getRecentAccessories(limit: Int = 5): Flow<List<Accessory>> = accessoryDao.getRecent(limit)
    fun getAccessoriesMonthTotal(startOfMonth: Long): Flow<Double> = accessoryDao.getMonthTotal(startOfMonth)
    suspend fun insertAccessory(a: Accessory) = accessoryDao.insert(a)
    suspend fun updateAccessory(a: Accessory) = accessoryDao.update(a)
    suspend fun deleteAccessory(a: Accessory) = accessoryDao.delete(a)
    suspend fun getAccessoryById(id: Long) = accessoryDao.getById(id)

    // ── Fuel Logs ──
    fun getAllFuelLogs(): Flow<List<FuelLog>> = fuelLogDao.getAll()
    fun getFuelLogsTotalCost(): Flow<Double> = fuelLogDao.getTotalFuelCost()
    fun getFuelLogsMonthTotal(startOfMonth: Long): Flow<Double> = fuelLogDao.getMonthTotal(startOfMonth)
    fun getAllFuelLogsAscending(): Flow<List<FuelLog>> = fuelLogDao.getAllAscending()
    fun getRecentFuelLogs(limit: Int = 5): Flow<List<FuelLog>> = fuelLogDao.getRecent(limit)
    suspend fun getLatestFuelLog() = fuelLogDao.getLatest()
    suspend fun getPreviousFuelLog(date: Long) = fuelLogDao.getPreviousEntry(date)
    suspend fun insertFuelLog(f: FuelLog) = fuelLogDao.insert(f)
    suspend fun updateFuelLog(f: FuelLog) = fuelLogDao.update(f)
    suspend fun deleteFuelLog(f: FuelLog) = fuelLogDao.delete(f)

    // ── Photos ──
    fun getAllPhotos(): Flow<List<Photo>> = photoDao.getAll()
    fun getPhotosByAlbum(album: PhotoAlbum): Flow<List<Photo>> = photoDao.getByAlbum(album)
    fun getPhotoCount(): Flow<Int> = photoDao.getCount()
    suspend fun insertPhoto(p: Photo) = photoDao.insert(p)
    suspend fun updatePhoto(p: Photo) = photoDao.update(p)
    suspend fun deletePhoto(p: Photo) = photoDao.delete(p)
    suspend fun getPhotoById(id: Long) = photoDao.getById(id)

    // ── Rides ──
    fun getAllRides(): Flow<List<Ride>> = rideDao.getAll()
    fun getTotalDistance(): Flow<Double> = rideDao.getTotalDistance()
    fun getRecentRides(limit: Int = 5): Flow<List<Ride>> = rideDao.getRecent(limit)
    suspend fun insertRide(r: Ride) = rideDao.insert(r)
    suspend fun updateRide(r: Ride) = rideDao.update(r)
    suspend fun deleteRide(r: Ride) = rideDao.delete(r)

    // ── Service Reminders ──
    fun getAllReminders(): Flow<List<ServiceReminder>> = serviceReminderDao.getAll()
    fun getEnabledReminders(): Flow<List<ServiceReminder>> = serviceReminderDao.getEnabled()
    suspend fun insertReminder(s: ServiceReminder) = serviceReminderDao.insert(s)
    suspend fun updateReminder(s: ServiceReminder) = serviceReminderDao.update(s)
    suspend fun deleteReminder(s: ServiceReminder) = serviceReminderDao.delete(s)
    suspend fun getReminderById(id: Long) = serviceReminderDao.getById(id)
}
