/**
 * Doors WD1–WD4 "Wenn – dann": the view of prototypes/wenndann/index.html (program list, choice sheet, overlay card,
 * canvas drawing), ported near line by line; the rules are in logic.ts. See docs/advent-wenndann.md.
 *
 * `startGame(stage, part)` plays one part (PARTS in logic.ts): its levels are numbered "1/3" … within the part, the
 * program carries over from level to level as in the prototype. Port changes: the DOM lives in the stage host (ids
 * carry the prefix wd-), the stage's exit button sits in the header, the animation loop stops in dispose() and holds
 * still while the stage is closed, the reached level and the program are saved in localStorage (a reload continues
 * there), a later part's first intro starts with a short recap, and the last level's result card and the part's
 * end card are not shown in the game: together they go to stage.end(), onto the door's final page.
 */
import type { Stage, StageGame } from '../stage.ts';
import { A, BAT, C, H, LV, PARTS, W, createSim, runLevel, type Act, type Bot, type Cond, type Rule } from './logic.ts';

interface Save {
  lvl: number;
  prog: Rule[];
}
const saveKey = (part: number) => `pydra.advent.wenndann.${part}`;
export function readSave(part: number): Save | null {
  try {
    const raw = localStorage.getItem(saveKey(part));
    const s = raw ? (JSON.parse(raw) as Save) : null;
    const p = PARTS[part - 1]!;
    if (!s || typeof s.lvl !== 'number' || s.lvl < p.from || s.lvl >= p.to || !Array.isArray(s.prog)) return null;
    const prog = s.prog.filter((r) => r && (r.c === null || r.c in C) && (r.a === null || r.a in A)).map((r) => ({ c: r.c, a: r.a }));
    return { lvl: s.lvl, prog };
  } catch {
    return null;
  }
}
function writeSave(part: number, s: Save | null) {
  try {
    if (s) localStorage.setItem(saveKey(part), JSON.stringify(s));
    else localStorage.removeItem(saveKey(part));
  } catch {
    /* storage blocked: the game goes on without saving */
  }
}

