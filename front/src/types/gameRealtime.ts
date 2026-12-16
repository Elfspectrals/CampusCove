import type { NpcClip } from '../game/npcBehavior/npcBehavior'
import type { QuizChoice, QuizRankingEntry, QuizText } from '../game/pub/quiz'

export interface RemoteUserPayload {
  sessionId: string
  id: string
  pseudo: string
  badges?: string[]
  robot?: boolean
  coach?: string
  color: number
  x: number
  y: number
  z: number
  /** Camera yaw (radians), 0 = looking towards -Z. */
  ry?: number
  slotHexes?: Record<string, string>
  bodyModelGlb?: string | null
  slotModels?: Record<string, string | null>
  /** Body built in the character creator (docs/CHARACTER.md); null or absent = default body. */
  character?: unknown
  /** Pub seat the player sits on (socket/src/pub.ts), null or absent when standing. */
  seatId?: string | null
  /** Job tool in hand, checked by the socket (docs/TOOLS.md). */
  heldTool?: string | null
}

/** 'user_seated': a visible player sat down on a pub seat, or stood up (`seatId` null). */
export interface UserSeatedPayload {
  sessionId: string
  seatId: string | null
}

export interface UserPickingPayload {
  sessionId: string
  picking: boolean
}

/** Another player ate or drank (socket/src/survival.ts); `code` is the food item, null for a fountain sip. */
export interface UserActionPayload {
  sessionId: string
  action: 'eat' | 'drink'
  code: string | null
}

export interface UserPunchedPayload {
  sessionId: string
  targetSessionId: string | null
  dirX: number
  dirZ: number
  damage?: number
}

export interface PunchTiredPayload {
  stamina: number
}

export interface HousingUnitPayload {
  unit_id: number
  public_id: string
  offer_type: string
  price_coins: number
  tax_coins: number
  pos_x: number
  pos_y: number
  pos_z: number
  size: number
  base_color_hex: string
  /** House asset key (assets/houses/<model_key>/); null for legacy MVP cubes. */
  model_key: string | null
  status: string
  occupant_account_id: number | null
  occupant_name: string | null
  tax_due_at: string | null
  door_locked: boolean
  reinforced_lock: boolean
  room_public_id: string | null
  template_key: string
  key_holder_account_ids: number[]
  furniture_limit: number
}

export interface RoomInitPayload {
  me: RemoteUserPayload
  users: RemoteUserPayload[]
  housingUnits?: HousingUnitPayload[]
  houseFurniture?: HouseFurniturePayload[]
  openDoors?: string[]
  pubSecretOpen?: boolean
  pubQuiz?: PubQuizAnnouncePayload | null
  cashBags?: CashBagPayload[]
  /** The API flags this account is_admin: the watch shows its Admin app (the server re-checks every admin message). */
  isAdmin?: boolean
}

/** 'teleported': the server moved this player (admin teleport or summon); snap there and look along `ry`. */
export interface TeleportedPayload {
  x: number
  y: number
  z: number
  ry: number
}

/** 'admin_menu': what the watch's Admin app lists (answer to 'admin_open'). */
export interface AdminMenuPayload {
  destinations: { key: string; name: string }[]
  players: AdminMenuPlayer[]
  events: AdminEvents
}

interface AdminMenuPlayer {
  sessionId: string
  pseudo: string
  distance: number
  stars: number
}

export interface AdminEvents {
  quiz: { state: 'scheduled' | 'registration' | 'running'; startsAt: number }
  storage: { state: 'scheduled'; startsAt: number } | { state: 'running'; index: number; count: number }
  market: { open: boolean; opensAt: string; closesAt: string } | null
}

export type AdminToggle =
  | 'god'
  | 'endless_food'
  | 'endless_water'
  | 'endless_stamina'
  | 'fly'
  | 'speed'
  | 'invisible'
  | 'one_punch'
  | 'freeze'
  | 'mute'
export type AdminModeration = 'kick' | 'jail' | 'release' | 'stars' | 'send'

/** 'admin_powers': the toggles an admin turned on for this player, so the own movement follows (fly, speed...). */
export interface AdminPowersPayload {
  powers: AdminToggle[]
}

/** One stack the admin may take back from a player ('admin_inventory'). */
export interface AdminHeldItem {
  code: string
  name: string
  kind: string
  preview: string | null
  quantity: number
}

