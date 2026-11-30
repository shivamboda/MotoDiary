package com.speedtrack.app.ui.screens.fuel

import android.Manifest
import android.content.pm.PackageManager
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.speedtrack.app.ui.theme.*
import java.util.Locale
import java.util.concurrent.Executors

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReceiptScannerScreen(
    scannedAmount: String,
    scannedStation: String,
    onDataExtracted: (amount: String, date: String, station: String) -> Unit,
    onSave: (Long, Double, Double, Double, String) -> Unit,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var hasPermission by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
    }
    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted -> hasPermission = granted }

    LaunchedEffect(Unit) {
        if (!hasPermission) {
            permissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    var isScanning by remember { mutableStateOf(true) }
    var extractedAmount by remember(scannedAmount) { mutableStateOf(scannedAmount) }
    var extractedStation by remember(scannedStation) { mutableStateOf(scannedStation) }
    var litres by remember { mutableStateOf("") }
    var odometer by remember { mutableStateOf("") }

    // Animated scanning frame
    val infiniteTransition = rememberInfiniteTransition(label = "scanFrame")
    val animatedOffset by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(1500, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "scanOffset",
    )

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Scan Receipt") },
                navigationIcon = {
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Close")
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Graphite),
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
        ) {
            if (isScanning && hasPermission) {
                // Camera preview with scanning frame overlay
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(300.dp),
                ) {
                    AndroidView(
                        factory = { ctx ->
                            val previewView = PreviewView(ctx)
                            val cameraProviderFuture = ProcessCameraProvider.getInstance(ctx)
                            cameraProviderFuture.addListener({
                                try {
                                    val cameraProvider = cameraProviderFuture.get()
                                    val preview = Preview.Builder().build().also {
                                        it.surfaceProvider = previewView.surfaceProvider
                                    }
                                    val imageAnalysis = ImageAnalysis.Builder()
                                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                                        .build()
                                        .also { analysis ->
                                            analysis.setAnalyzer(Executors.newSingleThreadExecutor()) { imageProxy ->
                                                @androidx.camera.core.ExperimentalGetImage
                                                val mediaImage = imageProxy.image
                                                if (mediaImage != null) {
                                                    val image = InputImage.fromMediaImage(
                                                        mediaImage,
                                                        imageProxy.imageInfo.rotationDegrees
                                                    )
                                                    val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
                                                    recognizer.process(image)
                                                        .addOnSuccessListener { visionText ->
                                                            val text = visionText.text
                                                            val amount = extractAmount(text)
                                                            val station = extractStation(text)
                                                            val date = extractDate(text)
                                                            if (amount.isNotEmpty()) {
                                                                onDataExtracted(amount, date, station)
                                                                isScanning = false
                                                            }
                                                        }
                                                        .addOnCompleteListener { imageProxy.close() }
                                                } else {
                                                    imageProxy.close()
                                                }
                                            }
                                        }

                                    cameraProvider.unbindAll()
                                    cameraProvider.bindToLifecycle(
                                        lifecycleOwner,
                                        CameraSelector.DEFAULT_BACK_CAMERA,
                                        preview,
                                        imageAnalysis,
                                    )
                                } catch (e: Exception) {
                                    Log.e("ReceiptScanner", "Camera setup failed", e)
                                }
                            }, ContextCompat.getMainExecutor(ctx))
                            previewView
                        },
                        modifier = Modifier.fillMaxSize(),
                    )

                    // Scanning frame overlay
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val frameWidth = size.width * 0.75f
                        val frameHeight = size.height * 0.6f
                        val left = (size.width - frameWidth) / 2
                        val top = (size.height - frameHeight) / 2

                        // Semi-transparent overlay
                        drawRect(color = Color.Black.copy(alpha = 0.4f))
                        drawRoundRect(
                            color = Color.Transparent,
                            topLeft = Offset(left, top),
                            size = Size(frameWidth, frameHeight),
                            cornerRadius = CornerRadius(12f),
                        )

                        // Animated corner brackets
                        val bracketLen = 30f
                        val cornerColor = GoldAccent
                        val strokeW = 3f

                        // Top-left
                        drawLine(cornerColor, Offset(left, top), Offset(left + bracketLen, top), strokeW)
                        drawLine(cornerColor, Offset(left, top), Offset(left, top + bracketLen), strokeW)
                        // Top-right
                        drawLine(cornerColor, Offset(left + frameWidth, top), Offset(left + frameWidth - bracketLen, top), strokeW)
                        drawLine(cornerColor, Offset(left + frameWidth, top), Offset(left + frameWidth, top + bracketLen), strokeW)
                        // Bottom-left
                        drawLine(cornerColor, Offset(left, top + frameHeight), Offset(left + bracketLen, top + frameHeight), strokeW)
                        drawLine(cornerColor, Offset(left, top + frameHeight), Offset(left, top + frameHeight - bracketLen), strokeW)
                        // Bottom-right
                        drawLine(cornerColor, Offset(left + frameWidth, top + frameHeight), Offset(left + frameWidth - bracketLen, top + frameHeight), strokeW)
                        drawLine(cornerColor, Offset(left + frameWidth, top + frameHeight), Offset(left + frameWidth, top + frameHeight - bracketLen), strokeW)

                        // Scanning line
                        val lineY = top + frameHeight * animatedOffset
                        drawLine(
                            color = GoldAccent.copy(alpha = 0.6f),
                            start = Offset(left + 10, lineY),
                            end = Offset(left + frameWidth - 10, lineY),
                            strokeWidth = 2f,
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 8f)),
                        )
                    }
                }
            } else if (!hasPermission) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(200.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(Icons.Default.CameraAlt, contentDescription = null, modifier = Modifier.size(48.dp), tint = TextTertiary)
                        Spacer(modifier = Modifier.height(8.dp))
                        Text("Camera permission required", style = MaterialTheme.typography.bodyMedium)
                        TextButton(onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) }) {
                            Text("Grant Permission")
                        }
                    }
                }
            }

            // Extracted data fields
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                if (!isScanning) {
                    Text("Review extracted data:", style = MaterialTheme.typography.titleSmall)
                }

                OutlinedTextField(
                    value = extractedAmount,
                    onValueChange = { extractedAmount = it },
                    label = { Text("Total Amount (₹)") },
                    modifier = Modifier.fillMaxWidth(),
                    prefix = { Text("₹ ") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                )

                OutlinedTextField(
                    value = litres,
                    onValueChange = { litres = it },
                    label = { Text("Litres Filled") },
                    modifier = Modifier.fillMaxWidth(),
                    suffix = { Text("L") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                )

                OutlinedTextField(
                    value = odometer,
                    onValueChange = { odometer = it },
                    label = { Text("Odometer (km)") },
                    modifier = Modifier.fillMaxWidth(),
                    suffix = { Text("km") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                )

                OutlinedTextField(
                    value = extractedStation,
                    onValueChange = { extractedStation = it },
                    label = { Text("Station Name") },
                    modifier = Modifier.fillMaxWidth(),
                )

                Spacer(modifier = Modifier.height(8.dp))

                Button(
                    onClick = {
                        val amt = extractedAmount.toDoubleOrNull() ?: return@Button
                        val l = litres.toDoubleOrNull() ?: 0.0
                        val o = odometer.toDoubleOrNull() ?: 0.0
                        onSave(System.currentTimeMillis(), l, amt, o, extractedStation)
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = GoldAccent),
                    shape = MaterialTheme.shapes.medium,
                    enabled = extractedAmount.isNotBlank(),
                ) {
                    Text("Confirm & Save", style = MaterialTheme.typography.labelLarge, color = SurfaceWhite)
                }
            }
        }
    }
}

