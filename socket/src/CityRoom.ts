import { type AuthContext, type Client, Room } from 'colyseus'
import { hasPower } from './adminPowers.ts'
import { onAdminGiveItem, onAdminGiveMoney, onAdminGoto, onAdminHouse, onAdminInventory, onAdminItems, onAdminModerate, onAdminMarket, onAdminOpen, onAdminPlayer, onAdminPower, onAdminQuizStart, onAdminSummon, onAdminTakeHouse, onAdminTakeItem, onAdminTakeMoney, onAdminTaxes, onAdminTeleport } from './admin.ts'
import { pickupObject, saveObject, setDecoratedHouse } from './apartments.ts'
import { type Json, callBackendJson, clientIp, isDirectOrigin, parseAccountId, resolveIdentity } from './backend.ts'
import { CITY_MAX_PLAYERS, CITY_SPAWN_RADIUS, LIVEKIT } from './config.ts'

const HOUSING_REFRESH_COOLDOWN_MS = 2000
const HOUSING_POLL_MS = 60_000
import {
  DOOR_RATTLE_COOLDOWN_MS,
  DOOR_SIDES,
  type DoorSide,
  type DoorSound,
  doorInReach,
  doorPoint,
  hearsDoor,
  isWithinReach,
  lockChanges,
  workDoorId
} from './doors.ts'
import { onDoorReinforce, onLockpickCancel, onLockpickPress, onLockpickStart } from './lockpick.ts'
import { onStorage } from './storage.ts'
import { onBedSet } from './bed.ts'
import { onFishingCancel, onFishingCast, onFishingStrike } from './fishing.ts'
import { moveRejection, onJump, spendSprintStamina } from './movement.ts'
import { onOrchardPick, onOrchardPickCancel, onOrchardPickStart } from './orchard.ts'
import { onFarmPick, onFarmPickStart } from './farm.ts'
import { onZoneCheckout, onZoneSell } from './zoneShop.ts'
import { blockAtSecretDoor, onPubBell, onPubOrder, onPubSecret, onSit } from './pub.ts'
import {
  leavePub,
  onDartsJoin,
  onDartsLeave,
  onDartsThrow,
  onRaceChallenge,
  onRaceChallengeReply,
  onRaceJoin,
  onRaceLeave,
  onRaceOpen,
  onRaceProgress,
  onShotsDone,
  onShotsLeave,
  onShotsStart,
  onStand,
  standUp
} from './pubGames.ts'
import { onQuizAnswer, onQuizJoin, quizSnapshot, scheduleNextQuiz } from './pubQuizEvent.ts'
import { onPunch } from './punch.ts'
import { NPC_TICK_MS } from './npcBrain.ts'
import { NPC_RELOAD_MS, NpcDirector } from './npcs.ts'
import { onHold } from './tools.ts'
import { onChat } from './chat.ts'
import { onAtm } from './atm.ts'
import { onMarket, sendMarketOnJoin } from './market.ts'
import { onCashBagPick, publicCashBag } from './cashBags.ts'
import { STORAGE_TICK_MS, newStorageAuction, onAdminStorageSale, onStorageBid, onStorageOpen, onStorageOpenMine, storageSnapshot, tickStorageAuction } from './storageAuction.ts'
import { WANTED_TICK_MS, loadWanted, saveWanted, sendWantedOnJoin, tickWanted } from './wanted.ts'
import { holdInCell, loadJail, lockUpOnJoin, onJailPay, saveJail, tickJail } from './jail.ts'
import { broadcastAppearance, loadPoliceLicence, onPoliceDuty, onPoliceLicenceBuy } from './police.ts'
import { leaveCuffs, onCuffCancel, onCuffStart, onCuffsMove, onPoliceCell, onUncuff, tickCuffs } from './handcuffs.ts'
import { leavePickpocket, onPickpocketMove, onPickpocketStart, onPickpocketStop, onPickpocketTake } from './pickpocket.ts'
import { voiceRoomName, voiceToken } from './voice.ts'
import { VOICE_SYNC_MS, createVoiceSync, liveKitService, onVoiceMute } from './voiceSync.ts'
import {
  createPlayer,
  makeRobot,
  normalizeAppearanceIds,
  normalizeBodyModelGlb,
  normalizeNumber,
  normalizeSlotHexes,
  normalizeSlotModels,
  normalizeCharacter,
  publicPlayer,
  spawnNear
} from './players.ts'
import {
  SURVIVAL_TICK_MS,
  loadSurvival,
  onConsume,
  onClinicHeal,
  onCook,
  onDrinkFountain,
  onEatMealTray,
  onSurvivalMove,
  releaseClinicBed,
  saveSurvival,
  tickSurvival
} from './survival.ts'
import {
  type Trade,
  checkTradeDistance,
  onTradeCancel,
  onTradeConfirm,
  onTradeLeave,
  onTradeNearby,
  onTradeOffer,
  onTradeRequest,
  onTradeRespond
} from './trade.ts'
import type {
  CashBag,
  ClientPayload,
  ClinicBedOccupant,
  GameClient,
  GameRoom,
  HouseFurniture,
  HousingUnit,
  Identity,
  MarketSnapshot,
  Player,
  PubState
} from './types.ts'
import { type WorldHouse, citySpawn, workDoor, worldBusLine, worldHouse } from './world.ts'
import { isRidingBus, leaveBus, newBusState, onBusAlight, onBusBoard, tickBus } from './bus.ts'
import { BUS_SYNC_MS } from './busConstants.ts'
import { sendTaskTierReached, type TaskTierReached } from './tasks.ts'
import { applyTutorialChange, type TutorialChange } from './tutorial.ts'
import { onTaskMove } from './taskTracking.ts'
import {
  SPORTS_TICK_MS,
  joinSports,
  onBoxingBag,
  onBoxingBagCombo,
  tickBoxingBags,
  onBoxingDodge,
  onBoxingGetUp,
  onBoxingGuard,
  onBoxingPress,
  onBoxingRelease,
  leaveSportsRoom,
  moveInSports,
  newSportsState,
  moveDanceSpectator,
  moveEmote,
  onDanceEmotePlay,
  onDancePress,
  onEmoteList,
  sendEmotesOnJoin,
  stopEmote,
  onSportsCoachOpen,
  onSportsPassBuy,
  onSportsSignup,
  onSportsMatchLeave,
  onSportsRobots,
  onSportsSignupLeave,
  robotViews,
  useRobotFactory,
  tickSports
} from './sports/index.ts'
import { POLE_SHOW_TICK_MS, onPoleShowPress, onPoleShowStart, tickPoleShows } from './sports/poleShow.ts'
import { onGearQuote, onGearRent } from './sports/gearRental.ts'
import { isRacing, onRunLook, onRunStep } from './sports/runningVenue.ts'
import { onGymAction, onGymBall, onGymBallReturn, tickGym } from './sports/gym.ts'
import { onTennisHit } from './sports/tennis.ts'
import { onTennisBallTake, tickTennisFree } from './sports/tennisFree.ts'
import { CLIMB_TICK_MS, onClimbCheck, onClimbHold, onClimbLetGo, onClimbStart, tickClimbing } from './sports/climbing.ts'
import { onFigurePress, onFigureRelease } from './sports/figureRink.ts'
import { onSkateBrake, onSkatePush, tickSkating } from './sports/skatingRink.ts'
import { onPetanqueAim, onPetanqueThrow } from './sports/petanque.ts'
import { onPoolJump, onPoolTrick } from './sports/poolDiving.ts'
import { onPoolDive, onPoolStroke } from './sports/poolRace.ts'
import { POOL_BREATH_TICK_MS, tickPoolBreath } from './sports/poolWater.ts'

