"""Pose builder + FK/IK: armature-space rotation axes, the Poser and the procedural base pose."""
import math
from mathutils import Quaternion, Vector, Matrix
X, Y, Z = 0, 1, 2
AXES = (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))


# ------------------------------------------------------------------ pose builder + FK/IK


class Poser:
    """Collects armature-space rotations / root translation for one frame, does FK, and keys the pose."""
    def __init__(self, arm_ob):
        self.ob = arm_ob
        self.bones = arm_ob.data.bones
        self.rest = {b.name: b.matrix_local.to_quaternion() for b in self.bones}
        self.head = {b.name: b.head_local.copy() for b in self.bones}
        self.tail = {b.name: b.tail_local.copy() for b in self.bones}
        self.parent = {b.name: (b.parent.name if b.parent else None) for b in self.bones}
        for pb in arm_ob.pose.bones:
            pb.rotation_mode = 'QUATERNION'
        self.clear()

    def clear(self):
        self.rot, self.loc = {}, {}

    def r(self, bone, axis, deg):
        if bone not in self.rest or abs(deg) < 1e-9:
            return
        q = Quaternion(AXES[axis] if isinstance(axis, int) else axis, math.radians(deg))
        self.rot[bone] = q @ self.rot.get(bone, Quaternion())

    def t(self, bone, vec):
        self.loc[bone] = self.loc.get(bone, Vector()) + Vector(vec)

    def fk(self):
        """World delta rotation and posed head/tail for every bone (rot composes down the chain)."""
        W, Hd, Tl = {}, {}, {}
        for b in self.bones:      # bones are ordered parents-first
            n, p = b.name, self.parent[b.name]
            q = self.rot.get(n, Quaternion())
            if p is None:
                W[n] = q
                Hd[n] = self.head[n] + self.loc.get(n, Vector())
            else:
                W[n] = W[p] @ q
                Hd[n] = Hd[p] + W[p] @ (self.head[n] - self.head[p])
            Tl[n] = Hd[n] + W[n] @ (self.tail[n] - self.head[n])
        return W, Hd, Tl

    def ik2(self, upper, lower, target, pole):
        """Aim a 2-bone chain (e.g. LeftArm, LeftForeArm) so the lower bone's tail reaches `target`;
        the elbow/knee bends toward `pole` (world direction)."""
        W, Hd, Tl = self.fk()
        par = self.parent[upper]
        Qp = W[par] if par else Quaternion()
        S = Hd[upper]
        a = (self.tail[upper] - self.head[upper]).length
        b = (self.tail[lower] - self.head[lower]).length
        T = Vector(target)
        d = T - S
        L = min(d.length, (a + b) * 0.999)
        dn = d.normalized()
        pol = (Vector(pole) - dn * Vector(pole).dot(dn)).normalized()
        cos_a = (a * a + L * L - b * b) / (2 * a * L)
        ang = math.acos(max(-1.0, min(1.0, cos_a)))
        E = S + (dn * math.cos(ang) + pol * math.sin(ang)) * a
        u_rest = Qp @ (self.tail[upper] - self.head[upper])
        q1 = Qp.inverted() @ u_rest.rotation_difference(E - S) @ Qp
        self.rot[upper] = q1 @ Quaternion()
        Q1 = Qp @ q1
        l_rest = Q1 @ (self.tail[lower] - self.head[lower])
        q2 = Q1.inverted() @ l_rest.rotation_difference(T - E) @ Q1
        self.rot[lower] = q2

    def orient(self, bone, rest_axes, world_axes):
        """Rotate `bone` so two of its rest-pose directions (e.g. a gripped prop's axis and the palm normal)
        point along the given armature-space directions; the rest of the chain is unchanged."""
        def frame(a, b):
            a = Vector(a).normalized()
            b = (Vector(b) - a * Vector(b).dot(a)).normalized()
            return Matrix((a, b, a.cross(b))).transposed()
        Q = (frame(*world_axes) @ frame(*rest_axes).transposed()).to_quaternion()
        W, _, _ = self.fk()
        par = self.parent[bone]
        Wp = W[par] if par else Quaternion()
        self.rot[bone] = Wp.inverted() @ Q

    def key(self, frame):
        for pb in self.ob.pose.bones:
            R = self.rest[pb.name]
            pb.rotation_quaternion = R.inverted() @ self.rot.get(pb.name, Quaternion()) @ R
            pb.location = R.inverted() @ self.loc.get(pb.name, Vector())
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            pb.keyframe_insert("location", frame=frame)


def base_pose(p, prm):
    for s, sd in ((1, 'Left'), (-1, 'Right')):
        p.r(f'{sd}Arm', Vector((0, s, 0)), prm['arms_down'])
        p.r(f'{sd}ForeArm', X, -8)
