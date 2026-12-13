import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import {
    buildLabelFeedPath,
    getSiteMeta,
    type NavEntry,
    type SiteNav,
} from '../services/siteMetaService.ts';

const EMPTY_NAV: SiteNav = { fav: [], new: [], type: [] };

const navLinkStyles = [
    'no-underline', 'text-ink-muted', 'text-sm', 'font-medium', 'tracking-wide',
    'px-2', 'py-1.5', 'rounded-ink',
    'hover:text-ink-accent', 'transition-colors',
    'focus:outline-none', 'focus-visible:ring-2', 'focus-visible:ring-[var(--focus-ring)]',
].join(' ');

/**
 * Top navigation bar:
 * - Brand / Home → `/` with feed reset
 * - Curated FAV / NEW / Type dropdowns from the NO_SHOW site-meta post
 * - Labels → `/labels` multi-select picker
 * - Follow → `/source/external`
 *
 * Dropdown menus are portaled to `document.body` so they are not clipped by
 * CollapsibleHeader's `overflow: hidden` collapse shell.
 */
export function NavBar() {
    const navigate = useNavigate();
    const [nav, setNav] = useState<SiteNav>(EMPTY_NAV);

    useEffect(() => {
        let cancelled = false;
        getSiteMeta().then((meta) => {
            if (!cancelled) setNav(meta.nav);
        });
        return () => {
            cancelled = true;
        };
    }, []);

    const goHome = (event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        navigate('/', { state: { resetFeed: Date.now() } });
    };


    return (
        <nav className="border-b border-ink-border bg-transparent py-3 flex justify-between items-end flex-wrap gap-x-6 gap-y-3 text-ink-text">
            <Link
                to="/"
                className="font-display text-2xl sm:text-3xl font-semibold tracking-tight no-underline text-ink-text hover:text-ink-accent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-ink"
                onClick={goHome}
            >
                REACT On Blogger
            </Link>
            <div className="flex gap-1 sm:gap-2 items-center flex-wrap justify-end">
                <Link
                    to="/"
                    className={navLinkStyles}
                    onClick={goHome}
                >
                    Home
                </Link>
                <NavDropdown label="FAV" items={nav.fav} />
                <NavDropdown label="NEW" items={nav.new} />
                <NavDropdown label="Type" items={nav.type} />
                <Link to="/labels" className={navLinkStyles}>
                    Labels
                </Link>
                <Link to="/source/external" className={navLinkStyles}>
                    Follow
                </Link>
            </div>
        </nav>
    );
}

function NavDropdown({ label, items }: { label: string; items: NavEntry[] }) {
    const [open, setOpen] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const [menuPos, setMenuPos] = useState({ top: 0, right: 0 });

    useLayoutEffect(() => {
        if (!open || !buttonRef.current) return;
        const rect = buttonRef.current.getBoundingClientRect();
        setMenuPos({
            top: rect.bottom + 8,
            right: Math.max(8, window.innerWidth - rect.right),
        });
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
        };
        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node;
            if (buttonRef.current?.contains(target)) return;
            if (menuRef.current?.contains(target)) return;
            setOpen(false);
        };
        const onReposition = () => {
            if (!buttonRef.current) return;
            const rect = buttonRef.current.getBoundingClientRect();
            setMenuPos({
                top: rect.bottom + 8,
                right: Math.max(8, window.innerWidth - rect.right),
            });
        };
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('scroll', onReposition, true);
        window.addEventListener('resize', onReposition);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('scroll', onReposition, true);
            window.removeEventListener('resize', onReposition);
        };
    }, [open]);

    if (items.length === 0) return null;

    return (
        <div className="relative">
            <button
                ref={buttonRef}
                type="button"
                className={[
                    navLinkStyles,
                    'bg-transparent border-0 cursor-pointer font-sans',
                    open ? 'text-ink-accent' : '',
                ].join(' ')}
                aria-expanded={open}
                aria-haspopup="menu"
                onClick={() => setOpen((value) => !value)}
            >
                {label} ▾
            </button>
            {open && createPortal(
                <div
                    ref={menuRef}
                    role="menu"
                    style={{
                        position: 'fixed',
                        top: menuPos.top,
                        right: menuPos.right,
                        zIndex: 60,
                    }}
                    className="min-w-[12rem] max-w-[min(20rem,calc(100vw-2rem))] rounded-ink border border-ink-strong bg-ink-panel p-1"
                >
                    <ul className="m-0 list-none p-0">
                        {items.map((item) => (
                            <li key={`${item.title}-${item.labels.join('\0')}`}>
                                <Link
                                    role="menuitem"
                                    to={buildLabelFeedPath(item.labels)}
                                    className="block no-underline text-ink-text text-sm font-medium px-3 py-2 rounded-ink hover:bg-ink-elevated hover:text-ink-accent transition-colors whitespace-nowrap overflow-hidden text-ellipsis"
                                    onClick={() => setOpen(false)}
                                >
                                    {item.title}
                                    {typeof item.count === 'number' ? (
                                        <span className="ml-2 text-ink-faint font-normal">({item.count})</span>
                                    ) : null}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>,
                document.body,
            )}
        </div>
    );
}
