import { getConfig } from '../shared/config.ts';

/** Label on the hidden labels-catalog post (also excluded from the feed). */
export const LABELS_CATALOG_META_LABEL = 'LABELS_CATALOG';

const parser = new DOMParser();

export interface CatalogLabel {
    name: string;
    count?: number;
}

export interface LabelsCatalog {
    updated?: string;
    labels: CatalogLabel[];
}

const EMPTY_CATALOG: LabelsCatalog = { labels: [] };

let cachedCatalog: LabelsCatalog | null = null;
let loadPromise: Promise<LabelsCatalog> | null = null;

function asFiniteNumber(value: unknown): number | undefined {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() !== '') {
        const n = Number(value);
        if (Number.isFinite(n)) return n;
    }
    return undefined;
}

function parseCatalogLabel(raw: unknown): CatalogLabel | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const row = raw as Record<string, unknown>;
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    if (!name) return null;
    const entry: CatalogLabel = { name };
    const count = asFiniteNumber(row.count);
    if (count !== undefined) entry.count = count;
    return entry;
}

/** Parses the `#labels_catalog_json` document. */
export function parseLabelsCatalogFromJson(raw: unknown): LabelsCatalog {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...EMPTY_CATALOG };
    const doc = raw as Record<string, unknown>;
    const updated = typeof doc.updated === 'string' ? doc.updated : undefined;
    const labels = Array.isArray(doc.labels)
        ? doc.labels.map(parseCatalogLabel).filter((entry): entry is CatalogLabel => entry != null)
        : [];
    return { updated, labels };
}

/** Extracts and parses `#labels_catalog_json` from a Blogger HTML page. */
export function parseLabelsCatalogFromHtml(html: string): LabelsCatalog {
    const doc = parser.parseFromString(html, 'text/html');
    const el = doc.querySelector('#labels_catalog_json');
    const text = el?.textContent?.trim() ?? '';
    if (!text) return { ...EMPTY_CATALOG };
    try {
        return parseLabelsCatalogFromJson(JSON.parse(text));
    } catch (err) {
        console.error('Failed to parse #labels_catalog_json:', err);
        return { ...EMPTY_CATALOG };
    }
}

/**
 * Fetches and caches the labels catalog from `LABELS_CATALOG_URL`.
 * Returns empty catalog when the URL is empty or the fetch/parse fails.
 */
export async function getLabelsCatalog(): Promise<LabelsCatalog> {
    if (cachedCatalog) return cachedCatalog;
    if (loadPromise) return loadPromise;

    loadPromise = (async () => {
        try {
            const { LABELS_CATALOG_URL } = await getConfig();
            if (!LABELS_CATALOG_URL) {
                cachedCatalog = { ...EMPTY_CATALOG };
                return cachedCatalog;
            }
            const response = await fetch(LABELS_CATALOG_URL);
            if (!response.ok) {
                throw new Error(`Labels catalog HTTP ${response.status}`);
            }
            const html = await response.text();
            cachedCatalog = parseLabelsCatalogFromHtml(html);
            return cachedCatalog;
        } catch (err) {
            console.error('Failed to load labels catalog:', err);
            cachedCatalog = { ...EMPTY_CATALOG };
            return cachedCatalog;
        } finally {
            loadPromise = null;
        }
    })();

    return loadPromise;
}

/** Test helper: clear the module cache between cases. */
export function resetLabelsCatalogCacheForTests(): void {
    cachedCatalog = null;
    loadPromise = null;
}
