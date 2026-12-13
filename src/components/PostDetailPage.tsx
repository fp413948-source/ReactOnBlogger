import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Post } from '../types/Post.ts';
import { extractImageUrlsFromHtml, extractTotImmagini } from '../shared/contentUtils.ts';
import { toFeedImageUrl } from '../shared/imageUtils.ts';
import { getMappedAuthor } from '../services/authorMapService.ts';
import { authorsToMap, getSiteMeta } from '../services/siteMetaService.ts';
import { getCachedPost, rememberPosts } from '../services/postSessionCache.ts';
import { ImageModal } from './ImageModal.tsx';
import {
    dateStyles,
    detailArticleStyles,
    detailProseStyles,
    detailTitleStyles,
    emptyStateStyles,
    labelStyles,
    labelsWrapStyles,
    metaContainerStyles,
    metaRowStyles,
    totImmaginiStyles,
} from '../shared/articleStyles.ts';

type DetailLocationState = {
    post?: Post;
};

function formatPostDate(datePublished: string): string {
    const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(datePublished);
    return new Date(
        dayOnly ? `${datePublished}T12:00:00` : datePublished,
    ).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        ...(dayOnly ? {} : { hour: '2-digit' as const, minute: '2-digit' as const }),
    });
}

/**
 * Resolve a post for `/post/:postId` from router state (preferred) or session cache.
 */
export function resolveDetailPost(
    postId: string | undefined,
    statePost: Post | undefined,
): Post | undefined {
    if (!postId) return undefined;
    if (statePost && statePost.id === postId) return statePost;
    return getCachedPost(postId);
}

/**
 * Dedicated single-post article view (not the feed PostCard).
 * Full wrapping title, all labels expanded, session-first data.
 */
export function PostDetailPage() {
    const { postId } = useParams<{ postId: string }>();
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const locationState = location.state as DetailLocationState | null;
    const decodedId = postId ? decodeURIComponent(postId) : undefined;

    const post = useMemo(
        () => resolveDetailPost(decodedId, locationState?.post),
        [decodedId, locationState?.post],
    );

    const { content: bodyHtml, totImmagini } = useMemo(
        () => extractTotImmagini(post?.content ?? ''),
        [post?.content],
    );

    const [authorMap, setAuthorMap] = useState<Record<string, string>>({});
    const author = useMemo(
        () => (post ? getMappedAuthor(post.labels, authorMap) : null),
        [post, authorMap],
    );
    const categoryLabels = useMemo(
        () => (post ? (author ? post.labels.slice(1) : post.labels) : []),
        [post, author],
    );
    const [modalImageUrl, setModalImageUrl] = useState<string[] | null>(null);
    const galleryUrlsRef = useRef<string[] | null>(null);
    const contentRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (locationState?.post) rememberPosts([locationState.post]);
    }, [locationState?.post]);

    useEffect(() => {
        let cancelled = false;
        getSiteMeta().then((meta) => {
            if (!cancelled) setAuthorMap(authorsToMap(meta.authors));
        });
        return () => {
            cancelled = true;
        };
    }, []);

    const openImageModal = useCallback((urls: string[]) => {
        if (urls.length === 0) return;
        galleryUrlsRef.current = urls;
        setSearchParams((prev) => {
            if (prev.get('img') === '1') {
                setModalImageUrl(urls);
                return prev;
            }
            const next = new URLSearchParams(prev);
            next.set('img', '1');
            return next;
        });
    }, [setSearchParams]);

    const closeImageModal = useCallback(() => {
        if (searchParams.get('img') === '1') {
            navigate(-1);
            return;
        }
        galleryUrlsRef.current = null;
        setModalImageUrl(null);
    }, [navigate, searchParams]);

    useEffect(() => {
        if (searchParams.get('img') === '1') {
            setModalImageUrl(galleryUrlsRef.current);
            return;
        }
        galleryUrlsRef.current = null;
        setModalImageUrl(null);
    }, [searchParams]);

    useEffect(() => {
        const contentDiv = contentRef.current;
        if (!contentDiv || !post) return;

        const images = contentDiv.querySelectorAll('img');
        images.forEach((img) => {
            const current = img.getAttribute('src') || img.src;
            if (!current) return;
            const feedUrl = toFeedImageUrl(current);
            if (feedUrl !== current) {
                img.setAttribute('src', feedUrl);
            }
            if (img.hasAttribute('srcset')) {
                img.removeAttribute('srcset');
            }
        });
    }, [bodyHtml, post]);

    useEffect(() => {
        const contentDiv = contentRef.current;
        if (!contentDiv || !post) return;

        const handleClick = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            const link = target.closest('a');
            const img = target.closest('img') ?? target.querySelector('img');
            if (!link || !img) return;

            event.preventDefault();
            openImageModal(extractImageUrlsFromHtml(bodyHtml));
        };

        contentDiv.addEventListener('click', handleClick);
        return () => contentDiv.removeEventListener('click', handleClick);
    }, [post, bodyHtml, openImageModal]);

    const goBack = () => {
        if (window.history.length > 1) {
            navigate(-1);
            return;
        }
        navigate('/');
    };

    if (!post) {
        return (
            <section className={emptyStateStyles}>
                <h1 className="m-0 mb-3 font-display text-2xl font-semibold">Post not found</h1>
                <p className="m-0 mb-4 text-ink-muted text-sm">
                    This post is not in the current session. Open it from the feed first.
                </p>
                <Link to="/" className="ink-btn ink-btn--primary">
                    Back to Home
                </Link>
            </section>
        );
    }

    return (
        <>
            <article className={detailArticleStyles}>
                <button
                    type="button"
                    onClick={goBack}
                    className="ink-btn mb-5 self-start"
                >
                    ← Back
                </button>

                <h1 className={detailTitleStyles}>{post.title}</h1>

                <div className={metaContainerStyles}>
                    <div className={metaRowStyles}>
                        <span className={dateStyles}>{formatPostDate(post.datePublished)}</span>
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
                        >
                            {author.name}
                        </Link>
                    )}
                </div>

                <div ref={contentRef} className={detailProseStyles}>
                    <div dangerouslySetInnerHTML={{ __html: bodyHtml }} />
                </div>

                {categoryLabels.length > 0 && (
                    <div
                        className={`${labelsWrapStyles} mt-4 pt-4 border-t border-ink-border`}
                        aria-label="Post labels"
                    >
                        {categoryLabels.map((label, index) => (
                            <Link
                                key={`${label}-${index}`}
                                to={`/?label=${encodeURIComponent(label)}`}
                                className={labelStyles}
                                title={`Posts labeled ${label}`}
                            >
                                {label}
                            </Link>
                        ))}
                    </div>
                )}
            </article>

            {modalImageUrl !== null && createPortal(
                <ImageModal imageUrls={modalImageUrl} isOpen={true} onClose={closeImageModal} />,
                document.body,
            )}
        </>
    );
}
