import type { Post } from '../types/Post.ts';

/** In-memory post lookup for session-first `/post/:id` (cleared on full reload). */
const cache = new Map<string, Post>();

/** Remember posts seen in the feed so detail can resolve without router state. */
export function rememberPosts(posts: Post[]): void {
    for (const post of posts) {
        if (post.id) cache.set(post.id, post);
    }
}

/** Returns a post previously remembered in this page session, if any. */
export function getCachedPost(id: string): Post | undefined {
    return cache.get(id);
}

/** Test helper: clear the module cache between cases. */
export function resetPostSessionCacheForTests(): void {
    cache.clear();
}
