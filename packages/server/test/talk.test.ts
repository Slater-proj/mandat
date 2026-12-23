import { describe, expect, it } from 'vitest';
import { subject } from '../src/talk.ts';

describe('conversation', () => {
  it('un mot caché dans un autre ne change pas le sujet', () => {
    expect(subject('que fabriquez-vous au travail ?')).toBe('travail');
    expect(subject('de quoi avez-vous envie, un reve ?')).toBe('envie');
    expect(subject('y a-t-il un abri pres d ici ?')).toBe('war');
    expect(subject('racontez-moi votre vie')).toBe('souvenir');
  });
});
