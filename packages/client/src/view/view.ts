/** Isometric rendering: the view itself, its loop and its objects. What it draws is in the modules it calls. */

import {
  BUILDINGS,
  type BuildingDTO,
  bastionOf,
  CELL,
  CELLS,
  cx,
  cy,
  type Ground,
  genOf,
  HS,
  idx,
  inMap,
  lift,
  MAP,
  MAX_BEND,
  MAX_BRUSH,
  MAX_NODES,
  restOf,
  type Study,
  SUPPLY,
  snowline,
  sunHeight,
  TICKS_PER_DAY,
  TREELINE,
  type TripDTO,
  UNITS,
  wearOf,
} from '@mandat/shared';
import * as T from 'three';
import { type Level, measure } from '../drive/power.ts';
import type { Soil } from '../drive/soil.ts';
import { ask, cmd, notify, now, on, S, saveOpts, sky as skyNow, type Tool, toast, waking } from '../state.ts';
import { Access } from './access.ts';
import { Afar } from './afar.ts';
import { along, awake, lean, mostly, phase, turning } from './almanac.ts';
import { Alps } from './alps.ts';
import { Altitude } from './altitude.ts';
import { audit } from './audit.ts';
import { Beacons } from './beacons.ts';
import { Bench, LOOKS } from './bench.ts';
import { bend, covered, length } from './bends.ts';
import { livery, white } from './camo.ts';
import type { Kind } from './cast.ts';
import { Cataracts } from './cataract.ts';
import { CROPS } from './cladding.ts';
import { Contact, type Hull } from './contact.ts';
import { Crowd, type Deed } from './crowd.ts';
import type { Coach, Cycle } from './cycle.ts';
import { course, lace, sweep } from './drafting.ts';
import { type Dress, dressOf } from './dress.ts';
import { soft } from './dust.ts';
import { Ease, giveUp, type Step } from './ease.ts';
import { Fall, flames } from './elements.ts';
import { Errands, finish, type Job } from './errands.ts';
import { BARE, FROSTED, SECTORS, STRAYS, WOODS } from './essences.ts';
import { POOL, pools } from './facade.ts';
import { Fair } from './fair.ts';
import { FLEET, headlight, headlightMat, hueOf, PAINT, type VehicleKind, vehicle, vehicleOf } from './fleet.ts';
import { HAZEL, HERBS } from './flora.ts';
import { body, circle, feet, folks, moveActors, rooted } from './folk.ts';
import { FOLK, GAIT } from './gaits.ts';
import { garrisonOf, onFoot } from './garrison.ts';
import { isGesture } from './gestures.ts';
import { hang } from './glints.ts';
import { type Grove, type Planted, Sight } from './grove.ts';
import { HandTools, TOOLS_SEEN, type Work } from './handtools.ts';
import { climate, fall, placeTip, splash } from './heavens.ts';
import { advance, crosses, type Journey } from './journeys.ts';
import { stands } from './kerb.ts';
import { Legends } from './legends.ts';
import { Life } from './life.ts';
import {
  BEYOND,
  banked,
  bare,
  bush,
  column,
  conifer,
  Finish,
  groundMat,
  leafy,
  oak,
  pine,
  post,
  setGroom,
  slim,
  specks,
  uni,
  waterMat,
  willow,
  worn,
} from './look.ts';
import { Mist } from './mist.ts';
import { blades, bus } from './models.ts';
import { lifted, type Shape } from './openings.ts';
import { Outdoors } from './outdoors.ts';
import { type Exit, shaped, source } from './outland.ts';
import { outline } from './outline.ts';
import { Streets } from './parade.ts';
import { Penstocks } from './penstock.ts';
import { Pilot } from './pilot.ts';
import { Planner } from './planner.ts';
import { Plans } from './plans.ts';
import { faceGroves, frameGroves, grow, sprig } from './planting.ts';
import { Plaques } from './plaques.ts';
import { Play } from './play.ts';
import { brink, follow, input, pan, pick, unitAt } from './pointing.ts';
import {
  AROUND,
  buildBuildings,
  buildChunk,
  buildRoads,
  frontage,
  kindleAll,
  lightUp,
  mood,
  putLamps,
  raiseAll,
  rise,
  touch,
  unseen,
  unveil,
} from './raising.ts';
import { Rambles } from './rambles.ts';
import { ambience, land, open, sky, street, swap, twin, weather } from './real.ts';
import { Relief } from './relief.ts';
import { Riders } from './riders.ts';
import { type Floor, inWorks } from './rise.ts';
import { between } from './round.ts';
import type { Sketch } from './routing.ts';
import type { Saloon } from './saloon.ts';
import { Scenery } from './scenery.ts';
import type { Figure } from './seaside.ts';
import { Share } from './share.ts';
import { Shock } from './shock.ts';
import { roll } from './sirens.ts';
import { type Felled, Site } from './site.ts';
import { size, spare } from './snug.ts';
import { type Bulk, bulkOf, MAN, type Pole, Solids, TRACKED } from './solids.ts';
import { Islands, Rests } from './squares.ts';
import { Steps } from './steps.ts';
import { Streams } from './streams.ts';
import { Streetlight } from './streetlight.ts';
import { hash, lit, rainbow, STREET } from './surface.ts';
import { Terraces } from './terraces.ts';
import { curve, flatten, landed, paintGround, paintOver, print, raiseGround } from './terrain.ts';
import { thrift } from './thrift.ts';
import { facing, Traffic } from './traffic.ts';
import { type Seats, shut } from './tribune.ts';
import { afar, bike, crankset, helmet, kick, moto } from './twowheels.ts';
import { Walls } from './walls.ts';
import { Warmup } from './warm.ts';
import { Ways } from './ways.ts';
import { Workshop } from './workshop.ts';
import {
  AIR,
  BESIDE,
  CALM,
  CH,
  CHILDHOOD,
  CLOSE,
  DIM,
  FIRES,
  FUMES,
  GATHER,
  HIGH,
  M1,
  mobile,
  N,
  NC,
  NOWHERE,
  outskirts,
  overlay,
  type Paced,
  REACH,
  SEA,
  SLICE,
  STAND,
  SUPPLY_TINT,
  TILT,
  type Tip,
  UNHURRIED,
} from './yardstick.ts';

SUPPLY_TINT[SUPPLY.live] = [64, 196, 255, 190];
SUPPLY_TINT[SUPPLY.dry] = [120, 126, 134, 190];
SUPPLY_TINT[SUPPLY.served] = [66, 182, 112, 175];
SUPPLY_TINT[SUPPLY.short] = [240, 150, 40, 220];
SUPPLY_TINT[SUPPLY.apart] = [216, 52, 43, 210];
SUPPLY_TINT[SUPPLY.source] = [31, 111, 208, 220];
export class View {
  r: T.WebGLRenderer;
  scene = new T.Scene();
  cam = new T.OrthographicCamera(-1, 1, 1, -1, -260, 600);
  target = new T.Vector3(MAP / 2, 1, MAP / 2);
  zoom = 26;
  yaw = Math.PI / 4;
  yawTo = Math.PI / 4;
  corner = new Float32Array(M1 * M1);
  deck = new Float32Array(M1 * M1);
  /** Level of the platform under each cell, NaN where nothing is built. */
  pads = new Float32Array(N).fill(Number.NaN);
  /** What the relief, then the streets, were last drawn from. */
  private sig = [Number.NaN, Number.NaN];
  private railed: unknown = null;
  ground!: T.Mesh;
  over!: T.Mesh;
  gTex: T.DataTexture;
  oTex: T.DataTexture;
  readonly ways: Ways;
  private sea: T.Mesh;
  /** Land beyond the map: its own reflection, so that rivers and hills carry on. */
  beyond!: T.Mesh;
  groups = new Map<
    string,
    { mesh: T.InstancedMesh; ids: number[] /** Rank in `ids` of each one in the picture. */; shown: number[] }
  >();
  trees: T.InstancedMesh[] = [];
  leaf!: T.Material;
  wood: T.BufferGeometry[][] = [];
  /** Level of detail of the trees: 0 close, 1 usual, 2 from the sky, 3 from so high that one stands for two. */
  lod = 0;
  /** Undergrowth, rocks and reeds, hidden from afar. */
  herbs: T.InstancedMesh[] = [];
  sprigs = new Map<number, T.BufferGeometry>();
  /** Fires: x, y, z, size. Matrices are rebuilt every frame so that each one flickers. */
  hearths: [number, number, number, number][] = [];
  private water = 0;
  /** Time of the last easing of snow and water, in seconds. */
  private eased = 0;
  blade: T.InstancedMesh;
  actors: T.InstancedMesh[] = [];
  /** Vehicles from far away, and the same ones made for close views, one per kind of actor, built when first needed. */
  bare: T.BufferGeometry[] = [];
  dressed: (T.BufferGeometry | null)[] = [];
  close = false;
  /** From where a car is six pixels long, a few boxes in its colours: see outline.ts. */
  private tiny: T.BufferGeometry[] = [];
  speck = (i: number) => (this.tiny[i] ??= outline(this.bare[i]));
  distant = 0;
  /** The same vehicles far from somebody on the ground. */
  afar!: Afar;
  /** Where each car was when last drawn close by, and how far it had gone. */
  covered = new Map<number, [x: number, z: number, way: number]>();
  actorIds: number[][] = [[], [], [], [], [], [], [], [], [], [], ...FLEET.slice(1).map(() => [])];
  traffic!: Traffic;
  /** Fire report of the server already drawn. */
  embers: unknown = null;
  lamps: T.InstancedMesh;
  streetlight = new Streetlight(MAP, 9000 + 2500);
  shopHours = -1;
  private flames: T.InstancedMesh;
  private blaze: ReturnType<typeof flames>;
  private smoke: T.InstancedMesh;
  /** Colour and opacity of each puff of smoke. */
  private fume = new T.InstancedBufferAttribute(new Float32Array(FUMES * 4), 4);
  /** Mouth of each chimney, and how wide the plume leaves it. */
  smokers: { at: T.Vector3; r: number }[] = [];
  private finish!: Finish;
  bed = new T.DataTexture(new Uint8Array(M1 * M1), M1, M1, T.RedFormat);
  posts!: T.InstancedMesh; /** True: keep the chosen quality even if the device struggles (screenshots). */
  hold = false;
  /** Images since the last look at the pace. */
  private since = 0;
  /** Picture in use: 0 low, 1 medium, 2 ultra. -1 before the first image. */
  private look3 = -1;
  /** Steps given up because the machine could not follow. Only when the player left the choice to us. */
  /** What the player chose last, and what is given up to keep the picture smooth: see ease.ts. */
  private picked = -2;
  private ease = new Ease();
  private steps: Step[] = [];
  /** Shadows given up for the same reason. */
  private flat = false;
  /** Simple trees and bare meadows: what is left to give when the processor does all the drawing. */
  lean = false;
  private seen = 0; /** Target altitude: the camera stays centred on the ground, even very close. */
  lift = 1.7;
  sun = new T.DirectionalLight(0xffffff, 3);
  private hemi = new T.HemisphereLight(0xcfe6ff, 0x8a9a6a, 1.4);
  rain = new Fall(hash);
  mark: T.Mesh;
  chunks: { mesh: T.Mesh; ids: number[]; from: number[]; feet: number[]; smoke: T.Vector3[] }[] = [];
  stale = new Set<number>();
  home = new Map<number, number>();
  life!: Life;
  private relief!: Relief;
  /** The model each building of `groups` was last drawn with. */
  kinds = new Map<number, string>();
  /** Where nobody can stand: see walls.ts. */
  readonly walls = new Walls(
    (id) => this.shape(id),
    (b) => this.yBase(b.x, b.y, b.n),
  );
  legends!: Legends;
  alps!: Alps;
  rambles!: Rambles;
  plaques!: Plaques;
  wasUnder = false;
  /** Pointer of the building grid: x, z, strength, reach. */
  mesh = { uPen: { value: new T.Vector4(0, 0, 0, 14) } };
  /** The building about to be placed, drawn where it would stand. */
  ghost: T.Mesh | null = null;
  ghostKey = '';
  /** Where a finger left the ghost, waiting for a confirmation. -1: nowhere. */
  pinned = -1;
  /** Good places for the tool in hand, kept until the map changes. */
  fits: { key: string; map: Uint8Array } = { key: '', map: new Uint8Array(0) };
  stamp = 0;
  dirty = { h: true, road: true, b: true, tree: true, ground: true, over: true };
  hover = -1;
  drag: { x: number; y: number } | null = null;
  keys = new Set<string>();
  season = -1;
  turn = 0;
  hue = new T.Color();
  frames = 0;
  private warm!: Warmup;
  private slowT = 0;
  private lastOver = 0;
  m4 = new T.Matrix4();
  q = new T.Quaternion();
  v = new T.Vector3();
  s3 = new T.Vector3();
  c = new T.Color();
  up = new T.Vector3(0, 1, 0);
  eu = new T.Euler();
  /** Umbrellas of this frame: x, y, z, heading, owner. */
  wet: number[] = [];