function warn(context: string, error: unknown): void {
  console.warn(`[colyseus] ${context}:`, error instanceof Error ? error.message : error)
}

// One room for the whole world: the town and every building interior.
export class CityRoom extends Room implements GameRoom {
  players = new Map<string, Player>()
  sessionByAccountId = new Map<number, string>()
  housingUnits: HousingUnit[] = []
  houseFurniture: HouseFurniture[] = []
  openDoors = new Set<string>()
  clinicBeds = new Map<string, ClinicBedOccupant>()
  trades = new Map<string, Trade>()
  seats = new Map<string, string>()
  cashBags = new Map<number, CashBag>()
  market: MarketSnapshot | null = null
  storageAuction = newStorageAuction()
  sports = newSportsState()
  bus = newBusState(worldBusLine())
  pub: PubState = { secretOpen: false, race: null, darts: null, challenges: new Map(), challengeSentAt: new Map(), quiz: null, quizSchedule: 0 }
  npcs = new NpcDirector(this)

  onCreate() {
    this.maxClients = CITY_MAX_PLAYERS
    useRobotFactory(makeRobot)

    this.onMessage('move', (client, payload: ClientPayload) => this.onMove(client, payload))
    this.onMessage('appearance', (client, payload: ClientPayload) => this.onAppearance(client, payload))
    this.onMessage('housing_refresh', (client) => this.onHousingRefresh(client))
    this.onMessage('door_toggle', (client, payload: ClientPayload) => this.onDoorToggle(client, payload))
    this.onMessage('door_rattle', (client, payload: ClientPayload) => this.onDoorRattle(client, payload))
    this.onMessage('lockpick_start', (client, payload: ClientPayload) => void onLockpickStart(this, client, payload))
    this.onMessage('lockpick_press', (client) => void onLockpickPress(this, client))
    this.onMessage('lockpick_cancel', (client) => onLockpickCancel(this, client))
    this.onMessage('door_reinforce', (client, payload: ClientPayload) => void onDoorReinforce(this, client, payload))
    this.onMessage('storage_open', (client, payload: ClientPayload) => void onStorage(this, client, 'open', payload))
    this.onMessage('storage_deposit', (client, payload: ClientPayload) => void onStorage(this, client, 'deposit', payload))
    this.onMessage('storage_take', (client, payload: ClientPayload) => void onStorage(this, client, 'take', payload))
    this.onMessage('bed_set', (client, payload: ClientPayload) => void onBedSet(this, client, payload))
    this.onMessage('fishing_cast', (client, payload: ClientPayload) => onFishingCast(this, client, payload))
    this.onMessage('fishing_strike', (client) => onFishingStrike(this, client))
    this.onMessage('fishing_cancel', (client) => onFishingCancel(this, client))
    this.onMessage('decorate_house', (client, payload: ClientPayload) => setDecoratedHouse(this, client, payload))
    this.onMessage('apartment_spawn_request', (client, payload: ClientPayload) => saveObject(this, client, payload, true))
    this.onMessage('apartment_transform_request', (client, payload: ClientPayload) => saveObject(this, client, payload, false))
    this.onMessage('apartment_pickup_request', (client, payload: ClientPayload) => pickupObject(this, client, payload))
    this.onMessage('consume', (client, payload: ClientPayload) => void onConsume(this, client, payload))
    this.onMessage('drink_fountain', (client) => onDrinkFountain(this, client))
    this.onMessage('cook', (client, payload: ClientPayload) => void onCook(this, client, payload))
    this.onMessage('clinic_heal', (client) => void onClinicHeal(this, client))
    this.onMessage('jump', (client) => onJump(this.players.get(client.sessionId), Date.now()))
    this.onMessage('punch', (client, payload: ClientPayload) => onPunch(this, client, payload))
    this.onMessage('hold', (client, payload: ClientPayload) => onHold(this, client, payload))
    this.onMessage('chat', (client, payload: ClientPayload) => onChat(this, client, payload))
    this.onMessage('atm', (client, payload: ClientPayload) => void onAtm(this, client, payload))
    this.onMessage('market', (client, payload: ClientPayload) => void onMarket(this, client, payload))
    this.onMessage('cash_bag_pick', (client, payload: ClientPayload) => void onCashBagPick(this, client, payload))
    this.onMessage('jail_pay', (client) => void onJailPay(this, client))
    this.onMessage('jail_tray_eat', (client) => onEatMealTray(this, client))
    this.onMessage('police_licence_buy', (client) => void onPoliceLicenceBuy(this, client))
    this.onMessage('police_duty', (client) => onPoliceDuty(this, client))
    this.onMessage('police_cuff_start', (client, payload: ClientPayload) => onCuffStart(this, client, payload))
    this.onMessage('police_cuff_cancel', (client) => onCuffCancel(this, client))
    this.onMessage('police_uncuff', (client) => onUncuff(this, client))
    this.onMessage('police_cell', (client) => onPoliceCell(this, client))
    this.onMessage('pickpocket_start', (client, payload: ClientPayload) => onPickpocketStart(this, client, payload))
    this.onMessage('pickpocket_stop', (client) => onPickpocketStop(this, client))
    this.onMessage('pickpocket_take', (client, payload: ClientPayload) => onPickpocketTake(this, client, payload))
    this.onMessage('voice_mute', (client, payload: ClientPayload) => onVoiceMute(this, client, payload))
    if (LIVEKIT) {
      const voice = createVoiceSync(this, liveKitService(LIVEKIT), voiceRoomName(this.roomId))
      this.clock.setInterval(() => void voice.sync().catch((error) => warn('voice sync failed', error)), VOICE_SYNC_MS)
    }
    this.onMessage('trade_nearby', (client) => onTradeNearby(this, client))
    this.onMessage('trade_request', (client, payload: ClientPayload) => onTradeRequest(this, client, payload))
    this.onMessage('trade_respond', (client, payload: ClientPayload) => onTradeRespond(this, client, payload))
    this.onMessage('trade_offer', (client, payload: ClientPayload) => void onTradeOffer(this, client, payload))
    this.onMessage('trade_confirm', (client, payload: ClientPayload) => void onTradeConfirm(this, client, payload))
    this.onMessage('trade_cancel', (client, payload: ClientPayload) => onTradeCancel(this, client, payload))
    this.onMessage('sit', (client, payload: ClientPayload) => onSit(this, client, payload))
    this.onMessage('stand', (client) => onStand(this, client))
    this.onMessage('pub_order', (client, payload: ClientPayload) => void onPubOrder(this, client, payload))
    this.onMessage('pub_secret', (client, payload: ClientPayload) => onPubSecret(this, client, payload))
    this.onMessage('pub_bell', (client) => onPubBell(this, client))
    this.onMessage('pub_race_open', (client) => void onRaceOpen(this, client))
    this.onMessage('pub_race_join', (client) => void onRaceJoin(this, client))
    this.onMessage('pub_race_leave', (client) => onRaceLeave(this, client))
    this.onMessage('pub_race_challenge', (client, payload: ClientPayload) => onRaceChallenge(this, client, payload))
    this.onMessage('pub_race_challenge_reply', (client, payload: ClientPayload) => void onRaceChallengeReply(this, client, payload))
    this.onMessage('pub_race_progress', (client, payload: ClientPayload) => onRaceProgress(this, client, payload))
    this.onMessage('pub_shots_start', (client) => void onShotsStart(this, client))
    this.onMessage('pub_shots_done', (client) => void onShotsDone(this, client))
    this.onMessage('pub_shots_leave', (client) => onShotsLeave(this, client))
    this.onMessage('pub_darts_join', (client) => void onDartsJoin(this, client))
    this.onMessage('pub_darts_throw', (client, payload: ClientPayload) => onDartsThrow(this, client, payload))
    this.onMessage('pub_darts_leave', (client) => onDartsLeave(this, client))
    this.onMessage('pub_quiz_join', (client) => onQuizJoin(this, client))
    this.onMessage('pub_quiz_answer', (client, payload: ClientPayload) => onQuizAnswer(this, client, payload))
    this.onMessage('orchard_pick_start', (client, payload: ClientPayload) => onOrchardPickStart(this, client, payload))
    this.onMessage('orchard_pick', (client) => void onOrchardPick(this, client))
    this.onMessage('orchard_pick_cancel', (client) => onOrchardPickCancel(this, client))
    this.onMessage('farm_pick_start', (client, payload: ClientPayload) => onFarmPickStart(this, client, payload))
    this.onMessage('farm_pick', (client) => void onFarmPick(this, client))
    this.onMessage('zone_checkout', (client, payload: ClientPayload) => void onZoneCheckout(this, client, payload))
    this.onMessage('zone_sell', (client, payload: ClientPayload) => void onZoneSell(this, client, payload))
    this.onMessage('admin_open', (client) => onAdminOpen(this, client))
    this.onMessage('admin_teleport', (client, payload: ClientPayload) => onAdminTeleport(this, client, payload))
    this.onMessage('admin_summon', (client, payload: ClientPayload) => onAdminSummon(this, client, payload))
    this.onMessage('admin_goto', (client, payload: ClientPayload) => onAdminGoto(this, client, payload))
    this.onMessage('admin_player', (client, payload: ClientPayload) => void onAdminPlayer(this, client, payload))
    this.onMessage('admin_storage_sale', (client) => void onAdminStorageSale(this, client))
    this.onMessage('admin_items', (client) => void onAdminItems(this, client))
    this.onMessage('admin_give_money', (client, payload: ClientPayload) => void onAdminGiveMoney(this, client, payload))
    this.onMessage('admin_give_item', (client, payload: ClientPayload) => void onAdminGiveItem(this, client, payload))
    this.onMessage('admin_market', (client, payload: ClientPayload) => void onAdminMarket(this, client, payload))
    this.onMessage('admin_taxes', (client) => void onAdminTaxes(this, client))
    this.onMessage('admin_power', (client, payload: ClientPayload) => onAdminPower(this, client, payload))
    this.onMessage('admin_house', (client, payload: ClientPayload) => void onAdminHouse(this, client, payload))
    this.onMessage('admin_moderate', (client, payload: ClientPayload) => onAdminModerate(this, client, payload))
    this.onMessage('admin_take_money', (client, payload: ClientPayload) => void onAdminTakeMoney(this, client, payload))
    this.onMessage('admin_inventory', (client, payload: ClientPayload) => void onAdminInventory(this, client, payload))
    this.onMessage('admin_take_item', (client, payload: ClientPayload) => void onAdminTakeItem(this, client, payload))
    this.onMessage('admin_take_house', (client, payload: ClientPayload) => void onAdminTakeHouse(this, client, payload))
    this.onMessage('storage_bid', (client) => void onStorageBid(this, client))
    this.onMessage('storage_lot_open', (client, payload: ClientPayload) => void onStorageOpen(this, client, payload))
    this.onMessage('storage_open_mine', (client) => void onStorageOpenMine(this, client))
    this.clock.setInterval(() => void tickStorageAuction(this, Date.now()).catch((error) => warn('storage auction tick failed', error)), STORAGE_TICK_MS)
    this.onMessage('admin_quiz_start', (client) => onAdminQuizStart(this, client))
    this.onMessage('sports_pass_buy', (client, payload: ClientPayload) => void onSportsPassBuy(this, client, payload))
    this.onMessage('sports_coach_open', (client, payload: ClientPayload) => onSportsCoachOpen(this, client, payload))
    this.onMessage('sports_signup', (client, payload: ClientPayload) => void onSportsSignup(this, client, payload).catch((error) => warn('sports sign-up failed', error)))
    this.onMessage('sports_signup_leave', (client) => onSportsSignupLeave(this, client))
    this.onMessage('sports_robots', (client, payload: ClientPayload) => onSportsRobots(this, client, payload))
    this.onMessage('sports_leave', (client) => {
      onSportsMatchLeave(this, client)
      onGymBallReturn(this, client)
    })
    this.onMessage('sports_gear_quote', (client) => void onGearQuote(this, client))
    this.onMessage('sports_gear_rent', (client) => void onGearRent(this, client))
    this.onMessage('sports_run_step', (client, payload: ClientPayload) => onRunStep(this, client, payload))
    this.onMessage('sports_run_look', (client, payload: ClientPayload) => onRunLook(this, client, payload))
    this.onMessage('gym_action', (client, payload: ClientPayload) => onGymAction(this, client, payload))
    this.onMessage('gym_ball', (client, payload: ClientPayload) => onGymBall(this, client, payload))
    this.onMessage('gym_ball_return', (client) => onGymBallReturn(this, client))
    this.onMessage('tennis_hit', (client, payload: ClientPayload) => onTennisHit(this, client, payload))
    this.onMessage('tennis_ball_take', (client, payload: ClientPayload) => void onTennisBallTake(this, client, payload).catch((error) => warn('tennis ball failed', error)))
    this.onMessage('dance_press', (client, payload: ClientPayload) => {
      if (!onPoleShowPress(client, payload)) onDancePress(this, client, payload)
    })
    this.onMessage('pole_show_start', (client) => onPoleShowStart(this, client))
    this.clock.setInterval(() => tickPoleShows(this, Date.now()), POLE_SHOW_TICK_MS)
    this.onMessage('emote_play', (client, payload: ClientPayload) => void onDanceEmotePlay(this, client, payload).catch((error) => warn('emote failed', error)))
    this.onMessage('emote_list', (client) => void onEmoteList(this, client).catch((error) => warn('emote list failed', error)))
    this.onMessage('climb_start', (client, payload: ClientPayload) => onClimbStart(this, client, payload))
    this.onMessage('climb_hold', (client, payload: ClientPayload) => onClimbHold(this, client, payload))
    this.onMessage('climb_check', (client) => onClimbCheck(this, client))
    this.onMessage('climb_let_go', (client) => onClimbLetGo(this, client))
    this.clock.setInterval(() => {
      try {
        tickClimbing(this)
      } catch (error) {
        warn('climbing tick failed', error)
      }
    }, CLIMB_TICK_MS)
    this.onMessage('boxing_press', (client, payload: ClientPayload) => onBoxingPress(this, client, payload))
    this.onMessage('boxing_release', (client, payload: ClientPayload) => onBoxingRelease(this, client, payload))
    this.onMessage('boxing_guard', (client, payload: ClientPayload) => onBoxingGuard(this, client, payload))
    this.onMessage('boxing_dodge', (client, payload: ClientPayload) => onBoxingDodge(this, client, payload))
    this.onMessage('boxing_getup', (client) => onBoxingGetUp(this, client))
    this.onMessage('boxing_bag', (client, payload: ClientPayload) => void onBoxingBag(this, client, payload).catch((error) => warn('boxing bag failed', error)))
    this.onMessage('boxing_bag_combo', (client, payload: ClientPayload) => onBoxingBagCombo(this, client, payload))
    this.onMessage('skate_push', (client) => onSkatePush(this, client))
    this.onMessage('figure_press', (client, payload: ClientPayload) => onFigurePress(this, client, payload))
    this.onMessage('figure_release', (client) => onFigureRelease(this, client))
    this.onMessage('skate_brake', (client, payload: ClientPayload) => onSkateBrake(this, client, payload))
    this.onMessage('petanque_aim', (client) => void onPetanqueAim(this, client).catch((error) => warn('petanque aim failed', error)))
    this.onMessage('petanque_throw', (client, payload: ClientPayload) => onPetanqueThrow(this, client, payload))
    this.onMessage('pool_dive', (client) => onPoolDive(this, client))
    this.onMessage('pool_stroke', (client, payload: ClientPayload) => onPoolStroke(this, client, payload))
    this.onMessage('pool_jump', (client, payload: ClientPayload) => onPoolJump(this, client, payload))
    this.onMessage('pool_trick', (client, payload: ClientPayload) => onPoolTrick(this, client, payload))
    this.clock.setInterval(() => {
      try {
        tickSports(this)
        tickGym(this)
        tickTennisFree(this)
        tickBoxingBags(this)
        tickSkating(this)
      } catch (error) {
        warn('sports tick failed', error)
      }
    }, SPORTS_TICK_MS)
    this.clock.setInterval(() => tickPoolBreath(this, Date.now()), POOL_BREATH_TICK_MS)
    this.onMessage('bus_board', (client, payload: ClientPayload) => onBusBoard(this, client, payload))
    this.onMessage('bus_alight', (client, payload: ClientPayload) => onBusAlight(this, client, payload))
    this.clock.setInterval(() => tickBus(this), BUS_SYNC_MS)
    scheduleNextQuiz(this)
    this.clock.setInterval(() => void this.pollHousingUnits(), HOUSING_POLL_MS)
    this.clock.setInterval(() => tickSurvival(this, SURVIVAL_TICK_MS / 1000), SURVIVAL_TICK_MS)
    void this.npcs.reload()
    this.clock.setInterval(() => void this.npcs.reload(), NPC_RELOAD_MS)
    this.clock.setInterval(() => this.npcs.tick(Date.now()), NPC_TICK_MS)
    this.clock.setInterval(() => {
      tickWanted(this, WANTED_TICK_MS)
      tickJail(this, WANTED_TICK_MS)
      tickCuffs(this)
    }, WANTED_TICK_MS)
  }

