/** Objectives: the campaign and its scenes, the challenges and their clock, the ambitions and their monuments. */
import {
  type Aim,
  BUILDINGS,
  CAMPAIGN_KEYS,
  CAMPAIGNS,
  CHAPTERS,
  ENDINGS,
  type EndingId,
  FEAT_KEYS,
  type Feat,
  featOf,
  HOLD,
  HORIZONS,
  isCampaign,
  LEGEND_IDS,
  LEGENDS,
  linesFor,
  MEDALS,
  type QuestDTO,
  SCENARIO_KEYS,
  SCENARIOS,
  type ScenarioId,
  tell,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cmd, myCity, notify, S, setPanel } from '../state.ts';
import type { View } from '../view/view.ts';
import { dateOf, days, nf, Sec, Sheet, since } from './bits.tsx';
import { Face } from './face.tsx';

export const QUEST_ICON: Record<ScenarioId, typeof I.X> = {
  story: I.BookOpen,
  debt: I.PiggyBank,
  godfather: I.VenetianMask,
  lungs: I.Leaf,
  rush: I.Rocket,
  storms: I.CloudLightning,
  comeback: I.Undo2,
  pioneer: I.TentTree,
  blackgold: I.Gem,
  empire: I.Crown,
  worldcity: I.Building2,
  wildsky: I.Tornado,
  horizon: I.Infinity,
};
/** The number of a fictional character, so that they have a face too. */
const HEIR_FACE = 90417;
const aimsOf = (q: QuestDTO): Aim[] => q.list;
/** Title of the chapter, act or horizon under way. */
const titleOf = (q: QuestDTO) =>
  q.id === 'story'
    ? CHAPTERS[q.step].title
    : isCampaign(q.id)
      ? CAMPAIGNS[q.id][q.step].title
      : q.id === 'horizon'
        ? `Horizon ${q.step + 1}`
        : SCENARIOS[q.id].name;
const inActs = (k: ScenarioId) => isCampaign(k) || k === 'horizon';
const ENDS: EndingId[] = ['justice', 'doubt', 'ashes', 'silence'];
const fmt = (a: Aim, v: number) => `${nf(v)}${a.unit ? ` ${a.unit}` : ''}`;

function Aims({ q }: { q: QuestDTO }) {
  return (
    <ul class="aims">
      {aimsOf(q).map((a, i) => {
        const s = q.aims[i];
        if (!s) return null;
        return (
          <li key={a.text} class={s.ok ? 'done' : ''}>
            {s.ok ? <I.CircleCheck size={17} aria-label="Atteint" /> : <I.Circle size={17} aria-label="À atteindre" />}
            <span>{a.grow ? `${a.text} : ${nf(s.goal)}` : a.text}</span>
            {(!s.ok || !a.m.startsWith('b:')) && <b>{fmt(a, s.now)}</b>}
          </li>
        );
      })}
    </ul>
  );
}
/** What the clock says, in a few words. */
const clock = (q: QuestDTO) =>
  q.wait
    ? 'Commence à 60 habitants'
    : q.id === 'story'
      ? q.aims.every((a) => a.ok)
        ? 'La suite arrive bientôt'
        : `Chapitre ${q.step + 1} sur ${CHAPTERS.length}`
      : inActs(q.id)
        ? isCampaign(q.id)
          ? `Acte ${q.step + 1} sur ${CAMPAIGNS[q.id].length}`
          : 'Sans fin'
        : q.held > 0
          ? `Tenez encore ${days(Math.max(1, HOLD - q.held))}`
          : `${days(q.left)} ${q.left > 1 ? 'restants' : 'restant'}`;

/** Small reminder on the map. Folds into its title. */
export function Tracker() {
  const q = S.me?.quest,
    [open, setOpen] = useState(!matchMedia('(max-width: 760px), (max-height: 520px)').matches);
  if (!q || q.scene || S.panel || S.agent || S.building || S.tool || S.lapse) return null;
  const n = q.aims.filter((a) => a.ok).length;
  return (
    <aside class={`steps quest ${open ? '' : 'shut'}`} aria-label="Objectifs en cours">
      <button type="button" class="q-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>
          <b>{titleOf(q)}</b>
          <small>
            {clock(q)}, {n} sur {q.aims.length}
          </small>
        </span>
        {open ? <I.ChevronUp size={18} /> : <I.ChevronDown size={18} />}
      </button>
      {open && <Aims q={q} />}
    </aside>
  );
}

