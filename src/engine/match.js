// Match engine: the one door to it. Pure logic, no DOM. All randomness via the rng passed in.
// Import from here; the code is in match/ (one topic per file, listed in docs/ai/files.md). Nothing in match/ imports this file.
//
// Two layers:
//  * field.js - real positions + real-time movement (UI) / formation snapping (headless).
//  * match/   - the "exchange": when the ball carrier meets a defender (or acts from range) the attacker
//               picks a command (dribble / pass / 1-2 / shoot / skill), the defender a counter
//               (tackle / intercept / block). Passes are geometric: the ball flies along a real line and
//               can be cut out by any opponent in its path (a lob only where it is low), or land in space for a runner.
export { other, setZone } from './field.js';
export { SET_ATK, SET_DEF } from './setpiece.js';
export {
  ZONE_NAMES, INTENT_TEXT, IDEAL, idealFor, HABIT, MERCY, PEN_W, CORNER, BASE_COST, actionCost, RECEPTION, LAY, RECEPTION_DEF, MARK_R, RUSH,
  WALL, SHOT_CMDS, STRIKES, LANE, FLIGHT, TACKLE, AUTO, MEN, REBOUND, PALM, lobHeight, FORCE, TEAR, KEEPER_EDGE, MIRACLE, miracleOdds,
  KEEPER_DUEL, forceTier, teamOf, gutsF, weighted, saveStat, LET_GO,
} from './match/numbers.js';
export { makeTeam, swapInTeam, changeFormation, substitute } from './match/team.js';
export {
  inBox, crossAim, passTargets, passRange, wallPartner, wallFree, wallEnd, wallRival, wallHeight, passOptions, defaultAim, VIEW, viewOf,
  shotLane, passCutters,
} from './match/space.js';
export {
  receptionCmds, skillCost, shotZoneMult, canShoot, cmdOfSkill, isLob, recvSkills, usableSkills, rushOdds, getTell, tellAccuracy,
  countersFor, setCmds, autoSkill, canHold,
} from './match/options.js';
export { READ, readLevel, expects } from './match/habits.js';
export { DEF_STAT, defStat } from './match/power.js';
export { makeCtx } from './match/context.js';
export { evaluate } from './match/evaluate.js';
export { SENSE, guessOdds, MIND, URGE, aiChoose, prepareTurn, beginBattle, aiInitiate } from './match/mind.js';
export { STRETCH, stretch, THROW, FELLED, HOP, clashSpots, wallSpots } from './match/landing.js';
export { saveSkills, evalSave } from './match/resolve_shot.js';
export { createMatch, step, passTime, startSecondHalf, useCoach } from './match/flow.js';
