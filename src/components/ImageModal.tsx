import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent, UIEvent } from 'react';
import { isImageInLoadWindow, toFullImageUrl } from '../shared/imageUtils';
import { isImageZoomed } from '../shared/imageZoom';
import { useImageModalZoom } from './useImageModalZoom';

/** How many neighbours on each side of the focused slide get a real `src`. */
const GALLERY_LOAD_RADIUS = 1;
/** Max rate for held Arrow/Space keys (touch / wheel scroll is unaffected). */
const KEY_NAV_INTERVAL_MS = 500;

interface ImageModalProps {
    /** All image URLs from the post that was clicked. */
    imageUrls: string[];
    /** Whether the modal is currently visible. */
    isOpen: boolean;
    /** Called to dismiss the modal (clears the parent's modalImageUrl state). */
    onClose: () => void;
}

/**
 * Loading spinner displayed while an image is being fetched.
 */
function ImagePlaceholder({ size }: { size: number }) {
    return (
        <div
            style={{
                width: size,
                height: size,
                border: '2px solid var(--border-strong)',
                borderTopColor: 'var(--accent)',
                borderRadius: '50%',
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                animation: 'imgSpin 0.8s linear infinite',
                opacity: 0.85,
            }}
        />
    );
}

/**
 * Image wrapper that keeps a full-slide footprint while loading so mobile
 * scroll-snap does not jump when the bitmap arrives.
 * When `src` is null the slide stays empty (no network request) — used for
 * gallery slides that have never entered the nearby load window.
 */
function ImageWithPlaceholder({
    src,
    alt,
    zoomScale = 1,
    zoomX = 0,
    zoomY = 0,
}: {
    src: string | null;
    alt: string;
    zoomScale?: number;
    zoomX?: number;
    zoomY?: number;
}) {
    const [loaded, setLoaded] = useState(false);
    const imgRef = useRef<HTMLImageElement>(null);
    const onLoadFiredRef = useRef(false);

    useEffect(() => {
        if (!src) {
            onLoadFiredRef.current = false;
            setLoaded(false);
            return;
        }

        const img = imgRef.current;
        // Cached decode often fires onLoad before this effect; img.complete covers that race.
        const alreadyReady = onLoadFiredRef.current || (img != null && img.complete && img.naturalWidth > 0);
        setLoaded(alreadyReady);
    }, [src]);

    return (
        <div
            style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
            }}
        >
            {(!src || !loaded) && <ImagePlaceholder size={48} />}
            {src ? (
                <img
                    ref={imgRef}
                    src={src}
                    alt={alt}
                    onLoad={() => {
                        onLoadFiredRef.current = true;
                        setLoaded(true);
                    }}
                    draggable={false}
                    style={{
                        maxWidth: '95%',
                        maxHeight: '90%',
                        width: 'auto',
                        height: 'auto',
                        objectFit: 'contain',
                        borderRadius: '2px',
                        opacity: loaded ? 1 : 0,
                        transition: 'opacity 0.15s ease-out',
                        transform: `translate(${zoomX}px, ${zoomY}px) scale(${zoomScale})`,
                        transformOrigin: 'center center',
                        willChange: isImageZoomed(zoomScale) ? 'transform' : undefined,
                    }}
                />
            ) : null}
        </div>
    );
}

/**
 * Full-screen image gallery modal.
 *
 * - Portal target is document.body (see PostsContainer).
 * - One scrollport with CSS scroll-snap (no nested virtual list) so mobile
 *   swipe does not fight a second overflow container.
 * - Nearby-first `src` attach (±GALLERY_LOAD_RADIUS); once attached, URLs stay
 *   for the modal session so scrolling back does not remount / reload.
 * - Browser Back is owned by the parent via a pushed `?img=1` history entry;
 *   this component only calls `onClose` (X / overlay / Escape).
 * - Pinch / wheel / double-tap zoom the focused image only. While zoomed,
 *   snap-scroll and arrow navigation stay off so a pan cannot change slides.
 */
