/**
 * Networked positions are the camera (eye) position; avatar models have their feet at y = 0,
 * so remote avatars are placed EYE_HEIGHT below the received y.
 */
export const EYE_HEIGHT = 1.6

/** Ground speeds in m/s. Must match MAX_WALK_SPEED / MAX_SPRINT_SPEED in socket/src/movement.ts (minus their margin). */
export const WALK_SPEED = 5
export const SPRINT_SPEED = 8.5

/**
 * /game town spawn — on the plaza, facing the town hall (assets/town/town.layout.json "spawn").
 * Must match socket CITY_SPAWN / CITY_APARTMENT_EXIT.
 */
export const HOUSING_LOBBY_SPAWN = { x: 0, y: 1.6, z: 13 }

/** Vertical interior height (floor y=0 to ceiling); used by the placement physics walls. */
export const APARTMENT_ROOM_HEIGHT = 3

/** Wall / floor / ceiling slab thickness; used by the placement physics walls. */
export const APARTMENT_WALL_THICKNESS = 0.08

/** Exit door trigger — just inside Door_Entrance, centred on the front wall of every house interior. */
export const APARTMENT_DOOR_POS = { x: 0, z: 4.75 }

export const TRANSFORM_EPSILON_POSITION = 0.01
export const TRANSFORM_EPSILON_ROTATION = 0.01

/** The Salty Shamrock: mirrors of socket/src/pubConstants.ts (docs/PUB.md §5). */
export const SEAT_REACH = 2.5
export const COUNTER_REACH = 2.6
export const BARTENDER_REACH = 3.6
export const QUIZMASTER_REACH = 3
export const POUR_MS = 3000
export const SECRET_OPEN_MS = 20_000
export const RACE_MAX_PROGRESS_PER_S = 0.125
/** Drink Fast: each spill (glass tipped above the bands) adds this to the final time. */
export const RACE_SPILL_PENALTY_MS = 2000
/** Drink Fast challenge: both players on stools at most this far apart (m, XZ), on the same floor (± tolerance). */
export const CHALLENGE_REACH = 4
export const CHALLENGE_FLOOR_TOLERANCE = 1.5
/** Darts throw meter (same values as socket/src/pubConstants.ts): release at the ideal power for a straight dart. */
export const DARTS_POWER_IDEAL = 0.76
export const DARTS_POWER_DEAD_ZONE = 0.05
export const INTOXICATION_MAX = 100
export const TIPSY_AT = 30
export const DRUNK_AT = 60

/** Fishing (same values as socket/src/fishing.ts): bobber flight, and the time to strike once it goes under. */
export const FISHING_CAST_FLIGHT_MS = 600
export const FISHING_BITE_WINDOW_MS = 900

/** Close code of a connection an admin kicked; matches KICK_CLOSE_CODE in socket/src/admin.ts. */
export const ADMIN_KICK_CLOSE_CODE = 4002
