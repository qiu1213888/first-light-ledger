// main.js — the rules of First Light Ledger: cast, wait, read the bite,
// fight the fish on a tension line, and write it all in the day's ledger.
// Drawing is scene.js, species and prices are config.js, sound is audio.js.

import {
  VIEW, SPECIES, SPOTS, BAITS, PHASES, UPGRADES,
  DAY_START, DAY_END, CAST_MINUTES, DAY_GOAL_COINS, rarityStars, speciesById,
} from './config.js';
import { makeRng, seedFromUrl } from './random.js';
import { unlockAudio, setMuted, isMuted, sfx } from './audio.js';
import { drawScene, rodTip, DOCK } from './scene.js';
import { drawFish } from './fish-art.js';
import { attachInput } from './input.js';

const $ = (id) => document.getElementById(id);
const canvas = $('lake');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const rng = makeRng(seedFromUrl());
const shotMode = params.get('shot');

// ---------- state ----------
const state = {
  mode: 'title',           // title aim charging flying waiting bite fight caught dayend
  clock: DAY_START,
  phase: PHASES[0],
  aimAngle: -0.62,
  power: 0,
  powerDir: 1,
  tension: 0,
  surge: 0,
  bobber: { x: 0, y: VIEW.waterY, visible: false, dip: 0, hookY: VIEW.waterY + 60 },
  bait: BAITS[0],
  ambient: [],
  hooked: null,
  particles: [],
  castArc: [],
  creelCount: 0,
  sunX: 200,
};

let coins = 40;
let day = 1;
let spotIdx = 1;
let baitIdx = 0;
const baitStock = { worm: 8, cricket: 2, spoon: 0 };
const owned = new Set();
let creel = [];            // {species, kg, value}
let log = [];              // strings, newest first
let castsToday = 0;
let caughtToday = 0;
let earnedToday = 0;
const speciesSeen = new Set();

let projectile = null;     // {x,y,vx,vy}
let pendingFish = null;    // species + weight waiting under the bobber
let waitTimer = 0;
let nibbleAt = [];
let biteTimer = 0;
let fight = null;          // {strain, slack, surgeTimer, stamina}
let caughtTimer = 0;
let holding = false;
let shotHold = false;      // screenshot staging freezes the decisive moment

// ---------- helpers ----------
const spot = () => SPOTS[spotIdx];
const phaseFor = (clock) => PHASES.find((p) => clock < p.until) ?? PHASES[PHASES.length - 1];
const fmtClock = (clock) => {
  const h = Math.floor(clock);
  const m = Math.floor((clock - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};
const creelValue = () => Math.round(
  creel.reduce((sum, f) => sum + f.value, 0) * (owned.has('creel') ? 1.25 : 1));

function setHint(text) { $('hint').textContent = text; }

function addLog(text) {
  log.unshift(text);
  if (log.length > 7) log.pop();
}

function splash(x, y, count, color = '#eaf6f8', spread = 130) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: rng.range(-spread, spread) * 0.55,
      vy: rng.range(-190, -40),
      size: rng.range(1.4, 3.6),
      age: 0, life: rng.range(0.35, 0.8), color,
    });
  }
}

function bubbles(x, y, count) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + rng.range(-14, 14), y: y + rng.range(-6, 10),
      vx: rng.range(-8, 8), vy: rng.range(-46, -22),
      size: rng.range(1.2, 3), age: 0, life: rng.range(0.6, 1.3),
      color: 'rgba(220,242,248,0.85)',
    });
  }
}

// ---------- the lake's ambient fish ----------
function stockAmbient() {
  state.ambient = [];
  const weights = Object.entries(spot().weights);
  for (let i = 0; i < 8; i++) {
    const species = speciesById(rng.weighted(weights));
    state.ambient.push({
      species,
      x: rng.range(320, 900),
      y: VIEW.waterY + 46 + species.depth * 190 + rng.range(-16, 16),
      len: rng.range(46, 86),
      facing: rng.chance(0.5) ? 1 : -1,
      speed: rng.range(14, 30),
      phase: rng.range(0, 6),
      interested: false,
    });
  }
}

