/**
 * Finding one's way: a handful of sections instead of a wall of buttons, tabs between neighbours, and a search box that
 * opens any screen, tool or view of the map by its name or by what one would call it.
 */

import { mayorLevel, type PlayMode } from '@mandat/shared';
import * as I from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { say } from '../lang/index.ts';
import { myCity, notify, type PanelId, S, setPanel } from '../state.ts';
import { pendingCalls } from './rescue.tsx';

type Ico = typeof I.X;
const ALL: PlayMode[] = ['mayor', 'citizen', 'god', 'watch'],
  MAYOR: PlayMode[] = ['mayor'],
  LIFE: PlayMode[] = ['mayor', 'citizen'];
interface Page {
  id: PanelId;
  name: string;
  icon: Ico;
  /** Who has a use for it. */
  who: PlayMode[];
  /** Other words people type when they look for it. */
  also: string;
}
interface Section {
  name: string;
  icon: Ico;
  pages: Page[];
}
const page = (id: PanelId, name: string, icon: Ico, who: PlayMode[], also: string): Page => ({
  id,
  name,
  icon,
  who,
  also,
});
export const SECTIONS: Section[] = [
  {
    name: 'Mairie',
    icon: I.Landmark,
    pages: [
      page('desk', 'Bureau', I.Inbox, MAYOR, 'dossiers courrier demandes pot-de-vin'),
      page('quests', 'Objectifs', I.Target, LIFE, 'mission quête scénario but progression'),
      page('crafts', 'Savoirs', I.Sparkles, MAYOR, 'compétences talents métier artisan'),
      page(
        'lab',
        'Laboratoire',
        I.FlaskConical,
        ALL,
        'recherche technologie découverte science développement innovation université',
      ),
    ],
  },
  {
    name: 'Ville',
    icon: I.Building2,
    pages: [
      page('city', 'Ville', I.Building2, ALL, 'population logement chômage quartier peuple racines'),
      page(
        'needs',
        'Besoins',
        I.Smile,
        ALL,
        'classes sociales satisfaction manque attentes riches pauvres consommation',
      ),
      page('citizens', 'Habitants', I.Users, ALL, 'gens annuaire personne chercher quelqu’un démographie'),
      page('nature', 'Nature', I.Leaf, ALL, 'météo pollution animaux faune forêt air eau'),
      page(
        'rescue',
        'Secours',
        I.Siren,
        ALL,
        'police pompiers ambulance accident incendie agression mission intervention urgence',
      ),
      page('transport', 'Transports', I.TrainFront, ALL, 'bus tram train ligne avion port'),
    ],
  },
  {
    name: 'Pouvoir',
    icon: I.Vote,
    pages: [
      page('politics', 'Politique', I.Vote, ALL, 'élection campagne sondage conseil débat'),
      page('laws', 'Lois', I.Scale, ALL, 'ordonnance règlement urbanisme école adjoint'),
      page('charter', 'Constitution', I.ScrollText, ALL, 'charte article discours promesse mandat révision droit'),
      page('shadow', 'Ombre', I.VenetianMask, LIFE, 'mafia gang corruption crime'),
    ],
  },
  {
    name: 'Économie',
    icon: I.ChartPie,
    pages: [
      page('economy', 'Économie', I.ChartPie, ALL, 'marché ressources contrats commerce sous-sol mine'),
      page('budget', 'Budget', I.Wallet, ALL, 'impôt taxe argent caisse emprunt dette dépenses recettes'),
    ],
  },
  {
    name: 'Région',
    icon: I.Map,
    pages: [
      page('region', 'Région', I.Map, ALL, 'voisins villes traité alliance vassal colonie rancune'),
      page('defense', 'Défense', I.Swords, MAYOR, 'armée soldats guerre recruter chars'),
      page('world', 'Monde', I.Globe, ALL, 'règles serveur joueurs vitesse'),
    ],
  },
  {
    name: 'Piloter',
    icon: I.Gamepad2,
    pages: [
      page(
        'wheel',
        'Aux commandes',
        I.Gamepad2,
        LIFE,
        'première personne fps conduire piloter pelleteuse tractopelle bulldozer chargeuse camion tracteur charrue compacteur niveleuse grue marteau grappin chantier voiture marcher soldat char avion',
      ),
    ],
  },
  {
    name: 'Ma vie',
    icon: I.House,
    pages: [
      page('me', 'Ma vie', I.House, ALL, 'maison famille logement rôle personnage'),
      page('news', 'Journal', I.Newspaper, ALL, 'actualités événements presse'),
      page('settings', 'Réglages', I.Settings, ALL, 'options graphismes son qualité ombres'),
    ],
  },
];
/** A mayor without a town sees what a citizen sees. */
const role = (): PlayMode => (myCity() ? 'mayor' : S.me?.mode === 'mayor' ? 'citizen' : (S.me?.mode ?? 'watch'));
const open = (s: Section) => s.pages.filter((q) => q.who.includes(role()));
const sectionOf = (id: string) => SECTIONS.find((s) => s.pages.some((q) => q.id === id));

/** Talents a mayor has earned and not chosen yet. */
export const points = () => (S.me && S.options.progress ? Math.max(0, mayorLevel(S.me.fame) - S.me.talents.length) : 0);
/** What waits on a screen: a number, or a dot. */
function waiting(id: PanelId): number | true | undefined {
  const c = myCity();
  if (id === 'desk') return c?.mine?.files.length || undefined;
  if (id === 'rescue') return pendingCalls() || undefined;
  if (id === 'crafts') return points() || undefined;
  if (id === 'politics') return !!c?.election.campaign || undefined;
  if (id === 'defense') return S.wars.some((w) => w.a === c?.id || w.b === c?.id) || undefined;
  return;
}
const Badge = ({ v }: { v: number | true | undefined }) =>
  v ? <i class={v === true ? '' : 'num'}>{v === true ? '' : v}</i> : null;

