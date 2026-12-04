// ── astromap.js ───────────────────────────────────────────────────────────
// Astrocartography panel: the natal planets' (and Fortune's) MC / IC / rising /
// setting lines on a world map, parans, and for any place clicked or searched
// the lines within the orb (with Davis's east/west house) and the relocated
// chart. The math is in astro.js (astroMapLines etc.); this file only draws.
// Map outline: Natural Earth 1:110m via world-atlas (public domain), loaded
// on first open so it stays out of the main bundle.

import {
  astroMapPoints, astroMapLines, astroMapDistances, astroMapParans, relocatedChart,
  astroMapWeights, astroMapScore, BEST_PLACE_FOCUS, formatEclipticDegree,
  astroMapAspectPoints, ACG_ASPECTS, localSpaceLines, localSpaceDistances, bearingDistance,
  tropicalTrueNode, meanLilith,
} from './astro.js';
import { WORLD_CITIES } from './world-cities.js';
import { MAP_CITIES } from './map-cities.js';
import { initPlacePicker } from './place-picker.js';

export const ACG_COLORS = {
  Sun: '#d49a00', Moon: '#7b8794', Mercury: '#1f9d55', Venus: '#d6336c',
  Mars: '#c0392b', Jupiter: '#2e6fd6', Saturn: '#3d4b5c',
  Uranus: '#0f9d9a', Neptune: '#4b55c9', Pluto: '#7a4b2a', Fortune: '#8e44ad',
  Node: '#7a8b00', Lilith: '#222222',
};
const NODES = new Set(['Node', 'Lilith']);
const ASP_GLYPH = Object.fromEntries(ACG_ASPECTS.map(a => [a.deg, a.glyph]));
const ASP_BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
const OUTER = new Set(['Uranus', 'Neptune', 'Pluto']);
const DASH = { MC: '', IC: '5 4', ASC: '', DSC: '2 3' };
const W = 360, H = 170; // viewBox: lon −180…180, lat 85…−85

let land = null; // SVG path data, built once
async function landPath() {
  if (land) return land;
  const topo = (await import('world-atlas/countries-110m.json')).default;
  const { scale: [kx, ky], translate: [tx, ty] } = topo.transform;
  // Delta-decoded, de-quantised arcs.
  const arcs = topo.arcs.map(arc => { let x = 0, y = 0; return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * kx + tx, y * ky + ty]; }); });
  const ring = idx => {
    const pts = [];
    for (const i of idx) {
      const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i];
      pts.push(...(pts.length ? a.slice(1) : a));
    }
    return 'M' + pts.map(([lo, la]) => `${(lo + 180).toFixed(2)},${(85 - la).toFixed(2)}`).join('L') + 'Z';
  };
  let d = '';
  for (const g of topo.objects.countries.geometries) {
    if (g.type === 'Polygon') for (const r of g.arcs) d += ring(r);
    else if (g.type === 'MultiPolygon') for (const p of g.arcs) for (const r of p) d += ring(r);
  }
  return (land = d);
}

const ANGLE_NAME = { MC: 'MC', IC: 'IC', ASC: 'rising', DSC: 'setting' };
const paranEnds = x => [x.meridian ?? x.other, x.horizon];
const paranText = (x, g) => paranEnds(x).map(e => `<span style="color:${ACG_COLORS[e.key]}">${g(e.key)}</span> ${e.key} ${ANGLE_NAME[e.angle]}`).join(' × ');
const paranPlain = x => paranEnds(x).map(e => `${e.key} ${ANGLE_NAME[e.angle]}`).join(' × ');
const xy = ([lon, lat]) => `${(lon + 180).toFixed(2)},${(85 - lat).toFixed(2)}`;

const state = { focus: 'overall', orbKm: 500, parans: true, paranLat: false, outer: true, cities: true, zodiaco: false, nodes: false, houses: 'placidus', aspects: 'off', localSpace: false, place: null, view: { x: 0, y: 0, w: W, h: H } };

