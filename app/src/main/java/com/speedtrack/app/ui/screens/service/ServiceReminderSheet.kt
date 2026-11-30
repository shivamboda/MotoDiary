package com.speedtrack.app.ui.screens.service

import androidx.compose.animation.core.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.speedtrack.app.data.model.ServiceReminder
import com.speedtrack.app.data.model.ServiceType
import com.speedtrack.app.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ServiceReminderSheet(
    editing: ServiceReminder?,
    onDismiss: () -> Unit,
    onSave: (ServiceType, Double?, Int?) -> Unit,
    onMarkDone: ((ServiceReminder) -> Unit)? = null,
) {
    var selectedType by remember(editing) { mutableStateOf(editing?.type ?: ServiceType.OIL_CHANGE) }
    var intervalKm by remember(editing) { mutableStateOf(editing?.intervalKm?.toInt()?.toString() ?: "") }
    var intervalDays by remember(editing) { mutableStateOf(editing?.intervalDays?.toString() ?: "") }
    var typeExpanded by remember { mutableStateOf(false) }
    var showCheckAnimation by remember { mutableStateOf(false) }

    val checkScale = remember { Animatable(0f) }
    LaunchedEffect(showCheckAnimation) {
        if (showCheckAnimation) {
            checkScale.animateTo(
                targetValue = 1f,
                animationSpec = spring(
                    dampingRatio = Spring.DampingRatioMediumBouncy,
                    stiffness = Spring.StiffnessMedium,
                ),
            )
            kotlinx.coroutines.delay(500)
            showCheckAnimation = false
            onDismiss()
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = SurfaceWhite,
    ) {
        if (showCheckAnimation) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(200.dp),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    Icons.Default.Check,
                    contentDescription = "Done",
                    modifier = Modifier
                        .size(80.dp)
                        .graphicsLayer {
                            scaleX = checkScale.value
                            scaleY = checkScale.value
                        },
                    tint = SuccessGreen,
                )
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 24.dp)
                    .padding(bottom = 32.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = if (editing != null) "Edit Reminder" else "Add Reminder",
                        style = MaterialTheme.typography.titleLarge,
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Close")
                    }
                }

                ExposedDropdownMenuBox(
                    expanded = typeExpanded,
                    onExpandedChange = { typeExpanded = it },
                ) {
                    OutlinedTextField(
                        value = selectedType.displayName(),
                        onValueChange = {},
                        readOnly = true,
                        label = { Text("Service Type") },
                        modifier = Modifier.fillMaxWidth().menuAnchor(),
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = typeExpanded) },
                    )
                    ExposedDropdownMenu(
                        expanded = typeExpanded,
                        onDismissRequest = { typeExpanded = false },
                    ) {
                        ServiceType.entries.forEach { type ->
                            DropdownMenuItem(
                                text = { Text(type.displayName()) },
                                onClick = {
                                    selectedType = type
                                    typeExpanded = false
                                },
                            )
                        }
                    }
                }

                OutlinedTextField(
                    value = intervalKm,
                    onValueChange = { intervalKm = it.filter { c -> c.isDigit() } },
                    label = { Text("Interval (km)") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    suffix = { Text("km") },
                )

                OutlinedTextField(
                    value = intervalDays,
                    onValueChange = { intervalDays = it.filter { c -> c.isDigit() } },
                    label = { Text("Interval (days)") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    suffix = { Text("days") },
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    if (editing != null && onMarkDone != null) {
                        OutlinedButton(
                            onClick = {
                                showCheckAnimation = true
                                onMarkDone(editing)
                            },
                            modifier = Modifier.weight(1f).height(52.dp),
                            shape = MaterialTheme.shapes.medium,
                        ) {
                            Text("Mark Done ✓")
                        }
                    }
                    Button(
                        onClick = {
                            val km = intervalKm.toDoubleOrNull()
                            val days = intervalDays.toIntOrNull()
                            onSave(selectedType, km, days)
                        },
                        modifier = Modifier.weight(1f).height(52.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = GoldAccent),
                        shape = MaterialTheme.shapes.medium,
                    ) {
                        Text("Save", color = SurfaceWhite)
                    }
                }
            }
        }
    }
}

fun ServiceType.displayName(): String = when (this) {
    ServiceType.OIL_CHANGE -> "Oil Change"
    ServiceType.CHAIN_LUBE -> "Chain Lube"
    ServiceType.TYRE_PRESSURE -> "Tyre Pressure"
    ServiceType.GENERAL_SERVICE -> "General Service"
    ServiceType.KEY_SWITCH -> "Key Switch"
}
