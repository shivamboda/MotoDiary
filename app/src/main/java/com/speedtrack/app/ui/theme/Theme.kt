package com.speedtrack.app.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

private val SpeedTrackColorScheme = lightColorScheme(
    primary = GoldAccent,
    onPrimary = SurfaceWhite,
    primaryContainer = GoldAccentLight,
    onPrimaryContainer = Graphite,
    secondary = Graphite,
    onSecondary = SurfaceWhite,
    secondaryContainer = BorderLight,
    onSecondaryContainer = TextPrimary,
    tertiary = CategoryFuel,
    background = PearlWhite,
    onBackground = TextPrimary,
    surface = SurfaceWhite,
    onSurface = TextPrimary,
    surfaceVariant = PearlWhite,
    onSurfaceVariant = TextSecondary,
    outline = BorderLight,
    outlineVariant = BorderLight,
    error = ErrorRed,
    onError = SurfaceWhite,
)

private val SpeedTrackShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(16.dp),
    extraLarge = RoundedCornerShape(24.dp),
)

@Composable
fun SpeedTrackTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SpeedTrackColorScheme,
        typography = SpeedTrackTypography,
        shapes = SpeedTrackShapes,
        content = content,
    )
}
