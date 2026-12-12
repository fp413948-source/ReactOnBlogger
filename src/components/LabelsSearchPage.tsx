import { useEffect, useMemo, useState } from 'react';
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

/**
 * Multi-select label picker (`/labels`).
 * Loads the hidden labels catalog, optionally pre-checks `?label=` from the
 * current URL, then navigates to `/?label=A&label=B` (AND search).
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
        <section className="rounded-xl bg-black/40 backdrop-blur-md p-4 sm:p-6 mb-8 text-white text-left">
            <h1 className="m-0 mb-2 text-2xl font-bold">Labels</h1>
            <p className="m-0 mb-4 text-white/70 text-sm">
                Select one or more labels, then search (AND).
            </p>

            <div className="flex flex-col sm:flex-row gap-3 mb-4">
                <input
                    type="search"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    placeholder="Filter labels…"
                    className="flex-1 rounded-lg border border-white/20 bg-black/30 px-3 py-2 text-white placeholder:text-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                    aria-label="Filter labels"
                />
                <div className="flex gap-2">
                    <button
                        type="button"
                        className="rounded-lg bg-white/15 px-4 py-2 font-semibold hover:bg-white/25 transition-colors disabled:opacity-40"
                        onClick={runSearch}
                        disabled={selected.length === 0}
                    >
                        Search
                    </button>
                    <button
                        type="button"
                        className="rounded-lg bg-white/10 px-4 py-2 font-semibold hover:bg-white/20 transition-colors disabled:opacity-40"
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
                                className="rounded-full bg-gradient-to-r from-purple-500 to-indigo-600 px-3 py-1 text-xs font-medium hover:opacity-90"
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
                <p className="m-0 text-white/60">Loading labels…</p>
            ) : catalog.length === 0 ? (
                <p className="m-0 text-white/60">No labels catalog available.</p>
            ) : (
                <ul
                    className="m-0 list-none p-0 max-h-[min(28rem,60vh)] overflow-y-auto rounded-lg border border-white/15 divide-y divide-white/10"
                    role="listbox"
                    aria-multiselectable="true"
                    aria-label="Catalog labels"
                >
                    {filtered.map((entry) => {
                        const checked = selected.includes(entry.name);
                        const display = resolveAuthorLabel(entry.name, authorMap);
                        return (
                            <li key={entry.name}>
                                <label className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-white/10 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggle(entry.name)}
                                        className="accent-purple-500"
                                    />
                                    <span className="flex-1 font-medium">
                                        {display}
                                        {display !== entry.name ? (
                                            <span className="ml-2 text-white/45 text-xs font-normal">
                                                ({entry.name})
                                            </span>
                                        ) : null}
                                    </span>
                                    {typeof entry.count === 'number' ? (
                                        <span className="text-white/55 text-sm">({entry.count})</span>
                                    ) : null}
                                </label>
                            </li>
                        );
                    })}
                    {filtered.length === 0 && (
                        <li className="px-3 py-4 text-white/55 text-sm">No labels match the filter.</li>
                    )}
                </ul>
            )}
        </section>
    );
}
