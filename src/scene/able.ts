/** Can this device draw the place well? Software drawing can, but at a crawl. Also runs in the page's head, so it leans on nothing outside itself. */
export function able(): boolean {
  try {
    if (new URLSearchParams(location.search).has('draw')) return true;
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return false;
    let kept: string | null = null; try { kept = sessionStorage.getItem('pl-draw'); } catch { /* private window */ } if (kept) return kept === '1';
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return false;
    const i = gl.getExtension('WEBGL_debug_renderer_info'), name = i ? String(gl.getParameter(i.UNMASKED_RENDERER_WEBGL)) : ''; gl.getExtension('WEBGL_lose_context')?.loseContext();
    const can = !/swiftshader|llvmpipe|software|basic render/i.test(name); try { sessionStorage.setItem('pl-draw', can ? '1' : '0'); } catch { /* private window */ } return can;
  } catch { return false; }
}
