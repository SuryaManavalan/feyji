// What each perceiving NPC knows about its threat (the nearest hostile: local or remote players), refreshed a few
// times a second (perception.hz, staggered across NPCs):
//   sees / awareness   it sees the threat (its eyes: perception.sight) or hears it moving close by; awareness
//                      builds while it does (faster up close) and fades when it doesn't
//   seen / watched     the threat sees it: it's on the threat's screen (watchCone, from the camera) and in clear
//                      view; watched = how near the screen centre (being looked at, not just in frame)
//                      Ground truth, for the debug view and tests: brains don't get to know the player's screen.
//   thinksSeen         what it believes instead (0..1): read only from what it can see itself, the threat's gaze
//                      (head direction: 1 looking straight at it, 0 past gaze.way degrees off) times how exposed it
//                      is; lagging by gaze.react s and misjudged by up to gaze.misjudge. When it can't see the
//                      threat it can't read its gaze: the belief holds and slowly ebbs. safeFor: s since it last
//                      thought itself seen
//   facingAway         it believes the threat's back is turned (read off its body when it last saw or heard it)
//   exposure           how visible it would be if the threat looked its way (0 hidden .. 1 plain view; solid
//                      cover blocks, foliage dims): how good its hiding place is against this threat
//   lastSeen           where it last saw or heard the threat
// Every character (players too) also gets `concealment` {value}: how hidden it is whoever looks (ai/perception
// concealment: inside a bush, behind a rock), refreshed at concealHz.
//   dist               flat distance, body to body (m)
// Times (seenFor, unseenFor, sawFor, lostFor) are seconds since the state began. Brains read all of this.
import * as THREE from 'three';
import { viewOf, sight, concealment, bodyExposure } from '../ai/perception.js';
import { rand } from '../ai/steer.js';


export class PerceptionSystem {
  phase = 'sim';
  steps = 0;
  concealHz = 2;
  update(game, h) {
    if (game.services.cutscene?.active) return;
    const W = game.world;
    this.steps++;
    for (const [id, P, body] of W.query('perception', 'body')) {
      const every = Math.max(1, Math.round(1 / (h * P.hz)));
      if ((this.steps + id) % every) continue;
      this.sense(game, id, P, body, every * h);
    }
    const every = Math.max(1, Math.round(1 / (h * this.concealHz)));
    for (const [id] of W.query('mover', 'body')) {
      if ((this.steps + id * 7) % every) continue;
      const C = W.get(id, 'concealment') ?? W.add(id, 'concealment', { value: 0 });
      C.value = concealment(game, id);
    }
  }
  // the nearest hostile within the longest range that matters
  threat(game, id, P, body) {
    let best = null, bd = Math.max(P.sight.range, P.watchCone.range);
    for (const tag of P.hostile) for (const [tid, , tb] of game.world.query(tag, 'body')) {
      if (tid === id || game.world.get(tid, 'health')?.dead) continue;
      const d = tb.position.distanceTo(body.position);
      if (d < bd) { bd = d; best = tid; }
    }
    return best;
  }
  sense(game, id, P, body, dt) {
    const W = game.world, tid = this.threat(game, id, P, body);
    P.target = tid;
    P.seed ??= (id * 2654435761) | 0;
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
    // from the threat's head, all round: how exposed I am if it looks my way
    const head = viewOf(game, tid, P.watchCone);
    P.exposure = bodyExposure(game, head.eye, id);
    // what it can read off the threat, only while it sees it (or hears it close)
    const look = theirs.dir.clone(), to = new THREE.Vector3().subVectors(body.position, tb.position);
    const G = P.gaze, reads = P.sees >= G.minSee || (P.heard && P.dist < 4);
    if (reads) {
      to.y += body.height * 0.6 - head.eye.y + tb.position.y;          // to my chest, from its eyes
      const off = THREE.MathUtils.radToDeg(look.angleTo(to));
      const gaze = THREE.MathUtils.clamp((G.way - off) / (G.way - G.at), 0, 1);
      const target = THREE.MathUtils.clamp(gaze * P.exposure + (rand(P) - 0.5) * 2 * G.misjudge, 0, 1);
      P.thinksSeen += (target - P.thinksSeen) * Math.min(1, dt / G.react);
      const flat = to.setY(0), lf = look.clone().setY(0);
      P.facingAway = flat.lengthSq() > 1e-4 && lf.lengthSq() > 1e-4 && flat.normalize().dot(lf.normalize()) < Math.cos(THREE.MathUtils.degToRad(P.backAngle));
      P.targetLook = (P.targetLook ?? new THREE.Vector3()).copy(lf);
    } else P.thinksSeen = Math.max(0, P.thinksSeen - dt * G.ebb);
    if (P.thinksSeen >= G.feels) P.safeFor = 0; else P.safeFor += dt;
  }
  forget(P, dt) {
    P.sees = 0; P.heard = false; P.seen = 0; P.watched = 0; P.exposure = 0; P.dist = Infinity; P.facingAway = false;
    P.thinksSeen = Math.max(0, P.thinksSeen - dt * P.gaze.ebb); P.safeFor += dt;
    P.awareness = Math.max(0, P.awareness - dt * P.fade);
    P.unseenFor += dt; P.lostFor += dt; P.seenFor = 0; P.sawFor = 0;
  }
}