  async onAuth(_client: Client, options: Json, context: AuthContext): Promise<Identity> {
    try {
      if (isDirectOrigin(context.headers)) throw new Error('direct origin: join through Cloudflare')
      return await resolveIdentity(options, clientIp(context.headers, context.ip))
    } catch (err) {
      warn('onAuth failed', err)
      throw err
    }
  }

  async onJoin(client: Client, options: Json) {
    const accountId = parseAccountId(client.auth?.accountId)
    if (accountId === null) throw new Error('invalid account id')
    // One session per account: a new tab replaces the old one.
    const staleSessionId = this.sessionByAccountId.get(accountId)
    if (staleSessionId && staleSessionId !== client.sessionId) {
      this.clients.find((c) => c.sessionId === staleSessionId)?.leave(4001, 'duplicate session')
      const stale = this.players.get(staleSessionId)
      if (stale) {
        onTradeLeave(this, stale)
        leavePub(this, stale)
        leaveSportsRoom(this, stale, Date.now())
        leaveCuffs(this, stale)
        leavePickpocket(this, stale)
        leaveBus(this, stale)
      }
      this.players.delete(staleSessionId)
      // saved before this session loads them
      if (stale) await Promise.all([saveSurvival(stale), saveWanted(stale), saveJail(stale)])
    }
    const player = createPlayer(client, options, this.players.size, spawnNear(citySpawn(), CITY_SPAWN_RADIUS))
    this.players.set(client.sessionId, player)
    this.sessionByAccountId.set(accountId, client.sessionId)
    if (player.token) {
      await this.fetchHousingUnits(player.token).catch((error) => warn('fetchHousingUnits on join failed', error))
      await this.fetchHouseFurniture(player.token).catch((error) => warn('fetchHouseFurniture on join failed', error))
    }
    client.send('init', {
      me: publicPlayer(player),
      users: this.otherPlayers(client),
      housingUnits: this.housingUnits,
      houseFurniture: this.houseFurniture,
      openDoors: [...this.openDoors],
      pubSecretOpen: this.pub.secretOpen,
      pubQuiz: quizSnapshot(this),
      cashBags: [...this.cashBags.values()].map(publicCashBag),
      isAdmin: player.isAdmin
    })
    client.send('npcs', this.npcs.snapshot(Date.now()))
    client.send('storage_sale', storageSnapshot(this, Date.now()))
    this.forEachClient((c) => c.send('user_joined', publicPlayer(player)), client)
    if (LIVEKIT) {
      await voiceToken(LIVEKIT, this.roomId, client.sessionId, player.pseudo)
        .then((voice) => client.send('voice_token', voice))
        .catch((error) => warn('voice token failed', error))
    }
    sendWantedOnJoin(this, client, player)
    if (player.token) {
      await loadWanted(this, player)
      await loadJail(this, player)
      lockUpOnJoin(this, player)
      await loadPoliceLicence(this, client, player)
      await loadSurvival(client, player)
    }
    await joinSports(this, client, player)
    sendEmotesOnJoin(this, client)
    await sendMarketOnJoin(this, client, player)
  }

