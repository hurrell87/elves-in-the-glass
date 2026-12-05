// Elves in the Glass v3.0.0
// A holiday surprise for any Home Assistant dashboard screen (wall tablet, Fire tablet, iPad, wall panel, PC).
// When motion is detected, three original elves pop up "inside" the screen, blow on the glass to fog it,
// press their hands on it, and one finger-writes a live countdown to Christmas (or your own message for the day).
// https://github.com/hurrell87/elves-in-the-glass  -  MIT License
//
// Settings (all optional) go on the end of the resource URL, for example:
//   /local/elves-in-the-glass.js?trigger=binary_sensor.hallway_motion&paths=/wall-dashboard
// Test any time: open your dashboard with ?elves=1 on the end, or run window.elfFog.play() in the browser console.
(() => {
  if (window.__elfFogLoaded) return;
  window.__elfFogLoaded = true;

  const VERSION = "3.0.0";

  // ---------- settings ----------
  let Q = new URLSearchParams();
  try { Q = new URL(import.meta.url).searchParams; } catch (e) {}
  const list = (v) => (v || "").split(",").map((s) => s.trim()).filter(Boolean);
  const num = (v, d) => { const n = parseFloat(v); return isFinite(n) ? n : d; };
  const reloadAt = (() => { const m = /^(\d{1,2}):(\d{2})$/.exec(Q.get("reload") || ""); return m ? [+m[1], +m[2]] : null; })();
  const CFG = {
    // What starts the show. Default "motion": a motion sensor is found automatically (see findMotion).
    // Or list your own: any motion/occupancy sensor (plays when it turns on), a button, an event entity, etc.
    trigger: list(Q.get("trigger") || "motion"),
    playButton: Q.get("button") || "input_button.elves_play",   // pressing this helper always starts the show
    messageEntity: Q.get("message") || "input_text.elf_message", // text helper for a custom message for the day
    paths: list(Q.get("paths")),                                  // dashboards where it plays; empty = every dashboard
    cooldownSec: num(Q.get("cooldown"), 60),                      // wait this long after a show ENDS before another
    xmas: { month: 12, day: 25, hour: num(Q.get("christmas_hour"), 0) }, // "Christmas morning" (0 = midnight)
    reloadAt,                                                     // optional nightly page refresh, e.g. reload=03:30
  };

  const getHass = () => { const ha = document.querySelector("home-assistant"); return ha && ha.hass; };
  const customText = (entity = CFG.messageEntity) => {
    const h = getHass(); const st = h && h.states[entity];
    const v = st && st.state && st.state !== "unknown" && st.state !== "unavailable" ? st.state.trim() : "";
    return v;
  };
  // split a typed message into one or two lines ("|" forces the break)
  const toLines = (text) => {
    text = String(text).trim();
    if (text.includes("|")) return text.split("|").map((t) => t.trim()).filter(Boolean).slice(0, 3);
    if (text.length <= 12 || !text.includes(" ")) return [text];
    const mid = text.length / 2;
    let best = -1;
    for (let i = 0; i < text.length; i++) if (text[i] === " " && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    return [text.slice(0, best), text.slice(best + 1)];
  };
  // live countdown to Christmas morning: "24d 10h 38m 12s"
  const xmasTarget = (now) => {
    const X = CFG.xmas;
    let t = new Date(now.getFullYear(), X.month - 1, X.day, X.hour);
    const endOfDay = new Date(now.getFullYear(), X.month - 1, X.day + 1);
    if (now >= endOfDay) t = new Date(now.getFullYear() + 1, X.month - 1, X.day, X.hour);
    return t;
  };
  const countdownText = (ms = Date.now()) => {
    const now = new Date(ms), diff = xmasTarget(now) - now;
    if (diff <= 0) return null;
    const s = Math.floor(diff / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (d ? d + "d " : "") + h + "h " + m + "m " + sec + "s";
  };
  const countdownLines = (ms) => {
    const c = countdownText(ms);
    return c ? [c, "til Christmas!"] : ["Merry", "Christmas!"];
  };
  const pickMessage = (ms) => {
    const c = customText();
    return c ? toLines(c) : countdownLines(ms);
  };

  // ---------- helpers ----------
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const svgURL = (s) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);

  // ---------- original elf artwork (shaded "doll" look) ----------
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
  const lit = (c, t) => mix(c, "#ffffff", t);
  const drk = (c, t) => mix(c, "#000000", t);

  const SVG_DEFS = (o) => `
<filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.5"/></filter>
<filter id="soft2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4"/></filter>
<filter id="felt" x="0" y="0" width="100%" height="100%">
 <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="3" seed="7" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.3 0.75" result="d"/>
 <feComposite in="d" in2="SourceGraphic" operator="in" result="t"/>
 <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="t"/></feMerge></filter>
<filter id="skintex" x="0" y="0" width="100%" height="100%">
 <feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="2" seed="3" result="n"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 -0.6 0.32" result="d"/>
 <feComposite in="d" in2="SourceGraphic" operator="in" result="t"/>
 <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="t"/></feMerge></filter>
<radialGradient id="gSkin" cx="42%" cy="36%" r="68%"><stop offset="0" stop-color="${lit(o.skin, 0.28)}"/><stop offset=".55" stop-color="${o.skin}"/><stop offset="1" stop-color="${drk(o.skin, 0.28)}"/></radialGradient>
<radialGradient id="gPuff" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="${lit(o.skin, 0.35)}"/><stop offset=".6" stop-color="${o.skin}"/><stop offset="1" stop-color="${drk(o.skin, 0.12)}"/></radialGradient>
<radialGradient id="gEar" cx="35%" cy="40%" r="75%"><stop offset="0" stop-color="${lit(o.skin, 0.15)}"/><stop offset="1" stop-color="${drk(o.skin, 0.3)}"/></radialGradient>
<radialGradient id="gNose" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="${lit(o.nose, 0.45)}"/><stop offset=".5" stop-color="${o.nose}"/><stop offset="1" stop-color="${drk(o.nose, 0.3)}"/></radialGradient>
<radialGradient id="gCheek" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff6f7d" stop-opacity=".5"/><stop offset="1" stop-color="#ff6f7d" stop-opacity="0"/></radialGradient>
<linearGradient id="gHat" x1="0" y1="0" x2="1" y2=".4"><stop offset="0" stop-color="${lit(o.hat, 0.22)}"/><stop offset=".45" stop-color="${o.hat}"/><stop offset="1" stop-color="${drk(o.hat, 0.4)}"/></linearGradient>
<linearGradient id="gBand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lit(o.band, 0.3)}"/><stop offset=".5" stop-color="${o.band}"/><stop offset="1" stop-color="${drk(o.band, 0.3)}"/></linearGradient>
<linearGradient id="gTunic" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${lit(o.tunic, 0.15)}"/><stop offset="1" stop-color="${drk(o.tunic, 0.4)}"/></linearGradient>
<radialGradient id="gSclera" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="#ffffff"/><stop offset=".75" stop-color="#eef0f2"/><stop offset="1" stop-color="#b9bcc4"/></radialGradient>
<radialGradient id="gIris" cx="50%" cy="62%" r="60%"><stop offset="0" stop-color="${lit(o.iris, 0.45)}"/><stop offset=".55" stop-color="${o.iris}"/><stop offset=".9" stop-color="${drk(o.iris, 0.55)}"/><stop offset="1" stop-color="#140c08"/></radialGradient>
<radialGradient id="gBall" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="${o.tip}"/><stop offset="1" stop-color="${drk(o.tip, 0.45)}"/></radialGradient>
<radialGradient id="gHair" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${lit(o.hair, 0.3)}"/><stop offset=".6" stop-color="${o.hair}"/><stop offset="1" stop-color="${drk(o.hair, 0.45)}"/></radialGradient>
<radialGradient id="gMouth" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#7a2530"/><stop offset="1" stop-color="#2b080d"/></radialGradient>
<clipPath id="eyeL"><ellipse cx="92" cy="170" rx="16" ry="19"/></clipPath>
<clipPath id="eyeR"><ellipse cx="148" cy="170" rx="16" ry="19"/></clipPath>
<clipPath id="hatClip"><path d="${HAT}"/></clipPath>`;

  const HAT = "M40 124 C 46 60, 96 16, 160 20 C 204 23, 228 56, 216 92 C 206 72, 190 60, 168 64 C 186 82, 196 104, 200 124 Z";

  function eye(cx, clip, lid, o) {
    // lid: 0 open .. 1 closed
    const top = 151, lidY = top + 38 * lid;
    const lidPath = `M${cx - 18} ${top - 2} H${cx + 18} V${lidY} Q${cx} ${lidY + 7 - lid * 4} ${cx - 18} ${lidY} Z`;
    return `<ellipse cx="${cx}" cy="172" rx="21" ry="24" fill="${drk(o.skin, 0.35)}" opacity=".35" filter="url(#soft)"/>
<g clip-path="url(#${clip})">
 <ellipse cx="${cx}" cy="170" rx="16" ry="19" fill="url(#gSclera)"/>
 <circle cx="${cx + 2}" cy="174" r="11" fill="url(#gIris)"/>
 <circle cx="${cx + 2}" cy="174" r="5.2" fill="#0b0604"/>
 <ellipse cx="${cx}" cy="158" rx="16" ry="6" fill="#000" opacity=".18" filter="url(#soft2)"/>
 <ellipse cx="${cx - 2}" cy="168" rx="4.2" ry="3.2" fill="#fff" transform="rotate(-25 ${cx - 2} 168)"/>
 <circle cx="${cx + 6}" cy="179" r="1.6" fill="#fff" opacity=".85"/>
 ${lid > 0 ? `<path d="${lidPath}" fill="${o.skin}"/><path d="${lidPath}" fill="url(#gSkin)" opacity=".6"/>` : ""}
</g>
<path d="M${cx - 17} ${lid > 0 ? lidY : 166} Q${cx} ${(lid > 0 ? lidY : 150) + (lid > 0.9 ? 7 : -2)} ${cx + 17} ${lid > 0 ? lidY : 166}" fill="none" stroke="#3a2418" stroke-width="${lid > 0.9 ? 2.6 : 2.2}" stroke-linecap="round" opacity=".85"/>`;
  }

  function elfSVG(o, mode) {
    const blow = mode === "blow", blink = mode === "blink";
    const lid = blink ? 1 : blow ? 0.42 : 0.12;
    const stripes = o.stripe
      ? `<g clip-path="url(#hatClip)" opacity=".92">${[...Array(9)].map((_, i) =>
          `<rect x="${i * 34 - 40}" y="-20" width="14" height="200" fill="${o.stripe}" transform="rotate(32 ${i * 34 - 40} 0)"/>`).join("")}
          <path d="${HAT}" fill="url(#gHat)" opacity=".55" style="mix-blend-mode:multiply"/></g>`
      : "";
    const mouths = {
      o: `<ellipse cx="120" cy="226" rx="13" ry="16" fill="url(#gMouth)"/><ellipse cx="120" cy="235" rx="8" ry="5" fill="#d9606c"/>
          <ellipse cx="120" cy="226" rx="13" ry="16" fill="none" stroke="${drk(o.nose, 0.15)}" stroke-width="3"/>`,
      grin: `<path d="M92 212 Q120 248 148 212 Q120 222 92 212Z" fill="url(#gMouth)"/><path d="M97 214 Q120 222 143 214 L140 221 Q120 228 100 221Z" fill="#f7f3ee"/>
          <path d="M92 212 Q120 248 148 212" fill="none" stroke="${drk(o.nose, 0.2)}" stroke-width="3" stroke-linecap="round"/>`,
      teeth: `<path d="M96 213 Q120 238 144 213" fill="none" stroke="${drk(o.nose, 0.35)}" stroke-width="5" stroke-linecap="round"/>
          <rect x="110" y="217" width="9" height="10" rx="2.5" fill="#fbf8f2" stroke="#d8cfc2"/><rect x="121" y="217" width="9" height="10" rx="2.5" fill="#fbf8f2" stroke="#d8cfc2"/>`,
    };
    const mouth = blow
      ? `<ellipse cx="120" cy="228" rx="10" ry="9" fill="url(#gMouth)"/><ellipse cx="120" cy="228" rx="11" ry="10" fill="none" stroke="${mix(o.nose, "#c0505c", 0.5)}" stroke-width="5"/>
         <ellipse cx="117" cy="222" rx="4" ry="1.6" fill="#fff" opacity=".5"/>`
      : mouths[o.mouth];
    const cheeks = blow
      ? `<ellipse cx="66" cy="208" rx="34" ry="30" fill="url(#gPuff)"/><ellipse cx="174" cy="208" rx="34" ry="30" fill="url(#gPuff)"/>
         <circle cx="68" cy="210" r="24" fill="url(#gCheek)"/><circle cx="172" cy="210" r="24" fill="url(#gCheek)"/>
         <ellipse cx="58" cy="198" rx="9" ry="6" fill="#fff" opacity=".35" filter="url(#soft2)"/><ellipse cx="182" cy="198" rx="9" ry="6" fill="#fff" opacity=".35" filter="url(#soft2)"/>`
      : `<circle cx="76" cy="204" r="20" fill="url(#gCheek)"/><circle cx="164" cy="204" r="20" fill="url(#gCheek)"/>`;
    const brows = o.worried && !blow
      ? `M74 141 Q90 129 108 142 M132 142 Q150 129 166 141`
      : blow ? `M74 136 Q90 132 106 139 M134 139 Q150 132 166 136` : `M74 139 Q90 131 106 137 M134 137 Q150 131 166 139`;
    const glasses = o.glasses
      ? `<g fill="none"><circle cx="92" cy="170" r="24" stroke="${drk("#8a6a3a", 0.3)}" stroke-width="5"/><circle cx="148" cy="170" r="24" stroke="${drk("#8a6a3a", 0.3)}" stroke-width="5"/>
         <circle cx="92" cy="170" r="24" stroke="#e7c98d" stroke-width="1.6" stroke-dasharray="20 130" stroke-dashoffset="-95"/><circle cx="148" cy="170" r="24" stroke="#e7c98d" stroke-width="1.6" stroke-dasharray="20 130" stroke-dashoffset="-95"/>
         <path d="M116 166 Q120 160 124 166" stroke="${drk("#8a6a3a", 0.3)}" stroke-width="4"/></g>
         <path d="M76 156 L98 150 L84 186 Z" fill="#fff" opacity=".16"/><path d="M132 156 L154 150 L140 186 Z" fill="#fff" opacity=".16"/>`
      : "";
    const freckles = o.freckles
      ? `<g fill="${drk(o.skin, 0.3)}" opacity=".5">${[[84, 199], [93, 206], [76, 207], [86, 212], [156, 199], [147, 206], [164, 207], [154, 212]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8"/>`).join("")}</g>`
      : "";
    const tip = o.pompom
      ? `<circle cx="216" cy="94" r="16" fill="url(#gBall)" filter="url(#felt)"/>`
      : `<circle cx="216" cy="95" r="12" fill="url(#gBall)"/><path d="M209 99 h14" stroke="${drk(o.tip, 0.6)}" stroke-width="3" stroke-linecap="round"/><ellipse cx="212" cy="89" rx="3" ry="2" fill="#fff" opacity=".9"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 300"><defs>${SVG_DEFS(o)}</defs>
<path d="M14 300 C 24 250, 66 234, 120 234 C 174 234, 216 250, 226 300 Z" fill="url(#gTunic)" filter="url(#felt)"/>
<path d="M68 246 L84 266 L98 249 L112 270 L120 251 L128 270 L142 249 L156 266 L172 246 Q120 230 68 246Z" fill="url(#gBand)" filter="url(#felt)"/>
<ellipse cx="120" cy="240" rx="58" ry="10" fill="#000" opacity=".35" filter="url(#soft)"/>
<circle cx="120" cy="285" r="6" fill="url(#gBall)"/>
<path d="M56 150 L8 124 Q14 160 52 192 Z" fill="url(#gEar)"/><path d="M50 156 L22 136 Q28 160 50 180 Z" fill="${drk(o.skin, 0.25)}" opacity=".45" filter="url(#soft2)"/>
<path d="M184 150 L232 124 Q226 160 188 192 Z" fill="url(#gEar)"/><path d="M190 156 L218 136 Q212 160 190 180 Z" fill="${drk(o.skin, 0.25)}" opacity=".45" filter="url(#soft2)"/>
<ellipse cx="120" cy="174" rx="72" ry="70" fill="url(#gSkin)" filter="url(#skintex)"/>
<ellipse cx="96" cy="128" rx="40" ry="18" fill="#fff" opacity=".12" filter="url(#soft)"/>
${cheeks}
${eye(92, "eyeL", lid, o)}${eye(148, "eyeR", lid, o)}
${glasses}
<path d="${brows}" fill="none" stroke="${o.brow}" stroke-width="5.5" stroke-linecap="round" opacity=".9"/>
${freckles}
<ellipse cx="120" cy="206" rx="16" ry="9" fill="#000" opacity=".18" filter="url(#soft2)"/>
<ellipse cx="120" cy="197" rx="15" ry="12" fill="url(#gNose)"/>
<ellipse cx="115" cy="192" rx="5" ry="3.2" fill="#fff" opacity=".7" filter="url(#soft2)"/>
${mouth}
<g>${[56, 76, 96, 116, 136, 156, 178].map((x, i) => `<circle cx="${x + 4}" cy="${134 + (i % 2) * 5}" r="13" fill="url(#gHair)"/>`).join("")}</g>
<ellipse cx="120" cy="140" rx="78" ry="10" fill="#000" opacity=".38" filter="url(#soft)"/>
<path d="${HAT}" fill="url(#gHat)" filter="url(#felt)"/>${stripes}
<path d="M150 30 C 120 50, 100 80, 96 112" fill="none" stroke="#000" stroke-width="6" opacity=".18" filter="url(#soft)"/>
<path d="M186 70 C 176 80, 172 96, 176 112" fill="none" stroke="#000" stroke-width="5" opacity=".22" filter="url(#soft)"/>
<rect x="36" y="110" width="168" height="26" rx="13" fill="url(#gBand)" filter="url(#felt)"/>
${o.zig ? `<path d="M44 123 l10 -6 l10 6 l10 -6 l10 6 l10 -6 l10 6 l10 -6 l10 6 l10 -6 l10 6 l10 -6 l10 6 l10 -6 l10 6 l10 -6" fill="none" stroke="${o.zig}" stroke-width="3" stroke-linecap="round"/>` : ""}
${tip}
</svg>`;
  }

  // flat hand pressed on the glass
  function handSVG(o, flip) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 150"><defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${lit(o.skin, 0.2)}"/><stop offset="1" stop-color="${drk(o.skin, 0.25)}"/></linearGradient>
<radialGradient id="p" cx="50%" cy="55%" r="50%"><stop offset="0" stop-color="${lit(o.skin, 0.45)}"/><stop offset="1" stop-color="${lit(o.skin, 0.45)}" stop-opacity="0"/></radialGradient>
<linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lit(o.tunic, 0.15)}"/><stop offset="1" stop-color="${drk(o.tunic, 0.4)}"/></linearGradient>
</defs><g transform="${flip ? "translate(120 0) scale(-1 1)" : ""}">
<g fill="url(#g)" stroke="${drk(o.skin, 0.3)}" stroke-width="1.6">
<rect x="22" y="14" width="18" height="66" rx="9"/><rect x="42" y="4" width="18" height="74" rx="9"/>
<rect x="62" y="8" width="18" height="70" rx="9"/><rect x="82" y="22" width="16" height="58" rx="8"/>
<rect x="-2" y="64" width="44" height="18" rx="9" transform="rotate(-38 20 73)"/>
<rect x="20" y="56" width="80" height="74" rx="32"/></g>
<ellipse cx="60" cy="94" rx="30" ry="26" fill="url(#p)"/>
<g fill="${lit(o.skin, 0.55)}" opacity=".7"><ellipse cx="31" cy="22" rx="6" ry="7"/><ellipse cx="51" cy="12" rx="6" ry="7"/><ellipse cx="71" cy="16" rx="6" ry="7"/><ellipse cx="90" cy="30" rx="5" ry="6"/></g>
<g stroke="${drk(o.skin, 0.25)}" stroke-width="1.2" opacity=".5"><path d="M24 48h14M44 44h14M64 44h14M84 50h12"/></g>
<rect x="18" y="122" width="84" height="28" rx="8" fill="url(#c)"/></g></svg>`;
  }

  // pointing hand: wrist at (50,165), fingertip at (49,8)
  function pointSVG(o) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 170"><defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${lit(o.skin, 0.25)}"/><stop offset=".55" stop-color="${o.skin}"/><stop offset="1" stop-color="${drk(o.skin, 0.32)}"/></linearGradient>
<radialGradient id="n" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${lit(o.skin, 0.35)}"/></radialGradient>
<linearGradient id="c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${lit(o.tunic, 0.2)}"/><stop offset="1" stop-color="${drk(o.tunic, 0.45)}"/></linearGradient>
<filter id="s"><feGaussianBlur stdDeviation="2"/></filter></defs>
<rect x="18" y="74" width="66" height="78" rx="28" fill="url(#g)" stroke="${drk(o.skin, 0.3)}" stroke-width="1.5"/>
<g fill="url(#g)" stroke="${drk(o.skin, 0.3)}" stroke-width="1.5"><rect x="56" y="76" width="20" height="26" rx="10"/><rect x="62" y="96" width="20" height="24" rx="10"/><rect x="60" y="116" width="18" height="22" rx="9"/></g>
<path d="M22 112 Q14 92 30 84 Q44 80 52 96" fill="url(#g)" stroke="${drk(o.skin, 0.3)}" stroke-width="1.5"/>
<rect x="39" y="6" width="21" height="92" rx="10.5" fill="url(#g)" stroke="${drk(o.skin, 0.3)}" stroke-width="1.5"/>
<ellipse cx="49" cy="15" rx="6" ry="7" fill="url(#n)" opacity=".9"/>
<g stroke="${drk(o.skin, 0.3)}" stroke-width="1.2" opacity=".55" fill="none"><path d="M42 40 q7 3 14 0M42 64 q7 3 14 0"/></g>
<ellipse cx="44" cy="50" rx="3" ry="22" fill="#fff" opacity=".22" filter="url(#s)"/>
<rect x="20" y="140" width="62" height="30" rx="8" fill="url(#c)"/>
</svg>`;
  }

  const ELVES = [
    { id: "a", skin: "#f3c5a3", nose: "#eea287", hair: "#b8562a", brow: "#7a3a1a", iris: "#4e7a3a",
      hat: "#2c7a46", band: "#e2ad2a", zig: "#2c7a46", tunic: "#2c7a46", tip: "#e9b62b",
      mouth: "o", worried: true, freckles: true },
    { id: "b", skin: "#9a6342", nose: "#80503a", hair: "#2a1a12", brow: "#1d120c", iris: "#5a3a22",
      hat: "#1b8a84", stripe: "#f1e7d1", band: "#f1e7d1", tunic: "#1b6a8a", tip: "#f6efe0",
      mouth: "grin", pompom: true },
    { id: "c", skin: "#f0d0b3", nose: "#e6a189", hair: "#e4ddd2", brow: "#a89c8c", iris: "#3c6d9a",
      hat: "#dc9f22", stripe: "#2c7a46", band: "#2c7a46", tunic: "#743c8a", tip: "#e9b62b",
      mouth: "teeth", glasses: true },
  ];
  const IMG = {};
  ELVES.forEach((e) => {
    ["normal", "blow", "blink"].forEach((m) => (IMG[e.id + "_" + m] = svgURL(elfSVG(e, m))));
    IMG[e.id + "L"] = svgURL(handSVG(e, false));
    IMG[e.id + "R"] = svgURL(handSVG(e, true));
    IMG[e.id + "P"] = svgURL(pointSVG(e));
  });
  const imgCache = {};
  const loadImg = (src) => imgCache[src] || (imgCache[src] = new Promise((res) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src;
  }));

  // handwriting font (falls back to a system cursive if offline)
  const FONT = "'Gloria Hallelujah', 'Comic Sans MS', 'Chalkboard SE', cursive";
  try {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Gloria+Hallelujah&display=swap";
    document.head.appendChild(l);
  } catch (e) {}

  const CSS = `
#elf-fog{position:fixed;inset:0;z-index:2147483647;overflow:hidden;cursor:pointer;-webkit-tap-highlight-color:transparent}
#elf-fog .dim{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 60%,rgba(10,22,36,.3),rgba(4,10,18,.62));opacity:0;transition:opacity .8s}
#elf-fog .elf{position:absolute;will-change:transform;filter:blur(.5px) drop-shadow(0 18px 24px rgba(0,0,0,.45))}
#elf-fog .elf img{position:absolute;left:0;top:0;width:100%;opacity:0}
#elf-fog .elf img.normal{position:relative}
#elf-fog .elf[data-m=normal] img.normal,#elf-fog .elf[data-m=blow] img.blow,#elf-fog .elf[data-m=blink] img.blink{opacity:1}
#elf-fog canvas{position:absolute;inset:0;width:100%;height:100%}
#elf-fog .hand{position:absolute;opacity:0;transform:rotate(var(--r)) scale(1.25);transition:opacity .3s,transform .35s cubic-bezier(.3,1.4,.5,1)}
#elf-fog .hand.on{opacity:1;transform:rotate(var(--r)) scale(1)}
#elf-fog .hand.off{opacity:0;transform:rotate(var(--r)) scale(.9) translateY(30px);transition:opacity .5s,transform .6s}
#elf-fog .puff{position:absolute;border-radius:50%;pointer-events:none;background:radial-gradient(circle,rgba(240,247,252,.75) 0,rgba(240,247,252,.35) 40%,rgba(240,247,252,0) 70%);animation:elfPuff 1.3s ease-out forwards}
@keyframes elfPuff{0%{transform:translate(-50%,-50%) scale(.25);opacity:.9}100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(2.6);opacity:0}}
`;

  let running = null;
  let lastEnd = 0;

  async function play(customMsg) {
    if (running) return;
    running = {};
    const custom = !!customMsg || !!customText();
    const T_BLOW = 1900, T_WRITE = 4700, PER = 250, SPACE = 140, GAP = 480;
    // written countdown is timed for when the first line finishes
    const msg = customMsg ? (Array.isArray(customMsg) ? customMsg : toLines(customMsg)) : pickMessage(Date.now() + T_WRITE + 13 * PER);
    const live = !custom && !!countdownText();
    const W = window.innerWidth, H = window.innerHeight, S = Math.min(W, H);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const portrait = H > W;

    const imgs = {};
    await Promise.all(Object.entries(IMG).map(async ([k, v]) => (imgs[k] = await loadImg(v))));
    try { await Promise.race([document.fonts.load(`64px 'Gloria Hallelujah'`), new Promise((r) => setTimeout(r, 1200))]); } catch (e) {}

    if (!document.getElementById("elf-fog-css")) {
      const st = document.createElement("style"); st.id = "elf-fog-css"; st.textContent = CSS; document.head.appendChild(st);
    }
    const root = document.createElement("div");
    root.id = "elf-fog";
    root.innerHTML = `<div class="dim"></div>`;
    document.body.appendChild(root);
    const dim = root.firstChild;

    // ---- elves (inside the screen, behind the glass) ----
    const mkElf = (id, w, x, show, delay, z) => {
      const h = w * 1.25, top = H - h * show;
      const d = document.createElement("div");
      d.className = "elf"; d.dataset.m = "normal";
      d.style.cssText = `left:${x}px;top:${top}px;width:${w}px;z-index:${z};transform:translateY(${h * 1.1}px)`;
      d.innerHTML = ["normal", "blow", "blink"].map((m) => `<img class="${m}" src="${IMG[id + "_" + m]}">`).join("");
      root.appendChild(d);
      return { id, el: d, w, h, x, top, delay, rise: 0, lean: 0, lift: 0, scale: 1, tilt: 0, out: 0,
        nextBlink: 2500 + Math.random() * 2000, blinkUntil: 0, mode: "normal",
        mouth: () => [x + w * 0.5, top + h * (226 / 300)] };
    };
    const kz = Math.max(0.68, Math.min(1, W / (H * 1.6)));
    const wA = S * kz * (portrait ? 0.82 : 0.6), wB = S * kz * (portrait ? 0.78 : 0.56), wC = S * kz * (portrait ? 0.74 : 0.5);
    const A = mkElf("a", wA, -S * 0.06, 0.95, 0, 1);
    const B = mkElf("b", wB, W - wB + S * 0.05, 0.93, 200, 1);
    const C = mkElf("c", wC, W / 2 - wC / 2, 0.9, 420, 3);
    const elves = [A, B, C];

    // ---- pressed hands (A and B) ----
    const hands = [];
    [[A, "aL", 0.04, 0.06, 0.22, -14], [A, "aR", 0.74, 0.03, 0.22, 12], [B, "bL", 0.0, 0.08, 0.2, -10], [B, "bR", 0.76, 0.1, 0.2, 16]]
      .forEach(([E, k, fx_, fy, s, rot]) => {
        const size = E.w * s * 1.7, x = E.x + E.w * fx_ - size * 0.1, y = E.top + E.h * 0.26 + E.h * fy;
        const el = document.createElement("img");
        el.className = "hand"; el.src = IMG[k];
        el.style.cssText = `left:${x}px;top:${y}px;width:${size}px;--r:${rot}deg;z-index:4`;
        root.appendChild(el);
        hands.push({ el, x, y, size, rot, k });
      });

    // ---- writer's arm (inside the glass too) ----
    const arm = document.createElement("canvas");
    arm.width = W * dpr; arm.height = H * dpr; arm.style.zIndex = "2";
    root.appendChild(arm);
    const ax = arm.getContext("2d"); ax.scale(dpr, dpr);

    // ---- the fogged glass ----
    const cv = document.createElement("canvas");
    cv.width = W * dpr; cv.height = H * dpr; cv.style.zIndex = "5"; cv.style.opacity = "0";
    root.appendChild(cv);
    const fx = cv.getContext("2d"); fx.scale(dpr, dpr);
    fx.fillStyle = "rgba(214,226,236,0.5)"; fx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const x = rnd(0, W), y = rnd(0, H), r = rnd(S * 0.05, S * 0.25);
      const g = fx.createRadialGradient(x, y, 0, x, y, r), a = rnd(0.04, 0.12);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, "rgba(255,255,255,0)");
      fx.fillStyle = g; fx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const vg = fx.createRadialGradient(W / 2, H / 2, S * 0.3, W / 2, H / 2, Math.hypot(W, H) / 1.6);
    vg.addColorStop(0, "rgba(240,246,250,0)"); vg.addColorStop(1, "rgba(240,246,250,0.22)");
    fx.fillStyle = vg; fx.fillRect(0, 0, W, H);
    for (let i = 0; i < 1600; i++) {
      fx.fillStyle = Math.random() < 0.6 ? "rgba(255,255,255,.35)" : "rgba(150,170,185,.18)";
      fx.beginPath(); fx.arc(rnd(0, W), rnd(0, H), rnd(0.4, 1.9), 0, 7); fx.fill();
    }
    const erase = (fn) => { fx.save(); fx.globalCompositeOperation = "destination-out"; fn(); fx.restore(); };
    const baseFog = document.createElement("canvas");
    baseFog.width = cv.width; baseFog.height = cv.height;
    baseFog.getContext("2d").drawImage(cv, 0, 0);

    // ---- message mask + finger paths ----
    const mk = document.createElement("canvas");
    mk.width = W; mk.height = H;
    const mx = mk.getContext("2d");
    let fs = S * (msg.length > 1 ? 0.15 : 0.19);
    mx.font = `${fs}px ${FONT}`;
    const maxW = W * (portrait ? 0.86 : 0.66);
    const widest = Math.max(...msg.map((t) => mx.measureText(t).width));
    if (widest > maxW) fs *= maxW / widest;
    mx.font = `${fs}px ${FONT}`;
    mx.textBaseline = "middle";
    const lh = fs * 1.14;
    const top0 = portrait ? H * 0.1 : H * 0.05;
    const letters = [], lineBoxes = [];
    msg.forEach((t, li) => {
      const tw = mx.measureText(t).width;
      const x0 = (W - tw) / 2 + (li % 2 ? fs * 0.2 : -fs * 0.12);
      const y = top0 + lh * 0.55 + li * lh;
      mx.save();
      mx.translate(x0, y);
      mx.fillStyle = "#000"; mx.strokeStyle = "#000"; mx.lineJoin = "round"; mx.lineCap = "round";
      mx.lineWidth = fs * 0.075; mx.shadowColor = "#000"; mx.shadowBlur = fs * 0.04;
      mx.strokeText(t, 0, 0); mx.fillText(t, 0, 0);
      mx.restore();
      lineBoxes.push({ x0, x1: x0 + tw, y });
      for (let i = 0; i < t.length; i++) {
        if (t[i] === " ") { letters.push({ space: true, line: li }); continue; }
        const a = mx.measureText(t.slice(0, i)).width, b = mx.measureText(t.slice(0, i + 1)).width;
        letters.push({ xs: x0 + a, xe: x0 + b, y0: y - lh * 0.56, y1: y + lh * 0.56, line: li });
      }
    });
    const mdata = mx.getImageData(0, 0, W, H).data;
    letters.forEach((L) => {
      if (L.space) return;
      L.cols = [];
      let prev = null;
      for (let x = Math.floor(L.xs - fs * 0.04); x <= L.xe + fs * 0.04; x += 3) {
        let t = -1, b = -1;
        if (x >= 0 && x < W) for (let y = Math.max(0, Math.floor(L.y0)); y < Math.min(H, L.y1); y += 2) {
          if (mdata[(y * W + x) * 4 + 3] > 120) { if (t < 0) t = y; b = y; }
        }
        const c = t < 0 ? prev : [x, t + fs * 0.03, b - fs * 0.03];
        if (c) { L.cols.push(c); prev = c; }
      }
      if (!L.cols.length) L.cols.push([(L.xs + L.xe) / 2, (L.y0 + L.y1) / 2, (L.y0 + L.y1) / 2]);
      L.strokes = Math.max(1.5, (L.xe - L.xs) / (fs * 0.22));
    });

    // ---- timeline ----
    let tt = T_WRITE;
    letters.forEach((L, i) => {
      if (i > 0 && letters[i - 1].line !== L.line) tt += GAP;
      L.t = tt; tt += L.space ? SPACE : PER;
    });
    const writeEnd = tt;
    const tOut = Math.max(writeEnd + (live ? 5000 : 3600), 11000), tEnd = tOut + 2600;

    // fog breath sources
    const sources = elves.map((E, i) => ({ E, t0: T_BLOW + i * 170, r: 0 }));
    const maxR = Math.hypot(W, H) * 0.85, feather = S * 0.18;

    // arm rig
    const seg = wC * 0.6;
    const handH = wC * 0.4, handW = handH * (100 / 170);
    const armW = wC * 0.17;
    const shoulder = () => [C.x + C.w * 0.8 + C.lean, C.top + C.h * 0.9 - C.lift + (1 - ease(C.rise)) * C.h * 1.1];
    const rest = () => { const [sx, sy] = shoulder(); return [sx + S * 0.05, H + S * 0.45]; };
    let tip = rest();
    const drips = [], dripped = new Set();
    let stage = 0, done = false, last = performance.now();

    const startDrips = (li) => {
      if (live && li === 0) return;
      const b = lineBoxes[li];
      const n = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) {
        const x = Math.round(rnd(b.x0 + fs * 0.2, b.x1 - fs * 0.2));
        for (let y = Math.round(b.y + lh * 0.7); y > b.y - lh * 0.4; y--) {
          if (y < 0 || y >= H || x < 0 || x >= W) break;
          if (mdata[(y * W + x) * 4 + 3] > 140) {
            drips.push({ x, y0: y, y, len: rnd(S * 0.05, S * 0.15), t0: performance.now() + rnd(100, 900), r: fs * rnd(0.03, 0.045) });
            break;
          }
        }
      }
    };
    const puff = (E) => {
      const [mx_, my_] = E.mouth();
      const p = document.createElement("div");
      const sz = S * rnd(0.08, 0.13);
      p.className = "puff";
      p.style.cssText = `left:${mx_ + rnd(-6, 6)}px;top:${my_}px;width:${sz}px;height:${sz}px;z-index:6;--dx:${rnd(-S * 0.12, S * 0.12)}px;--dy:${rnd(-S * 0.3, -S * 0.1)}px`;
      root.appendChild(p);
      setTimeout(() => p.remove(), 1400);
    };

    // keep screensavers / dimming from kicking in mid-show
    const keepAwake = setInterval(() => {
      ["pointermove", "mousemove"].forEach((type) => {
        try { const e = new MouseEvent(type, { bubbles: true, clientX: 1, clientY: 1 }); document.dispatchEvent(e); window.dispatchEvent(e); } catch (e) {}
      });
    }, 2500);
    // live ticking countdown on line 1
    let shownSec = -1;
    const lineStyle = (ctx) => { ctx.font = `${fs}px ${FONT}`; ctx.textBaseline = "middle"; ctx.fillStyle = "#000"; ctx.strokeStyle = "#000"; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.lineWidth = fs * 0.075; ctx.shadowColor = "#000"; ctx.shadowBlur = fs * 0.04; };
    const tickLive = () => {
      const txt = countdownText();
      if (!txt) return;
      const b = lineBoxes[0];
      // snap the redraw box to whole device pixels so no seam shows around it
      const sn = (v) => Math.round(v * dpr) / dpr;
      const bx = sn(Math.max(0, b.x0 - fs * 0.4)), bw = sn(Math.min(W, Math.max(b.x1, b.x0 + mx.measureText(txt).width) + fs * 0.6)) - bx;
      const by = sn(b.y - lh * 0.6), bh = sn(lh * 1.02);
      mx.clearRect(bx, by, bw, bh);
      mx.save(); lineStyle(mx); mx.translate(b.x0, b.y); mx.strokeText(txt, 0, 0); mx.fillText(txt, 0, 0); mx.restore();
      b.x1 = b.x0 + mx.measureText(txt).width;
      fx.save(); fx.beginPath(); fx.rect(bx, by, bw, bh); fx.clip();
      fx.clearRect(bx, by, bw, bh); fx.drawImage(baseFog, 0, 0, W, H);
      fx.globalCompositeOperation = "destination-out"; fx.drawImage(mk, 0, 0, W, H);
      fx.restore();
    };
    const finish = () => { if (done) return; done = true; clearInterval(keepAwake); root.remove(); running = null; lastEnd = Date.now(); };
    const quickExit = () => { root.style.transition = "opacity .45s"; root.style.opacity = "0"; setTimeout(finish, 480); };
    root.addEventListener("click", quickExit, { once: true });
    root.addEventListener("touchstart", quickExit, { once: true, passive: true });

    // target for the fingertip at time t
    const fingerTarget = (t) => {
      if (t < T_WRITE - 700 || t > writeEnd + 350) return rest();
      let cur = null, nxt = null;
      for (const L of letters) {
        if (L.space) continue;
        if (t >= L.t && t < L.t + PER) { cur = L; break; }
        if (L.t > t) { nxt = L; break; }
      }
      if (cur) {
        const p = (t - cur.t) / PER;
        const i = Math.min(cur.cols.length - 1, Math.floor(p * cur.cols.length));
        const [x, a, b] = cur.cols[i];
        return [x, a + (b - a) * (0.5 - 0.5 * Math.cos(p * Math.PI * 2 * cur.strokes))];
      }
      if (nxt) { const [x, a] = nxt.cols[0]; return [x, a]; }
      return rest();
    };

    const frame = (now) => {
      if (done) return;
      const t = now - T0, dt = Math.min(0.05, (now - last) / 1000); last = now;

      if (stage === 0) { dim.style.opacity = "1"; stage = 1; }

      // elves: rise, breathe in, bob, blink, duck
      elves.forEach((E, i) => {
        const rt = (t - E.delay) / 900;
        E.rise = Math.max(0, Math.min(1, rt));
        let mode = "normal";
        if (t > T_BLOW - 420 && t < T_BLOW + i * 170 + 1500) {
          const k = (t - (T_BLOW - 420)) / 420;
          E.scale = 1 + 0.035 * Math.min(1, k);
          if (t > T_BLOW - 120 + i * 170) mode = "blow";
        } else E.scale += (1 - E.scale) * Math.min(1, dt * 6);
        if (mode === "normal") {
          if (t > E.nextBlink) { E.blinkUntil = t + 140; E.nextBlink = t + 2200 + Math.random() * 2600; }
          if (t < E.blinkUntil) mode = "blink";
        }
        if (E.mode !== mode) { E.el.dataset.m = mode; E.mode = mode; }
        if (stage >= 4) E.out = Math.min(1, E.out + dt / 0.75);
        const back = (x) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
        const up = E.rise >= 1 ? 1 : back(E.rise);
        const bob = Math.sin(t / 900 + i * 1.7) * E.h * 0.008;
        const y = (1 - up) * E.h * 1.1 + bob - E.lift + Math.pow(E.out, 2) * E.h * 1.15;
        E.el.style.transform = `translate(${E.lean}px,${y}px) rotate(${E.tilt}deg) scale(${E.scale})`;
        E.el.style.transformOrigin = "50% 90%";
      });

      // breath fog blooming out of each mouth
      if (t > T_BLOW && stage === 1) {
        const parts = [];
        let all = true;
        sources.forEach((s) => {
          if (t < s.t0) { all = false; return; }
          const p = Math.min(1, (t - s.t0) / 1700);
          if (p < 1) all = false;
          s.r = ease(p) * maxR;
          if (!s.puffed) { s.puffed = 1; for (let k = 0; k < 6; k++) setTimeout(() => puff(s.E), k * 150); }
          const [x, y] = s.E.mouth();
          parts.push(`radial-gradient(circle at ${x}px ${y}px, #000 ${s.r}px, transparent ${s.r + feather}px)`);
        });
        const m = parts.join(",");
        cv.style.webkitMaskImage = m; cv.style.maskImage = m;
        cv.style.opacity = "1";
        if (all) { cv.style.webkitMaskImage = "none"; cv.style.maskImage = "none"; stage = 2; }
      }

      // hands press the glass and leave clear prints
      if (stage === 2 && t > 3700) {
        hands.forEach((h, i) => setTimeout(() => {
          h.el.classList.add("on");
          setTimeout(() => {
            if (!imgs[h.k] || done) return;
            erase(() => {
              fx.globalAlpha = 0.9;
              fx.translate(h.x + h.size / 2, h.y + h.size * 0.625);
              fx.rotate((h.rot * Math.PI) / 180);
              fx.scale(1.03, 1.03);
              fx.drawImage(imgs[h.k], -h.size / 2, -h.size * 0.625, h.size, h.size * 1.25);
            });
          }, 230);
        }, i * 140));
        stage = 3;
      }

      // writer: fingertip follows the letters
      const [tx, ty] = fingerTarget(t);
      const writing = t > T_WRITE - 40 && t < writeEnd + 100;
      const k = writing ? 20 : 6;
      tip[0] += (tx - tip[0]) * Math.min(1, dt * k);
      tip[1] += (ty - tip[1]) * Math.min(1, dt * k);
      // writer leans toward the finger and stands up if it can't reach
      C.lean += ((tip[0] - W / 2) * 0.12 - C.lean) * Math.min(1, dt * 3);
      C.tilt += ((tip[0] - W / 2) / W * -10 - C.tilt) * Math.min(1, dt * 3);
      let [sx, sy] = shoulder();
      const dist = Math.hypot(tip[0] - sx, tip[1] - sy) - handH * 0.9;
      const needLift = tip[1] < H ? Math.max(0, dist - seg * 1.9) : 0;
      C.lift += (Math.min(needLift, C.h * 0.55) - C.lift) * Math.min(1, dt * 4);
      [sx, sy] = shoulder();

      ax.clearRect(0, 0, W, H);
      if (t > T_WRITE - 900 && t < tOut + 600) {
        // hand direction: along the reach, biased upward
        let vx = tip[0] - sx, vy = tip[1] - sy; const vl = Math.hypot(vx, vy) || 1;
        let dx = vx / vl, dy = vy / vl - 0.9; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        const wx = tip[0] - dx * handH * (157 / 170), wy = tip[1] - dy * handH * (157 / 170);
        // two-bone IK shoulder -> elbow -> wrist
        let d = Math.hypot(wx - sx, wy - sy); const dd = Math.min(d, seg * 1.98);
        const base = Math.atan2(wy - sy, wx - sx);
        const bend = Math.acos(Math.max(-1, Math.min(1, dd / (2 * seg))));
        const e1 = [sx + Math.cos(base - bend) * seg, sy + Math.sin(base - bend) * seg];
        const e2 = [sx + Math.cos(base + bend) * seg, sy + Math.sin(base + bend) * seg];
        const el = e1[0] > e2[0] ? e1 : e2;
        const col = ELVES[2].tunic;
        const limb = (x1, y1, x2, y2, w1, w2) => {
          const L = Math.hypot(x2 - x1, y2 - y1);
          ax.save(); ax.translate(x1, y1); ax.rotate(Math.atan2(y2 - y1, x2 - x1));
          const g = ax.createLinearGradient(0, -w1 / 2, 0, w1 / 2);
          g.addColorStop(0, drk(col, 0.45)); g.addColorStop(0.28, lit(col, 0.3)); g.addColorStop(0.5, col); g.addColorStop(1, drk(col, 0.55));
          ax.beginPath(); ax.moveTo(0, -w1 / 2); ax.lineTo(L, -w2 / 2); ax.arc(L, 0, w2 / 2, -Math.PI / 2, Math.PI / 2); ax.lineTo(0, w1 / 2); ax.arc(0, 0, w1 / 2, Math.PI / 2, Math.PI * 1.5);
          ax.shadowColor = "rgba(0,0,0,.35)"; ax.shadowBlur = armW * 0.4; ax.shadowOffsetY = armW * 0.15;
          ax.fillStyle = g; ax.fill(); ax.restore();
        };
        limb(sx, sy, el[0], el[1], armW, armW * 0.9);
        limb(el[0], el[1], wx, wy, armW * 0.92, armW * 0.7);
        if (imgs.cP) {
          ax.save(); ax.translate(wx, wy); ax.rotate(Math.atan2(dx, -dy));
          ax.drawImage(imgs.cP, -handW / 2, -handH * (165 / 170), handW, handH);
          ax.restore();
        }
      }

      // the fingertip clears the fog it touches, and the letter appears behind it
      if (writing) {
        erase(() => { fx.beginPath(); fx.arc(tip[0], tip[1], fs * 0.045, 0, 7); fx.fill(); });
        letters.forEach((L) => {
          if (L.space || L.done || t < L.t) return;
          const fin = t >= L.t + PER;
          const right = fin ? L.xe + fs * 0.12 : Math.min(L.xe + fs * 0.12, tip[0] + fs * 0.05);
          erase(() => { fx.beginPath(); fx.rect(L.xs - fs * 0.12, L.y0, Math.max(0, right - L.xs + fs * 0.12), L.y1 - L.y0); fx.clip(); fx.drawImage(mk, 0, 0, W, H); });
          if (fin) {
            L.done = true;
            const lastInLine = !letters.some((o) => !o.space && o.line === L.line && !o.done);
            if (lastInLine && !dripped.has(L.line)) { dripped.add(L.line); startDrips(L.line); }
          }
        });
      }

      if (live && stage < 5 && !letters.some((o) => !o.space && o.line === 0 && !o.done)) {
        const sNow = Math.floor(Date.now() / 1000);
        if (sNow !== shownSec) { shownSec = sNow; tickLive(); }
      }

      drips.forEach((d) => {
        if (d.fin || now < d.t0) return;
        const p = Math.min(1, (now - d.t0) / (900 + d.len * 6));
        const ny = d.y0 + d.len * ease(p);
        erase(() => {
          for (let y = d.y; y <= ny; y += 1.5) {
            const r = d.r * (0.75 + 0.25 * Math.sin(y * 0.15));
            fx.beginPath(); fx.arc(d.x + Math.sin(y * 0.05) * 1.2, y, r, 0, 7); fx.fill();
          }
          fx.beginPath(); fx.arc(d.x, ny, d.r * 1.35, 0, 7); fx.fill();
        });
        d.y = ny; if (p >= 1) d.fin = true;
      });

      // everyone ducks away, fog evaporates
      if (stage === 3 && t > tOut) {
        hands.forEach((h) => { h.el.classList.remove("on"); h.el.classList.add("off"); });
        stage = 4;
      }
      if (stage === 4 && t > tOut + 900) {
        cv.style.transition = "opacity 1.6s ease-in"; cv.style.opacity = "0";
        dim.style.transition = "opacity 1.6s"; dim.style.opacity = "0";
        stage = 5;
      }
      if (t > tEnd) return finish();
      requestAnimationFrame(frame);
    };
    const T0 = performance.now();
    running = { quickExit };
    requestAnimationFrame(frame);
  }

  // ---------- custom:elf-message-card (lets you set today's message) ----------
  class ElfMessageCard extends HTMLElement {
    setConfig(c) { this._c = c || {}; }
    static getStubConfig() { return {}; }
    getCardSize() { return 4; }
    getGridOptions() { return { columns: "full", rows: "auto" }; }
    get _ent() { return (this._c && this._c.entity) || CFG.messageEntity; }
    set hass(h) {
      this._h = h;
      if (!this._built) this._build();
      this._update();
    }
    _build() {
      this._built = true;
      const r = this.attachShadow({ mode: "open" });
      r.innerHTML = `
<style>
ha-card{padding:18px 18px 16px;overflow:hidden;position:relative;background:linear-gradient(150deg,rgba(29,111,140,.22),rgba(47,125,74,.22)),var(--ha-card-background,var(--card-background-color))}
.lbl{font-size:13px;letter-spacing:.06em;text-transform:uppercase;opacity:.7}
.glass{margin:8px 0 14px;padding:14px 16px;border-radius:16px;background:rgba(214,226,236,.16);border:1px solid rgba(255,255,255,.18);
 font-family:${FONT};font-size:30px;line-height:1.15;text-align:center;min-height:42px}
.tag{display:inline-block;font-size:12px;padding:3px 10px;border-radius:99px;margin-left:6px;vertical-align:middle;background:rgba(233,182,43,.25)}
input{box-sizing:border-box;width:100%;font-size:20px;padding:14px 16px;border-radius:14px;border:1px solid rgba(255,255,255,.25);
 background:rgba(0,0,0,.25);color:var(--primary-text-color);outline:none}
input:focus{border-color:#e9b62b}
.row{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap}
button{flex:1 1 140px;font-size:17px;padding:14px 12px;border-radius:14px;border:none;cursor:pointer;font-weight:600;color:#fff;background:#2f7d4a}
button.alt{background:rgba(255,255,255,.14)}
button.warn{background:#1d6f8c}
button[hidden]{display:none}
.note{font-size:13px;opacity:.65;margin-top:10px}
.missing{display:none;margin-top:10px;padding:10px 12px;border-radius:12px;background:rgba(220,80,60,.2);font-size:14px}
</style>
<ha-card>
 <div class="lbl">The elves will write <span class="tag" id="tag"></span></div>
 <div class="glass" id="now"></div>
 <input id="inp" maxlength="100" placeholder="Type a message for today..." enterkeyhint="done">
 <div class="row">
  <button id="save">Save for today</button>
  <button id="prev" class="alt">Preview</button>
  <button id="reset" class="warn">Back to countdown</button>
 </div>
 <div class="note">A custom message lasts until midnight, then the elves go back to the Christmas countdown. Use | to choose where the line breaks.</div>
 <div class="missing" id="missing"></div>
</ha-card>`;
      const $ = (id) => r.getElementById(id);
      this._$ = $;
      const save = () => {
        const v = $("inp").value.trim();
        if (!v) return;
        this._h.callService("input_text", "set_value", { entity_id: this._ent, value: v });
        $("inp").value = ""; $("inp").blur();
      };
      $("save").onclick = save;
      $("inp").addEventListener("keydown", (e) => { if (e.key === "Enter") save(); });
      $("reset").onclick = () => this._h.callService("input_text", "set_value", { entity_id: this._ent, value: "" });
      $("prev").onclick = () => { const v = $("inp").value.trim(); play(v ? toLines(v) : null); };
    }
    connectedCallback() { clearInterval(this._iv); this._iv = setInterval(() => this._update(), 1000); }
    disconnectedCallback() { clearInterval(this._iv); }
    _update() {
      const $ = this._$; if (!$) return;
      const exists = !!(this._h && this._h.states[this._ent]);
      const c = customText(this._ent);
      $("now").textContent = (c ? toLines(c) : countdownLines()).join(" ");
      $("tag").textContent = c ? "today only" : "countdown";
      $("reset").hidden = !c;
      $("save").disabled = !exists;
      $("missing").style.display = exists ? "none" : "block";
      $("missing").textContent = exists ? "" : `Helper ${this._ent} not found. Create a Text helper named "Elf Message" (Settings > Devices & services > Helpers) to save messages.`;
    }
  }
  if (!customElements.get("elf-message-card")) customElements.define("elf-message-card", ElfMessageCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "elf-message-card", name: "Elf Message", description: "Set today's message for the Elves in the Glass" });

  const onPath = () => !CFG.paths.length || CFG.paths.some((p) => location.pathname.startsWith(p));

  // ---------- what starts the show ----------
  // "motion" = pick a motion sensor automatically: one that belongs to a wall screen/tablet if there is one
  // (Shelly Wall Display, Fully Kiosk, a tablet or panel), otherwise the only motion sensor in the home.
  let autoMotion, autoNoted = false;
  const findMotion = (h) => {
    if (autoMotion !== undefined) return autoMotion;
    const ms = Object.values(h.states).filter((s) => s.entity_id.startsWith("binary_sensor.") &&
      (["motion", "occupancy", "presence"].includes(s.attributes.device_class) || /_motion(_\d+)?$/.test(s.entity_id)));
    const screenish = (s) => /wall.?display|shelly.?wall|kiosk|tablet|panel|screen|dashboard|fire.?hd|ipad/i.test(s.entity_id + " " + (s.attributes.friendly_name || ""));
    const pick = ms.filter(screenish);
    autoMotion = pick.length ? pick[0].entity_id : ms.length === 1 ? ms[0].entity_id : null;
    if (!autoNoted) {
      autoNoted = true;
      console.info(autoMotion
        ? `[elves] using motion sensor ${autoMotion} (change it with ?trigger= on the resource URL)`
        : `[elves] no motion sensor picked automatically: add ?trigger=binary_sensor.your_motion_sensor to the resource URL, or use the "Play the elves" blueprint`);
    }
    return autoMotion;
  };
  const triggerIds = (h) => {
    const ids = CFG.trigger.flatMap((t) => (t === "motion" ? [findMotion(h)] : t === "none" ? [] : [t])).filter(Boolean);
    if (h.states[CFG.playButton]) ids.push(CFG.playButton);
    return [...new Set(ids)];
  };

  window.elfFog = {
    play: (lines) => play(lines),
    config: CFG,
    version: VERSION,
    triggers: () => { const h = getHass(); return h ? triggerIds(h) : []; },
  };
  console.info(`[elves] Elves in the Glass v${VERSION} loaded`);

  // test hook: open any dashboard with ?elves=1
  if (/[?&]elves=1/.test(location.search)) setTimeout(() => play(), 1500);

  // Watch the triggers. Motion/occupancy sensors start the show when they turn on;
  // buttons and event entities start it each time they are pressed. Ignored during a show and the cooldown.
  const last = {};
  let pending = false;
  setInterval(() => {
    const h = getHass();
    if (!h) return;
    if (CFG.reloadAt && onPath() && !running) {
      const n = new Date();
      if (n.getHours() === CFG.reloadAt[0] && n.getMinutes() === CFG.reloadAt[1] && performance.now() > 600000) { location.reload(); return; }
    }
    triggerIds(h).forEach((id) => {
      const st = h.states[id];
      if (!st) return;
      const s = st.state, prev = last[id];
      last[id] = s;
      if (prev === undefined) return; // page just loaded: don't replay an old trigger
      if (s === prev || s === "unknown" || s === "unavailable") return;
      if (id.startsWith("binary_sensor.") && s !== "on") return;
      if (!onPath() || running || pending) return;
      if (id !== CFG.playButton && Date.now() - lastEnd < CFG.cooldownSec * 1000) return;
      console.info(`[elves] ${id} -> starting show`);
      pending = true;
      setTimeout(() => { pending = false; play(); }, 900); // give a sleeping screen a moment to wake
    });
  }, 300);
})();
