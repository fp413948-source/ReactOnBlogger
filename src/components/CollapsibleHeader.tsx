import { useCallback, useEffect, useRef } from 'react';

/**
 * A sticky header that collapses (hides its children) when the user scrolls down
 * past 50 px and expands when they scroll back up.
 *
 * Height follows the nav content (no fixed 50px clip). Collapse still uses
 * direct DOM writes via ref + rAF so scroll frames skip React re-renders.
 */
export function CollapsibleHeader({ children }: { children: React.ReactNode }) {
    /** Tracks the previous scrollY to determine scroll direction. */
    const lastScrollY = useRef(0);
    /**
     * Guards against scheduling multiple rAF callbacks per frame.
     * When a rAF is already scheduled, subsequent scroll events are ignored
     * until the callback fires.
     */
    const ticking = useRef(false);
    /** Current collapsed state, tracked outside React to avoid re-renders. */
    const isCollapsed = useRef(false);
    const containerRef = useRef<HTMLDivElement>(null);
    /** Natural expanded height measured from content. */
    const expandedHeight = useRef<number | null>(null);

    const measureExpanded = useCallback(() => {
        const el = containerRef.current;
        if (!el || isCollapsed.current) return;
        expandedHeight.current = el.scrollHeight;
    }, []);

    const handleScroll = useCallback(() => {
        if (ticking.current) return;
        requestAnimationFrame(() => {
            const currentScrollY = window.scrollY;
            // Collapse when scrolling down past 50px; expand when scrolling up.
            const shouldCollapse = currentScrollY > 50 && currentScrollY > lastScrollY.current;

            if (shouldCollapse !== isCollapsed.current) {
                isCollapsed.current = shouldCollapse;
                const el = containerRef.current;
                if (el) {
                    if (shouldCollapse) {
                        if (expandedHeight.current == null) {
                            expandedHeight.current = el.scrollHeight;
                        }
                        el.style.height = '0';
                        el.style.paddingTop = '0';
                        el.style.paddingBottom = '0';
                        el.style.opacity = '0';
                        el.style.pointerEvents = 'none';
                    } else {
                        el.style.height = expandedHeight.current
                            ? `${expandedHeight.current}px`
                            : '';
                        el.style.paddingTop = '';
                        el.style.paddingBottom = '';
                        el.style.opacity = '1';
                        el.style.pointerEvents = '';
                        // After transition, clear fixed height so wrap/resize can grow.
                        window.setTimeout(() => {
                            if (!isCollapsed.current && containerRef.current) {
                                containerRef.current.style.height = '';
                                measureExpanded();
                            }
                        }, 220);
                    }
                }
            }

            lastScrollY.current = currentScrollY;
            ticking.current = false;
        });
        ticking.current = true;
    }, [measureExpanded]);

    useEffect(() => {
        measureExpanded();
        const el = containerRef.current;
        const observer = typeof ResizeObserver !== 'undefined' && el
            ? new ResizeObserver(() => {
                if (!isCollapsed.current) measureExpanded();
            })
            : null;
        if (el) observer?.observe(el);

        window.addEventListener('scroll', handleScroll, { passive: true });
        window.addEventListener('resize', measureExpanded);
        return () => {
            observer?.disconnect();
            window.removeEventListener('scroll', handleScroll);
            window.removeEventListener('resize', measureExpanded);
        };
    }, [handleScroll, measureExpanded]);

    return (
        <div className="app-sticky-chrome">
            <div
                ref={containerRef}
                className="overflow-hidden transition-[height,opacity,padding] duration-200 ease-in-out"
            >
                {children}
            </div>
        </div>
    );
}
