import type { Post } from '../types/Post';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { extractImageUrlsFromHtml, extractTotImmagini } from '../shared/contentUtils';
import { getMappedAuthor } from '../services/authorMapService';
import { toFeedImageUrl } from '../shared/imageUtils';
import {
    dateStyles,
    feedArticleStyles,
    feedProseStyles,
    feedTitleStyles,
    labelStyles,
    labelsPopupStyles,
    labelsRowStyles,
    labelsTrackCenteredStyles,
    labelsTrackClippedStyles,
    metaContainerStyles,
    metaRowStyles,
    moreButtonStyles,
    totImmaginiStyles,
} from '../shared/articleStyles';

interface PostCardProps {
    post: Post;
    /** Called when an image inside the post content is clicked, with all image URLs in the post. */
    onImageClick: (imageUrl: string[]) => void;
    /** Numeric label id → author display name (from the NO_SHOW map post). */
    authorMap?: Record<string, string>;
}

/**
 * Displays a single blog post as a full-viewport ink frame.
 *
 * Layout (top to bottom):
 * 1. Title (truncated with ellipsis) → `/post/:id`
 * 2. Metadata: optional author byline, date + image count
 * 3. Rendered HTML content (from Blogger's post body)
 * 4. Remaining labels (author chip omitted when promoted to byline)
 *
 * Image click handling uses event delegation: a single click listener on the
 * content container checks if the click target is an `<a>` wrapping an `<img>`,
 * and if so, opens the image gallery modal with all post images.
 */
