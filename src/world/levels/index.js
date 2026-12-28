// The islands, by id (content/voyage.js, content/hunts.js). A level: {land (island/terrain.js), compose(S) -> {core (the temple's
// earth core), ...named places, pit: height below which somebody is stuck down a gorge (modes/hunt.js)}, light, kits: [more kits it needs], look (over the first island's: world/island.js, world/atmosphere.js), spawn: [x, z], dawn: {light, look}: what it changes to (render/FireView.js)}.
// axis(): positions as [metres inland from the landing, metres to the right (south-west)]: every island lies behind the same beach.
import first from './first.js';
import second from './second.js';
import night from './night.js';
import third from './third.js';
import king from './king.js';

export const LEVELS = { island: first, second, night, third, king };