export interface AdminInventoryPayload {
  sessionId: string
  items: AdminHeldItem[]
}
export type AdminBoost = 'heal' | 'feed' | 'drink' | 'sober' | 'clear_wanted'
export type AdminPower = AdminToggle | AdminBoost

interface AdminVitals {
  health: number
  hunger: number
  thirst: number
  intoxication: number
}

/** The live part of a player sheet, from the socket (also in a power result). */
interface AdminLiveSheet {
  stars: number
  vitals: AdminVitals
  powers: AdminToggle[]
}

export interface AdminPlayerPayload extends AdminLiveSheet {
  sessionId: string
  /** The player's account, to find the house they own on the admin map. */
  accountId: number
  cash: number
  bank: number
}

/** 'admin_summoned': an admin brought this player next to them. */
export interface AdminSummonedPayload {
  byPseudo: string
}

export type AdminWallet = 'cash' | 'bank'

export interface AdminItem {
  code: string
  name: string
  kind: string
  /** Picture of the item (`item_defs.preview_image`), null when it has none. */
  preview: string | null
  /** What one portion restores, for food and drinks only. */
  portion: { hunger: number; thirst: number; health: number } | null
}

export interface AdminItemsPayload {
  items: AdminItem[]
}

export type AdminResultPayload =
  | { action: 'money'; ok: true; sessionId: string; pseudo: string; wallet: AdminWallet; amount: number; cash: number; bank: number }
  | { action: 'item'; ok: true; pseudo: string; code: string; quantity: number }
  | { action: 'market_open'; ok: true; closesAt: string }
  | { action: 'market_close'; ok: true; returned: number }
  | { action: 'taxes'; ok: true; charged: number; seized: number }
  | ({ action: 'power'; ok: true; sessionId: string; pseudo: string; power: AdminPower; on: boolean | null } & AdminLiveSheet)
  | { action: 'house'; ok: true; sessionId: string; pseudo: string; unit: string; modelKey: string | null }
  | ({ action: 'moderate'; ok: true; sessionId: string; pseudo: string; moderation: AdminModeration; minutes?: number; stars?: number; place?: string } & AdminLiveSheet)
  | { action: 'take_money'; ok: true; sessionId: string; pseudo: string; wallet: AdminWallet; amount: number; cash: number; bank: number }
  | { action: 'take_item'; ok: true; sessionId: string; pseudo: string; code: string; quantity: number }
  | { action: 'take_house'; ok: true; sessionId: string; pseudo: string; modelKey: string | null }
  | {
      action: 'items' | 'money' | 'item' | 'market_open' | 'market_close' | 'taxes' | 'power' | 'house' | 'moderate' | 'take_money' | 'take_item' | 'take_house' | 'inventory'
      ok: false
      message: string
    }

export type AdminGrantedPayload =
  | { kind: 'money'; byPseudo: string; wallet: AdminWallet; amount: number; cash: number; bank: number }
  | { kind: 'item'; byPseudo: string; code: string; quantity: number }
  | { kind: 'power'; byPseudo: string; power: AdminPower; on: boolean | null }
  | { kind: 'house'; byPseudo: string; modelKey: string | null }
  | { kind: 'moderate'; byPseudo: string; moderation: 'jail'; minutes: number }
  | { kind: 'take_money'; byPseudo: string; wallet: AdminWallet; amount: number; cash: number; bank: number }
  | { kind: 'take_item'; byPseudo: string; code: string; quantity: number }
  | { kind: 'take_house'; byPseudo: string; modelKey: string | null }

/** 'door_sound': only sent to players within 5 m of the door (12 m for lockpicking). `door` is the building key (house model key or work key). */
export type DoorSide = 'front' | 'back'

export interface DoorSoundPayload {
  door: string
  sound: 'open' | 'close' | 'lock' | 'unlock' | 'rattle' | 'pick_click' | 'pick_scrape'
  side?: DoorSide
}

/** 'lockpick_pin': the next pin to set (docs/LOCKPICK.md). `phase` is the needle position (0 to 1) when sent. */
export interface LockpickPinPayload {
  pinsSet: number
  pins: number
  period: number
  phase: number
  window: number
  readyInMs: number
}

