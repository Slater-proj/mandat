import { X } from 'lucide-preact';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
vi.stubGlobal('location', { protocol: 'http:', host: 'localhost', search: '' });
const { SECTIONS, search } = await import('../src/ui/nav.tsx');
const entry = (name: string, also = '') => ({ name, also, kind: 'Outil', icon: X, go: () => {} });

describe('navigation', () => {
  it('chaque écran n’est rangé qu’à un seul endroit', () => {
    const ids = SECTIONS.flatMap((s) => s.pages.map((q) => q.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(SECTIONS.length).toBeLessThan(8);
  });
  it('la recherche ignore accents et majuscules, et préfère le début des noms', () => {
    const l = [entry('Ligne de tramway'), entry('Budget', 'impôt taxe'), entry('Tramway'), entry('École')];
    expect(search(l, 'TRAM').map((q) => q.name)).toEqual(['Tramway', 'Ligne de tramway']);
    expect(search(l, 'impot')[0].name).toBe('Budget');
    expect(search(l, 'ecole')[0].name).toBe('École');
    expect(search(l, 'zzz')).toHaveLength(0);
  });
});
