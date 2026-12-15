/**
 * Runtime configuration shared across services.
 *
 * Loaded once and cached for the lifetime of the page. The config source differs
 * between development and production:
 * - Development: reads from hiddenEnv.json (gitignored) and Vite env vars.
 * - Production: reads from a #HiddenEnv DOM element injected by the Blogger theme.
 */
export interface Config {
    /** URL or path to the internal Blogger HTML page to scrape. */
    MAIN_POST_SOURCE_URL: string;
    /**
     * URL of the deployed Apps Script web app that proxies the Blogger API.
     * Only needed if the external post source is used.
     */
    APPS_SCRIPT_URL: string;
    /**
     * Permalink of the special NO_SHOW post that holds `#author_details_json`
     * (numeric label id → author display name). Empty disables the fetch.
     */
    AUTHOR_MAP_URL: string;
    /**
     * Blogger post id of the author-map post; excluded from the feed.
     * Empty disables id-based exclusion (label `NO_SHOW` still filters).
     */
    AUTHOR_MAP_POST_ID: string;
    /**
     * Permalink of the labels-catalog post (`#labels_catalog_json`).
     * Empty disables the `/labels` catalog fetch.
     */
    LABELS_CATALOG_URL: string;
    /**
     * Blogger post id of the labels catalog; excluded from the feed.
     * Label `LABELS_CATALOG` is also excluded.
     */
    LABELS_CATALOG_POST_ID: string;
}

/** Cached config to avoid re-parsing on every getConfig() call. */
let cachedConfig: Config | null = null;

function readHiddenEnvRaw(): { element: HTMLElement | null; raw: string | undefined } {
    const element = document.querySelector('#HiddenEnv') as HTMLElement | null;
    // Prefer getAttribute: dataset can lag/oddly coerce on some Blogger serializations.
    const raw = element?.getAttribute('data-info') ?? element?.dataset?.info ?? undefined;
    return { element, raw: raw ?? undefined };
}

/**
 * Theme order is: bootstrap widget → huge Blog1 HTML → #HiddenEnv at the end.
 * A warm jsDelivr cache can execute the module before the parser reaches
 * HiddenEnv, so getConfig must wait for DOMContentLoaded (and briefly poll).
 */
async function waitForHiddenEnv(): Promise<{ element: HTMLElement | null; raw: string | undefined }> {
    const first = readHiddenEnvRaw();
    if (first.element && (first.raw?.trim() ?? '') !== '') {
        return first;
    }

    if (document.readyState === 'loading') {
        await new Promise<void>((resolve) => {
            document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
        });
    }

    const afterDom = readHiddenEnvRaw();
    if (afterDom.element && (afterDom.raw?.trim() ?? '') !== '') {
        return afterDom;
    }

    // Blogger sometimes finishes widgets after DOMContentLoaded.
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
        await new Promise<void>((resolve) => {
            window.setTimeout(resolve, 50);
        });
        const next = readHiddenEnvRaw();
        if (next.element && (next.raw?.trim() ?? '') !== '') {
            return next;
        }
    }

    return readHiddenEnvRaw();
}

/**
 * Loads the app configuration from the appropriate source.
 *
 * In development (import.meta.env.DEV), the config comes from two places:
 * 1. `hiddenEnv.json` — a gitignored file in the project root containing
 *    secrets like APPS_SCRIPT_URL.
 * 2. Vite env vars (`VITE_*`) — for values that can be committed.
 *
 * In production, the Blogger theme template injects a `<div id="HiddenEnv">`
 * element whose `data-info` attribute contains a JSON string with the config.
 * This avoids exposing secrets in the built JS bundle.
 */
async function loadConfig(): Promise<Config> {
    if (import.meta.env.DEV) {
        const hiddenConfig = await import('../../hiddenEnv.json');
        const file = hiddenConfig.default as unknown as Record<string, string>;
        const envAppsScript = import.meta.env.VITE_APPS_SCRIPT_URL;
        const fileAppsScript = file['APPS_SCRIPT_URL'];
        return {
            MAIN_POST_SOURCE_URL: import.meta.env.VITE_MAIN_POST_SOURCE_URL || 'examplePostSource.html',
            APPS_SCRIPT_URL: envAppsScript || fileAppsScript || '',
            // Prefer a same-origin fixture so offline/`examplePostSource.html`
            // still resolves author chips without hitting the private blog.
            AUTHOR_MAP_URL:
                import.meta.env.VITE_AUTHOR_MAP_URL
                || file['AUTHOR_MAP_URL']
                || 'exampleAuthorMap.html',
            AUTHOR_MAP_POST_ID:
                import.meta.env.VITE_AUTHOR_MAP_POST_ID
                || file['AUTHOR_MAP_POST_ID']
                || '4732512091661955026',
            LABELS_CATALOG_URL:
                import.meta.env.VITE_LABELS_CATALOG_URL
                || file['LABELS_CATALOG_URL']
                || 'exampleLabelsCatalog.html',
            LABELS_CATALOG_POST_ID:
                import.meta.env.VITE_LABELS_CATALOG_POST_ID
                || file['LABELS_CATALOG_POST_ID']
                || '4732512091661955999',
        };
    }

    // Production: wait for #HiddenEnv (may still be below Blog1 while we boot).
    const { raw } = await waitForHiddenEnv();
    let parsed: Partial<Config> = {};
    try {
        parsed = raw ? JSON.parse(raw) : {};
    } catch {
        parsed = {};
    }

    // Never fall back to another blogspot host — cross-origin fetch is blocked
    // by CORS, and private blogs 302 to blogin without ACAO.
    const authorMapFromEnv = (parsed.AUTHOR_MAP_URL ?? '').trim();
    const main = (parsed.MAIN_POST_SOURCE_URL ?? '').trim();
    let authorMapUrl = authorMapFromEnv;
    if (!authorMapUrl && typeof window !== 'undefined' && window.location?.origin) {
        authorMapUrl = `${window.location.origin}/2026/12/noshow.html`;
    }

    return {
        MAIN_POST_SOURCE_URL: main,
        APPS_SCRIPT_URL: parsed.APPS_SCRIPT_URL ?? '',
        AUTHOR_MAP_URL: authorMapUrl,
        AUTHOR_MAP_POST_ID: parsed.AUTHOR_MAP_POST_ID || '',
        LABELS_CATALOG_URL: parsed.LABELS_CATALOG_URL ?? '',
        LABELS_CATALOG_POST_ID: parsed.LABELS_CATALOG_POST_ID ?? '',
    };
}

/**
 * Returns the app configuration, loading it on first call and caching thereafter.
 * Safe to call multiple times from any module — the async load only happens once.
 */
export async function getConfig(): Promise<Config> {
    if (!cachedConfig) {
        cachedConfig = await loadConfig();
    }
    return cachedConfig;
}
