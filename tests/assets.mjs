// Asset contract checks (npm run test:assets): what the runtime assumes about pipeline output, checked straight
// from the files in public/models. Each check guards a bug we actually shipped once (see docs/wiki/gotchas/).
//   - every GLB clip spans exactly its meta duration and starts at t=0       (glb-clips-play-slow)
//   - meta lists match the GLB (anims, oneshots, events, root motion, contacts) (no silent fallbacks)
//   - attack contacts: unit dir, sane height/reach, spine joints, upper variant (strike-aim)
//   - held props export a positive length                                      (strike-aim)
//   - faces: tags + pivots the moving face needs, the eye pivots inside the eyeballs   (concepts/faces)
import fs from 'node:fs';
import { restSkeleton } from '../tools/skeleton/extract.mjs';
import { RAGDOLL } from '../src/gameplay/systems/RagdollSystem.js';
import path from 'node:path';

const PUBLIC = new URL('../public/models', import.meta.url).pathname;
const results = [];
const check = (name, ok, info = '', warnOnly = false) => results.push([ok ? 'PASS' : warnOnly ? 'WARN' : 'FAIL', name, info]);

// one accessor's numbers (float or normalized), from the GLB's binary chunk
function readAccessor(g, file, i) {
  const b = fs.readFileSync(file), jl = b.readUInt32LE(12), bin = b.subarray(20 + jl + 8);
  const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride ?? 4 * n, out = new Float32Array(a.count * n);
  if (a.componentType !== 5126) throw new Error('only float accessors');
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = bin.readFloatLE(off + k * stride + c * 4);
  return out;
}

