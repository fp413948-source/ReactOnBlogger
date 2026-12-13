/**
 * Full-page loading indicator shown while posts are being fetched.
 * Uses a CSS border-spinner animation with Tailwind's animate-spin utility.
 * Displayed at full viewport height on initial load, or as a compact inline
 * indicator when loading additional pages.
 */
export function LoadingSpinner() {
    return (
        <div className="flex flex-col items-center justify-center min-h-[12rem] text-ink-muted font-sans">
            <div
                className="w-10 h-10 border-2 border-ink-border border-t-ink-accent rounded-full animate-spin mb-4"
                aria-hidden
            />
            <p className="text-sm tracking-wide">Loading posts…</p>
        </div>
    );
}
