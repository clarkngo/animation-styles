// Plays PVFX Foundry sprite sheets (grid layout) from their export manifests.
// Used by escape-room/ and pixel-quest/. The sheets live in ../vendor/pvfx-foundry/ (CC0).

/** Start loading sheets: ids maps a short key to a PVFX effect id like "ui/lock-unlock". Keys fill in as they load. */
export function loadSheets(root, ids) {
  const sheets = {};
  for (const [key, id] of Object.entries(ids)) {
    const base = `${root}/effects/${id}/lit/grid/`;
    Promise.all([
      fetch(base + "manifest.json").then((r) => r.json()),
      new Promise((ok, no) => {
        const img = new Image();
        img.onload = () => ok(img);
        img.onerror = no;
        img.src = base + "sprite-sheet.png";
      }),
    ])
      .then(([m, img]) => {
        const frames = m.frames.map((f) => ({ ...f.sheet, ms: f.duration.numerator_ms / f.duration.denominator }));
        sheets[key] = { img, frames, pivot: m.pivot, loop: m.loop_mode === "loop", total: frames.reduce((a, f) => a + f.ms, 0) };
      })
      .catch(() => {});
  }
  return sheets;
}

/**
 * A set of playing clips. scale draws each sheet pixel as scale x scale canvas pixels (the canvas needs
 * imageSmoothingEnabled = false). Positions are the effect's pivot, in canvas pixels.
 */
export function clipPlayer(sheets, scale = 1) {
  let clips = [];
  return {
    play(key, x, y, delayMs = 0) {
      if (sheets[key]) clips.push({ s: sheets[key], x, y, t: -delayMs });
    },
    clear() {
      clips = [];
    },
    get count() {
      return clips.length;
    },
    draw(ctx, dt) {
      for (let i = clips.length - 1; i >= 0; i--) {
        const c = clips[i];
        c.t += dt * 1000;
        if (!c.s.loop && c.t >= c.s.total) clips.splice(i, 1);
      }
      for (const c of clips) {
        if (c.t < 0) continue;
        let t = c.s.loop ? c.t % c.s.total : c.t, f;
        for (f of c.s.frames) {
          if (t < f.ms) break;
          t -= f.ms;
        }
        // snap to the scaled pixel grid so the sheet's pixels line up with the sprites'
        const x = Math.round((c.x - c.s.pivot[0] * scale) / scale) * scale;
        const y = Math.round((c.y - c.s.pivot[1] * scale) / scale) * scale;
        ctx.drawImage(c.s.img, f.x, f.y, f.width, f.height, x, y, f.width * scale, f.height * scale);
      }
    },
  };
}
