import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
    getLabelsCatalog,
    type CatalogLabel,
} from '../services/labelsCatalogService.ts';
import {
    authorsToMap,
    getSiteMeta,
    resolveAuthorLabel,
} from '../services/siteMetaService.ts';
import { parseLabelParams } from '../shared/utils.ts';
import { PostsContainer } from './PostsContainer';

/** Fixed row height for windowed catalog rendering (px). */
const ROW_HEIGHT = 44;
const OVERSCAN = 8;
const POPUP_EDGE = 8;

/**
 * Compact multi-select label picker (`/labels`).
 * Typeahead checklist popup + selected chips; Search keeps results on this
 * route (`/labels?label=…`) and renders the feed inline below.
 */
export function LabelsSearchPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [catalog, setCatalog] = useState<CatalogLabel[]>([]);
    const [authorMap, setAuthorMap] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('');
    const [selected, setSelected] = useState<string[]>(() => parseLabelParams(searchParams));
    const [popupOpen, setPopupOpen] = useState(false);

    const inputWrapRef = useRef<HTMLDivElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const [popupPos, setPopupPos] = useState({ top: 0, left: 0, width: 0 });

    const activeFeedLabels = useMemo(() => parseLabelParams(searchParams), [searchParams]);
    const activeFeedKey = activeFeedLabels.join('\0');
    const showFeed = activeFeedLabels.length > 0;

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

    // Sync chips when label query changes (ignore unrelated params like ?img=).
    useEffect(() => {
        setSelected(activeFeedKey ? activeFeedKey.split('\0') : []);
    }, [activeFeedKey]);

    const filterQuery = filter.trim();

    /** Full catalog ordered by post frequency (highest first), same as the old always-on list. */
    const catalogByFrequency = useMemo(() => {
        return [...catalog].sort((a, b) => {
            const countDiff = (b.count ?? 0) - (a.count ?? 0);
            if (countDiff !== 0) return countDiff;
            return a.name.localeCompare(b.name);
        });
    }, [catalog]);

    const filtered = useMemo(() => {
        const q = filterQuery.toLowerCase();
        if (!q) return catalogByFrequency;
        return catalogByFrequency.filter((entry) => {
            const display = resolveAuthorLabel(entry.name, authorMap);
            return (
                entry.name.toLowerCase().includes(q)
                || display.toLowerCase().includes(q)
            );
        });
    }, [catalogByFrequency, filterQuery, authorMap]);

    const selectedSet = useMemo(() => new Set(selected), [selected]);

    const openPopup = () => {
        if (!loading && catalog.length > 0) setPopupOpen(true);
    };

    const repositionPopup = () => {
        const anchor = inputWrapRef.current?.getBoundingClientRect();
        if (!anchor) return;
        const vw = window.innerWidth;
        const width = Math.min(anchor.width, vw - POPUP_EDGE * 2);
        let left = anchor.left;
        if (left + width > vw - POPUP_EDGE) left = vw - POPUP_EDGE - width;
        if (left < POPUP_EDGE) left = POPUP_EDGE;
        setPopupPos({
            top: anchor.bottom + POPUP_EDGE,
            left,
            width,
        });
    };

    useLayoutEffect(() => {
        if (!popupOpen) return;
        repositionPopup();
    }, [popupOpen, filtered.length]);

    useEffect(() => {
        if (!popupOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setPopupOpen(false);
                setFilter('');
            }
        };
        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node;
            if (inputWrapRef.current?.contains(target)) return;
            if (popupRef.current?.contains(target)) return;
            setPopupOpen(false);
            setFilter('');
        };
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('scroll', repositionPopup, true);
        window.addEventListener('resize', repositionPopup);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('scroll', repositionPopup, true);
            window.removeEventListener('resize', repositionPopup);
        };
    }, [popupOpen]);

    const toggle = (name: string) => {
        setSelected((prev) => (
            prev.includes(name)
                ? prev.filter((label) => label !== name)
                : [...prev, name]
        ));
    };

    const runSearch = () => {
        if (selected.length === 0) return;
        const next = new URLSearchParams();
        for (const label of selected) {
            const trimmed = label.trim();
            if (trimmed) next.append('label', trimmed);
        }
        // Drop gallery/showing leftovers; keep the picker route.
        setSearchParams(next, { replace: false });
        setFilter('');
        setPopupOpen(false);
    };

    const clearAll = () => {
        setSelected([]);
        setFilter('');
        setPopupOpen(false);
        if (activeFeedLabels.length > 0 || searchParams.toString() !== '') {
            setSearchParams({}, { replace: true });
        }
    };

    return (
        <div className="text-ink-text">
            <section className="mb-4 border border-ink-border bg-ink-elevated rounded-ink p-3 sm:p-4">
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 sm:items-center">
                    <div ref={inputWrapRef} className="relative flex-1 min-w-0">
                        <input
                            type="search"
                            value={filter}
                            onChange={(event) => {
                                setFilter(event.target.value);
                                openPopup();
                            }}
                            onFocus={openPopup}
                            onClick={openPopup}
                            placeholder="Add labels…"
                            className="ink-input w-full"
                            aria-label="Add labels"
                            aria-expanded={popupOpen}
                            aria-controls={popupOpen ? 'labels-typeahead' : undefined}
                            autoComplete="off"
                        />
                    </div>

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
                            onClick={clearAll}
                            disabled={selected.length === 0 && !showFeed}
                        >
                            Clear
                        </button>
                    </div>
                </div>

                {selected.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3" aria-label="Selected labels">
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

                {loading && (
                    <p className="m-0 mt-3 text-ink-muted text-sm">Loading labels…</p>
                )}
                {!loading && catalog.length === 0 && (
                    <p className="m-0 mt-3 text-ink-muted text-sm">No labels catalog available.</p>
                )}
            </section>

            {popupOpen && createPortal(
                <div
                    ref={popupRef}
                    id="labels-typeahead"
                    style={{
                        position: 'fixed',
                        top: popupPos.top,
                        left: popupPos.left,
                        width: popupPos.width,
                        zIndex: 60,
                    }}
                    className="rounded-ink border border-ink-strong bg-ink-panel shadow-lg overflow-hidden"
                >
                    {filtered.length === 0 ? (
                        <p className="m-0 px-3 py-3 text-ink-muted text-sm">
                            No labels match the filter.
                        </p>
                    ) : (
                        <VirtualCatalogList
                            items={filtered}
                            selectedSet={selectedSet}
                            authorMap={authorMap}
                            onToggle={toggle}
                            maxHeightClass="max-h-[min(16rem,40vh)]"
                        />
                    )}
                </div>,
                document.body,
            )}

            {showFeed && <PostsContainer />}
        </div>
    );
}

function VirtualCatalogList({
    items,
    selectedSet,
    authorMap,
    onToggle,
    maxHeightClass = 'max-h-[min(28rem,60vh)]',
}: {
    items: CatalogLabel[];
    selectedSet: Set<string>;
    authorMap: Record<string, string>;
    onToggle: (name: string) => void;
    maxHeightClass?: string;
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
            className={`${maxHeightClass} overflow-y-auto bg-ink-bg`}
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