export interface StorageScreenPayload {
  object_id: string
  code: string
  slots: number
  food_only: boolean
  can_deposit: boolean
  items: { code: string; name: string; kind: string; quantity: number; preview_image: string | null }[]
}

export interface BedErrorPayload {
  message: string
  code: string
}

export interface StorageErrorPayload {
  message: string
  code: string
}

export interface LockpickResultPayload {
  outcome: 'set' | 'miss' | 'broke' | 'open' | 'abandoned'
}

export interface LockpickErrorPayload {
  message: string
  code: string
}

export interface HouseFurniturePayload {
  template_key: string
  model_key: string | null
  occupant_account_id: number
  objects: ApartmentObjectPayload[]
}

export interface ApartmentObjectPayload {
  objectId: string
  objectKey: string
  modelGlb?: string | null
  variant: string | null
  color: string | null
  x: number
  y: number
  z: number
  rotX: number
  rotY: number
  rotZ: number
}

export interface ApartmentInventoryItem {
  item_def_id: number
  code: string
  name: string
  kind: string
  quantity: number
  preview_image: string | null
  model_glb: string | null
  /** Food / drinks: bites per item and bites left on the item being eaten (4/4 -> 3/4 ...). */
  portions?: number | null
  portions_left?: number | null
  /** Clothes: the wear slot (hair, top, ...); unworn clothes live in the backpack. */
  cosmetic_slot?: string | null
}

// ---------------------------------------------------------------- trades (socket/src/trade.ts)

/** 'trade_nearby': players listed by the watch's Trade app, nearest first. */
export interface TradeNearbyPlayer {
  sessionId: string
  pseudo: string
  distance: number
  /** Close enough to be asked right now. */
  inReach: boolean
  busy: boolean
}

interface TradeItemPayload {
  code: string
  name: string
  kind: string
  quantity: number
  previewImage: string | null
}

export interface TradeOfferPayload {
  coins: number
  items: TradeItemPayload[]
}

/** 'trade_state': the open trade as this player sees it. Confirm with the `revision` shown. */
export interface TradeStatePayload {
  tradeId: string
  status: 'requested' | 'open' | 'executing'
  revision: number
  me: { offer: TradeOfferPayload; confirmed: boolean }
  partner: { sessionId: string; pseudo: string; offer: TradeOfferPayload; confirmed: boolean }
}

export interface TradeRequestedPayload {
  tradeId: string
  fromSessionId: string
  fromPseudo: string
}

export interface TradePendingPayload {
  tradeId: string
  toSessionId: string
  toPseudo: string
}

export type TradeCloseReason = 'declined' | 'cancelled' | 'expired' | 'too_far' | 'left'

export interface TradeClosedPayload {
  tradeId: string
  reason: TradeCloseReason
  /** This player is the one who cancelled / declined. */
  byMe: boolean
}

/** 'trade_completed': `coins` is the new balance (null if unknown), `received` what the partner gave. */
export interface TradeCompletedPayload {
  tradeId: string
  coins: number | null
  received: TradeOfferPayload
}

export interface TradeErrorPayload {
  message: string
  code: string
}

// ---------------------------------------------------------------- The Salty Shamrock (socket/src/pub.ts, pubGames.ts)

/** 'pub_pouring': the barman pulls a drink for `sessionId`; the glass fills for `durationMs` (zone, sender included). */
export interface PubPouringPayload {
  sessionId: string
  code: string
  durationMs: number
}

/** 'pub_served': this player's drink waits on the bar. */
export interface PubServedPayload {
  code: string
}

export interface PubErrorPayload {
  message: string
  code: string
}

/** 'pub_secret_result': the bouncer's answer; `untilMs` is the server clock time when this player's access to the staff door expires. */
export interface PubSecretResultPayload {
  ok: boolean
  untilMs?: number
}

export interface PubSecretDoorPayload {
  open: boolean
}

/**
 * 'pub_bouncer_block': someone tried to slip past the bouncer into the cellar without the phrase (whole pub,
 * the blocked player included; that player also gets a `position_correction` pushing them back).
 */
export interface PubBouncerBlockPayload {
  sessionId: string
  accountId: number
  line: string
}

export interface PubBellPayload {
  sessionId: string
}

export interface PubQuizAnnouncePayload {
  startsAt: number
}

export interface PubQuizLobbyPayload {
  startsAt: number
  contestants: Array<{ sessionId: string; pseudo: string }>
}

