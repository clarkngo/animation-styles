// Background music for the prototypes: recorded CC0 tracks from OpenGameArt, looped seamlessly with Web Audio.
// Each page's music/SOURCE.md names its track, author, license and loop points.
//
// Two ways to use it (load this file with a plain <script src="../lib/bgm.js"></script>):
//
//   BGM.toggle({ src, len, loopStart, gain, credit, pos })
//     For a page with no sound of its own. Adds a "♪ Music" button beside the page's "← Styles" link (or in a
//     corner if there is none). Music is off until it is turned on,
//     and the choice is shared by every prototype that uses this button, so turning it on once means the next
//     prototype starts its music with your first click or key press.
//
//   BGM.loopTrack({ src, len, loopStart, gain })
//     The bare player, for a page with its own music button or timeline. Call load(ctx) first, then
//     play(ctx, destination, offsetSeconds) and stop(ctx).
//
// len is the track's true length in seconds and loopStart where each repeat begins; both come from SOURCE.md.
(() => {
  const KEY = "animation-styles-music";

  function loopTrack(o) {
    let buf = null, loading = null, src = null, g = null;
    return {
      get ready() { return !!buf; },
      get playing() { return !!src; },
      load(ctx) {
        return (loading ??= fetch(o.src)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
          .then((a) => ctx.decodeAudioData(a))
          .then((b) => (buf = b)));
      },
      play(ctx, dest, offset = 0, fade = 0.8) {
        if (!buf) return false;
        this.stop(ctx, 0.05);
        const len = Math.min(o.len || buf.duration, buf.duration), ls = o.loopStart || 0;
        const pad = Math.max(0, Math.min(0.06, buf.duration - len)); // MP3 padding a decoder left in, if any
        let at = offset;
        if (at >= len) at = ls + ((at - ls) % (len - ls));
        src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        src.loopStart = pad + ls; src.loopEnd = pad + len;
        g = ctx.createGain();
        const t = ctx.currentTime + 0.03;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain ?? 0.4, t + fade);
        src.connect(g).connect(dest); src.start(t, pad + at);
        return true;
      },
      stop(ctx, fade = 0.5) {
        if (!src) return;
        const t = ctx.currentTime, gg = g.gain;
        gg.cancelScheduledValues(t); gg.setValueAtTime(gg.value, t); gg.linearRampToValueAtTime(0, t + fade);
        src.stop(t + fade + 0.05); src = null;
      },
    };
  }

  function toggle(o) {
    const tr = loopTrack(o);
    let ctx = null, on = false;
    try { on = localStorage.getItem(KEY) === "on"; } catch {}
    const b = document.createElement("button");
    b.type = "button"; b.className = "bgm-toggle";
    if (o.credit) b.title = `Music: ${o.credit}`;
    // Sit beside the page's own "← Styles" link and borrow its look, so the button never covers the page.
    // Pages without that link get a small floating button in a corner instead.
    const link = document.querySelector(o.anchor || 'a[href="../"]');
    if (link) {
      const cs = getComputedStyle(link), st = b.style;
      for (const p of ["font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing", "text-transform",
        "color", "background-color", "background-image", "border-top", "border-right", "border-bottom", "border-left",
        "border-radius", "padding-top", "padding-right", "padding-bottom", "padding-left", "box-shadow", "text-decoration-line"])
        st.setProperty(p, cs.getPropertyValue(p));
      Object.assign(st, { cursor: "pointer", marginLeft: "10px", verticalAlign: "middle", whiteSpace: "nowrap", flex: "none" });
    } else {
      const pos = Object.assign({ left: "12px", bottom: "calc(12px + env(safe-area-inset-bottom))" }, o.pos || {});
      Object.assign(b.style, {
        position: "fixed", zIndex: 9999, font: "600 13px/1 system-ui, -apple-system, sans-serif",
        padding: "8px 12px", minHeight: "34px", borderRadius: "999px", border: "1px solid rgba(255,255,255,.35)",
        background: "rgba(20,18,24,.72)", color: "#fff", cursor: "pointer", boxShadow: "0 2px 10px rgba(0,0,0,.25)", ...pos,
      });
    }
    // On a phone the top bars are tight, so the button shrinks to the ♪ alone (dimmed while off).
    const narrow = matchMedia("(max-width: 640px)");
    const render = () => {
      b.textContent = narrow.matches ? "♪" : on ? "♪ Music on" : "♪ Music off";
      b.setAttribute("aria-label", "Music"); b.setAttribute("aria-pressed", String(on));
      b.style.opacity = on ? "1" : narrow.matches ? ".45" : ".75";
      b.style.minWidth = narrow.matches ? "28px" : "";
    };
    narrow.addEventListener?.("change", render);
    const start = () => {
      if (!on) return;
      try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch { return; }
      if (tr.playing) return;
      if (tr.ready) tr.play(ctx, ctx.destination);
      else tr.load(ctx).then(() => { if (on && !tr.playing) tr.play(ctx, ctx.destination, 0, 1.5); })
        .catch(() => { b.title = "The music could not load"; });
    };
    b.addEventListener("click", () => {
      on = !on;
      try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {}
      if (on) start(); else if (ctx) tr.stop(ctx);
      render();
    });
    // browsers only start sound from a gesture: if music was left on, the first click or key press starts it
    const first = (e) => { if (e.target !== b) start(); };
    addEventListener("pointerdown", first, { once: true }); addEventListener("keydown", first, { once: true });
    document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); });
    render();
    if (link) link.insertAdjacentElement("afterend", b);
    else { const add = () => document.body.appendChild(b); document.body ? add() : addEventListener("DOMContentLoaded", add); }
    return { button: b, track: tr };
  }

  window.BGM = { loopTrack, toggle };
})();
