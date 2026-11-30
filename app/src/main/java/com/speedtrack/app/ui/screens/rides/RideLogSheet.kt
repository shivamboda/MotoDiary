package com.speedtrack.app.ui.screens.rides

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.speedtrack.app.ui.theme.*
import java.text.SimpleDateFormat
import java.util.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RideLogSheet(
    onDismiss: () -> Unit,
    onSave: (Long, Double, Double, String) -> Unit,
) {
    var startKm by remember { mutableStateOf("") }
    var endKm by remember { mutableStateOf("") }
    var notes by remember { mutableStateOf("") }
    val dateMillis = remember { System.currentTimeMillis() }
    val dateFormat = remember { SimpleDateFormat("dd MMM yyyy", Locale.getDefault()) }

    val distance = remember(startKm, endKm) {
        val s = startKm.toDoubleOrNull() ?: 0.0
        val e = endKm.toDoubleOrNull() ?: 0.0
        (e - s).coerceAtLeast(0.0)
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = SurfaceWhite,
    ) {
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
                Text("Add Ride", style = MaterialTheme.typography.titleLarge)
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Default.Close, contentDescription = "Close")
                }
            }

            OutlinedTextField(
                value = dateFormat.format(Date(dateMillis)),
                onValueChange = {},
                readOnly = true,
                label = { Text("Date") },
                modifier = Modifier.fillMaxWidth(),
            )

            OutlinedTextField(
                value = startKm,
                onValueChange = { startKm = it.filter { c -> c.isDigit() || c == '.' } },
                label = { Text("Start km") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                suffix = { Text("km") },
            )

            OutlinedTextField(
                value = endKm,
                onValueChange = { endKm = it.filter { c -> c.isDigit() || c == '.' } },
                label = { Text("End km") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                suffix = { Text("km") },
            )

            if (distance > 0) {
                Text(
                    text = "Distance: ${String.format(Locale.US, "%.1f", distance)} km",
                    style = MaterialTheme.typography.bodySmall,
                    color = GoldAccent,
                )
            }

            OutlinedTextField(
                value = notes,
                onValueChange = { notes = it },
                label = { Text("Notes (optional)") },
                modifier = Modifier.fillMaxWidth(),
                maxLines = 3,
            )

            Button(
                onClick = {
                    val s = startKm.toDoubleOrNull() ?: return@Button
                    val e = endKm.toDoubleOrNull() ?: return@Button
                    onSave(dateMillis, s, e, notes)
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                colors = ButtonDefaults.buttonColors(containerColor = GoldAccent),
                shape = MaterialTheme.shapes.medium,
                enabled = startKm.isNotBlank() && endKm.isNotBlank(),
            ) {
                Text("Save", style = MaterialTheme.typography.labelLarge, color = SurfaceWhite)
            }
        }
    }
}
