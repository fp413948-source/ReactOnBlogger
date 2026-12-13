import { describe, expect, it, beforeEach } from 'vitest';
import type { Post } from '../types/Post.ts';
import {
    getCachedPost,
    rememberPosts,
    resetPostSessionCacheForTests,
} from '../services/postSessionCache.ts';
import { resolveDetailPost } from '../components/PostDetailPage.tsx';

const makePost = (partial: Partial<Post> & Pick<Post, 'id'>): Post => ({
    title: 't',
    content: '<p>x</p>',
    labels: ['61'],
    datePublished: '2026-01-01',
    ...partial,
});

describe('postSessionCache', () => {
    beforeEach(() => {
        resetPostSessionCacheForTests();
    });

    it('remembers and returns posts by id', () => {
        const a = makePost({ id: 'a', title: 'A' });
        const b = makePost({ id: 'b', title: 'B' });
        rememberPosts([a, b]);
        expect(getCachedPost('a')?.title).toBe('A');
        expect(getCachedPost('b')?.title).toBe('B');
        expect(getCachedPost('missing')).toBeUndefined();
    });

    it('overwrites an existing id with the latest post', () => {
        rememberPosts([makePost({ id: 'a', title: 'old' })]);
        rememberPosts([makePost({ id: 'a', title: 'new' })]);
        expect(getCachedPost('a')?.title).toBe('new');
    });
});

describe('resolveDetailPost', () => {
    beforeEach(() => {
        resetPostSessionCacheForTests();
    });

    it('prefers matching location state over cache', () => {
        rememberPosts([makePost({ id: '1', title: 'cached' })]);
        const fromState = makePost({ id: '1', title: 'from-state' });
        expect(resolveDetailPost('1', fromState)?.title).toBe('from-state');
    });

    it('ignores state when id mismatches and falls back to cache', () => {
        rememberPosts([makePost({ id: '1', title: 'cached' })]);
        const wrong = makePost({ id: 'other', title: 'wrong' });
        expect(resolveDetailPost('1', wrong)?.title).toBe('cached');
    });

    it('returns undefined when neither state nor cache has the id', () => {
        expect(resolveDetailPost('unknown', undefined)).toBeUndefined();
        expect(resolveDetailPost(undefined, makePost({ id: '1' }))).toBeUndefined();
    });
});
