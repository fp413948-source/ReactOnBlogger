import { useEffect, useState } from 'react';

interface ScrollToTopButtonProps {
    /** Pixel threshold from the top at which the button appears. @default 300 */
    threshold?: number;
}

/**
 * Floating "scroll to top" button that appears in the bottom-right corner
 * once the user scrolls past a threshold (default 300px). Uses smooth
 * scrolling for a polished return-to-top animation.
 */
export function ScrollToTopButton({ threshold = 300 }: ScrollToTopButtonProps) {
    const [showButton, setShowButton] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setShowButton(window.scrollY > threshold);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, [threshold]);

    const scrollToTop = () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth',
        });
    };

    if (!showButton) return null;

    return (
        <button
            type="button"
            onClick={scrollToTop}
            className="fixed bottom-4 right-4 z-50 ink-btn p-3 text-ink-muted hover:text-ink-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            aria-label="Scroll to top"
        >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
            </svg>
        </button>
    );
}