export async function openAstroMap(args) {
  const { panel, titleEl, bodyEl, natalDate, natalLat, natalLon, fortuneElon, glyph } = args;
  const map = astroMapPoints(natalDate, fortuneElon, { outer: state.outer, zodiaco: state.zodiaco, nodes: state.nodes });
  const lines = astroMapLines(map);
  // Aspect lines: kept apart from map so they never enter the best-places score.
  const aspKeys = state.aspects === 'off' ? [] : state.aspects === 'all' ? ASP_BODIES.filter(k => state.outer || !OUTER.has(k)) : [state.aspects];
  const aspMap = astroMapAspectPoints(natalDate, aspKeys, { zodiaco: state.zodiaco });
  const aspLines = astroMapLines(aspMap);
  // Local space: great circles from the birthplace along each body's bearing.
  const lsKeys = [...ASP_BODIES.filter(k => state.outer || !OUTER.has(k))];
  const lsExtra = state.nodes ? { Node: tropicalTrueNode(natalDate), Lilith: meanLilith(natalDate) } : {};
  if (fortuneElon != null) lsExtra.Fortune = fortuneElon;
  const lsLines = state.localSpace ? localSpaceLines(natalDate, natalLat, natalLon, lsKeys, lsExtra) : [];
  const compass = az => ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][Math.round(az / 22.5) % 16];
  const lsName = l => `${l.key} local space — bearing ${l.azimuth.toFixed(1)}° (${compass(l.azimuth)}) from the birthplace`;
  const aspName = (key, asp, angle) => `${key} ${ASP_GLYPH[asp]} ${ANGLE_NAME[angle]}`;
  const parans = astroMapParans(map);
  const { weights, notes, isDay } = astroMapWeights(natalDate, natalLat, natalLon);
  if (!state.outer) for (const k of ['Uranus', 'Neptune', 'Pluto']) delete weights[k];
  const rank = () => WORLD_CITIES.map(([name, lat, lon]) => ({ name, lat, lon, ...astroMapScore(map, weights, lat, lon, state.focus) })).sort((a, b) => b.score - a.score);
  const g = k => glyph(k);
  titleEl.textContent = 'Astrocartography';
  bodyEl.innerHTML = `<div class="am-root"><div class="am-loading">Loading map…</div></div>`;
  panel.hidden = false;
  const landD = await landPath();

  const lineSvg = lines.map(l => l.segments.map(s =>
    `<polyline class="am-line" data-key="${l.key}" data-angle="${l.angle}" points="${s.map(xy).join(' ')}" stroke="${ACG_COLORS[l.key]}" stroke-dasharray="${DASH[l.angle]}"><title>${l.key} ${l.angle}</title></polyline>`).join('')).join('');
  const aspSvg = aspLines.map(l => l.segments.map(s =>
    `<polyline class="am-line am-aspline" data-key="${l.key}" data-angle="${l.angle}" data-asp="${l.asp}" points="${s.map(xy).join(' ')}" stroke="${ACG_COLORS[l.key]}" stroke-dasharray="${DASH[l.angle]}"><title>${aspName(l.key, l.asp, l.angle)}</title></polyline>`).join('')).join('');
  const lsSvg = lsLines.map(l => l.segments.map(sg =>
    `<polyline class="am-lsline${sg.half ? ' am-ls-back' : ''}" data-key="${l.key}" points="${sg.pts.map(xy).join(' ')}" stroke="${ACG_COLORS[l.key]}"><title>${lsName(l)}${sg.half ? ' (back half, past the antipode)' : ''}</title></polyline>`).join('')).join('');
  const paranSvg = parans.map(p => `<circle class="am-paran" cx="${(p.lon + 180).toFixed(2)}" cy="${(85 - p.lat).toFixed(2)}" r="0.9"><title>${paranPlain(p)} — latitude ${p.lat.toFixed(1)}°</title></circle>`).join('');

  bodyEl.innerHTML = `<div class="am-root">
    <div class="am-tools">
      <div class="am-place-wrap"><input class="am-place-input" type="text" placeholder="Search a place…" autocomplete="off" spellcheck="false" aria-label="Place"><ul class="am-place-list" role="listbox" hidden></ul></div>
      <label>Orb <input class="am-orb" type="range" min="100" max="1200" step="50" value="${state.orbKm}"> <span class="am-orb-val">${state.orbKm} km</span></label>
      <label><input class="am-parans-tg" type="checkbox"${state.parans ? ' checked' : ''}> Parans</label>
      <label title="Draw every paran's latitude across the map: Davis holds the whole parallel is affected, ±1°"><input class="am-paranlat-tg" type="checkbox"${state.paranLat ? ' checked' : ''}> Paran latitudes</label>
      <label title="Uranus, Neptune and Pluto: Lewis's and Davis's standard 40 lines include them"><input class="am-outer-tg" type="checkbox"${state.outer ? ' checked' : ''}> ♅ ♆ ♇</label>
      <label title="True North Node and mean Black Moon Lilith (ecliptic points)"><input class="am-nodes-tg" type="checkbox"${state.nodes ? ' checked' : ''}> ☊ ⚸</label>
      <label title="In zodiaco: lines where each planet's zodiac degree is on the angle, matching the relocated chart. Off (in mundo): where the planet itself rises, sets or culminates"><input class="am-zod-tg" type="checkbox"${state.zodiaco ? ' checked' : ''}> In zodiaco</label>
      <label title="House system of the relocated chart">Houses <select class="am-houses"><option value="placidus"${state.houses === 'placidus' ? ' selected' : ''}>Placidus</option><option value="regio"${state.houses === 'regio' ? ' selected' : ''}>Regiomontanus</option></select></label>
      <label title="Aspect lines as Astro Gold draws them: where a point sextile, square or trine the planet (keeping its latitude; in zodiaco without it) is on an angle">Aspects <select class="am-aspects"><option value="off">Off</option>${ASP_BODIES.filter(k => state.outer || !OUTER.has(k)).map(k => `<option value="${k}"${state.aspects === k ? ' selected' : ''}>${g(k)} ${k}</option>`).join('')}<option value="all"${state.aspects === 'all' ? ' selected' : ''}>All</option></select></label>
      <label title="Local space (Astro Gold's planetary directions): each planet's compass bearing from the birthplace at birth, drawn as a great circle round the Earth"><input class="am-ls-tg" type="checkbox"${state.localSpace ? ' checked' : ''}> Local space</label>
      <label title="Capitals and big cities; more appear as you zoom in"><input class="am-cities-tg" type="checkbox"${state.cities ? ' checked' : ''}> Cities</label>
      <button type="button" class="ghost-btn am-reset" title="Whole world">⤢</button>
    </div>
    <div class="am-frame"><svg class="am-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
      <rect x="0" y="0" width="${W}" height="${H}" class="am-sea"/>
      <path d="${landD}" class="am-land" fill-rule="evenodd"/>
      <g class="am-grid">${[-60, -30, 30, 60].map(la => `<line x1="0" x2="${W}" y1="${85 - la}" y2="${85 - la}"/>`).join('')}${[-120, -60, 0, 60, 120].map(lo => `<line y1="0" y2="${H}" x1="${lo + 180}" x2="${lo + 180}"/>`).join('')}</g>
      <g class="am-circles">${[[0, 'Equator', 'am-equator'], [23.44, 'Tropic of Cancer', 'am-tropic'], [-23.44, 'Tropic of Capricorn', 'am-tropic'], [66.56, 'Arctic Circle', 'am-polar'], [-66.56, 'Antarctic Circle', 'am-polar']].map(([la, name, c]) => `<line class="${c}" x1="0" x2="${W}" y1="${85 - la}" y2="${85 - la}"><title>${name}</title></line>`).join('')}</g>
      <g class="am-paran-lats"${state.paranLat ? '' : ' style="display:none"'}>${parans.map(p => `<line x1="0" x2="${W}" y1="${(85 - p.lat).toFixed(2)}" y2="${(85 - p.lat).toFixed(2)}" stroke="${ACG_COLORS[paranEnds(p)[0].key]}"><title>${paranPlain(p)} — latitude ${p.lat.toFixed(1)}°</title></line>`).join('')}</g>
      <g class="am-parans"${state.parans ? '' : ' style="display:none"'}>${paranSvg}</g>
      <g class="am-paran-sel"></g>
      <g class="am-lslines">${lsSvg}</g>
      <g class="am-asplines">${aspSvg}</g>
      <g class="am-lines">${lineSvg}</g>
      <circle class="am-natal" cx="${natalLon + 180}" cy="${85 - natalLat}" r="1.3"><title>Birthplace</title></circle>
      <g class="am-best-marks"></g>
      <g class="am-sel"></g>
    </svg><svg class="am-badges"></svg></div>
    <div class="am-legend">${Object.entries(ACG_COLORS).filter(([k]) => (state.outer || !OUTER.has(k)) && (state.nodes || !NODES.has(k))).map(([k, c]) => `<span><i style="background:${c}"></i>${g(k)} ${k}</span>`).join('')}<span class="am-key">— MC · - - IC · — rising · ··· setting${state.localSpace ? ' · -·- local space' : ''} · ● paran · ○ birthplace</span></div>
    <div class="am-best"></div>
    <div class="am-info"><div class="yv-note">Click the map or search a place. Scroll to zoom, drag to pan.</div></div>
    <div class="yv-note">Astrocartography after Jim Lewis, read with Martin Davis (<i>Astrolocality Astrology</i>) and Gemini Brett. Lines are <i>${state.zodiaco ? 'in zodiaco' : 'in mundo'}</i>: where each natal planet${state.zodiaco ? '\'s zodiac degree (its ecliptic longitude, latitude ignored)' : ' (geocentric)'} and the Lot of Fortune were culminating (MC, solid), anticulminating (IC, dashed), rising (solid curve) or setting (dotted) at the birth moment. Brett asks to check both: <i>in mundo</i> is where the planet physically rises (the "earthly" view), <i>in zodiaco</i> matches the relocated chart's angles exactly (the "spiritual" view); they differ by the planet's ecliptic latitude, most for the Moon, Venus and Pluto. The North Node and Lilith (mean) have no latitude, so their lines are the same either way. <b>Side</b>: west of a line the planet has not yet reached that angle — angular (MC 10th, IC 4th, rising 1st, setting 7th); east of it the planet has just passed it — cadent (9th, 3rd, 12th, 6th) (Davis p.43). <b>Orb</b> has no standard: Lewis used 300–700 miles; Davis calls it personal choice; Brett asks how angular the planet is in the relocated chart — so the relocated chart (Davis's original technique, Brett's "crown jewel") is shown beside the lines; its houses are <i>in zodiaco</i> (by ecliptic degree), which can differ from the line's side for a planet with latitude, the Moon especially. <b>Parans</b> (Rob Hand; Davis pp.36–38): two planets angular at once — one on the meridian while the other rises or sets, or both on the horizon. Davis finds the crossing itself strongest but holds that the whole latitude is affected (orb ±1°), so the parans on the chosen place's latitude are drawn across the map; <i>Paran latitudes</i> draws them all. Brett finds the lines themselves more reliable than distant paran latitudes.</div>
  </div>`;

  const svg = bodyEl.querySelector('.am-svg');
  const info = bodyEl.querySelector('.am-info');
  const badgeSvg = bodyEl.querySelector('.am-badges');
  const setView = () => { const v = state.view; svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); svg.style.setProperty('--z', String(W / v.w)); drawBadges(); };
  // Glyph badges in the frame where each line leaves the visible map (as in
  // Astro Gold), and paran pairs at the left/right ends of the paran
  // latitudes drawn. Recomputed on every zoom / pan.
  function drawBadges() {
    const v = state.view, box = svg.getBoundingClientRect(), fr = badgeSvg.getBoundingClientRect();
    if (!box.width) return;
    const ox = box.left - fr.left, oy = box.top - fr.top, k = box.width / v.w;
    const sx = x => ox + (x - v.x) * k, sy = y => oy + (y - v.y) * k;
    const edges = { top: [], bottom: [], left: [], right: [] };
    const inside = (x, y) => x > v.x + 1e-6 && x < v.x + v.w - 1e-6 && y > v.y + 1e-6 && y < v.y + v.h - 1e-6;
    const side = (x, y) => { const d = [['left', Math.abs(x - v.x)], ['right', Math.abs(x - v.x - v.w)], ['top', Math.abs(y - v.y)], ['bottom', Math.abs(y - v.y - v.h)]]; return d.sort((a, b) => a[1] - b[1])[0][0]; };
    for (const l of [...lines, ...aspLines, ...lsLines]) for (const seg of l.segments) {
      const pts = (seg.pts ?? seg).map(([lo, la]) => [lo + 180, 85 - la]);
      const hits = [];
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], dx = x1 - x0, dy = y1 - y0;
        let t0 = 0, t1 = 1, ok = true;
        for (const [p, q] of [[-dx, x0 - v.x], [dx, v.x + v.w - x0], [-dy, y0 - v.y], [dy, v.y + v.h - y0]]) {
          if (p === 0) { if (q < 0) { ok = false; break; } continue; }
          const r = q / p; if (p < 0) { if (r > t1) { ok = false; break; } if (r > t0) t0 = r; } else { if (r < t0) { ok = false; break; } if (r < t1) t1 = r; }
        }
        if (!ok) continue;
        if (!inside(x0, y0)) hits.push([x0 + t0 * dx, y0 + t0 * dy]);
        if (!inside(x1, y1)) hits.push([x0 + t1 * dx, y0 + t1 * dy]);
      }
      const seen = [];
      for (const [x, y] of hits) {
        if (seen.some(([a, b]) => Math.abs(a - x) < 1e-3 && Math.abs(b - y) < 1e-3)) continue; seen.push([x, y]);
        const e = side(x, y); edges[e].push({ pos: e === 'top' || e === 'bottom' ? sx(x) : sy(y), keys: [l.key], asp: l.asp, ls: l.azimuth != null, title: l.azimuth != null ? lsName(l) : l.asp ? aspName(l.key, l.asp, l.angle) : `${l.key} ${ANGLE_NAME[l.angle]}` });
      }
    }
    const latsShown = [...(state.paranLat ? parans : []), ...(state.parans && state.place ? parans.filter(x => Math.abs(x.lat - state.place.lat) <= 1) : [])];
    for (const x of new Set(latsShown)) {
      const y = 85 - x.lat; if (y <= v.y || y >= v.y + v.h) continue;
      for (const e of ['left', 'right']) edges[e].push({ pos: sy(y), keys: paranEnds(x).map(q => q.key), title: paranPlain(x) });
    }
    const R = 7.5, out = [];
    // City dots and labels (screen pixels, so text stays one size): placed by
    // rank, each label tried right / left / above / below its dot, and skipped
    // if it would overlap a label already placed or leave the map.
    if (state.cities) {
      const placed = [], FS = 9.5, pad = 1.5;
      const hit = r => placed.some(q => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h);
      const inBox = r => r.x >= ox && r.y >= oy && r.x + r.w <= ox + box.width && r.y + r.h <= oy + box.height;
      const dotOf = (lat, lon) => { const x = sx(lon + 180), y = sy(85 - lat); return { x: x - 2, y: y - 2, w: 4, h: 4, cx: x, cy: y }; };
      // Reserve the rank-1 dots first so a label never covers a major city.
      const major = new Map(MAP_CITIES.filter(c => c[3] === 1).map(c => [c, dotOf(c[1], c[2])]).filter(([, d]) => inBox(d)));
      placed.push(...major.values());
      for (const c of MAP_CITIES) {
        const [name, lat, lon, rank] = c;
        if (rank === 3 && k < 4) continue; // whole-world view: rank 1–2 only
        let dot = major.get(c);
        if (rank === 1 && !dot) continue;
        if (!dot) { dot = dotOf(lat, lon); if (!inBox(dot) || hit(dot)) continue; }
        const x = dot.cx, y = dot.cy;
        const w = name.length * FS * 0.56 + pad * 2, h = FS + pad * 2;
        const spot = [[x + 3.5, y - h / 2, 'start'], [x - 3.5 - w, y - h / 2, 'end'], [x - w / 2, y - h - 3, 'middle'], [x - w / 2, y + 3, 'middle']]
          .map(([lx, ly, a]) => ({ x: lx, y: ly, w, h, a })).find(r => inBox(r) && !hit(r));
        if (!spot) { if (rank === 1) out.push(`<g class="am-city r1"><title>${escapeHtml(name)}</title><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.1"/></g>`); continue; }
        if (rank !== 1) placed.push(dot);
        placed.push(spot);
        const tx = spot.a === 'start' ? spot.x + pad : spot.a === 'end' ? spot.x + w - pad : spot.x + w / 2;
        out.push(`<g class="am-city r${rank}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rank === 1 ? 2.1 : 1.6}"/><text x="${tx.toFixed(1)}" y="${(spot.y + h / 2).toFixed(1)}" text-anchor="${spot.a}">${escapeHtml(name)}</text></g>`);
      }
    }
    const r0 = { top: oy - R - 3, bottom: oy + box.height + R + 3, left: ox - R - 3, right: ox + box.width + R + 3 };
    for (const [e, list] of Object.entries(edges)) {
      list.sort((a, b) => a.pos - b.pos);
      const horiz = e === 'top' || e === 'bottom';
      let last = -1e9;
      for (const b of list) {
        const w = (b.asp ? 2 : b.keys.length) * 2 * R; // a paran pair or an aspect line is two glyphs wide
        const span = horiz ? w : 2 * R;
        let pos = Math.max(b.pos, last + span / 2 + 1);
        last = pos + span / 2 - (horiz ? 0 : 0);
        const cx = horiz ? pos : r0[e], cy = horiz ? r0[e] : pos;
        const gl = b.keys.map((key, i) => {
          const gx = cx + (b.keys.length === 1 ? 0 : horiz ? (i - 0.5) * 2 * R : (e === 'left' ? -1 : 1) * i * 2 * R);
          return `<circle cx="${gx}" cy="${cy}" r="${R}" stroke="${ACG_COLORS[key]}"/><text x="${gx}" y="${cy}" fill="${ACG_COLORS[key]}">${g(key)}\uFE0E</text>`;
        }).join('');
        if (b.asp) {
          const k0 = b.keys[0], dx = horiz ? R : (e === 'left' ? -1 : 1) * R, ax = cx - (horiz ? R : 0), px = horiz ? cx + R : cx + dx * 2;
          out.push(`<g class="am-badge am-aspbadge"><title>${b.title}</title><rect x="${Math.min(ax, px) - R}" y="${cy - R}" width="${4 * R}" height="${2 * R}" rx="2" stroke="${ACG_COLORS[k0]}"/><text x="${ax}" y="${cy}" fill="#333">${ASP_GLYPH[b.asp]}\uFE0E</text><text x="${px}" y="${cy}" fill="${ACG_COLORS[k0]}">${g(k0)}\uFE0E</text></g>`);
          continue;
        }
        out.push(`<g class="am-badge"><title>${b.title}</title>${gl}</g>`);
      }
    }
    badgeSvg.innerHTML = out.join('');
  }
  setView();

  const select = (lat, lon, name) => { state.place = { lat, lon, name }; render(); };
  function render() {
    const sel = bodyEl.querySelector('.am-sel');
    const p = state.place;
    bodyEl.querySelectorAll('.am-line, .am-lsline').forEach(el => el.classList.remove('am-near'));
    drawBadges();
    if (!p) { sel.innerHTML = ''; bodyEl.querySelector('.am-paran-sel').innerHTML = ''; return; }
    sel.innerHTML = `<circle cx="${p.lon + 180}" cy="${85 - p.lat}" r="1.4" class="am-place"/>`;
    const near = astroMapDistances(map, p.lat, p.lon).filter(d => d.km <= state.orbKm);
    near.forEach(d => bodyEl.querySelectorAll(`.am-lines .am-line[data-key="${d.key}"][data-angle="${d.angle}"]`).forEach(el => el.classList.add('am-near')));
    const angleName = { MC: 'MC', IC: 'IC', ASC: 'rising', DSC: 'setting' };
    const rows = near.map(d => `<tr><td><span style="color:${ACG_COLORS[d.key]}">${g(d.key)}</span> ${d.key} ${angleName[d.angle]}</td><td>${Math.round(d.km)} km</td><td>${d.side}</td><td>${d.house}${[1, 4, 7, 10].includes(d.house) ? ' (angular)' : ' (cadent)'}</td></tr>`).join('');
    const nearAsp = aspLines.length ? astroMapDistances(aspMap, p.lat, p.lon).filter(d => d.km <= state.orbKm) : [];
    nearAsp.forEach(d => bodyEl.querySelectorAll(`.am-aspline[data-key="${d.key}"][data-angle="${d.angle}"][data-asp="${d.asp}"]`).forEach(el => el.classList.add('am-near')));
    const aspRows = nearAsp.map(d => `<tr><td><span style="color:${ACG_COLORS[d.key]}">${g(d.key)}</span> ${ASP_GLYPH[d.asp]} ${d.key} · ${angleName[d.angle]}</td><td>${Math.round(d.km)} km</td><td>${d.side}</td></tr>`).join('');
    const lsNear = lsLines.length ? localSpaceDistances(lsLines, natalLat, natalLon, p.lat, p.lon).filter(d => d.km <= state.orbKm) : [];
    lsNear.forEach(d => bodyEl.querySelectorAll(`.am-lsline[data-key="${d.key}"]`).forEach(el => el.classList.add('am-near')));
    const bd = bearingDistance(natalLat, natalLon, p.lat, p.lon);
    const lsRows = lsNear.map(d => `<tr><td><span style="color:${ACG_COLORS[d.key]}">${g(d.key)}</span> ${d.key} · ${d.azimuth.toFixed(1)}° ${compass(d.azimuth)}</td><td>${Math.round(d.km)} km</td><td>${d.toward ? 'toward the planet' : 'away (opposite bearing)'}</td></tr>`).join('');
    const pr = parans.filter(x => Math.abs(x.lat - p.lat) <= 1).sort((a, b) => Math.abs(a.lat - p.lat) - Math.abs(b.lat - p.lat));
    bodyEl.querySelector('.am-paran-sel').innerHTML = state.parans ? pr.map(x => `<line class="am-paran-lat-sel" x1="0" x2="${W}" y1="${(85 - x.lat).toFixed(2)}" y2="${(85 - x.lat).toFixed(2)}" stroke="${ACG_COLORS[paranEnds(x)[0].key]}"><title>${paranPlain(x)} — latitude ${x.lat.toFixed(1)}°</title></line>`).join('') : '';
    const prRows = pr.map(x => `<tr><td>${paranText(x, g)}</td><td>${x.lat.toFixed(1)}°</td><td>${Math.round(Math.abs(((x.lon - p.lon + 540) % 360) - 180) * 111.32 * Math.cos(p.lat * Math.PI / 180))} km</td></tr>`).join('');
    const r = relocatedChart(natalDate, p.lat, p.lon, fortuneElon, { outer: state.outer, nodes: state.nodes });
    const hs = state.houses === 'placidus' && r.placidusCusps ? 'placidus' : 'regio', hsName = hs === 'placidus' ? 'Placidus' : 'Regiomontanus';
    const ns = (v, pos, neg) => `${Math.abs(v).toFixed(2)}°${v >= 0 ? pos : neg}`;
    info.innerHTML = `
      <div class="yv-row"><span>Place</span><span>${p.name ? `${escapeHtml(p.name)} · ` : ''}${ns(p.lat, 'N', 'S')} ${ns(p.lon, 'E', 'W')}</span></div>
      <div class="yv-row"><span>Score (${BEST_PLACE_FOCUS[state.focus].label.toLowerCase()})</span><span>${(() => { const sc = astroMapScore(map, weights, p.lat, p.lon, state.focus).score, all = rank(); return `${sc.toFixed(1)} — above ${all.filter(c => c.score < sc).length} of ${all.length} listed cities`; })()}</span></div>
      <div class="yv-row"><span>Relocated angles</span><span>ASC ${formatEclipticDegree(r.asc)} · MC ${formatEclipticDegree(r.mc)}</span></div>
      <div class="yv-row"><span>Relocated houses</span><span>${r.planets.map(x => `<span title="Placidus ${x.placidus ?? '—'} · Regiomontanus ${x.regio} · whole sign ${x.whole}">${g(x.key)} ${x[hs]}${x.whole !== x[hs] ? `<span class="am-ws">/${x.whole}</span>` : ''}</span>`).join(' · ')} <span class="am-ws">(${hsName} / whole sign where different${state.houses === 'placidus' && !r.placidusCusps ? '; Placidus is undefined at this latitude' : ''})</span></span></div>
      <table><thead><tr><th>Line within ${state.orbKm} km</th><th>Distance</th><th>Side</th><th>House (by side)</th></tr></thead><tbody>${rows || `<tr><td colspan="4">No line within the orb — Lewis: the nearest lines still act.</td></tr>`}</tbody></table>
      ${lsLines.length ? `<div class="yv-row"><span>From the birthplace</span><span>bearing ${bd.bearing.toFixed(1)}° (${compass(bd.bearing)}), ${Math.round(bd.km)} km</span></div><table><thead><tr><th>Local space line within ${state.orbKm} km</th><th>Distance</th><th>Half</th></tr></thead><tbody>${lsRows || '<tr><td colspan="3">None.</td></tr>'}</tbody></table>` : ''}
      ${aspLines.length ? `<table><thead><tr><th>Aspect line within ${state.orbKm} km</th><th>Distance</th><th>Side</th></tr></thead><tbody>${aspRows || '<tr><td colspan="3">None.</td></tr>'}</tbody></table>` : ''}
      ${state.parans ? `<table><thead><tr><th>Paran within ±1° latitude</th><th>Latitude</th><th>Crossing</th></tr></thead><tbody>${prRows || '<tr><td colspan="3">None.</td></tr>'}</tbody></table>` : ''}`;
  }

  const fmtLine = d => `<span style="color:${ACG_COLORS[d.key]}">${g(d.key)}</span>${ANGLE_NAME[d.angle]} ${Math.round(d.km)} km${d.side === 'west' ? '' : ' (cadent)'}`;
  function renderBest() {
    const box = bodyEl.querySelector('.am-best');
    const ranked = rank();
    const top = ranked.slice(0, 12), bottom = ranked.slice(-5).reverse();
    const row = (c, i) => `<tr class="am-best-row" data-lat="${c.lat}" data-lon="${c.lon}" data-name="${escapeHtml(c.name)}"><td>${i}</td><td>${escapeHtml(c.name)}</td><td>${c.score.toFixed(1)}</td><td>${c.lines.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution)).slice(0, 4).map(fmtLine).join(' · ')}</td></tr>`;
    const wt = Object.entries(weights).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span title="${(notes[k] ?? []).join('; ')}">${g(k)} ${v > 0 ? '+' : ''}${v.toFixed(1)}</span>`).join(' ');
    box.innerHTML = `
      <div class="am-best-head"><b>Best places</b>
        <select class="am-focus">${Object.entries(BEST_PLACE_FOCUS).map(([k, f]) => `<option value="${k}"${k === state.focus ? ' selected' : ''}>${f.label}</option>`).join('')}</select>
        <span class="am-ws">${WORLD_CITIES.length} cities · ${isDay ? 'day' : 'night'} chart · weights ${wt}</span></div>
      <table><thead><tr><th>#</th><th>Place</th><th>Score</th><th>Lines</th></tr></thead><tbody>${top.map((c, i) => row(c, i + 1)).join('')}
      <tr><td colspan="4" class="am-ws">Lowest</td></tr>${bottom.map((c, i) => row(c, ranked.length - i)).join('')}</tbody></table>`;
    bodyEl.querySelector('.am-best-marks').innerHTML = top.map((c, i) => `<g class="am-best-mark"><circle cx="${c.lon + 180}" cy="${85 - c.lat}"/><text x="${c.lon + 180}" y="${85 - c.lat}">${i + 1}</text><title>${i + 1}. ${escapeHtml(c.name)} — ${c.score.toFixed(1)}</title></g>`).join('');
    box.querySelector('.am-focus').addEventListener('change', e => { state.focus = e.target.value; renderBest(); render(); });
    box.querySelectorAll('.am-best-row').forEach(tr => tr.addEventListener('click', () => {
      const lat = +tr.dataset.lat, lon = +tr.dataset.lon, v = state.view;
      v.w = Math.min(v.w, 90); v.h = v.w * H / W; v.x = lon + 180 - v.w / 2; v.y = 85 - lat - v.h / 2; clamp(); setView();
      select(lat, lon, tr.dataset.name);
      bodyEl.querySelector('.am-info').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }));
  }

  // Zoom (wheel, about the cursor), pan (drag), select (click without drag).
  const toMap = e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const m = pt.matrixTransform(svg.getScreenCTM().inverse()); return { x: m.x, y: m.y }; };
  const clamp = () => { const v = state.view; v.w = Math.min(W, Math.max(12, v.w)); v.h = v.w * H / W; v.x = Math.min(W - v.w, Math.max(0, v.x)); v.y = Math.min(H - v.h, Math.max(0, v.y)); };
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    const m = toMap(e), v = state.view, f = Math.exp(e.deltaY * 0.0015);
    v.x = m.x - (m.x - v.x) * f; v.y = m.y - (m.y - v.y) * f; v.w *= f; clamp(); setView();
  }, { passive: false });
  let drag = null;
  svg.addEventListener('pointerdown', e => { drag = { sx: e.clientX, sy: e.clientY, vx: state.view.x, vy: state.view.y, moved: false }; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    const k = state.view.w / svg.getBoundingClientRect().width;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    if (drag.moved) { state.view.x = drag.vx - dx * k; state.view.y = drag.vy - dy * k; clamp(); setView(); }
  });
  svg.addEventListener('pointerup', e => {
    if (drag && !drag.moved) { const m = toMap(e); select(85 - m.y, m.x - 180, null); }
    drag = null;
  });
  bodyEl.querySelector('.am-reset').addEventListener('click', () => { state.view = { x: 0, y: 0, w: W, h: H }; setView(); });
  bodyEl.querySelector('.am-orb').addEventListener('input', e => { state.orbKm = +e.target.value; bodyEl.querySelector('.am-orb-val').textContent = `${state.orbKm} km`; render(); });
  bodyEl.querySelector('.am-paranlat-tg').addEventListener('change', e => { state.paranLat = e.target.checked; bodyEl.querySelector('.am-paran-lats').style.display = state.paranLat ? '' : 'none'; drawBadges(); });
  bodyEl.querySelector('.am-outer-tg').addEventListener('change', e => { state.outer = e.target.checked; openAstroMap(args); });
  bodyEl.querySelector('.am-zod-tg').addEventListener('change', e => { state.zodiaco = e.target.checked; openAstroMap(args); });
  bodyEl.querySelector('.am-nodes-tg').addEventListener('change', e => { state.nodes = e.target.checked; openAstroMap(args); });
  bodyEl.querySelector('.am-ls-tg').addEventListener('change', e => { state.localSpace = e.target.checked; openAstroMap(args); });
  bodyEl.querySelector('.am-aspects').addEventListener('change', e => { state.aspects = e.target.value; openAstroMap(args); });
  bodyEl.querySelector('.am-houses').addEventListener('change', e => { state.houses = e.target.value; render(); });
  bodyEl.querySelector('.am-cities-tg').addEventListener('change', e => { state.cities = e.target.checked; drawBadges(); });
  bodyEl.querySelector('.am-parans-tg').addEventListener('change', e => { state.parans = e.target.checked; bodyEl.querySelector('.am-parans').style.display = state.parans ? '' : 'none'; render(); });
  initPlacePicker({
    input: bodyEl.querySelector('.am-place-input'), list: bodyEl.querySelector('.am-place-list'),
    onSelect: r => {
      // Centre and zoom on the place found.
      const v = state.view; v.w = Math.min(v.w, 60); v.h = v.w * H / W; v.x = r.lon + 180 - v.w / 2; v.y = 85 - r.lat - v.h / 2; clamp(); setView();
      select(r.lat, r.lon, r.short);
    },
  });
  renderBest();
  render();
}

const escapeHtml = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