export function ImageModal({ imageUrls, isOpen, onClose }: ImageModalProps) {
    const [currentFocusIndex, setCurrentFocusIndex] = useState(0);
    const scrollerRef = useRef<HTMLDivElement>(null);
    const focusIndexRef = useRef(0);
    const lastKeyNavAtRef = useRef(0);
    /** Slides that have entered the load window keep their `src` for this modal session. */
    const retainedSrcByIndexRef = useRef<Record<number, string>>({});
    const retainedGalleryKeyRef = useRef('');
    const { zoom, zoomed } = useImageModalZoom({
        isOpen,
        scrollerRef,
        focusIndex: currentFocusIndex,
    });
    const zoomedRef = useRef(zoomed);
    zoomedRef.current = zoomed;

    focusIndexRef.current = currentFocusIndex;

    // Keep the focused slide parked while zoomed so a stray scroll cannot
    // reveal the neighbouring image under a magnified bitmap.
    useEffect(() => {
        if (!zoomed) return;
        const el = scrollerRef.current;
        if (!el) return;
        el.scrollTop = currentFocusIndex * (el.clientHeight || 1);
    }, [zoomed, currentFocusIndex]);

    // Reset retained URLs when the gallery identity changes (open / new post).
    const galleryKey = `${isOpen}:${imageUrls.join('\0')}`;
    if (retainedGalleryKeyRef.current !== galleryKey) {
        retainedGalleryKeyRef.current = galleryKey;
        retainedSrcByIndexRef.current = {};
    }
    // Attach nearby-first, then keep `src` forever for this session (no remount churn).
    for (let index = 0; index < imageUrls.length; index += 1) {
        if (!isImageInLoadWindow(index, currentFocusIndex, GALLERY_LOAD_RADIUS)) continue;
        retainedSrcByIndexRef.current[index] = toFullImageUrl(imageUrls[index]);
    }
    const retainedSrcByIndex = retainedSrcByIndexRef.current;

    useEffect(() => {
        if (!isOpen) return;
        setCurrentFocusIndex(0);
        scrollerRef.current?.scrollTo({ top: 0 });
        // Focus the gallery so Arrow/Space navigate without an extra click.
        scrollerRef.current?.focus({ preventScroll: true });
    }, [isOpen, imageUrls]);

    const handleClose = useCallback(() => {
        onClose();
    }, [onClose]);

    const scrollToSlide = useCallback((index: number, behavior: ScrollBehavior = 'smooth') => {
        // Zoomed pan must never become a slide change.
        if (zoomedRef.current) return;
        const el = scrollerRef.current;
        if (!el) return;
        const clamped = Math.max(0, Math.min(imageUrls.length - 1, index));
        const slide = el.clientHeight || 1;
        el.scrollTo({ top: clamped * slide, behavior });
        setCurrentFocusIndex(clamped);
    }, [imageUrls.length]);

    // Lock page scroll on both html and body. Overflow often lives on <html>
    // (so body-only hidden leaves the page scrollbar visible/usable). Fixed
    // body + top offset also blocks iOS/Android background scroll.
    useEffect(() => {
        if (!isOpen) return;

        const html = document.documentElement;
        const { body } = document;
        const scrollY = window.scrollY;
        const prev = {
            htmlOverflow: html.style.overflow,
            bodyOverflow: body.style.overflow,
            bodyPosition: body.style.position,
            bodyTop: body.style.top,
            bodyLeft: body.style.left,
            bodyRight: body.style.right,
            bodyWidth: body.style.width,
        };

        html.style.overflow = 'hidden';
        body.style.overflow = 'hidden';
        body.style.position = 'fixed';
        body.style.top = `-${scrollY}px`;
        body.style.left = '0';
        body.style.right = '0';
        body.style.width = '100%';

        return () => {
            html.style.overflow = prev.htmlOverflow;
            body.style.overflow = prev.bodyOverflow;
            body.style.position = prev.bodyPosition;
            body.style.top = prev.bodyTop;
            body.style.left = prev.bodyLeft;
            body.style.right = prev.bodyRight;
            body.style.width = prev.bodyWidth;
            window.scrollTo(0, scrollY);
        };
    }, [isOpen]);

    // Arrow / Space gallery navigation (touch / wheel still use native scroll-snap).
    useEffect(() => {
        if (!isOpen) return;
        lastKeyNavAtRef.current = 0;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                handleClose();
                return;
            }

            const isDown = event.key === 'ArrowDown' || event.key === 'ArrowRight' || event.key === ' ' || event.code === 'Space';
            const isUp = event.key === 'ArrowUp' || event.key === 'ArrowLeft';
            if (!isDown && !isUp) return;

            event.preventDefault();
            // Leave gallery movement fully idle while the image is magnified.
            if (zoomedRef.current) return;
            const now = performance.now();
            const sinceLast = now - lastKeyNavAtRef.current;
            // First physical press always steps; held key-repeat is cadence-limited.
            if (event.repeat && sinceLast < KEY_NAV_INTERVAL_MS) return;
            lastKeyNavAtRef.current = now;

            const from = focusIndexRef.current;
            const next = Math.max(0, Math.min(imageUrls.length - 1, from + (isDown ? 1 : -1)));
            // Instant step avoids stacking smooth scrolls when holding a key.
            scrollToSlide(next, 'instant');
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, handleClose, scrollToSlide, imageUrls.length]);

    if (!isOpen) return null;

    const handleOverlayClick = (event: MouseEvent<HTMLDivElement>) => {
        if (event.target === event.currentTarget) {
            handleClose();
        }
    };

    const handleScroll = (event: UIEvent<HTMLDivElement>) => {
        const el = event.currentTarget;
        const slide = el.clientHeight || 1;
        // Overflow is locked while zoomed; pin the current slide and skip nav.
        if (zoomedRef.current) {
            el.scrollTop = focusIndexRef.current * slide;
            return;
        }
        const next = Math.max(0, Math.min(imageUrls.length - 1, Math.round(el.scrollTop / slide)));
        setCurrentFocusIndex(next);
    };

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                // Above feed chrome (ScrollToTopButton is z-50).
                zIndex: 1000,
                backgroundColor: 'var(--overlay)',
                // Outer shell does not scroll — only the inner snap scroller does.
                overflow: 'hidden',
                overscrollBehavior: 'none',
            }}
            onClick={handleOverlayClick}
            role="dialog"
            aria-modal="true"
            aria-label="Image gallery"
        >
            <div style={{ position: 'absolute', top: '1rem', left: 0, right: 0, zIndex: 10, pointerEvents: 'none' }}>
                <button
                    type="button"
                    onClick={handleClose}
                    style={{
                        position: 'absolute',
                        right: '1rem',
                        backgroundColor: 'var(--bg-panel)',
                        color: 'var(--text)',
                        borderRadius: '2px',
                        padding: '0.45rem',
                        transition: 'color 0.16s ease, border-color 0.16s ease',
                        cursor: 'pointer',
                        pointerEvents: 'auto',
                        border: '1px solid var(--border-strong)',
                    }}
                    aria-label="Close modal"
                >
                    <svg style={{ width: '1.35rem', height: '1.35rem' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
                <div
                    style={{
                        margin: '0 auto',
                        width: 'fit-content',
                        backgroundColor: 'var(--bg-panel)',
                        color: 'var(--text-muted)',
                        padding: '0.4rem 0.85rem',
                        borderRadius: '2px',
                        border: '1px solid var(--border)',
                        fontSize: '0.8rem',
                        fontWeight: 500,
                        letterSpacing: '0.06em',
                        fontVariantNumeric: 'tabular-nums',
                    }}
                >
                    {currentFocusIndex + 1} / {imageUrls.length}
                </div>
            </div>

            <div
                ref={scrollerRef}
                tabIndex={0}
                onScroll={handleScroll}
                onClick={(event) => event.stopPropagation()}
                style={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    overflowY: zoomed ? 'hidden' : 'auto',
                    overscrollBehavior: 'contain',
                    touchAction: zoomed ? 'none' : 'pan-y',
                    scrollSnapType: zoomed ? 'none' : 'y mandatory',
                    WebkitOverflowScrolling: 'touch',
                    outline: 'none',
                    cursor: zoomed ? 'grab' : undefined,
                }}
            >
                {imageUrls.map((imageUrl, index) => (
                    <div
                        key={`${imageUrl}-${index}`}
                        data-image-index={index}
                        style={{
                            height: '100%',
                            minHeight: '100%',
                            width: '100%',
                            flexShrink: 0,
                            scrollSnapAlign: 'start',
                            scrollSnapStop: 'always',
                        }}
                    >
                        <ImageWithPlaceholder
                            src={retainedSrcByIndex[index] ?? null}
                            alt={`Full size image ${index + 1}`}
                            zoomScale={index === currentFocusIndex ? zoom.scale : 1}
                            zoomX={index === currentFocusIndex ? zoom.x : 0}
                            zoomY={index === currentFocusIndex ? zoom.y : 0}
                        />
                    </div>
                ))}
            </div>

            <style>{`
                @keyframes imgSpin {
                    to { transform: translate(-50%, -50%) rotate(360deg); }
                }
            `}</style>
        </div>
    );
}
