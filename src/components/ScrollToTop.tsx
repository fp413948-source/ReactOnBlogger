import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Scroll the window to the top on real navigation (route or label change).
 * Ignores feed bookmark noise (`showing`, `img`) so scroll-sync does not yank to top.
 */
function navigationKey(pathname: string, search: string): string {
    const params = new URLSearchParams(search);
    params.delete('showing');
    params.delete('img');
    const rest = params.toString();
    return rest ? `${pathname}?${rest}` : pathname;
}

export function ScrollToTop() {
    const { pathname, search } = useLocation();
    const key = navigationKey(pathname, search);

    useEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }, [key]);

    return null;
}