function updateAmbient(dt, t) {
  for (const fish of state.ambient) {
    if (fish.interested && state.bobber.visible) {
      const tx = state.bobber.x + Math.sin(t * 0.9) * 34;
      const ty = state.bobber.hookY + 16 + Math.cos(t * 1.3) * 10;
      fish.facing = tx >= fish.x ? 1 : -1;
      fish.x += (tx - fish.x) * Math.min(1, dt * 1.6);
      fish.y += (ty - fish.y) * Math.min(1, dt * 1.6);
    } else {
      fish.x += fish.facing * fish.speed * dt;
      fish.y += Math.sin(t * 0.7 + fish.phase) * 6 * dt;
      if (fish.x > VIEW.width + 70) { fish.x = -60; fish.facing = 1; }
      if (fish.x < 250) { fish.x = 250; fish.facing = 1; }
    }
  }
}

// ---------- casting ----------
function castVelocity() {
  const speed = (215 + 330 * state.power) * spot().far * (owned.has('rod') ? 1.13 : 1);
  return {
    vx: Math.cos(state.aimAngle) * speed,
    vy: Math.sin(state.aimAngle) * speed,
  };
}

function computeCastArc() {
  const tip = rodTip(state);
  const { vx, vy } = castVelocity();
  const pts = [];
  let x = tip.x, y = tip.y, vyNow = vy;
  const step = 1 / 30;
  for (let i = 0; i < 90; i++) {
    pts.push({ x, y });
    x += vx * step;
    y += vyNow * step;
    vyNow += 880 * step;
    if (y >= VIEW.waterY && vyNow > 0) break;
  }
  const landX = Math.min(x, VIEW.width - 24);
  const zone = landX < 540 ? 'shallows' : landX < 720 ? 'mid-water' : 'deep water';
  pts.push({ x: landX, y: VIEW.waterY, zone });
  state.castArc = pts;
  return landX;
}

function beginCharge() {
  if (baitStock[state.bait.id] <= 0) {
    const fallback = BAITS.findIndex((b) => baitStock[b.id] > 0);
    if (fallback === -1) {
      setHint('Out of bait! Buy more from the stall panel, then cast.');
      sfx.escape();
      return;
    }
    selectBait(fallback);
    setHint(`No ${state.bait.name} left — switched bait. Hold to cast.`);
  }
  state.mode = 'charging';
  state.power = 0.06;
  state.powerDir = 1;
  computeCastArc();
  setHint('Release to throw — farther reaches deeper fish.');
}

function releaseCast() {
  const tip = rodTip(state);
  const { vx, vy } = castVelocity();
  projectile = { x: tip.x, y: tip.y, vx, vy };
  state.mode = 'flying';
  state.castArc = [];
  baitStock[state.bait.id] -= 1;
  castsToday += 1;
  state.clock = Math.min(DAY_END, state.clock + CAST_MINUTES / 60);
  state.phase = phaseFor(state.clock);
  sfx.castWhoosh();
  setHint('Away it goes…');
  renderPanels();
}

function landCast(x) {
  state.bobber.x = x;
  state.bobber.y = VIEW.waterY;
  state.bobber.visible = true;
  state.bobber.dip = 0;
  const depthFrac = Math.min(1, Math.max(0.15, (x - 330) / 560));
  state.bobber.hookY = VIEW.waterY + 44 + depthFrac * 150;
  splash(x, VIEW.waterY, 16);
  sfx.plop();
  pendingFish = chooseFish(depthFrac);
  // One ambient fish takes an interest and drifts over to inspect the bait.
  const curious = state.ambient[0];
  curious.species = pendingFish.species;
  curious.len = pendingFish.len;
  curious.interested = true;
  const wait = rng.range(1.7, 4.4) * state.bait.patience / state.phase.bite;
  waitTimer = wait;
  nibbleAt = [wait * rng.range(0.35, 0.55), wait * rng.range(0.68, 0.85)];
  state.mode = 'waiting';
  setHint('Watch the bobber. A dip is a nibble — wait for the plunge!');
}

