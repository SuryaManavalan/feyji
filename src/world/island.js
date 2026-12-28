// Builds an island level: light, terrain and water, then what stands on it. Which island: world/levels/ (island(id) -> a module
// for game.use); their parts are in world/island/; models come from the
// environment kits (tools/README.md, "Environment kits").
import * as THREE from 'three';
import { HeightfieldCollider, BoxCollider } from '../physics/index.js';
import { Scenery, WindSystem } from './Scenery.js';
import { SEA } from './island/terrain.js';
import { landing, SHIP } from './island/landing.js';
import { biomeKits } from './island/biomes.js';
import { LEVELS } from './levels/index.js';
import { atmosphere, SWAP } from './atmosphere.js';

// warm low sun, cool sky fill, a rim light: [colour, (ground colour,) strength]; from: toward the sun
const LIGHT = { sky: ['#ffe2bd', '#4d4a34', 1.25], sun: ['#ffc98f', 3.3], rim: ['#9fc0ff', 1.1], from: [-22, 34, -20] };
export const KITS = ['rocks', 'ruins', 'trees', 'plants', 'mushrooms', 'camp', 'cannibal_camp', SHIP.model.split('/')[0]];   // only the ship that lies at the landing

// lights [hemisphere, sun, rim] from one set of values to another; aim(late): the light comes from somewhere else in the dawn, so it goes out
// for a moment at SWAP (as the moon sets: atmosphere.js) and comes back from there
function turn(lights, from, to, aim, also) {
  const C = (L) => L.map((v) => v.slice(0, -1).map((c) => new THREE.Color(c))), A = C(from), B = C(to), S = THREE.MathUtils.smoothstep; let late = false;
  return (k) => {
    lights.forEach((l, i) => { l.color.lerpColors(A[i][0], B[i][0], k); if (l.groundColor) l.groundColor.lerpColors(A[i][1], B[i][1], k); l.intensity = THREE.MathUtils.lerp(from[i].at(-1), to[i].at(-1), k); });
    if (aim) { const now = k >= SWAP, l = lights[1]; l.color.copy(now ? B[1][0] : A[1][0]); l.intensity = now ? to[1].at(-1) * S(k, SWAP, 1) : from[1].at(-1) * (1 - S(k, 0, SWAP)); if (now !== late) aim(late = now); }
    also(k);
  };
}

export const island = (id = 'island') => async (game) => {
  const L = LEVELS[id] ?? LEVELS.island, { groundHeight, terrainMesh, surfaceAt, inland } = L.land, light = { ...LIGHT, ...L.light };
  const { scene } = game.service('renderer');
  const physics = game.service('physics');

  const hemi = new THREE.HemisphereLight(...light.sky); scene.add(hemi);
  const sun = new THREE.DirectionalLight(...light.sun);
  const SUN_OFFSET = new THREE.Vector3(...light.from);
  sun.position.copy(SUN_OFFSET);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(...light.rim);
  rim.position.set(...(light.rimFrom ?? [4, 3, 6]));
  scene.add(rim);

  // where the light comes from, and the axes of its shadow map
  const right = new THREE.Vector3(), up = new THREE.Vector3();
  const aim = (from) => { const dir = SUN_OFFSET.set(...from).clone().normalize(); right.crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(); up.crossVectors(dir, right); };
  aim(light.from);

  // terrain and sea
  physics.add(new HeightfieldCollider(groundHeight));
  scene.add(terrainMesh());
  const air = atmosphere(game, { sun: SUN_OFFSET, sea: SEA, ground: groundHeight, look: L.look, dawn: L.dawn?.look, dawnSun: L.dawn?.light.from && new THREE.Vector3(...L.dawn.light.from), dry: SHIP.waterline ? [{ x: SHIP.x, z: SHIP.z, yaw: SHIP.yaw, ...SHIP.waterline }] : [] });   // sky, sea, haze, air (world/atmosphere.js)

  // set(k): from the island's own light (0) to its dawn (1)
  if (L.dawn) game.provide('daylight', { hemi, sun, rim, fog: air.fog, shared: air.shared, dawn: L.dawn, set: turn([hemi, sun, rim], [light.sky, light.sun, light.rim], ['sky', 'sun', 'rim'].map((k, i) => L.dawn.light[k] ?? [light.sky, light.sun, light.rim][i]), L.dawn.light.from && ((late) => aim(late ? L.dawn.light.from : light.from)), air.set) });

  // everything that stands on it
  const S = await new Scenery(groundHeight).load(...KITS, ...biomeKits(L.land.spec.biome), ...(L.kits ?? []));
  const { core, ...marks } = L.compose(S);
  landing(S);
  S.build(scene, physics);
  air.shafts(S.placements().filter((t) => /^(trees|flora_\w+)\//.test(t.id) && t.reach > 3.5).map((t) => ({ p: t.p, reach: Math.min(t.reach, 9) })));       // light past their crowns
  game.provide('scenery', S);
  game.provide('land', { surface: surfaceAt, inland });   // what is underfoot, how far the beach is (audio)
  game.provide('water', { level: SEA });          // NPCs keep out of the sea (ai/steer.js)

  // the temple terrace's earth core, under the paving (a fine grid: it is ground, and is bent with it: render/dread/morph.js)
  const box = new THREE.Mesh(new THREE.BoxGeometry(...core.half.map((h) => h * 2), Math.ceil(core.half[0] * 4), 1, Math.ceil(core.half[2] * 4)), new THREE.MeshStandardMaterial({ color: '#5b4a33', roughness: 1 }));
  box.position.set(core.at[0], core.y, core.at[1]); box.rotation.y = (core.yaw ?? 0) * Math.PI / 180;
  box.receiveShadow = true;
  scene.add(box);
  physics.add(new BoxCollider(box.position, new THREE.Vector3(...core.half), box.quaternion.clone()));
  game.provide('level', { id, paths: L.land.spec?.paths, ...marks });            // named places and placements the island's story needs (gameplay/systems/QuestSystem.js)

  game.addSystem(new WindSystem());
  // the shadow camera follows the local player, snapped to whole texels so shadow edges don't crawl
  game.addSystem({
    phase: 'camera',
    update(g) {
      const local = g.world.first('localPlayer', 'model');
      if (!local) return;
      const texel = 48 / sun.shadow.mapSize.x;                       // the quality setting may change the map size
      const p = local[2].root.position, a = p.dot(right), b = p.dot(up);
      sun.target.position.copy(p).addScaledVector(right, Math.round(a / texel) * texel - a).addScaledVector(up, Math.round(b / texel) * texel - b);
      sun.position.copy(sun.target.position).add(SUN_OFFSET);
    },
  });
  const [sx, sz] = L.spawn ?? [0, 0];
  return { spawn: new THREE.Vector3(sx, groundHeight(sx, sz), sz) };
};
export default island();
