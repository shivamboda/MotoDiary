package com.speedtrack.app.ui.screens.gallery

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.outlined.PhotoLibrary
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import coil3.request.ImageRequest
import com.speedtrack.app.data.model.PhotoAlbum
import com.speedtrack.app.ui.components.*
import com.speedtrack.app.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GalleryScreen(viewModel: GalleryViewModel) {
    val uiState by viewModel.uiState.collectAsState()
    val context = LocalContext.current

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        uri?.let { viewModel.addPhoto(it) }
    }

    Scaffold(
        floatingActionButton = {
            FloatingActionButton(
                onClick = { photoPickerLauncher.launch("image/*") },
                containerColor = GoldAccent,
                contentColor = SurfaceWhite,
            ) {
                Icon(Icons.Default.Add, contentDescription = "Add photo")
            }
        },
        containerColor = PearlWhite,
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
        ) {
            // Album tabs
            ScrollableTabRow(
                selectedTabIndex = PhotoAlbum.entries.indexOf(uiState.selectedAlbum),
                containerColor = PearlWhite,
                edgePadding = 16.dp,
                indicator = { tabPositions ->
                    val index = PhotoAlbum.entries.indexOf(uiState.selectedAlbum)
                    if (index in tabPositions.indices) {
                        TabRowDefaults.SecondaryIndicator(
                            modifier = Modifier.tabIndicatorOffset(tabPositions[index]),
                            color = GoldAccent,
                        )
                    }
                },
            ) {
                PhotoAlbum.entries.forEach { album ->
                    Tab(
                        selected = uiState.selectedAlbum == album,
                        onClick = { viewModel.selectAlbum(album) },
                        text = {
                            Text(
                                text = album.displayName(),
                                style = MaterialTheme.typography.labelLarge,
                            )
                        },
                        selectedContentColor = GoldAccent,
                        unselectedContentColor = TextSecondary,
                    )
                }
            }

            if (uiState.isLoading) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    repeat(3) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            repeat(3) { ShimmerEffect(widthDp = 110.dp, heightDp = 110.dp, cornerRadius = 8.dp) }
                        }
                    }
                }
            } else if (uiState.photos.isEmpty()) {
                EmptyState(
                    icon = Icons.Outlined.PhotoLibrary,
                    title = "No photos yet",
                    subtitle = "Tap + to add photos of your Speed 400",
                )
            } else {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(3),
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(2.dp),
                    horizontalArrangement = Arrangement.spacedBy(2.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    itemsIndexed(uiState.photos) { index, photo ->
                        AnimatedCard(index = index, baseDelayMs = 30) {
                            AsyncImage(
                                model = ImageRequest.Builder(context)
                                    .data(photo.uri)
                                    .build(),
                                contentDescription = photo.description,
                                modifier = Modifier
                                    .aspectRatio(1f)
                                    .clip(RoundedCornerShape(8.dp))
                                    .clickable { viewModel.viewPhoto(index) },
                                contentScale = ContentScale.Crop,
                            )
                        }
                    }
                }
            }
        }
    }

    // Full-screen photo viewer
    uiState.viewingPhotoIndex?.let { index ->
        PhotoViewerScreen(
            photos = uiState.photos,
            initialIndex = index,
            onDismiss = { viewModel.dismissViewer() },
        )
    }
}

fun PhotoAlbum.displayName(): String = when (this) {
    PhotoAlbum.ALL -> "All Photos"
    PhotoAlbum.MODIFICATIONS -> "Modifications"
    PhotoAlbum.RIDES -> "Rides"
    PhotoAlbum.EVENTS -> "Events"
    PhotoAlbum.BEFORE_AND_AFTER -> "Before & After"
}