function chooseFish(depthFrac) {
  const pairs = Object.entries(spot().weights).map(([id, weight]) => {
    const species = speciesById(id);
    const depthMatch = 1.5 - Math.abs(species.depth - depthFrac);
    const rarityLift = Math.pow(state.bait.lure, species.rarity - 1);
    const dawnLift = (state.phase.id === 'dawn' || state.phase.id === 'dusk')
      ? 1 + (species.rarity - 1) * 0.22 : 1;
    return [species, weight * depthMatch * rarityLift * dawnLift];
  });
  const species = rng.weighted(pairs);
  const kg = Math.round((species.minKg
    + Math.pow(rng.next(), 1.6) * (species.maxKg - species.minKg)) * 10) / 10;
  return {
    species, kg,
    value: Math.max(2, Math.round(kg * species.value)),
    len: 52 + Math.min(120, kg * 17) + species.rarity * 4,
  };
}

// ---------- bite and fight ----------
function startBite() {
  state.mode = 'bite';
  biteTimer = 1.05 - pendingFish.species.rarity * 0.05;
  state.bobber.dip = 1;
  splash(state.bobber.x, VIEW.waterY, 10);
  sfx.bite();
  setHint('NOW! Tap Space or click to set the hook!');
}

function missBite(reason) {
  state.ambient[0].interested = false;
  state.bobber.visible = false;
  state.bobber.dip = 0;
  pendingFish = null;
  sfx.escape();
  addLog(`${fmtClock(state.clock)} — ${reason}`);
  setHint(reason === 'Too soon — you scared it off.'
    ? 'Too soon! Let it take the bait, then strike.'
    : 'It spat the hook. Cast again.');
  endOfCast();
}

function hookFish() {
  const dist = Math.min(14, Math.max(4.5, (state.bobber.x - 270) / 46));
  state.hooked = {
    ...pendingFish,
    x: state.bobber.x, y: state.bobber.hookY + 14,
    facing: 1, tilt: 0, dist,
  };
  fight = { strain: 0, slack: 0, surgeTimer: rng.range(1.6, 2.8), stamina: 1 };
  state.tension = 0.34;
  state.mode = 'fight';
  state.ambient[0].interested = false;
  splash(state.bobber.x, VIEW.waterY, 22);
  sfx.splash();
  setHint('Fish on! Hold to reel — ease off when the line screams red.');
}

