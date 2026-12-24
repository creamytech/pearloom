/** Arrow keys move through a row of choices, the way a browser's own would. Put it on the row's keydown. */
export const arrows = (e: KeyboardEvent) => {
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!by) return;
  const all = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=radio],[role=tab]')], i = all.indexOf(document.activeElement as HTMLElement); if (i < 0) return;
  e.preventDefault(); const next = all[(i + by + all.length) % all.length]; next.focus(); next.click();
};
