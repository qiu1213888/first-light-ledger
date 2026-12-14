// config.js — the lake's cast of characters: species, spots, baits, gear.
// Everything the balance of First Light Ledger hangs on lives in this file,
// so the scene and the rules can stay about drawing and timing.

export const VIEW = { width: 920, height: 640, waterY: 356 };

// Eight original species. `depth` is where they cruise (0 surface, 1 bottom),
// `pull` is how hard they fight, `value` is coins per kilogram at the stall.
export const SPECIES = [
  { id: 'reedling', name: 'Reedling', rarity: 1, minKg: 0.1, maxKg: 0.5, value: 9,
    depth: 0.25, pull: 0.35, body: '#9fc46a', belly: '#e8f0c8', fin: '#6f9a44', pattern: 'stripes' },
  { id: 'dawnperch', name: 'Dawn Perch', rarity: 1, minKg: 0.3, maxKg: 1.4, value: 14,
    depth: 0.4, pull: 0.55, body: '#e8973f', belly: '#f7ddae', fin: '#b85f2a', pattern: 'bars' },
  { id: 'coppercarp', name: 'Copper Carp', rarity: 2, minKg: 0.8, maxKg: 3.6, value: 16,
    depth: 0.75, pull: 0.8, body: '#b06a35', belly: '#e9c493', fin: '#7d4520', pattern: 'scales' },
  { id: 'velvettrout', name: 'Velvet Trout', rarity: 2, minKg: 0.5, maxKg: 2.2, value: 26,
    depth: 0.5, pull: 0.95, body: '#5d7f9e', belly: '#dfe9ef', fin: '#3c5a78', pattern: 'spots' },
  { id: 'mist-eel', name: 'Mist Eel', rarity: 3, minKg: 0.6, maxKg: 2.8, value: 34,
    depth: 0.9, pull: 1.05, body: '#4c5e63', belly: '#aebfc0', fin: '#314247', pattern: 'eel' },
  { id: 'lanternkoi', name: 'Lantern Koi', rarity: 3, minKg: 0.9, maxKg: 3.2, value: 48,
    depth: 0.35, pull: 0.9, body: '#f2ede2', belly: '#ffffff', fin: '#e2603c', pattern: 'koi' },
  { id: 'aurorapike', name: 'Aurora Pike', rarity: 4, minKg: 1.6, maxKg: 6.5, value: 55,
    depth: 0.6, pull: 1.45, body: '#2e7d6b', belly: '#cfe8d8', fin: '#1c5749', pattern: 'pike' },
  { id: 'oldmirror', name: 'The Old Mirror', rarity: 5, minKg: 4.0, maxKg: 9.5, value: 120,
    depth: 0.8, pull: 1.8, body: '#8d9bb5', belly: '#eef2f8', fin: '#5a6a88', pattern: 'mirror' },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);

// Three places to stand. `weights` tilt which species bite there; `far`
// stretches the cast; the deep channel is where the heavy fish live.
export const SPOTS = [
  { id: 'reeds', name: 'Reed Shallows', short: 'Reeds', key: '1', far: 0.82,
    blurb: 'Warm shallows. Small fish, quick bites.',
    weights: { reedling: 10, dawnperch: 8, lanternkoi: 3, coppercarp: 2, velvettrout: 1 } },
  { id: 'jetty', name: 'Stone Jetty', short: 'Jetty', key: '2', far: 1.0,
    blurb: 'The old jetty. A fair mix of everything.',
    weights: { dawnperch: 7, coppercarp: 6, velvettrout: 5, reedling: 3, lanternkoi: 2, 'mist-eel': 2 } },
  { id: 'channel', name: 'Deep Channel', short: 'Channel', key: '3', far: 1.14,
    blurb: 'Cold deep water. Slow bites, heavy fish.',
    weights: { coppercarp: 5, velvettrout: 4, 'mist-eel': 5, aurorapike: 3, oldmirror: 1, dawnperch: 2 } },
];

// Baits are spent one per cast. `lure` bends the species table toward rarity,
// `patience` shortens the wait for a bite.
export const BAITS = [
  { id: 'worm', name: 'Garden Worm', short: 'Worm', key: 'Q', price: 2, lure: 1.0, patience: 1.0,
    blurb: 'Honest and cheap. Everything eats it.' },
  { id: 'cricket', name: 'Dusk Cricket', short: 'Cricket', key: 'W', price: 6, lure: 1.5, patience: 0.8,
    blurb: 'Sings on the hook. Trout and koi notice.' },
  { id: 'spoon', name: 'Silver Spoon', short: 'Spoon', key: 'E', price: 14, lure: 2.4, patience: 0.65,
    blurb: 'A flashing lure for pike — and legends.' },
];

// The day runs 05:30 to 19:30. Each cast moves the clock; the light (and the
// biting mood of each species) follows the phase.
export const PHASES = [
  { id: 'dawn', name: 'First light', until: 8.0, sky: ['#2e3a5c', '#c96f4a', '#f2b879'], sun: 0.12, bite: 1.25 },
  { id: 'morning', name: 'Morning', until: 11.5, sky: ['#5f87b8', '#a8c8dd', '#e8e3c8'], sun: 0.45, bite: 1.0 },
  { id: 'midday', name: 'Midday', until: 15.5, sky: ['#4a7fb5', '#9fc6e0', '#eef0d8'], sun: 0.85, bite: 0.7 },
  { id: 'golden', name: 'Golden hour', until: 18.0, sky: ['#54608e', '#d98a52', '#f7c873'], sun: 0.3, bite: 1.15 },
  { id: 'dusk', name: 'Last light', until: 19.5, sky: ['#232946', '#8a4f63', '#e08a5a'], sun: 0.05, bite: 1.35 },
];

export const DAY_START = 5.5;
export const DAY_END = 19.5;
export const CAST_MINUTES = 42; // clock cost of one cast, bite or not
export const DAY_GOAL_COINS = 220; // what the stall keeper calls a good day

export const UPGRADES = [
  { id: 'rod', name: 'Longer Rod', price: 60, blurb: 'Casts land farther.' },
  { id: 'line', name: 'Braided Line', price: 55, blurb: 'Forgives a heavy hand.' },
  { id: 'creel', name: 'Wicker Creel', price: 45, blurb: '+25% at the stall.' },
];

export const rarityStars = (rarity) => '★'.repeat(rarity) + '☆'.repeat(5 - rarity);
