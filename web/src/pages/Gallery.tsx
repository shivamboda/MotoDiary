import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, PhotoAlbum } from '../db';
import type { Photo } from '../db';
import { Image as ImageIcon, X, Trash2, Play, ChevronLeft, ChevronRight } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Fab } from '../components/Fab';
import { EmptyState } from '../components/EmptyState';
import { useBackClose } from '../utils/backButton';
import { deleteWithUndo } from '../utils/feedback';
import exifr from 'exifr';

// Generate a thumbnail from a video data URL
function generateVideoThumbnail(videoDataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.onloadeddata = () => {
      video.currentTime = Math.min(1, video.duration * 0.1);
    };
    video.onseeked = () => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
      video.src = ''; // cleanup
    };
    video.onerror = () => resolve(''); // fallback
    video.src = videoDataUrl;
  });
}

function generateImageThumbnail(imageUri: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 300;
      let width = img.width;
      let height = img.height;
      if (width > height) {
        if (width > maxDim) {
          height = height * (maxDim / width);
          width = maxDim;
        }
      } else {
        if (height > maxDim) {
          width = width * (maxDim / height);
          height = maxDim;
        }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.6));
    };
    img.onerror = () => resolve('');
    img.src = imageUri;
  });
}

const NO_PHOTOS: Photo[] = []; // stable while loading, so effects don't re-run every render

