package com.speedtrack.app.ui.components

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.speedtrack.app.ui.theme.*

data class LineChartPoint(
    val label: String,
    val value: Float,
)

@Composable
fun LineChart(
    points: List<LineChartPoint>,
    modifier: Modifier = Modifier,
    lineColor: Color = GoldAccent,
    fillColor: Color = GoldAccentLight,
    yAxisLabel: String = "₹/L",
) {
    if (points.size < 2) return

    val animatedProgress = remember { Animatable(0f) }
    LaunchedEffect(points) {
        animatedProgress.snapTo(0f)
        animatedProgress.animateTo(
            targetValue = 1f,
            animationSpec = tween(durationMillis = 800, easing = FastOutSlowInEasing),
        )
    }

    val maxVal = points.maxOf { it.value }
    val minVal = points.minOf { it.value }
    val range = if (maxVal == minVal) 1f else maxVal - minVal

    Column(modifier = modifier) {
        Text(
            text = yAxisLabel,
            style = MaterialTheme.typography.labelSmall,
            color = TextSecondary,
        )
        Spacer(modifier = Modifier.height(4.dp))
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(140.dp)
        ) {
            val width = size.width
            val height = size.height
            val padding = 16f
            val chartWidth = width - padding * 2
            val chartHeight = height - padding * 2

            val stepX = chartWidth / (points.size - 1).coerceAtLeast(1)

            // Draw grid lines
            for (i in 0..3) {
                val y = padding + (chartHeight * i / 3f)
                drawLine(
                    color = BorderLight,
                    start = Offset(padding, y),
                    end = Offset(width - padding, y),
                    strokeWidth = 1f,
                )
            }

            // Build path
            val path = Path()
            val fillPath = Path()
            val visibleCount = (points.size * animatedProgress.value).toInt().coerceAtLeast(2)

            points.take(visibleCount).forEachIndexed { index, point ->
                val x = padding + index * stepX
                val normalizedY = (point.value - minVal) / range
                val y = padding + chartHeight * (1f - normalizedY)

                if (index == 0) {
                    path.moveTo(x, y)
                    fillPath.moveTo(x, height - padding)
                    fillPath.lineTo(x, y)
                } else {
                    path.lineTo(x, y)
                    fillPath.lineTo(x, y)
                }

                // Draw dot
                drawCircle(
                    color = lineColor,
                    radius = 4f,
                    center = Offset(x, y),
                )
            }

            // Draw line
            drawPath(
                path = path,
                color = lineColor,
                style = Stroke(width = 3f, cap = StrokeCap.Round, join = StrokeJoin.Round),
            )

            // Fill area
            val lastIndex = (visibleCount - 1).coerceAtLeast(0)
            val lastX = padding + lastIndex * stepX
            fillPath.lineTo(lastX, height - padding)
            fillPath.close()
            drawPath(
                path = fillPath,
                color = fillColor.copy(alpha = 0.3f),
            )
        }

        // X-axis labels
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            val labelCount = points.size.coerceAtMost(6)
            val step = (points.size / labelCount).coerceAtLeast(1)
            for (i in points.indices step step) {
                Text(
                    text = points[i].label,
                    style = MaterialTheme.typography.labelSmall,
                    color = TextTertiary,
                )
            }
        }
    }
}
