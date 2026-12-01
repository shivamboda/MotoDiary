package com.speedtrack.app.ui.screens.splash

import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.speedtrack.app.R
import com.speedtrack.app.ui.theme.*
import kotlinx.coroutines.delay

@Composable
fun SplashScreen(onNavigateToDashboard: () -> Unit) {
    val fadeIn = remember { Animatable(0f) }
    val shimmerTransition = rememberInfiniteTransition(label = "splashShimmer")
    val shimmerOffset by shimmerTransition.animateFloat(
        initialValue = -500f,
        targetValue = 1500f,
        animationSpec = infiniteRepeatable(
            animation = tween(1500, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "splashShimmerOffset",
    )

    LaunchedEffect(Unit) {
        fadeIn.animateTo(
            targetValue = 1f,
            animationSpec = tween(durationMillis = 800, easing = FastOutSlowInEasing),
        )
        delay(1200)
        onNavigateToDashboard()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.linearGradient(
                    colors = listOf(
                        PearlWhite,
                        ShimmerHighlight,
                        PearlWhite,
                    ),
                    start = Offset(shimmerOffset, 0f),
                    end = Offset(shimmerOffset + 400f, 0f),
                )
            ),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.graphicsLayer {
                alpha = fadeIn.value
                scaleX = 0.9f + (0.1f * fadeIn.value)
                scaleY = 0.9f + (0.1f * fadeIn.value)
            },
        ) {
            Icon(
                painter = painterResource(R.drawable.ic_bike_silhouette),
                contentDescription = "Moto Diary",
                modifier = Modifier.size(120.dp),
                tint = Graphite,
            )
            Spacer(modifier = Modifier.height(20.dp))
            Text(
                text = "Moto Diary",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.SemiBold,
                color = Graphite,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Triumph Speed 400",
                style = MaterialTheme.typography.bodySmall,
                color = GoldAccent,
            )
        }
    }
}
