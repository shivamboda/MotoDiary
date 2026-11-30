package com.speedtrack.app.ui.screens.rides

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.outlined.DirectionsBike
import androidx.compose.material.icons.outlined.Route
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.speedtrack.app.ui.components.*
import com.speedtrack.app.ui.theme.*
import java.text.SimpleDateFormat
import java.util.*

@Composable
fun RideLogScreen(viewModel: RideLogViewModel) {
    val uiState by viewModel.uiState.collectAsState()
    val dateFormat = remember { SimpleDateFormat("dd MMM yyyy", Locale.getDefault()) }

    Scaffold(
        floatingActionButton = {
            FloatingActionButton(
                onClick = { viewModel.showForm() },
                containerColor = GoldAccent,
                contentColor = SurfaceWhite,
            ) {
                Icon(Icons.Default.Add, contentDescription = "Add ride")
            }
        },
        containerColor = PearlWhite,
    ) { padding ->
        if (uiState.isLoading) {
            Column(
                modifier = Modifier.padding(padding).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                repeat(4) { ShimmerCard(height = 70.dp) }
            }
        } else if (uiState.rides.isEmpty()) {
            EmptyState(
                icon = Icons.Outlined.Route,
                title = "No rides logged",
                subtitle = "Tap + to log your first ride on the Speed 400",
                modifier = Modifier.padding(padding),
            )
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                item {
                    Text(
                        text = "Ride History",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                    )
                }

                itemsIndexed(uiState.rides) { index, ride ->
                    AnimatedCard(index = index) {
                        Card(
                            shape = RoundedCornerShape(12.dp),
                            colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                            elevation = CardDefaults.cardElevation(defaultElevation = 0.5.dp),
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .background(
                                            CategoryService.copy(alpha = 0.12f),
                                            RoundedCornerShape(10.dp),
                                        ),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(
                                        imageVector = Icons.Outlined.DirectionsBike,
                                        contentDescription = null,
                                        modifier = Modifier.size(20.dp),
                                        tint = CategoryService,
                                    )
                                }
                                Spacer(modifier = Modifier.width(12.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = dateFormat.format(Date(ride.date)),
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.Medium,
                                    )
                                    Text(
                                        text = "${ride.startKm.toInt()} → ${ride.endKm.toInt()} km",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = TextSecondary,
                                    )
                                    if (ride.notes.isNotEmpty()) {
                                        Text(
                                            text = ride.notes,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = TextTertiary,
                                            maxLines = 1,
                                        )
                                    }
                                }
                                Text(
                                    text = "${String.format(Locale.US, "%.0f", ride.distance)} km",
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.SemiBold,
                                    color = GoldAccent,
                                    modifier = Modifier
                                        .background(GoldAccentLight, RoundedCornerShape(6.dp))
                                        .padding(horizontal = 10.dp, vertical = 4.dp),
                                )
                            }
                        }
                    }
                }

                item { Spacer(modifier = Modifier.height(80.dp)) }
            }
        }
    }

    if (uiState.showForm) {
        RideLogSheet(
            onDismiss = { viewModel.hideForm() },
            onSave = { date, start, end, notes ->
                viewModel.saveRide(date, start, end, notes)
            },
        )
    }
}