  onLeave(client: Client) {
    const player = this.players.get(client.sessionId)
    this.players.delete(client.sessionId)
    if (!player) return
    releaseClinicBed(this, player)
    leaveCuffs(this, player)
    leavePickpocket(this, player)
    leaveBus(this, player)
    onTradeLeave(this, player)
    leavePub(this, player)
    leaveSportsRoom(this, player, Date.now())
    stopEmote(this, player.sessionId)
    void saveSurvival(player)
    void saveWanted(player)
    void saveJail(player)
    if (this.sessionByAccountId.get(player.accountId) === client.sessionId) {
      this.sessionByAccountId.delete(player.accountId)
    }
    this.broadcast('user_left', { sessionId: client.sessionId }, { except: client })
  }

  // ------------------------------------------------------------ visibility

  forEachClient(callback: (client: Client) => void, exceptClient?: GameClient): void {
    for (const c of this.clients) {
      if (exceptClient && c.sessionId === exceptClient.sessionId) continue
      if (this.players.has(c.sessionId)) callback(c)
    }
  }

  otherPlayers(client: GameClient) {
    const humans = [...this.players.values()].filter((u) => u.sessionId !== client.sessionId && !hasPower(u, 'invisible')).map(publicPlayer)
    return [...humans, ...robotViews(this)]
  }

