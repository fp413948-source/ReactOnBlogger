import { describe, expect, it } from 'vitest';
import {
    parseLabelsCatalogFromHtml,
    parseLabelsCatalogFromJson,
} from '../services/labelsCatalogService.ts';
import fixtureHtml from './fixtures/labelsCatalogPost.html?raw';

describe('parseLabelsCatalogFromJson', () => {
    it('parses labels and skips invalid rows', () => {
        const catalog = parseLabelsCatalogFromJson({
            updated: '2026-12-12',
            labels: [
                { name: 'Pixiv', count: 120 },
                { name: 'FAV' },
                { name: '61', count: '4' },
                { name: '' },
                { title: 'not-a-label' },
                null,
            ],
        });

        expect(catalog.updated).toBe('2026-12-12');
        expect(catalog.labels).toEqual([
            { name: 'Pixiv', count: 120 },
            { name: 'FAV' },
            { name: '61', count: 4 },
        ]);
    });

    it('returns empty catalog for non-objects', () => {
        expect(parseLabelsCatalogFromJson(null)).toEqual({ labels: [] });
        expect(parseLabelsCatalogFromJson([])).toEqual({ labels: [] });
        expect(parseLabelsCatalogFromJson('x')).toEqual({ labels: [] });
    });
});

describe('parseLabelsCatalogFromHtml', () => {
    it('reads #labels_catalog_json from a Blogger-style page', () => {
        const catalog = parseLabelsCatalogFromHtml(fixtureHtml);
        expect(catalog.updated).toBe('2026-12-12');
        expect(catalog.labels).toEqual([
            { name: 'Pixiv', count: 120 },
            { name: 'FAV', count: 80 },
            { name: '61', count: 4 },
        ]);
    });

    it('returns empty catalog when the element is missing or invalid', () => {
        expect(parseLabelsCatalogFromHtml('<html><body></body></html>')).toEqual({
            labels: [],
        });
        expect(parseLabelsCatalogFromHtml(
            '<div id="labels_catalog_json">{not-json}</div>',
        )).toEqual({ labels: [] });
    });
});
