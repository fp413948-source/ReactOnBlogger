import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

/** Top / bottom zones and travel needed to show/hide — fraction of window height. */
const VIEWPORT_FRACTION = 0.1;

type ScrollDir = 'up' | 'down';

/**
 * Fixed header that hides on sustained scroll-down and shows on sustained scroll-up.
 *
 * Rules:
 * - Direction change → reset travel counter to 0
 * - Scrolling up while hidden → accumulate travel; at ≥10vh → show
 * - Scrolling down while visible → accumulate travel; at ≥10vh → hide
 * - Within 10vh of page top → always show
 * - Within 10vh of page bottom → always hide
 *
 * Hide uses transform on a fixed panel; a constant spacer keeps feed layout stable.
 */
export function CollapsibleHeader({ children }: { children: React.ReactNode }) {
    const ticking = useRef(false);
    const isCollapsed = useRef(false);
    const spacerRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const measureRef = useRef<HTMLDivElement>(null);
    /** Last scrollY sample (for delta / direction). */
    const lastScrollY = useRef(0);
    /** Current scroll direction; null until the first non-zero delta. */
    const direction = useRef<ScrollDir | null>(null);
    /** Distance traveled in the current direction since the last direction change. */
    const travel = useRef(0);

    const syncSpacerHeight = useCallback((height: number) => {
        if (spacerRef.current) {
            spacerRef.current.style.height = `${height}px`;
        }
    }, []);

    const measure = useCallback(() => {
        const el = measureRef.current;
        if (!el) return;
        const next = el.offsetHeight;
        if (next > 0) syncSpacerHeight(next);
    }, [syncSpacerHeight]);

    const applyCollapsed = useCallback((collapse: boolean) => {
        if (collapse === isCollapsed.current) return;
        isCollapsed.current = collapse;
        travel.current = 0;

        const panel = panelRef.current;
        if (!panel) return;

        // Keep translateX(-50%) for column centering; only the Y component hides.
        panel.style.transform = collapse ? 'translate(-50%, -100%)' : 'translate(-50%, 0)';
        panel.style.opacity = collapse ? '0' : '1';
        panel.style.pointerEvents = collapse ? 'none' : '';
        panel.setAttribute('aria-hidden', collapse ? 'true' : 'false');
    }, []);

    const evaluateScroll = useCallback(() => {
        const scrollY = window.scrollY;
        const vh = window.innerHeight || 1;
        const threshold = VIEWPORT_FRACTION * vh;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
        const delta = scrollY - lastScrollY.current;
        lastScrollY.current = scrollY;

        // Less than 10vh from the top of the scrollable page → always show.
        if (scrollY <= threshold) {
            direction.current = null;
            travel.current = 0;
            applyCollapsed(false);
            return;
        }

        // Less than 10vh from the bottom of the scrollable page → always hide.
        if (maxScroll > threshold * 2 && scrollY >= maxScroll - threshold) {
            direction.current = null;
            travel.current = 0;
            applyCollapsed(true);
            return;
        }

        if (delta === 0) return;

        const nextDir: ScrollDir = delta > 0 ? 'down' : 'up';

        // As soon as direction changes, reset the counting.
        if (direction.current !== nextDir) {
            direction.current = nextDir;
            travel.current = 0;
        }

        travel.current += Math.abs(delta);

        // Scrolling up → if hidden, count to show.
        if (nextDir === 'up' && isCollapsed.current && travel.current >= threshold) {
            applyCollapsed(false);
            return;
        }

        // Scrolling down → if showing, count to hide.
        if (nextDir === 'down' && !isCollapsed.current && travel.current >= threshold) {
            applyCollapsed(true);
        }
    }, [applyCollapsed]);

    const handleScroll = useCallback(() => {
        if (ticking.current) return;
        requestAnimationFrame(() => {
            evaluateScroll();
            ticking.current = false;
        });
        ticking.current = true;
    }, [evaluateScroll]);

    useLayoutEffect(() => {
        measure();
        lastScrollY.current = window.scrollY;
        direction.current = null;
        travel.current = 0;
        evaluateScroll();
    }, [measure, evaluateScroll]);

    useEffect(() => {
        const el = measureRef.current;
        const observer = typeof ResizeObserver !== 'undefined' && el
            ? new ResizeObserver(() => measure())
            : null;
        if (el) observer?.observe(el);

        window.addEventListener('scroll', handleScroll, { passive: true });
        window.addEventListener('resize', measure);
        return () => {
            observer?.disconnect();
            window.removeEventListener('scroll', handleScroll);
            window.removeEventListener('resize', measure);
        };
    }, [handleScroll, measure]);

    return (
        <>
            <div ref={spacerRef} className="app-sticky-spacer" aria-hidden />
            <div ref={panelRef} className="app-sticky-chrome app-sticky-chrome--fixed">
                <div ref={measureRef}>
                    {children}
                </div>
            </div>
        </>
    );
}