function updateFight(dt, t) {
  const h = state.hooked;
  const pull = h.species.pull * (0.55 + fight.stamina * 0.45);
  fight.surgeTimer -= dt;
  if (fight.surgeTimer <= 0) {
    state.surge = rng.range(0.7, 1.1);
    fight.surgeTimer = rng.range(2.0, 3.6);
    splash(h.x, Math.min(h.y, VIEW.waterY + 8), 12);
  }
  if (state.surge > 0) state.surge -= dt;

  if (holding) {
    h.dist -= Math.max(1.1, 3.4 - pull * 0.7) * dt;
    state.tension += (0.24 + pull * 0.16 + (state.surge > 0 ? 0.3 : 0)) * dt;
    if (rng.chance(dt * 9)) sfx.reelClick();
  } else {
    h.dist += (0.25 + pull * 0.4 + (state.surge > 0 ? 1.3 : 0)) * dt;
    state.tension -= 0.62 * dt;
  }
  state.tension = Math.max(0, Math.min(1.12, state.tension));

  // Keeping the line in the green tires the fish out.
  if (state.tension > 0.16 && state.tension < 0.82) {
    fight.stamina = Math.max(0.15, fight.stamina - dt * 0.09);
  }

  const strainLimit = owned.has('line') ? 1.06 : 0.98;
  fight.strain = state.tension > strainLimit ? fight.strain + dt : Math.max(0, fight.strain - dt * 2);
  fight.slack = state.tension < 0.05 ? fight.slack + dt : 0;

  h.x = 300 + h.dist * 37;
  const depthY = VIEW.waterY + 40 + h.species.depth * 150;
  h.y += ((h.dist < 2.2 ? VIEW.waterY + 26 : depthY) - h.y) * Math.min(1, dt * 1.8);
  h.y += Math.sin(t * 6.5) * 26 * dt * (state.surge > 0 ? 2 : 1);
  h.facing = holding ? -1 : 1;
  h.tilt = Math.sin(t * 5) * 0.14;
  if (rng.chance(dt * 6)) bubbles(h.x - h.len * 0.4, h.y, 2);
  if (h.y < VIEW.waterY + 44 && rng.chance(dt * 8)) splash(h.x, VIEW.waterY + 2, 6);

  if (fight.strain > (owned.has('line') ? 0.85 : 0.5)) return loseFish('snap');
  if (fight.slack > 1.7) return loseFish('slack');
  if (h.dist > 19) return loseFish('ran');
  if (h.dist <= 0.35) return landFish();
}

function loseFish(how) {
  const name = state.hooked.species.name;
  state.hooked = null;
  state.bobber.visible = false;
  state.tension = 0;
  state.surge = 0;
  pendingFish = null;
  if (how === 'snap') {
    sfx.snap();
    addLog(`${fmtClock(state.clock)} — line snapped on a ${name}!`);
    setHint('Snap! The line gave. Ease off before it screams.');
  } else if (how === 'slack') {
    sfx.escape();
    addLog(`${fmtClock(state.clock)} — the ${name} shook the slack line free.`);
    setHint('Too much slack — it shook free. Keep gentle pressure.');
  } else {
    sfx.escape();
    addLog(`${fmtClock(state.clock)} — the ${name} ran to the deep and won.`);
    setHint('It ran you out of line. Reel in the quiet moments.');
  }
  endOfCast();
}

function landFish() {
  const h = state.hooked;
  splash(330, VIEW.waterY, 30);
  sfx.splash();
  sfx.catchJingle(h.species.rarity);
  recordCatch(h.species, h.kg, h.value);
  state.hooked = null;
  state.bobber.visible = false;
  state.tension = 0;
  state.surge = 0;
  pendingFish = null;
  showCatchCard(h);
  state.mode = 'caught';
  caughtTimer = 2.8;
  setHint(`${h.species.name} in the creel! Sell at the stall, or cast again.`);
  renderPanels();
}

function recordCatch(species, kg, value) {
  creel.push({ species, kg, value });
  state.creelCount = creel.length;
  caughtToday += 1;
  speciesSeen.add(species.id);
  addLog(`${fmtClock(state.clock)} — ${species.name} ${kg.toFixed(1)} kg · ◉${value}`);
}

function showCatchCard(fish) {
  const card = $('catch-card');
  const art = $('catch-art').getContext('2d');
  art.clearRect(0, 0, 300, 110);
  drawFish(art, fish.species, 152, 56, Math.min(185, fish.len * 1.3), 1, 1.2, { swimSpeed: 3 });
  $('catch-name').textContent = fish.species.name;
  $('catch-detail').innerHTML =
    `<span class="stars">${rarityStars(fish.species.rarity)}</span> ` +
    `${fish.kg.toFixed(1)} kg · worth ◉${fish.value} at the stall`;
  card.hidden = false;
}

function endOfCast() {
  renderPanels();
  if (state.clock >= DAY_END) return endDay();
  state.mode = 'aim';
}