export interface PubQuizCancelledPayload {
  reason: 'not_enough_players'
}

export interface PubQuizQuestionPayload {
  index: number
  count: number
  prompt: QuizText
  choices: [QuizText, QuizText, QuizText, QuizText]
  closesAt: number
}

export interface PubQuizRevealPayload {
  index: number
  answer: QuizChoice
  ranking: QuizRankingEntry[]
}

export interface PubQuizResultsPayload {
  ranking: QuizRankingEntry[]
}

export interface PubQuizPrizePayload {
  sessionId: string
  pseudo: string
  coins: number
  pint: boolean
}

export interface PubQuizAnsweredPayload {
  choice: QuizChoice
}

export interface PubRewardPayload {
  sessionId: string
  coins: number
}

/** 'pub_race_lobby': a Drink Fast race gathers at the bar until `startsAt` (ms epoch). */
export interface PubRaceLobbyPayload {
  hostSessionId: string
  players: string[]
  startsAt: number
}

export interface PubRaceStartPayload {
  seed: number
  players: string[]
}

/** Sent right away when a racer's `spills` go up, otherwise at most every RACE_STATE_MIN_INTERVAL_MS. */
export interface PubRaceStatePayload {
  players: Array<{ sessionId: string; progress: number; spills?: number }>
}

export interface PubRaceEndPayload {
  /** `ms` already includes the spill penalty. */
  ranking: Array<{ sessionId: string; ms: number; spills: number }>
  rewards: PubRewardPayload[]
}

/** 'pub_race_challenged': `fromSessionId` challenges this player to Drink Fast until `expiresAt` (ms epoch). */
export interface PubRaceChallengedPayload {
  fromSessionId: string
  expiresAt: number
}

/** 'pub_race_challenge_sent': the challenge reached `toSessionId`, who has until `expiresAt` to answer. */
export interface PubRaceChallengeSentPayload {
  toSessionId: string
  expiresAt: number
}

/** 'pub_race_challenge_result': the challenger learns the answer (on accept a normal race lobby follows). */
export interface PubRaceChallengeResultPayload {
  toSessionId: string
  accepted: boolean
  reason?: 'declined' | 'expired' | 'busy' | 'cancelled'
}

/** 'pub_race_challenge_cancelled': the challenge this player received is gone (challenger stood up, left...). */
export interface PubRaceChallengeCancelledPayload {
  fromSessionId: string
}

/** 'pub_shots_ready': the Meter Shot round is paid; `startedAt` is the server clock (ms epoch). */
export interface PubShotsReadyPayload {
  seed: number
  startedAt: number
}

export interface PubShotsResultPayload {
  ms: number
  coins: number
}

export interface PubDartsLobbyPayload {
  players: string[]
  startsAt: number
}

export interface PubDartPayload {
  x: number
  y: number
  score: number
}

export interface PubDartsStatePayload {
  players: Array<{ sessionId: string; darts: PubDartPayload[]; total: number }>
  turn: string | null
  throwsLeft: number
  turnEndsAt: number
}

export interface PubDartsEndPayload {
  ranking: Array<{ sessionId: string; total: number }>
  rewards: PubRewardPayload[]
}

export interface OrchardPickedPayload {
  code: string
  quantity: number
}

export interface FarmPickedPayload {
  code: string
  quantity: number
}

/** `fishing_result`, the answer to `fishing_cast` then `fishing_strike` (or `fishing_cancel`: no answer). docs/FISHING.md */
export type FishingResultPayload =
  | { outcome: 'caught'; fish: { key: 'roach' | 'perch' | 'trout' | 'koi' | 'golden_arowana'; rarity: 'common' | 'rare' | 'legendary' } }
  | { outcome: 'missed'; reason: 'too_early' | 'too_late' | 'walked_away' }

export interface FishingErrorPayload {
  message: string
  code: string
}

export interface FarmErrorPayload {
  message: string
  code: string
}

export interface OrchardErrorPayload {
  message: string
  code: string
}

export interface ZoneCheckoutDonePayload {
  balance_after: number
  request: number | null
}

export interface ZoneCheckoutErrorPayload {
  message: string
  code: string
  request: number | null
}

export interface ZoneSoldPayload {
  sold: number
  coins: number
  balance_after: number
  full_price_left: number
}

