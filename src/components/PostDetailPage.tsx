import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Post } from '../types/Post.ts';
import { extractImageUrlsFromHtml } from '../shared/contentUtils.ts';
import { toFeedImageUrl } from '../shared/imageUtils.ts';
import { resolveAuthorLabel } from '../services/authorMapService.ts';
import { authorsToMap, getSiteMeta } from '../services/siteMetaService.ts';
import { getCachedPost, rememberPosts } from '../services/postSessionCache.ts';
import { ImageModal } from './ImageModal.tsx';

type DetailLocationState = {
    post?: Post;
};

const articleStyles = [
    // Extra top padding clears the sticky NavBar (shell height is only ~50px).
    'mt-4', 'mb-8', 'box-border', 'flex', 'flex-col',
    'bg-gray-900', 'rounded-xl',
    'pt-16', 'px-4', 'pb-4', 'sm:pt-20', 'sm:px-6', 'sm:pb-6', 'md:px-8', 'md:pb-8',
    'shadow-lg', 'text-left',
].join(' ');
const titleStyles = [
    'text-gray-100', 'text-2xl', 'sm:text-3xl', 'md:text-4xl', 'font-bold',
    'mb-3', 'sm:mb-4', 'leading-tight', 'whitespace-normal', 'break-all',
].join(' ');
const metaContainerStyles = ['mb-4', 'sm:mb-5', 'pb-3', 'sm:pb-4', 'border-b-2', 'border-gray-800'].join(' ');
const dateStyles = ['text-gray-400', 'text-sm', 'block', 'mb-3'].join(' ');
const labelsWrapStyles = ['flex', 'flex-wrap', 'gap-2', 'justify-start'].join(' ');
const labelStyles = [
    'bg-gradient-to-r', 'from-purple-500', 'to-indigo-600', 'text-white',
    'px-3', 'py-1', 'rounded-full', 'text-xs', 'sm:text-sm', 'font-medium',
    'whitespace-nowrap', 'no-underline', 'cursor-pointer', 'hover:opacity-90',
    'focus:outline-none', 'focus-visible:ring-2', 'focus-visible:ring-white/60',
].join(' ');
const imageStyles = [
    '[&_img]:!max-w-full', '[&_img]:!max-h-[70vh]', '[&_img]:!w-auto', '[&_img]:!h-auto',
    '[&_img]:!object-contain', '[&_img]:!rounded-lg', '[&_img]:!my-4',
].join(' ');
const videoStyles = ['[&_iframe]:!max-w-full', '[&_iframe]:!max-h-[70vh]', '[&_iframe]:!min-h-0', '[&_iframe]:!w-auto', '[&_iframe]:!rounded-lg'].join(' ');
const imageLinkStyles = ['[&_a:has(img)]:!flex', '[&_a:has(img)]:!justify-center', '[&_a:has(img)]:!items-center', '[&_a:has(img)]:!cursor-pointer'].join(' ');
const overflowStyles = [
    'overflow-x-hidden', 'overflow-wrap-anywhere', '[&_a]:break-all',
    '[&_.originalUrl]:block', '[&_.originalUrl]:max-w-full',
    '[&_img]:max-w-full', '[&_table]:max-w-full', '[&_pre]:max-w-full', '[&_pre]:overflow-x-auto',
].join(' ');
const proseContentStyles = [
    'prose-content', 'text-gray-300', 'leading-relaxed', 'text-sm', 'sm:text-base',
    overflowStyles, imageStyles, imageLinkStyles, '[&_p]:mb-4',
    '[&_a]:text-indigo-400', '[&_a]:no-underline', '[&_a]:border-b', '[&_a]:border-transparent',
    '[&_a]:transition-colors', '[&_a:hover]:border-indigo-400',
    videoStyles, '[&_.separator]:!p-0',
].join(' ');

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

function labelDisplay(label: string, index: number, authorMap: Record<string, string>): string {
    return index === 0 ? resolveAuthorLabel(label, authorMap) : label;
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

    const [authorMap, setAuthorMap] = useState<Record<string, string>>({});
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
    }, [post?.content, post]);

    useEffect(() => {
        const contentDiv = contentRef.current;
        if (!contentDiv || !post) return;

        const handleClick = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            const link = target.closest('a');
            const img = target.closest('img') ?? target.querySelector('img');
            if (!link || !img) return;

            event.preventDefault();
            openImageModal(extractImageUrlsFromHtml(post.content));
        };

        contentDiv.addEventListener('click', handleClick);
        return () => contentDiv.removeEventListener('click', handleClick);
    }, [post, openImageModal]);

    const goBack = () => {
        if (window.history.length > 1) {
            navigate(-1);
            return;
        }
        navigate('/');
    };

    if (!post) {
        return (
            <section className="mt-4 mb-8 rounded-xl bg-black/40 backdrop-blur-md pt-16 px-6 pb-6 text-white text-left">
                <h1 className="m-0 mb-3 text-2xl font-bold">Post not found</h1>
                <p className="m-0 mb-4 text-white/70 text-sm">
                    This post is not in the current session. Open it from the feed first.
                </p>
                <Link
                    to="/"
                    className="inline-block no-underline text-white px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 transition-colors font-semibold"
                >
                    Back to Home
                </Link>
            </section>
        );
    }

    return (
        <>
            <article className={articleStyles}>
                <button
                    type="button"
                    onClick={goBack}
                    className="mb-4 self-start rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
                >
                    ← Back
                </button>

                <h1 className={titleStyles}>{post.title}</h1>

                <div className={metaContainerStyles}>
                    <span className={dateStyles}>{formatPostDate(post.datePublished)}</span>
                    <div className={labelsWrapStyles} aria-label="Post labels">
                        {post.labels.map((label, index) => {
                            const display = labelDisplay(label, index, authorMap);
                            return (
                                <Link
                                    key={`${label}-${index}`}
                                    to={`/?label=${encodeURIComponent(label)}`}
                                    className={labelStyles}
                                    title={display !== label ? label : `Posts labeled ${label}`}
                                >
                                    {display}
                                </Link>
                            );
                        })}
                    </div>
                </div>

                <div ref={contentRef} className={proseContentStyles}>
                    <div dangerouslySetInnerHTML={{ __html: post.content }} />
                </div>
            </article>

            {modalImageUrl !== null && createPortal(
                <ImageModal imageUrls={modalImageUrl} isOpen={true} onClose={closeImageModal} />,
                document.body,
            )}
        </>
    );
}
