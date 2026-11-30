package com.speedtrack.app.util

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.os.Environment
import com.speedtrack.app.data.model.Accessory
import com.speedtrack.app.data.model.FuelLog
import com.speedtrack.app.data.model.Ride
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class PdfExporter(private val context: Context) {

    private val dateFormat = SimpleDateFormat("dd MMM yyyy", Locale.getDefault())
    private val pageWidth = 595 // A4
    private val pageHeight = 842

    data class ReportData(
        val totalSpent: Double,
        val fuelTotal: Double,
        val accessoriesTotal: Double,
        val accessories: List<Accessory>,
        val fuelLogs: List<FuelLog>,
        val rides: List<Ride>,
    )

    fun exportReport(data: ReportData): File {
        val document = PdfDocument()
        var pageNumber = 1
        var pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create()
        var page = document.startPage(pageInfo)
        var canvas = page.canvas
        var yPos = 60f

        val titlePaint = Paint().apply {
            textSize = 22f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            color = Color.parseColor("#1A1A1A")
        }
        val headerPaint = Paint().apply {
            textSize = 16f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            color = Color.parseColor("#3A3A3A")
        }
        val bodyPaint = Paint().apply {
            textSize = 12f
            color = Color.parseColor("#1A1A1A")
        }
        val subtlePaint = Paint().apply {
            textSize = 11f
            color = Color.parseColor("#6B6B68")
        }
        val accentPaint = Paint().apply {
            color = Color.parseColor("#C9A84C")
            strokeWidth = 2f
        }
        val linePaint = Paint().apply {
            color = Color.parseColor("#E8E8E4")
            strokeWidth = 1f
        }

        // Title
        canvas.drawText("SpeedTrack — Expense Report", 40f, yPos, titlePaint)
        yPos += 20f
        canvas.drawText("Generated on ${dateFormat.format(Date())}", 40f, yPos, subtlePaint)
        yPos += 8f
        canvas.drawLine(40f, yPos, pageWidth - 40f, yPos, accentPaint)
        yPos += 30f

        // Summary
        canvas.drawText("Summary", 40f, yPos, headerPaint)
        yPos += 24f
        canvas.drawText("Total Spent: ${CurrencyFormatter.format(data.totalSpent)}", 40f, yPos, bodyPaint)
        yPos += 18f
        canvas.drawText("Fuel Cost: ${CurrencyFormatter.format(data.fuelTotal)}", 40f, yPos, bodyPaint)
        yPos += 18f
        canvas.drawText("Accessories Cost: ${CurrencyFormatter.format(data.accessoriesTotal)}", 40f, yPos, bodyPaint)
        yPos += 30f

        // Accessories
        if (data.accessories.isNotEmpty()) {
            canvas.drawLine(40f, yPos, pageWidth - 40f, yPos, linePaint)
            yPos += 20f
            canvas.drawText("Accessories (${data.accessories.size} items)", 40f, yPos, headerPaint)
            yPos += 20f

            data.accessories.forEach { acc ->
                if (yPos > pageHeight - 60) {
                    document.finishPage(page)
                    pageNumber++
                    pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create()
                    page = document.startPage(pageInfo)
                    canvas = page.canvas
                    yPos = 60f
                }
                canvas.drawText(
                    "${acc.name} — ${CurrencyFormatter.format(acc.amount)} — ${dateFormat.format(Date(acc.date))}",
                    50f, yPos, bodyPaint
                )
                yPos += 16f
            }
            yPos += 14f
        }

        // Fuel Logs
        if (data.fuelLogs.isNotEmpty()) {
            canvas.drawLine(40f, yPos, pageWidth - 40f, yPos, linePaint)
            yPos += 20f
            canvas.drawText("Fuel Log (${data.fuelLogs.size} entries)", 40f, yPos, headerPaint)
            yPos += 20f

            data.fuelLogs.forEach { log ->
                if (yPos > pageHeight - 60) {
                    document.finishPage(page)
                    pageNumber++
                    pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create()
                    page = document.startPage(pageInfo)
                    canvas = page.canvas
                    yPos = 60f
                }
                val efficiency = log.efficiency?.let { " — ${String.format(Locale.US, "%.1f", it)} km/L" } ?: ""
                canvas.drawText(
                    "${dateFormat.format(Date(log.date))} — ${log.litres}L — ${CurrencyFormatter.format(log.totalAmount)}$efficiency",
                    50f, yPos, bodyPaint
                )
                yPos += 16f
            }
            yPos += 14f
        }

        // Rides
        if (data.rides.isNotEmpty()) {
            canvas.drawLine(40f, yPos, pageWidth - 40f, yPos, linePaint)
            yPos += 20f
            canvas.drawText("Ride Log (${data.rides.size} rides)", 40f, yPos, headerPaint)
            yPos += 20f

            data.rides.forEach { ride ->
                if (yPos > pageHeight - 60) {
                    document.finishPage(page)
                    pageNumber++
                    pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create()
                    page = document.startPage(pageInfo)
                    canvas = page.canvas
                    yPos = 60f
                }
                canvas.drawText(
                    "${dateFormat.format(Date(ride.date))} — ${ride.distance} km — ${ride.notes.take(40)}",
                    50f, yPos, bodyPaint
                )
                yPos += 16f
            }
        }

        document.finishPage(page)

        val dir = context.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS)
            ?: context.filesDir
        val file = File(dir, "SpeedTrack_Report_${System.currentTimeMillis()}.pdf")
        FileOutputStream(file).use { document.writeTo(it) }
        document.close()

        return file
    }
}
