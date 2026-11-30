package com.speedtrack.app.worker

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.speedtrack.app.SpeedTrackApplication
import com.speedtrack.app.data.model.ServiceReminder
import com.speedtrack.app.util.NotificationHelper
import kotlinx.coroutines.flow.first

class ServiceReminderWorker(
    context: Context,
    params: WorkerParameters,
) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val app = applicationContext as? SpeedTrackApplication ?: return Result.failure()
        val repository = app.container.repository

        try {
            val reminders = repository.getEnabledReminders().first()
            reminders.forEach { reminder ->
                if (shouldNotify(reminder)) {
                    val typeName = reminder.type.name.replace("_", " ").lowercase()
                        .replaceFirstChar { it.uppercase() }
                    NotificationHelper.showServiceReminder(
                        context = applicationContext,
                        title = "Service Due: $typeName",
                        message = buildNotificationMessage(reminder),
                        notificationId = reminder.id.toInt(),
                    )
                }
            }
            return Result.success()
        } catch (e: Exception) {
            return Result.retry()
        }
    }

    private fun shouldNotify(reminder: ServiceReminder): Boolean {
        val now = System.currentTimeMillis()
        val lastCompleted = reminder.lastCompletedDate ?: 0L

        reminder.intervalDays?.let { days ->
            val intervalMs = days.toLong() * 24 * 60 * 60 * 1000
            if (now - lastCompleted >= intervalMs) return true
        }

        // km-based reminders require odometer data which we check separately
        return false
    }

    private fun buildNotificationMessage(reminder: ServiceReminder): String {
        val parts = mutableListOf<String>()
        reminder.intervalKm?.let { parts.add("Every ${it.toInt()} km") }
        reminder.intervalDays?.let { parts.add("Every $it days") }
        return if (parts.isEmpty()) "Time for maintenance!" else parts.joinToString(" / ")
    }
}
