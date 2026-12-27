// What each perceiving NPC knows about its threat (the nearest hostile: local or remote players), refreshed a few
// times a second (perception.hz, staggered across NPCs):
//   sees / awareness   it sees the threat (its eyes: perception.sight) or hears it moving close by; awareness
//                      builds while it does (faster up close) and fades when it doesn't
//   seen / watched     the threat sees it: it's on the threat's screen (watchCone, from the camera) and in clear
//                      view; watched = how near the screen centre (being looked at, not just in frame)
//   facingAway         the threat looks away from it (its back is turned, from its body)
//   lastSeen           where it last saw or heard the threat
//   dist               flat distance, body to body (m)
// Times (seenFor, unseenFor, sawFor, lostFor) are seconds since the state began. Brains read all of this.
import * as THREE from 'three';
import { viewOf, sight } from '../ai/perception.js';

export class PerceptionSystem {
  phase = 'sim';
  steps = 0;
  update(game, h) {
    const W = game.world;
    this.steps++;
    for (const [id, P, body] of W.query('perception', 'body')) {
      const every = Math.max(1, Math.round(1 / (h * P.hz)));
      if ((this.steps + id) % every) continue;
      this.sense(game, id, P, body, every * h);
    }
  }
  // the nearest hostile within the longest range that matters
  threat(game, id, P, body) {
    let best = null, bd = Math.max(P.sight.range, P.watchCone.range);
    for (const tag of P.hostile) for (const [tid, , tb] of game.world.query(tag, 'body')) {
      if (tid === id) continue;
      const d = tb.position.distanceTo(body.position);
      if (d < bd) { bd = d; best = tid; }
    }
    return best;
  }
  sense(game, id, P, body, dt) {
    const W = game.world, tid = this.threat(game, id, P, body);
    P.target = tid;
    if (tid == null) { this.forget(P, dt); return; }
    const tb = W.get(tid, 'body'), tm = W.get(tid, 'mover');
    // my eyes on it, and its (camera) eyes on me
    const mine = sight(game, viewOf(game, id, P.sight), tid);
    const theirs = viewOf(game, tid, P.watchCone, { camera: true });
    const back = sight(game, theirs, id);
    P.dist = Math.hypot(tb.position.x - body.position.x, tb.position.z - body.position.z);   // flat, body to body
    // hearing: a moving threat is heard through walls, further when it runs
    const speed = Math.hypot(tb.velocity.x, tb.velocity.z);
    const H = P.hearing, radius = speed < 0.5 ? 0 : tm?.crouched ? H.crouch : tm?.sprinting ? H.sprint : speed > 3 ? H.run : H.walk;
    P.heard = P.dist < radius;
    P.sees = mine.vis;
    if (P.sees > 0 || P.heard) {
      const near = THREE.MathUtils.clamp(1 - (P.dist - 8) / Math.max(1, P.sight.range - 8), 0.25, 1);
      P.awareness = Math.min(1, P.awareness + dt * (P.sees > 0 ? 3 * P.sees * near : 1.2));
      P.lastSeen = (P.lastSeen ?? new THREE.Vector3()).copy(tb.position);
      P.sawFor = P.sees > 0 ? P.sawFor + dt : 0; P.lostFor = P.sees > 0 ? 0 : P.lostFor + dt;
    } else {
      P.awareness = Math.max(0, P.awareness - dt * P.fade);
      P.sawFor = 0; P.lostFor += dt;
    }
    P.seen = back.vis; P.watched = back.vis > 0 ? back.central : 0;
    if (P.seen > 0) { P.seenFor += dt; P.unseenFor = 0; } else { P.unseenFor += dt; P.seenFor = 0; }
    // back turned: the threat's look (horizontal) points well away from me, measured from its body (from the
    // camera, something right behind the character would count as in front of the camera's eye)
    const to = new THREE.Vector3().subVectors(body.position, tb.position).setY(0), look = theirs.dir.clone().setY(0);
    P.facingAway = to.lengthSq() > 1e-4 && look.lengthSq() > 1e-4 && to.normalize().dot(look.normalize()) < Math.cos(THREE.MathUtils.degToRad(P.backAngle));
    P.targetLook = (P.targetLook ?? new THREE.Vector3()).copy(look);
  }
  forget(P, dt) {
    P.sees = 0; P.heard = false; P.seen = 0; P.watched = 0; P.dist = Infinity; P.facingAway = false;
    P.awareness = Math.max(0, P.awareness - dt * P.fade);
    P.unseenFor += dt; P.lostFor += dt; P.seenFor = 0; P.sawFor = 0;
  }
}