  // ------------------------------------------------------------ presence

  onMove(client: Client, payload: ClientPayload): void {
    const player = this.players.get(client.sessionId)
    if (!player || !payload || typeof payload !== 'object' || isRidingBus(this, player) || isRacing(this, player)) return
    const x = normalizeNumber(payload.x, player.x)
    const y = normalizeNumber(payload.y, player.y)
    const z = normalizeNumber(payload.z, player.z)
    const now = Date.now()
    const sprinting = payload.sprint === true
    if (player.seatId) standUp(this, player)
    const rejection = moveRejection(this, player, x, y, z, now, sprinting)
    if (rejection === 'secret_room_closed') {
      blockAtSecretDoor(this, client, player, now)
      return
    }
    if (rejection === 'jailed') {
      holdInCell(client, player)
      return
    }
    if (rejection !== null) {
      client.send('position_correction', { x: player.x, y: player.y, z: player.z, reason: rejection })
      return
    }
    const previousY = player.y
    const distXZ = Math.hypot(x - player.x, z - player.z)
    player.x = x
    player.y = y
    player.z = z
    player.ry = normalizeNumber(payload.ry, player.ry)
    if (sprinting && distXZ > 0) spendSprintStamina(player, now - player.lastMoveAt, now)
    player.lastMoveAt = now
    this.broadcastMove(client, player)
    onCuffsMove(this, player, distXZ, now)
    onPickpocketMove(this, player)
    checkTradeDistance(this, player)
    onSurvivalMove(this, client, player, previousY, distXZ)
    onTaskMove(player, distXZ, now)
    moveInSports(this, player, now)
    moveEmote(this, player)
    moveDanceSpectator(this, player.sessionId, now)
  }

