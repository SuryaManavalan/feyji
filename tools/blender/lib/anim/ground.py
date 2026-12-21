"""Ground contact: sole contact points and the lowest posed contact (used by the ground pass)."""
from mathutils import Vector


# ------------------------------------------------------------------ grounding
def contact_points(body):
    """Sole contact points per foot bone (rest, armature space): heel+ball on Foot, toe on ToeBase."""
    pts = []
    for s, sd in ((1, 'Left'), (-1, 'Right')):
        pts += [(f'{sd}Foot', Vector(tuple(body.L('heel', s)))), (f'{sd}Foot', Vector(tuple(body.L('ball', s)))),
                (f'{sd}ToeBase', Vector(tuple(body.L('toe', s))))]
    return pts


def lowest_contact(p, pts):
    W, Hd, _ = p.fk()
    return min((Hd[b] + W[b] @ (pt - p.head[b])).z for b, pt in pts)
