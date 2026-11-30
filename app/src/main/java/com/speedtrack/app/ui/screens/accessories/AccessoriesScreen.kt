package com.speedtrack.app.ui.screens.accessories

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.speedtrack.app.data.model.AccessoryCategory
import com.speedtrack.app.ui.components.*
import com.speedtrack.app.ui.theme.*
import com.speedtrack.app.util.CurrencyFormatter
import java.text.SimpleDateFormat
import java.util.*

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun AccessoriesScreen(viewModel: AccessoriesViewModel) {
    val uiState by viewModel.uiState.collectAsState()
    val snackbarHostState = remember { SnackbarHostState() }
    val dateFormat = remember { SimpleDateFormat("dd MMM yyyy", Locale.getDefault()) }
    val expandedCategories = remember { mutableStateMapOf<AccessoryCategory, Boolean>() }

    LaunchedEffect(Unit) {
        AccessoryCategory.entries.forEach { expandedCategories[it] = true }
    }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { viewModel.showAddForm() },
                containerColor = GoldAccent,
                contentColor = SurfaceWhite,
            ) {
                Icon(Icons.Default.Add, contentDescription = "Add accessory")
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
        } else if (uiState.accessories.isEmpty()) {
            EmptyState(
                icon = Icons.Outlined.ShoppingBag,
                title = "No accessories added",
                subtitle = "Tap + to add your first accessory for your Speed 400",
                modifier = Modifier.padding(padding),
            )
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                uiState.groupedAccessories.forEach { (category, items) ->
                    // Section header
                    item(key = "header_$category") {
                        val isExpanded = expandedCategories[category] ?: true
                        Card(
                            shape = RoundedCornerShape(10.dp),
                            colors = CardDefaults.cardColors(containerColor = GoldAccentLight),
                            onClick = { expandedCategories[category] = !isExpanded },
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = category.displayName(),
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.weight(1f),
                                )
                                Text(
                                    text = CurrencyFormatter.format(
                                        uiState.categoryTotals[category] ?: 0.0
                                    ),
                                    style = MaterialTheme.typography.labelLarge,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Graphite,
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Icon(
                                    imageVector = if (isExpanded) Icons.Outlined.ExpandLess
                                    else Icons.Outlined.ExpandMore,
                                    contentDescription = null,
                                    modifier = Modifier.size(20.dp),
                                    tint = Graphite,
                                )
                            }
                        }
                    }

                    // Items (collapsible)
                    if (expandedCategories[category] == true) {
                        itemsIndexed(
                            items = items,
                            key = { _, item -> item.id },
                        ) { index, accessory ->
                            AnimatedCard(index = index) {
                                val dismissState = rememberSwipeToDismissBoxState(
                                    confirmValueChange = { value ->
                                        if (value == SwipeToDismissBoxValue.EndToStart) {
                                            viewModel.deleteAccessory(accessory)
                                            true
                                        } else false
                                    }
                                )

                                LaunchedEffect(dismissState.currentValue) {
                                    if (dismissState.currentValue == SwipeToDismissBoxValue.EndToStart) {
                                        val result = snackbarHostState.showSnackbar(
                                            message = "${accessory.name} deleted",
                                            actionLabel = "Undo",
                                            duration = SnackbarDuration.Short,
                                        )
                                        if (result == SnackbarResult.ActionPerformed) {
                                            viewModel.undoDelete()
                                        }
                                    }
                                }

                                SwipeToDismissBox(
                                    state = dismissState,
                                    backgroundContent = {
                                        Box(
                                            modifier = Modifier
                                                .fillMaxSize()
                                                .background(ErrorRed, RoundedCornerShape(12.dp))
                                                .padding(end = 20.dp),
                                            contentAlignment = Alignment.CenterEnd,
                                        ) {
                                            Icon(
                                                Icons.Default.Delete,
                                                contentDescription = "Delete",
                                                tint = SurfaceWhite,
                                            )
                                        }
                                    },
                                    enableDismissFromStartToEnd = false,
                                ) {
                                    Card(
                                        shape = RoundedCornerShape(12.dp),
                                        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                                        elevation = CardDefaults.cardElevation(defaultElevation = 0.5.dp),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .combinedClickable(
                                                onClick = { },
                                                onLongClick = { viewModel.showEditForm(accessory) },
                                            ),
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
                                                    .background(GoldAccentLight, RoundedCornerShape(10.dp)),
                                                contentAlignment = Alignment.Center,
                                            ) {
                                                Icon(
                                                    imageVector = categoryIcon(accessory.category),
                                                    contentDescription = null,
                                                    modifier = Modifier.size(20.dp),
                                                    tint = GoldAccent,
                                                )
                                            }
                                            Spacer(modifier = Modifier.width(12.dp))
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = accessory.name,
                                                    style = MaterialTheme.typography.bodyMedium,
                                                    fontWeight = FontWeight.Medium,
                                                )
                                                Row(
                                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                ) {
                                                    CategoryChip(category = accessory.category.displayName())
                                                    Text(
                                                        text = dateFormat.format(Date(accessory.date)),
                                                        style = MaterialTheme.typography.labelSmall,
                                                        color = TextTertiary,
                                                    )
                                                }
                                            }
                                            Text(
                                                text = CurrencyFormatter.format(accessory.amount),
                                                style = MaterialTheme.typography.bodyMedium,
                                                fontWeight = FontWeight.SemiBold,
                                                color = Graphite,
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

    // Bottom sheet form
    if (uiState.showForm) {
        AccessoryFormSheet(
            editing = uiState.editingAccessory,
            onDismiss = { viewModel.hideForm() },
            onSave = { name, amount, category, date, photoUri ->
                viewModel.saveAccessory(name, amount, category, date, photoUri)
            },
        )
    }
}

private fun categoryIcon(category: AccessoryCategory) = when (category) {
    AccessoryCategory.PROTECTION -> Icons.Outlined.Shield
    AccessoryCategory.LIGHTING -> Icons.Outlined.FlashlightOn
    AccessoryCategory.TYRES -> Icons.Outlined.TireRepair
    AccessoryCategory.AESTHETICS -> Icons.Outlined.AutoAwesome
    AccessoryCategory.ELECTRONICS -> Icons.Outlined.ElectricalServices
    AccessoryCategory.MISCELLANEOUS -> Icons.Outlined.Category
}
