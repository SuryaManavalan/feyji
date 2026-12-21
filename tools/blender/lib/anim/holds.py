"""Holds layered after the channels: 2-bone IK, bone aims (keyed or tracking a carried prop), follow-grips."""
from mathutils import Vector, Matrix
from .channels import cyc


# ------------------------------------------------------------------ holds
def _keyed_dir(keys, t):
    v = Vector([cyc([(k, d[i]) for k, d in keys], t) for i in range(3)])
    return v.normalized()


def apply_hold(p, h, t):
    """Holds layered after the channels:
      (upper, lower, target, pole)                          2-bone IK to a fixed armature-space target
      {'orient': bone, 'rest': (a, b), 'world': (a, b)}     aim a bone (and what it grips)
      {'orient': bone, 'rest': (a, b), 'keys': [(t, a)], 'palm': b}   same, aim direction keyed over the cycle
      {'follow': (upper, lower), 'bone': B, 'point': P, 'offset': o, 'pole': d}
          IK a second hand onto a point carried by bone B (rest-pose P), e.g. the off hand on a spear shaft"""
    if not isinstance(h, dict):
        p.ik2(*h)
    elif 'track' in h:
        # aim along the prop the source clip carries (its blade axis + flat normal), keeping our hand's twist
        ax = getattr(p, 'prop_axes', None)
        if ax is not None:
            long, thin = ax
            W, _, _ = p.fk()
            palm = W[h['track']] @ Vector(h['rest'][1])
            if thin.dot(palm) < 0:
                thin = -thin
            p.orient(h['track'], h['rest'], (long, thin))
    elif 'orient' in h:
        world = h.get('world') or (_keyed_dir(h['keys'], t), h['palm'])
        p.orient(h['orient'], h['rest'], world)
    elif 'follow' in h:
        W, Hd, _ = p.fk()
        b = h['bone']
        pt = Hd[b] + W[b] @ (Vector(h['point']) - p.head[b]) + Vector(h.get('offset', (0, 0, 0)))
        g = h.get('grip')
        if g is None:
            p.ik2(h['follow'][0], h['follow'][1], pt, h['pole'])
        else:
            # real grip: aim the hand along the carried prop axis, then place the wrist so the fist lands on it
            axis = (W[b] @ Vector(g['axis'])).normalized()
            hb = g['hand']
            def frame(a, c):
                a = Vector(a).normalized(); c = (Vector(c) - a * Vector(c).dot(a)).normalized()
                return Matrix((a, c, a.cross(c))).transposed()
            Q = frame(axis, g['palm']) @ frame(*g['rest']).transposed()
            wrist = pt - Q @ (Vector(g['point']) - p.head[hb])
            p.ik2(h['follow'][0], h['follow'][1], wrist, h['pole'])
            p.orient(hb, g['rest'], (axis, g['palm']))
