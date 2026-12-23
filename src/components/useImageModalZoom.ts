import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import {
    IMAGE_DOUBLE_TAP_MS,
    IMAGE_TAP_SLOP_PX,
    IMAGE_ZOOM_REST,
    IMAGE_ZOOM_TOGGLE,
    clampScale,
    clampZoomState,
    focalFromClient,
    isImageZoomed,
    lockedViewportContent,
    panAfterZoom,
    touchDistance,
    touchMidpoint,
    type ImageZoomState,
} from '../shared/imageZoom';

interface UseImageModalZoomArgs {
    isOpen: boolean;
    scrollerRef: RefObject<HTMLDivElement | null>;
    focusIndex: number;
}

interface GestureSession {
    mode: 'idle' | 'pinch' | 'pan' | 'maybe-tap';
    startScale: number;
    startX: number;
    startY: number;
    startDist: number;
    startMidX: number;
    startMidY: number;
    startClientX: number;
    startClientY: number;
    lastTapAt: number;
    lastTapX: number;
    lastTapY: number;
}

function emptyGesture(): GestureSession {
    return {
        mode: 'idle',
        startScale: 1,
        startX: 0,
        startY: 0,
        startDist: 0,
        startMidX: 0,
        startMidY: 0,
        startClientX: 0,
        startClientY: 0,
        lastTapAt: 0,
        lastTapX: 0,
        lastTapY: 0,
    };
}

function readViewMetrics(
    scroller: HTMLDivElement | null,
    focusIndex: number,
): { left: number; top: number; width: number; height: number; imageWidth: number; imageHeight: number } {
    const view = scroller?.getBoundingClientRect();
    const slide = scroller?.querySelector(`[data-image-index="${focusIndex}"] img`);
    const img = slide instanceof HTMLImageElement ? slide : null;
    const width = view?.width || scroller?.clientWidth || 1;
    const height = view?.height || scroller?.clientHeight || 1;
    return {
        left: view?.left ?? 0,
        top: view?.top ?? 0,
        width,
        height,
        imageWidth: img?.offsetWidth || width * 0.95,
        imageHeight: img?.offsetHeight || height * 0.9,
    };
}

/**
 * Image-only zoom for the gallery modal.
 *
 * Pinch / wheel / double-tap change the focused bitmap. The page viewport is
 * locked for the modal session and restored on close so feed sizes stay put.
 * Callers should skip gallery swipe / arrow navigation while `zoomed` is true.
 */