export interface ZoneSellErrorPayload {
  message: string
  code: string
}

export interface TaskDonePayload {
  task: string
  tier: 1 | 2 | 3
  threshold: number
}

export interface AtmDonePayload {
  action: 'deposit' | 'withdraw' | 'transfer'
  bank: number
  cash?: number
  request: number | null
}

export interface AtmErrorPayload {
  message: string
  code: string
  request: number | null
}

export type MarketLotContainer = 'crate' | 'basket' | 'flat'

export interface MarketLotView {
  lot_id: number
  slot: number
  code: string
  name: string
  quantity: number
  unit_price: number
  container: MarketLotContainer
  preview_image: string | null
  model_glb: string | null
}

interface MarketStallView {
  stall_no: number
  account_id: number
  canopy: string
  lots: MarketLotView[]
}

export interface MarketSnapshot {
  open: boolean
  stall_fee: number
  market_date: string
  opens_at: string
  closes_at: string
  stalls: MarketStallView[]
}

export interface MarketDonePayload {
  action: 'claim' | 'list' | 'withdraw' | 'buy'
  request: number | null
  cash?: number
}

export interface MarketErrorPayload {
  message: string
  code: string
  request: number | null
}

export interface MarketSoldPayload {
  lotId: number
  code: string
  quantity: number
}

export interface CashBagPayload {
  id: number
  x: number
  y: number
  z: number
  expiresAt: number
}

export interface WantedPayload {
  sessionId: string
  stars: number
}

export interface JailStatePayload {
  kind: 'npc' | 'officer'
  msLeft: number
  fine: number
  stars: number
}

export interface JailReleasedPayload {
  reason: 'served' | 'paid' | 'released'
  fine: number | null
  bank: number | null
  cash: number | null
}

export interface JailTrayPayload {
  cellId: string
  ready: boolean
  food: string
}

export interface PoliceStatePayload {
  licensed: boolean
  onDuty: boolean
  price: number | null
}

export interface PoliceLicenceBoughtPayload {
  price: number | null
  bank: number | null
}

export interface PoliceDutyEndedPayload {
  reason: 'off' | 'death' | 'licence_lost'
}

export interface PoliceCuffStartedPayload {
  officerSessionId: string
  suspectSessionId: string
  durationMs: number
}

export interface PoliceCuffCancelledPayload {
  officerSessionId: string
  suspectSessionId: string
  reason: 'released' | 'moved' | 'punched' | 'too_far' | 'gone' | 'off_duty'
}

export interface PoliceCuffsPayload {
  officerSessionId: string
  suspectSessionId: string
  cuffed: boolean
  reason: 'uncuffed' | 'cell' | 'off_duty' | 'officer_down' | 'officer_left' | 'suspect_down' | 'suspect_left' | 'timeout' | null
}

export interface PoliceBountyPayload {
  paid: number
  stars: number
  reason: string | null
  cash: number | null
}

export interface PoliceErrorPayload {
  code: string
  message: string
}

export interface PickpocketWindow {
  center: number
  width: number
}

export interface PickpocketStartedPayload {
  victimSessionId: string
  windows: PickpocketWindow[]
  halfSweepMs: number
  durationMs: number
}

export interface PickpocketProgressPayload {
  stops: number
}

export interface PickpocketFailedPayload {
  reason: 'missed' | 'out_of_position' | 'timeout' | 'cancelled'
}

export interface PickpocketSucceededPayload {
  witnessed: boolean
}

export interface PickpocketLootItem {
  code: string
  name: string
  kind: string
  quantity: number
  previewImage: string | null
}

export interface PickpocketLootPayload {
  items: PickpocketLootItem[]
  durationMs: number
}

export interface PickpocketTakenPayload {
  code: string
  name: string
  quantity: number
}

export interface PickpocketAlertPayload {
  kind: 'failed' | 'seen' | 'witness'
  thiefSessionId: string
  thiefPseudo: string
  victimPseudo: string
}

export interface PickpocketMissingPayload {
  name: string
  quantity: number
  thiefPseudo: string | null
}

export interface PickpocketErrorPayload {
  code: string
  message: string
}

export interface JailErrorPayload {
  message: string
  code: string
}

export interface CashBagPickedPayload {
  id: number
  amount: number
  cash: number
  /** Job tools that were in the bag, now in the picker's inventory (docs/TOOLS.md). */
  tools?: string[]
}

