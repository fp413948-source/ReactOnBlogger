/** Matches common image file extensions at the end of a URL path. */
const imageExtensions = /\.(jpg|jpeg|png|gif|webp|bmp|svg|ico)$/i;

/** Path size token used by Blogger (`/s640/photo.jpg`). */
const PATH_SIZE_SEGMENT = /^s\d+$/i;
/** Path height token (`/h400/...`). */
const PATH_H_SEGMENT = /^h\d+$/i;

/** Moderate size for feed cards (enough for ~60vh contain). */
export const FEED_IMAGE_SIZE = 640;
/** Query-width used when the URL uses `=w…` style. */
export const FEED_IMAGE_WIDTH = 800;

/**
 * Whether a gallery slide should attach a real `src` (nearby-first loading).
 * Default radius `1` → current ± one neighbour (max 3 concurrent downloads).
 */
export function isImageInLoadWindow(
    index: number,
    focusIndex: number,
    radius = 1,
): boolean {
    return Math.abs(index - focusIndex) <= radius;
}

function isBloggerImageHost(hostname: string): boolean {
    return hostname.includes('blogger.googleusercontent.com')
        || hostname.includes('googleusercontent.com');
}

/**
 * Full-resolution Blogger URL for the modal gallery.
 * - Path style `/s640/photo.jpg` → strip size+filename (CDN original)
 * - Theme-style `/h400` → `/h10000`, `=w300` → `=w10000`
 */
export function toFullImageUrl(url: string): string {
    try {
        let normalized = url
            .replace(/\/h\d+/gi, '/h10000')
            .replace(/=w\d+/gi, '=w10000');

        const urlObj = new URL(normalized);
        if (!isBloggerImageHost(urlObj.hostname) || !urlObj.pathname.includes('/img/')) {
            return normalized;
        }

        const segments = urlObj.pathname.split('/').filter((segment) => segment.length > 0);
        const lastSegment = segments[segments.length - 1];
        if (imageExtensions.test(lastSegment) && segments.length >= 2) {
            const sizeSeg = segments[segments.length - 2];
            if (PATH_SIZE_SEGMENT.test(sizeSeg) || PATH_H_SEGMENT.test(sizeSeg)) {
                urlObj.pathname = `/${segments.slice(0, -2).join('/')}`;
                return urlObj.toString();
            }
        }
        return urlObj.toString();
    } catch {
        console.warn('Failed to parse URL:', url);
        return url;
    }
}

/**
 * Moderate-resolution Blogger URL for feed cards.
 * Rewrites size tokens to s640 / w800 / h400; leaves non-Blogger URLs alone.
 */
export function toFeedImageUrl(url: string): string {
    try {
        const urlObj = new URL(url);
        if (!isBloggerImageHost(urlObj.hostname)) {
            return url;
        }

        // Query / fragment style: =w300-h200 → =w800
        if (/=w\d+/i.test(urlObj.href)) {
            return url
                .replace(/=w\d+/gi, `=w${FEED_IMAGE_WIDTH}`)
                .replace(/\/h\d+/gi, `/h${Math.round(FEED_IMAGE_SIZE * 0.625)}`);
        }

        if (!urlObj.pathname.includes('/img/')) {
            return url.replace(/\/h\d+/gi, '/h400');
        }

        const segments = urlObj.pathname.split('/').filter((segment) => segment.length > 0);
        const lastSegment = segments[segments.length - 1];

        // …/s1200/photo.jpg → …/s640/photo.jpg
        if (imageExtensions.test(lastSegment) && segments.length >= 2) {
            const sizeIdx = segments.length - 2;
            if (PATH_SIZE_SEGMENT.test(segments[sizeIdx])) {
                segments[sizeIdx] = `s${FEED_IMAGE_SIZE}`;
                urlObj.pathname = `/${segments.join('/')}`;
                return urlObj.toString();
            }
            if (PATH_H_SEGMENT.test(segments[sizeIdx])) {
                segments[sizeIdx] = 'h400';
                urlObj.pathname = `/${segments.join('/')}`;
                return urlObj.toString();
            }
        }

        // Bare /h400 path tokens anywhere in the path
        urlObj.pathname = urlObj.pathname.replace(/\/h\d+/gi, '/h400');
        // Size-only segments without filename: /s1600/ → /s640/
        urlObj.pathname = urlObj.pathname.replace(/\/s\d+(?=\/|$)/gi, `/s${FEED_IMAGE_SIZE}`);

        return urlObj.toString();
    } catch {
        console.warn('Failed to parse URL:', url);
        return url;
    }
}

/**
 * @deprecated Prefer `toFullImageUrl`. Kept for existing call sites/tests.
 */
export function preprocessBloggerImageUrl(url: string): string {
    return toFullImageUrl(url);
}
