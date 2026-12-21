// The visual instance of a pipeline character: skinned GLB + sidecar meta, its look, bones, sockets and the
// props attached to them. Purely presentation: which item goes where is decided by gameplay (EquipmentSystem).
import { loadGLB, loadJSON } from '../platform/assets.js';
import { applyLook, setShading } from './look.js';
import { loadProp } from './props.js';

export class CharacterModel {
  static async load(name) {
    const [gltf, meta] = await Promise.all([loadGLB(`/models/${name}.glb`, { shared: false }), loadJSON(`/models/${name}.json`)]);
    return new CharacterModel(gltf, meta);
  }
  constructor(gltf, meta) {
    this.root = gltf.scene;
    this.clips = gltf.animations;
    this.meta = meta;
    applyLook(this.root, meta.style ?? {});
    this.bones = {};
    this.sockets = {};
    this.attached = {};             // socket -> {name, object, meta}
    this.root.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (o.name.startsWith('socket_')) this.sockets[o.name.slice(7)] = o;
    });
    this._pending = {};
  }
  // show a prop (by name) in a socket, replacing what was there; null empties it. Latest request wins.
  async attach(socket, propName) {
    const node = this.sockets[socket];
    if (!node) throw new Error(`no socket ${socket}`);
    const req = (this._pending[socket] = {});
    const prop = propName ? await loadProp(propName) : null;
    if (this._pending[socket] !== req) return null;          // superseded while loading
    const old = this.attached[socket];
    if (old) node.remove(old.object);
    if (prop) {
      prop.object.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
      setShading(prop.object, this.root.userData.shading);
      node.add(prop.object);
      this.attached[socket] = { name: propName, ...prop };
    } else delete this.attached[socket];
    return prop;
  }
}
