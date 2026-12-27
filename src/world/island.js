// The main test level: a Southeast Asian jungle island, early first millennium CE. A clearing (spawn) with paths to
// a ruined temple, an islander camp, a masonry yard (the movement test course) and the beach where the hero's ship lies, forest in between.
// This file sets up light, terrain and water and composes the parts in world/island/; models come from the
// environment kits (tools/README.md, "Environment kits").
import * as THREE from 'three';
import { HeightfieldCollider, BoxCollider } from '../physics/index.js';
import { Scenery, WindSystem } from './Scenery.js';
import { groundHeight, terrainMesh, surfaceAt, inland, SEA } from './island/terrain.js';
import { temple } from './island/temple.js';
import { yard } from './island/yard.js';
import { camp } from './island/camp.js';
import { jungle } from './island/jungle.js';
import { landing, SHIP } from './island/landing.js';
import { atmosphere } from './atmosphere.js';

export { groundHeight };
const KITS = ['rocks', 'ruins', 'trees', 'plants', 'mushrooms', 'camp', 'cannibal_camp', SHIP.model.split('/')[0]];   // only the ship that lies at the landing

export default async function island(game) {
  const { scene } = game.service('renderer');
  const physics = game.service('physics');

  // warm low sun + cool sky fill + rim light: the era-MMO lighting recipe
  scene.add(new THREE.HemisphereLight('#ffe2bd', '#4d4a34', 1.25));
  const sun = new THREE.DirectionalLight('#ffc98f', 3.3);
  const SUN_OFFSET = new THREE.Vector3(-22, 34, -20);
  sun.position.copy(SUN_OFFSET);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#9fc0ff', 1.1);
  rim.position.set(4, 3, 6);
  scene.add(rim);

  // terrain and sea
  physics.add(new HeightfieldCollider(groundHeight));
  scene.add(terrainMesh());
  atmosphere(game, { sun: SUN_OFFSET, sea: SEA, ground: groundHeight, dry: SHIP.waterline ? [{ x: SHIP.x, z: SHIP.z, yaw: SHIP.yaw, ...SHIP.waterline }] : [] });   // sky, sea, haze, air (world/atmosphere.js)

  // everything that stands on it
  const S = await new Scenery(groundHeight).load(...KITS);
  const { core } = temple(S);
  yard(S);
  camp(S);
  jungle(S);
  landing(S);
  S.build(scene, physics);
  game.provide('scenery', S);
  game.provide('land', { surface: surfaceAt, inland });   // what is underfoot, how far the beach is (audio)
  game.provide('water', { level: SEA });          // NPCs keep out of the sea (ai/steer.js)

  // the temple terrace's earth core, under the paving
  const box = new THREE.Mesh(new THREE.BoxGeometry(...core.half.map((h) => h * 2)), new THREE.MeshStandardMaterial({ color: '#5b4a33', roughness: 1 }));
  box.position.set(core.at[0], core.y, core.at[1]);
  box.receiveShadow = true;
  scene.add(box);
  physics.add(new BoxCollider(box.position, new THREE.Vector3(...core.half)));

  game.addSystem(new WindSystem());
  // the shadow camera follows the local player, snapped to whole texels so shadow edges don't crawl
  const right = new THREE.Vector3(), up = new THREE.Vector3(), dir = SUN_OFFSET.clone().normalize();
  right.crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(); up.crossVectors(dir, right);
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
  return { spawn: new THREE.Vector3(0, groundHeight(0, 0), 0) };
}
