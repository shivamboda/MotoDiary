package com.speedtrack.app.ui.components

import androidx.compose.animation.core.*
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer

@Composable
fun AnimatedCard(
    index: Int,
    modifier: Modifier = Modifier,
    baseDelayMs: Int = 60,
    content: @Composable () -> Unit,
) {
    var visible by remember { mutableStateOf(false) }

    val animatable = remember { Animatable(0f) }

    LaunchedEffect(Unit) {
        kotlinx.coroutines.delay((index * baseDelayMs).toLong())
        visible = true
        animatable.animateTo(
            targetValue = 1f,
            animationSpec = spring(
                dampingRatio = Spring.DampingRatioMediumBouncy,
                stiffness = Spring.StiffnessLow,
            ),
        )
    }

    Box(
        modifier = modifier.graphicsLayer {
            alpha = animatable.value
            translationY = (1f - animatable.value) * 60f
            scaleX = 0.8f + (0.2f * animatable.value)
            scaleY = 0.8f + (0.2f * animatable.value)
        }
    ) {
        content()
    }
}
