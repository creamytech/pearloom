/** Fetches the place engine, once. */
import file from './place.wasm?url';
import { wake } from './place';
let coming: Promise<void> | null = null;
export const ready = () => (coming ??= (async () => {
  const get = () => fetch(file).then((r) => { if (!r.ok) throw new Error(`engine ${r.status}`); return r; });
  // Some servers send the wrong type for .wasm, which streaming refuses.
  const { instance } = await WebAssembly.instantiateStreaming(get()).catch(async () => WebAssembly.instantiate(await (await get()).arrayBuffer()));
  wake(instance);
})().catch((e) => { coming = null; throw e; }));