export interface CashBagErrorPayload {
  id: number | null
  message: string
  code: string
}

/** A behavior-tree NPC driven by the socket (docs/NPC_BEHAVIOR.md). Positions are feet, not eyes. */
export interface NpcStatePayload {
  id: string
  x: number
  y: number
  z: number
  ry: number
  clip: NpcClip
  clipSeq: number
  move: { x: number; y: number; z: number; ms: number } | null
  say: string | null
  /** Item a shopper carries from a shelf to the checkout (`code` + model `key`, as on the shelf). */
  held: { code: string; key: string } | null
}

export interface StorageLotContent {
  code: string
  name: string
  rarity: number
  model_glb: string | null
  quantity: number
}

interface StorageWonBox {
  lotId: string
  unitId: string
  winnerAccountId: number
  winnerPseudo: string
}

export interface StorageSalePayload {
  active: boolean
  serverNow: number
  auctioneer: { x: number; y: number; z: number; yaw?: number } | null
  won: StorageWonBox[]
  night?: string
  phase?: 'walking' | 'preview' | 'bidding' | 'hammering' | 'result'
  endsAt?: number
  index?: number
  count?: number
  unitId?: string
  lot?: { id: string; source: 'seized' | 'generated'; formerOwnerName: string | null; openingBid: number; contents: StorageLotContent[] }
  bidZone?: { x: number; z: number; radius: number }
  leader?: { pseudo: string; amount: number } | null
  nextBid?: number
  result?: { status: 'sold' | 'listed' | 'destroyed'; winnerAccountId: number | null; price: number | null } | null
}

export interface StorageOpenedPayload {
  lotId: string
  unitId: string | null
  pseudo: string
  contents: StorageLotContent[]
}

export interface SportsPassStatePayload {
  validUntil: number | null
  prices: { day: number; week: number }
}

export interface SportsPassBoughtPayload {
  validUntil: number | null
  cash: number
}

export interface SportsErrorPayload {
  code: string
  message: string
}

export interface SportsAbsencePayload {
  venue: string
  sessionId: string
  name: string
  state: 'away' | 'back' | 'out'
  graceSec: number
}

export interface SportsLobbyPlayer {
  sessionId: string
  name: string
  team: 'red' | 'blue' | null
}

export interface SportsLobbyPayload {
  venue: string
  coach: string
  sport: string
  phase: 'open' | 'countdown' | 'playing'
  settings: Record<string, string | number>
  players: SportsLobbyPlayer[]
  min: number
  max: number
  robots?: boolean
  kickoffAt: number | null
  serverNow: number
}

export type TennisTeam = 'red' | 'blue'

export interface TennisBall {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  t: number
  keep: number
  restitution: number
}

export type TennisTiming = 'smash' | 'perfect' | 'good' | 'early' | 'late'

export type TennisStroke = 'topspin' | 'slice' | 'flat' | 'lob' | 'drop'

export interface TennisShot {
  sessionId: string
  timing: TennisTiming
  kind: 'drive' | 'special' | TennisStroke
  knocked: boolean
}

export interface TennisKnockedPayload {
  until: number
}

export interface TennisStrokePayload {
  sessionId: string
  stroke: 'serve' | 'forehand' | 'backhand' | 'lob' | 'celebrate'
}

export interface TennisFreePayload {
  court: string
  geometry: { cx: number; netZ: number; halfWidth: number } | null
  phase: 'idle' | 'serve_wait' | 'toss' | 'flight' | 'point'
  ball: TennisBall | null
  hitter: TennisTeam | null
  server: string | null
  bounces: number
  shot: TennisShot | null
  call: TennisStatePayload['call']
  serverNow: number
}

export interface TennisStatePayload {
  venue: string
  court: { cx: number; netZ: number; halfWidth: number }
  mode: string
  format: 'short_set_4' | 'tiebreak_7'
  phase: 'serve_wait' | 'toss' | 'flight' | 'point' | 'ended'
  games: Record<TennisTeam, number>
  points: Record<TennisTeam, string>
  tiebreak: boolean
  serving: TennisTeam
  server: string | null
  ball: TennisBall | null
  hitter: TennisTeam | null
  bounces: number
  shot: TennisShot | null
  call: 'out' | 'net' | 'double_bounce' | 'missed_toss' | null
  pointWinner: TennisTeam | null
  winner: TennisTeam | null
  players: { sessionId: string; team: TennisTeam }[]
  rules: 'classic' | 'cove'
  gauges: Record<string, number> | null
  serverNow: number
}

