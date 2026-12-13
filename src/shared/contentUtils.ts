/** Matches a lone `TOTIMAGINI=N` marker (Blogger post body preamble). */
const TOT_IMMAGINI_RE = /^\s*TOTIMAGINI\s*=\s*(\d+)\s*$/i;

export type TotImmaginiExtract = {
    /** HTML with the marker element (and a following lone `<br>`) removed. */
    content: string;
    /** Parsed image count when a marker was present. */
    totImmagini: number | null;
};

/**
 * Finds a leaf `p` / `div` / `span` whose text is `TOTIMAGINI=N`, removes it
 * from the HTML, and returns the count for compact meta display.
 */
export function extractTotImmagini(html: string): TotImmaginiExtract {
    if (!html || !/TOTIMAGINI\s*=/i.test(html)) {
        return { content: html, totImmagini: null };
    }

    const doc = new DOMParser().parseFromString(html, 'text/html');
    const candidates = doc.body.querySelectorAll('p, div, span');
    let totImmagini: number | null = null;

    for (const el of candidates) {
        const text = el.textContent ?? '';
        const match = text.match(TOT_IMMAGINI_RE);
        if (!match) continue;

        // Skip wrappers that contain real nested markup (not just `<br>`).
        const childElements = [...el.children];
        if (childElements.some((child) => child.tagName !== 'BR')) continue;

        totImmagini = Number(match[1]);
        let sibling = el.nextSibling;
        el.remove();

        // Drop a following blank text node and/or a lone `<br>`.
        while (sibling && sibling.nodeType === Node.TEXT_NODE && !(sibling.textContent ?? '').trim()) {
            const next = sibling.nextSibling;
            sibling.parentNode?.removeChild(sibling);
            sibling = next;
        }
        if (sibling && sibling.nodeType === Node.ELEMENT_NODE && (sibling as Element).tagName === 'BR') {
            sibling.parentNode?.removeChild(sibling);
        }
        break;
    }

    return { content: doc.body.innerHTML, totImmagini };
}

/**
 * Extracts all image URLs from raw HTML content, handling both standard `src`
 * attributes and the Blogger-specific `data-info` attribute.
 *
 * Blogger's image editor stores higher-resolution URL variants in a `data-info`
 * attribute as a JSON-like array with single quotes (not standard JSON).
 * This function normalises those single quotes to double quotes before parsing,
 * falling back to `img.src` when the attribute is absent or malformed.
 *
 * @param html - Raw HTML string (e.g. post body content).
 * @returns Deduplicated array of image URLs.
 */
export function extractImageUrlsFromHtml(html: string): string[] {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const imgs = doc.querySelectorAll('img');
    const urls: string[] = [];

    for (const img of imgs) {
        if (!img.src) continue;

        try {
            // Blogger stores alternative URLs in data-info as a JS-style
            // array with single quotes, e.g. ['url1', 'url2']. Normalise
            // to valid JSON before parsing.
            const raw = img.getAttribute('data-info');
            if (raw) {
                const parsed = JSON.parse(raw.replace(/'([^']*)'/g, '"$1"'));
                if (Array.isArray(parsed)) {
                    urls.push(...parsed);
                    continue;
                }
            }
        } catch {
            // data-info wasn't valid JSON; fall through to img.src
        }

        urls.push(img.src);
    }

    // Deduplicate using a Set, which preserves insertion order.
    return [...new Set(urls)];
}
