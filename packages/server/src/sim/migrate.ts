/**
 * Save migrations. Each function upgrades a parsed save by exactly one version.
 * They work on raw JSON, hence the loose type: the shape of old saves is not described anywhere else.
 */

// biome-ignore lint/suspicious/noExplicitAny: old saves have no static type
export type Save = { v: number; [key: string]: any };

/** Identifiers used up to v2 were French; they are English since v3. */
const RENAMED: Record<string, string> = {
  recyclage: 'recycling',
  zfe: 'lowEmission',
  busgratuit: 'freeBus',
  videosurveillance: 'cctv',
  couvrefeu: 'curfew',
  aidelogement: 'housingAid',
  zonefranche: 'freeZone',
  mediateurs: 'mediators',
  fetes: 'traditions',
  mariagepourtous: 'equality',
  transparence: 'transparency',
  equilibre: 'balanced',
  sciences: 'science',
  metiers: 'trades',
  civisme: 'civics',
  impots: 'lowTaxes',
  sante: 'healthcare',
  ecole: 'schooling',
  securite: 'safety',
  transports: 'transport',
  vert: 'greenCity',
  emploi: 'employment',
  logement: 'housing',
  mainspropres: 'cleanHands',
  foi: 'roots',
  clair: 'clear',
  nuageux: 'cloudy',
  pluie: 'rain',
  orage: 'storm',
  neige: 'snow',
  canicule: 'heatwave',
  brouillard: 'fog',
  energie: 'energy',
  loisirs: 'leisure',
  ordre: 'order',
  economie: 'economy',
  reseau: 'grid',
  mobilite: 'mobility',
  medecine: 'medicine',
  materiaux: 'materials',
  bouclier: 'shield',
  terres: 'land',
  tribut: 'tribute',
  garde: 'guard',
  attaque: 'attack',
  ralliement: 'rally',
  journaliste: 'journalist',
  conseil: 'advisor',
  tribune: 'oped',
  enquete: 'probe',
  porte: 'canvass',
  vie: 'life',
  politique: 'politics',
  meteo: 'weather',
  ville: 'city',
  guerre: 'war',
  savoir: 'science',
  promoteur: 'developer',
  greve: 'strike',
  epidemie: 'epidemic',
  scandale: 'scandal',
  usine: 'factory',
  frontiere: 'border',
  paix: 'peace',
  campement: 'camp',
  jeux: 'games',
  labo: 'lab',
  tourisme: 'tourism',
  sommet: 'summit',
  habitants: 'citizens',
  ombre: 'shadow',
  journal: 'news',
  reglages: 'settings',
  lois: 'laws',
  sousol: 'underground',
  secu: 'security',
  liberte: 'liberty',
  retour: 'back',
};
const rename = (id: string) => RENAMED[id] ?? id;
const renameKeys = <V>(o: Record<string, V>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [rename(k), v]));

/** v2 (0.2) to v3 (0.3): English identifiers. */
export function migrate2(d: Save) {
  d.v = 3;
  d.weather.kind = rename(d.weather.kind);
  for (const n of d.news) n.kind = rename(n.kind);
  for (const k of d.contracts) k.key = rename(k.key);
  for (const k of d.wars) k.goal = rename(k.goal);
  for (const u of d.units) u.mode = rename(u.mode);
  for (const c of d.cities) {
    c.policies = c.policies.map(rename);
    c.promises = c.promises.map(rename);
    c.school = rename(c.school);
    c.stance = rename(c.stance);
    c.tech.cur = rename(c.tech.cur);
    c.tech.done = c.tech.done.map(rename);
    c.persona = renameKeys(c.persona);
    for (const k of c.candidates) k.promises = k.promises.map(rename);
    for (const k of c.crises) k.key = rename(k.key);
  }
  for (const p of d.players) {
    p.job = rename(p.job);
    p.cool = renameKeys(p.cool);
  }
}
