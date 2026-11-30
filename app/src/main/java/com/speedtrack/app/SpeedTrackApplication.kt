package com.speedtrack.app

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.speedtrack.app.di.AppContainer
import com.speedtrack.app.worker.KeySwitchReminderWorker
import java.util.Calendar
import java.util.concurrent.TimeUnit

class SpeedTrackApplication : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
        createNotificationChannel()
        scheduleKeySwitchReminder()
    }

    private fun createNotificationChannel() {
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Service Reminders",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Reminders for motorcycle service schedules"
        }
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(channel)
    }

    /**
     * Schedules a periodic worker that fires approximately every 30 days.
     * The initial delay is calculated so the first notification arrives on the
     * 1st of the next month at 09:00 AM local time.
     */
    private fun scheduleKeySwitchReminder() {
        val now = Calendar.getInstance()
        val firstOfNextMonth = Calendar.getInstance().apply {
            add(Calendar.MONTH, 1)
            set(Calendar.DAY_OF_MONTH, 1)
            set(Calendar.HOUR_OF_DAY, 9)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val initialDelayMs = firstOfNextMonth.timeInMillis - now.timeInMillis

        val request = PeriodicWorkRequestBuilder<KeySwitchReminderWorker>(
            30, TimeUnit.DAYS,
        ).setInitialDelay(initialDelayMs, TimeUnit.MILLISECONDS)
            .build()

        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            KEY_SWITCH_WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            request,
        )
    }

    companion object {
        const val CHANNEL_ID = "service_reminders"
        private const val KEY_SWITCH_WORK_NAME = "key_switch_monthly_reminder"
    }
}

