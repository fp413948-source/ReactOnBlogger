import { describe, expect, it } from 'vitest';
import type { Post } from '../types/Post.ts';
import {
    authorMapFromJson,
    authorsToMap,
    buildLabelFeedPath,
    filterFeedPosts,
    parseAuthorMapFromHtml,
    parseSiteMetaFromHtml,
    parseSiteMetaFromJson,
    getMappedAuthor,
    resolveAuthorLabel,
    shouldExcludeFromFeed,
} from '../services/siteMetaService.ts';
import fixtureHtml from './fixtures/authorMapPost.html?raw';

describe('authorMapFromJson (legacy flat)', () => {
    it('keeps digit keys with non-empty string names and drops metadata', () => {
        expect(authorMapFromJson({
            '0': "AlexHopper'sTGCaptions",
            '61': 'SomeAuthor',
            updated: '2026-12-12',
            '62': '',
            '63': 99,
            fav: 'nope',
        })).toEqual({
            '0': "AlexHopper'sTGCaptions",
            '61': 'SomeAuthor',
        });
    });

    it('returns empty object for non-objects', () => {
        expect(authorMapFromJson(null)).toEqual({});
        expect(authorMapFromJson([])).toEqual({});
        expect(authorMapFromJson('x')).toEqual({});
    });
});

describe('parseSiteMetaFromJson', () => {
    it('parses structured authors + nav and skips invalid rows', () => {
        const meta = parseSiteMetaFromJson({
            updated: '2026-12-12',
            authors: [
                { label: '56', name: 'CunCyun', count: 6, latest: '2022-10-16' },
                { label: '61', name: 'SomeAuthor' },
                { label: '62', name: '' },
                { title: 'not-an-author' },
            ],
            nav: {
                fav: [
                    { title: 'ALL FAV', labels: ['FAV'], count: 20 },
                    { title: 'Bad', labels: [] },
                ],
                new: [{ title: 'ALL New', labels: ['NEW'], count: 15 }],
                type: [{ title: 'Pixiv', labels: ['Pixiv'], count: 10 }],
            },
        });

        expect(meta.updated).toBe('2026-12-12');
        expect(meta.authors).toEqual([
            { label: '56', name: 'CunCyun', count: 6, latest: '2022-10-16' },
            { label: '61', name: 'SomeAuthor' },
        ]);
        expect(meta.nav.fav).toEqual([
            { title: 'ALL FAV', labels: ['FAV'], count: 20 },
        ]);
        expect(meta.nav.new).toHaveLength(1);
        expect(meta.nav.type).toHaveLength(1);
        expect(authorsToMap(meta.authors)).toEqual({
            '56': 'CunCyun',
            '61': 'SomeAuthor',
        });
    });

    it('falls back to flat digit maps when authors[] is absent', () => {
        const meta = parseSiteMetaFromJson({
            '61': 'SomeAuthor',
            updated: '2026-12-12',
        });
        expect(meta.authors).toEqual([{ label: '61', name: 'SomeAuthor' }]);
        expect(meta.nav.fav).toEqual([]);
    });
});

describe('parseSiteMetaFromHtml / parseAuthorMapFromHtml', () => {
    it('reads structured #author_details_json from a Blogger-style page', () => {
        const meta = parseSiteMetaFromHtml(fixtureHtml);
        expect(authorsToMap(meta.authors)).toEqual({
            '0': "AlexHopper'sTGCaptions",
            '56': 'CunCyun (local)',
            '61': 'SomeAuthor',
        });
        expect(meta.nav.fav.map((item) => item.title)).toEqual(['ALL FAV', 'Pixiv FAV']);
        expect(meta.nav.type.map((item) => item.title)).toEqual(['Pixiv']);
        expect(parseAuthorMapFromHtml(fixtureHtml)).toEqual(authorsToMap(meta.authors));
    });

    it('returns empty meta when the element is missing or invalid', () => {
        expect(parseSiteMetaFromHtml('<html><body></body></html>')).toEqual({
            authors: [],
            nav: { fav: [], new: [], type: [] },
        });
        expect(parseAuthorMapFromHtml(
            '<div id="author_details_json">{not-json}</div>',
        )).toEqual({});
    });
});

describe('buildLabelFeedPath', () => {
    it('builds AND label query paths', () => {
        expect(buildLabelFeedPath(['Pixiv', 'FAV'])).toBe('/?label=Pixiv&label=FAV');
        expect(buildLabelFeedPath([])).toBe('/');
        expect(buildLabelFeedPath(['  ', 'NEW'])).toBe('/?label=NEW');
    });
});

describe('resolveAuthorLabel', () => {
    const map = { '61': 'SomeAuthor', '0': "AlexHopper'sTGCaptions" };

    it('resolves mapped digit labels and passes through the rest', () => {
        expect(resolveAuthorLabel('61', map)).toBe('SomeAuthor');
        expect(resolveAuthorLabel('99', map)).toBe('99');
        expect(resolveAuthorLabel('FAV', map)).toBe('FAV');
    });
});

describe('getMappedAuthor', () => {
    const map = { '61': 'SomeAuthor' };

    it('returns id+name when the first label is a mapped author id', () => {
        expect(getMappedAuthor(['61', 'FAV'], map)).toEqual({ id: '61', name: 'SomeAuthor' });
    });

    it('returns null when unmapped, non-digit, or empty', () => {
        expect(getMappedAuthor(['99', 'FAV'], map)).toBeNull();
        expect(getMappedAuthor(['FAV'], map)).toBeNull();
        expect(getMappedAuthor([], map)).toBeNull();
    });
});

describe('shouldExcludeFromFeed / filterFeedPosts', () => {
    const mapId = '4732512091661955026';
    const catalogId = '4732512091661955999';

    const makePost = (partial: Partial<Post>): Post => ({
        id: '1',
        title: 't',
        content: '',
        labels: [],
        datePublished: '2026-01-01',
        ...partial,
    });

    it('excludes by configured post id', () => {
        expect(shouldExcludeFromFeed(makePost({ id: mapId }), mapId)).toBe(true);
        expect(shouldExcludeFromFeed(makePost({ id: 'other' }), mapId)).toBe(false);
    });

    it('excludes by NO_SHOW label even when id differs', () => {
        expect(shouldExcludeFromFeed(
            makePost({ id: 'other', labels: ['NO_SHOW'] }),
            mapId,
        )).toBe(true);
    });

    it('excludes labels catalog by id or LABELS_CATALOG label', () => {
        expect(shouldExcludeFromFeed(
            makePost({ id: catalogId }),
            mapId,
            catalogId,
        )).toBe(true);
        expect(shouldExcludeFromFeed(
            makePost({ id: 'other', labels: ['LABELS_CATALOG'] }),
            mapId,
            catalogId,
        )).toBe(true);
        expect(shouldExcludeFromFeed(
            makePost({ id: 'ok', labels: ['61'] }),
            mapId,
            catalogId,
        )).toBe(false);
    });

    it('filters a batch', () => {
        const posts = [
            makePost({ id: mapId, labels: ['NO_SHOW'] }),
            makePost({ id: '2', labels: ['61'] }),
            makePost({ id: '3', labels: ['NO_SHOW', 'FAV'] }),
            makePost({ id: catalogId, labels: ['LABELS_CATALOG'] }),
            makePost({ id: '4', labels: ['LABELS_CATALOG', 'FAV'] }),
        ];
        expect(filterFeedPosts(posts, mapId, catalogId).map((p) => p.id)).toEqual(['2']);
    });
});
