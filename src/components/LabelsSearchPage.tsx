import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    getLabelsCatalog,
    type CatalogLabel,
} from '../services/labelsCatalogService.ts';
import {
    authorsToMap,
    buildLabelFeedPath,
    getSiteMeta,
    resolveAuthorLabel,
} from '../services/siteMetaService.ts';
import { parseLabelParams } from '../shared/utils.ts';

/** Fixed row height for windowed catalog rendering (px). */
const ROW_HEIGHT = 44;
const OVERSCAN = 8;

/**
 * Multi-select label picker (`/labels`).
 * Loads the hidden labels catalog, optionally pre-checks `?label=` from the
 * current URL, then navigates to `/?label=A&label=B` (AND search).
 *
 * The catalog list is windowed: only rows near the scrollport mount, so large
 * production catalogs stay usable on mobile.
 */
export function LabelsSearchPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [catalog, setCatalog] = useState<CatalogLabel[]>([]);
    const [authorMap, setAuthorMap] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('');
    const [selected, setSelected] = useState<string[]>(() => parseLabelParams(searchParams));

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const [labelsCatalog, siteMeta] = await Promise.all([
                    getLabelsCatalog(),
                    getSiteMeta(),
                ]);
                if (cancelled) return;
                setCatalog(labelsCatalog.labels);
                setAuthorMap(authorsToMap(siteMeta.authors));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    const filtered = useMemo(() => {
        const q = filter.trim().toLowerCase();
        if (!q) return catalog;
        return catalog.filter((entry) => {
            const display = resolveAuthorLabel(entry.name, authorMap);
            return (
                entry.name.toLowerCase().includes(q)
                || display.toLowerCase().includes(q)
            );
        });
    }, [catalog, filter, authorMap]);

    const selectedSet = useMemo(() => new Set(selected), [selected]);

    const toggle = (name: string) => {
        setSelected((prev) => (
            prev.includes(name)
                ? prev.filter((label) => label !== name)
                : [...prev, name]
        ));
    };

    const runSearch = () => {
        navigate(buildLabelFeedPath(selected));
    };

    return (
        <section className="mb-8 border border-ink-border bg-ink-elevated rounded-ink p-4 sm:p-6 text-ink-text text-left">
            <header className="mb-5 border-b border-ink-border pb-4">
                <h1 className="m-0 mb-2 font-display text-2xl sm:text-3xl font-semibold tracking-tight">
                    Labels
                </h1>
                <p className="m-0 text-ink-muted text-sm">
                    Select one or more labels, then search (AND).
                </p>
            </header>

            <div className="flex flex-col sm:flex-row gap-3 mb-4">
                <input
                    type="search"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    placeholder="Filter labels…"
                    className="ink-input flex-1"
                    aria-label="Filter labels"
                />
                <div className="flex gap-2 shrink-0">
                    <button
                        type="button"
                        className="ink-btn ink-btn--primary"
                        onClick={runSearch}
                        disabled={selected.length === 0}
                    >
                        Search
                    </button>
                    <button
                        type="button"
                        className="ink-btn"
                        onClick={() => setSelected([])}
                        disabled={selected.length === 0}
                    >
                        Clear
                    </button>
                </div>
            </div>

            {selected.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4" aria-label="Selected labels">
                    {selected.map((name) => {
                        const display = resolveAuthorLabel(name, authorMap);
                        return (
                            <button
                                key={name}
                                type="button"
                                className="ink-label"
                                onClick={() => toggle(name)}
                                title={display !== name ? name : undefined}
                            >
                                {display} ×
                            </button>
                        );
                    })}
                </div>
            )}

            {loading ? (
                <p className="m-0 text-ink-muted">Loading labels…</p>
            ) : catalog.length === 0 ? (
                <p className="m-0 text-ink-muted">No labels catalog available.</p>
            ) : filtered.length === 0 ? (
                <p className="m-0 px-3 py-4 text-ink-muted text-sm border border-ink-border rounded-ink bg-ink-bg">
                    No labels match the filter.
                </p>
            ) : (
                <VirtualCatalogList
                    items={filtered}
                    selectedSet={selectedSet}
                    authorMap={authorMap}
                    onToggle={toggle}
                />
            )}
        </section>
    );
}

function VirtualCatalogList({
    items,
    selectedSet,
    authorMap,
    onToggle,
}: {
    items: CatalogLabel[];
    selectedSet: Set<string>;
    authorMap: Record<string, string>;
    onToggle: (name: string) => void;
}) {
    const scrollerRef = useRef<HTMLDivElement>(null);
    const [scrollTop, setScrollTop] = useState(0);
    const [viewportH, setViewportH] = useState(ROW_HEIGHT * 10);

    useLayoutEffect(() => {
        const el = scrollerRef.current;
        if (!el) return;
        const sync = () => {
            setScrollTop(el.scrollTop);
            setViewportH(el.clientHeight || ROW_HEIGHT * 10);
        };
        sync();
        const ro = typeof ResizeObserver !== 'undefined'
            ? new ResizeObserver(() => sync())
            : null;
        ro?.observe(el);
        el.addEventListener('scroll', sync, { passive: true });
        return () => {
            ro?.disconnect();
            el.removeEventListener('scroll', sync);
        };
    }, [items.length]);

    const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
    const visible = Math.ceil(viewportH / ROW_HEIGHT) + OVERSCAN * 2;
    const end = Math.min(items.length, start + visible);
    const slice = items.slice(start, end);

    return (
        <div
            ref={scrollerRef}
            className="max-h-[min(28rem,60vh)] overflow-y-auto border border-ink-border rounded-ink bg-ink-bg"
            role="listbox"
            aria-multiselectable="true"
            aria-label="Catalog labels"
        >
            <ul
                className="m-0 list-none p-0 relative"
                style={{ height: items.length * ROW_HEIGHT }}
            >
                {slice.map((entry, offset) => {
                    const index = start + offset;
                    const checked = selectedSet.has(entry.name);
                    const display = resolveAuthorLabel(entry.name, authorMap);
                    return (
                        <li
                            key={entry.name}
                            className="absolute left-0 right-0 border-b border-ink-border box-border"
                            style={{ top: index * ROW_HEIGHT, height: ROW_HEIGHT }}
                        >
                            <label className="flex items-center gap-3 h-full px-3 cursor-pointer hover:bg-ink-panel transition-colors">
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => onToggle(entry.name)}
                                    className="accent-[var(--accent)]"
                                />
                                <span className="flex-1 min-w-0 font-medium text-ink-text truncate">
                                    {display}
                                    {display !== entry.name ? (
                                        <span className="ml-2 text-ink-faint text-xs font-normal">
                                            ({entry.name})
                                        </span>
                                    ) : null}
                                </span>
                                {typeof entry.count === 'number' ? (
                                    <span className="text-ink-faint text-sm shrink-0">({entry.count})</span>
                                ) : null}
                            </label>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
