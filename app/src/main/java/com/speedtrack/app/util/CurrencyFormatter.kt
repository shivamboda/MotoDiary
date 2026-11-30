package com.speedtrack.app.util

import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.util.Locale

/**
 * Formats amounts in Indian Rupee (₹) with comma separation
 * following Indian numbering system (e.g. ₹1,23,456).
 */
object CurrencyFormatter {
    private val indianFormat: DecimalFormat

    init {
        val symbols = DecimalFormatSymbols(Locale("en", "IN"))
        // Indian numbering: ##,##,##0.00
        indianFormat = DecimalFormat("##,##,##0", symbols)
    }

    fun format(amount: Double): String {
        if (amount == 0.0) return "₹0"
        val formatted = indianFormat.format(amount)
        return "₹$formatted"
    }

    fun formatWithDecimals(amount: Double): String {
        if (amount == 0.0) return "₹0.00"
        val symbols = DecimalFormatSymbols(Locale("en", "IN"))
        val df = DecimalFormat("##,##,##0.00", symbols)
        return "₹${df.format(amount)}"
    }

    fun formatCompact(amount: Double): String {
        return when {
            amount >= 10_00_000 -> "₹${String.format(Locale.US, "%.1f", amount / 10_00_000)}L"
            amount >= 1_000 -> "₹${String.format(Locale.US, "%.1f", amount / 1_000)}K"
            else -> format(amount)
        }
    }
}
