import { describe, expect, it } from 'vitest';
import { chatReader, understand } from '../src/sim/corpus.ts';

/** Written by hand, typos and slang included. None of these sentences is in the training corpus. */
const SPEECH: [string, string][] = [
  ['lowTaxes+', 'Avec moi, vous paierez moins d’impôts dès janvier'],
  ['lowTaxes+', 'on va virer cette taxe fonciere absurde et baisser les autres'],
  ['lowTaxes-', 'Oui, j’augmenterai les impôts, il faut bien payer les écoles'],
  ['healthcare+', 'Un nouvel hopital et dix médecins de plus, voilà mon projet'],
  ['healthcare+', 'je veux que chaque malade voie un medecin le jour même'],
  ['healthcare-', 'Je fermerai la clinique, elle coûte trop cher'],
  ['schooling+', 'Vos enfants auront des classes neuves et plus de profs'],
  ['schooling+', 'on construira 3 ecoles dans les quartiers pauvres'],
  ['schooling-', 'On va supprimer des classes et fermer l’école du centre'],
  ['safety+', 'Les gangs dehors ! Je double les effectifs de police'],
  ['safety+', 'je mettrais des policier a chaque coin de rue'],
  ['safety-', 'Je veux supprimer la police et enlever les caméras'],
  ['transport+', 'Des bus plus fréquents et une vraie gare'],
  ['transport+', 'marre des embouteillages, je ferai un tram'],
  ['greenCity+', 'Je planterai mille arbres et je fermerai la centrale à charbon'],
  ['greenCity+', 'moin de pollution, plus de parc'],
  ['greenCity-', 'On rasera la forêt pour agrandir la ville'],
  ['employment+', 'Je ferai venir des entreprises pour créer 200 emplois'],
  ['employment+', 'le chomage c’est le vrai probleme, on va embaucher'],
  ['housing+', 'Construisons des logements pour que les loyers baissent'],
  ['housing+', 'aucun sans-abri ne dormira dehors'],
  ['culture+', 'La ville mérite un grand stade et un théâtre'],
  ['culture-', 'On arrête les festivals et on ferme le musée'],
  ['cleanHands+', 'La mafia, c’est terminé. Je mettrai les corrompus en prison'],
  ['cleanHands+', 'tous mes comptes seront publiés, transparence complète'],
  ['roots+', 'Respectons nos anciens et les traditions de cette ville'],
  ['budget+', 'Je rembourserai la dette, sans gaspiller un euro'],
  ['attack', 'Vous avez menti à tout le monde, quel bilan minable'],
  ['attack', 'mon adversaire est un incompetent et un menteur'],
  ['empathy', 'Je comprends votre colère, madame, et je suis désolé'],
  ['empty', 'Ensemble, nous construirons demain'],
  ['empty', 'euh c’est une bonne question'],
];
const CHAT: [string, string][] = [
  ['maire', 'tu trouves que je suis un bon maire ?'],
  ['maire', 'Pour qui voteras-tu ?'],
  ['famille', 'Et tes gosses, ta femme, tout le monde va bien ?'],
  ['famille', 'tu as quelqu’un dans ta vie, un mari ?'],
  ['travail', 'Tu bosses dans quoi ?'],
  ['travail', 'c koi ton metier'],
  ['travail', 'Ton salaire te suffit ?'],
  ['quartier', 'La nuit, tu te sens en securité dans ta rue ?'],
  ['quartier', 'tes voisin sont comment'],
  ['loisir', 'Tu fais quoi pour t’amuser le week end ?'],
  ['souvenir', 'Raconte ton plus beau souvenir'],
  ['souvenir', 'Quel age as tu ?'],
  ['roots', 'Est-ce que tu crois en Dieu ?'],
  ['envie', 'Qu’est-ce que je peux faire pour t’aider ?'],
  ['envie', 'Il te manque quoi ?'],
  ['salut', 'Salut, comment tu vas ?'],
  ['rumeur', 'C’est quoi cette rumeur qui circule ?'],
  ['rumeur', 'il parait que les gens racontent des choses sur moi'],
  ['war', 'La guerre te fait peur ?'],
];
describe('compréhension du français', () => {
  it('saisit le sujet et le sens de discours jamais vus, fautes comprises', () => {
    const miss = SPEECH.filter(([k, s]) => {
      const m = understand(s);
      return m.theme + (m.side > 0 ? '+' : m.side < 0 ? '-' : '') !== k;
    });
    expect(miss.length, JSON.stringify(miss.map(([k, s]) => [k, s, understand(s)]))).toBeLessThanOrEqual(3);
  });
  it('comprend ce qu’on demande à un passant', () => {
    const miss = CHAT.filter(([k, s]) => chatReader().rank(s)[0].label !== k);
    expect(miss.length, JSON.stringify(miss)).toBeLessThanOrEqual(2);
  });
  it('entend la négation', () => {
    expect(understand('je ne fermerai pas l’hôpital').side).toBe(1);
    expect(understand('je fermerai l’hôpital').side).toBe(-1);
  });
  it('reste muet devant le vide, sans planter', () => {
    for (const s of ['', '...', '🙂', 'a'.repeat(240)]) expect(understand(s).p).toBeGreaterThan(0);
    expect(understand('').theme).toBe('empty');
  });
  it('comprend toujours la même chose de la même phrase', () => {
    expect(understand('plus de police')).toEqual(understand('plus de police'));
  });
});
