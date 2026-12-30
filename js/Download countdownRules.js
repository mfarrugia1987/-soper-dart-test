/** Soper Dart Comp: 301/501 countdown scoring engine. No Firebase dependency. */
const clone = value => structuredClone(value);
const now = () => new Date().toISOString();
const uid = () => globalThis.crypto?.randomUUID?.() ?? `countdown-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const assert = (condition, message) => { if (!condition) throw new Error(message); };
export const COUNTDOWN_STARTS = [301, 501];
export const COUNTDOWN_LEGS = [1, 3, 5, 7];
export const CHECKOUTS = ['straight', 'double'];
export function dartPoints(number, multiplier = 1) {
  assert(Number.isInteger(number) && number >= 0 && number <= 25, 'Invalid dart number');
  assert([1, 2, 3].includes(multiplier), 'Invalid multiplier');
  if (number === 0) return 0;
  if (number === 25) { assert(multiplier <= 2, 'Bull cannot be a triple'); return 25 * multiplier; }
  assert(number <= 20, 'Invalid dart number');
  return number * multiplier;
}
export function createCountdownGame(players, { startingScore = 301, checkout = 'double', bestOf = 1 } = {}) {
  assert(COUNTDOWN_STARTS.includes(startingScore), 'Choose 301 or 501');
  assert(CHECKOUTS.includes(checkout), 'Invalid checkout rule');
  assert(COUNTDOWN_LEGS.includes(bestOf), 'Invalid match length');
  assert(Array.isArray(players) && players.length >= 1 && players.length <= 10, 'Choose 1 to 10 players');
  const ids = players.map(p => p.id);
  assert(ids.every(Boolean) && new Set(ids).size === ids.length, 'Players must have unique IDs');
  return { id: uid(), type: 'countdown', startingScore, checkout, bestOf,
    players: clone(players), scores: Object.fromEntries(ids.map(id => [id, startingScore])),
    legsWon: Object.fromEntries(ids.map(id => [id, 0])), turnPlayerIndex: 0,
    legStarterIndex: 0, legNumber: 1, turnStartScore: startingScore,
    currentDarts: [], turns: [], legs: [], history: [], status: 'in_progress',
    winnerId: null, createdAt: now(), updatedAt: now() };
}
function snapshot(game) { const { history, ...rest } = game; return clone(rest); }
function prepare(game) {
  assert(game?.type === 'countdown' && game.status === 'in_progress', 'No active countdown game');
  const next = clone(game);
  next.history.push(snapshot(game));
  next.updatedAt = now();
  return next;
}
function nextTurn(game, { bust = false } = {}) {
  const player = game.players[game.turnPlayerIndex];
  if (bust) game.scores[player.id] = game.turnStartScore;
  game.turns.push({ leg: game.legNumber, playerId: player.id, darts: clone(game.currentDarts),
    start: game.turnStartScore, end: game.scores[player.id], bust });
  game.currentDarts = [];
  game.turnPlayerIndex = (game.turnPlayerIndex + 1) % game.players.length;
  game.turnStartScore = game.scores[game.players[game.turnPlayerIndex].id];
}
function winLeg(game, playerId) {
  game.turns.push({ leg: game.legNumber, playerId, darts: clone(game.currentDarts),
    start: game.turnStartScore, end: 0, bust: false, checkout: true });
  game.legs.push({ leg: game.legNumber, winnerId: playerId });
  game.legsWon[playerId] += 1;
  game.currentDarts = [];
  if (game.legsWon[playerId] >= Math.ceil(game.bestOf / 2)) {
    game.status = 'completed'; game.winnerId = playerId; game.completedAt = now(); return;
  }
  game.legNumber += 1;
  game.legStarterIndex = (game.legStarterIndex + 1) % game.players.length;
  game.turnPlayerIndex = game.legStarterIndex;
  for (const player of game.players) game.scores[player.id] = game.startingScore;
  game.turnStartScore = game.startingScore;
}
function applyDart(game, dart) {
  const playerId = game.players[game.turnPlayerIndex].id;
  const remaining = game.scores[playerId] - dart.points;
  game.currentDarts.push(dart);
  const bust = remaining < 0 || (game.checkout === 'double' && (remaining === 1 || (remaining === 0 && !dart.isDouble)));
  if (bust) { nextTurn(game, { bust: true }); return; }
  game.scores[playerId] = remaining;
  if (remaining === 0) { winLeg(game, playerId); return; }
  if (game.currentDarts.length === 3) nextTurn(game);
}
export function recordCountdownDart(game, number, multiplier = 1) {
  const points = dartPoints(number, multiplier);
  const next = prepare(game);
  applyDart(next, { number, multiplier, points, isDouble: number !== 0 && multiplier === 2 });
  return next;
}
/** Quick score is a whole turn. For a checkout, confirm the final dart was a double. */
export function recordCountdownQuick(game, total, { finalDartDouble = false } = {}) {
  assert(Number.isInteger(total) && total >= 0 && total <= 180, 'Turn total must be 0 to 180');
  const next = prepare(game);
  assert(next.currentDarts.length === 0, 'Finish or undo individual dart entry before quick scoring');
  const playerId = next.players[next.turnPlayerIndex].id;
  const remaining = next.scores[playerId] - total;
  const bust = remaining < 0 || (next.checkout === 'double' && (remaining === 1 || (remaining === 0 && !finalDartDouble)));
  next.currentDarts = [{ mode: 'quick', points: total, isDouble: Boolean(finalDartDouble) }];
  if (bust) { nextTurn(next, { bust: true }); return next; }
  next.scores[playerId] = remaining;
  if (remaining === 0) winLeg(next, playerId);
  else nextTurn(next);
  return next;
}
export function undoCountdown(game) {
  if (!game?.history?.length) return null;
  const next = clone(game);
  const previous = next.history.pop();
  return { ...previous, history: next.history };
}
export function getCountdownTurn(game) {
  if (!game || game.status !== 'in_progress') return null;
  const player = game.players[game.turnPlayerIndex];
  return { player, remaining: game.scores[player.id], dartNumber: game.currentDarts.length + 1,
    currentDarts: clone(game.currentDarts), legNumber: game.legNumber };
}
