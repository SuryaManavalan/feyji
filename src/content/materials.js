// What the world is made of (data for DestructionSystem). One energy model covers weapons, thrown things and falling ones:
//   a blow delivers  E = 1/2 m v^2 (item.impact) x the best of its cut / pierce / blunt shares x `takes` for that kind;
//   below `threshold` (J) it bounces off, however often it is repeated: that is what makes a tool necessary;
//   above it, it comes off the object's hit points = strength x sqrt(volume in m^3) (J).
// density: bulk kg/m^3 (hollow and woven things are light) -> weight; hard: share of its energy a falling lump of it passes
// on; limp: how far its pieces fold up (collision size); bits / inside: colours of chips and of fresh breaks; needs: what the HUD says when a blow bounces off.
export const MATERIALS = {
  sandstone:  { density: 2200, threshold: 100, strength: 2800, takes: { blunt: 1, pierce: 0.25, cut: 0.1 }, hard: 0.4, friction: 0.75, inside: '#b79a72', bits: ['#b79a72', '#8d7657', '#cdb389'], needs: 'a mace or a maul' },
  brick:      { density: 1800, threshold: 100, strength: 2800, takes: { blunt: 1, pierce: 0.25, cut: 0.1 }, hard: 0.4, friction: 0.75, inside: '#b8633a', bits: ['#b8633a', '#8a4029', '#d08a58'], needs: 'a mace or a maul' },
  basalt:     { density: 2200, threshold: 100, strength: 2800, takes: { blunt: 1, pierce: 0.25, cut: 0.1 }, hard: 0.4, friction: 0.75, inside: '#5c5d66', bits: ['#5c5d66', '#3a3a43', '#83848c'], needs: 'a mace or a maul' },
  andesite:   { density: 2200, threshold: 100, strength: 2800, takes: { blunt: 1, pierce: 0.25, cut: 0.1 }, hard: 0.4, friction: 0.75, inside: '#9aa19f', bits: ['#9aa19f', '#6d7678', '#bfc2ba'], needs: 'a mace or a maul' },
  // the lingam's parts overlap and are measured twice: this density gives the 1.7 t that four can drag
  crystal:    { density: 1375, threshold: 1e6, strength: 9000, takes: { blunt: 1, pierce: 1, cut: 1 }, hard: 0.4, friction: 0.7, inside: '#cfeaf5', bits: ['#cfeaf5', '#9fd0e6'], needs: 'nothing you have' },      // only the great lingam: four people can move it
  boulder:    { density: 2700, threshold: 220, strength: 3000, takes: { blunt: 1, pierce: 0.2, cut: 0.05 }, hard: 0.5, friction: 0.75, inside: '#8f8b80', bits: ['#8f8b80', '#6e6a62', '#aaa598'], needs: 'a maul' },
  clay:       { density: 550, threshold: 4, strength: 120, takes: { blunt: 1, pierce: 1, cut: 0.8 }, hard: 0.5, friction: 0.6, inside: '#a8593a', bits: ['#a8593a', '#8a4630', '#c27650'], needs: 'something harder' },
  hardwood:   { density: 750, threshold: 55, strength: 1000, takes: { blunt: 0.12, pierce: 0.1, cut: 1 }, hard: 0.45, friction: 0.6, inside: '#c79a5e', bits: ['#c79a5e', '#a87c48', '#5b4330'], needs: 'an axe' },
  softwood:   { density: 550, threshold: 25, strength: 550, takes: { blunt: 0.2, pierce: 0.15, cut: 1 }, hard: 0.35, friction: 0.6, inside: '#cdb27a', bits: ['#cdb27a', '#a58a58', '#7d6a45'], needs: 'a blade' },
  bamboo:     { density: 350, threshold: 20, strength: 600, takes: { blunt: 0.35, pierce: 0.2, cut: 1 }, hard: 0.3, friction: 0.5, inside: '#d6c78c', bits: ['#d6c78c', '#a9a45a', '#7f8a43'], needs: 'a blade' },
  timber:     { density: 550, threshold: 40, strength: 900, takes: { blunt: 0.8, pierce: 0.3, cut: 1 }, hard: 0.4, friction: 0.6, inside: '#b98a56', bits: ['#b98a56', '#8c6440', '#5f452f'], needs: 'a real weapon' },
  hide:       { density: 120, threshold: 12, strength: 500, takes: { blunt: 0.3, pierce: 0.45, cut: 1 }, hard: 0.15, limp: 0.55, friction: 0.7, inside: '#a07a52', bits: ['#a07a52', '#c09a6c', '#6d5038'], needs: 'a blade' },
  wicker:     { density: 130, threshold: 5, strength: 220, takes: { blunt: 0.9, pierce: 0.5, cut: 1 }, hard: 0.15, friction: 0.6, inside: '#c2a062', bits: ['#c2a062', '#9a7a45'], needs: 'something harder' },
  bone:       { density: 700, threshold: 22, strength: 450, takes: { blunt: 1, pierce: 0.4, cut: 0.6 }, hard: 0.5, friction: 0.5, inside: '#ddceaa', bits: ['#ddceaa', '#b9a67d', '#8d7c5c'], needs: 'a real weapon' },
  plant:      { density: 60, threshold: 1, strength: 40, takes: { blunt: 0.5, pierce: 0.3, cut: 1 }, hard: 0, friction: 0.6, inside: '#7fa04a', bits: ['#7fa04a', '#587a35', '#9bb65c'], needs: '' },
  fungus:     { density: 150, threshold: 1, strength: 60, takes: { blunt: 1, pierce: 0.5, cut: 1 }, hard: 0.05, friction: 0.6, inside: '#e6d6b4', bits: ['#e6d6b4', '#c9a27e', '#b0584a'], needs: '' },
};
