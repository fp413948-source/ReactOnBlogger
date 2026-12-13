/** Matches common image file extensions at the end of a URL path. */
const imageExtensions = /\.(jpg|jpeg|png|gif|webp|bmp|svg|ico)$/i;

/** Path size token used by Blogger (`/s640/photo.jpg`). */
const PATH_SIZE_SEGMENT = /^s\d+$/i;
/** Path height token (`/h400/...`). */
const PATH_H_SEGMENT = /^h\d+$/i;
/** Path width token (`/w10000/` — lh3.googleusercontent.com style). */
const PATH_W_SEGMENT = /^w\d+$/i;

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
            .replace(/\/w\d+(?=\/|$)/gi, '/w10000')
            .replace(/=w\d+/gi, '=w10000');

        const urlObj = new URL(normalized);
        if (!isBloggerImageHost(urlObj.hostname)) {
            return normalized;
        }
        // Non-/img/ hosts (e.g. lh3 …/w10000/) are done after the path w/h rewrite above.
        if (!urlObj.pathname.includes('/img/')) {
            return normalized;
        }

        const segments = urlObj.pathname.split('/').filter((segment) => segment.length > 0);
        const lastSegment = segments[segments.length - 1];
        if (imageExtensions.test(lastSegment) && segments.length >= 2) {
            const sizeSeg = segments[segments.length - 2];
            if (
                PATH_SIZE_SEGMENT.test(sizeSeg)
                || PATH_H_SEGMENT.test(sizeSeg)
                || PATH_W_SEGMENT.test(sizeSeg)
            ) {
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
                .replace(/\/h\d+/gi, `/h${Math.round(FEED_IMAGE_SIZE * 0.625)}`)
                .replace(/\/w\d+(?=\/|$)/gi, `/w${FEED_IMAGE_WIDTH}`);
        }

        // lh3-style paths often have no `/img/` — only `/w10000/` (or /h…) size tokens.
        if (!urlObj.pathname.includes('/img/')) {
            return url
                .replace(/\/w\d+(?=\/|$)/gi, `/w${FEED_IMAGE_WIDTH}`)
                .replace(/\/h\d+/gi, '/h400');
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
            if (PATH_W_SEGMENT.test(segments[sizeIdx])) {
                segments[sizeIdx] = `w${FEED_IMAGE_WIDTH}`;
                urlObj.pathname = `/${segments.join('/')}`;
                return urlObj.toString();
            }
        }

        // Bare size tokens anywhere in the path
        urlObj.pathname = urlObj.pathname.replace(/\/h\d+/gi, '/h400');
        urlObj.pathname = urlObj.pathname.replace(/\/w\d+(?=\/|$)/gi, `/w${FEED_IMAGE_WIDTH}`);
        // Size-only segments without filename: /s1600/ → /s640/
        urlObj.pathname = urlObj.pathname.replace(/\/s\d+(?=\/|$)/gi, `/s${FEED_IMAGE_SIZE}`);

        return urlObj.toString();
    } catch {
        console.warn('Failed to parse URL:', url);
        return url;
    }
}

/**
 * Rewrite every `<img src>` in post HTML to a feed-sized URL and drop `srcset`.
 * Prefer this at render time so the first paint never requests `/w10000/` originals.
 */
export function rewriteFeedImagesInHtml(html: string): string {
    if (!html || !/<img\b/i.test(html)) return html;

    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('img').forEach((img) => {
        const current = img.getAttribute('src');
        if (!current) return;
        const feedUrl = toFeedImageUrl(current);
        if (feedUrl !== current) {
            img.setAttribute('src', feedUrl);
        }
        if (img.hasAttribute('srcset')) {
            img.removeAttribute('srcset');
        }
    });
    return doc.body.innerHTML;
}

/**
 * Make Blogger (and other) embeds fill the card: drop fixed width/height attrs,
 * set an aspect-ratio (attrs when sane, else 16/9).
 */
export function rewriteFeedIframesInHtml(html: string): string {
    if (!html || !/<iframe\b/i.test(html)) return html;

    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('iframe').forEach((iframe) => {
        const w = Number.parseInt(iframe.getAttribute('width') || '', 10);
        const h = Number.parseInt(iframe.getAttribute('height') || '', 10);
        const ratio = w > 0 && h > 0 ? h / w : NaN;
        // Extremely wide Blogger chrome sizes (e.g. 1000×320) read as a tiny strip;
        // fall back to 16/9 so the player can use vertical space.
        const aspect = Number.isFinite(ratio) && ratio >= 0.4 && ratio <= 1
            ? `${w} / ${h}`
            : '16 / 9';
        iframe.style.aspectRatio = aspect;
        iframe.removeAttribute('width');
        iframe.removeAttribute('height');
    });

    return doc.body.innerHTML;
}

/**
 * @deprecated Prefer `toFullImageUrl`. Kept for existing call sites/tests.
 */
export function preprocessBloggerImageUrl(url: string): string {
    return toFullImageUrl(url);
}