// OCR text parsing helpers
private fun extractAmount(text: String): String {
    val patterns = listOf(
        Regex("""(?:Total|Amount|TOTAL|AMOUNT|Grand Total)[:\s]*₹?\s*([0-9,]+\.?\d*)""", RegexOption.IGNORE_CASE),
        Regex("""₹\s*([0-9,]+\.?\d*)"""),
        Regex("""Rs\.?\s*([0-9,]+\.?\d*)""", RegexOption.IGNORE_CASE),
    )
    for (pattern in patterns) {
        val match = pattern.find(text)
        if (match != null) {
            return match.groupValues[1].replace(",", "")
        }
    }
    return ""
}

private fun extractDate(text: String): String {
    val patterns = listOf(
        Regex("""(\d{2}[/\-]\d{2}[/\-]\d{4})"""),
        Regex("""(\d{2}[/\-]\d{2}[/\-]\d{2})"""),
    )
    for (pattern in patterns) {
        val match = pattern.find(text)
        if (match != null) return match.groupValues[1]
    }
    return ""
}

private fun extractStation(text: String): String {
    val lines = text.split("\n").filter { it.length > 5 }
    val patterns = listOf(
        Regex("""(?:petrol|petroleum|fuel|station|HP|BPCL|IOCL|Indian Oil|Bharat|Shell)""", RegexOption.IGNORE_CASE),
    )
    for (line in lines) {
        for (pattern in patterns) {
            if (pattern.containsMatchIn(line)) {
                return line.trim().take(50)
            }
        }
    }
    return lines.firstOrNull()?.trim()?.take(40) ?: ""
}
