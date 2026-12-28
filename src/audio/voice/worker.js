// renders lines off the main thread, so talking never costs a frame
import { cry } from './cries.js';
import { speak } from './speak.js';
onmessage = ({ data: { key, text, voice, kind, seed } }) => { const { samples, rate, duration, marks, phones } = kind ? cry(kind, voice, seed) : speak(text, voice); postMessage({ key, samples, rate, duration, marks, phones }, [samples.buffer]); };
