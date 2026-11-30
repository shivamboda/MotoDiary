package com.speedtrack.app.util

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import com.speedtrack.app.MainActivity
import com.speedtrack.app.R
import com.speedtrack.app.SpeedTrackApplication

object NotificationHelper {
    fun showServiceReminder(
        context: Context,
        title: String,
        message: String,
        notificationId: Int = System.currentTimeMillis().toInt(),
    ) {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
        }
        val pendingIntent = PendingIntent.getActivity(
            context, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val notification = NotificationCompat.Builder(context, SpeedTrackApplication.CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle(title)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .build()

        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.notify(notificationId, notification)
    }

    /** Dedicated notification for chain lube reminders. */
    fun showChainLubeReminder(
        context: Context,
        milestoneKm: Int,
    ) {
        showServiceReminder(
            context = context,
            title = "\uD83D\uDD17 Chain Lube Due",
            message = "Your odometer crossed $milestoneKm km — time to lube the chain! A clean, lubed chain improves performance and extends sprocket life.",
            notificationId = CHAIN_LUBE_NOTIFICATION_ID,
        )
    }

    /** Dedicated notification for monthly key switch reminders. */
    fun showKeySwitchReminder(context: Context) {
        showServiceReminder(
            context = context,
            title = "\uD83D\uDD11 Switch Your Key",
            message = "Monthly reminder: switch to your other key to keep the immobilizer healthy. Regular key rotation prevents transponder issues.",
            notificationId = KEY_SWITCH_NOTIFICATION_ID,
        )
    }

    // Stable notification IDs to avoid duplicates
    private const val CHAIN_LUBE_NOTIFICATION_ID = 9001
    private const val KEY_SWITCH_NOTIFICATION_ID = 9002
}