  get canvas() {
    return this.el;
  }
  constructor(readonly el: HTMLCanvasElement) {
    this.r = new T.WebGLRenderer({
      canvas: el,
      antialias: !mobile || devicePixelRatio < 2.5,
      powerPreference: 'high-performance',
    });
    // The card was lost, and is back: everything it held is gone. The town itself is safe on the server.
    el.addEventListener('webglcontextrestored', () => location.reload());
    this.r.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2));
    // Reading the log of each program stops everything until the card has finished it: for us, and for the browser tests.
    this.r.debug.checkShaderErrors = import.meta.env.DEV || navigator.webdriver;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = T.PCFShadowMap;
    this.r.toneMappingExposure = 1.22;
    this.r.shadowMap.autoUpdate = false;
    this.finish = new Finish(this.r);
    // The street and the map each have their film: both are ready before they are needed.
    for (const film of [T.ACESFilmicToneMapping, T.NeutralToneMapping]) {
      this.r.toneMapping = film;
      this.finish.prepare();
    }
    ambience(this.r).dispose();
    this.bed.magFilter = this.bed.minFilter = T.LinearFilter;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(mobile ? 1536 : 4096);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 2;
    this.scene.add(this.sun, this.sun.target, this.hemi);
    hang(this.scene);
    this.gTex = new T.DataTexture(new Uint8Array(MAP * MAP * 16), MAP * 2, MAP * 2);
    this.gTex.colorSpace = T.SRGBColorSpace;
    this.gTex.wrapS = this.gTex.wrapT = T.MirroredRepeatWrapping;
    uni.soil.value = this.gTex;
    this.gTex.magFilter = T.LinearFilter;
    this.gTex.minFilter = T.LinearFilter;
    this.oTex = new T.DataTexture(new Uint8Array(N * 4), MAP, MAP);
    this.oTex.colorSpace = T.SRGBColorSpace;
    this.oTex.magFilter = T.NearestFilter;
    this.oTex.minFilter = T.LinearFilter;
    const g = new T.BufferGeometry(),
      pos = new Float32Array(M1 * M1 * 3),
      uv = new Float32Array(M1 * M1 * 2),
      ix = new Uint32Array(N * 6);
    for (let y = 0; y < M1; y++)
      for (let x = 0; x < M1; x++) {
        const i = y * M1 + x;
        pos[i * 3] = x;
        pos[i * 3 + 2] = y;
        uv[i * 2] = x / MAP;
        uv[i * 2 + 1] = y / MAP;
      }
    for (let i = 0; i < N; i++) {
      const a = cy(i) * M1 + cx(i);
      ix.set([a, a + M1, a + 1, a + 1, a + M1, a + M1 + 1], i * 6);
    }
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(new T.BufferAttribute(ix, 1));
    this.ground = new T.Mesh(
      g,
      twin(groundMat(this.gTex), () => land(this.gTex)),
    );
    this.ground.receiveShadow = true;
    this.ground.frustumCulled = false;
    this.over = new T.Mesh(g, overlay(this.oTex, this.mesh));
    this.over.frustumCulled = false;
    this.over.renderOrder = 3;
    const wm = waterMat(this.bed, SEA / HS);
    this.bed.wrapS = this.bed.wrapT = T.MirroredRepeatWrapping;
    const wg = new T.PlaneGeometry(MAP + BEYOND * 2, MAP + BEYOND * 2);
    wg.rotateX(-Math.PI / 2);
    wg.translate(MAP / 2, SEA, MAP / 2);
    this.sea = new T.Mesh(wg, wm);
    this.sea.receiveShadow = true;
    this.beyond = new T.Mesh(outskirts(), this.ground.material);
    this.beyond.frustumCulled = false;
    this.ways = new Ways(
      (x, z) => this.yRoad(x, z),
      (x, z, i) => (Number.isFinite(this.pads[i]) ? this.yBase(cx(i), cy(i), 1) + 0.02 : this.yAt(x, z)),
      (order) => {
        const o = { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order };
        return twin(worn(new T.MeshLambertMaterial(o)), () => street(o));
      },
    );
    const L = lit();
    const F = lit({}, false, true);
    this.leaf = F;
    this.wood = [mobile, true].map((l) => [
      conifer(l),
      leafy(l),
      slim(l),
      pine(l),
      bush(l),
      bare(l),
      oak(l),
      willow(l),
      column(l),
    ]);
    this.wood.push(specks(), specks(true));
    this.posts = this.inst(post(), L, 9000);
    this.posts.castShadow = true;
    this.posts.userData.hard = true;
    this.posts.name = 'lamp post';
    this.blade = this.inst(blades(), L, 400);
    const A = lit({}, true),
      V = lit({}, false, false, true);
    this.actors = [
      // People have a drawing of their own, see crowd.ts: this place only keeps the ranks of the others.
      this.inst(new T.BufferGeometry(), A, 1),
      this.inst(vehicle('sedan'), A, 2500),
      this.inst(bus(), V, 1200),
      this.inst(afar(bike), A, 500),
      this.inst(afar(moto), A, 400),
      this.inst(vehicle('volt'), A, 2500),
      // One more kind of actor per model of the fleet, in the order of FLEET.
      ...FLEET.slice(1).map((k) => this.inst(vehicle(k), A, 1200)),
      this.inst(
        afar(() => bike(true)),
        A,
        1500,
      ),
      this.inst(
        afar(() => moto(true)),
        A,
        600,
      ),
      this.inst(afar(kick), A, 400),
      this.inst(
        afar(() => kick(true)),
        A,
        700,
      ),
    ];
    this.actors.forEach((m, k) => {
      m.name = `${k === 3 || k === 4 || k >= this.idle ? 'two' : 'car'}:${k}`;
      m.userData.hard = k > 0;
    });
    for (let i = 0; i < NC * NC; i++) {
      const mesh = spare(new T.Mesh(new T.BufferGeometry(), this.bMat));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = false;
      this.scene.add(mesh);
      this.chunks.push({ mesh, ids: [], from: [], feet: [], smoke: [] });
    }
    this.streams = new Streams(
      this.scene,
      twin(banked(groundMat(this.gTex)), () => banked(land(this.gTex))),
    );
    this.cataracts = new Cataracts(this.scene);
    this.terraces = new Terraces(this.scene, this.bMat);
    this.penstocks = new Penstocks(this.scene, this.bMat);
    this.mist = new Mist(this.scene, this.bed, HS);
    this.relief = new Relief(this.scene, this);
    stands.clear = (x, z) => {
      const built = this.walls.sure(x, z);
      return built === null ? null : !built;
    };
    stands.posts = (x, z) => this.poles(x, z, 0.5);
    this.life = new Life(this, this.bMat, A, livery(lit({}, true)));
    this.outdoors = new Outdoors(this, this.bMat);
    this.streets = new Streets(this, this.bMat);
    this.fair = new Fair(this, this.bMat);
    this.play = new Play(this, this.bMat);
    this.alps = new Alps(this, this.life, this.bMat);
    this.rambles = new Rambles(this, this.bMat);
    this.legends = new Legends(this);
    this.scene.add(this.legends.group);
    this.plaques = new Plaques(this.scene, this.bMat);
    this.pilot = new Pilot(this);
    this.people = new Crowd(this.scene);
    this.tools = new HandTools(this.scene, this.bMat);
    this.helmets = [this.inst(helmet(false), A, 500), this.inst(helmet(true), A, 400)];
    this.cranks = this.inst(crankset(), A, 500);
    this.traffic = new Traffic(this.scene, V, (x, z) => this.yRoad(x, z));
    this.bare = this.actors.map((a) => a.geometry);
    this.afar = new Afar(
      this.scene,
      () => this.actors,
      (k, tier) => (tier > 1 ? this.speck(k) : this.bare[k]),
    );
    for (const a of this.actors) a.castShadow = true;
    this.beams = this.inst(headlight(), headlightMat(), 900);
    this.beams.receiveShadow = false;
    this.beams.renderOrder = 3;
    this.drops = this.inst(
      new T.RingGeometry(0.84, 1, 20).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: '#dcebf5',
        transparent: true,
        opacity: 0.5,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
      1100,
    );
    this.drops.receiveShadow = false;
    const lg = new T.PlaneGeometry(POOL, POOL);
    lg.rotateX(-Math.PI / 2);
    this.lamps = this.inst(lg, pools(), 9000);
    this.shock = new Shock(
      this.scene,
      this.posts,
      this.lamps,
      S.bare,
      MAP,
      (x, z, d, late) => this.outdoors.begin({ t: 'blown', x, y: z, d, late }),
      () => putLamps(this),
    );
    this.lamps.renderOrder = 2;
    this.blaze = flames(FIRES);
    this.flames = this.inst(this.blaze.geometry, this.blaze.material, FIRES);
    this.flames.renderOrder = 3;
    this.smoke = this.inst(new T.PlaneGeometry(1, 1).setAttribute('look', this.fume), soft('#ffffff', 1, true), FUMES);
    this.smoke.renderOrder = 4;
    this.mark = new T.Mesh(
      new T.RingGeometry(0.16, 0.22, 24).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: '#ffc933', depthTest: false, transparent: true, toneMapped: false }),
    );
    this.mark.renderOrder = 9;
    this.mark.visible = false;
    this.veil.className = 'haze';
    el.after(this.veil);
    this.scene.add(
      this.bow,
      this.ground,
      this.over,
      this.sea,
      this.beyond,
      this.ways.group,
      this.rain.group,
      this.mark,
    );
    addEventListener('resize', () => this.resize());
    this.resize();
    input(this);
    on('reset', () => {
      stands.reset();
      this.tread.clear();
      this.all();
      this.sites = new Set([...S.buildings.values()].filter(inWorks).map((b) => b.id));
      for (let i = 0; i < NC * NC; i++) this.stale.add(i);
      const c = S.cities[S.viewCity];
      if (c && !S.follow) this.look(c.x + 2, c.y + 2, S.me?.city === S.viewCity ? 17 : 24);
    });
    on('map', (m?: never) => {
      const change = m as unknown as { cells: number[]; rm: number[]; up: BuildingDTO[] };
      touch(this, change);
      if (this.beside(change)) this.nearby = performance.now();
      // Grass changes with nature only: no need to repaint everything when a shop opens.
      this.outdoors.forget();
      this.dirty.h = this.dirty.road = this.dirty.b = this.dirty.tree = this.dirty.ground = this.dirty.over = true;
      this.stamp++;
    });
    on('green', (grown?: never) => {
      setGroom(S.lawn, S.wood, S.tree);
      if (grown) this.dirty.tree = true;
    });
    on('layer', () => {
      this.beacons.read();
      this.dirty.over = true;
    });
    on('rest', () => stands.survey());
    on('draft', () => {
      this.dirty.b = true;
    });
    on('tool', () => {
      this.dirty.over = true;
      this.hover = this.pinned = -1;
      // From one kind of street to another the line goes on; any other tool drops it.
      if (!this.draws(S.tool)) this.chain = -1;
      if (!this.draws(S.tool)) this.planner.clear();
    });
    this.islands = new Islands(this.scene, this.bMat);
    this.halts.material = this.bMat;
    this.halts.castShadow = this.halts.receiveShadow = true;
    this.halts.frustumCulled = false;
    this.scene.add(this.halts);
    this.beacons = new Beacons(this.scene, (x, z) => Math.max(this.yAt(x, z), this.yRoad(x, z)));
    this.plans = new Plans(this.scene, MAX_NODES, (x, z) => this.yRoad(x, z));
    this.warm = new Warmup(this.r);
    const { shadowMap } = this.r,
      cast = shadowMap.render;
    shadowMap.render = (...a: Parameters<typeof cast>) => {
      if (!shadowMap.enabled || !shadowMap.needsUpdate) return;
      const back = this.plainly();
      cast.apply(shadowMap, a);
      back();
    };
    this.r.setAnimationLoop((t) => this.frame(t));
  }
  inst(g: T.BufferGeometry, m: T.Material, n: number) {
    const i = new T.InstancedMesh(g, m, n);
    i.count = 0;
    i.frustumCulled = false;
    i.receiveShadow = true;
    this.scene.add(i);
    return i;
  }
  /** Last time something changed where the player can see it: on foot, the rest of the region is redrawn at leisure. */
  private nearby = 0;
  private beside(m: { cells: number[]; rm: number[]; up: BuildingDTO[] }) {
    if (!this.pilot.on) return true;
    const { x, z } = this.pilot.cam.position,
      near = (X: number, Y: number) => Math.abs(X - x) < BESIDE && Math.abs(Y - z) < BESIDE;
    for (let i = 0; i < m.cells.length; i += CELL) if (near(cx(m.cells[i]), cy(m.cells[i]))) return true;
    for (const b of m.up) if (near(b.x, b.y)) return true;
    for (const id of m.rm) {
      const b = S.fallen.get(id);
      if (!b || near(b.x, b.y)) return true;
    }
    return false;
  }
  all() {
    for (const k in this.dirty) this.dirty[k as keyof typeof this.dirty] = true;
    this.urgent = true;
    this.settled = false;
    for (const j of ['relief', 'roads', 'ground', 'woods']) this.errands.drop(j);
    this.sig.fill(Number.NaN);
  }
  look(x: number, z: number, zoom?: number) {
    this.target.set(x, 1, z);
    if (zoom) this.zoom = zoom;
  }
  resize() {
    this.r.setSize(innerWidth, innerHeight, false);
  }
  /** The corners of the map already carry the works of the machines: the ground is drawn without its finer grid. */
  dented = false;
  /** Finer ground while the player stands on it, and its pieces. */
  fine: Float32Array | null = null;
  tiles: T.Mesh[] = [];
  banked = '';
  /** Does a stream or a river run here? */
  brook(x: number, z: number) {
    return this.streams.wet(x, z) || this.yAt(x, z) < SEA + 0.01;
  }
  yAt(x: number, z: number, c = this.corner) {
    if (this.fine && c === this.corner) return between(this.fine, MAP, x, z);
    const X = Math.min(MAP - 0.001, Math.max(0, x)),
      Z = Math.min(MAP - 0.001, Math.max(0, z)),
      a = X | 0,
      b = Z | 0,
      u = X - a,
      v = Z - b,
      i = b * M1 + a;
    return (c[i] * (1 - u) + c[i + 1] * u) * (1 - v) + (c[i + M1] * (1 - u) + c[i + M1 + 1] * u) * v;
  }
  /** The ways that leave the map, and the ground they were given beyond it. */
  exits: Exit[] = [];
  yOut(x: number, z: number) {
    const { k, y } = shaped(this.exits, x, z);
    return this.yAt(...source(x, z)) * (1 - k) + y * k;
  }
  yRoad(x: number, z: number) {
    // Beyond the edge, the land is a mirror of the region.
    if (x < 0 || z < 0 || x > MAP || z > MAP) return Math.max(this.yOut(x, z), SEA) + 0.03;
    const i = idx(Math.min(MAP - 1, Math.max(0, x | 0)), Math.min(MAP - 1, Math.max(0, z | 0)));
    // Whoever is in a yard stands on its floor, not on the earth under it.
    if (Number.isFinite(this.pads[i])) return this.yBase(cx(i), cy(i), 1) + 0.02;
    return (S.road[i] || S.rail[i] || covered[i] ? this.yAt(x, z, this.deck) : Math.max(this.yAt(x, z), SEA)) + 0.03;
  }
  /** Floor of a building, level with the street its gate opens on. */
  yBase(x: number, y: number, n: number) {
    const own = this.pads[idx(x, y)];
    if (Number.isFinite(own)) return Math.max(own, SEA) + 0.01;
    let m = 0;
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) m = Math.max(m, this.corner[(y + b) * M1 + x + a]);
    // Platforms stand on the sea, not on its bottom.
    return Math.max(m, SEA) + 0.01;
  }
  /** When each long job was last started. */
  private redrawn = new Map<string, number>();
  /** Gates the lamp posts already keep clear of. */
  gated = 0;
  /** When they were put there, and when what stands in the street was last listed, in milliseconds. */
  lamped = 0;
  listed = 0;
  /** Drawings made in advance, a few milliseconds at a time. */
  drawn = new Map<string, T.BufferGeometry>();
  /** Models asked for and not made yet, and whether those around the player stand. */
  late = new Set<string>();
  settled = false;
  /** Draws buildings on the other cores. */
  workshop = new Workshop();
  /** Material of a building that breaks: seen from inside too. */
  shell() {
    return lit({ side: T.DoubleSide });
  }
  /** Places that smoke because of the damage they took: x, y, z, size. */
  wounded: [number, number, number, number][] = [];
  private moods = '';
  private rounds = '';
  /** Facades face the street. */
  facing(b: BuildingDTO) {
    return facing(b, b.n);
  }
  /** Building sites in progress, to celebrate the day they open. */
  sites = new Set<number>();
  /** Step at which each site was last drawn, and the height its walls have reached. */
  reached = new Map<number, number>();
  readonly decks = new Map<number, Floor>();
  /** Wear each house was last drawn with, and until when (in seconds) its facade stays behind scaffolding once mended. */
  aged = new Map<number, number>();
  mending = new Map<number, number>();
  /** Which towns are villages, and where the others are: their houses are drawn again when that changes. */
  private countryside = '';
  windmills: [number, number, number, number][] = [];
  bMat = lit();
  /** Where the k-th tree of a cell stands. */
  trunk(i: number, k: number): [number, number] {
    if (k < 3) return [cx(i) + 0.18 + hash(i + k * 101) * 0.64, cy(i) + 0.18 + hash(i * 3 + k * 77) * 0.64];
    // The crowd of a closed forest fills the corners of the cell, where the first ones never stand.
    const q = (k + i) % 4;
    return [
      cx(i) + (q & 1 ? 0.82 : 0.02) + hash(i + k * 53) * 0.16,
      cy(i) + (q & 2 ? 0.82 : 0.02) + hash(i * 5 + k * 29) * 0.16,
    ];
  }
  /** Trees drawn on a cell. One stage of the simulation is a few trunks; deep in a forest the crowns touch each other. */
  stems(i: number) {
    const t = S.tree[i];
    if (t < 2) return t;
    const x = cx(i),
      y = cy(i);
    let around = 0;
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) if ((a || b) && inMap(x + a, y + b) && S.tree[idx(x + a, y + b)] > 1) around++;
    return t + (around > 6 ? 4 : around > 4 ? 2 : around > 2 ? 1 : 0);
  }
  /** Cells lent to a building site, which draws their trees itself. */
  cleared = new Set<number>();
  felled: Felled[] = [];
  /** Undergrowth of these cells, by kind. */
  weeds: Planted[][] = [];
  /** How many times cells were lent or given back: whatever grows there is drawn again. */
  clearings = 0;
  readonly pilot: Pilot;
  get paint() {
    return this.bMat;
  }
  openSite(soil: Soil, x0: number, z0: number, cells: number[]) {
    this.cleared = new Set(cells);
    this.clearings++;
    this.wild();
    this.felled = [];
    this.weeds = HERBS.map(() => []);
    this.errands.drop('woods');
    finish(grow(this));
    const r = this.scenery;
    return new Site(
      this.scene,
      soil,
      x0,
      z0,
      this.gTex,
      r?.leaf ?? this.leaf,
      r?.shapes ?? this.wood[0],
      this.felled,
      // Tall grass is already the business of the blades.
      this.weeds.flatMap((l, k) => {
        const g = r?.bush(k);
        return g && l.length ? [{ shape: g, tall: k === HAZEL ? 0.3 : 0.15, crown: 0.13, l }] : [];
      }),
      this.pilot.level,
      r?.shade,
    );
  }
  /** Flowers of empty plots are drawn with the houses: those of a site go when it opens, and come back when it closes. */
  private wild() {
    for (const i of this.cleared) this.stale.add(((cy(i) / CH) | 0) * NC + ((cx(i) / CH) | 0));
    this.dirty.b = true;
  }
  /** The player takes the controls of something, or gives them back. */
  hands(on: boolean) {
    this.over.visible = !on;
    this.noon = this.yaw;
    if (!on) this.plain();
    if (!on && this.cleared.size) {
      this.wild();
      this.cleared.clear();
      this.clearings++;
      this.dirty.tree = true;
    }
  }
  /** Height of a building above its base, as it was drawn. */
  roofs = new Map<number, number>();
  /** Buildings a machine has started on: the pieces are drawn by the site, no longer by the town. */
  readonly razed = new Set<number>();
  /** Takes a building out of the picture of the town, or gives it back. */
  raze(id: number, on = true) {
    if (on === this.razed.has(id)) return;
    const k = this.home.get(id),
      b = S.buildings.get(id);
    if (on) {
      this.razed.add(id);
      this.hide(id);
    } else this.razed.delete(id);
    if (k !== undefined) this.stale.add(k);
    else if (b) this.stale.add(((b.y / CH) | 0) * NC + ((b.x / CH) | 0));
    this.dirty.b = true;
  }
  /** The block of houses is drawn again a little later: until then this one shrinks to nothing. */
  hide(id: number) {
    const q = this.shape(id);
    if (!q || q.at) return;
    const { index, userData } = q.geo;
    if (!index) return;
    index.array.fill(index.array[q.from * 3], q.from * 3, q.to * 3);
    index.needsUpdate = true;
    // The lists without the small pieces still show it.
    if (userData.runs) userData.runs = [userData.runs[0]];
  }
  /** Every building the town still draws. */
  private *whole() {
    for (const b of S.buildings.values()) if (!this.razed.has(b.id)) yield b;
  }
  /** A building exactly as it is seen now, frames and balconies included, for whoever is going to break it. */
  carved(id: number): Shape | null {
    const q = this.shape(id);
    return q && lifted(q, this.relief.trim(id));
  }
  /** Street furniture that stands on the ground, for whoever may run into it. */
  get upright(): T.InstancedMesh[] {
    if (!this.hard.length) this.hard = this.scene.children.filter((o) => o.userData.hard) as T.InstancedMesh[];
    return this.hard;
  }
  /** Triangles of a building, as drawn at this moment. */
  shape(id: number): Shape | null {
    const k = this.home.get(id);
    if (k !== undefined) {
      const K = this.chunks[k],
        i = K.ids.indexOf(id);
      return i < 0
        ? null
        : { geo: K.mesh.geometry, from: i ? K.from[i - 1] : 0, to: K.from[i], at: null, y: K.feet[i] };
    }
    const g = this.groups.get(this.kinds.get(id) ?? ''),
      i = g?.ids.indexOf(id) ?? -1;
    if (g && i >= 0) {
      const geo = g.mesh.geometry,
        // As it stands, in the picture or not.
        at = new T.Matrix4().fromArray((g.mesh.userData.grove as Grove).matrices, i * 16);
      return { geo, from: 0, to: size(geo), at, y: at.elements[13] };
    }
    return null;
  }
  /** Aprons of the bases and of the airport: machines come down there. */
  landing(x: number, z: number) {
    const b = inMap(x, z) ? S.buildings.get(S.at[idx(Math.floor(x), Math.floor(z))]) : undefined;
    return !!b && /^(barracks|arms|airbase|navy|airport)$/.test(b.type);
  }
  /** How high one must fly over this place, above the ground: roofs, and a little air. */
  clearance(x: number, z: number) {
    if (!inMap(x, z)) return 0;
    const b = S.buildings.get(S.at[idx(Math.floor(x), Math.floor(z))]);
    if (b) return this.tall(b) + this.yBase(b.x, b.y, b.n) - this.yAt(x, z) + 0.35;
    // Nor does a helicopter come down on a statue.
    return S.wild.lore.marks.some((m) => m.t === 'statue' && Math.hypot(m.x - x, m.y - z) < 0.7) ? 0.7 : 0;
  }
  tall(b: BuildingDTO) {
    return this.roofs.get(b.id) ?? 0.3 + b.lv * 0.15;
  }
  *targets(me: number) {
    yield* this.life.field.marks(me);
    const war = S.wars.find((w) => w.a === me || w.b === me);
    if (war) yield* this.life.garrisons.marks(war.a === me ? war.b : war.a);
  }
  /** Direction of the sun while the player is on the ground: a real sky does not turn with the head. */
  private noon = 0;
  scenery: Scenery | null = null;
  /** Dress of the map itself: photographed in ultra, painted otherwise. */
  private plain() {
    this.dress(this.look3 > 1 ? (mobile ? 1 : 2) : 0, true);
  }
  /** Speed of the lives on show: 0 on pause, 1 at the normal speed, more when time runs. */
  beat = 1;
  /** Minutes of the town in a second: the pace of whatever goes from one place to another. */
  haste = 1;
  /** Is this trip on the picture? */
  private onShow = (j: Journey) => {
    const g = this.traffic.gaze;
    if (!crosses(j, g.x, g.z, g.r)) return false;
    const p = this.along(j, j.e / (j.L || 1));
    return this.sight.has(p.x, this.lift, p.z, 0.15) && this.sight.ahead(p.x, p.z);
  };
  /** Seconds lived by the people of the map: this clock stops with the game. */
  lived = 0;
  /** The same for whoever travels without a hurry of its own (boats, balloons, herds on the move): never slower than half
   * the pace of the town, so that a day at sea still fits in a day when time runs. */
  roamed = 0;
  /** Seconds roamed in one second of the player. */
  roam = 1;
  private felt = 0;
  /** Seconds lived since the last picture. */
  lap = 0;
  private pulse(sec: number) {
    const dt = Math.min(0.1, Math.max(0, sec - this.felt));
    this.felt = sec;
    this.lap = dt * this.beat;
    // Whoever goes somewhere runs on the clock of the town, whatever its speed. Those who stay on the spot only hurry up to
    // what still looks human; so does everybody around the player in the street.
    const live = S.ms && S.status === 'live',
      calm = this.pilot.on;
    this.beat = live ? Math.min(calm ? 5 : 8, Math.max(1, (10_000 / S.ms) ** 0.6)) : 0;
    this.haste = live ? (calm ? this.beat : Math.max(1, 10_000 / S.ms)) : 0;
    this.lived += dt * this.beat;
    this.roam = Math.max(this.beat, this.haste / 2);
    this.roamed += dt * this.roam;
    uni.stride.value = (uni.stride.value + dt * this.beat * 9.2) % 6283.185;
    advance(S.trips, dt * this.haste, { now: now(), haste: this.haste, calm, seen: this.onShow });
    roll(S.runs, dt * this.haste);
  }
  /** What the automatic choice rests upon, told to the player: the card found, and the picture it gets. */
  found() {
    const p = measure(mobile),
      best = [0, 1, 1, 2][p.level],
      now = Math.max(0, this.look3);
    return `Trouvé : ${p.name}. Image choisie : ${LOOKS[best]}${now < best ? `, allégée en ${LOOKS[now]} pour rester fluide` : ''}.`;
  }
  /** Follows the choice of the player, or what the graphics card can do. */
  private paintwork() {
    const pick = S.opts.look,
      best = pick >= 0 ? pick : [0, 1, 1, 2][measure(mobile).level];
    // Another choice of the player: whatever had been given up is offered again.
    if (pick !== this.picked) {
      this.picked = pick;
      this.ease.reset();
    }
    // Never below the pixels of the page: a blurred picture is worse than a slow one. A little finer than that even at
    // the lowest level, for screens that Windows enlarges.
    const finest = Math.min(devicePixelRatio, best ? (mobile ? 1.75 : 2) : 1.5);
    this.steps = giveUp(finest, pick < 0 ? best : 0, S.opts.shadows);
    const gone = this.steps.slice(0, this.ease.depth),
      n = best - gone.filter((s) => s === 'look').length,
      ratio = Math.max(Math.min(1, finest), finest - gone.filter((s) => s === 'sharp').length * 0.5);
    this.flat = gone.includes('flat');
    this.lean = n === 0 || gone.includes('lean');
    if (this.r.getPixelRatio() !== ratio) {
      this.r.setPixelRatio(ratio);
      this.resize();
    }
    if (n === this.look3) return;
    this.look3 = n;
    this.people.open(mobile ? Math.min(1, n) : n, n > 1);
    this.life.field.people.ranks.open(mobile ? Math.min(1, n) : n, n > 1);
    this.relief.level = n;
    if (!this.pilot.on) this.plain();
    this.clothe();
  }
  /** Grass, leaves and reflections around the player, as far as the graphics card allows. */
  dress(level: Level, map = false) {
    this.finish.sharp = level > 1;
    uni.vivid.value = level && map ? 1 : 0;
    // The same film whatever the graphics card; plainer lights need less of it.
    uni.film.value = map ? (level ? 1 : 0.7) : 0;
    if (level && map) uni.white.value.set(0.74, 0.88, 1.08);
    else uni.white.value.set(0.88, 0.92, 0.97);
    this.cast.open((map ? [0, 0, mobile ? 8 : 24] : [0, mobile ? 6 : 9, 18, 30])[map ? this.look3 : level] ?? 0);
    swap(this.scene, level > 0);
    // A film for the eye on the ground; on the map, colours keep their name.
    this.r.toneMapping = level && !map ? T.ACESFilmicToneMapping : T.NeutralToneMapping;
    this.r.toneMappingExposure = level ? (map ? 1.12 : 0.95) : 1.22;
    // The margins are shares of the depth seen by the sun. Those of the map follow the zoom.
    this.sun.shadow.normalBias = 0.004;
    this.sun.shadow.bias = -0.00007;
    if (level) void open(level > 2 && !mobile ? 1024 : 512);
    else sky.on.value = 0;
    if (!!level !== !!this.fine) {
      if (level) {
        const g = curve(this, this.corner);
        let r = g.next();
        while (!r.done) r = g.next();
        r.value();
      } else flatten(this);
      // Holes and heaps are measured differently on each of the two grounds.
      if (S.digs.size) {
        this.sig.fill(Number.NaN);
        this.dirty.h = true;
      }
      // Whatever grows follows the ground.
      this.errands.start('woods', grow(this));
      finish(landed(this));
    }
    this.scenery?.dispose();
    this.scenery = level
      ? new Scenery(
          this.scene,
          this.r,
          () => this.trees,
          () => this.season,
          this.fine!,
          this.gTex,
          level,
        )
      : null;
    this.clothe();
  }
  /** Forests and undergrowth: with leaves around the player, simple on the map. */
  clothe() {
    for (const [l, tree] of [
      [this.trees, true],
      [this.herbs, false],
    ] as const)
      for (const m of l) {
        if ((this.pilot.on || this.lod < 2) && this.scenery?.clothe(m, tree)) continue;
        m.geometry = tree ? this.wood[this.lod][m.userData.kind] : sprig(this, m.userData.herb);
        m.material = this.leaf;
        m.customDepthMaterial = undefined;
      }
    this.thinned = '';
  }
  private thinned = '';
  /**
   * On foot, only the groves around are drawn with their leaves: those further away take the shape they have on the wide
   * map. Without it, a street under trees costs more than the whole town seen from above.
   */
  private thin() {
    const { x, z } = this.pilot.cam.position,
      rich = this.scenery,
      key = `${Math.round(x / 3)},${Math.round(z / 3)}`;
    if (key === this.thinned) return;
    this.thinned = key;
    const beyond = (m: T.InstancedMesh, reach: number) => {
      if (!m.boundingSphere) m.computeBoundingSphere();
      const { center, radius } = m.boundingSphere!;
      return Math.hypot(center.x - x, center.z - z) - radius > reach;
    };
    // Undergrowth that far is thinner than a pixel.
    for (const m of this.herbs) m.userData.lost = beyond(m, (rich?.horizon ?? 9) * 0.8);
    for (const m of this.trees) {
      const far = beyond(m, rich?.horizon ?? 9),
        kind = m.userData.kind,
        mass = this.wood[2][kind];
      m.geometry = rich ? (far ? rich.mass(kind, mass) : rich.crown(kind)) : far ? mass : this.wood[this.lod][kind];
    }
  }
  /** Bodies of the people near the player. */
  get cast() {
    return this.life.field.people.cast;
  }
  get shake() {
    return CALM.matches ? 0 : this.life.shake;
  }
  whereIs(t: Journey) {
    return this.along(t, t.e / (t.L || 1));
  }
  jolt(k: number) {
    this.life.shake = Math.max(this.life.shake, k);
  }
  readonly solids = new Solids(this);
  /** Soldiers on their feet around a point, one by one. */
  men(x: number, z: number): Bulk[] {
    return this.life.field
      .standing(x, z)
      .map((m) => ({ x: m.x, z: m.z, a: m.a, y: this.yRoad(m.x, m.z) - 0.02, ...MAN, unit: -1 }));
  }
  /** Lamp posts, traffic lights and signs that still stand around a point. */
  poles(x: number, z: number, r: number): Pole[] {
    const e = this.posts.instanceMatrix.array,
      l = this.traffic.poles(x, z, r);
    for (let i = 0; i < this.posts.count; i++) {
      const X = e[i * 16 + 12],
        Z = e[i * 16 + 14];
      if (Math.abs(X - x) > r || Math.abs(Z - z) > r || e[i * 16 + 5] < 0.5) continue;
      l.push({
        x: X,
        z: Z,
        fell: (a) => {
          this.m4.compose(
            this.v.set(X, e[i * 16 + 13] + 0.02, Z),
            this.q.setFromEuler(new T.Euler(1.5, a, 0, 'YXZ')),
            this.s3.setScalar(1),
          );
          this.posts.setMatrixAt(i, this.m4);
          this.posts.instanceMatrix.needsUpdate = true;
        },
      });
    }
    return l;
  }
  /** What a squad goes around here, or nothing when it is seen from too far to matter. */
  around(x: number, z: number, id: number) {
    const e = this.cam.position;
    if (Math.abs(e.x - x) + Math.abs(e.z - z) > 16 || e.y > this.yAt(x, z) + 8) return undefined;
    const hulls = this.near({ x, z }, id);
    return (X: number, Z: number) =>
      this.solids.solid(X, Z) ||
      hulls.some((o) => {
        const s = Math.sin(o.a),
          c = Math.cos(o.a),
          u = X - o.x,
          w = Z - o.z;
        return Math.abs(u * c - w * s) < o.wide + 0.02 && Math.abs(u * s + w * c) < o.long + 0.02;
      });
  }
  /** Vehicles around the player, as drawn on the last frame. */
  near(p: { x: number; z: number }, me: number): Bulk[] {
    const l: Bulk[] = [];
    for (let k = 1; k < this.actors.length; k++)
      for (let i = 0; i < this.actors[k].count; i++) {
        if (this.actorIds[k][i] === me) continue;
        const e = this.actors[k].instanceMatrix.array,
          x = e[i * 16 + 12],
          z = e[i * 16 + 14];
        if (Math.abs(x - p.x) + Math.abs(z - p.z) > 0.8) continue;
        const g = this.actors[k].geometry;
        if (!g.boundingBox) g.computeBoundingBox();
        const b = g.boundingBox!,
          big = Math.hypot(e[i * 16 + 4], e[i * 16 + 5], e[i * 16 + 6]);
        l.push({
          x,
          z,
          a: Math.atan2(e[i * 16 + 8], e[i * 16 + 10]),
          long: (b.max.z - b.min.z) * 0.5 * big,
          wide: (b.max.x - b.min.x) * 0.5 * big,
          y: e[i * 16 + 13],
          tall: b.max.y * big,
          who: this.actorIds[k][i],
        });
      }
    for (const [key, r] of this.rides)
      if (Number.parseInt(key, 10) !== me && Math.abs(r.x - p.x) + Math.abs(r.z - p.z) < 0.8)
        l.push({ ...bulkOf(r.s, r.x, r.z), who: Number.parseInt(key, 10) || 0 });
    // Nobody drives through a tank either.
    // Soldiers are counted one by one, see `men`.
    for (const u of S.units.values())
      if ((u.i !== me || u.k === 'eng') && u.up < 0.3 && (UNITS[u.k].skin !== 'foot' || u.k === 'eng') && !u.b)
        if (Math.abs(u.X - p.x) + Math.abs(u.Z - p.z) < 0.6)
          l.push({ x: u.X, z: u.Z, a: u.a, y: u.Y, unit: u.i, ...TRACKED });
    return l;
  }
  /** Long jobs under way, done a few milliseconds at a time. */
  private errands = new Errands();
  private lastMs = 0;
  private bench: Bench | null = null;
  /** Flies over the busiest town to find the finest picture that stays smooth here. */
  test() {
    const c = [...S.cities].sort((a, b) => b.pop - a.pop)[0],
      kept = { look: S.opts.look, shadows: S.opts.shadows };
    if (this.bench || !c || this.pilot.on) return;
    S.follow = 0;
    S.panel = '';
    this.keys.clear();
    this.bench = new Bench(
      this,
      { x: c.x + 2, z: c.y + 2 },
      (look, shadows) => {
        Object.assign(S.opts, { look, shadows });
        // Whatever was given up on the way is put back: each quality is tried at its best.
        this.ease.reset();
        this.look3 = -1;
      },
      (done, text) => {
        S.bench = { done, text, verdict: null };
        if (this.frames % 8 === 0) notify();
      },
      (v) => {
        this.bench = null;
        Object.assign(S.opts, v ? { look: v.look, shadows: v.shadows } : kept);
        this.look3 = -1;
        S.bench = v ? { done: 1, text: '', verdict: v } : null;
        saveOpts();
      },
      measure(mobile).level > 0,
    );
    S.bench = { done: 0, text: 'Préparation', verdict: null };
    notify();
  }
  cancelTest() {
    this.bench?.stop(null);
  }
  easel = new Uint8Array(MAP * MAP * 16);
  /** The game has just opened, or changed region: nothing is worth waiting for. */
  private urgent = true;
  /** Sectors of forest and undergrowth: each has its own print, and is only planted again when something changed in it. */
  sectors = Array.from({ length: SECTORS * SECTORS }, () => ({
    sig: Number.NaN,
    trees: [] as T.InstancedMesh[],
    herbs: [] as T.InstancedMesh[],
  }));
  /**
   * One tree of a cell, of age `t` (1 to 3): leaves its place in `m4` and its colour in `c`, returns the shape of its
   * crown.
   */
  oneTree(i: number, k: number, t: number, burnt = false, snow = this.wasSnow / 9, frost = 0): number {
    const look = WOODS[S.flora[i]] ?? WOODS[0];
    const h = hash(i * 7 + k * 31),
      [a, b] = this.trunk(i, k),
      // A few neighbours of another species: no wood is ever pure.
      w = hash(i * 17 + k * 5) < 0.12 ? WOODS[STRAYS[(h * STRAYS.length) | 0]] : look,
      // Each tree has its own calendar: a wood never turns in one night.
      own = turning(this.turn, hash(i * 23 + k * 11)),
      sees = own.k > 0.5 ? own.next : own.season,
      kind = burnt || (w.fall && sees === 0) ? (w.shape === 4 ? 4 : BARE) : w.shape,
      sc = (0.6 + hash(i * 13 + k) * 0.55) * (0.62 + t * 0.2) * w.size;
    this.m4.compose(
      this.v.set(a, this.yAt(a, b) - 0.02, b),
      this.q.setFromAxisAngle(this.up, h * 6),
      this.s3.set(sc * w.wide, sc * w.tall, sc * w.wide),
    );
    if (burnt) this.c.set('#2b2623');
    else {
      const pick = hash(i + k * 3),
        of = (q: number) => {
          const l = w.leaf[q] ?? w.leaf[2];
          return l[(pick * l.length) | 0];
        };
      // Bare wood has the colour of bark: leaves never fade into it, they fall.
      if (w.fall && (own.season === 0 || own.next === 0)) this.c.set(of(sees));
      else this.c.set(of(own.season)).lerp(this.hue.set(of(own.next)), own.k);
      this.c.multiplyScalar(0.92 + hash(i * 2 + k) * 0.18);
    }
    if (kind !== BARE && (snow > 0.3 || frost > 0.2))
      this.c.lerp(FROSTED, Math.max(snow * 0.4, frost * (w.shape === 3 ? 0.52 : 0.2)));
    return kind;
  }
  /** What `oneTree` just worked out. */
  get lastTree() {
    return this.m4;
  }
  get lastTint() {
    return this.c;
  }
  /** Geometry of such a tree and the matter of its leaves, for one that is about to fall. */
  timber(kind: number): [T.BufferGeometry, T.Material] {
    return [this.wood[this.lod][kind], this.leaf];
  }
  /** What the picture shows, and for which camera the plants were last sorted. */
  sight = new Sight();
  framed = '';
  /** The ground as `workAt` reads it: where low walls and sandbags stand. */
  get land(): Ground {
    const { at, road, rail, wall, tree, owner } = S;
    return { at, road, rail, wall, tree, owner, wet: (i) => this.yAt(cx(i) + 0.5, cy(i) + 0.5) < SEA };
  }
  /** What the drafting table beside the map reads: the line under study, the ground under the hand, earth to move. */
  study: Study | null = null;
  footing = -1;
  digs: { dig: number; fill: number } | null = null;
  readonly planner = new Planner(
    S.edit.draft,
    () => S.edit.bend,
    (a, b) => lace(this, a, b),
  );
  plans!: Plans;
  /** Is a road being laid out point by point? */
  get drafting() {
    return S.edit.draft.on && this.draws(S.tool);
  }
  told = '';
  /** Gives up the plan on the table. */
  forget() {
    this.planner.clear();
    this.dirty.over = true;
    notify();
  }
  dropNode() {
    this.planner.drop();
    this.dirty.over = true;
    notify();
  }
  /** Sends the plan to the works, in one piece: a single undo takes it back. It stays on the table when refused. */
  layDraft() {
    const t = S.tool;
    if (!t || !this.drafting || !this.planner.ready) return;
    const l = this.planner.path;
    ask(course(t, l[0], l[l.length - 1], { shape: 'free', pts: l }), (ok) => ok && this.forget());
  }
  /** The road being drawn, as it will really lie: cells alone would show a staircase where there will be a curve. */
  ribbon: T.Mesh | null = null;
  plan: { key: string; s: Sketch | null } = { key: '', s: null };
  /** Small label beside the pointer: size, price, or what is wrong. On a touch screen, also the button that builds. */
  tip: HTMLDivElement | null = null;
  tipAt: Tip | null = null;
  /** A line is drawn by dragging, or from click to click: this is where the next stretch starts. */
  chain = -1;
  /** Direction in which the last stretch arrived: the next one goes on the same way. */
  going: [number, number] = [0, 0];
  readonly draws = (t: Tool | null) => t?.k === 'road' || t?.k === 'rail';
  /** Start of the line in progress, if any. */
  get root() {
    if (this.drafting) return -1;
    return this.drag ? idx(this.drag.x, this.drag.y) : this.draws(S.tool) ? this.chain : -1;
  }
  /** Widens or tightens the bend of the line in progress. */
  bend(by: number) {
    const e = S.edit;
    e.shape = 'corner';
    e.bend = Math.max(0, Math.min(MAX_BEND, e.bend + by));
    this.dirty.over = true;
    notify();
  }
  /** Puts the bend on the other side of the line. */
  flip() {
    S.edit.turn = !S.edit.turn;
    S.edit.shape = 'corner';
    this.dirty.over = true;
    notify();
  }
  /** Towns whose ploughs were out when the streets were last looked at. */
  swept = '';
  /** A mountain road between two points; kept while neither moves. */
  laced = { key: '', l: [] as number[] };
  // --- terrain brush: works as long as the button or the finger stays down ---
  stroke = 0;
  toLevel = 0;
  press?: ReturnType<typeof setInterval>;
  /** Timers starve while a slow machine draws: the ground follows how long the button was held, not how many pictures were drawn. */
  due = 0;

  // --- input: mouse, touch, keyboard ---
  ray = new T.Raycaster();
  /** Where the eye is carried by a rocket one is watching leave, and whether the player took it back. */
  soar = new T.Vector3();
  private height = new Altitude(this.scene);
  free = false;
  eyedAt = 0;
  eyed = new T.Vector3();
  box: { x: number; y: number; X: number; Y: number } | null = null;
  frameBox = document.createElement('div');
  lastTap = { id: 0, t: 0 };
  /** The obvious order for what is under the pointer: shoot at an enemy, otherwise go there. */
  orderAt(x: number, y: number) {
    if (!S.sel.size) return;
    const at = pick(this, x, y),
      me = S.me?.city ?? -1,
      war = S.wars.find((k) => k.a === me || k.b === me),
      foe = war ? (war.a === me ? war.b : war.a) : -1,
      prey = unitAt(this, x, y, false),
      hit = at >= 0 ? S.buildings.get(S.at[at]) : undefined,
      ids = [...S.sel];
    const walks = ids.some((i) => S.units.get(i) && onFoot(S.units.get(i)!)),
      host = hit ? garrisonOf(hit).city : -1;
    // On a building: troops on foot go and hold it, or storm it; the others only fire at what is not ours.
    if (
      hit &&
      walks &&
      hit.st !== 1 &&
      (S.verb === 'enter' ||
        (!S.verb &&
          !!bastionOf(hit).rooms &&
          (hit.city === me || hit.city === foe) &&
          (foe >= 0 || BUILDINGS[hit.type].cat !== 'zone') &&
          !(hit.type === 'hall' && hit.city === foe)))
    ) {
      cmd({ k: 'order', ids, v: 'enter', target: hit.id });
      this.life.flag(hit.x + hit.n / 2, hit.y + hit.n / 2, host >= 0 && host !== me);
      S.verb = '';
      notify();
      return;
    }
    if (S.verb === 'enter') toast('Désignez un bâtiment où des hommes à pied peuvent entrer', true);
    else if (prey && S.units.get(prey)!.c === foe) cmd({ k: 'order', ids, v: 'attack', foe: prey });
    else if (hit && hit.city === foe && S.verb !== 'move') cmd({ k: 'order', ids, v: 'attack', target: hit.id });
    else if (at >= 0) cmd({ k: 'order', ids, v: S.verb || 'move', x: cx(at), y: cy(at) });
    if (at >= 0) this.life.flag(cx(at) + 0.5, cy(at) + 0.5, prey || (hit && hit.city === foe) || S.verb === 'attack');
    S.verb = '';
    notify();
  }
  groups9 = new Map<string, number[]>();
  /** The mouse has stopped on the map: the name of whoever is there comes up beside it. */
  rest = 0;
  /** Where the mouse is, and whether nothing but the map lies under it. */
  rim: { x: number; y: number; map: boolean } | null = null;
  /** Seconds the mouse has spent on an edge: crossing it on the way to a menu moves nothing. */
  leant = 0;
  leantAt = 0;
  resizeBrush(d: number) {
    S.edit.size = Math.min(MAX_BRUSH, Math.max(1, S.edit.size + d));
    this.dirty.over = true;
    notify();
  }
  /** The view is being turned by hand. */
  orbiting = false;
  /** Angle of the eye above the horizon: the usual one, the one asked for, the one of this picture. */
  tiltTo = TILT;
  tilt = TILT;
  rotate(d: number) {
    this.yawTo += (d * Math.PI) / 2;
  }
  /** Cells under the hand since the button went down, for lines drawn freely. */
  trail: number[] = [];

  // --- render loop ---
  jostled = 0;
  /** When to look again for somebody who walks far from the player. */
  later = new WeakMap<object, number>();
  /** Where those far away were last found. */
  paces = new WeakMap<object, Paced>();
  /** Seen from above, people are found again one picture in so many, each in their turn: a step is a pixel or two. */
  get turns() {
    return this.pilot.on || this.zoom < 5 ? 1 : this.zoom < 8 ? 2 : 3;
  }
  /** Of all who walk in a crowded town, those that are drawn. */
  share = new Share();
  /** Passers-by worth drawing at once, seen from above. Up close, everybody is there. */
  get crowdest() {
    if (this.pilot.on || this.zoom < 10) return Number.POSITIVE_INFINITY;
    return [800, 1400, 2400][S.opts.look] * (this.ease.depth ? 0.6 : 1);
  }
  /** Seconds since the last picture. */
  lapse = 0;
  /** Factor for people and vehicles alike when the camera draws back, so that they stay visible and in proportion. */
  get larger() {
    return this.pilot.on ? 1 : Math.max(1, Math.min(1.45, this.zoom / 22));
  }
  /** The people of the map with real bodies: see crowd.ts. */
  people!: Crowd;
  /** What somebody wears right now. */
  private worn = new Map<number, { n: number; d: Dress }>();
  push = new T.Matrix4();
  /** Helmets of this picture: place, heading, size of the head, model, owner. */
  casks: [number, number, number, T.Quaternion, number, number, number][] = [];
  helmets!: T.InstancedMesh[];
  cranks!: T.InstancedMesh;
  pushed = 0;
  /** Somebody known only by their trade: a builder, a fireman. */
  trades = new Map<string, Dress>();
  clothes(id: number, young = false, atWork = false, off = false): Dress {
    const l = S.looks.get(id) ?? 0,
      n = l * 8 + +young + +atWork * 2 + +off * 4,
      had = this.worn.get(id);
    if (had?.n === n) return had.d;
    const w = l ? wearOf(l) : undefined,
      q = young
        ? { woman: w?.woman ?? id % 2 === 0, garb: 'pupil' as const, means: w?.means ?? 1, age: 0 as const }
        : w,
      d = dressOf(id, off && q ? { ...q, garb: 'plain' } : q, atWork);
    if (this.worn.size > 6000) this.worn.clear();
    this.worn.set(id, { n, d });
    return d;
  }
  // --- What is solid ------------------------------------------------------------------------------
  /** Everything that stands in the street and everybody in it: see contact.ts. */
  readonly contact = new Contact(
    (x, z) => this.walls.solid(x, z),
    (x, z) => this.walls.aside(x, z),
    (x, z) => rooted(this, x, z),
  );
  roots = new Map<number, Hull[]>();
  hard: T.InstancedMesh[] = [];
  /** What goes through what on this picture: see audit.ts. */
  audit(R = 12) {
    const { x, z } = this.target;
    return audit(
      this.hard,
      this.contact,
      // A garage door is a hole in the wall for as long as somebody drives through it.
      (X, Z) =>
        this.walls.solid(X, Z) && !this.traffic.doors.some(([u, w]) => Math.abs(u - X) + Math.abs(w - Z) < 0.35),
      (X, Z) => this.yRoad(X, Z),
      ...([x, z, R] as const),
    );
  }
  /** Every way in and out of a parking place around here that a wall bars. */
  drill(R = 12) {
    // Lamp posts about to leave a gate are not in anybody's way.
    if (this.gated !== stands.gates) putLamps(this);
    return this.traffic.drill(
      ...([this.target.x, this.target.z, R] as const),
      (X, Z) => this.walls.solid(X, Z, true),
      (X, Z) => this.poles(X, Z, 0.5),
    );
  }
  /** Points of the screen one cell takes. */
  get cell() {
    return this.pilot.on ? 400 : (innerHeight * this.r.getPixelRatio()) / this.zoom;
  }
  /** Seen from high above a body is a dot: nobody could tell. */
  get solid() {
    return !this.wasUnder && (this.pilot.on || this.zoom < 45);
  }
  /** Pools of light that vehicles push ahead of them, at night. */
  beams!: T.InstancedMesh;
  shine = 0;
  beam(x: number, y: number, z: number, a: number, big: number) {
    if (uni.night.value < 0.25 || this.zoom > 60 || this.shine >= this.beams.instanceMatrix.count) return;
    this.m4.compose(
      this.v.set(x + Math.sin(a) * 0.13 * big, y + 0.012, z + Math.cos(a) * 0.13 * big),
      this.q.setFromEuler(this.eu.set(0, a, 0, 'YXZ')),
      this.s3.setScalar(big),
    );
    this.beams.setMatrixAt(this.shine++, this.m4);
  }
  /** The car of a resident: its model follows the technology of the town, its colour their taste. */
  carOf(who: number, x: number, z: number): { kind: VehicleKind | 'volt'; colour: string } {
    const q = S.owner[idx(Math.floor(x), Math.floor(z))],
      gen = q ? genOf(S.cities[q - 1]?.tech.done ?? []) : 0,
      n = S.looks.get(who),
      wear = n ? wearOf(n) : undefined,
      own = vehicleOf(hash(who * 1.7 + 2), wear),
      // The vans of the firms stay what they are.
      kind = gen > 1 && !hueOf(own, 0, wear) && hash(who * 3.1) < (gen - 1) * 0.22 ? 'volt' : own;
    return {
      kind,
      colour: (kind !== 'volt' && hueOf(kind, hash(who + 11), wear)) || PAINT[Math.floor(hash(who + 5) * PAINT.length)],
    };
  }
  /** Detailed vehicles for the nearest ones, taken back once they are gone. */
  rides = new Map<string, { s: Saloon | Cycle | Coach; x: number; z: number; v: number; seen: number }>();
  /** Time of the last picture, for wheels and pedals. */
  rolled = 0;
  tread = new Steps();
  access = new Access(
    (b, from, to) => this.walls.way(b, from, to),
    (b, from, to) => this.walls.sees(b, from, to),
  );
  /** Buildings in the picture a moment ago: only there can people be seen coming out. */
  watched = new Set<number>();
  /** Models without a rider: bicycle, then motorbike. */
  readonly idle = 5 + FLEET.length; // Then a scooter with somebody on it, and one on its stand.
  /** One more figure, drawn in its own colours: on the sand, in the water, after game. */
  bather: Figure = (id, x, y, z, a, gait, size, rx, deed) => {
    const tall = size / (this.larger * FOLK),
      act = deed ?? (gait === GAIT.stand ? 'idle' : undefined),
      // Nobody skis in uniform, nor in a suit.
      look = this.clothes(id, tall < 0.9, false, !!deed);
    ({ x, y, z, a } = feet(this, id, x, y, z, a, act, rx));
    body(this, id, look, x, y, z, a, tall < 0.9 ? 1 : tall, act, -rx);
  };
  /** What walkers carry, see `Life.loads`. */
  held: number[] = [];
  /** Answers already heard, so that each is played once. */
  answered = new Map<number, string>();
  seats = new Map<number, Seats>();
  /** The street is closed where people listen to the mayor: nothing drives through them. */
  /** Streets kept for a feast at this moment: read once per picture, asked for by everybody on the road. */
  kept = new Set<number>();
  closed = (x: number, z: number) => {
    if (this.kept.size && this.kept.has(idx(Math.floor(x), Math.floor(z)))) return true;
    for (const [id, s] of this.seats) {
      const b = S.buildings.get(id);
      if (!b) continue;
      const a = this.facing(b),
        [u, v] = [x - b.x - b.n / 2, z - b.y - b.n / 2];
      if (shut(u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a), s.all, b.n)) return true;
    }
    return false;
  };
  /** Place of everybody who queues, as drawn: they step forward when the first one goes in. */
  queued = new Map<number, number>();
  outdoors!: Outdoors;
  shock!: Shock;
  streets!: Streets;
  fair!: Fair;
  play!: Play;
  rests = new Rests();
  /** Platforms along the tracks. */
  halts = new T.Mesh();
  islands!: Islands;
  /** Somebody of this town in the street, in their own clothes, walking or not. */
  walker(id: number, x: number, y: number, z: number, a: number, act?: Deed) {
    ({ x, y, z, a } = feet(this, id, x, y, z, a, act));
    if (S.follow === id || S.agent?.id === id) circle(this, id, x, y, z);
    const look = this.clothes(id);
    if (!folks(this, id, look, x, y, z, a, act)) body(this, id, look, x, y, z, a, 1, act);
  }
  /** Somebody of this moment, in the clothes of this moment: a musician, a bride. */
  guest(id: number, look: Dress, x: number, y: number, z: number, a: number, act?: Deed) {
    ({ x, y, z, a } = feet(this, id, x, y, z, a, act));
    if (!folks(this, id, look, x, y, z, a, act)) body(this, id, look, x, y, z, a, 1, act);
  }
  /** Top of the head of somebody drawn on this picture, for a hat. */
  crown = (id: number) => this.people.crown(id);
  /** A child of this town at play. */
  kid(id: number, x: number, y: number, z: number, a: number, act?: Deed) {
    const look = this.clothes(id, true);
    ({ x, y, z, a } = feet(this, id, x, y, z, a, act));
    if (!folks(this, id, look, x, y, z, a, act, STAND, CHILDHOOD)) body(this, id, look, x, y, z, a, CHILDHOOD, act);
  }
  get zoo() {
    return this.life.zoo;
  }
  /** Somebody of this town who stands still outdoors, dressed as usual. */
  idler(id: number, x: number, y: number, z: number, a: number) {
    this.bather(id, x, y - 0.012, z, a, GAIT.stand, this.larger * FOLK, 0);
  }
  /** Somebody in a yellow jacket at a gesture of the trade, with what it takes in their hands and at their feet. */
  labour(id: number, x: number, y: number, z: number, a: number, act: Deed, work?: Work) {
    if (folks(this, id, 'builder', x, y, z, a, act)) return;
    body(this, id, 'builder', x, y, z, a, 1, act);
    if (!isGesture(act) || (this.zoom > TOOLS_SEEN && !this.pilot.on)) return;
    const q = this.people.labour(id, act);
    if (q) this.tools.hold(act, q.u, q.m, work);
  }
  tools!: HandTools;
  /** Somebody of the trades at work. */
  hand(id: number, kind: Kind, x: number, y: number, z: number, a: number, act?: Deed, work?: Work) {
    ({ x, y, z, a } = feet(this, id, x, y - 0.012, z, a, act));
    if (act && isGesture(act)) return this.labour(id, x, y, z, a, act, work);
    body(this, id, kind, x, y, z, a, 1, act);
  }
  /** The lamp post nearest to a point, within `far`. */
  lampAt(x: number, z: number, far: number): [number, number] | null {
    const e = this.posts.instanceMatrix.array;
    let best: [number, number] | null = null;
    for (let i = 0; i < this.posts.count; i++) {
      const d = Math.hypot(e[i * 16 + 12] - x, e[i * 16 + 14] - z);
      if (d < far) [far, best] = [d, [e[i * 16 + 12], e[i * 16 + 14]]];
    }
    return best;
  }
  /** Road crews at work: where, and until when. */
  readonly paving: { x: number; z: number; till: number }[] = [];
  /** Visitors on the rides of a funfair, see riders.ts. */
  riders = new Riders();
  /** The ground turns transparent: networks, cellars, shelters and galleries show. */
  private under(on: boolean) {
    this.wasUnder = on;
    const g = this.ground.material as T.MeshLambertMaterial;
    g.transparent = on;
    g.opacity = on ? 0.16 : 1;
    g.depthWrite = !on;
    g.needsUpdate = true;
    this.beyond.visible = this.sea.visible = this.ways.group.visible = !on;
    for (const t of this.trees) t.visible = !on;
    for (const c of this.chunks) c.mesh.visible = !on && c.ids.length > 0;
    for (const q of this.groups.values()) q.mesh.visible = !on;
    this.blade.visible = this.smoke.visible = this.posts.visible = !on;
    for (const m of [...this.helmets, this.cranks]) m.visible = !on;
    for (const a of this.actors) a.visible = !on;
    this.beams.visible = !on;
    this.people.hide(on);
    this.tools.hide(on);
    this.plaques.hide(on);
    this.terraces.hide(on);
    this.traffic.hide(on);
    this.life.underground(on);
  }
  get below() {
    return this.wasUnder;
  }
  along(t: TripDTO, f: number) {
    const q = bend(t.p, f * length(t.p));
    return { x: q.x, z: q.z, a: Math.atan2(q.dx, q.dz) };
  }

  /** Are shadows drawn, and the finish? What the player or the computer asks for comes as soon as it is ready. */
  private shaded = true;
  private finished = true;
  private manner(ms: number): boolean {
    const shaded = S.opts.shadows && !this.flat,
      fine = this.look3 > 0 && !this.wasUnder,
      put = (s: boolean, f: boolean) => {
        this.r.shadowMap.enabled = this.sun.castShadow = s;
        this.r.setRenderTarget(f ? this.finish.main : null);
      },
      ok = this.warm.turn(`${+shaded}${+fine}`, this.scene, this.lens, ms, (asked) =>
        asked ? put(shaded, fine) : put(this.shaded, this.finished),
      );
    if (ok) [this.shaded, this.finished] = [shaded, fine];
    this.r.shadowMap.enabled = this.sun.castShadow = this.shaded;
    return ok;
  }
  /**
   * What casts a shadow is drawn a second time for it. A shadow only keeps an outline: leaves and door handles are left
   * out of that second drawing, unless one is close enough to tell. Returns how to put everything back.
   */
  private plainly(): () => void {
    if (this.pilot.on || this.zoom < 5) return () => {};
    const undo: (() => void)[] = [],
      far = this.lod > 0;
    for (const m of this.trees) {
      const ball = m.boundingSphere,
        // Up close, only the shadows that fall into the picture deserve every leaf.
        out = ball && this.sight.misses(ball.center.x, ball.center.y, ball.center.z, ball.radius);
      if (this.lod > 2 || !(far || out)) continue;
      const { geometry, customDepthMaterial } = m;
      m.geometry = this.wood[2][m.userData.kind];
      m.customDepthMaterial = undefined;
      undo.push(() => {
        m.geometry = geometry;
        m.customDepthMaterial = customDepthMaterial;
      });
    }
    if (this.zoom > 18)
      for (const m of this.herbs)
        if (m.castShadow) {
          m.castShadow = false;
          undo.push(() => {
            m.castShadow = true;
          });
        }
    if (!this.distant)
      this.actors.forEach((m, i) => {
        const { geometry } = m;
        if (!i || !m.count) return;
        m.geometry = this.zoom > 9 ? this.speck(i) : this.bare[i];
        undo.push(() => {
          m.geometry = geometry;
        });
      });
    return () => {
      for (const f of undo) f();
    };
  }
  /** How far a place is from the middle of the picture, in cells; and a block. */
  away(x: number, y: number) {
    return Math.hypot(x - this.target.x, y - this.target.z);
  }
  private off(q: number) {
    return this.away(((q % NC) + 0.5) * CH, (Math.floor(q / NC) + 0.5) * CH);
  }
  /** The town is being built behind a veil. Tells how far it is, and returns false once there is something to see. */
  private arrive(ms: number): boolean {
    const D = this.dirty,
      { errands: e, stale } = this,
      left =
        +(D.h || e.busy('relief')) * 3 +
        +(D.ground || e.busy('ground')) +
        +(D.road || e.busy('roads')) * 2 +
        +(!this.settled && (D.b || e.busy('models'))) * 5 +
        +(D.tree || e.busy('woods')) * 2 +
        ([...stale].filter((q) => this.off(q) < AROUND).length / (NC * NC)) * 4;
    // Beyond what one sees first, the last houses and models come while the player looks around.
    if (left < 0.001 && !['relief', 'ground', 'roads', 'woods'].some((j) => e.busy(j))) {
      // Everything stands: what remains is for the graphics card to learn its materials.
      if (this.manner(ms)) this.warm.step(this.scene, this.lens, this.finished ? this.finish.main : null, ms);
      if (!this.warm.pending) {
        this.urgent = false;
        // The first pictures of a town say nothing about the computer.
        this.ease.pause(ms, 9000);
        waking(1);
        return false;
      }
    }
    this.ease.pause(ms, 3500);
    waking(Math.min(0.98, 1 - left / 17 - (this.warm.pending ? 0.04 : 0)));
    return true;
  }
  private frame(ms: number) {
    this.r.info.autoReset = false;
    this.r.info.reset();
    const cpu = performance.now();
    const live = S.status === 'live',
      D = this.dirty,
      t = now(),
      cal = skyNow(),
      sec = ms / 1000;
    uni.time.value = sec % 3600;
    uni.gust.value.set(Math.cos(S.weather.dir), Math.sin(S.weather.dir), Math.min(1, S.weather.wind));
    if (live) {
      // Snow settles and melts gradually, at the same pace on slow devices; the ground is repainted by steps.
      const ease = 1 - Math.exp(-Math.min(5, sec - this.eased) * 0.8);
      this.eased = sec;
      if (this.swept !== S.cities.map((c) => +c.swept).join('')) sweep(this);
      const lying = Math.min(1, S.wild.snow / 22);
      uni.line.value.set(lift(snowline(this.turn)), lift(TREELINE + 5));
      uni.snow.value += (lying * 0.88 - uni.snow.value) * ease;
      white.value = Math.min(1, uni.snow.value * 1.6);
      const step = Math.round(uni.snow.value * 9);
      // The plots of the towns follow the seasons too.
      const most = mostly(cal.turn);
      if ((most === 0) !== (this.season === 0))
        for (const [q, c] of this.chunks.entries()) if (c.ids.includes(0)) this.stale.add(q);
      uni.crop.value.set(along(CROPS.tall, cal.turn), along(CROPS.green, cal.turn), along(CROPS.straw, cal.turn));
      uni.gold.value = along([0, 0, 0, 1], cal.turn);
      uni.bare.value = cal.season === 3 ? lean(cal.turn) : cal.season === 0 ? 1 - lean(cal.turn) : 0;
      if (phase(cal.turn) !== phase(this.turn) || most !== this.season || step !== this.wasSnow) {
        this.season = most;
        this.turn = cal.turn;
        this.wasSnow = step;
        D.ground = D.tree = true;
      }
      uni.cold.value = S.weather.temp < 9 ? 1 : 0;
      this.water += (S.wild.flood - this.water) * ease;
      uni.flood.value = this.water;
      this.sea.position.y = this.water * HS;
      // Long jobs are spread over many pictures. On arrival nothing else is drawn meanwhile: they get all the time.
      const arriving = this.urgent && S.at.length > 0,
        start = (name: string, job: Job) => this.errands.start(name, job),
        moving = () => this.errands.busy('relief'),
        // Time flies, and somewhere in the region a house goes up every second: the land is redrawn for several of them
        // at once. A mayor with a tool in hand sees their own works at once.
        rush = S.ms > 0 && S.ms < 300 && !S.tool,
        // In the street, what happens out of sight can wait: in wartime a wall falls somewhere every second.
        calm = this.pilot.on && performance.now() - this.nearby > 3000,
        ripe = (name: string, wait = GATHER) => {
          const hand = this.pilot.on;
          if (hand) wait = calm ? UNHURRIED : 2500;
          if (this.urgent || !(rush || hand) || ms - (this.redrawn.get(name) ?? -1e9) > wait) {
            this.redrawn.set(name, ms);
            return true;
          }
          return false;
        };
      if (D.h && !moving() && ripe('relief')) {
        const s = print(S.h, S.road, S.at, S.rail, S.span, S.over, S.flow) + S.shapes + S.courses * 0.37;
        if (s !== this.sig[0]) {
          this.sig[0] = s;
          start('relief', raiseGround(this));
        }
        D.h = false;
      }
      if (!moving() && this.alps.read()) D.ground = D.tree = true;
      if (!moving() && this.rambles.read()) D.tree = true;
      if (D.ground && !this.errands.busy('ground') && ripe('ground')) {
        start('ground', paintGround(this));
        D.ground = false;
      }
      // Streets, houses and trees stand on the ground: they wait until it is ready.
      if (D.road && !moving() && !this.errands.busy('roads') && ripe('roads')) {
        // A wall chipped by a shell, a family that moves in: the town sends the house again, and the streets are the same.
        const s = print(S.h, S.road, S.surf, S.rail, S.span, S.over, S.wall, S.at, S.quarter) + frontage() * 0.37;
        if (s !== this.sig[1] || this.railed !== S.lines) {
          this.sig[1] = s;
          this.railed = S.lines;
          start('roads', buildRoads(this));
        } else {
          // A tree less, or a slope to groom: these two look at it by themselves.
          setGroom(S.lawn, S.wood, S.tree);
          this.alps.dirty = true;
          if (this.rambles) this.rambles.dirty = true;
        }
        D.road = false;
        // Ways in reach the kerb of the street as it is now.
        D.b = true;
      }
      if ((S.layerId === 'underground') !== this.wasUnder) this.under(!this.wasUnder);
      if (!moving())
        for (const q of [...this.stale].sort((a, b) => this.off(a) - this.off(b))) {
          if (this.errands.busy('block')) break;
          if (calm && this.off(q) > BESIDE && !ripe('far')) break;
          this.stale.delete(q);
          if (arriving && performance.now() - cpu < SLICE) finish(buildChunk(this, q));
          else start('block', buildChunk(this, q));
        }
      if (D.b && !moving() && !this.errands.busy('models') && ripe('models', 1500)) {
        const l = unseen(this);
        if (l.length) start('models', raiseAll(this, l));
        else buildBuildings(this);
        D.b = false;
      }
      if (this.embers !== S.wild) {
        this.embers = S.wild;
        kindleAll(this);
      }
      if (D.tree && !moving() && !this.errands.busy('woods') && ripe('woods')) {
        start('woods', grow(this));
        D.tree = false;
      }
      // A fifth of the picture's own time: imperceptible on a fast device, and a slow one still gets there.
      this.errands.step(arriving ? SLICE : Math.min(60, Math.max(4, (ms - this.lastMs) * (this.pilot.on ? 0.1 : 0.2))));
      this.lastMs = ms;
      if (arriving && this.arrive(ms)) return;
      if (D.over && ms - this.lastOver > 30) {
        paintOver(this);
        D.over = false;
        this.lastOver = ms;
      }
      if (this.frames % 40 === 0) {
        rise(this);
        unveil(this, performance.now() / 1000);
      }
      moveActors(this, t, sec);
      if (this.frames % 90 === 0) {
        const m = S.cities.map((c) => mood(c.id)).join();
        if (m !== this.moods) D.b = true;
        this.moods = m;
        // Roundabouts come and go with the vote of the council.
        const o = S.cities.map((c) => +c.policies.includes('roundabouts')).join();
        if (o !== this.rounds && this.rounds) {
          this.sig.fill(Number.NaN);
          D.h = D.road = true;
        }
        this.rounds = o;
        const v = `${S.cities.map((c) => +(c.age < 2))}/${S.wild.hamlets.map((h) => h.id)}`;
        if (v !== this.countryside && this.countryside) {
          for (let i = 0; i < NC * NC; i++) this.stale.add(i);
          // Streets too: those of a village have no painted line.
          this.sig.fill(Number.NaN);
          D.h = D.road = true;
        }
        this.countryside = v;
      }
      this.life.update(sec, uni.night.value);
      this.shock.update(sec);
      // On the ground, the walls of the street around: nearer than ever, so with all their edges.
      const eye = this.pilot.on ? this.pilot.cam.position : this.target;
      this.relief.frame(this.whole(), eye.x, eye.z, this.pilot.on ? STREET : this.zoom);
      this.terraces.frame(eye.x, eye.z, this.zoom, this.pilot.on);
      this.legends.update(sec, this.look3, this.wasUnder);
      this.life.gale.update(sec, t, this.zoom, this.target);
      this.life.meteor.update(sec, t);
      climate(this, sec);
      if (this.frames % 900 === 0) {
        let any = false;
        for (let i = 0; i < N; i++)
          if (S.scar[i]) {
            S.scar[i] -= Math.min(S.scar[i], 6);
            any = true;
          }
        if (any) D.ground = true;
      }
    } else {
      this.yaw += 0.0006;
      this.yawTo = this.yaw;
    }
    if (document.visibilityState === 'visible') this.bench?.tick(ms);
    // Camera
    const hand = this.pilot.on,
      k = this.keys,
      sp = 9;
    if (hand) {
      k.clear();
      this.zoom = 12;
    }
    brink(this, ms);
    if (k.has('arrowleft')) pan(this, sp, 0);
    if (k.has('arrowright')) pan(this, -sp, 0);
    if (k.has('arrowup')) pan(this, 0, sp);
    if (k.has('arrowdown')) pan(this, 0, -sp);
    if (k.has('+') || k.has('=')) this.zoom = Math.max(CLOSE, this.zoom * 0.98);
    if (k.has('-')) this.zoom = Math.min(REACH, this.zoom * 1.02);
    this.yaw += (this.yawTo - this.yaw) * 0.14;
    const a = innerWidth / innerHeight,
      z = this.zoom / 2;
    this.cam.left = -z * a;
    this.cam.right = z * a;
    this.cam.top = z;
    this.cam.bottom = -z;
    const gy = Math.max(SEA, this.yAt(this.target.x, this.target.z));
    this.lift += (gy - this.lift) * (Math.abs(gy - this.lift) > 4 ? 1 : 0.12);
    follow(this, sec, hand);
    const [X, Y, Z] = [this.target.x + this.soar.x, this.lift + this.soar.y, this.target.z + this.soar.z];
    // From far away a low eye would look through the land behind it.
    const low = Math.min(TILT, 0.3 + Math.max(0, this.zoom - 12) * 0.012);
    this.tilt += (Math.max(low, this.tiltTo) - this.tilt) * 0.2;
    const [flat, up] = [Math.cos(this.tilt) * 164, Math.sin(this.tilt) * 164];
    this.cam.position.set(X + Math.sin(this.yaw) * flat, Y + up, Z + Math.cos(this.yaw) * flat);
    this.cam.lookAt(X, Y, Z);
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
    this.height.update(this.cam, this.eyed.set(X, Y, Z), this.soar.y, 1 - uni.night.value);
    frameGroves(this, hand);
    this.plans.update(this.zoom);
    this.beacons.update(this.zoom, this.cam.quaternion);
    this.pulse(sec);
    this.paintwork();
    if (!hand && this.scenery) this.scenery.update(this.target.x, this.target.z, NOWHERE, 0, this.zoom);
    if (hand) {
      this.pilot.update(Math.min(0.1, Math.max(0, sec - this.drove)), sec);
      faceGroves(this);
    }
    this.cast.flush(sec);
    this.drove = sec;
    // On the ground, the pilot shakes the head itself, with whatever it holds.
    if (!hand && this.life.shake > 0.01 && !CALM.matches) {
      const e = this.lens,
        q = this.life.shake;
      e.position.x += (Math.random() - 0.5) * q;
      e.position.y += (Math.random() - 0.5) * q;
      e.updateMatrixWorld();
    }
    // The sun follows the clock of the town at every speed; only a leap over whole years stays in one light.
    const cyc = S.opts.dayNight && !S.lapse,
      h = cyc ? cal.hour : 15.5,
      el = sunHeight(h, cal.turn),
      day = Math.min(1, Math.max(0, el * 2.6 + 0.25)),
      dusk = Math.max(0, 1 - Math.abs(el - 0.08) * 4),
      W = S.weather.kind,
      // The light follows the clouds over several seconds: no sky changes like a lamp being switched off.
      // In seconds and not in frames: a slow telephone sees the same dusk as a fast one.
      lag = Math.min(1.5, Math.max(0, sec - this.lit)),
      ease = (pace: number) => 1 - Math.exp(-lag * pace),
      dim = (this.gloom += ((DIM[W] ?? 1) - this.gloom) * ease(0.7));
    this.lit = sec;
    uni.awake.value = awake(h);
    uni.hour.value = h;
    uni.rest.value = restOf(Math.floor(now() / TICKS_PER_DAY)) ? 1 : 0;
    uni.night.value += (1 - day - uni.night.value) * ease(2.4);
    const nt = uni.night.value,
      az = (hand ? this.noon : this.yaw) - 1.12 + ((Math.min(20, Math.max(6, h)) - 13) / 8) * 0.5,
      alt = 0.3 + Math.max(0.05, el) * 0.5;
    // The sun stays on the left of the image: one lit facade, one in shade, and ground shadows always visible.
    uni.sun.value.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt));
    uni.eye.value.set(Math.sin(this.yaw) * flat, hand ? 45 : up, Math.cos(this.yaw) * flat).normalize();
    this.sun.position.copy(this.target).addScaledVector(uni.sun.value, 90);
    this.sun.target.position.copy(this.target);
    this.sun.color
      .set('#ffecc8')
      .lerp(this.c.set('#ff9a55'), dusk * 0.6)
      .lerp(this.c.set('#b4c2e6'), nt);
    this.sun.intensity = (3.9 - nt * 2.35) * dim;
    uni.sunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.4);
    this.hemi.color.set('#ccdcf2').lerp(this.c.set('#8e9dc6'), nt);
    this.hemi.groundColor.set('#8d8468').lerp(this.c.set('#474e6c'), nt);
    this.hemi.intensity = 1.55 - (1 - dim) * 0.75 + nt * 0.45;
    this.c
      .copy(this.airy.lerp(this.c.set(AIR[W] ?? '#a9cbe0'), ease(0.7)))
      .lerp(new T.Color('#e8a98a'), dusk * 0.35 * (1 - nt))
      .lerp(new T.Color('#141d3d'), nt * 0.92);
    this.scene.background = this.bg.copy(this.c);
    uni.air.value.copy(this.c);
    let glow = 1;
    if (hand || this.scenery) {
      // Real light: the sky does the filling, the sun does the rest.
      if (this.frames % 30 === 0) swap(this.scene, true);
      const grey = W !== 'clear' && W !== 'heatwave';
      weather(nt > 0.6 ? 'night' : grey ? 'grey' : dusk > 0.35 || el < 0.3 ? 'dusk' : 'fair', 1 / 30);
      sky.clear.value += ((grey ? 0 : 1) - sky.clear.value) * ease(0.7);
      sky.turn.value = az;
      sky.dim.value = (1 - nt * 0.8) * (0.6 + dim * 0.4);
      this.scenery?.shine(hand ? this.pilot.beam() : null, nt);
      if (sky.on.value) {
        glow = 0.35;
        // Up close, the grass and the walls around throw a little light back into every shadow.
        this.hemi.intensity = hand ? 0.62 - nt * 0.37 : 0.3 + nt * 1;
        this.sun.intensity = (1.1 + ((hand ? 5.2 : 4.6) - 1.1) * sky.clear.value) * (1 - nt) + nt * (hand ? 0.35 : 1.7);
        // A warmer sun over the map: the blue of the sky already fills every shadow.
        if (!hand) this.sun.color.multiply(this.c.setRGB(1.14, 0.98, 0.76));
        this.scene.environmentIntensity = hand ? 1 : 0.7 + nt * 0.1;
        uni.sunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.3);
      }
    }
    (this.lamps.material as T.ShaderMaterial).uniforms.uOn.value = nt * glow;
    this.lamps.visible = nt > 0.03 && uni.wet.value > 0.03;
    if (nt > 0.03) {
      const half = Math.floor(h * 2) + S.wild.calls.reduce((n, c) => (c.k === 'outage' ? n * 31 + c.i : n), 0) * 100;
      if (half !== this.shopHours) {
        this.shopHours = half;
        lightUp(this, h, restOf(Math.floor(now() / TICKS_PER_DAY)));
      }
    }
    this.streetlight.update(this.r, nt, hand ? 0.8 : 2.9);
    const sc = this.sun.shadow.camera,
      q = hand ? 11 : Math.min(100, this.zoom * Math.max(1, a) * 0.72 + 4);
    sc.left = -q;
    sc.right = q;
    sc.top = q;
    sc.bottom = -q;
    sc.near = hand ? 40 : 1;
    sc.far = hand ? 130 : 260;
    if (!hand) {
      // Margins of a pixel or so of the shadow, whatever the zoom: any more, and people lose the shadow of their feet.
      const dot = (q * 2) / this.sun.shadow.mapSize.x;
      this.sun.shadow.normalBias = 0.003 + dot * 1.1;
      this.sun.shadow.bias = -(0.004 + dot * 1.2) / (sc.far - sc.near);
    }
    sc.updateProjectionMatrix();
    // Effects
    for (let i = 0; i < this.windmills.length; i++) {
      const [x, y, zz, r] = this.windmills[i];
      this.m4.compose(
        this.v.set(x + Math.sin(r) * 0.14, y, zz + Math.cos(r) * 0.14),
        this.q.setFromEuler(new T.Euler(0, r, sec * (0.6 + S.weather.wind * 2.4) + i)),
        this.s3.setScalar(1),
      );
      this.blade.setMatrixAt(i, this.m4);
    }
    this.blade.instanceMatrix.needsUpdate = true;
    let ns = 0;
    if (this.zoom < 70)
      for (let i = 0; i < this.smokers.length; i++)
        for (let j = 0; j < 8; j++) {
          const f = (sec * 0.11 + j / 8 + hash(i)) % 1,
            { at: o, r } = this.smokers[i],
            // Steam from a cooling tower fills its mouth, climbs high and is white; smoke leaves as a thread.
            steam = r > 0.2,
            // It rises fast, then bends with the wind, spreads and thins out.
            lean = f * f * (0.5 + S.weather.wind * 2.6),
            sway = Math.sin(sec * 0.7 + i + f * 7) * 0.06 * f;
          this.m4.compose(
            this.v.set(
              o.x + lean * Math.cos(S.weather.dir) + sway,
              o.y + r * 0.7 + (1 - (1 - f) ** 1.7) * (steam ? 1.9 : 1.15),
              o.z + lean * Math.sin(S.weather.dir) - sway,
            ),
            this.q.identity(),
            this.s3.setScalar(r * 2 + f * (steam ? 1.3 : 0.95)),
          );
          const tone = steam ? 0.95 : 0.62 + 0.3 * f + hash(i * 7) * 0.08;
          this.fume.setXYZW(ns, tone, tone, tone * 1.02, (steam ? 0.62 : 0.5) * Math.min(1, f * 9) * (1 - f) ** 1.4);
          this.smoke.setMatrixAt(ns++, this.m4);
        }
    // Gas and smoke in the street, close to the ground.
    for (const [x, y, z, size, f] of [...this.streets.puffs, ...this.fair.puffs]) {
      if (ns >= this.smoke.instanceMatrix.count) break;
      this.m4.compose(this.v.set(x, y, z), this.q.identity(), this.s3.setScalar(size * 2));
      this.fume.setXYZW(ns, 0.93, 0.94, 0.92, 0.55 * Math.min(1, f * 6) * (1 - f));
      this.smoke.setMatrixAt(ns++, this.m4);
    }
    this.fume.needsUpdate = true;
    this.smoke.count = ns;
    this.smoke.instanceMatrix.needsUpdate = true;
    this.blaze.time.value = sec % 1000;
    this.blaze.lean.value = 0.45 * S.weather.wind * Math.cos(S.weather.dir + this.yaw);
    const lit = this.streets.fires.length ? [...this.hearths, ...this.streets.fires].slice(0, FIRES) : this.hearths;
    lit.forEach(([x, y, zz, s], i) => {
      this.flames.setMatrixAt(i, this.m4.makeScale(s * 0.36, s * 0.52, s * 0.36).setPosition(x, y, zz));
    });
    this.flames.count = lit.length;
    this.flames.instanceMatrix.needsUpdate = true;
    this.life.soot(lit, sec);
    fall(this, W, live, sec);
    splash(this, W, live, sec);
    // Shadows refresh one frame in three, and on every move of the camera over the map. In the street they stay where they
    // fell until the next turn: one step further, nobody sees the difference. Far away, trees are simplified.
    const cam = this.target.x * 7 + this.target.z * 13 + this.zoom * 31 + this.yaw * 101;
    if (this.frames % 3 === 0 || (!hand && Math.abs(cam - this.seen) > 1e-3)) this.r.shadowMap.needsUpdate = true;
    this.seen = cam;
    const lod = hand
      ? this.lean
        ? 1
        : 0
      : this.zoom > HIGH
        ? 3
        : this.lean || this.zoom > 34
          ? 2
          : this.zoom > 12
            ? 1
            : 0;
    for (const h of this.herbs)
      h.visible = !this.lean && this.zoom < h.userData.far && !this.wasUnder && !(hand && h.userData.lost);
    if (lod !== this.lod) {
      this.lod = lod;
      this.clothe();
    }
    if (hand) this.thin();
    this.manner(ms);
    this.warm.step(this.scene, this.lens, this.finished ? this.finish.main : null, ms);
    thrift(this.scene);
    if (this.finished)
      this.finish.render(this.scene, this.lens, W === 'clear' || W === 'heatwave' ? 0.13 * day : 0.2 * day);
    else this.r.render(this.scene, this.lens);
    this.ways.far(this.zoom);
    this.posts.visible = this.zoom < 45 && !this.wasUnder;
    this.frames++;
    if (live) this.placeLabels();
    placeTip(this);
    this.cost.calls = this.r.info.render.calls;
    this.cost.tris = this.r.info.render.triangles;
    this.cost.cpu += (performance.now() - cpu - this.cost.cpu) * 0.1;
    // Adaptive quality: if the device struggles, resolution goes first.
    this.since++;
    // Every second or so, and every three seconds at worst: a slow device must not wait a minute for help.
    if (this.since >= 60 || (this.since > 5 && ms - this.slowT > 3000)) {
      const f = (this.since * 1000) / (ms - this.slowT);
      this.since = 0;
      this.fps = f;
      this.slowT = ms;
      // While things are still being put in place, the pace says nothing about the computer.
      if (hand && !this.warm.pending && !this.errands.busy()) {
        this.pilot.swift(f);
        if (f < 24 && !this.hold && this.pilot.slower(f)) return;
      }
    }
    // On the ground the player's own scenery is lightened first, see above.
    if (!this.hold && !this.bench) this.ease.frame(ms, this.errands.busy(), this.steps.length);
  }
  drops!: T.InstancedMesh;
  /** When the light was last computed. */
  private lit = 0;
  private gloom = 1;
  private airy = new T.Color('#a9cbe0');
  sky = '';
  airAt = 0;
  bowUntil = 0;
  bow = rainbow();
  veiled = '';
  veil = document.createElement('div');
  streams!: Streams;
  cataracts!: Cataracts;
  /** How loud the falls are where the player looks, 0 to 1. */
  get roar(): number {
    return this.cataracts.roar(this.target.x, this.target.z, this.zoom);
  }
  private readonly beacons: Beacons;
  terraces!: Terraces;
  penstocks!: Penstocks;
  mist!: Mist;
  labels: (HTMLElement | null)[] = [];
  names: (HTMLElement | null)[] = [];
  /** Name plates of the villages. */
  readonly signs = new Map<number, HTMLElement>();
  /** Pins over the calls for help, by call. */
  readonly pins = new Map<number, HTMLElement>();
  /** Marks of the town over ruins and full streets, see ui/marks.tsx. */
  readonly marks = new Map<string, { e: HTMLElement; x: number; z: number }>();
  private placeLabels() {
    for (const q of S.wild.calls) {
      const e = this.pins.get(q.i);
      if (!e) continue;
      const x = cx(q.at) + 0.5,
        z = cy(q.at) + 0.5;
      this.v.set(x, this.yAt(x, z) + 0.9, z).project(this.cam);
      // Seen from very far, one would only see pins.
      const on = this.zoom < 90 && Math.abs(this.v.x) < 1.05 && Math.abs(this.v.y) < 1.05;
      e.style.visibility = on ? 'visible' : 'hidden';
      if (on)
        e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
    }
    for (const { e, x, z } of this.marks.values()) {
      this.v.set(x, this.yAt(x, z) + 1.75, z).project(this.cam);
      const on = this.zoom < 70 && Math.abs(this.v.x) < 1.05 && Math.abs(this.v.y) < 1.05;
      e.style.visibility = on ? 'visible' : 'hidden';
      if (on)
        e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
    }
    S.places.forEach((p, i) => {
      const e = this.names[i];
      if (!e) return;
      // Written on the map only from high above, like an atlas.
      const on = this.zoom > 40;
      e.style.visibility = on ? 'visible' : 'hidden';
      if (!on) return;
      this.v.set(p.x, Math.max(SEA, this.yAt(p.x, p.y)) + 0.6, p.y).project(this.cam);
      e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -50%)`;
    });
    for (const h of S.wild.hamlets) {
      const e = this.signs.get(h.id);
      if (!e) continue;
      const on = this.zoom > 22;
      e.style.visibility = on ? 'visible' : 'hidden';
      if (!on) continue;
      this.v.set(h.x + 0.5, this.yAt(h.x, h.y) + 1.2, h.y + 0.5).project(this.cam);
      e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
    }
    for (const c of S.cities) {
      const e = this.labels[c.id];
      if (!e) continue;
      const on = this.zoom > 48;
      e.style.visibility = on ? 'visible' : 'hidden';
      if (!on) continue;
      this.v.set(c.x + 2, 6, c.y + 2).project(this.cam);
      e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
    }
  }
  /** Cost of the last frame: draw calls, triangles, CPU milliseconds. */
  cost = { calls: 0, tris: 0, cpu: 0 };
  fps = 60;
  private bg = new T.Color();
  wasSnow = 0;
  /** Time of the last step at the wheel, in seconds. */
  private drove = 0;
  /** The camera in use: from the sky, or from the driver's seat. */
  get lens(): T.OrthographicCamera | T.PerspectiveCamera {
    return this.pilot.on ? this.pilot.cam : this.cam;
  }
}
export { CELLS };
