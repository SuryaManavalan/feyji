// Which foot comes down between two gait phases (Animator.phase: 0 = left foot mid-stance, 0.5 = right). A foot lands a little
// before its mid-stance: a walker's stays down long, a sprinter's hardly. -> 0 left, 1 right, -1 none
const lead = (speed) => 0.05 + 0.13 * Math.min(1, Math.max(0, (5 - speed) / 4));
export function footfall(from, to, speed) {
  const moved = (((to - from) % 1) + 1) % 1;
  if (moved === 0 || moved > 0.5) return -1;                                   // stood still, or the phase was set anew
  for (const foot of [0, 1]) if ((((to - (foot / 2 - lead(speed))) % 1) + 1) % 1 < moved) return foot;
  return -1;
}
