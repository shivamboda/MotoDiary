package com.speedtrack.app.navigation

import androidx.compose.animation.*
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import com.speedtrack.app.di.AppContainer
import com.speedtrack.app.ui.screens.accessories.AccessoriesScreen
import com.speedtrack.app.ui.screens.accessories.AccessoriesViewModel
import com.speedtrack.app.ui.screens.dashboard.DashboardScreen
import com.speedtrack.app.ui.screens.dashboard.DashboardViewModel
import com.speedtrack.app.ui.screens.fuel.FuelLogScreen
import com.speedtrack.app.ui.screens.fuel.FuelLogViewModel
import com.speedtrack.app.ui.screens.fuel.ReceiptScannerScreen
import com.speedtrack.app.ui.screens.gallery.GalleryScreen
import com.speedtrack.app.ui.screens.gallery.GalleryViewModel
import com.speedtrack.app.ui.screens.rides.RideLogScreen
import com.speedtrack.app.ui.screens.rides.RideLogViewModel
import com.speedtrack.app.ui.screens.settings.SettingsScreen
import com.speedtrack.app.ui.screens.settings.SettingsViewModel
import com.speedtrack.app.ui.screens.splash.SplashScreen

@Composable
fun SpeedTrackNavHost(
    navController: NavHostController,
    container: AppContainer,
) {
    val crossfadeDuration = 250

    NavHost(
        navController = navController,
        startDestination = Route.Splash,
        enterTransition = { fadeIn(animationSpec = tween(crossfadeDuration)) },
        exitTransition = { fadeOut(animationSpec = tween(crossfadeDuration)) },
    ) {
        composable<Route.Splash> {
            SplashScreen(
                onNavigateToDashboard = {
                    navController.navigate(Route.Dashboard) {
                        popUpTo(Route.Splash) { inclusive = true }
                    }
                },
            )
        }

        composable<Route.Dashboard>(
            enterTransition = { fadeIn(tween(crossfadeDuration)) + slideInVertically(tween(crossfadeDuration)) { it / 6 } },
        ) {
            val viewModel: DashboardViewModel = viewModel(
                factory = DashboardViewModel.Factory(container.repository)
            )
            DashboardScreen(
                viewModel = viewModel,
                onNavigateToSettings = { navController.navigate(Route.Settings) },
            )
        }

        composable<Route.Accessories>(
            enterTransition = { fadeIn(tween(crossfadeDuration)) + slideInVertically(tween(crossfadeDuration)) { it / 6 } },
        ) {
            val viewModel: AccessoriesViewModel = viewModel(
                factory = AccessoriesViewModel.Factory(container.repository)
            )
            AccessoriesScreen(viewModel = viewModel)
        }

        composable<Route.FuelLog>(
            enterTransition = { fadeIn(tween(crossfadeDuration)) + slideInVertically(tween(crossfadeDuration)) { it / 6 } },
        ) {
            val viewModel: FuelLogViewModel = viewModel(
                factory = FuelLogViewModel.Factory(container.repository, container.chainLubeTracker)
            )
            FuelLogScreen(
                viewModel = viewModel,
                onNavigateToScanner = { navController.navigate(Route.ReceiptScanner) },
            )
        }

        composable<Route.ReceiptScanner> {
            val viewModel: FuelLogViewModel = viewModel(
                factory = FuelLogViewModel.Factory(container.repository, container.chainLubeTracker)
            )
            val uiState = viewModel.uiState
            ReceiptScannerScreen(
                scannedAmount = uiState.value.scannedAmount,
                scannedStation = uiState.value.scannedStation,
                onDataExtracted = { amount, date, station ->
                    viewModel.updateScannedData(amount, date, station)
                },
                onSave = { date, litres, amount, odometer, station ->
                    viewModel.saveFuelLog(date, litres, amount, odometer, station)
                    navController.popBackStack()
                },
                onDismiss = { navController.popBackStack() },
            )
        }

        composable<Route.Gallery>(
            enterTransition = { fadeIn(tween(crossfadeDuration)) + slideInVertically(tween(crossfadeDuration)) { it / 6 } },
        ) {
            val viewModel: GalleryViewModel = viewModel(
                factory = GalleryViewModel.Factory(container.repository)
            )
            GalleryScreen(viewModel = viewModel)
        }

        composable<Route.Settings>(
            enterTransition = { slideInHorizontally(tween(crossfadeDuration)) { it } },
            exitTransition = { slideOutHorizontally(tween(crossfadeDuration)) { it } },
        ) {
            val viewModel: SettingsViewModel = viewModel(
                factory = SettingsViewModel.Factory(container.dataStore)
            )
            SettingsScreen(
                viewModel = viewModel,
                onBack = { navController.popBackStack() },
            )
        }

        composable<Route.RideLog>(
            enterTransition = { fadeIn(tween(crossfadeDuration)) + slideInVertically(tween(crossfadeDuration)) { it / 6 } },
        ) {
            val viewModel: RideLogViewModel = viewModel(
                factory = RideLogViewModel.Factory(container.repository)
            )
            RideLogScreen(viewModel = viewModel)
        }
    }
}
