import React, { useState, useRef, useEffect } from 'react';
import { Trash2 } from 'lucide-react';

interface SwipeableRowProps {
  children: React.ReactNode;
  onDelete: () => void;
  /** @deprecated no longer shown; deletes offer Undo instead */
  deleteConfirmMessage?: string;
}

export function SwipeableRow({ children, onDelete }: SwipeableRowProps) {
  const [offset, setOffset] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const startX = useRef<number | null>(null);
  const currentX = useRef<number | null>(null);
  const MAX_SWIPE = -80; // Negative because we swipe left

  const handleTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
    startX.current = 'touches' in e ? e.touches[0].clientX : e.clientX;
    currentX.current = startX.current;
    setIsSwiping(true);
  };

  const handleTouchMove = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isSwiping || startX.current === null) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const diff = clientX - startX.current;

    if (diff < 0) {
      setOffset(Math.max(MAX_SWIPE, diff));
    } else if (diff > 0 && offset < 0) {
      setOffset(Math.min(0, offset + diff));
    }
  };

  const handleTouchEnd = () => {
    if (!isSwiping) return;
    setIsSwiping(false);
    
    if (offset < MAX_SWIPE / 2) {
      setOffset(MAX_SWIPE);
    } else {
      setOffset(0);
    }
    startX.current = null;
    currentX.current = null;
  };

  // Deletes straight away; the page shows an "Undo" notice instead of asking first.
  const handleDeleteClick = () => {
    setOffset(0);
    onDelete();
  };

  // Close swipe on click outside
  useEffect(() => {
    if (offset === 0) return;
    const handleClick = () => setOffset(0);
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [offset]);

  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderRadius: '16px' }} onClick={e => e.stopPropagation()}>
      {/* Background delete action. Hidden until swiped, otherwise its red shows
          through the card's anti-aliased rounded corners as a pink outline. */}
      <div
        style={{
          position: 'absolute', top: 0, bottom: 0, right: 0, width: '100%',
          backgroundColor: '#F43F5E',
          opacity: offset < 0 ? 1 : 0,
          transition: 'opacity 0.15s',
          display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
          paddingRight: '28px',
          color: 'white',
          zIndex: 0
        }}
        onClick={handleDeleteClick}
      >
        <Trash2 size={24} />
      </div>

      {/* Foreground content */}
      <div
        style={{
          transform: `translateX(${offset}px)`,
          transition: isSwiping ? 'none' : 'transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
          backgroundColor: 'var(--surface-white)',
          position: 'relative',
          zIndex: 1,
          height: '100%',
          width: '100%'
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleTouchStart}
        onMouseMove={handleTouchMove}
        onMouseUp={handleTouchEnd}
        onMouseLeave={handleTouchEnd}
      >
        {children}
      </div>
    </div>
  );
}