export function PostCard({ post, onImageClick, authorMap = {} }: PostCardProps) {
    const contentRef = useRef<HTMLDivElement>(null);
    const labelsRowRef = useRef<HTMLDivElement>(null);
    const labelsTrackRef = useRef<HTMLDivElement>(null);
    /** Whether the single-row label track clips content (shows trailing +). */
    const [overflows, setOverflows] = useState(false);
    /** Overlay popup listing every label when + is clicked. */
    const [labelsOpen, setLabelsOpen] = useState(false);
    const { content: bodyHtml, totImmagini } = useMemo(
        () => extractTotImmagini(post.content),
        [post.content],
    );
    const author = useMemo(
        () => getMappedAuthor(post.labels, authorMap),
        [post.labels, authorMap],
    );
    /** Category chips only — mapped author is shown in the byline instead. */
    const categoryLabels = useMemo(
        () => (author ? post.labels.slice(1) : post.labels),
        [author, post.labels],
    );

    // Measure overflow whenever labels / author names / layout width change.
    useEffect(() => {
        const track = labelsTrackRef.current;
        if (!track) return;

        const measure = () => {
            setOverflows(track.scrollWidth > track.clientWidth + 1);
        };
        measure();

        const observer = typeof ResizeObserver !== 'undefined'
            ? new ResizeObserver(measure)
            : null;
        observer?.observe(track);
        window.addEventListener('resize', measure);
        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', measure);
        };
    }, [categoryLabels, labelsOpen]);

    // Close the labels popup on Escape / outside click.
    // (Popup state resets on remount — MemoizedPostCard is keyed by post.id.)
    useEffect(() => {
        if (!labelsOpen) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setLabelsOpen(false);
        };
        const onPointerDown = (event: MouseEvent | PointerEvent) => {
            const row = labelsRowRef.current;
            if (row && !row.contains(event.target as Node)) {
                setLabelsOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('pointerdown', onPointerDown);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('pointerdown', onPointerDown);
        };
    }, [labelsOpen]);

    /**
     * Rewrite Blogger <img> src to a moderate feed size so cards do not pull
     * full-resolution originals. Gallery click still uses raw HTML URLs and
     * upgrades via toFullImageUrl in ImageModal.
     */
    useEffect(() => {
        const contentDiv = contentRef.current;
        if (!contentDiv) return;

        const images = contentDiv.querySelectorAll('img');
        images.forEach((img) => {
            const current = img.getAttribute('src') || img.src;
            if (!current) return;
            const feedUrl = toFeedImageUrl(current);
            if (feedUrl !== current) {
                img.setAttribute('src', feedUrl);
            }
            // Drop srcset so the browser does not prefer a larger candidate.
            if (img.hasAttribute('srcset')) {
                img.removeAttribute('srcset');
            }
        });
    }, [bodyHtml]);

    /**
     * Delegated click listener on the content container.
     * When an `<a>` wrapping an `<img>` is clicked, extracts all image URLs
     * from the post content and opens the image gallery modal.
     *
     * Event delegation is used instead of per-image listeners because the
     * content is injected via dangerouslySetInnerHTML, so we can't attach
     * React event handlers to inner elements.
     */
    useEffect(() => {
        const contentDiv = contentRef.current;
        if (!contentDiv) return;

        const handleClick = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            const link = target.closest('a');
            const img = target.closest('img') ?? target.querySelector('img');
            if (!link || !img) return;

            event.preventDefault();
            onImageClick(extractImageUrlsFromHtml(bodyHtml));
        };

        contentDiv.addEventListener('click', handleClick);
        return () => contentDiv.removeEventListener('click', handleClick);
    }, [bodyHtml, onImageClick]);

    return (
        <article className={feedArticleStyles} tabIndex={-1} style={{ outline: 'none' }}>
            <h2 className={feedTitleStyles} title={post.title}>
                <Link
                    to={`/post/${encodeURIComponent(post.id)}`}
                    state={{ post }}
                    className="ink-title-link"
                >
                    {post.title}
                </Link>
            </h2>

            <div className={metaContainerStyles}>
                <div className={metaRowStyles}>
                    <span className={dateStyles}>
                        {new Date(
                            /^\d{4}-\d{2}-\d{2}$/.test(post.datePublished)
                                ? `${post.datePublished}T12:00:00`
                                : post.datePublished,
                        ).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            ...(/^\d{4}-\d{2}-\d{2}$/.test(post.datePublished)
                                ? {}
                                : { hour: '2-digit' as const, minute: '2-digit' as const }),
                        })}
                    </span>
                    {totImmagini != null && (
                        <span
                            className={totImmaginiStyles}
                            title={`${totImmagini} images`}
                            aria-label={`${totImmagini} images`}
                        >
                            {totImmagini}
                        </span>
                    )}
                </div>
                {author && (
                    <Link
                        to={`/?label=${encodeURIComponent(author.id)}`}
                        className="ink-author-link"
                        title={`Posts by ${author.name}`}
                        onClick={(event) => event.stopPropagation()}
                    >
                        {author.name}
                    </Link>
                )}
            </div>

            <div ref={contentRef} className={feedProseStyles}>
                <div dangerouslySetInnerHTML={{ __html: bodyHtml }} />
            </div>

            {/*
              Category labels under the post body (author is in the byline when mapped).
              When chips overflow, a trailing + opens an overlay with the full set.
            */}
            {categoryLabels.length > 0 && (
                <div ref={labelsRowRef} className={`${labelsRowStyles} shrink-0 mt-3 pt-3 border-t border-ink-border`}>
                    <div
                        ref={labelsTrackRef}
                        className={overflows ? labelsTrackClippedStyles : labelsTrackCenteredStyles}
                    >
                        {categoryLabels.map((label, index) => (
                            <Link
                                key={`${label}-${index}`}
                                to={`/?label=${encodeURIComponent(label)}`}
                                className={labelStyles}
                                title={`Posts labeled ${label}`}
                                onClick={(event) => event.stopPropagation()}
                            >
                                {label}
                            </Link>
                        ))}
                    </div>
                    {overflows && (
                        <button
                            type="button"
                            className={moreButtonStyles}
                            aria-expanded={labelsOpen}
                            aria-label={labelsOpen ? 'Hide all labels' : 'Show all labels'}
                            onClick={(event) => {
                                event.stopPropagation();
                                setLabelsOpen((open) => !open);
                            }}
                        >
                            +
                        </button>
                    )}
                    {labelsOpen && (
                        <div className={labelsPopupStyles} role="dialog" aria-label="All labels">
                            {categoryLabels.map((label, index) => (
                                <Link
                                    key={`popup-${label}-${index}`}
                                    to={`/?label=${encodeURIComponent(label)}`}
                                    className={labelStyles}
                                    title={`Posts labeled ${label}`}
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        setLabelsOpen(false);
                                    }}
                                >
                                    {label}
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </article>
    );
}
