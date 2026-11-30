package com.speedtrack.app.ui.screens.fuel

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
fun ManualFuelEntrySheet(
    onDismiss: () -> Unit,
    onSave: (Long, Double, Double, Double, String) -> Unit,
) {
    var litres by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    var odometer by remember { mutableStateOf("") }
    var station by remember { mutableStateOf("") }
    val dateMillis = remember { System.currentTimeMillis() }
    val dateFormat = remember { SimpleDateFormat("dd MMM yyyy", Locale.getDefault()) }

    val costPerLitre = remember(litres, amount) {
        val l = litres.toDoubleOrNull() ?: 0.0
        val a = amount.toDoubleOrNull() ?: 0.0
        if (l > 0) a / l else 0.0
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
                Text("Add Fuel Log", style = MaterialTheme.typography.titleLarge)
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
                value = litres,
                onValueChange = { litres = it.filter { c -> c.isDigit() || c == '.' } },
                label = { Text("Litres Filled") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                suffix = { Text("L") },
            )

            OutlinedTextField(
                value = amount,
                onValueChange = { amount = it.filter { c -> c.isDigit() || c == '.' } },
                label = { Text("Total Amount") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                prefix = { Text("₹ ") },
            )

            if (costPerLitre > 0) {
                Text(
                    text = "Cost per litre: ₹${String.format(Locale.US, "%.2f", costPerLitre)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = GoldAccent,
                )
            }

            OutlinedTextField(
                value = odometer,
                onValueChange = { odometer = it.filter { c -> c.isDigit() || c == '.' } },
                label = { Text("Odometer Reading") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                suffix = { Text("km") },
            )

            OutlinedTextField(
                value = station,
                onValueChange = { station = it },
                label = { Text("Petrol Station Name") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )

            Button(
                onClick = {
                    val l = litres.toDoubleOrNull() ?: return@Button
                    val a = amount.toDoubleOrNull() ?: return@Button
                    val o = odometer.toDoubleOrNull() ?: 0.0
                    onSave(dateMillis, l, a, o, station)
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                colors = ButtonDefaults.buttonColors(containerColor = GoldAccent),
                shape = MaterialTheme.shapes.medium,
                enabled = litres.isNotBlank() && amount.isNotBlank(),
            ) {
                Text("Save", style = MaterialTheme.typography.labelLarge, color = SurfaceWhite)
            }
        }
    }
}
