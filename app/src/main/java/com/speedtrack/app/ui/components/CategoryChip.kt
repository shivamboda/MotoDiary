package com.speedtrack.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.speedtrack.app.data.model.AccessoryCategory
import com.speedtrack.app.ui.theme.*

@Composable
fun CategoryChip(
    category: String,
    modifier: Modifier = Modifier,
    backgroundColor: Color = GoldAccentLight,
    textColor: Color = Graphite,
) {
    Text(
        text = category,
        style = MaterialTheme.typography.labelSmall,
        fontWeight = FontWeight.Medium,
        color = textColor,
        modifier = modifier
            .background(backgroundColor, RoundedCornerShape(6.dp))
            .padding(horizontal = 8.dp, vertical = 3.dp),
    )
}

fun AccessoryCategory.displayName(): String = when (this) {
    AccessoryCategory.PROTECTION -> "Protection"
    AccessoryCategory.LIGHTING -> "Lighting"
    AccessoryCategory.TYRES -> "Tyres"
    AccessoryCategory.AESTHETICS -> "Aesthetics"
    AccessoryCategory.ELECTRONICS -> "Electronics"
    AccessoryCategory.MISCELLANEOUS -> "Miscellaneous"
}
