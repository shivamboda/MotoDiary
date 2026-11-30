package com.speedtrack.app.worker

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.speedtrack.app.util.NotificationHelper

/**
 * Periodic WorkManager worker that fires a key-switch reminder notification.
 *
 * Scheduled to run approximately once per month (every ~30 days) with an initial
 * delay aligned to the 1st of the next month at 09:00 AM local time.
 * The immobilizer in the bike requires regular key rotation to prevent
 * transponder issues.
 */
class KeySwitchReminderWorker(
    context: Context,
    params: WorkerParameters,
) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        return try {
            val prefs = applicationContext.getSharedPreferences("speedtrack_prefs", Context.MODE_PRIVATE)
            val currentMonth = java.text.SimpleDateFormat("yyyy-MM", java.util.Locale.US).format(java.util.Date())
            val lastMonth = prefs.getString("last_key_switch_month", null)
            if (lastMonth != currentMonth) {
                NotificationHelper.showKeySwitchReminder(applicationContext)
                prefs.edit().putString("last_key_switch_month", currentMonth).apply()
            }
            Result.success()
        } catch (e: Exception) {
            Result.retry()
        }
    }
}