export function Gallery() {
  const allPhotos = useLiveQuery(() => db.photos.orderBy('dateTaken').reverse().toArray());
  const isLoading = allPhotos === undefined;
  const photos = allPhotos ?? NO_PHOTOS;

  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [touchStart, setTouchStart] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const photoCount = photos.filter(p => (p.type || 'image') === 'image').length;
  const videoCount = photos.filter(p => p.type === 'video').length;

  // Generate thumbnails and extract EXIF for existing photos (Migration)
  useEffect(() => {
    const processMigrations = async () => {
      // Find photos that need a thumbnail OR need EXIF backfilling
      const missing = photos.filter(p => (!p.thumbnailUri || ((p.type || 'image') !== 'video' && !p.exifExtracted)) && p.id);
      for (const p of missing) {
        if (!p.id) continue;
        
        let thumb = p.thumbnailUri || '';
        let newDate = p.dateTaken;
        let needsUpdate = false;
        
        if (p.type === 'video') {
          if (!thumb) {
            thumb = await generateVideoThumbnail(p.uri);
            if (thumb) needsUpdate = true;
          }
        } else {
          if (!thumb) {
            thumb = await generateImageThumbnail(p.uri);
            if (thumb) needsUpdate = true;
          }
          if (!p.exifExtracted) {
            try {
              // exifr can parse base64 data URLs directly
              const exifData = await exifr.parse(p.uri, ['DateTimeOriginal']);
              if (exifData && exifData.DateTimeOriginal) {
                newDate = new Date(exifData.DateTimeOriginal).getTime();
              }
            } catch {
              // no EXIF date: keep the stored one
            }
            needsUpdate = true;
          }
        }
        
        if (needsUpdate) {
          await db.photos.update(p.id, { 
            thumbnailUri: thumb,
            dateTaken: newDate,
            exifExtracted: true
          });
        }
      }
    };
    if (photos.length > 0) {
      processMigrations();
    }
  }, [photos]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isVideo = file.type.startsWith('video/');
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = event.target?.result as string;
        
        let dateTaken = file.lastModified || Date.now();
        let thumbnailUri = '';

        if (!isVideo) {
          try {
            // Extract EXIF date using exifr
            const exifData = await exifr.parse(file, ['DateTimeOriginal']);
            if (exifData && exifData.DateTimeOriginal) {
              dateTaken = new Date(exifData.DateTimeOriginal).getTime();
            }
          } catch {
            // no EXIF date: fall back to the file date
          }
          thumbnailUri = await generateImageThumbnail(base64);
        } else {
          thumbnailUri = await generateVideoThumbnail(base64);
        }

        await db.photos.add({
          uri: base64,
          thumbnailUri,
          exifExtracted: true,
          type: isVideo ? 'video' : 'image',
          album: PhotoAlbum.ALL,
          dateTaken,
        });
      };
      reader.readAsDataURL(file);
    }
    // Reset input so re-uploading same file works
    e.target.value = '';
  };

  const handleDelete = async (id?: number) => {
    if (!id) return;
    const item = photos.find(p => p.id === id);
    await deleteWithUndo(db.photos, id, item?.type === 'video' ? 'Video' : 'Photo');
    setDeleteConfirmId(null);
    // If we deleted the item being viewed, close or adjust
    if (viewerIndex !== null) {
      if (photos.length <= 1) {
        setViewerIndex(null);
      } else if (viewerIndex >= photos.length - 1) {
        setViewerIndex(Math.max(0, photos.length - 2));
      }
    }
  };

  // Viewer navigation
  const viewerPhoto = viewerIndex !== null ? photos[viewerIndex] : null;
  // Android back button closes the full-screen viewer instead of leaving the page.
  useBackClose(viewerIndex !== null, () => setViewerIndex(null));
  const canGoPrev = viewerIndex !== null && viewerIndex > 0;
  const canGoNext = viewerIndex !== null && viewerIndex < photos.length - 1;

  const goPrev = useCallback(() => {
    if (canGoPrev) setViewerIndex(viewerIndex! - 1);
  }, [canGoPrev, viewerIndex]);

  const goNext = useCallback(() => {
    if (canGoNext) setViewerIndex(viewerIndex! + 1);
  }, [canGoNext, viewerIndex]);

  // Keyboard navigation
  useEffect(() => {
    if (viewerIndex === null) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'Escape') setViewerIndex(null);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [viewerIndex, goPrev, goNext]);

  // Touch swipe handlers for viewer
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.touches[0].clientX);
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStart === null) return;
    const diff = touchStart - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 60) {
      if (diff > 0) goNext();
      else goPrev();
    }
    setTouchStart(null);
  };

  return (
    <div className="animate-in" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <style>{`
        .gallery-grid-item {
          position: relative;
          aspect-ratio: 1/1;
          border-radius: 12px;
          overflow: hidden;
          cursor: pointer;
          background-color: var(--border-light);
          transition: transform 0.2s ease;
        }
        .gallery-grid-item:active {
          transform: scale(0.96);
        }
        .gallery-grid-item img,
        .gallery-grid-item video {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .video-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0,0,0,0.3);
          pointer-events: none;
        }
        .video-overlay-icon {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: rgba(255,255,255,0.9);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .delete-overlay {
          position: absolute;
          inset: 0;
          background: rgba(0,0,0,0.6);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          animation: fadeInQuick 0.15s ease;
        }
        @keyframes fadeInQuick {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .album-chip {
          flex-shrink: 0;
          border: none;
          border-radius: 20px;
          padding: 8px 16px;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
          white-space: nowrap;
        }
        .album-chip.active {
          background-color: #FFF4E0;
          color: #E8A020;
          box-shadow: 0 2px 8px rgba(232, 160, 32, 0.2);
        }
        .album-chip.inactive {
          background-color: var(--surface-white);
          color: var(--text-secondary);
        }
        .chip-scroll::-webkit-scrollbar {
          display: none;
        }
        .viewer-overlay {
          position: fixed;
          inset: 0;
          z-index: 200;
          background: rgba(0,0,0,0.95);
          display: flex;
          flex-direction: column;
          animation: fadeInQuick 0.2s ease;
        }
        .viewer-media {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          position: relative;
        }
        .viewer-media img {
          max-width: 100%;
          max-height: 100%;
          object-fit: contain;
          user-select: none;
          -webkit-user-drag: none;
        }
        .viewer-media video {
          max-width: 100%;
          max-height: 100%;
          object-fit: contain;
        }
        .viewer-nav-btn {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          background: rgba(255,255,255,0.15);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          border: none;
          border-radius: 50%;
          width: 44px;
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: #fff;
          transition: background 0.2s;
          z-index: 10;
        }
        .viewer-nav-btn:hover {
          background: rgba(255,255,255,0.3);
        }
        .viewer-nav-btn:disabled {
          opacity: 0.3;
          cursor: default;
        }
        .viewer-bottom-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 24px;
          background: rgba(0,0,0,0.5);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
        }
        .shimmer {
          background: linear-gradient(90deg, var(--border-light) 25%, rgba(255,255,255,0.4) 50%, var(--border-light) 75%);
          background-size: 200% 100%;
          animation: shimmer 1.5s infinite;
          border-radius: 12px;
          aspect-ratio: 1/1;
        }
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>

      <input
        type="file"
        accept="image/*,video/*"
        ref={fileInputRef}
        style={{ display: 'none' }}
        onChange={handleUpload}
        multiple
      />
      <PageHeader
        title="Gallery"
        subtitle={!isLoading && photos.length > 0
          ? [`${photoCount} photo${photoCount !== 1 ? 's' : ''}`, videoCount > 0 ? `${videoCount} video${videoCount !== 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')
          : undefined}
      />


      {/* Loading Skeleton */}
      {isLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="shimmer" style={{ animationDelay: `${i * 0.1}s` }} />
          ))}
        </div>
      ) : photos.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title="No photos yet"
          subtitle="Keep your favourite ride shots, accessories and before-and-afters in one place. Photos stay on your phone and are included in backups."
          actionLabel="Add photos"
          onAction={() => fileInputRef.current?.click()}
        />
      ) : (
        /* Media Grid */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
          {photos.map((photo, idx) => {
            const isVideo = photo.type === 'video';
            const isDeleteTarget = deleteConfirmId === photo.id;
            const thumbnail = photo.thumbnailUri || (isVideo ? null : photo.uri);

            return (
              <div
                key={photo.id}
                className="gallery-grid-item"
                onClick={() => {
                  if (isDeleteTarget) {
                    setDeleteConfirmId(null);
                  } else {
                    setViewerIndex(idx);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setDeleteConfirmId(photo.id!);
                }}
                style={{ animationDelay: `${idx * 0.03}s` }}
              >
                {isVideo ? (
                  <>
                    {thumbnail ? (
                      <img src={thumbnail} alt="" loading="lazy" />
                    ) : (
                      <div style={{ width: '100%', height: '100%', backgroundColor: '#2A324A' }} />
                    )}
                    <div className="video-overlay">
                      <div className="video-overlay-icon">
                        <Play size={18} color="#1A1F2E" style={{ marginLeft: '2px' }} />
                      </div>
                    </div>
                  </>
                ) : (
                  <img src={thumbnail || photo.uri} alt="" loading="lazy" />
                )}

                {/* Delete confirmation overlay */}
                {isDeleteTarget && (
                  <div className="delete-overlay" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(photo.id); }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '6px',
                        backgroundColor: '#F43F5E', color: '#fff', border: 'none',
                        borderRadius: '10px', padding: '10px 18px', fontSize: '13px',
                        fontWeight: 600, cursor: 'pointer'
                      }}
                    >
                      <Trash2 size={16} /> Delete
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setDeleteConfirmId(null); }}
                      style={{
                        background: 'none', border: 'none', color: 'rgba(255,255,255,0.8)',
                        fontSize: '12px', cursor: 'pointer', padding: '4px'
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Full-Screen Viewer */}
      {viewerIndex === null && photos.length > 0 && <Fab label="Add" onClick={() => fileInputRef.current?.click()} />}

      {viewerPhoto && viewerIndex !== null && (
        <div
          className="viewer-overlay"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Top bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px' }}>
            <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: '14px', fontWeight: 500 }}>
              {viewerIndex + 1} / {photos.length}
            </span>
            <button
              onClick={() => setViewerIndex(null)}
              style={{
                background: 'rgba(255,255,255,0.15)', border: 'none',
                borderRadius: '50%', width: '40px', height: '40px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: '#fff',
                backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
              }}
            >
              <X size={22} />
            </button>
          </div>

          {/* Media area */}
          <div className="viewer-media">
            {/* Prev button */}
            <button
              className="viewer-nav-btn"
              style={{ left: '12px' }}
              onClick={goPrev}
              disabled={!canGoPrev}
            >
              <ChevronLeft size={24} />
            </button>

            {(viewerPhoto.type || 'image') === 'video' ? (
              <video
                key={viewerPhoto.id}
                src={viewerPhoto.uri}
                controls
                autoPlay
                style={{ borderRadius: '4px' }}
              />
            ) : (
              <img
                key={viewerPhoto.id}
                src={viewerPhoto.uri}
                alt=""
                draggable={false}
              />
            )}

            {/* Next button */}
            <button
              className="viewer-nav-btn"
              style={{ right: '12px' }}
              onClick={goNext}
              disabled={!canGoNext}
            >
              <ChevronRight size={24} />
            </button>
          </div>

          {/* Bottom action bar */}
          <div className="viewer-bottom-bar">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '12px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                {(viewerPhoto.type || 'image') === 'video' ? 'Video' : 'Photo'}
              </span>
              <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: '14px', fontWeight: 500 }}>
                {new Date(viewerPhoto.dateTaken).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>

              {/* Delete */}
              <button
                onClick={() => handleDelete(viewerPhoto.id)}
                style={{
                  background: 'rgba(244, 63, 94, 0.2)',
                  border: '1px solid rgba(244, 63, 94, 0.3)',
                  borderRadius: '10px',
                  padding: '8px 14px',
                  display: 'flex', alignItems: 'center', gap: '6px',
                  color: '#F43F5E',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Trash2 size={16} /> Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
