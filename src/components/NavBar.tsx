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
 * - Brand → `/` with feed reset
 * - Curated FAV / NEW / Type dropdowns from the NO_SHOW site-meta post
 * - Labels → `/labels` multi-select picker
 * - Follow → `/source/external`
 *
 * Dropdown menus are portaled to `document.body` so they are not clipped by
 * CollapsibleHeader's `overflow: hidden` collapse shell.
 */
const BRAND_LABEL = 'BlogAsArchive';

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
        <nav className="border-b border-ink-border bg-transparent py-3 flex flex-col items-center gap-y-3 md:flex-row md:justify-between md:items-end md:gap-x-6 text-ink-text">
            <Link
                to="/"
                className="font-display text-[1.375rem] sm:text-[1.75rem] font-semibold tracking-tight no-underline text-ink-text hover:text-ink-accent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-ink"
                onClick={goHome}
            >
                {BRAND_LABEL}
            </Link>
            <div className="flex gap-1 sm:gap-2 items-center flex-wrap justify-center md:justify-end">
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

const MENU_EDGE = 8;

/** Prefer right-align to the trigger, then clamp so the menu stays in the viewport. */
function computeMenuPos(
    button: DOMRect,
    menuWidth: number,
): { top: number; right: number } {
    const top = button.bottom + MENU_EDGE;
    const vw = window.innerWidth;
    const maxWidth = Math.max(0, vw - MENU_EDGE * 2);
    const width = Math.min(menuWidth > 0 ? menuWidth : 0, maxWidth);
    // Align menu's right edge with the button's right edge.
    let right = vw - button.right;
    if (width > 0) {
        const left = vw - right - width;
        if (left < MENU_EDGE) {
            right = vw - width - MENU_EDGE;
        }
    }
    right = Math.min(Math.max(right, MENU_EDGE), vw - MENU_EDGE);
    return { top, right };
}

function NavDropdown({ label, items }: { label: string; items: NavEntry[] }) {
    const [open, setOpen] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const [menuPos, setMenuPos] = useState({ top: 0, right: 0 });

    const reposition = () => {
        if (!buttonRef.current) return;
        const button = buttonRef.current.getBoundingClientRect();
        const menuWidth = menuRef.current?.getBoundingClientRect().width ?? 0;
        setMenuPos(computeMenuPos(button, menuWidth));
    };

    useLayoutEffect(() => {
        if (!open) return;
        reposition();
    }, [open, items]);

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
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('scroll', reposition, true);
        window.addEventListener('resize', reposition);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('scroll', reposition, true);
            window.removeEventListener('resize', reposition);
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
