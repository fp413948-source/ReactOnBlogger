import { describe, it, expect } from 'vitest';
import {
    FEED_IMAGE_SIZE,
    FEED_IMAGE_WIDTH,
    isImageInLoadWindow,
    preprocessBloggerImageUrl,
    toFeedImageUrl,
    toFullImageUrl,
    rewriteFeedImagesInHtml,
    rewriteFeedIframesInHtml,
} from '../shared/imageUtils';

describe('toFullImageUrl / preprocessBloggerImageUrl', () => {
    it('removes last two path segments from blogger image URLs', () => {
        const url = 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiqD/s640/photo.jpg';
        const result = toFullImageUrl(url);
        expect(result).toBe('https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiqD');
        expect(preprocessBloggerImageUrl(url)).toBe(result);
    });

    it('upgrades theme-style h400 and =w300 tokens', () => {
        expect(toFullImageUrl('https://example.com/x/h400/y.jpg').includes('/h10000/')).toBe(true);
        expect(toFullImageUrl('https://lh3.googleusercontent.com/img/abc=w300-h200')).toContain(`=w10000`);
    });

    it('returns original URL for non-blogger URLs without size tokens', () => {
        const url = 'https://example.com/image.jpg';
        expect(toFullImageUrl(url)).toBe(url);
    });

    it('returns original URL for blogger URLs without image extension in last segment', () => {
        const url = 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/data';
        expect(toFullImageUrl(url)).toBe(url);
    });

    it('handles uppercase image extensions', () => {
        const url = 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiqD/s640/photo.JPG';
        expect(toFullImageUrl(url)).toBe('https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiqD');
    });

    it('returns original URL on malformed input', () => {
        expect(toFullImageUrl('not-a-url')).toBe('not-a-url');
    });
});

describe('toFeedImageUrl', () => {
    it('rewrites path size segments to s640', () => {
        const url = 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiqD/s1600/photo.jpg';
        expect(toFeedImageUrl(url)).toBe(
            `https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiqD/s${FEED_IMAGE_SIZE}/photo.jpg`,
        );
    });

    it('rewrites =w… query widths to the feed width', () => {
        const url = 'https://lh3.googleusercontent.com/img/abc=w300-h200';
        expect(toFeedImageUrl(url)).toContain(`=w${FEED_IMAGE_WIDTH}`);
    });

    it('rewrites /h400-style path tokens to h400', () => {
        const url = 'https://blogger.googleusercontent.com/img/b/x/h1200/y';
        expect(toFeedImageUrl(url)).toContain('/h400/');
    });

    it('rewrites lh3 /w10000/ path tokens (no /img/) to feed width', () => {
        const url =
            'https://lh3.googleusercontent.com/-hCdAbLDVdIE/ax0Shz3f3HI/AAAAAAALmug/8BBQFYsLjUI7L9-3qmhg8_yzFI5BT5EigCNcBGAsYHQ/w10000/';
        expect(toFeedImageUrl(url)).toContain(`/w${FEED_IMAGE_WIDTH}/`);
        expect(toFeedImageUrl(url)).not.toContain('/w10000/');
    });

    it('leaves non-blogger URLs unchanged', () => {
        const url = 'https://example.com/image.jpg';
        expect(toFeedImageUrl(url)).toBe(url);
    });

    it('returns original URL on malformed input', () => {
        expect(toFeedImageUrl('not-a-url')).toBe('not-a-url');
    });
});

describe('rewriteFeedImagesInHtml', () => {
    it('rewrites img src w10000 tokens inside HTML before paint', () => {
        const html =
            '<div class="separator"><img src="https://lh3.googleusercontent.com/-x/y/z/w10000/" width="400"></div>';
        const out = rewriteFeedImagesInHtml(html);
        expect(out).toContain(`/w${FEED_IMAGE_WIDTH}/`);
        expect(out).not.toContain('/w10000/');
    });
});

describe('rewriteFeedIframesInHtml', () => {
    it('sets 16/9 when Blogger size attrs are an extreme wide strip', () => {
        const html =
            '<iframe class="b-hbp-video" width="1000" height="320" src="https://www.blogger.com/video.g?token=abc&origin=x.blogspot.com"></iframe>';
        const out = rewriteFeedIframesInHtml(html);
        expect(out).toMatch(/aspect-ratio:\s*16\s*\/\s*9/i);
        expect(out).not.toMatch(/width="1000"/);
        expect(out).not.toMatch(/height="320"/);
    });
});

describe('isImageInLoadWindow', () => {
    it('includes the focused slide and neighbours within radius', () => {
        expect(isImageInLoadWindow(2, 2, 1)).toBe(true);
        expect(isImageInLoadWindow(1, 2, 1)).toBe(true);
        expect(isImageInLoadWindow(3, 2, 1)).toBe(true);
        expect(isImageInLoadWindow(0, 2, 1)).toBe(false);
        expect(isImageInLoadWindow(4, 2, 1)).toBe(false);
    });

    it('defaults radius to 1', () => {
        expect(isImageInLoadWindow(0, 0)).toBe(true);
        expect(isImageInLoadWindow(1, 0)).toBe(true);
        expect(isImageInLoadWindow(2, 0)).toBe(false);
    });
});