function endDay() {
  state.mode = 'dayend';
  const worth = coins + creelValue();
  const verdict = worth >= DAY_GOAL_COINS
    ? 'The stall keeper nods: a day worth writing down.'
    : 'A quiet day. The lake keeps its secrets — mostly.';
  showBanner(
    `Day ${day} — last light`,
    `${caughtToday} fish caught in ${castsToday} casts. Purse ◉${coins}, ` +
    `creel worth ◉${creelValue()} — ${worth >= DAY_GOAL_COINS ? 'goal met' : `goal was ◉${DAY_GOAL_COINS}`}. ` +
    `${verdict} Species in the ledger so far: ${speciesSeen.size} of ${SPECIES.length}.`,
    'Sleep, then fish again',
  );
  setHint('Sell the creel before you sleep, if you like.');
}

function newDay() {
  day += 1;
  state.clock = DAY_START;
  state.phase = PHASES[0];
  castsToday = 0;
  caughtToday = 0;
  earnedToday = 0;
  hideBanner();
  state.mode = 'aim';
  stockAmbient();
  addLog(`— Day ${day}, first light —`);
  setHint('A new dawn. Hold Space or the mouse to charge your cast.');
  renderPanels();
}

// ---------- shop and panels ----------
function selectSpot(index) {
  if (state.mode === 'fight' || state.mode === 'waiting' || state.mode === 'bite') return;
  spotIdx = index;
  stockAmbient();
  sfx.uiClick();
  setHint(`${spot().name}: ${spot().blurb}`);
  renderPanels();
}

function selectBait(index) {
  baitIdx = index;
  state.bait = BAITS[baitIdx];
  sfx.uiClick();
  renderPanels();
}

function sellCreel() {
  if (creel.length === 0) return;
  const amount = creelValue();
  coins += amount;
  earnedToday += amount;
  addLog(`${fmtClock(state.clock)} — sold ${creel.length} fish for ◉${amount}`);
  creel = [];
  state.creelCount = 0;
  sfx.coin();
  setHint(`Sold for ◉${amount}. Purse now ◉${coins}.`);
  renderPanels();
}

function buyBait(bait) {
  const pack = bait.id === 'worm' ? 5 : bait.id === 'cricket' ? 3 : 2;
  const price = bait.price * pack;
  if (coins < price) { setHint(`Not enough coin — a pack of ${bait.name} is ◉${price}.`); return; }
  coins -= price;
  baitStock[bait.id] += pack;
  sfx.coin();
  setHint(`Bought ${pack} × ${bait.name}.`);
  renderPanels();
}

function buyUpgrade(upgrade) {
  if (owned.has(upgrade.id) || coins < upgrade.price) return;
  coins -= upgrade.price;
  owned.add(upgrade.id);
  sfx.coin();
  addLog(`${fmtClock(state.clock)} — bought the ${upgrade.name}`);
  setHint(`${upgrade.name} is yours. ${upgrade.blurb}`);
  renderPanels();
}

function choiceButton(html, selected, onClick, disabled = false) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'choice' + (selected ? ' selected' : '');
  btn.innerHTML = html;
  btn.disabled = disabled;
  btn.addEventListener('click', () => { unlockAudio(); onClick(); });
  return btn;
}

