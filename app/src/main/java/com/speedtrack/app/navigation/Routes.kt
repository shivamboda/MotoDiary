package com.speedtrack.app.navigation

import kotlinx.serialization.Serializable

@Serializable sealed interface Route {
    @Serializable data object Splash : Route
    @Serializable data object Dashboard : Route
    @Serializable data object Accessories : Route
    @Serializable data object FuelLog : Route
    @Serializable data object Gallery : Route
    @Serializable data object Settings : Route
    @Serializable data object RideLog : Route
    @Serializable data object ReceiptScanner : Route
}
