package com.speedtrack.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.speedtrack.app.navigation.Route
import com.speedtrack.app.navigation.SpeedTrackNavHost
import com.speedtrack.app.ui.theme.*
import com.speedtrack.app.util.RequestNotificationPermission

data class BottomNavItem(
    val label: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val route: Route,
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        val app = application as SpeedTrackApplication
        val container = app.container

        setContent {
            SpeedTrackTheme {
                RequestNotificationPermission()

                val navController = rememberNavController()
                val navBackStackEntry by navController.currentBackStackEntryAsState()
                val currentDestination = navBackStackEntry?.destination

                val bottomNavItems = remember {
                    listOf(
                        BottomNavItem("Dashboard", Icons.Filled.Dashboard, Icons.Outlined.Dashboard, Route.Dashboard),
                        BottomNavItem("Accessories", Icons.Filled.Build, Icons.Outlined.Build, Route.Accessories),
                        BottomNavItem("Fuel Log", Icons.Filled.LocalGasStation, Icons.Outlined.LocalGasStation, Route.FuelLog),
                        BottomNavItem("Gallery", Icons.Filled.PhotoLibrary, Icons.Outlined.PhotoLibrary, Route.Gallery),
                    )
                }

                // Hide bottom bar on splash, settings, receipt scanner, and photo viewer
                val showBottomBar = currentDestination != null &&
                    !currentDestination.hasRoute<Route.Splash>() &&
                    !currentDestination.hasRoute<Route.Settings>() &&
                    !currentDestination.hasRoute<Route.ReceiptScanner>()

                Scaffold(
                    modifier = Modifier
                        .fillMaxSize()
                        .windowInsetsPadding(WindowInsets.systemBars),
                    containerColor = PearlWhite,
                    bottomBar = {
                        AnimatedVisibility(
                            visible = showBottomBar,
                            enter = fadeIn(),
                            exit = fadeOut(),
                        ) {
                            NavigationBar(
                                containerColor = SurfaceWhite,
                                tonalElevation = androidx.compose.ui.unit.dp.times(2),
                            ) {
                                bottomNavItems.forEach { item ->
                                    val selected = currentDestination?.hasRoute(item.route::class) == true
                                    NavigationBarItem(
                                        selected = selected,
                                        onClick = {
                                            navController.navigate(item.route) {
                                                popUpTo(navController.graph.findStartDestination().id) {
                                                    saveState = true
                                                }
                                                launchSingleTop = true
                                                restoreState = true
                                            }
                                        },
                                        icon = {
                                            Icon(
                                                imageVector = if (selected) item.selectedIcon else item.unselectedIcon,
                                                contentDescription = item.label,
                                            )
                                        },
                                        label = {
                                            Text(
                                                text = item.label,
                                                style = MaterialTheme.typography.labelSmall,
                                            )
                                        },
                                        colors = NavigationBarItemDefaults.colors(
                                            selectedIconColor = GoldAccent,
                                            selectedTextColor = GoldAccent,
                                            indicatorColor = GoldAccentLight,
                                            unselectedIconColor = TextSecondary,
                                            unselectedTextColor = TextSecondary,
                                        ),
                                    )
                                }
                            }
                        }
                    },
                ) { innerPadding ->
                    Box(modifier = Modifier.padding(innerPadding)) {
                        SpeedTrackNavHost(
                            navController = navController,
                            container = container,
                        )
                    }
                }
            }
        }
    }
}