  broadcastMove(client: GameClient, player: Player): void {
    if (hasPower(player, 'invisible')) return
    const { x, y, z, ry } = player
    this.forEachClient((c) => c.send('user_moved', { sessionId: client.sessionId, x, y, z, ry }), client)
  }

  onAppearance(client: Client, payload: ClientPayload): void {
    const player = this.players.get(client.sessionId)
    if (!player || !payload || typeof payload !== 'object') return
    const appearance = normalizeAppearanceIds(payload.slots ?? payload)
    const slotHexes = normalizeSlotHexes(payload.slotHexes ?? {})
    const bodyModelGlb = normalizeBodyModelGlb(payload.bodyModelGlb)
    const slotModels = normalizeSlotModels(payload.slotModels)
    const character = normalizeCharacter(payload.character)
    // every broadcast makes each client rebuild this avatar's model: skip no-op updates
    const unchanged = JSON.stringify([appearance, slotHexes, bodyModelGlb, slotModels, character]) ===
      JSON.stringify([player.appearance, player.slotHexes, player.bodyModelGlb, player.slotModels, player.character])
    if (unchanged) return
    Object.assign(player, { appearance, slotHexes, bodyModelGlb, slotModels, character })
    broadcastAppearance(this, player)
  }

  // ------------------------------------------------------------ housing

