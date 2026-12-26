import { describe, expect, it } from 'vitest';
import en from '../src/lang/en.json' with { type: 'json' };
import { Tongue } from '../src/lang/tongue.ts';

const small = new Tongue({
  '{0} de {1}': '{0} of {1}',
  '{0} habitants': '{0} residents',
  '{0} manque de {1}': '{0} is short of {1}',
  'Trésor de Pétra': 'Treasury of Petra',
  'Tour Eiffel': 'Eiffel Tower',
  'bal sur la place, puis feu d’artifice': 'a dance on the square, then fireworks',
  'Il pleut.': 'It is raining.',
  Été: 'Summer',
  eau: 'water',
  '{0} jours': '{0} days',
});
describe('langue anglaise', () => {
  it('reconnaît une phrase déjà remplie, et traduit ce qu’on y a glissé', () => {
    expect(small.say('1 204 habitants')).toBe('1,204 residents');
    expect(small.say('Valmont manque de eau')).toBe('Valmont is short of water');
  });
  it('préfère ce qui laisse le moins de français', () => {
    // `{0} de {1}` fits the whole list; the list taken apart is better.
    expect(small.say('Tour Eiffel, Trésor de Pétra, Tour Eiffel')).toBe(
      'Eiffel Tower, Treasury of Petra, Eiffel Tower',
    );
    expect(small.say('18 h, bal sur la place, puis feu d’artifice')).toBe(
      '18 h, a dance on the square, then fireworks',
    );
  });
  it('lit les bouts de phrase, les nombres et les capitales', () => {
    expect(small.say('Été 2030')).toBe('Summer 2030');
    expect(small.say('Il pleut')).toBe('It is raining');
    expect(small.say('. Il pleut.')).toBe('. It is raining.');
    expect(small.say('TOUR EIFFEL')).toBe('EIFFEL TOWER');
  });
  it('laisse tel quel ce qu’elle ne connaît pas', () => {
    expect(small.say('Salomé Costa')).toBe('Salomé Costa');
    expect(small.say('')).toBe('');
  });
  it('garde dans chaque traduction les valeurs de la phrase, et aucune de trop', () => {
    const holes = (s: string) => new Set(s.match(/\{\d+\}/g));
    for (const [fr, to] of Object.entries(en)) for (const h of holes(to)) expect(holes(fr), fr).toContain(h);
  });
  it('va assez vite pour une fiche entière', () => {
    const t = new Tongue(en),
      l = Object.keys(en)
        .slice(0, 2000)
        .map((s) => s.replace(/\{\d+\}/g, 'Valmont')),
      from = performance.now();
    for (const s of l) t.say(s);
    expect(performance.now() - from).toBeLessThan(6000);
  });
});