function renderPanels() {
  $('clock-time').textContent = fmtClock(state.clock);
  $('clock-phase').textContent = `${state.phase.name} · day ${day}`;
  $('clock-fill').style.width = `${((state.clock - DAY_START) / (DAY_END - DAY_START)) * 100}%`;
  $('coins').textContent = `◉ ${coins}`;
  $('goal').textContent = `goal ◉${DAY_GOAL_COINS} · creel ◉${creelValue()}`;

  const spotList = $('spot-list');
  spotList.replaceChildren(...SPOTS.map((s, i) => choiceButton(
    `<b>${s.short}</b> <span class="key">${s.key}</span>`,
    i === spotIdx, () => selectSpot(i))));
  $('spot-blurb').textContent = `${spot().name} — ${spot().blurb}`;

  const baitList = $('bait-list');
  baitList.replaceChildren(...BAITS.map((b, i) => choiceButton(
    `<b>${b.short}</b> ×${baitStock[b.id]} <span class="key">${b.key}</span>`,
    i === baitIdx, () => selectBait(i))));
  $('bait-blurb').textContent = `${state.bait.name} — ${state.bait.blurb}`;

  $('creel-total').textContent = creel.length ? `${creel.length} fish · ◉${creelValue()}` : '';
  const creelList = $('creel-list');
  creelList.replaceChildren(...(creel.length
    ? creel.map((f) => {
        const li = document.createElement('li');
        li.innerHTML = `<span>${f.species.name} <span class="stars">${rarityStars(f.species.rarity)}</span></span>` +
          `<span>${f.kg.toFixed(1)} kg · ◉${f.value}</span>`;
        return li;
      })
    : [Object.assign(document.createElement('li'), { className: 'empty', textContent: 'Empty — the lake is waiting.' })]));
  $('sell-btn').disabled = creel.length === 0;
  $('sell-btn').textContent = creel.length
    ? `Sell the creel for ◉${creelValue()} (S)` : 'Sell the creel (S)';

  const shop = $('shop-list');
  const shopButtons = BAITS.map((b) => {
    const pack = b.id === 'worm' ? 5 : b.id === 'cricket' ? 3 : 2;
    return choiceButton(
      `${b.short} ×${pack} — ◉${b.price * pack}`,
      false, () => buyBait(b), coins < b.price * pack);
  });
  for (const u of UPGRADES) {
    shopButtons.push(choiceButton(
      owned.has(u.id) ? `<b>${u.name}</b> — yours` : `<b>${u.name}</b> — ◉${u.price}<small>${u.blurb}</small>`,
      owned.has(u.id), () => buyUpgrade(u), owned.has(u.id) || coins < u.price));
  }
  shop.replaceChildren(...shopButtons);

  const logList = $('log-list');
  logList.replaceChildren(...(log.length
    ? log.slice(0, 5).map((entry) => Object.assign(document.createElement('li'), { textContent: entry }))
    : [Object.assign(document.createElement('li'), { className: 'empty', textContent: 'Nothing written yet.' })]));
  $('log-summary').textContent =
    `Today: ${caughtToday} caught · ${castsToday} casts · ◉${earnedToday} earned · ` +
    `${speciesSeen.size}/${SPECIES.length} species known`;
}

// ---------- banner ----------
function showBanner(title, text, button) {
  $('banner-title').textContent = title;
  $('banner-text').textContent = text;
  $('banner-btn').textContent = button;
  $('banner').hidden = false;
}
function hideBanner() { $('banner').hidden = true; }

$('banner-btn').addEventListener('click', () => {
  unlockAudio();
  if (state.mode === 'title') {
    hideBanner();
    state.mode = 'aim';
    setHint('Hold Space or the mouse to charge — release to cast into deep water.');
  } else if (state.mode === 'dayend') {
    newDay();
  }
});
$('sell-btn').addEventListener('click', () => { unlockAudio(); sellCreel(); });
$('mute-btn').addEventListener('click', () => toggleMute());

function toggleMute() {
  unlockAudio();
  $('mute-btn').textContent = setMuted(!isMuted()) ? 'Sound off' : 'Sound on';
}

