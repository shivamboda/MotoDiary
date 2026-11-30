package com.speedtrack.app.ui.screens.fuel

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.speedtrack.app.ui.components.*
import com.speedtrack.app.ui.theme.*
import com.speedtrack.app.util.CurrencyFormatter
import java.text.SimpleDateFormat
import java.util.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FuelLogScreen(
    viewModel: FuelLogViewModel,
    onNavigateToScanner: () -> Unit,
) {
    val uiState by viewModel.uiState.collectAsState()
    var selectedTab by remember { mutableIntStateOf(0) }
    val dateFormat = remember { SimpleDateFormat("dd MMM", Locale.getDefault()) }
    val fullDateFormat = remember { SimpleDateFormat("dd MMM yyyy", Locale.getDefault()) }

    Scaffold(
        floatingActionButton = {
            FloatingActionButton(
                onClick = { viewModel.showManualEntry() },
                containerColor = GoldAccent,
                contentColor = SurfaceWhite,
            ) {
                Icon(Icons.Default.Add, contentDescription = "Add fuel log")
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
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                // Mode toggle
                item {
                    AnimatedCard(index = 0) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            FilterChip(
                                selected = selectedTab == 0,
                                onClick = { selectedTab = 0 },
                                label = { Text("Manual Entry") },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = GoldAccent,
                                    selectedLabelColor = SurfaceWhite,
                                ),
                            )
                            FilterChip(
                                selected = selectedTab == 1,
                                onClick = {
                                    selectedTab = 1
                                    onNavigateToScanner()
                                },
                                label = { Text("📷 Scan Receipt") },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = GoldAccent,
                                    selectedLabelColor = SurfaceWhite,
                                ),
                            )
                        }
                    }
                }

                // Line chart
                if (uiState.fuelLogsAscending.size >= 2) {
                    item {
                        AnimatedCard(index = 1) {
                            Card(
                                shape = RoundedCornerShape(12.dp),
                                colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                                elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
                            ) {
                                Column(modifier = Modifier.padding(16.dp)) {
                                    Text(
                                        text = "Cost per Litre Trend",
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                    Spacer(modifier = Modifier.height(12.dp))
                                    LineChart(
                                        points = uiState.fuelLogsAscending.map { log ->
                                            LineChartPoint(
                                                label = dateFormat.format(Date(log.date)),
                                                value = log.costPerLitre.toFloat(),
                                            )
                                        },
                                        modifier = Modifier.fillMaxWidth(),
                                    )
                                }
                            }
                        }
                    }
                }

                // Fuel log list header
                item {
                    AnimatedCard(index = 2) {
                        Text(
                            text = "Fuel History",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }

                if (uiState.fuelLogs.isEmpty()) {
                    item {
                        EmptyState(
                            icon = Icons.Outlined.LocalGasStation,
                            title = "No fuel logs yet",
                            subtitle = "Tap + to add your first fuel entry or scan a receipt",
                        )
                    }
                } else {
                    itemsIndexed(uiState.fuelLogs) { index, log ->
                        AnimatedCard(index = 3 + index) {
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
                                    // Timeline dot
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .background(
                                                CategoryFuel.copy(alpha = 0.12f),
                                                RoundedCornerShape(10.dp),
                                            ),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Icon(
                                            imageVector = Icons.Outlined.LocalGasStation,
                                            contentDescription = null,
                                            modifier = Modifier.size(20.dp),
                                            tint = CategoryFuel,
                                        )
                                    }
                                    Spacer(modifier = Modifier.width(12.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = log.stationName.ifEmpty { "Fuel Fill-up" },
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.Medium,
                                        )
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            Text(
                                                text = "${log.litres}L",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = TextSecondary,
                                            )
                                            Text("•", style = MaterialTheme.typography.labelSmall, color = TextTertiary)
                                            Text(
                                                text = fullDateFormat.format(Date(log.date)),
                                                style = MaterialTheme.typography.labelSmall,
                                                color = TextTertiary,
                                            )
                                        }
                                    }
                                    Column(horizontalAlignment = Alignment.End) {
                                        Text(
                                            text = CurrencyFormatter.format(log.totalAmount),
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            color = Graphite,
                                        )
                                        log.efficiency?.let { eff ->
                                            Text(
                                                text = "${String.format(Locale.US, "%.1f", eff)} km/L",
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.Medium,
                                                color = GoldAccent,
                                                modifier = Modifier
                                                    .background(GoldAccentLight, RoundedCornerShape(4.dp))
                                                    .padding(horizontal = 6.dp, vertical = 2.dp),
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                item { Spacer(modifier = Modifier.height(80.dp)) }
            }
        }
    }

    // Manual entry sheet
    if (uiState.showManualEntry) {
        ManualFuelEntrySheet(
            onDismiss = { viewModel.hideManualEntry() },
            onSave = { date, litres, amount, odometer, station ->
                viewModel.saveFuelLog(date, litres, amount, odometer, station)
            },
        )
    }
}
