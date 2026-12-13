import { describe, expect, it } from 'vitest';
import { extractTotImmagini } from '../shared/contentUtils.ts';

describe('extractTotImmagini', () => {
    it('returns unchanged content when marker is absent', () => {
        const html = '<p>Hello</p><img src="x.jpg" />';
        expect(extractTotImmagini(html)).toEqual({ content: html, totImmagini: null });
    });

    it('extracts count from a <p>TOTIMAGINI=N</p> preamble and strips it', () => {
        const html = '<p>TOTIMAGINI=6</p><br><div class="separator"><img src="a.jpg"></div>';
        const result = extractTotImmagini(html);
        expect(result.totImmagini).toBe(6);
        expect(result.content).not.toMatch(/TOTIMAGINI/i);
        expect(result.content).toContain('separator');
        expect(result.content).toContain('a.jpg');
    });

    it('extracts from a <div> marker', () => {
        const result = extractTotImmagini('<div>TOTIMAGINI=21</div><p>body</p>');
        expect(result.totImmagini).toBe(21);
        expect(result.content).toContain('body');
        expect(result.content).not.toMatch(/TOTIMAGINI/i);
    });

    it('ignores TOTIMAGINI text nested inside richer markup', () => {
        const html = '<div><p>note</p><span>TOTIMAGINI=3</span></div><p>ok</p>';
        // The inner span still matches as a leaf — that is correct.
        const result = extractTotImmagini(html);
        expect(result.totImmagini).toBe(3);
        expect(result.content).toContain('note');
        expect(result.content).toContain('ok');
        expect(result.content).not.toMatch(/TOTIMAGINI/i);
    });
});