// ---------- input verbs ----------
attachInput(canvas, {
  onPress() {
    unlockAudio();
    holding = true;
    if (state.mode === 'title' || state.mode === 'dayend') return;
    if (state.mode === 'aim') beginCharge();
    else if (state.mode === 'waiting') missBite('Too soon — you scared it off.');
    else if (state.mode === 'bite') hookFish();
    else if (state.mode === 'caught') {
      $('catch-card').hidden = true;
      endOfCast();
      if (state.mode === 'aim') beginCharge();
    }
  },
  onRelease() {
    holding = false;
    if (state.mode === 'charging') releaseCast();
  },
  onAim(x, y) {
    if (state.mode !== 'aim' && state.mode !== 'charging') return;
    const angle = Math.atan2(y - DOCK.handY, Math.max(60, x - DOCK.handX));
    state.aimAngle = Math.max(-1.0, Math.min(-0.22, angle));
    if (state.mode === 'charging') computeCastArc();
  },
  onSpot: (i) => { unlockAudio(); selectSpot(i); },
  onBait: (key) => { unlockAudio(); selectBait(BAITS.findIndex((b) => b.key === key.toUpperCase())); },
  onSell: () => { unlockAudio(); sellCreel(); },
  onMute: () => toggleMute(),
  onRestart: () => { if (state.mode === 'aim' || state.mode === 'dayend') newDay(); },
  onToggleLog: () => { $('log-panel').scrollIntoView({ behavior: 'smooth' }); },
});

// ---------- update loop ----------
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const t = now / 1000;
  update(dt, t);
  drawScene(ctx, state, t);
  requestAnimationFrame(frame);
}

function update(dt, t) {
  updateAmbient(dt, t);
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.color.includes('220,242') ? -30 : 520) * dt;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
  if (shotHold) return;

  if (state.mode === 'charging') {
    state.power += state.powerDir * dt * 0.85;
    if (state.power >= 1) { state.power = 1; state.powerDir = -1; }
    if (state.power <= 0.04) { state.power = 0.04; state.powerDir = 1; }
    computeCastArc();
  } else if (state.mode === 'flying' && projectile) {
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
    projectile.vy += 880 * dt;
    state.bobber.x = projectile.x;
    state.bobber.y = projectile.y;
    state.bobber.visible = true;
    if (projectile.y >= VIEW.waterY && projectile.vy > 0) {
      const x = Math.min(projectile.x, VIEW.width - 24);
      projectile = null;
      landCast(x);
    }
  } else if (state.mode === 'waiting') {
    waitTimer -= dt;
    state.bobber.dip = Math.max(0, state.bobber.dip - dt * 2.2);
    if (nibbleAt.length && waitTimer <= nibbleAt[0]) {
      nibbleAt.shift();
      state.bobber.dip = 0.55;
      sfx.nibble();
      splash(state.bobber.x, VIEW.waterY, 4);
      setHint('A nibble… not yet. Wait for the plunge and the !');
    }
    if (waitTimer <= 0) startBite();
  } else if (state.mode === 'bite') {
    biteTimer -= dt;
    if (biteTimer <= 0) missBite('It spat the hook and was gone.');
  } else if (state.mode === 'fight') {
    updateFight(dt, t);
  } else if (state.mode === 'caught') {
    caughtTimer -= dt;
    if (caughtTimer <= 0) {
      $('catch-card').hidden = true;
      endOfCast();
      if (state.mode === 'aim') setHint('Hold Space or the mouse to cast again.');
    }
  }
}