export interface SportsLobbyClosedPayload {
  venue: string
  reason: 'kickoff' | 'cancelled' | 'ended'
}

export interface SportsLoansPayload {
  sessionId: string
  loans: string[]
}

export type SportsRunnerState = 'set' | 'running' | 'finished' | 'dnf'
type SportsRunDnf = 'false_start' | 'missed_gate' | 'left' | 'knocked_out' | 'time'

export interface SportsRunner {
  sessionId: string
  name: string
  lane: number
  x: number
  z: number
  ry: number
  speed: number
  quality: number
  lastStepAt: number | null
  state: SportsRunnerState
  gate: number
  lap: number
  next: { x: number; z: number } | null
  timeMs: number | null
  dnf: SportsRunDnf | null
}

export interface SportsRunStatePayload {
  venue: string
  distanceM: number
  laps: number
  gateCount: number
  phase: 'marks' | 'set' | 'running'
  beepAt: number | null
  endsAt: number | null
  serverNow: number
  goodStepMs: number
  toleranceMs: number
  runners: SportsRunner[]
}

interface SportsRunResult {
  sessionId: string
  name: string
  accountId: number
  result: 'finished' | 'dnf'
  place?: number
  timeMs?: number
  dnf: SportsRunDnf | null
}

export interface SportsRunResultPayload {
  venue: string
  distanceM: number
  results: SportsRunResult[]
}

export type GymSport = 'football' | 'basketball'
export type GymTeam = 'red' | 'blue'
export type GymShotRelease = 'perfect' | 'good' | 'early' | 'late'

export interface GymStatePayload {
  venue: string
  sport: GymSport
  ball: [number, number, number, number, number, number]
  owner: string | null
  score: Record<GymTeam, number>
  half: number
  halves: number
  endsAt: number
  restartTeam: GymTeam | null
  players: { sessionId: string; team: GymTeam }[]
  fire: string | null
  serverNow: number
}

export type GymEventPayload =
  | { venue: string; kind: 'score'; team: GymTeam; points: number; dunk: boolean; scorer: string | null; sessionId: string | null }
  | { venue: string; kind: 'kick'; shot: boolean; release?: GymShotRelease; dunk?: true; sessionId: string | null }
  | { venue: string; kind: 'tackle'; won: boolean; slide: boolean; sessionId: string | null }
  | { venue: string; kind: 'steal'; won: boolean; sessionId: string | null; targetSessionId: string | null }
  | { venue: string; kind: 'block'; sessionId: string | null }
  | { venue: string; kind: 'half'; half: number; sessionId: null }

export interface GymEndPayload {
  venue: string
  sport: GymSport
  score: Record<GymTeam, number>
  winner: GymTeam | null
  reason: 'finished' | 'forfeit'
}

export interface GymFreeBall {
  id: string
  court: string
  sport: GymSport
  lender: string | null
  ball: [number, number, number, number, number, number]
  owner: string | null
}

export interface GymFreePayload {
  balls: GymFreeBall[]
  serverNow: number
}

export interface GymErrorPayload {
  code: string
  message: string
}

interface SkateRacerPayload {
  sessionId: string
  name: string
  lap: number
  penaltyMs: number
  finishedMs: number | null
  dnf: boolean
}

export interface SkateRacePayload {
  venue: string
  phase: 'countdown' | 'racing'
  laps: number
  goAt: number
  serverNow: number
  racers: SkateRacerPayload[]
}

export interface SkateFallPayload {
  sessionId: string
  until: number
  serverNow: number
}

export interface SkateBalancePayload {
  value: number
}

export interface SkateMovePayload {
  sessionId: string
  move: 'push' | 'brake' | 'stumble'
}

export interface SkateBumpPayload {
  sessionId: string
  dirX: number
  dirZ: number
  distance: number
  serverNow: number
}

export interface SkateResultPayload {
  venue: string
  laps: number
  results: { sessionId: string; name: string; place: number | null; timeMs: number | null; penaltyMs: number; dnf: boolean }[]
}
