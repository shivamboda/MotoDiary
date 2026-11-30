package com.speedtrack.app.ui.screens.dashboard

import android.widget.Toast
import androidx.compose.animation.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.speedtrack.app.ui.components.*
import com.speedtrack.app.ui.theme.*
import com.speedtrack.app.util.CurrencyFormatter
import java.text.SimpleDateFormat
import java.util.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen(
    viewModel: DashboardViewModel,
    onNavigateToSettings: () -> Unit,
) {
    val uiState by viewModel.uiState.collectAsState()
    val context = LocalContext.current
    var showMenu by remember { mutableStateOf(false) }
    val dateFormat = remember { SimpleDateFormat("EEEE, dd MMMM", Locale.getDefault()) }
    val itemDateFormat = remember { SimpleDateFormat("dd MMM", Locale.getDefault()) }

    LaunchedEffect(uiState.exportSuccess) {
        uiState.exportSuccess?.let { path ->
            Toast.makeText(context, if (path.startsWith("Error")) path else "Report saved: $path", Toast.LENGTH_LONG).show()
            viewModel.clearExportMessage()
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { },
                actions = {
                    IconButton(onClick = onNavigateToSettings) {
                        Icon(Icons.Outlined.Settings, contentDescription = "Settings", tint = Graphite)
                    }
                    Box {
                        IconButton(onClick = { showMenu = true }) {
                            Icon(Icons.Default.MoreVert, contentDescription = "More options", tint = Graphite)
                        }
                        DropdownMenu(expanded = showMenu, onDismissRequest = { showMenu = false }) {
                            DropdownMenuItem(
                                text = { Text("Export Report") },
                                onClick = {
                                    showMenu = false
                                    viewModel.exportPdf(context)
                                },
                                leadingIcon = { Icon(Icons.Outlined.PictureAsPdf, contentDescription = null) },
                            )
                        }
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = PearlWhite),
            )
        },
        containerColor = PearlWhite,
    ) { padding ->
        if (uiState.isLoading) {
            Column(
                modifier = Modifier
                    .padding(padding)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                ShimmerCard(height = 40.dp)
                ShimmerCard(height = 100.dp)
                ShimmerCard(height = 200.dp)
                ShimmerCard(height = 60.dp)
                ShimmerCard(height = 60.dp)
            }
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(20.dp),
            ) {
                // Greeting
                item {
                    AnimatedCard(index = 0) {
                        Column {
                            Text(
                                text = "Hey Rider 👋",
                                style = MaterialTheme.typography.headlineSmall,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = dateFormat.format(Date()),
                                style = MaterialTheme.typography.bodySmall,
                                color = TextSecondary,
                            )
                        }
                    }
                }

                // Summary cards
                item {
                    AnimatedCard(index = 1) {
                        LazyRow(
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            item {
                                GoldBorderCard(
                                    title = "Total Spent",
                                    value = CurrencyFormatter.format(uiState.totalSpent),
                                )
                            }
                            item {
                                GoldBorderCard(
                                    title = "This Month",
                                    value = CurrencyFormatter.format(uiState.monthTotal),
                                )
                            }
                            item {
                                GoldBorderCard(
                                    title = "Fuel Cost",
                                    value = CurrencyFormatter.format(uiState.fuelTotal),
                                )
                            }
                            item {
                                GoldBorderCard(
                                    title = "Accessories",
                                    value = CurrencyFormatter.format(uiState.accessoriesTotal),
                                )
                            }
                        }
                    }
                }

                // Donut chart
                item {
                    AnimatedCard(index = 2) {
                        Card(
                            shape = RoundedCornerShape(12.dp),
                            colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                            elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
                        ) {
                            Column(modifier = Modifier.padding(20.dp)) {
                                Text(
                                    text = "Spend Breakdown",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.SemiBold,
                                )
                                Spacer(modifier = Modifier.height(16.dp))
                                DonutChart(
                                    segments = listOf(
                                        DonutSegment("Accessories", uiState.accessoriesTotal.toFloat(), CategoryAccessories),
                                        DonutSegment("Fuel", uiState.fuelTotal.toFloat(), CategoryFuel),
                                    ),
                                    modifier = Modifier.fillMaxWidth(),
                                )
                            }
                        }
                    }
                }

                // Recent Transactions
                item {
                    AnimatedCard(index = 3) {
                        Text(
                            text = "Recent Transactions",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }

                if (uiState.recentTransactions.isEmpty()) {
                    item {
                        EmptyState(
                            icon = Icons.Outlined.Receipt,
                            title = "No transactions yet",
                            subtitle = "Add accessories or fuel logs to see them here",
                        )
                    }
                } else {
                    itemsIndexed(uiState.recentTransactions) { index, transaction ->
                        AnimatedCard(index = 4 + index) {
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
                                                if (transaction.type == "fuel") CategoryFuel.copy(alpha = 0.12f)
                                                else GoldAccentLight,
                                                RoundedCornerShape(10.dp),
                                            ),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Icon(
                                            imageVector = if (transaction.type == "fuel") Icons.Outlined.LocalGasStation
                                            else Icons.Outlined.Build,
                                            contentDescription = null,
                                            modifier = Modifier.size(20.dp),
                                            tint = if (transaction.type == "fuel") CategoryFuel else GoldAccent,
                                        )
                                    }
                                    Spacer(modifier = Modifier.width(12.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = transaction.name,
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.Medium,
                                        )
                                        Text(
                                            text = itemDateFormat.format(Date(transaction.date)),
                                            style = MaterialTheme.typography.labelSmall,
                                            color = TextTertiary,
                                        )
                                    }
                                    Text(
                                        text = CurrencyFormatter.format(transaction.amount),
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        color = Graphite,
                                    )
                                }
                            }
                        }
                    }
                }

                // Service Reminders
                if (uiState.serviceReminders.isNotEmpty()) {
                    item {
                        AnimatedCard(index = 9) {
                            Text(
                                text = "Service Reminders",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                    }
                    itemsIndexed(uiState.serviceReminders) { index, reminder ->
                        AnimatedCard(index = 10 + index) {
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
                                    Icon(
                                        imageVector = Icons.Outlined.Build,
                                        contentDescription = null,
                                        tint = WarningAmber,
                                        modifier = Modifier.size(20.dp),
                                    )
                                    Spacer(modifier = Modifier.width(12.dp))
                                    Column {
                                        Text(
                                            text = reminder.type.name.replace("_", " ").lowercase()
                                                .replaceFirstChar { it.uppercase() },
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.Medium,
                                        )
                                        val interval = buildString {
                                            reminder.intervalKm?.let { append("Every ${it.toInt()} km") }
                                            reminder.intervalDays?.let {
                                                if (isNotEmpty()) append(" / ")
                                                append("Every $it days")
                                            }
                                        }
                                        if (interval.isNotEmpty()) {
                                            Text(
                                                text = interval,
                                                style = MaterialTheme.typography.labelSmall,
                                                color = TextSecondary,
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Bottom spacer for nav bar
                item { Spacer(modifier = Modifier.height(80.dp)) }
            }
        }
    }
}
