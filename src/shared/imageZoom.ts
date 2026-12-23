/** Resting scale: image fitted in the modal, page sizes unchanged. */
export const IMAGE_ZOOM_MIN = 1;
/** Hard cap so pinch / wheel cannot explode the bitmap. */
export const IMAGE_ZOOM_MAX = 5;
/** Double-tap / double-click target when leaving rest scale. */
export const IMAGE_ZOOM_TOGGLE = 2.5;
/** Treat tiny scale drift as still unzoomed so gallery nav can resume. */
export const IMAGE_ZOOM_EPSILON = 0.02;
/** Pixel slop used to tell a tap from a pan. */
export const IMAGE_TAP_SLOP_PX = 12;
/** Max delay between taps for double-tap zoom. */
export const IMAGE_DOUBLE_TAP_MS = 280;

export interface ImageZoomState {
    scale: number;
    x: number;
    y: number;
}

export const IMAGE_ZOOM_REST: ImageZoomState = { scale: IMAGE_ZOOM_MIN, x: 0, y: 0 };

/**
 * True when the image is magnified enough that gallery swipe / arrow nav
 * must stay off, and a one-finger drag should pan instead.
 */
export function isImageZoomed(scale: number): boolean {
    return scale > IMAGE_ZOOM_MIN + IMAGE_ZOOM_EPSILON;
}

export function clampScale(scale: number): number {
    if (!Number.isFinite(scale)) return IMAGE_ZOOM_MIN;
    return Math.min(IMAGE_ZOOM_MAX, Math.max(IMAGE_ZOOM_MIN, scale));
}

/**
 * Keep the magnified image covering the viewport as much as possible.
 * `imageWidth` / `imageHeight` are the fitted (scale 1) layout size.
 */
export function clampPan(
    panX: number,
    panY: number,
    scale: number,
    imageWidth: number,
    imageHeight: number,
    viewWidth: number,
    viewHeight: number,
): { x: number; y: number } {
    if (!isImageZoomed(scale)) return { x: 0, y: 0 };
    const maxX = Math.max(0, (imageWidth * scale - viewWidth) / 2);
    const maxY = Math.max(0, (imageHeight * scale - viewHeight) / 2);
    const x = Math.min(maxX, Math.max(-maxX, panX));
    const y = Math.min(maxY, Math.max(-maxY, panY));
    // Avoid `-0` so callers / tests can compare against a plain 0 origin.
    return { x: x === 0 ? 0 : x, y: y === 0 ? 0 : y };
}

/**
 * Scale around a focal point expressed in view-center coordinates so the
 * pixel under the fingers / cursor stays put.
 */
export function panAfterZoom(
    prevScale: number,
    nextScale: number,
    panX: number,
    panY: number,
    focalX: number,
    focalY: number,
): { x: number; y: number } {
    if (prevScale <= 0) return { x: panX, y: panY };
    const ratio = nextScale / prevScale;
    return {
        x: focalX - (focalX - panX) * ratio,
        y: focalY - (focalY - panY) * ratio,
    };
}

export function clampZoomState(
    next: ImageZoomState,
    imageWidth: number,
    imageHeight: number,
    viewWidth: number,
    viewHeight: number,
): ImageZoomState {
    const scale = clampScale(next.scale);
    if (!isImageZoomed(scale)) return IMAGE_ZOOM_REST;
    const pan = clampPan(next.x, next.y, scale, imageWidth, imageHeight, viewWidth, viewHeight);
    return { scale, x: pan.x, y: pan.y };
}

export function touchDistance(
    ax: number,
    ay: number,
    bx: number,
    by: number,
): number {
    return Math.hypot(ax - bx, ay - by);
}

export function touchMidpoint(
    ax: number,
    ay: number,
    bx: number,
    by: number,
): { x: number; y: number } {
    return { x: (ax + bx) / 2, y: (ay + by) / 2 };
}

/** Convert a client point into coordinates relative to the view center. */
export function focalFromClient(
    clientX: number,
    clientY: number,
    viewLeft: number,
    viewTop: number,
    viewWidth: number,
    viewHeight: number,
): { x: number; y: number } {
    return {
        x: clientX - viewLeft - viewWidth / 2,
        y: clientY - viewTop - viewHeight / 2,
    };
}

/**
 * Lock page pinch-zoom while the modal is open, preserving the scale the
 * page already had so closing the gallery restores the same layout size.
 */
export function lockedViewportContent(currentScale: number): string {
    const scale = Number.isFinite(currentScale) && currentScale > 0 ? currentScale : 1;
    const rounded = Math.round(scale * 1000) / 1000;
    return `width=device-width, initial-scale=${rounded}, maximum-scale=${rounded}`;
}
