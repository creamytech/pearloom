/** Wakes the place engine on the server. Same file as the browser gets, read once. */
import data from '../scene/place.wasm?url&inline';
import { awake, wake } from '../scene/place';
if (!awake()) wake(new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'))));
export { boil, compose } from '../scene/place';