export function useImageModalZoom({ isOpen, scrollerRef, focusIndex }: UseImageModalZoomArgs) {
    const [zoom, setZoom] = useState<ImageZoomState>(IMAGE_ZOOM_REST);
    const zoomRef = useRef(zoom);
    const gestureRef = useRef<GestureSession>(emptyGesture());
    const focusIndexRef = useRef(focusIndex);
    zoomRef.current = zoom;
    focusIndexRef.current = focusIndex;
    const zoomed = isImageZoomed(zoom.scale);

    const applyZoom = useCallback((next: ImageZoomState) => {
        const metrics = readViewMetrics(scrollerRef.current, focusIndexRef.current);
        const clamped = clampZoomState(
            next,
            metrics.imageWidth,
            metrics.imageHeight,
            metrics.width,
            metrics.height,
        );
        zoomRef.current = clamped;
        setZoom(clamped);
    }, [scrollerRef]);

    const resetZoom = useCallback(() => {
        zoomRef.current = IMAGE_ZOOM_REST;
        setZoom(IMAGE_ZOOM_REST);
        gestureRef.current.mode = 'idle';
    }, []);

    const zoomToward = useCallback((
        clientX: number,
        clientY: number,
        nextScale: number,
    ) => {
        const metrics = readViewMetrics(scrollerRef.current, focusIndexRef.current);
        const current = zoomRef.current;
        const scale = clampScale(nextScale);
        const focal = focalFromClient(clientX, clientY, metrics.left, metrics.top, metrics.width, metrics.height);
        const pan = panAfterZoom(current.scale, scale, current.x, current.y, focal.x, focal.y);
        applyZoom({ scale, x: pan.x, y: pan.y });
    }, [applyZoom, scrollerRef]);

    const toggleZoomAt = useCallback((clientX: number, clientY: number) => {
        if (isImageZoomed(zoomRef.current.scale)) {
            resetZoom();
            return;
        }
        zoomToward(clientX, clientY, IMAGE_ZOOM_TOGGLE);
    }, [resetZoom, zoomToward]);

    // New slide or new modal session: drop magnification so the next image
    // opens fitted, and gallery snap can run again.
    useEffect(() => {
        resetZoom();
    }, [focusIndex, isOpen, resetZoom]);

    // Freeze page pinch-zoom for the modal session. Restore the previous
    // viewport tag on close so the feed keeps the size it had.
    useEffect(() => {
        if (!isOpen) return;
        const meta = document.querySelector('meta[name="viewport"]');
        if (!(meta instanceof HTMLMetaElement)) return;

        const previous = meta.getAttribute('content') ?? 'width=device-width, initial-scale=1.0';
        const pageScale = window.visualViewport?.scale ?? 1;
        meta.setAttribute('content', lockedViewportContent(pageScale));

        const blockBrowserZoom = (event: WheelEvent) => {
            if (event.ctrlKey) event.preventDefault();
        };
        window.addEventListener('wheel', blockBrowserZoom, { passive: false });

        return () => {
            window.removeEventListener('wheel', blockBrowserZoom);
            meta.setAttribute('content', previous);
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const el = scrollerRef.current;
        if (!el) return;

        const onTouchStart = (event: TouchEvent) => {
            const gesture = gestureRef.current;
            if (event.touches.length >= 2) {
                event.preventDefault();
                const a = event.touches[0];
                const b = event.touches[1];
                const mid = touchMidpoint(a.clientX, a.clientY, b.clientX, b.clientY);
                gesture.mode = 'pinch';
                gesture.startScale = zoomRef.current.scale;
                gesture.startX = zoomRef.current.x;
                gesture.startY = zoomRef.current.y;
                gesture.startDist = Math.max(1, touchDistance(a.clientX, a.clientY, b.clientX, b.clientY));
                gesture.startMidX = mid.x;
                gesture.startMidY = mid.y;
                return;
            }

            if (event.touches.length === 1) {
                const touch = event.touches[0];
                gesture.startClientX = touch.clientX;
                gesture.startClientY = touch.clientY;
                gesture.startX = zoomRef.current.x;
                gesture.startY = zoomRef.current.y;
                gesture.mode = isImageZoomed(zoomRef.current.scale) ? 'pan' : 'maybe-tap';
                if (gesture.mode === 'pan') event.preventDefault();
            }
        };

        const onTouchMove = (event: TouchEvent) => {
            const gesture = gestureRef.current;
            if (gesture.mode === 'pinch' && event.touches.length >= 2) {
                event.preventDefault();
                const a = event.touches[0];
                const b = event.touches[1];
                const dist = Math.max(1, touchDistance(a.clientX, a.clientY, b.clientX, b.clientY));
                const mid = touchMidpoint(a.clientX, a.clientY, b.clientX, b.clientY);
                const nextScale = clampScale(gesture.startScale * (dist / gesture.startDist));
                const metrics = readViewMetrics(el, focusIndexRef.current);
                const startFocal = focalFromClient(
                    gesture.startMidX,
                    gesture.startMidY,
                    metrics.left,
                    metrics.top,
                    metrics.width,
                    metrics.height,
                );
                const pan = panAfterZoom(
                    gesture.startScale,
                    nextScale,
                    gesture.startX,
                    gesture.startY,
                    startFocal.x,
                    startFocal.y,
                );
                const midFocal = focalFromClient(mid.x, mid.y, metrics.left, metrics.top, metrics.width, metrics.height);
                applyZoom({
                    scale: nextScale,
                    x: pan.x + (midFocal.x - startFocal.x),
                    y: pan.y + (midFocal.y - startFocal.y),
                });
                return;
            }

            if (event.touches.length !== 1) return;
            const touch = event.touches[0];
            const dx = touch.clientX - gesture.startClientX;
            const dy = touch.clientY - gesture.startClientY;

            if (gesture.mode === 'maybe-tap' && Math.hypot(dx, dy) > IMAGE_TAP_SLOP_PX) {
                gesture.mode = 'idle';
                return;
            }

            if (gesture.mode === 'pan' || isImageZoomed(zoomRef.current.scale)) {
                event.preventDefault();
                gesture.mode = 'pan';
                applyZoom({
                    scale: zoomRef.current.scale,
                    x: gesture.startX + dx,
                    y: gesture.startY + dy,
                });
            }
        };

        const onTouchEnd = (event: TouchEvent) => {
            const gesture = gestureRef.current;
            if (event.touches.length >= 2) return;
            if (event.touches.length === 1 && isImageZoomed(zoomRef.current.scale)) {
                const touch = event.touches[0];
                gesture.mode = 'pan';
                gesture.startClientX = touch.clientX;
                gesture.startClientY = touch.clientY;
                gesture.startX = zoomRef.current.x;
                gesture.startY = zoomRef.current.y;
                return;
            }

            if (gesture.mode === 'maybe-tap' && event.changedTouches.length === 1) {
                const touch = event.changedTouches[0];
                const now = performance.now();
                const isDouble = now - gesture.lastTapAt <= IMAGE_DOUBLE_TAP_MS
                    && Math.hypot(touch.clientX - gesture.lastTapX, touch.clientY - gesture.lastTapY) <= IMAGE_TAP_SLOP_PX * 2;
                if (isDouble) {
                    event.preventDefault();
                    toggleZoomAt(touch.clientX, touch.clientY);
                    gesture.lastTapAt = 0;
                } else {
                    gesture.lastTapAt = now;
                    gesture.lastTapX = touch.clientX;
                    gesture.lastTapY = touch.clientY;
                }
            }

            gesture.mode = 'idle';
        };

        const onWheel = (event: WheelEvent) => {
            const shouldZoom = event.ctrlKey || isImageZoomed(zoomRef.current.scale);
            if (!shouldZoom) return;
            event.preventDefault();
            event.stopPropagation();
            if (event.ctrlKey) {
                const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
                zoomToward(event.clientX, event.clientY, zoomRef.current.scale * factor);
                return;
            }
            applyZoom({
                scale: zoomRef.current.scale,
                x: zoomRef.current.x - event.deltaX,
                y: zoomRef.current.y - event.deltaY,
            });
        };

        const preventGesture = (event: Event) => {
            event.preventDefault();
        };

        let dragging = false;
        const onMouseDown = (event: MouseEvent) => {
            if (event.button !== 0 || !isImageZoomed(zoomRef.current.scale)) return;
            dragging = true;
            gestureRef.current.startClientX = event.clientX;
            gestureRef.current.startClientY = event.clientY;
            gestureRef.current.startX = zoomRef.current.x;
            gestureRef.current.startY = zoomRef.current.y;
            event.preventDefault();
        };
        const onMouseMove = (event: MouseEvent) => {
            if (!dragging) return;
            applyZoom({
                scale: zoomRef.current.scale,
                x: gestureRef.current.startX + (event.clientX - gestureRef.current.startClientX),
                y: gestureRef.current.startY + (event.clientY - gestureRef.current.startClientY),
            });
        };
        const onMouseUp = () => {
            dragging = false;
        };
        const onDoubleClick = (event: MouseEvent) => {
            event.preventDefault();
            toggleZoomAt(event.clientX, event.clientY);
        };

        el.addEventListener('touchstart', onTouchStart, { passive: false });
        el.addEventListener('touchmove', onTouchMove, { passive: false });
        el.addEventListener('touchend', onTouchEnd, { passive: false });
        el.addEventListener('touchcancel', onTouchEnd, { passive: false });
        el.addEventListener('wheel', onWheel, { passive: false });
        el.addEventListener('gesturestart', preventGesture);
        el.addEventListener('gesturechange', preventGesture);
        el.addEventListener('mousedown', onMouseDown);
        el.addEventListener('dblclick', onDoubleClick);
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);

        return () => {
            el.removeEventListener('touchstart', onTouchStart);
            el.removeEventListener('touchmove', onTouchMove);
            el.removeEventListener('touchend', onTouchEnd);
            el.removeEventListener('touchcancel', onTouchEnd);
            el.removeEventListener('wheel', onWheel);
            el.removeEventListener('gesturestart', preventGesture);
            el.removeEventListener('gesturechange', preventGesture);
            el.removeEventListener('mousedown', onMouseDown);
            el.removeEventListener('dblclick', onDoubleClick);
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
        };
    }, [applyZoom, isOpen, scrollerRef, toggleZoomAt, zoomToward]);

    return { zoom, zoomed, resetZoom };
}
