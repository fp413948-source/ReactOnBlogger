/**
 * Shared Tailwind class strings for feed cards and the detail article.
 * Pre-joined so memoized PostCard does not rebuild class objects each render.
 */

const overflowStyles = [
    'overflow-x-hidden',
    'overflow-wrap-anywhere',
    '[&_a]:break-all',
    '[&_.originalUrl]:block',
    '[&_.originalUrl]:max-w-full',
    '[&_img]:max-w-full',
    '[&_table]:max-w-full',
    '[&_pre]:max-w-full',
    '[&_pre]:overflow-x-auto',
].join(' ');

const separatorStyles = '[&_.separator]:!p-0';
const paragraphStyles = '[&_p]:mb-4';
const linkStyles = [
    '[&_a]:text-ink-accent',
    '[&_a]:no-underline',
    '[&_a]:border-b',
    '[&_a]:border-transparent',
    '[&_a]:transition-colors',
    '[&_a:hover]:border-ink-accent',
].join(' ');
const imageLinkStyles = [
    '[&_a:has(img)]:!flex',
    '[&_a:has(img)]:!justify-center',
    '[&_a:has(img)]:!items-center',
    '[&_a:has(img)]:!cursor-pointer',
].join(' ');

/** Feed virtual-slide frame: fills viewport slot, no floating card chrome. */
export const feedArticleStyles = [
    'h-full', 'min-h-0', 'box-border', 'flex', 'flex-col', 'overflow-hidden',
    'bg-ink-elevated', 'border', 'border-ink-border', 'rounded-ink',
    'p-4', 'sm:p-6', 'md:p-8', 'text-left',
].join(' ');

/** Detail page article: same ink language, allows natural height. */
export const detailArticleStyles = [
    'mt-4', 'mb-8', 'box-border', 'flex', 'flex-col',
    'bg-ink-elevated', 'border', 'border-ink-border', 'rounded-ink',
    'pt-6', 'px-4', 'pb-4', 'sm:pt-8', 'sm:px-6', 'sm:pb-6', 'md:px-8', 'md:pb-8',
    'text-left',
].join(' ');

export const feedTitleStyles = [
    'shrink-0', 'font-display', 'text-ink-text',
    'text-base', 'sm:text-lg', 'md:text-xl', 'font-semibold',
    'mb-2', 'leading-tight', 'truncate', 'max-w-full',
].join(' ');

export const detailTitleStyles = [
    'font-display', 'text-ink-text',
    'text-xl', 'sm:text-xl', 'md:text-2xl', 'font-semibold',
    'mb-2', 'leading-tight', 'whitespace-normal', 'break-words',
].join(' ');

export const metaContainerStyles = [
    'shrink-0', 'mb-4', 'sm:mb-5', 'pb-3', 'sm:pb-4',
    'border-b', 'border-ink-border',
    'flex', 'flex-col', 'items-stretch', 'gap-1',
].join(' ');

export const metaRowStyles = [
    'flex', 'items-baseline', 'justify-between', 'gap-3',
].join(' ');

export const dateStyles = [
    'text-ink-muted', 'text-sm', 'tracking-wide', 'min-w-0',
].join(' ');

/** Compact image-count badge opposite the date (from TOTIMAGINI=N). */
export const totImmaginiStyles = [
    'shrink-0', 'inline-flex', 'items-center', 'justify-center',
    'min-w-[1.5rem]', 'px-1.5', 'py-0.5',
    'text-sm', 'font-semibold', 'tabular-nums', 'leading-none',
    'text-ink-accent',
].join(' ');

export const labelsRowStyles = [
    'relative', 'flex', 'items-center', 'justify-start', 'gap-2', 'min-w-0',
].join(' ');

export const labelsTrackStyles = [
    'flex', 'min-w-0', 'flex-1', 'flex-nowrap', 'items-center', 'gap-2', 'overflow-hidden',
].join(' ');

export const labelsTrackCenteredStyles = [labelsTrackStyles, 'justify-start'].join(' ');
export const labelsTrackClippedStyles = [labelsTrackStyles, 'justify-start'].join(' ');

export const labelsPopupStyles = [
    'absolute', 'left-0', 'right-0', 'bottom-full', 'z-20', 'mb-2',
    'flex', 'flex-wrap', 'gap-2', 'justify-start',
    'rounded-ink', 'border', 'border-ink-strong', 'bg-ink-panel', 'p-3',
].join(' ');

export const labelsWrapStyles = [
    'flex', 'flex-wrap', 'gap-2', 'justify-start',
].join(' ');

/** Prefer `.ink-label` from index.css; keep className join for + button extras. */
export const labelStyles = 'ink-label';
export const moreButtonStyles = 'ink-label shrink-0';

const feedImageStyles = [
    '[&_img]:!max-w-full', '[&_img]:!max-h-[60vh]', '[&_img]:!w-auto', '[&_img]:!h-auto',
    '[&_img]:!object-contain', '[&_img]:!rounded-ink', '[&_img]:!my-4',
].join(' ');

const detailImageStyles = [
    '[&_img]:!max-w-full', '[&_img]:!max-h-[70vh]', '[&_img]:!w-auto', '[&_img]:!h-auto',
    '[&_img]:!object-contain', '[&_img]:!rounded-ink', '[&_img]:!my-4',
].join(' ');

/** Full-width contain: fill prose width, cap height; aspect-ratio set in HTML rewrite. */
const feedVideoStyles = [
    '[&_iframe]:!w-full', '[&_iframe]:!max-w-full', '[&_iframe]:!h-auto',
    '[&_iframe]:!max-h-[60vh]', '[&_iframe]:!rounded-ink',
].join(' ');

const detailVideoStyles = [
    '[&_iframe]:!w-full', '[&_iframe]:!max-w-full', '[&_iframe]:!h-auto',
    '[&_iframe]:!max-h-[70vh]', '[&_iframe]:!rounded-ink',
].join(' ');

export const feedProseStyles = [
    'prose-content', 'flex-1', 'min-h-0', 'text-ink-muted', 'leading-relaxed',
    'text-sm', 'sm:text-base', 'overflow-y-auto',
    overflowStyles, feedImageStyles, imageLinkStyles, paragraphStyles,
    linkStyles, feedVideoStyles, separatorStyles,
].join(' ');

export const detailProseStyles = [
    'prose-content', 'text-ink-muted', 'leading-relaxed',
    'text-sm', 'sm:text-base',
    overflowStyles, detailImageStyles, imageLinkStyles, paragraphStyles,
    linkStyles, detailVideoStyles, separatorStyles,
].join(' ');

export const emptyStateStyles = [
    'mt-4', 'mb-8', 'rounded-ink', 'border', 'border-ink-border', 'bg-ink-elevated',
    'pt-8', 'px-6', 'pb-6', 'text-ink-text', 'text-left',
].join(' ');