// ---------- screenshot staging (?shot=…) ----------
// Each shot stages the game's own real state — catches recorded through
// recordCatch, a fish hooked through hookFish — then holds the moment.
function stageShot(name) {
  hideBanner();
  shotHold = true;
  const seedCatch = (id, kg, atClock) => {
    const species = speciesById(id);
    state.clock = atClock;
    recordCatch(species, kg, Math.max(2, Math.round(kg * species.value)));
  };
  if (name === 'cover') {
    spotIdx = 2; selectBait(2); baitStock.spoon = 3;
    coins = 86; owned.add('line');
    seedCatch('dawnperch', 1.1, 6.4);
    seedCatch('velvettrout', 1.8, 9.2);
    seedCatch('lanternkoi', 2.4, 13.7);
    state.clock = 17.55; state.phase = phaseFor(state.clock);
    castsToday = 9;
    stockAmbient();
    state.bobber.x = 712; state.bobber.visible = true;
    state.bobber.hookY = VIEW.waterY + 150;
    pendingFish = { species: speciesById('aurorapike'), kg: 4.8, value: 264, len: 138 };
    hookFish();
    state.hooked.dist = 7.4;
    state.hooked.x = 300 + 7.4 * 37;
    state.hooked.y = VIEW.waterY + 96;
    state.tension = 0.62;
    state.surge = 0.8;
    setHint('Fish on! Hold to reel — ease off when the line screams red.');
  } else if (name === 'cast') {
    spotIdx = 1; selectBait(1);
    seedCatch('dawnperch', 0.9, 6.1);
    state.clock = 7.4; state.phase = phaseFor(state.clock);
    castsToday = 3;
    stockAmbient();
    state.mode = 'charging';
    state.aimAngle = -0.66;
    state.power = 0.74;
    computeCastArc();
    setHint('Release to throw — farther reaches deeper fish.');
  } else if (name === 'bite') {
    spotIdx = 0; selectBait(1);
    seedCatch('reedling', 0.4, 5.9);
    seedCatch('dawnperch', 1.2, 6.8);
    state.clock = 6.9; state.phase = phaseFor(state.clock);
    castsToday = 5;
    stockAmbient();
    state.bobber.x = 648; state.bobber.visible = true;
    state.bobber.hookY = VIEW.waterY + 92;
    pendingFish = { species: speciesById('lanternkoi'), kg: 2.6, value: 125, len: 104 };
    state.ambient[0].species = pendingFish.species;
    state.ambient[0].len = pendingFish.len;
    state.ambient[0].x = 612; state.ambient[0].y = VIEW.waterY + 108;
    state.ambient[0].interested = true;
    startBite();
  } else if (name === 'ledger') {
    spotIdx = 2; selectBait(2); baitStock.spoon = 2; baitStock.cricket = 4;
    coins = 132; owned.add('rod');
    seedCatch('coppercarp', 2.9, 8.3);
    seedCatch('mist-eel', 2.1, 11.6);
    seedCatch('aurorapike', 3.7, 15.2);
    seedCatch('oldmirror', 6.4, 18.4);
    state.clock = 18.65; state.phase = phaseFor(state.clock);
    castsToday = 14;
    stockAmbient();
    state.mode = 'aim';
    showCatchCard({ species: speciesById('oldmirror'), kg: 6.4, value: 768, len: 150 });
    setHint('The Old Mirror, at last light. Sell the creel before dark.');
  }
  renderPanels();
}

// ---------- boot ----------
stockAmbient();
renderPanels();
if (shotMode) {
  stageShot(shotMode);
} else {
  showBanner(
    'First Light Ledger',
    'One lake, one day, eight kinds of fish. Cast far for deep water, ' +
    'read the bobber, and mind the line: too slack and it shakes free, ' +
    'too tight and it snaps. Fill the creel, sell at the stall, and ' +
    'write a day worth ◉220 before last light.',
    'Cast off at dawn',
  );
}
requestAnimationFrame(frame);

// A small read-only window for play-testing: what mode, what is on the line.
window.__ledger = {
  snapshot: () => ({
    mode: state.mode,
    clock: fmtClock(state.clock),
    phase: state.phase.id,
    coins,
    creel: creel.map((f) => f.species.id),
    creelValue: creelValue(),
    tension: Math.round(state.tension * 100) / 100,
    hooked: state.hooked ? state.hooked.species.id : null,
    dist: state.hooked ? Math.round(state.hooked.dist * 10) / 10 : null,
    bobberX: Math.round(state.bobber.x),
    power: Math.round(state.power * 100) / 100,
    log: [...log],
  }),
};