  async fetchHousingUnits(token: string): Promise<void> {
    const data = await callBackendJson(token, '/housing/units', 'GET')
    const previous = new Map(this.housingUnits.map((u) => [u.public_id, u]))
    this.housingUnits = Array.isArray(data?.units) ? data.units : []
    for (const { unit, sound } of lockChanges([...previous.values()], this.housingUnits)) this.sendHouseDoorSound(unit, sound)
    const justLocked = this.housingUnits.filter((u) => u.door_locked === true && previous.get(u.public_id)?.door_locked !== true)
    for (const unitId of this.openDoors) {
      if (unitId.startsWith(workDoorId(''))) continue
      const unit = this.housingUnits.find((u) => u.public_id === unitId)
      if (!unit || unit.status !== 'occupied' || justLocked.includes(unit)) this.openDoors.delete(unitId)
    }
  }

  async pollHousingUnits(): Promise<void> {
    const token = [...this.players.values()].find((p) => p.token)?.token
    if (!token) return
    try {
      const before = JSON.stringify(this.housingUnits)
      await this.fetchHousingUnits(token)
      if (JSON.stringify(this.housingUnits) === before) return
      const payload = { units: this.housingUnits }
      this.forEachClient((c) => c.send('housing_units_sync', payload))
      this.broadcastDoors()
    } catch (error) {
      warn('housing poll failed', error)
    }
  }

  // The API changed housing outside the game (admin page): reload units and furniture now (src/internal.ts).
  async onHousingChanged(): Promise<void> {
    await this.pollHousingUnits()
    const token = [...this.players.values()].find((p) => p.token)?.token
    if (token) await this.refreshHouseFurniture(token)
  }

