package com.speedtrack.app.util

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.*

/**
 * Composable that requests POST_NOTIFICATIONS permission on Android 13+ (API 33+).
 * Should be called from MainActivity on first launch.
 */
@Composable
fun RequestNotificationPermission() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        var hasRequested by remember { mutableStateOf(false) }
        val launcher = rememberLauncherForActivityResult(
            contract = ActivityResultContracts.RequestPermission()
        ) { /* Result handled — user either grants or denies */ }

        LaunchedEffect(Unit) {
            if (!hasRequested) {
                hasRequested = true
                launcher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }
}
