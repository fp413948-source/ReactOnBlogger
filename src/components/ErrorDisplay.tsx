interface ErrorDisplayProps {
    /** Error message to display. */
    error: string | null;
}

/**
 * Inline error display with a retry button.
 * Shown below the post list when a fetch fails (e.g., network error, CORS).
 * Retry simply reloads the page to reset all state, which is the safest
 * recovery path since partial state could be inconsistent.
 */
export function ErrorDisplay({ error }: ErrorDisplayProps) {
    return (
        <div className="flex flex-col items-center justify-center text-ink-text text-center p-5 border border-ink-border bg-ink-elevated rounded-ink">
            <p className="text-ink-muted m-0">Error: {error}</p>
            <button
                type="button"
                onClick={() => window.location.reload()}
                className="ink-btn ink-btn--primary mt-5"
            >
                Retry
            </button>
        </div>
    );
}