/** A page of the story, or the verdict of a challenge. */
/** Identifies one scene, so that postponing it does not postpone the next chapter. */
const sceneKey = (q: QuestDTO) => `${q.id}${q.step}${q.ending}`;
/** Is a scene of the story on screen right now? Other dialogs wait for it. */
export const sceneOpen = () => {
  const q = S.me?.quest;
  return !!q?.scene && S.later !== sceneKey(q);
};
export function SceneDialog() {
  const q = S.me?.quest;
  if (!q?.scene || S.report || S.lapse) return null;
  const key = sceneKey(q);
  if (S.later === key)
    return (
      <button
        type="button"
        class="crisis-pill story"
        onClick={() => {
          S.later = '';
          notify();
        }}
      >
        <I.BookOpen size={17} />
        {q.id === 'story' ? 'Affaire Vauclair' : SCENARIOS[q.id].name}
      </button>
    );
  const won = q.ending === 'won',
    acts = inActs(q.id);
  if (won || q.ending === 'lost')
    return (
      <div class="veil">
        <div class="modal scene" role="dialog" aria-label={acts ? 'Fin de la campagne' : 'Fin du défi'}>
          {won ? <Medal n={q.medal} big /> : <I.CloudRain class="lost-i" size={64} aria-hidden="true" />}
          <h2>{won ? `Médaille : ${MEDALS[q.medal].toLowerCase()}` : 'Défi perdu'}</h2>
          <p>
            {won
              ? acts
                ? `« ${SCENARIOS[q.id].name} » : la ville a tenu jusqu’à la dernière page. « Horizon » continue sans fin, si le cœur vous en dit.`
                : `« ${SCENARIOS[q.id].name} » relevé en ${since(q.day)}. ${q.medal > 1 ? 'Il y a mieux à faire, et vous savez maintenant où.' : 'Difficile de faire mieux.'}`
              : `« ${SCENARIOS[q.id].name} » vous échappe cette fois. Votre ville, elle, continue : vous pouvez retenter quand vous voudrez.`}
          </p>
          <footer>
            <button
              type="button"
              class="btn ghost"
              onClick={() => {
                cmd({ k: 'scene', choice: 0 });
                setPanel('quests');
              }}
            >
              Voir les autres défis
            </button>
            <button type="button" class="btn" onClick={() => cmd({ k: 'scene', choice: 0 })}>
              Continuer
            </button>
          </footer>
        </div>
      </div>
    );
  if (acts) {
    const act = isCampaign(q.id) ? CAMPAIGNS[q.id][q.step] : null,
      Ic = QUEST_ICON[q.id];
    return (
      <div class="veil story">
        <div class="modal scene" role="dialog" aria-label={titleOf(q)}>
          <header>
            <Ic size={44} aria-hidden="true" />
            <div>
              <small>{act ? `${SCENARIOS[q.id].name}, ${clock(q).toLowerCase()}` : 'Après la dernière page'}</small>
              <h2>{titleOf(q)}</h2>
            </div>
          </header>
          <div class="tale">
            <p>{act ? act.text : HORIZONS[q.step % HORIZONS.length]}</p>
          </div>
          <Aims q={q} />
          {act && (
            <p class="muted">
              {q.paid ? 'La ville a déjà touché la prime de cet acte.' : `À la clé : ${nf(act.gift)} € pour la ville.`}
            </p>
          )}
          <footer>
            <button type="button" class="btn" onClick={() => cmd({ k: 'scene', choice: 0 })}>
              Au travail
            </button>
          </footer>
        </div>
      </div>
    );
  }
  const end = q.ending ? ENDINGS[q.ending as EndingId] : null,
    s = CHAPTERS[q.step],
    who = end ? (q.ending === 'silence' ? 'heir' : 'press') : s.who,
    a = who && who !== 'heir' ? q.cast[who] : undefined,
    name = who === 'heir' ? tell('$heir', q) : a?.name;
  return (
    <div class="veil story">
      <div class="modal scene" role="dialog" aria-label={(end ?? s).title}>
        <header>
          {who && (
            <Face
              id={who === 'heir' ? HEIR_FACE : a?.id || 7}
              sex={a?.sex ?? 0}
              age={who === 'heir' ? 58 : a?.age}
              name={name}
              mood={who === 'heir' ? 78 : 42}
            />
          )}
          <div>
            <small>{end ? 'Épilogue' : `Chapitre ${q.step + 1} sur ${CHAPTERS.length}`}</small>
            <h2>{(end ?? s).title}</h2>
            {name && (
              <p>
                {name}
                {who === 'deputy' ? ', bras droit' : who === 'heir' ? ', héritier' : ''}
              </p>
            )}
          </div>
        </header>
        <div class="tale">
          {linesFor((end ?? s).lines, q.marks).map((t) => (
            <p key={t}>{tell(t, q)}</p>
          ))}
        </div>
        {end ? (
          <footer>
            <button type="button" class="btn" onClick={() => cmd({ k: 'scene', choice: 0 })}>
              Refermer le dossier
            </button>
          </footer>
        ) : (
          <>
            <div class="choices">
              {s.choices.map((c, i) => (
                <button type="button" key={c.mark} onClick={() => cmd({ k: 'scene', choice: i })}>
                  <b>{c.label}</b>
                  <small>{c.hint}</small>
                </button>
              ))}
            </div>
            <footer>
              <small>L’histoire attend votre réponse. La ville, non.</small>
              <button
                type="button"
                class="link"
                onClick={() => {
                  S.later = key;
                  notify();
                }}
              >
                Plus tard
              </button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
const METAL = ['', '#d9a520', '#9aa6b2', '#b8733a'];
function Medal({ n, big }: { n: number; big?: boolean }) {
  const s = big ? 96 : 34;
  return (
    <svg class={big ? 'medal big' : 'medal'} width={s} height={s} viewBox="0 0 40 40" role="img" aria-label={MEDALS[n]}>
      <path d="M11 2h7l4 14h-6ZM29 2h-7l-4 14h6Z" fill="#2453a6" />
      <circle cx="20" cy="26" r="12" fill={METAL[n]} />
      <circle cx="20" cy="26" r="9" fill="none" stroke="#fff8" stroke-width="1.6" />
      <path d="M20 19l2.1 4.5 4.9.6-3.6 3.4 1 4.9-4.4-2.4-4.4 2.4 1-4.9-3.6-3.4 4.9-.6Z" fill="#fff" />
    </svg>
  );
}
function Card({ k }: { k: ScenarioId }) {
  const me = S.me!,
    s = SCENARIOS[k],
    Ic = QUEST_ICON[k],
    best = me.medals[k],
    now = me.quest?.id === k,
    no = me.quest
      ? 'Une partie est déjà en cours'
      : s.citizen && me.city >= 0
        ? 'Se joue sans mairie'
        : !s.citizen && me.city < 0
          ? 'Réservé aux maires'
          : '';
  return (
    <li class={now ? 'now' : ''}>
      <Ic size={24} aria-hidden="true" />
      <div>
        <b>{s.name}</b>
        <p>{s.desc}</p>
        {s.days && (
          <small>
            Or en {s.days[0]} jours, argent en {s.days[1]}, bronze en {s.days[2]}.
          </small>
        )}
        {k === 'story' && best && <small>Meilleure fin : {ENDINGS[ENDS[best - 1]].title.toLowerCase()}.</small>}
      </div>
      {k !== 'story' && k !== 'horizon' && !!best && <Medal n={best} />}
      {!now && (
        <button type="button" class="btn" disabled={!!no} title={no} onClick={() => cmd({ k: 'quest', id: k })}>
          {best ? 'Rejouer' : 'Commencer'}
        </button>
      )}
    </li>
  );
}
function Ambition({ f, done }: { f: Feat; done: boolean }) {
  return (
    <li class={done ? 'done' : ''}>
      {done ? <I.Award size={22} aria-label="Réalisée" /> : <I.CircleDashed size={22} aria-label="À réaliser" />}
      <div>
        <b>{f.name}</b>
        <small>{done ? f.desc : f.aims.map((a) => a.text).join(', ') || 'Mener la campagne jusqu’à la vérité'}</small>
        {f.gift && (
          <small class="gift">
            <I.Landmark size={13} /> {BUILDINGS[f.gift].name}
          </small>
        )}
      </div>
    </li>
  );
}
/** What passed through the region: silhouettes until somebody tells of it, a portrait once met. */
function Tales({ view }: { view: View }) {
  const album = S.me!.album,
    met = LEGEND_IDS.filter((k) => album[k]).length;
  return (
    <Sec t="Légendes">
      <p class="muted">
        {met
          ? `${met} sur ${LEGEND_IDS.length} dans l’album. Elles viennent quand elles veulent, et ne servent à rien.`
          : 'On raconte des choses, dans la région. Rien de vérifié. Aucune n’est utile, toutes sont rares.'}
      </p>
      <ul class="tales">
        {LEGEND_IDS.map((k) => {
          const [lv, day] = album[k] ?? [0, 0],
            d = LEGENDS[k];
          return (
            <li key={k} class={`l${lv}`}>
              <span>
                <img src={view.legends.portrait(k)} alt="" />
              </span>
              <strong>{lv ? d.name : 'Inconnu'}</strong>
              {lv > 0 && <small>{`${lv === 2 ? 'Vu de vos yeux' : 'Raconté'} en ${dateOf(day)}`}</small>}
              <p>{lv === 2 ? d.tale : d.hint}</p>
            </li>
          );
        })}
      </ul>
    </Sec>
  );
}
export function Quests({ view }: { view: View }) {
  const me = S.me!,
    q = me.quest,
    [sure, setSure] = useState(false),
    done = FEAT_KEYS.filter((k) => me.feats.includes(k)).length;
  return (
    <Sheet
      title="Objectifs"
      sub={`${done} ambitions sur ${FEAT_KEYS.length}${myCity() ? '' : ', sans mairie pour l’instant'}`}
      onClose={() => setPanel('')}
    >
      {q && (
        <Sec t={titleOf(q)}>
          <p class="muted">{clock(q)}</p>
          <Aims q={q} />
          <div class="row">
            {q.scene && (
              <button
                type="button"
                class="btn"
                onClick={() => {
                  S.later = '';
                  setPanel('');
                }}
              >
                Lire la suite
              </button>
            )}
            <button
              type="button"
              class="btn ghost"
              onClick={() => {
                if (sure) cmd({ k: 'quest', id: '' });
                setSure(!sure);
              }}
            >
              {sure ? 'Confirmer l’abandon' : 'Abandonner'}
            </button>
          </div>
        </Sec>
      )}
      <Sec t="Campagnes">
        <ul class="quests">
          <Card k="story" />
          {CAMPAIGN_KEYS.map((k) => (
            <Card key={k} k={k} />
          ))}
        </ul>
      </Sec>
      <Sec t="Sans fin">
        <p class="muted">Des objectifs écrits pour votre ville telle qu’elle est, l’un après l’autre, sans dernier.</p>
        <ul class="quests">
          <Card k="horizon" />
        </ul>
      </Sec>
      <Sec t="Défis">
        <ul class="quests">
          {CHALLENGES.map((k) => (
            <Card key={k} k={k} />
          ))}
        </ul>
      </Sec>
      <Sec t="Ambitions">
        <p class="muted">Aucune limite de temps. Certaines débloquent un monument à bâtir.</p>
        <ul class="feats">
          {FEAT_KEYS.map((k) => (
            <Ambition key={k} f={featOf(k)} done={me.feats.includes(k)} />
          ))}
        </ul>
      </Sec>
      <Tales view={view} />
    </Sheet>
  );
}

const CHALLENGES = SCENARIO_KEYS.filter((k) => k !== 'story' && !inActs(k));
/** Choice of a game on the front page. */
export function GamePick({ v, set }: { v: ScenarioId | ''; set: (k: ScenarioId | '') => void }) {
  const kind = !v ? 'free' : v === 'story' || inActs(v) ? 'story' : 'challenge';
  return (
    <div class="game">
      <div class="chips three">
        {(
          [
            ['story', 'Campagne', 'story'],
            ['free', 'Bac à sable', ''],
            ['challenge', 'Défi', 'debt'],
          ] as const
        ).map(([k, l, to]) => (
          <button
            type="button"
            key={k}
            class={kind === k ? 'on' : ''}
            aria-pressed={kind === k}
            onClick={() => set(to)}
          >
            {l}
          </button>
        ))}
      </div>
      {kind === 'story' && (
        <select aria-label="Campagne" value={v} onChange={(e) => set(e.currentTarget.value as ScenarioId)}>
          {(['story', ...CAMPAIGN_KEYS, 'horizon'] as const).map((k) => (
            <option key={k} value={k}>
              {SCENARIOS[k].name}
            </option>
          ))}
        </select>
      )}
      {kind === 'challenge' && (
        <select aria-label="Défi" value={v} onChange={(e) => set(e.currentTarget.value as ScenarioId)}>
          {CHALLENGES.filter((k) => !SCENARIOS[k].citizen).map((k) => (
            <option key={k} value={k}>
              {SCENARIOS[k].name}
            </option>
          ))}
        </select>
      )}
      <p>
        {v
          ? SCENARIOS[v].desc
          : 'Votre ville, votre rythme. Aucun objectif imposé. Campagnes et défis restent à portée de main.'}
      </p>
    </div>
  );
}
