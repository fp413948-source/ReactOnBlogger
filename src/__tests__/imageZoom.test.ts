import { describe, expect, it } from 'vitest';
import {
    IMAGE_ZOOM_MAX,
    IMAGE_ZOOM_MIN,
    IMAGE_ZOOM_REST,
    clampPan,
    clampScale,
    clampZoomState,
    isImageZoomed,
    lockedViewportContent,
    panAfterZoom,
} from '../shared/imageZoom';

describe('isImageZoomed', () => {
    it('treats rest scale as unzoomed so gallery navigation stays enabled', () => {
        expect(isImageZoomed(IMAGE_ZOOM_MIN)).toBe(false);
        expect(isImageZoomed(1.01)).toBe(false);
    });

    it('treats a real magnification as zoomed so gallery navigation can lock', () => {
        expect(isImageZoomed(1.05)).toBe(true);
        expect(isImageZoomed(2.5)).toBe(true);
    });
});

describe('clampScale', () => {
    it('keeps scale inside the modal zoom range', () => {
        expect(clampScale(0.2)).toBe(IMAGE_ZOOM_MIN);
        expect(clampScale(9)).toBe(IMAGE_ZOOM_MAX);
        expect(clampScale(2)).toBe(2);
    });
});

describe('clampPan', () => {
    it('snaps pan to origin when the image is not zoomed', () => {
        expect(clampPan(40, -20, 1, 200, 200, 300, 300)).toEqual({ x: 0, y: 0 });
    });

    it('limits pan so a zoomed image cannot be dragged fully off-screen', () => {
        const pan = clampPan(999, -999, 2, 200, 100, 200, 200);
        // scaled 400x200 in a 200x200 view → max pan 100 x, 0 y
        expect(pan).toEqual({ x: 100, y: 0 });
    });
});

describe('panAfterZoom', () => {
    it('keeps the focal point stable while scaling up', () => {
        const next = panAfterZoom(1, 2, 0, 0, 50, -20);
        expect(next.x).toBe(-50);
        expect(next.y).toBe(20);
    });
});

describe('clampZoomState', () => {
    it('returns rest state when scale falls back to 1', () => {
        expect(clampZoomState({ scale: 1.005, x: 12, y: 8 }, 200, 200, 300, 300)).toEqual(IMAGE_ZOOM_REST);
    });
});

describe('lockedViewportContent', () => {
    it('pins max scale to the page scale that was active when the modal opened', () => {
        expect(lockedViewportContent(1)).toBe('width=device-width, initial-scale=1, maximum-scale=1');
        expect(lockedViewportContent(1.25)).toBe('width=device-width, initial-scale=1.25, maximum-scale=1.25');
    });
});