  onIpBanned(ip: string): void {
    for (const client of this.clients) {
      if (client.auth?.ip === ip) client.leave(4003, 'ip banned')
    }
  }

  onAccountAccessChanged(accountId: number): void {
    for (const client of this.clients) {
      if (client.auth?.accountId === accountId) client.leave(4003, 'account access changed')
    }
  }

  onTaskTierReached(reached: TaskTierReached): void {
    sendTaskTierReached(this, reached)
  }

  onTutorialChanged(change: TutorialChange): void {
    applyTutorialChange(this, change)
  }

  async fetchHouseFurniture(token: string): Promise<void> {
    const data = await callBackendJson(token, '/apartments/houses', 'GET')
    this.houseFurniture = Array.isArray(data?.houses) ? data.houses : []
  }

  async refreshHouseFurniture(token: string): Promise<void> {
    try {
      await this.fetchHouseFurniture(token)
      const payload = { houses: this.houseFurniture }
      this.forEachClient((c) => c.send('house_furniture_sync', payload))
    } catch (error) {
      warn('house furniture refresh failed', error)
    }
  }

  // A player bought / rented / renewed: reload the units and push them to everyone in the town.
  async onHousingRefresh(client: Client): Promise<void> {
    const player = this.players.get(client.sessionId)
    if (!player?.token) return
    const now = Date.now()
    if (now - player.lastHousingRefreshAt < HOUSING_REFRESH_COOLDOWN_MS) return
    player.lastHousingRefreshAt = now
    try {
      await this.fetchHousingUnits(player.token)
      const payload = { units: this.housingUnits }
      this.forEachClient((c) => c.send('housing_units_sync', payload))
      this.broadcastDoors()
    } catch (error) {
      warn('housing_refresh failed', error)
    }
    await this.refreshHouseFurniture(player.token)
  }

  broadcastDoors(): void {
    const payload = { openDoors: [...this.openDoors] }
    this.forEachClient((c) => c.send('doors_sync', payload))
  }

  onDoorToggle(client: Client, payload: ClientPayload): void {
    const player = this.players.get(client.sessionId)
    if (typeof payload?.workKey === 'string') {
      const door = workDoor(payload.workKey)
      if (!player || !door || !isWithinReach(player, door.x, door.z)) return
      const open = this.toggleDoor(workDoorId(payload.workKey))
      this.sendDoorSound(payload.workKey, door.x, door.z, open ? 'open' : 'close')
      return
    }
    const unit = this.housingUnits.find((u) => u.public_id === payload?.unitId && u.status === 'occupied')
    const side = player && unit ? doorInReach(player, unit, this.houseOf(unit)) : null
    if (!unit || !side) return
    if (unit.door_locked) {
      client.send('door_error', { message: 'This door is locked.' })
      return
    }
    const open = this.toggleDoor(unit.public_id)
    this.sendHouseDoorSound(unit, open ? 'open' : 'close', side)
  }

  // Someone tries the handle of a locked door: nearby players hear (and see) it rattle.
  onDoorRattle(client: Client, payload: ClientPayload): void {
    const player = this.players.get(client.sessionId)
    const unit = this.housingUnits.find((u) => u.public_id === payload?.unitId && u.status === 'occupied')
    const side = player && unit?.door_locked ? doorInReach(player, unit, this.houseOf(unit)) : null
    if (!player || !unit || !side) return
    const now = Date.now()
    if (now - player.lastDoorRattleAt < DOOR_RATTLE_COOLDOWN_MS) return
    player.lastDoorRattleAt = now
    this.sendHouseDoorSound(unit, 'rattle', side)
  }

  /** Returns whether the door is now open. */
  toggleDoor(doorId: string): boolean {
    const open = !this.openDoors.has(doorId)
    if (open) this.openDoors.add(doorId)
    else this.openDoors.delete(doorId)
    this.broadcastDoors()
    return open
  }

  houseOf(unit: HousingUnit): WorldHouse | null {
    return unit.model_key ? worldHouse(unit.model_key) : null
  }

  sendHouseDoorSound(unit: HousingUnit, sound: DoorSound, side?: DoorSide): void {
    if (!unit.model_key) return
    const house = this.houseOf(unit)
    if (!house?.backDoor) {
      this.sendDoorSound(unit.model_key, unit.pos_x, unit.pos_z, sound)
      return
    }
    for (const s of side ? [side] : DOOR_SIDES) {
      const p = doorPoint(unit, house, s)
      this.sendDoorSound(unit.model_key, p.x, p.z, sound, s)
    }
  }

  /** `door` is the building key (house model key or work key): the client plays the sound on that building's door. */
  sendDoorSound(door: string, x: number, z: number, sound: DoorSound, side?: DoorSide): void {
    const payload = side ? { door, sound, side } : { door, sound }
    this.forEachClient((c) => {
      const listener = this.players.get(c.sessionId)
      if (listener && hearsDoor(listener, x, z)) c.send('door_sound', payload)
    })
  }
}