export function startGame(stage: Stage, partNo: 1 | 2 | 3 | 4): StageGame {
  const part = PARTS[partNo - 1]!;
  const host = stage.host;
  host.innerHTML = `<div class="wd-app">
  <header><h1 id="wd-ttl"></h1><div id="wd-goal"></div></header>
  <div id="wd-tally"></div>
  <div id="wd-msg" role="status"></div>
  <canvas id="wd-cv"></canvas>
  <div id="wd-ctl"><button type="button" id="wd-pause">Pause</button><button type="button" id="wd-fast">Schneller</button><button type="button" id="wd-restart">Neu starten</button></div>
  <div id="wd-ptitle"><b>Programm – jeder Bot folgt ihm</b><span id="wd-slots"></span></div>
  <div id="wd-prog"></div>
</div>
<div id="wd-sheet"><div class="in"><h2 id="wd-shT"></h2><div class="slow">Zeitlupe, solange du wählst.</div><div id="wd-opts"></div><button type="button" id="wd-shx">Abbrechen</button></div></div>
<div id="wd-ov"><div class="card"><h2 id="wd-ovT"></h2><div id="wd-ovB"></div><button type="button" id="wd-go"></button></div></div>`;
  const $ = (id: string) => host.querySelector<HTMLElement>('#wd-' + id)!;
  $('ttl').parentElement!.appendChild(stage.exitButton);

  const FAST = /fast/.test(location.search);
  const BASE = FAST ? 45 : 380;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');

  const sim = createSim({
    say(t, k) { const m = $('msg'); m.textContent = t; m.className = k; },
    finish: () => finish(),
  });
  const { S, L, tile, solid, hatches, pressed, active } = sim;
  let paused = false, fastOn = false, sheet: { i: number; kind: 'c' | 'a' } | null = null;
  const saved = readSave(part.no);
  S.lvl = saved ? saved.lvl : part.from;
  S.prog = saved ? saved.prog : part.start.map((r) => ({ ...r }));
  const nInPart = part.to - part.from;
  const num = () => `${S.lvl - part.from + 1}/${nInPart}`;
  const save = () => writeSave(part.no, { lvl: S.lvl, prog: S.prog });

  function startRun() {
    sim.startRun();
    paused = false; $('pause').classList.remove('on'); $('pause').textContent = 'Pause';
    render();
  }
  function finish() {
    const win = S.result === 'win';
    const lv = L();
    if (win && S.lvl === part.to - 1) endCard(lv);
    else if (win) {
      show(`Geschafft: ${S.saved} von ${lv.n}`, [S.lost || S.planks ? `${S.planks ? S.planks + ' im Loch abgeschaltet, ' : ''}${S.lost} kaputt.` : 'Kein Bot verloren.', lv.lesson], 'Weiter');
    } else {
      const parts = [S.planks ? `${S.planks} im Loch abgeschaltet` : '', S.lost ? `${S.lost} kaputt` : ''].filter(Boolean).join(', ');
      show(`Nur ${S.saved} von ${lv.n} angekommen`, [`Du brauchst ${lv.need}. ${parts ? 'Verloren: ' + parts + '.' : ''}`, S.lastBad || '', 'Dein Programm bleibt. Ändere es und lass die Bots nochmal laufen.'], 'Nochmal');
    }
  }
  function show(t: string, ps: string[], btn: string) {
    $('ovT').textContent = t;
    $('ovB').innerHTML = ps.filter(Boolean).map((p, i) => `<p class="${i ? 'l' : ''}">${p}</p>`).join('');
    $('go').textContent = btn; $('ov').classList.add('on');
  }
  function intro() {
    sim.resetLevel();
    save();
    const lv = L();
    const recap = S.lvl === part.from ? part.recap : [];
    show(`${part.no > 1 ? `Teil ${part.no} · ` : ''}${num()} · ${lv.t}`, [...recap, ...lv.intro, `Ziel: ${lv.need} von ${lv.n} Bots.`], 'Los');
    say(''); render(); renderProg();
  }
  function say(t: string) { S.msg = t; S.msgKind = ''; const m = $('msg'); m.textContent = t; m.className = ''; }
  /** Port: the last level's result and the part's end card are one: the door's final page (its "Noch mal" starts the part again). */
  function endCard(lv: ReturnType<typeof L>) {
    S.phase = 'end';
    writeSave(part.no, null);
    const ps = [`Geschafft: ${S.saved} von ${lv.n}. ${S.lost || S.planks ? `${S.planks ? S.planks + ' im Loch abgeschaltet, ' : ''}${S.lost} kaputt.` : 'Kein Bot verloren.'}`, lv.lesson, ...part.end];
    stage.end({ title: `Teil ${part.no} geschafft`, body: ps.map((p, i) => `<p class="${i === 1 ? 'm' : ''}">${p}</p>`).join('') });
  }
  $('go').onclick = () => {
    $('ov').classList.remove('on');
    if (S.phase === 'intro') startRun();
    else if (S.phase === 'result') {
      if (S.result === 'win') {
        S.lvl++; intro();
      } else startRun();
    }
    renderProg();
  };
  $('pause').onclick = () => { if (S.phase !== 'play') return; paused = !paused; $('pause').classList.toggle('on', paused); $('pause').textContent = paused ? 'Weiter' : 'Pause'; };
  $('fast').onclick = () => { fastOn = !fastOn; $('fast').classList.toggle('on', fastOn); };
  $('restart').onclick = () => { if (S.phase === 'play') startRun(); };

  // ---------- program UI ----------
  function renderProg() {
    const lv = L(), P = S.prog, el = $('prog');
    $('slots').textContent = `${P.length} von ${lv.slots} Plätzen`;
    let h = '';
    P.forEach((r, i) => {
      const ce = !r.c, ae = !r.a, pc = ce, pa = !ce && ae;
      h += `<div class="rule${S.fired === i && S.tick - S.firedAt < 2 ? ' fire' : ''}" id="wd-rule${i}"><div class="n">${i + 1}</div>
      <button type="button" class="chip${ce ? ' empty' : ''}${pc ? ' pulse' : ''}" id="wd-r${i}c"><small>Wenn</small><span>${ce ? 'wählen …' : C[r.c!].l}</span></button>
      <button type="button" class="chip${ae ? ' empty' : ''}${pa ? ' pulse' : ''}" id="wd-r${i}a"><small>→ dann</small><span${!ae && A[r.a!].l.length > 11 ? ' class="lg"' : ''}>${ae ? 'wählen …' : A[r.a!].l}</span></button>
      <button type="button" class="mini" id="wd-r${i}up" aria-label="nach oben" ${i === 0 ? 'disabled' : ''}>↑</button>
      <button type="button" class="mini" id="wd-r${i}x" aria-label="Regel löschen">✕</button></div>`;
    });
    if (P.length < lv.slots) h += `<button type="button" id="wd-add">+ Regel hinzufügen</button>`;
    el.innerHTML = h;
    P.forEach((_r, i) => {
      $(`r${i}c`).onclick = () => openSheet(i, 'c');
      $(`r${i}a`).onclick = () => openSheet(i, 'a');
      $(`r${i}up`).onclick = () => { if (i > 0) { [P[i - 1], P[i]] = [P[i]!, P[i - 1]!]; changed(); } };
      $(`r${i}x`).onclick = () => { P.splice(i, 1); changed(); };
    });
    const add = host.querySelector<HTMLElement>('#wd-add');
    if (add) add.onclick = () => { P.push({ c: null, a: null }); renderProg(); openSheet(P.length - 1, 'c'); };
  }
  function markFire() { host.querySelectorAll('.rule').forEach((el, i) => el.classList.toggle('fire', S.fired === i && S.tick - S.firedAt < 2)); }
  function changed() {
    renderProg();
    if (S.phase !== 'end') save();
    if (S.phase === 'play' && S.bots.some(active)) { const m = 'Programm geändert – alle Bots folgen sofort der neuen Liste.'; S.msg = m; S.log.push(m); $('msg').textContent = m; $('msg').className = ''; }
  }
  function openSheet(i: number, kind: 'c' | 'a') {
    const lv = L(), r = S.prog[i]!, list: string[] = kind === 'c' ? lv.conds : lv.acts, D: Record<string, { l: string; d: string }> = kind === 'c' ? C : A;
    sheet = { i, kind };
    $('shT').textContent = kind === 'c' ? `Regel ${i + 1}: Wenn vor dem Bot …` : `Regel ${i + 1}: … dann soll er`;
    $('opts').innerHTML = list.map((k) => `<button type="button" class="opt${r[kind] === k ? ' cur' : ''}" data-v="${k}"><b>${D[k]!.l}</b><i>${D[k]!.d}</i></button>`).join('');
    $('opts').querySelectorAll<HTMLElement>('.opt').forEach((o) => (o.onclick = () => {
      if (kind === 'c') r.c = o.dataset.v as Cond; else r.a = o.dataset.v as Act;
      closeSheet(); changed();
      if (kind === 'c' && !r.a) openSheet(i, 'a');
    }));
    $('sheet').classList.add('on');
  }
  function closeSheet() { sheet = null; $('sheet').classList.remove('on'); }
  $('shx').onclick = closeSheet;
  $('sheet').onclick = (e) => { if ((e.target as HTMLElement).id === 'wd-sheet') closeSheet(); };

  // ---------- drawing ----------
  const cv = $('cv') as HTMLCanvasElement, cx = cv.getContext('2d')!;
  let CS = 27, sizedW = -1;
  const col: Record<string, string> = {};
  const CROP = 0.75; // show only this much less of the outer wall ring: bigger cells on a phone
  function readCols() { const s = getComputedStyle(host); for (const k of ['wall', 'wallT', 'wallD', 'room', 'room2', 'grid', 'haz', 'haz2', 'shaft', 'shaftT', 'wire', 'bot', 'botL', 'botD', 'off', 'offL', 'offD', 'tire', 'hub', 'face', 'eye', 'exit', 'exitD', 'exitL', 'bad', 'ok', 'fg', 'mut', 'acc', 'accT', 'card', 'line']) col[k] = s.getPropertyValue('--' + k).trim(); }
  function size() {
    const w = Math.min(cv.parentElement!.clientWidth - 32, 420); CS = Math.floor(w / (W - 2 * CROP));
    const vw = Math.round(CS * (W - 2 * CROP)), vh = Math.round(CS * (H - CROP));
    const d = devicePixelRatio || 1; cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
    cv.width = vw * d; cv.height = vh * d; const o = Math.round(CROP * CS); cx.setTransform(d, 0, 0, d, -o * d, -o * d); // whole pixels: no seams between tiles
  }
  function rr(x: number, y: number, w: number, h: number, r: number | number[]) { cx.beginPath(); cx.roundRect(x, y, w, h, r); }
  // ---- look: a small robot workshop. Back wall with panels, steel floor blocks with a lit walkway,
  // dark shafts with a live cable, a shutter door (hatch) and a charging dock. All drawn here, no assets.
  const shaftAt = (x: number, y: number) => { const t = tile(x, y), u = tile(x, y + 1); return (t === '.' || t === '=' || t === '^') && (t === '^' || u === '^' || u === 'K'); };
  function drawRoom() {
    const g = cx.createLinearGradient(0, 0, 0, CS * H); g.addColorStop(0, col.room!); g.addColorStop(1, col.room2!);
    cx.fillStyle = g; cx.fillRect(0, 0, CS * W, CS * H);
    // big wall panels with screws: quiet texture, never louder than the bots
    cx.strokeStyle = col.grid!; cx.lineWidth = 1;
    for (let x = 1; x < W; x += 2) { cx.beginPath(); cx.moveTo(x * CS + 0.5, 0); cx.lineTo(x * CS + 0.5, CS * H); cx.stroke(); }
    for (let y = 1; y < H; y += 2) { cx.beginPath(); cx.moveTo(0, y * CS + 0.5); cx.lineTo(CS * W, y * CS + 0.5); cx.stroke(); }
    cx.fillStyle = col.grid!;
    for (let x = 1; x < W; x += 2) for (let y = 1; y < H; y += 2) { for (const [a, b] of [[4, 4], [2 * CS - 4, 4], [4, 2 * CS - 4], [2 * CS - 4, 2 * CS - 4]] as const) { cx.beginPath(); cx.arc(x * CS + a, y * CS + b, 1.3, 0, 7); cx.fill(); } }
  }
  function hazard(X: number, Y: number, w: number, h: number) {
    cx.save(); cx.beginPath(); cx.rect(X, Y, w, h); cx.clip(); cx.fillStyle = col.haz2!; cx.fillRect(X, Y, w, h); cx.fillStyle = col.haz!;
    for (let i = -2; i < w / h + 2; i++) { cx.beginPath(); cx.moveTo(X + i * h * 2, Y + h); cx.lineTo(X + i * h * 2 + h, Y + h); cx.lineTo(X + i * h * 2 + 2 * h, Y); cx.lineTo(X + i * h * 2 + h, Y); cx.fill(); }
    cx.restore();
  }
  function drawWall(x: number, y: number, X: number, Y: number) {
    cx.fillStyle = col.wall!; cx.fillRect(X, Y, CS, CS);
    const top = !solid(x, y - 1) && y > 0, l = !solid(x - 1, y), r = !solid(x + 1, y);
    // plate seams to the neighbouring blocks
    cx.fillStyle = col.wallD!; cx.globalAlpha = 0.6;
    if (solid(x + 1, y) && tile(x + 1, y) === '#') cx.fillRect(X + CS - 1, Y, 1, CS);
    if (tile(x, y + 1) === '#') cx.fillRect(X, Y + CS - 1, CS, 1);
    cx.globalAlpha = 1;
    if (l) { cx.fillStyle = col.wallT!; cx.globalAlpha = 0.45; cx.fillRect(X, Y, 2, CS); cx.globalAlpha = 1; }
    if (r) { cx.fillStyle = col.wallD!; cx.fillRect(X + CS - 2, Y, 2, CS); }
    if (top) {
      // walkway: lit edge, a darker lip below it, two rivets
      cx.fillStyle = col.wallT!; cx.fillRect(X, Y, CS, Math.max(4, CS * 0.13));
      cx.fillStyle = col.wallD!; cx.fillRect(X, Y + Math.max(4, CS * 0.13), CS, 1.5);
      cx.fillStyle = col.wallD!; for (const a of [0.2, 0.8]) { cx.beginPath(); cx.arc(X + CS * a, Y + CS * 0.32, 1.6, 0, 7); cx.fill(); }
      // warning stripes on the edge of a shaft
      if (shaftAt(x + 1, y)) hazard(X + CS * 0.5, Y, CS * 0.5, Math.max(4, CS * 0.13));
      if (shaftAt(x - 1, y)) hazard(X, Y, CS * 0.5, Math.max(4, CS * 0.13));
    }
  }
  function drawShaft(x: number, y: number, X: number, Y: number) {
    const top = !shaftAt(x, y - 1);
    const g = cx.createLinearGradient(0, Y, 0, Y + CS); g.addColorStop(0, top ? col.shaftT! : col.shaft!); g.addColorStop(1, col.shaft!);
    cx.fillStyle = g; cx.fillRect(X, Y, CS, CS);
    if (tile(x, y) !== '^') return;
    // live cable along the bottom; sparks jump up from it
    const cy = Y + CS * 0.72, now = performance.now();
    cx.save();
    cx.strokeStyle = col.wire!; cx.lineWidth = 3; cx.lineCap = 'round'; cx.shadowColor = col.wire!; cx.shadowBlur = 8;
    cx.beginPath(); cx.moveTo(X, cy); for (let i = 1; i <= 4; i++) cx.lineTo(X + (CS * i) / 4, cy + (i % 2 ? 2 : -2)); cx.stroke();
    const ph = RM.matches ? 0 : Math.floor(now / 140) + x * 3;
    cx.lineWidth = 1.6; cx.shadowBlur = 6; cx.beginPath();
    for (let k = 0; k < 2; k++) { const s = (ph + k * 5) % 7; if (s > 3 && !RM.matches) continue; const sx = X + CS * (0.25 + 0.5 * k) + (((ph * 7 + k) % 5) - 2) * 2, h = CS * (0.25 + 0.08 * (s % 3));
      cx.moveTo(sx, cy - 2); cx.lineTo(sx + 4, cy - h * 0.4); cx.lineTo(sx - 3, cy - h * 0.65); cx.lineTo(sx + 2, cy - h); }
    cx.stroke(); cx.restore();
    cx.fillStyle = col.shaft!; cx.fillRect(X, Y + CS * 0.86, CS, CS * 0.14);
  }
  function drawTiles() {
    drawRoom();
    const G = S.g!;
    // station glow first, so the walls drawn next cover it: it lights the room, never sits cut-off on a wall
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (G[y]![x] === 'E') drawGlow(x * CS, y * CS);
    const hs = hatches();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = G[y]![x], X = x * CS, Y = y * CS;
      if (t === '#') drawWall(x, y, X, Y);
      else if (shaftAt(x, y)) drawShaft(x, y, X, Y);
      if (t === 'E') drawStation(X, Y);
      else if (t === 'S') drawHatch(X, Y, (hs.find((h) => h.x === x && h.y === y) || { dir: 1 }).dir);
      else if (t === 'K') drawKnopf(x, y, X, Y);
    }
    drawGate();
  }
  // Button at the bottom of a pit: a steel block with a dome on top, red while free, green while pressed.
  function drawKnopf(x: number, y: number, X: number, Y: number) {
    drawWall(x, y, X, Y);
    const on = pressed(x, y), c = on ? col.ok! : col.bad!, h = Math.max(4, CS * 0.13);
    cx.fillStyle = col.wallD!; rr(X + CS * 0.18, Y + h - 1, CS * 0.64, CS * 0.12, 2); cx.fill();
    cx.save(); if (on) { cx.shadowColor = c; cx.shadowBlur = 10; }
    cx.fillStyle = c; cx.beginPath(); cx.ellipse(X + CS / 2, Y + h, CS * 0.26, on ? CS * 0.08 : CS * 0.17, 0, Math.PI, 0); cx.fill(); cx.restore();
  }
  // Gate: a roll-up shutter in a steel frame, as high as the room. It rolls up into the ceiling when open.
  // A lamp under the ceiling says green = open, red = closed.
  let gateF = 0;
  function drawGate() {
    const cols: Record<number, { t: number; b: number }> = {};
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (S.g![y]![x] === 'T') { const c = cols[x] || (cols[x] = { t: y, b: y }); c.b = y; }
    const tgt = S.gateOpen ? 1 : 0; gateF = RM.matches ? tgt : gateF + (tgt - gateF) * 0.18; if (Math.abs(gateF - tgt) < 0.01) gateF = tgt;
    for (const k in cols) {
      const X = +k * CS, T = cols[k]!.t * CS, B = (cols[k]!.b + 1) * CS, h = Math.max(CS * 0.3, (B - T) * (1 - gateF)), rail = Math.max(3, CS * 0.12);
      cx.fillStyle = col.wallD!; cx.fillRect(X, T, rail, B - T); cx.fillRect(X + CS - rail, T, rail, B - T);
      cx.fillStyle = col.wallT!; cx.globalAlpha = 0.5; cx.fillRect(X + rail - 1, T, 1, B - T); cx.fillRect(X + CS - rail, T, 1, B - T); cx.globalAlpha = 1;
      cx.fillStyle = col.wall!; cx.fillRect(X + rail, T, CS - 2 * rail, h);
      cx.fillStyle = col.wallT!; for (let yy = T + CS * 0.22; yy < T + h - 3; yy += CS * 0.22) cx.fillRect(X + rail, Math.round(yy), CS - 2 * rail, 1.5);
      hazard(X + rail, T + h - Math.max(4, CS * 0.15), CS - 2 * rail, Math.max(4, CS * 0.15));
      const lc = S.gateOpen ? col.ok! : col.bad!;
      cx.save(); cx.shadowColor = lc; cx.shadowBlur = 8; cx.fillStyle = lc; cx.beginPath(); cx.arc(X + CS / 2, T - CS * 0.14, CS * 0.1, 0, 7); cx.fill(); cx.restore();
    }
  }
  function drawGlow(X: number, Y: number) {
    const a = RM.matches ? 0.5 : 0.4 + 0.2 * Math.sin(performance.now() / 450);
    const g = cx.createRadialGradient(X + CS / 2, Y + CS * 0.55, 2, X + CS / 2, Y + CS * 0.55, CS * 1.3);
    g.addColorStop(0, col.exit!); g.addColorStop(1, col.exit! + '00');
    cx.save(); cx.globalAlpha = a; cx.fillStyle = g; cx.fillRect(X - CS * 1.5, Y - CS * 1.5, CS * 4, CS * 4); cx.restore();
  }
  function drawStation(X: number, Y: number) {
    // dock: base plate, pillar with a screen and a bolt
    cx.fillStyle = col.wallD!; rr(X + 1, Y + CS * 0.84, CS - 2, CS * 0.16, [3, 3, 0, 0]); cx.fill();
    cx.fillStyle = col.exit!; rr(X + CS * 0.18, Y + CS * 0.08, CS * 0.64, CS * 0.8, [CS * 0.16, CS * 0.16, 3, 3]); cx.fill();
    cx.fillStyle = col.exitD!; rr(X + CS * 0.26, Y + CS * 0.17, CS * 0.48, CS * 0.56, CS * 0.1); cx.fill();
    cx.fillStyle = col.exitL!; cx.beginPath();
    const m = (a: number, b: number): [number, number] => [X + CS * a, Y + CS * b];
    cx.moveTo(...m(0.56, 0.21)); cx.lineTo(...m(0.36, 0.5)); cx.lineTo(...m(0.49, 0.5)); cx.lineTo(...m(0.44, 0.69)); cx.lineTo(...m(0.65, 0.4)); cx.lineTo(...m(0.52, 0.4)); cx.closePath(); cx.fill();
  }
  function drawHatch(X: number, Y: number, d: number) {
    // a shutter door in the back wall, half open
    cx.fillStyle = col.wall!; rr(X + 1, Y + CS * 0.06, CS - 2, CS * 0.94, [CS * 0.2, CS * 0.2, 0, 0]); cx.fill();
    cx.fillStyle = col.shaft!; rr(X + CS * 0.14, Y + CS * 0.18, CS * 0.72, CS * 0.82, [CS * 0.12, CS * 0.12, 0, 0]); cx.fill();
    cx.save(); cx.beginPath(); cx.rect(X + CS * 0.14, Y + CS * 0.18, CS * 0.72, CS * 0.34); cx.clip();
    cx.fillStyle = col.wallT!; cx.fillRect(X, Y, CS, CS * 0.52);
    cx.fillStyle = col.wallD!; for (let i = 1; i < 4; i++) cx.fillRect(X + CS * 0.14, Y + CS * 0.18 + i * CS * 0.085, CS * 0.72, 1.2);
    cx.restore();
    cx.fillStyle = col.haz!; rr(X + CS * 0.4, Y + CS * 0.08, CS * 0.2, CS * 0.07, 2); cx.fill();
    // arrow above the hatch: which way the bots start walking
    const ax = X + CS / 2, ay = Y - CS * 0.28;
    cx.strokeStyle = col.mut!; cx.lineWidth = 2; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.beginPath();
    cx.moveTo(ax - d * CS * 0.22, ay); cx.lineTo(ax + d * CS * 0.22, ay); cx.moveTo(ax + d * CS * 0.08, ay - CS * 0.12); cx.lineTo(ax + d * CS * 0.22, ay); cx.lineTo(ax + d * CS * 0.08, ay + CS * 0.12); cx.stroke(); cx.lineCap = 'butt'; cx.lineJoin = 'miter';
  }
  // A jump takes len+2 ticks in the logic (up, len× over, down; len 2 = springen, 3 = weit springen).
  // While the bot is still on that expected path we draw one smooth arc instead of the boxy tile steps.
  const JUMP_H = 1.25;
  type Jmp = NonNullable<Bot['jmp']>;
  function jumpArc(b: Bot): { j: Jmp; k: number } | null {
    const j = b.jmp; if (!j) return null;
    const n = j.len || 2, k = S.tick - j.t0; if (k < 0 || k > n + 1) return null;
    const E: [number, number][] = [[j.x0, j.y0]]; for (let i = 0; i <= n; i++) E.push([j.x0 + i * j.d, j.y0 - 1]); E.push([j.x0 + n * j.d, j.y0]);
    if (b.x !== E[k + 1]![0] || b.y !== E[k + 1]![1] || b.px !== E[k]![0] || b.py !== E[k]![1]) return null;
    return { j, k };
  }
  const arcAt = (j: Jmp, u: number): [number, number] => [j.x0 + (j.len || 2) * j.d * u, j.y0 - JUMP_H * 4 * u * (1 - u)];
  function drawArc(j: Jmp, u: number) {
    cx.save(); cx.globalAlpha = 0.5; cx.fillStyle = col.bot!;
    for (let i = 1; i < 10; i++) { const v = i / 10; if (v < u - 0.05) continue; const [ax, ay] = arcAt(j, v); cx.beginPath(); cx.arc((ax + 0.5) * CS, (ay + 0.94) * CS, 1.8, 0, 7); cx.fill(); }
    cx.restore();
  }
  interface Look {
    dir: number; rot?: number; scale?: number; body: string; bodyL: string; bodyD: string; tip: string; eye: string;
    eyes: 'on' | 'x' | 'off' | 'happy'; glow?: boolean; wheel?: number; shadow?: boolean; arms?: boolean; noAnt?: boolean; bob?: number;
  }
  // The robot itself, in local units of one cell; origin = bottom middle, facing right.
  function robot(px: number, py: number, o: Look) {
    const s = CS * (o.scale || 1);
    cx.save(); cx.translate(px, py);
    if (o.shadow) { cx.fillStyle = 'rgba(0,0,0,.2)'; cx.beginPath(); cx.ellipse(0, -1, s * 0.32, s * 0.05, 0, 0, 7); cx.fill(); }
    cx.scale(o.dir, 1); cx.rotate(-(o.rot || 0)); cx.translate(0, -(o.bob || 0));
    // wheels
    for (const wx of [-0.2, 0.2]) {
      cx.fillStyle = col.tire!; cx.beginPath(); cx.arc(wx * s, -0.12 * s, 0.12 * s, 0, 7); cx.fill();
      cx.fillStyle = col.hub!; cx.beginPath(); cx.arc(wx * s, -0.12 * s, 0.05 * s, 0, 7); cx.fill();
      const a = o.wheel || 0; cx.strokeStyle = col.hub!; cx.lineWidth = 1.3; cx.beginPath(); cx.moveTo(wx * s, -0.12 * s); cx.lineTo(wx * s + Math.cos(a) * 0.1 * s, -0.12 * s + Math.sin(a) * 0.1 * s); cx.stroke();
    }
    // antenna (folded away when switched off)
    if (!o.noAnt) {
      cx.strokeStyle = o.bodyD; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(-0.05 * s, -0.72 * s); cx.lineTo(-0.1 * s, -0.86 * s); cx.stroke();
      cx.fillStyle = o.tip; if (o.glow) { cx.shadowColor = o.tip; cx.shadowBlur = 6; }
      cx.beginPath(); cx.arc(-0.1 * s, -0.88 * s, 0.055 * s, 0, 7); cx.fill(); cx.shadowBlur = 0;
    }
    // arms reaching forward (climbing)
    if (o.arms) { cx.strokeStyle = o.bodyD; cx.lineWidth = 2.4; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(0.28 * s, -0.45 * s); cx.lineTo(0.46 * s, -0.62 * s); cx.moveTo(0.28 * s, -0.3 * s); cx.lineTo(0.46 * s, -0.36 * s); cx.stroke(); cx.lineCap = 'butt'; }
    // body
    const g = cx.createLinearGradient(0, -0.72 * s, 0, -0.16 * s); g.addColorStop(0, o.bodyL); g.addColorStop(1, o.body);
    cx.fillStyle = g; rr(-0.33 * s, -0.72 * s, 0.66 * s, 0.56 * s, 0.15 * s); cx.fill();
    cx.strokeStyle = o.bodyD; cx.lineWidth = 1; cx.stroke();
    cx.fillStyle = o.bodyD; rr(-0.18 * s, -0.25 * s, 0.36 * s, 0.05 * s, 2); cx.fill(); // vent
    // face screen
    cx.fillStyle = col.face!; rr(-0.25 * s, -0.65 * s, 0.5 * s, 0.3 * s, 0.08 * s); cx.fill();
    cx.fillStyle = o.eye; cx.strokeStyle = o.eye; cx.lineCap = 'round';
    if (o.eyes === 'on') { if (o.glow) { cx.shadowColor = o.eye; cx.shadowBlur = 5; } for (const ex of [-0.02, 0.14]) { rr(ex * s - 0.035 * s, -0.57 * s, 0.07 * s, 0.13 * s, 0.035 * s); cx.fill(); } cx.shadowBlur = 0; }
    else if (o.eyes === 'happy') { cx.lineWidth = 1.8; for (const ex of [-0.02, 0.14]) { cx.beginPath(); cx.arc(ex * s, -0.48 * s, 0.045 * s, Math.PI, 0); cx.stroke(); } }
    else if (o.eyes === 'x') { cx.lineWidth = 1.8; for (const ex of [-0.04, 0.13]) { const k = 0.045 * s; cx.beginPath(); cx.moveTo(ex * s - k, -0.54 * s - k); cx.lineTo(ex * s + k, -0.54 * s + k); cx.moveTo(ex * s + k, -0.54 * s - k); cx.lineTo(ex * s - k, -0.54 * s + k); cx.stroke(); } }
    else { cx.lineWidth = 1.6; for (const ex of [-0.02, 0.14]) { cx.beginPath(); cx.moveTo(ex * s - 0.04 * s, -0.5 * s); cx.lineTo(ex * s + 0.04 * s, -0.5 * s); cx.stroke(); } }
    cx.lineCap = 'butt'; cx.restore();
  }
  function bubble(cxp: number, top: number, text: string | number, fill: string, ink: string, line?: string) {
    const w = CS * 0.46, h = CS * 0.4, x = cxp - w / 2, y = top - h - CS * 0.1;
    cx.fillStyle = fill; rr(x, y, w, h, CS * 0.12); cx.fill(); if (line) { cx.strokeStyle = line; cx.lineWidth = 1; cx.stroke(); }
    cx.beginPath(); cx.moveTo(cxp - 4, y + h - 0.5); cx.lineTo(cxp, y + h + CS * 0.09); cx.lineTo(cxp + 4, y + h - 0.5); cx.fill();
    cx.fillStyle = ink; cx.font = `bold ${CS * 0.3}px system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(String(text), cxp, y + h / 2 + 1); cx.textBaseline = 'alphabetic';
  }
  const OFF_SCALE = 1.3; // a switched-off bot wedged in the pit fills it, its head is the new floor
  function drawOff(b: Bot, t: number) {
    // falls from the edge into the pit during its tick, then stays there, dark
    const u = S.tick === b.offAt && !RM.matches ? t : 1;
    const e = u * u, fx = b.px + (b.tx! - b.px) * e, fy = b.py + (b.ty! - b.py) * e, sc = 1 + (OFF_SCALE - 1) * u;
    const on = u < 1; // still awake while falling, dark once it lies in the pit
    robot((fx + 0.5) * CS, (fy + 1) * CS, on ? { dir: b.dir, scale: sc, body: col.bot!, bodyL: col.botL!, bodyD: col.botD!, tip: col.eye!, eye: col.eye!, eyes: 'on', glow: true }
      : { dir: b.dir, scale: sc, body: col.off!, bodyL: col.offL!, bodyD: col.offD!, tip: col.offD!, eye: col.mut!, eyes: 'off', noAnt: true });
  }
  function drawBot(b: Bot, t: number) {
    if (b.st === 'plank') return;
    let x = b.x, y = b.y;
    const ja = b.st === 'jump' || b.st === 'walk' ? jumpArc(b) : null;
    let rot = 0, u = 0;
    if (ja) {
      const st = (ja.j.len || 2) + 2; u = RM.matches ? (ja.k + 1) / st : (ja.k + t) / st;
      drawArc(ja.j, u); [x, y] = arcAt(ja.j, u); rot = u < 1 ? (0.5 - u) * 0.5 : 0;
    } else if (!RM.matches && (b.st === 'walk' || b.st === 'jump' || b.st === 'climb' || (b.st === 'dead' && b.deadAt === S.tick) || (b.st === 'home' && b.homeAt === S.tick))) { x = b.px + (b.x - b.px) * t; y = b.py + (b.y - b.py) * t; }
    const PX = (x + 0.5) * CS + (b.ox || 0), PY = (y + 1) * CS - 1;
    let a = 1;
    // Home: slide into the station during the arrival tick, fade out in the next one, then gone.
    if (b.st === 'home') { const k = S.tick - b.homeAt!; a = RM.matches ? (k === 0 ? 0.6 : 0) : k === 0 ? 1 - 0.4 * t : k === 1 ? 0.6 * (1 - t) : 0; if (a <= 0) return; }
    const dead = b.st === 'dead';
    if (dead) { a = Math.max(0, 1 - (S.tick - b.deadAt!) / 12); if (a <= 0) return; }
    if (b.born === S.tick && !RM.matches) a = Math.min(a, 0.25 + t); // rolls out of the hatch
    cx.globalAlpha = a;
    const lowBat = b.age > BAT * 0.75;
    const ground = !ja && b.st !== 'climb' && solid(b.x, b.y + 1);
    const walking = !RM.matches && b.st === 'walk' && !b.stuck && !ja && b.x !== b.px;
    const o: Look = { dir: b.dir, rot, body: col.bot!, bodyL: col.botL!, bodyD: col.botD!, tip: lowBat ? col.bad! : col.eye!, eye: lowBat ? col.bad! : col.eye!, eyes: 'on', glow: true,
      wheel: (x * CS) / (CS * 0.12), shadow: ground, bob: walking ? Math.abs(Math.sin(t * Math.PI)) * 1.5 : 0 };
    if (b.st === 'climb') { o.rot = 0.45; o.arms = true; o.shadow = false; }
    if (b.st === 'home') { o.eyes = 'happy'; o.eye = col.ok!; o.tip = col.ok!; }
    if (dead) {
      const k = S.tick - b.deadAt! + (RM.matches ? 0 : t);
      Object.assign(o, { body: col.off, bodyL: col.offL, bodyD: col.offD, tip: col.offD, eye: col.bad, eyes: 'x', glow: false, rot: -0.35, shadow: false });
      // smoke puffs rising from the broken bot
      cx.fillStyle = col.mut!;
      for (let i = 0; i < 3; i++) { const q = (k * 0.5 + i * 0.33) % 1; cx.save(); cx.globalAlpha = a * 0.5 * (1 - q); cx.beginPath(); cx.arc(PX + Math.sin(i * 2 + k) * 3, PY - CS * 0.8 - q * CS * 0.6, CS * (0.07 + q * 0.1), 0, 7); cx.fill(); cx.restore(); }
    }
    robot(PX, PY, o);
    const top = PY - CS * 0.98;
    if (!b.stuck && !b.fk && !dead && b.st !== 'home' && b.rule != null && S.tick - b.ruleAt! < 2) bubble(PX, top + CS * 0.1, b.rule + 1, col.acc!, col.accT!); // which rule this bot just used
    if (b.stuck && !b.fk) bubble(PX, top + CS * 0.1, '?', col.card!, col.fg!, col.line);
    cx.globalAlpha = 1;
  }
  // Bots on the same tile line up behind each other instead of hiding in one spot (eased, so no jumps).
  function fanOut() {
    const seen: Record<string, number> = {};
    for (const b of S.bots) {
      let tgt = 0;
      if (b.st !== 'dead' && b.st !== 'plank' && b.st !== 'home') { const k = b.x + ',' + b.y; const n = (seen[k] = (seen[k] || 0) + 1); tgt = -b.dir * Math.min(n - 1, 4) * CS * 0.4; }
      b.fk = tgt ? 1 : 0;
      b.ox = RM.matches ? tgt : (b.ox || 0) + (tgt - (b.ox || 0)) * 0.25;
    }
  }
  let last = performance.now(), acc = 0, raf = 0, running = true;
  const tickLen = () => BASE * (sheet ? 3 : 1) * (fastOn ? 0.4 : 1);
  function frame(now: number) {
    // Port: the stage host joins the page only after mount; size the canvas and read the colours once it has a width.
    const pw = cv.parentElement!.clientWidth;
    if (pw && pw !== sizedW) { sizedW = pw; readCols(); size(); }
    const dt = Math.min(250, now - last); last = now;
    if (S.phase === 'play' && !paused) {
      acc += dt / tickLen(); // progress in ticks, so a speed change (sheet, Schnell) never moves bots back
      let n = 0; while (acc >= 1 && n < 4 && S.phase === 'play') { acc -= 1; sim.tick(); n++; }
      if (acc > 1) acc = 1;
      markFire();
    }
    render();
    if (running) raf = requestAnimationFrame(frame);
  }
  function render() {
    if (!S.g) return;
    // Port: no drawing before the first frame has sized the canvas and read the colours.
    if (sizedW > 0) {
      drawTiles();
      const t = S.phase === 'play' ? Math.min(1, acc) : 1;
      fanOut();
      for (const b of S.bots) if (b.st === 'plank') drawOff(b, t); // switched-off bots lie in the pits, under everyone
      for (let i = S.bots.length - 1; i >= 0; i--) drawBot(S.bots[i]!, t); // earlier bots on top: the front of a queue stays visible
    }
    const lv = L();
    const ttl = `${num()} · ${lv.t}`;
    if ($('ttl').textContent !== ttl) $('ttl').textContent = ttl;
    $('goal').textContent = `Ziel: ${lv.need} von ${lv.n}`;
    let h = '';
    const cls: string[] = []; for (let i = 0; i < lv.n; i++) { const b = S.bots[i]; cls.push(!b ? '' : b.st === 'home' ? 'ok' : b.st === 'dead' ? 'bad' : b.st === 'plank' ? 'pl' : 'go'); }
    const ord: Record<string, number> = { ok: 0, go: 1, '': 2, pl: 3, bad: 3 }; cls.sort((a, b) => ord[a]! - ord[b]!);
    cls.forEach((c, i) => { h += `<span class="dot ${c}"></span>`; if (i === lv.need - 1 && lv.need < lv.n) h += `<span class="goal" title="Ziel"></span>`; });
    h += `<span id="wd-need">${S.saved} angekommen</span>`;
    const tl = $('tally'); if (tl.innerHTML !== h) tl.innerHTML = h;
  }
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const onTheme = () => readCols();
  const onResize = () => size();
  dark.addEventListener('change', onTheme);
  addEventListener('resize', onResize);
  intro();
  raf = requestAnimationFrame(frame);

  // The prototype's bot hook (prototypes/wenndann/bot.mjs); sim/simSwitch run a level on their own, no drawing.
  const hooks = window as unknown as { __proto?: unknown };
  const proto = {
    get phase() { return S.phase; }, get lvl() { return S.lvl; }, get result() { return S.result; }, get saved() { return S.saved; }, get lost() { return S.lost; },
    get planks() { return S.planks; }, get prog() { return S.prog.map((r) => ({ ...r })); }, get msg() { return S.msg; }, get log() { return S.log; }, get tick() { return S.tick; },
    get slots() { return L().slots; }, get levels() { return nInPart; }, get need() { return L().need; }, get n() { return L().n; }, get sheet() { return !!sheet; },
    part: part.no, from: part.from,
    bots: () => S.bots.map((b) => ({ id: b.id, x: b.x, y: b.y, st: b.st })),
    sim: (l: number, prog: Rule[]) => runLevel(l, prog),
    simSwitch: (l: number, prog0: Rule[], prog1: Rule[], t: number) => runLevel(l, prog0, { prog: prog1, at: t }),
  };
  hooks.__proto = proto;

  return {
    pause() { running = false; cancelAnimationFrame(raf); },
    resume() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    dispose() {
      running = false; cancelAnimationFrame(raf);
      dark.removeEventListener('change', onTheme);
      removeEventListener('resize', onResize);
      if (hooks.__proto === proto) delete hooks.__proto;
      host.replaceChildren();
    },
  };
}