function glbJson(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a GLB`);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
}

for (const f of fs.readdirSync(PUBLIC).filter((f) => f.endsWith('.json'))) {
  const name = f.slice(0, -5), glbPath = path.join(PUBLIC, name + '.glb');
  if (!fs.existsSync(glbPath)) continue;
  const meta = JSON.parse(fs.readFileSync(path.join(PUBLIC, f), 'utf8'));
  if (!meta.durations) continue;                         // not a character
  const g = glbJson(glbPath), acc = g.accessors;
  const clips = new Map((g.animations ?? []).map((a) => {
    const mins = a.samplers.map((s) => acc[s.input].min[0]), maxs = a.samplers.map((s) => acc[s.input].max[0]);
    return [a.name, { t0: Math.min(...mins), t1: Math.max(...maxs) }];
  }));
  // skeleton: the rest pose the ragdoll is built from (RagdollSystem) is the GLB's, and has every bone it needs
  { const sk = meta.skeleton, need = [RAGDOLL.torso.from, RAGDOLL.torso.to, RAGDOLL.torso.width, ...Object.values(RAGDOLL.anchors), ...Object.values(RAGDOLL.points).map((p) => p.bone)];
    const glb = restSkeleton(glbPath), bad = [];
    if (!sk) bad.push('no skeleton (rebuild, or node tools/skeleton/extract.mjs ' + name + ')');
    else {
      for (const b of need) if (!sk[b]) bad.push(`no ${b}`);
      for (const [b, v] of Object.entries(sk)) if (glb[b] && Math.hypot(...v.p.map((x, k) => x - glb[b].p[k])) > 0.01) bad.push(`${b} off the GLB`);
    }
    check(`${name}: rest skeleton for the ragdoll`, !bad.length, bad.slice(0, 4).join('; ')); }
  // faces: tagged characters carry _PART/_SNORMAL/_FACE and meta.face, and each eye's pivot is the centre of the
  // eyeball it turns (else the eyes swim out of their sockets: render/look.js turns them about it)
  { const at = g.meshes.flatMap((m) => m.primitives.map((p) => p.attributes)), bad = [];
    const tagged = at.filter((a) => a._PART != null);
    if (tagged.length && meta.face) {
      for (const a of tagged) {
        if (a._SNORMAL == null || a._FACE == null) bad.push('no _SNORMAL/_FACE');
        const part = readAccessor(g, glbPath, a._PART), pos = readAccessor(g, glbPath, a.POSITION);
        for (const [code, e] of [[2, meta.face.eyes[0]], [3, meta.face.eyes[1]]]) {
          const d = [];
          for (let i = 0; i < part.length; i++) if (Math.abs(part[i] - code) < 0.1) d.push(Math.hypot(pos[3 * i] - e[0], pos[3 * i + 1] - e[1], pos[3 * i + 2] - e[2]));
          if (!d.length) { bad.push(`no vertices tagged eye ${code}`); continue; }
          const mean = d.reduce((x, y) => x + y, 0) / d.length, spread = Math.max(...d) - Math.min(...d);
          if (mean > 0.02 || spread > 0.01) bad.push(`eye ${code}: vertices ${(mean * 1000).toFixed(1)} mm (spread ${(spread * 1000).toFixed(1)}) from its pivot`);
        }
      }
    } else if (tagged.length || meta.face) bad.push(tagged.length ? 'tags but no meta.face' : 'meta.face but no tags');
    if (tagged.length || meta.face) check(`${name}: face tags and eye pivots`, !bad.length, bad.slice(0, 3).join('; '));
    else check(`${name}: face tags and eye pivots`, true, 'untagged (old style)', true); }
  // durations: GLB keyed span == meta (the simulation times clips from meta, the mixer from the GLB)
  const bad = [];
  for (const [clip, d] of Object.entries(meta.durations)) {
    const c = clips.get(clip);
    if (!c) { bad.push(`${clip}: missing in GLB`); continue; }
    if (Math.abs(c.t1 - c.t0 - d) > 0.002) bad.push(`${clip}: GLB ${(c.t1 - c.t0).toFixed(3)} s vs meta ${d}`);
  }
  check(`${name}: GLB clip spans match meta durations`, !bad.length, bad.slice(0, 4).join('; '));
  // the exporter starts every clip at frame 1 (t = 1/fps); CharacterModel.normalizeClip shifts them to 0. Fine as
  // long as it's at most one frame and the same for all clips.
  const t0s = [...new Set([...clips.values()].map((c) => c.t0.toFixed(4)))];
  check(`${name}: clips share one start offset of at most a frame`, t0s.length === 1 && +t0s[0] <= 1 / 24 + 1e-4, `starts ${t0s.join(', ')}`);
  const missing = (meta.anims ?? []).filter((a) => !clips.has(a));
  check(`${name}: every meta anim is in the GLB`, !missing.length, missing.join(' '));
  for (const key of ['events', 'root_motion', 'contacts']) {
    const orphan = Object.keys(meta[key] ?? {}).filter((k) => !clips.has(k));
    check(`${name}: ${key} only name real clips`, !orphan.length, orphan.join(' '));
  }
  // contacts: every attack clip with a hit has one, and it's physically sane
  const hits = Object.entries(meta.events ?? {}).filter(([k, e]) => k.split('@')[0].startsWith('attack') && e.hit != null).map(([k]) => k);
  const noContact = hits.filter((k) => !meta.contacts?.[k]);
  check(`${name}: every attack with a hit has a contact`, !noContact.length, noContact.join(' '));
  for (const [clip, c] of Object.entries(meta.contacts ?? {})) {
    const len = Math.hypot(...c.dir), [x, y, z] = c.pos;
    const errs = [];
    if (Math.abs(len - 1) > 0.01) errs.push(`dir length ${len.toFixed(3)}`);
    if (!(y > 0.2 && y < 2.2)) errs.push(`height ${y}`);
    if (Math.hypot(x, z) > 1.6) errs.push(`reach ${Math.hypot(x, z).toFixed(2)}`);
    if (!c.upper) errs.push('no upper variant');
    const ev = meta.events[clip]?.hit;
    if (!(ev > 0 && ev < 1)) errs.push(`hit phase ${ev}`);
    check(`${name}: contact ${clip}`, !errs.length, errs.join(', '));
    // without spine joints the aim solve pitches about one assumed pivot (a few degrees off in deep stances)
    check(`${name}: contact ${clip} has spine joints`, c.spine?.length === 3, 're-export the character', true);
  }
}
// props: held items need a length (strike aim adds it along the business-end axis)
const PROPS = path.join(PUBLIC, 'props');
for (const f of fs.readdirSync(PROPS).filter((f) => f.endsWith('.json'))) {
  const m = JSON.parse(fs.readFileSync(path.join(PROPS, f), 'utf8'));
  if (m.socket === 'hand_R') check(`prop ${m.name}: exported length`, m.length > 0, `length ${m.length}`);
}

for (const r of results) console.log(r[0], r[1].padEnd(58), r[2]);
const fails = results.filter((r) => r[0] === 'FAIL').length;
console.log(`${fails} failures of ${results.length}`);
process.exit(fails ? 1 : 0);
