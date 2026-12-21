"""Spring-simulated secondary bones (scabbards, panels, tassels) driven by the animated parent."""
import math
from mathutils import Vector


# ------------------------------------------------------------------ dangles
def simulate_dangles(arm_ob, dangles, frames, fps, poser_frames, loops=4, substeps=8, periodic=True):
    """Spring-simulate each dangle bone over the cycle and key its rotation.
    poser_frames: list of (W, Hd, Tl) FK results per frame (parents already animated)."""
    n = len(poser_frames)            # frames has one extra (the closing frame)
    dt = 1.0 / fps / substeps
    bones = arm_ob.data.bones
    for dg in dangles:
        name, parent = dg['name'], dg['parent']
        pivot_r, tip_r = Vector(dg['pivot']), Vector(dg['tip'])
        Lr = (tip_r - pivot_r).length
        w = 2 * math.pi * dg.get('freq', 1.8)
        c = 2 * dg.get('damping', 0.25) * w
        limit = math.radians(dg.get('limit', 35.0))
        par_head_r = bones[parent].head_local
        if not periodic:
            loops = 1
        def targets(i):
            W, Hd, Tl = poser_frames[i % n if periodic else min(i, n - 1)]
            P = Hd[parent] + W[parent] @ (pivot_r - par_head_r)
            T = Hd[parent] + W[parent] @ (tip_r - par_head_r)
            caps = [(Hd[b], Tl[b], r) for b, r in dg.get('colliders', [])]
            return P, T, caps
        P0, T0, _ = targets(0)
        x, v = T0.copy(), Vector()
        out = []
        for it in range(n * loops):
            Pa, Ta, caps = targets(it)
            Pb, Tb, _ = targets(it + 1)
            for sstep in range(substeps):
                f = (sstep + 1) / substeps
                P, T = Pa.lerp(Pb, f), Ta.lerp(Tb, f)
                acc = (T - x) * (w * w) - v * c
                v += acc * dt
                x += v * dt
                r = x - P
                x = P + r.normalized() * Lr                      # rigid length
                rn = (x - P).normalized()
                v -= rn * v.dot(rn)
                tgt = (T - P).normalized()
                ang = rn.angle(tgt) if rn.length > 0 else 0.0
                if ang > limit:                                   # swing limit
                    x = P + tgt.slerp(rn, limit / ang) * Lr if hasattr(tgt, 'slerp') else P + tgt * Lr
                    v *= 0.5
                for a, b, rad in caps:                             # capsule colliders
                    ab = b - a
                    tt = max(0.0, min(1.0, (x - a).dot(ab) / ab.length_squared))
                    q = a + ab * tt
                    d = x - q
                    if d.length < rad:
                        nrm = d.normalized() if d.length > 1e-6 else Vector((0, -1, 0))
                        x = q + nrm * rad
                        x = P + (x - P).normalized() * Lr
                        v -= nrm * min(0.0, v.dot(nrm))
            if it >= n * (loops - 1):
                out.append((x.copy(), Pb, Tb))
        # key: rotation taking the parent-carried rest direction to the simulated direction.
        # out[i] is the state after stepping into frame index (i + 1) % n of the final loop.
        pb = arm_ob.pose.bones[name]
        pb.rotation_mode = 'QUATERNION'
        B_rest = bones[name].matrix_local.to_quaternion()
        for j in range(n + 1 if periodic else n):
            if periodic:
                x, P, T = out[(j - 1) % n]
                W = poser_frames[j % n][0]
            else:                      # out[i] = state entering frame i+1; frame 0 starts at rest
                x, P, T = out[j - 1] if j > 0 else (targets(0)[1], targets(0)[0], targets(0)[1])
                W = poser_frames[min(j, n - 1)][0]
            M0 = W[parent] @ B_rest
            delta = (T - P).normalized().rotation_difference((x - P).normalized())
            pb.rotation_quaternion = M0.inverted() @ delta @ M0
            pb.keyframe_insert("rotation_quaternion", frame=frames[j])
