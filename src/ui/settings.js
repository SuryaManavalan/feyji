// Player settings (the options menu): what each one is, its range, and how it's applied. Kept in localStorage.
// apply(game, values) pushes them into the systems that read them (look sensitivity, camera fov, the local
// player's stance modes, HUD and camera-feel switches). New settings are new entries here.
import { LOOK } from '../input/bindings.js';
import { applyQuality } from '../render/quality.js';

const KEY = 'feyji-settings';

export const SETTINGS = [
  { id: 'graphics', label: 'Graphics', type: 'choice', options: [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], value: 'medium',
    apply: (g, v) => applyQuality(g, v) },
  { id: 'sharp', label: 'Keep it smooth (less sharp when needed)', type: 'toggle', value: true, apply: (g, v) => { g.settings.sharp = v; } },
  { id: 'sens', label: 'Mouse sensitivity', type: 'range', min: 0.02, max: 0.3, step: 0.005, value: LOOK.mouseSens,
    apply: (g, v) => { LOOK.mouseSens = v; LOOK.mouseSensY = v; } },
  { id: 'aimSens', label: 'Aiming sensitivity', type: 'range', min: 0.2, max: 1, step: 0.05, value: LOOK.aimSensMul, fmt: (v) => `${Math.round(v * 100)}%`,
    apply: (g, v) => { LOOK.aimSensMul = v; } },
  { id: 'invertY', label: 'Invert look', type: 'toggle', value: LOOK.invertY, apply: (g, v) => { LOOK.invertY = v; } },
  { id: 'fov', label: 'Field of view', type: 'range', min: 60, max: 100, step: 1, value: 80, fmt: (v) => `${v}°`,
    apply: (g, v) => { const c = g.services.camera; if (c) c.cfg = { ...c.cfg, hfov: v }; } },
  { id: 'sprint', label: 'Sprint', type: 'choice', options: [['toggle', 'Toggle'], ['hold', 'Hold']], value: 'toggle',
    apply: (g, v) => localTuning(g, { sprintMode: v }) },
  { id: 'crouch', label: 'Crouch', type: 'choice', options: [['toggle', 'Toggle'], ['hold', 'Hold']], value: 'toggle',
    apply: (g, v) => localTuning(g, { crouchMode: v }) },
  { id: 'numbers', label: 'Damage numbers', type: 'toggle', value: true, apply: (g, v) => { g.settings.numbers = v; } },
  { id: 'volume', label: 'Sound volume', type: 'range', min: 0, max: 1, step: 0.05, value: 0.5, fmt: (v) => `${Math.round(v * 100)}%`,
    apply: (g, v) => g.services.sfx?.setVolume(v) },
  { id: 'music', label: 'Music volume', type: 'range', min: 0, max: 1, step: 0.05, value: 0.5, fmt: (v) => `${Math.round(v * 100)}%`,
    apply: (g, v) => g.services.sfx?.setMusic(v) },
  { id: 'ambience', label: 'Ambience volume', type: 'range', min: 0, max: 1, step: 0.05, value: 0.5, fmt: (v) => `${Math.round(v * 100)}%`,
    apply: (g, v) => g.services.sfx?.setAmbience(v) },
  { id: 'voice', label: 'Voice volume', type: 'range', min: 0, max: 1, step: 0.05, value: 0.7, fmt: (v) => `${Math.round(v * 100)}%`,
    apply: (g, v) => g.services.sfx?.setVoice(v) },
  { id: 'visions', label: 'Visions (patterns, slow flashes)', type: 'choice', options: [['full', 'Full'], ['soft', 'Soft'], ['off', 'Off']], value: 'full', apply: (g, v) => { g.settings.visions = v; } },
  { id: 'shake', label: 'Camera shake', type: 'toggle', value: true, apply: (g, v) => { g.settings.shake = v; } },
];

// the local player's own copy of its tuning (tuning objects can be shared between characters)
function localTuning(game, patch) {
  const r = game.world.first('localPlayer', 'mover');
  if (r) r[1].tuning = { ...r[1].tuning, ...patch };
}

export function load() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* fresh */ }
  return Object.fromEntries(SETTINGS.map((s) => [s.id, saved[s.id] ?? s.value]));
}
export function save(values) { try { localStorage.setItem(KEY, JSON.stringify(values)); } catch { /* private mode */ } }
export function apply(game, values) {
  game.settings ??= {};
  for (const s of SETTINGS) s.apply(game, values[s.id]);
}