/** Screens open on the last page seen in their section. */
const last = new Map<string, PanelId>();
export function Nav({ children, find }: { children: ComponentChildren; find: () => void }) {
  const at = sectionOf(S.panel);
  if (at && S.panel) last.set(at.name, S.panel);
  return (
    <nav class="nav" aria-label="Sections">
      {SECTIONS.map((s) => {
        const l = open(s),
          seen = l.find((q) => q.id === last.get(s.name)),
          counts = l.map((q) => waiting(q.id)),
          sum = counts.reduce<number>((a, b) => a + (typeof b === 'number' ? b : 0), 0),
          // Whatever waits for an answer comes first.
          first = l[counts.findIndex((q) => typeof q === 'number')] ?? seen ?? l[0];
        if (!l.length) return null;
        return (
          <button
            type="button"
            key={s.name}
            class={at === s ? 'on' : ''}
            aria-pressed={at === s}
            onClick={() => setPanel(at === s && S.panel ? S.panel : first.id)}
          >
            <s.icon size={21} />
            <span>{s.name}</span>
            <Badge v={sum || counts.includes(true) || undefined} />
          </button>
        );
      })}
      <button
        type="button"
        class="seek"
        onClick={find}
        aria-keyshortcuts="/"
        title="Chercher un écran, un outil, un calque (touche /)"
      >
        <I.Search size={21} />
        <span>Chercher</span>
      </button>
      {children}
    </nav>
  );
}
/** The neighbours of the screen on show, at the top of its sheet. */
export function Siblings() {
  const s = sectionOf(S.panel),
    bar = useRef<HTMLElement>(null);
  useEffect(() => {
    bar.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [S.panel]);
  if (!s || S.agent || S.building) return null;
  const l = open(s);
  if (l.length < 2) return null;
  return (
    <nav class="siblings" ref={bar} aria-label={s.name}>
      {l.map((q) => (
        <button
          type="button"
          key={q.id}
          class={S.panel === q.id ? 'on' : ''}
          aria-current={S.panel === q.id ? 'page' : undefined}
          onClick={() => S.panel !== q.id && setPanel(q.id)}
        >
          <q.icon size={16} />
          {q.name}
          <Badge v={S.panel === q.id ? undefined : waiting(q.id)} />
        </button>
      ))}
    </nav>
  );
}

export interface Find {
  name: string;
  kind: string;
  icon: Ico;
  also: string;
  go: () => void;
}
const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
/** Best matches first: the start of a name, then a word of it, then another way of saying it. */
export function search(all: Find[], text: string): Find[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  if (!words.length) return all.filter((q) => q.kind === 'Écran');
  const score = (q: Find) => {
    // In both languages: whoever learnt a word in one finds it in the other.
    const n = plain(say(q.name)),
      a = plain(`${q.name} ${q.also} ${say(q.also)}`);
    let s = 0;
    for (const w of words) {
      const v = n.startsWith(w)
        ? 5
        : n.includes(` ${w}`)
          ? 4
          : n.includes(w)
            ? 3
            : a.split(/\s+/).some((k) => k.startsWith(w))
              ? 2
              : a.includes(w)
                ? 1
                : 0;
      if (!v) return 0;
      s += v;
    }
    return s;
  };
  return all
    .map((q) => [q, score(q)] as const)
    .filter((q) => q[1])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map((q) => q[0]);
}
export const pages = (): Find[] =>
  SECTIONS.flatMap(open).map((q) => ({
    name: q.name,
    kind: 'Écran',
    icon: q.icon,
    also: q.also,
    go: () => S.panel !== q.id && setPanel(q.id),
  }));
export function Finder({ more, close }: { more: Find[]; close: () => void }) {
  const [text, setText] = useState(''),
    [at, setAt] = useState(0),
    box = useRef<HTMLInputElement>(null),
    l = search([...pages(), ...more], text),
    pick = (q: Find | undefined) => {
      if (!q) return;
      close();
      q.go();
      notify();
    };
  // Before the next picture: a slow machine must not lose the first letters.
  useLayoutEffect(() => box.current?.focus(), []);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the veil only closes, and so does Escape
    <div class="veil finder-veil" onClick={(e) => e.target === e.currentTarget && close()}>
      <div class="modal finder" role="dialog" aria-label="Chercher">
        <label>
          <I.Search size={20} />
          <input
            ref={box}
            value={text}
            placeholder="Impôts, tramway, pollution…"
            aria-label="Chercher un écran, un outil ou un calque"
            role="combobox"
            aria-expanded="true"
            aria-controls="found"
            aria-activedescendant={l[at] ? `found-${at}` : undefined}
            onInput={(e) => {
              setText(e.currentTarget.value);
              setAt(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                close();
              } else if (e.key === 'Enter') pick(l[at]);
              else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setAt((at + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % Math.max(1, l.length));
              }
            }}
          />
          <button type="button" class="icon" aria-label="Fermer la recherche" onClick={close}>
            <I.X size={20} />
          </button>
        </label>
        <div class="found" id="found" role="listbox" aria-label="Résultats">
          {l.map((q, i) => (
            <button
              type="button"
              role="option"
              id={`found-${i}`}
              aria-selected={i === at}
              tabIndex={-1}
              key={q.kind + q.name}
              class={i === at ? 'on' : ''}
              onClick={() => pick(q)}
            >
              <q.icon size={18} />
              <b>{q.name}</b>
              <small>{q.kind}</small>
            </button>
          ))}
        </div>
        {!l.length && <p class="muted">Rien ne porte ce nom. Essayez un autre mot.</p>}
      </div>
    </div>
  );
}
