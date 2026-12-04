// ── astro.js ──────────────────────────────────────────────────────────────
// Thin wrapper around astronomy-engine: real planetary positions, converted
// between ecliptic / equatorial / horizontal coordinate systems. No fudged
// data — every position in the scene comes from here.

import * as Astronomy from 'astronomy-engine';
import { CONSTELLATION_LINES } from './constellation-data.js';

export const PLANETS = [
  { key: 'Sun', body: Astronomy.Body.Sun },
  { key: 'Moon', body: Astronomy.Body.Moon },
  { key: 'Mercury', body: Astronomy.Body.Mercury },
  { key: 'Venus', body: Astronomy.Body.Venus },
  { key: 'Mars', body: Astronomy.Body.Mars },
  { key: 'Jupiter', body: Astronomy.Body.Jupiter },
  { key: 'Saturn', body: Astronomy.Body.Saturn },
];

export function makeObserver(latitude, longitude) {
  return new Astronomy.Observer(latitude, longitude, 0);
}

export const ZODIAC_SIGNS = [
  { name: 'Aries', glyph: '♈', element: 'fire' },
  { name: 'Taurus', glyph: '♉', element: 'earth' },
  { name: 'Gemini', glyph: '♊', element: 'air' },
  { name: 'Cancer', glyph: '♋', element: 'water' },
  { name: 'Leo', glyph: '♌', element: 'fire' },
  { name: 'Virgo', glyph: '♍', element: 'earth' },
  { name: 'Libra', glyph: '♎', element: 'air' },
  { name: 'Scorpio', glyph: '♏', element: 'water' },
  { name: 'Sagittarius', glyph: '♐', element: 'fire' },
  { name: 'Capricorn', glyph: '♑', element: 'earth' },
  { name: 'Aquarius', glyph: '♒', element: 'air' },
  { name: 'Pisces', glyph: '♓', element: 'water' },
];

// ── Egyptian bounds (terms) ──────────────────────────────────────────────
// Each sign split into 5 unequal terms, each ruled by one of the 5 non-
// luminary classical planets. The oldest, most widely-attested bounds table
// (per Ptolemy, who describes it as the older Egyptian system as against
// his own revised terms) — distinct from "Ptolemaic terms". `to` is the
// cumulative end-of-term degree within the sign (0-30). Verified against
// reference tables: summing each planet's degrees across all 12 signs gives
// Saturn 57°, Jupiter 79°, Mars 66°, Venus 82°, Mercury 76° (=360° total),
// the standard checksum for this table.
export const EGYPTIAN_BOUNDS = [
  [{ ruler: 'Jupiter', to: 6 }, { ruler: 'Venus', to: 12 }, { ruler: 'Mercury', to: 20 }, { ruler: 'Mars', to: 25 }, { ruler: 'Saturn', to: 30 }], // Aries
  [{ ruler: 'Venus', to: 8 }, { ruler: 'Mercury', to: 14 }, { ruler: 'Jupiter', to: 22 }, { ruler: 'Saturn', to: 27 }, { ruler: 'Mars', to: 30 }], // Taurus
  [{ ruler: 'Mercury', to: 6 }, { ruler: 'Jupiter', to: 12 }, { ruler: 'Venus', to: 17 }, { ruler: 'Mars', to: 24 }, { ruler: 'Saturn', to: 30 }], // Gemini
  [{ ruler: 'Mars', to: 7 }, { ruler: 'Venus', to: 13 }, { ruler: 'Mercury', to: 19 }, { ruler: 'Jupiter', to: 26 }, { ruler: 'Saturn', to: 30 }], // Cancer
  [{ ruler: 'Jupiter', to: 6 }, { ruler: 'Venus', to: 11 }, { ruler: 'Saturn', to: 18 }, { ruler: 'Mercury', to: 24 }, { ruler: 'Mars', to: 30 }], // Leo
  [{ ruler: 'Mercury', to: 7 }, { ruler: 'Venus', to: 17 }, { ruler: 'Jupiter', to: 21 }, { ruler: 'Mars', to: 28 }, { ruler: 'Saturn', to: 30 }], // Virgo
  [{ ruler: 'Saturn', to: 6 }, { ruler: 'Mercury', to: 14 }, { ruler: 'Jupiter', to: 21 }, { ruler: 'Venus', to: 28 }, { ruler: 'Mars', to: 30 }], // Libra
  [{ ruler: 'Mars', to: 7 }, { ruler: 'Venus', to: 11 }, { ruler: 'Mercury', to: 19 }, { ruler: 'Jupiter', to: 24 }, { ruler: 'Saturn', to: 30 }], // Scorpio
  [{ ruler: 'Jupiter', to: 12 }, { ruler: 'Venus', to: 17 }, { ruler: 'Mercury', to: 21 }, { ruler: 'Saturn', to: 26 }, { ruler: 'Mars', to: 30 }], // Sagittarius
  [{ ruler: 'Mercury', to: 7 }, { ruler: 'Jupiter', to: 14 }, { ruler: 'Venus', to: 22 }, { ruler: 'Saturn', to: 26 }, { ruler: 'Mars', to: 30 }], // Capricorn
  [{ ruler: 'Mercury', to: 7 }, { ruler: 'Venus', to: 13 }, { ruler: 'Jupiter', to: 20 }, { ruler: 'Mars', to: 25 }, { ruler: 'Saturn', to: 30 }], // Aquarius
  [{ ruler: 'Venus', to: 12 }, { ruler: 'Jupiter', to: 16 }, { ruler: 'Mercury', to: 19 }, { ruler: 'Mars', to: 28 }, { ruler: 'Saturn', to: 30 }], // Pisces
];

// The Egyptian bound a given ecliptic longitude falls in. signIndex/termIndex
// together uniquely identify the term-segment (used to detect a "change of
// bound" even at a same-ruler-but-different-sign boundary, which is still a
// real transition since bounds reset per sign).
export function boundOf(elonDeg) {
  const norm = ((elonDeg % 360) + 360) % 360;
  const signIndex = Math.floor(norm / 30);
  const degInSign = norm % 30;
  const terms = EGYPTIAN_BOUNDS[signIndex];
  const termIndex = terms.findIndex(t => degInSign < t.to);
  const idx = termIndex === -1 ? terms.length - 1 : termIndex;
  const fromDeg = idx === 0 ? 0 : terms[idx - 1].to;
  return { ruler: terms[idx].ruler, signIndex, termIndex: idx, fromDeg, toDeg: terms[idx].to };
}

// "14° Ari" style — the point's position expressed as degree-within-sign,
// same convention most chart displays use rather than raw 0-360 longitude.
export function formatEclipticDegree(elonDeg) {
  const norm = ((elonDeg % 360) + 360) % 360;
  const signIndex = Math.floor(norm / 30);
  const degInSign = Math.floor(norm % 30);
  return `${degInSign}°${ZODIAC_SIGNS[signIndex].name.slice(0, 3)}`;
}

// How many days of real motion (centered on "now") to sample when tracing a
// planet's path — wide enough to capture one full retrograde loop. Roughly
// matched to each body's synodic period. Sun/Moon excluded (no loop / loop
// too fast to be legible at this scale).
export const PATH_WINDOW_DAYS = {
  Mercury: 70,
  Venus: 300,
  Mars: 420,
  Jupiter: 220,
  Saturn: 200,
};

// Topocentric RA (hours)/Dec (deg) of-date — required (not J2000) for Horizon().
export function equatorialOf(body, date, observer) {
  const eq = Astronomy.Equator(body, date, observer, true, true);
  return { ra: eq.ra, dec: eq.dec };
}

// Geocentric ecliptic longitude/latitude (deg) — the zodiac-sign coordinate.
export function eclipticOf(body, date) {
  const vec = Astronomy.GeoVector(body, date, true);
  const ecl = Astronomy.Ecliptic(vec);
  return { elon: ecl.elon, elat: ecl.elat };
}

// Apparent motion in ecliptic longitude: 'retrograde' (℞), 'stationary'
// (crawling — about to turn, or just turned) or 'direct'. speed is deg/day,
// central difference over ±12h. Sun/Moon never retrograde. Stationary
// thresholds are per-planet (a fixed deg/day cutoff would flag every slow
// outer-planet day and no Mercury one).
const STATIONARY_SPEED = { Mercury: 0.08, Venus: 0.06, Mars: 0.03, Jupiter: 0.012, Saturn: 0.006 };
export function planetMotion(key, body, date) {
  if (key === 'Sun' || key === 'Moon') return { speed: null, motion: 'direct' };
  const half = 12 * 3600000;
  const a = eclipticOf(body, new Date(date.getTime() - half)).elon;
  const b = eclipticOf(body, new Date(date.getTime() + half)).elon;
  const speed = ((b - a + 540) % 360) - 180;
  const motion = Math.abs(speed) < STATIONARY_SPEED[key] ? 'stationary' : speed < 0 ? 'retrograde' : 'direct';
  return { speed, motion };
}

// Moon's horizon position + real apparent magnitude — the moonlight input
// the Schaefer sky-brightness model needs (skybrightness.js). Real
// magnitude (not a fixed guess) since it drives the model's actual
// moonlight-brightness term, same as Stellarium's own atmosphere.c does.
export function computeMoonInfo(date, observer) {
  const { ra, dec } = equatorialOf(Astronomy.Body.Moon, date, observer);
  const { azimuth, altitude } = horizonOf(date, observer, ra, dec);
  const mag = Astronomy.Illumination(Astronomy.Body.Moon, date).mag;
  return { altitude, azimuth, mag };
}

// Sun+Moon altitude only, deliberately NOT the full computeSkyState (which
// also computes every other planet, both angle circles, and the pole —
// wasted work when called dozens of times to build a day/night brightness
// curve, see day-slider.js).
export function computeSunMoonAltitude(date, observer) {
  const sunEq = equatorialOf(Astronomy.Body.Sun, date, observer);
  const moonEq = equatorialOf(Astronomy.Body.Moon, date, observer);
  const sunAlt = horizonOf(date, observer, sunEq.ra, sunEq.dec).altitude;
  const moonAlt = horizonOf(date, observer, moonEq.ra, moonEq.dec).altitude;
  return { sunAlt, moonAlt };
}

// RA(hours)/Dec(deg) → azimuth(deg, 0=N/90=E)/altitude(deg) for this observer+time.
export function horizonOf(date, observer, raHours, decDeg) {
  return Astronomy.Horizon(date, observer, raHours, decDeg, 'normal');
}

// Same, but WITHOUT atmospheric refraction — refraction bends real light
// depending on altitude (strongest near the horizon, ~0 at zenith), so it's
// correct for a real star or planet's apparent position but wrong to use
// when deriving a PURE coordinate-frame rotation (equatorial → horizontal),
// since refraction isn't a rigid rotation and would introduce a small
// (~0.001-0.01, verified numerically) systematic error into that transform.
function horizonOfAirless(date, observer, raHours, decDeg) {
  return Astronomy.Horizon(date, observer, raHours, decDeg, null);
}

// The rotation that carries the equatorial frame (RA=0,Dec=0 → +X;
// Dec=+90 → +Y) into this observer/moment's horizontal (alt/az) frame, as
// two unit vectors an orthonormal-basis-alignment can be built from. Used
// to orient a star-texture sphere (built with plain equatorial UVs) into
// the scene's alt/az space — verified against horizonOf directly for
// several RA/Dec (machine-precision match once refraction is excluded, see
// horizonOfAirless above).
export function computeSkyRotationBasis(date, observer, radius = 1) {
  const poleH = horizonOfAirless(date, observer, 0, 90);
  const equinoxH = horizonOfAirless(date, observer, 0, 0);
  return {
    poleXYZ: altAzToXYZ(poleH.altitude, poleH.azimuth, radius),
    equinoxXYZ: altAzToXYZ(equinoxH.altitude, equinoxH.azimuth, radius),
  };
}

// A point ON the ecliptic (elon, elat=0..) → equatorial RA/Dec of-date, so it
// can be run through horizonOf() the same way a planet is.
// Uses the TRUE ecliptic of date (ECT) — the same frame Astronomy.Ecliptic()
// reports planet longitudes in. (ECL would be the J2000 ecliptic: ~0.34° off
// in 1976, growing with distance from 2000 — shifted every angle/cusp/aspect
// point relative to the planets.)
export function eclipticPointToEquatorial(elonDeg, elatDeg, date) {
  const sphere = new Astronomy.Spherical(elatDeg, elonDeg, 1);
  const eclVec = Astronomy.VectorFromSphere(sphere, date);
  const rot = Astronomy.Rotation_ECT_EQD(date);
  const eqVec = Astronomy.RotateVector(rot, eclVec);
  return Astronomy.EquatorFromVector(eqVec); // { ra (hours), dec, dist, vec }
}

// Inverse of eclipticPointToEquatorial: RA(hours)/Dec(deg) of-date → ecliptic
// longitude/latitude (deg) of-date. Needed to find a directed (primary-
// motion) point's zodiac position, since primary motion advances RA — an
// equatorial quantity — not ecliptic longitude directly.
//
// `rotation`, if given, is a precomputed Astronomy.Rotation_EQD_ECT(date) —
// pass it when calling this many times for the SAME date (e.g. sampling a
// direction's whole arc, or a whole directions table): the rotation itself
// involves nutation/precession and is by far the expensive part, and it
// only depends on `date`, not on raHours/decDeg, so recomputing it per
// sample is pure waste. Omit it for one-off calls.
export function equatorialOfDateToEcliptic(raHours, decDeg, date, rotation) {
  const sphere = new Astronomy.Spherical(decDeg, raHours * 15, 1);
  const eqVec = Astronomy.VectorFromSphere(sphere, date);
  const rot = rotation ?? Astronomy.Rotation_EQD_ECT(date);
  const eclVec = Astronomy.RotateVector(rot, eqVec);
  const sph = Astronomy.SphereFromVector(eclVec);
  return { elon: ((sph.lon % 360) + 360) % 360, elat: sph.lat };
}

// Alt/Az (deg) → unit-sphere xyz. North=+Z, East=+X, zenith=+Y (right-handed).
export function altAzToXYZ(altitudeDeg, azimuthDeg, radius = 1) {
  const alt = (altitudeDeg * Math.PI) / 180;
  const az = (azimuthDeg * Math.PI) / 180;
  const x = radius * Math.cos(alt) * Math.sin(az);
  const y = radius * Math.sin(alt);
  const z = radius * Math.cos(alt) * Math.cos(az);
  return [x, y, z];
}

// Full data set the scene needs for one moment + one observer.
export function computeSkyState(date, latitude, longitude, radius = 1) {
  const observer = makeObserver(latitude, longitude);

  const planets = PLANETS.map(({ key, body }) => {
    const { ra, dec } = equatorialOf(body, date, observer);
    const { azimuth, altitude } = horizonOf(date, observer, ra, dec);
    const { elon, elat } = eclipticOf(body, date);
    return {
      key, ra, dec, azimuth, altitude, elon, elat,
      xyz: altAzToXYZ(altitude, azimuth, radius),
    };
  });

  const equatorPoints = [];
  const eclipticPoints = [];
  const STEPS = 144;
  for (let i = 0; i <= STEPS; i++) {
    const t = (i / STEPS) * 360;

    const { azimuth: eqAz, altitude: eqAlt } = horizonOf(date, observer, t / 15, 0);
    equatorPoints.push({ deg: t, xyz: altAzToXYZ(eqAlt, eqAz, radius) });

    const eclEq = eclipticPointToEquatorial(t, 0, date);
    const { azimuth: ecAz, altitude: ecAlt } = horizonOf(date, observer, eclEq.ra, eclEq.dec);
    eclipticPoints.push({
      deg: t, azimuth: ecAz, altitude: ecAlt, ra: eclEq.ra, dec: eclEq.dec,
      xyz: altAzToXYZ(ecAlt, ecAz, radius),
    });
  }

  // North celestial pole direction (Dec=90, RA irrelevant).
  const poleHorizon = horizonOf(date, observer, 0, 90);
  const poleXYZ = altAzToXYZ(poleHorizon.altitude, poleHorizon.azimuth, radius);

  // The four angles — Midheaven/Imum Coeli (meridian crossings of the
  // ecliptic) and Ascendant/Descendant (horizon crossings) — located
  // numerically from the sampled ecliptic circle rather than closed-form
  // trig, since we already have the full sampled circle to hand.

  // Angles are computed in closed form (exact), not read off the 2.5°
  // ecliptic sample grid or the refracted horizon: the MC/IC snapped to the
  // nearest sample (up to ±1.25° off) and the ASC was found where the
  // REFRACTED altitude crosses 0 (~1° off at this latitude). Astrology's
  // angles are geometric: RAMC = local apparent sidereal time, true
  // obliquity of date, matching the frame planets' longitudes use.
  const rad = Math.PI / 180;
  const ramc = (((Astronomy.SiderealTime(date) * 15 + longitude) % 360) + 360) % 360;
  const eps = Astronomy.e_tilt(new Astronomy.AstroTime(date)).tobl * rad;
  const R = ramc * rad;
  const norm360 = d => ((d % 360) + 360) % 360;
  const mcElon = norm360(Math.atan2(Math.sin(R), Math.cos(R) * Math.cos(eps)) / rad);
  // Two solutions differ by 180°; the rising (eastern) one has azimuth in (0,180).
  let ascElon = norm360(Math.atan2(Math.cos(R), -(Math.sin(R) * Math.cos(eps) + Math.tan(latitude * rad) * Math.sin(eps))) / rad);
  const angleAt = elon => {
    const eclEq = eclipticPointToEquatorial(elon, 0, date);
    const { azimuth, altitude } = horizonOf(date, observer, eclEq.ra, eclEq.dec);
    return { deg: norm360(elon), azimuth, altitude, ra: eclEq.ra, dec: eclEq.dec, xyz: altAzToXYZ(altitude, azimuth, radius) };
  };
  const ascEq = eclipticPointToEquatorial(ascElon, 0, date);
  if (!(horizonOfAirless(date, observer, ascEq.ra, ascEq.dec).azimuth < 180)) ascElon = norm360(ascElon + 180);
  const mc = angleAt(mcElon);
  const ic = angleAt(mcElon + 180);
  const asc = angleAt(ascElon);
  const dsc = angleAt(ascElon + 180);
  // Part of Fortune: Asc + Moon − Sun, the same by day and by night (Ptolemy's
  // and Morin's form — no night reversal), taken on the ecliptic (latitude 0).
  // Matches the ⊗ printed in the textbook's charts (9°59′ Tau, 21°50′ Cap).
  const lonOf = key => planets.find(p => p.key === key).elon;
  const fortune = angleAt(ascElon + lonOf('Moon') - lonOf('Sun'));

  return { observer, planets, equatorPoints, eclipticPoints, poleXYZ, mc, ic, asc, dsc, fortune };
}

// A planet's real path across the sky over `windowDays` centered on `date`
// (its actual retrograde loop). Each sampled day's REAL ecliptic position
// (elon, elat) is projected through the *same* frozen equatorial/horizon
// frame as everything else on the sphere for `date` — so the loop appears
// as an accurate deviation from the static ecliptic circle drawn for "now",
// exactly matching how the reference software plots it. Not a live-changing
// animation; a snapshot of motion relative to today's sky orientation.
export function computePlanetPath(body, date, observer, windowDays, radius = 1, stepDays = 3) {
  const points = [];
  for (let d = -windowDays; d <= windowDays; d += stepDays) {
    const sampleDate = new Date(date.getTime() + d * 86400000);
    const { elon, elat } = eclipticOf(body, sampleDate);
    const eclEq = eclipticPointToEquatorial(elon, elat, date); // frozen frame = display date
    const { azimuth, altitude } = horizonOf(date, observer, eclEq.ra, eclEq.dec);
    points.push({ offsetDays: d, elon, elat, xyz: altAzToXYZ(altitude, azimuth, radius) });
  }
  const maxLat = points.reduce((m, p) => (Math.abs(p.elat) > Math.abs(m.elat) ? p : m), points[0]);
  return { points, maxLat };
}

// A planet's circle of position: the great circle of constant right
// ascension running from pole to pole through the planet (its "hour
// circle"). Depends only on the planet's RA, not its declination — the
// circle passes through the planet regardless of how far it sits from the
// equator. Where this circle crosses the celestial equator (Dec=0) is the
// planet's mundane position.
export function computePositionCircle(raHours, date, observer, radius = 1, steps = 180) {
  const points = [];
  for (let i = 0; i <= steps * 2; i++) {
    const phi = (i / (steps * 2)) * 360;
    const onNearSide = phi <= 180;
    const dec = onNearSide ? phi - 90 : 270 - phi;
    const ra = onNearSide ? raHours : (raHours + 12) % 24;
    const { azimuth, altitude } = horizonOf(date, observer, ra, dec);
    points.push(altAzToXYZ(altitude, azimuth, radius));
  }
  const mundane = horizonOf(date, observer, raHours, 0);
  return { points, mundaneXYZ: altAzToXYZ(mundane.altitude, mundane.azimuth, radius) };
}

// ── Primary directions (equatorial/"in mundo") ────────────────────────────
// The promissor's directed position advances in RA at the rate of diurnal
// (primary) motion; the significator's position circle — fixed RA — stays
// put. Naibod's key converts degrees of that advance into years of life:
// the Sun's mean daily motion, 0°59'08" = 0.98556°/year (1° of arc ≈ 1.0147
// years) — the value the Predictive Astrology Textbook gives, used as-is
// rather than re-derived from 360/365.2422 (0.98565°). If the forward arc
// exceeds 180°, promissor and significator swap roles (a "converse"
// direction) rather than predicting a 180+ year wait.
export const NAIBOD_DEG_PER_YEAR = 59 / 60 + 8 / 3600;

// A sidereal day (rotation relative to the stars, not the sun) is ~23h56m4s —
// slightly shorter than a calendar day, since the calendar day also has to
// cover the sun's own ~0.9856 deg of motion (see NAIBOD_DEG_PER_YEAR above).
// Used to simulate primary/diurnal motion: reproject a body's NATAL RA/Dec
// through a LATER sidereal moment (real horizon rotation) without touching
// its real orbital position, so playback shows the natal sky visibly
// turning — not a single marker creeping across an otherwise-static scene.
const SIDEREAL_DAY_MS = 86164090.5;
export function siderealRotatedDate(natalDate, rotationDeg) {
  return new Date(natalDate.getTime() + (rotationDeg / 360) * SIDEREAL_DAY_MS);
}

function forwardArcDeg(fromDeg, toDeg) {
  return (((toDeg - fromDeg) % 360) + 360) % 360;
}

// promissor/significator: { key, body }. Declination of the moving point is
// held at its natal value throughout — diurnal rotation is a rotation about
// the pole, so a real point's declination never changes as it turns; only
// its RA-relative-to-the-horizon does.
// point: { key, body } for a planet (RA/Dec looked up via equatorialOf), or
// { key, ra, dec } for an angle (ASC/DSC/MC/IC — already computed, no body
// to look up). Directing an angle is a standard technique in its own right
// (directing the Ascendant to a promissor's aspect/conjunction is one of the
// most common primary-direction methods), so angles work in either role.
function resolveEquatorial(point, date, observer) {
  return point.body ? geocentricEquatorialOf(point.body, date) : { ra: point.ra, dec: point.dec };
}

// Geocentric RA/Dec of-date. Primary directions use these, not the
// topocentric ones equatorialOf() gives for drawing: the Moon's parallax
// (up to ~1°) shifted its directions by well over a year.
function geocentricEquatorialOf(body, date) {
  const vec = Astronomy.GeoVector(body, date, true);
  const eq = Astronomy.EquatorFromVector(Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(date), vec));
  return { ra: eq.ra, dec: eq.dec };
}

// Shared by both arc systems below: once a system has decided WHICH point
// moves, WHICH stays fixed, and the arc's length in degrees, the simulated
// motion itself (advance RA at Naibod's rate, natal declination held fixed)
// and everything derived from it — directedXYZ, directedElon, the rendered
// sweep — is identical regardless of which system found that arc length.
function buildDirectionResult(moving, fixed, movingEq, arcDeg, swapped, natalDate, observer, radius, opts) {
  const movingRA0 = movingEq.ra * 15;
  const movingDec = movingEq.dec;
  const arcYears = arcDeg / NAIBOD_DEG_PER_YEAR;

  // opts.raSign: +1 advances RA (legacy RA/Placidus systems), -1 decreases it
  // — real primary (diurnal) motion carries points westward, i.e. hour angle
  // up / RA down relative to the natal houses (Regiomontanus system below).
  const raSign = opts.raSign ?? 1;
  function directedRAHours(tYears) {
    const t = Math.max(0, Math.min(tYears, arcYears));
    return (((movingRA0 + raSign * t * NAIBOD_DEG_PER_YEAR) % 360) + 360) % 360 / 15;
  }

  function directedXYZ(tYears) {
    const { azimuth, altitude } = horizonOf(natalDate, observer, directedRAHours(tYears), movingDec);
    return altAzToXYZ(altitude, azimuth, radius);
  }

  // The moving point's ecliptic longitude at t years into the direction —
  // not needed for the horizon-frame sweep itself, but is how a directed
  // point's Egyptian bound (or sign) is found: primary motion advances RA,
  // so its zodiacal position has to be read off via the inverse transform.
  // The EQD->ECL rotation depends only on natalDate (fixed for this whole
  // direction), so it's computed once here rather than per sample — matters
  // when a caller (e.g. the directions table) samples this hundreds of
  // times per direction across hundreds of directions.
  const eqdEclRotation = Astronomy.Rotation_EQD_ECT(natalDate);
  function directedElon(tYears) {
    return equatorialOfDateToEcliptic(directedRAHours(tYears), movingDec, natalDate, eqdEclRotation).elon;
  }

  // Skippable — bulk table generation (computeAllDirections) needs the
  // summary numbers for hundreds of combinations, not each one's rendered
  // sweep path.
  const sweepPoints = [];
  if (!opts.skipSweep) {
    const STEPS = 60;
    for (let i = 0; i <= STEPS; i++) sweepPoints.push(directedXYZ((i / STEPS) * arcYears));
  }

  return {
    movingKey: moving.key, fixedKey: fixed.key, swapped,
    arcDeg, arcYears, directedXYZ, directedElon, sweepPoints,
  };
}

// opts.selfReturn: a planet directed to its OWN natal position (promissor
// and significator are the same body, cast in plain conjunction) — the
// forward arc is genuinely 0deg (already there), but the meaningful
// question here is "when does primary motion bring it all the way back
// around", i.e. one full primary rotation, 360deg (~365 years via Naibod —
// not coincidentally close to a calendar year, since Naibod's key IS the
// sun's mean motion). Without this flag a same-body direction just
// reports an instant (0-year) arc, which isn't a useful answer.
export function computeDirection(promissor, significator, natalDate, observer, radius = 1, opts = {}) {
  const pEq = resolveEquatorial(promissor, natalDate, observer);
  const sEq = resolveEquatorial(significator, natalDate, observer);
  const pRAdeg = pEq.ra * 15;
  const sRAdeg = sEq.ra * 15;

  const forward = forwardArcDeg(pRAdeg, sRAdeg);
  const isSelfReturn = opts.selfReturn && forward === 0;

  // Self-return: no meaningful "swap" (promissor and significator are the
  // same point) — always the promissor completing one full primary
  // rotation back to itself.
  const swapped = !isSelfReturn && forward > 180;
  const moving = swapped ? significator : promissor;
  const fixed = swapped ? promissor : significator;
  const movingEq = swapped ? sEq : pEq;
  const arcDeg = isSelfReturn ? 360 : (swapped ? forwardArcDeg(sRAdeg, pRAdeg) : forward);

  return buildDirectionResult(moving, fixed, movingEq, arcDeg, swapped, natalDate, observer, radius, opts);
}

// ── Primary directions (Regiomontanus, in mundo) ──────────────────────────
// Classical formulation, verified against a published chart: each point sits
// on its own "circle of position" through the N/S points of the horizon; that
// circle's pole height is  tan(pole) = tan(lat)·|sin(A)|,  A being the hour
// angle where the circle crosses the equator. Both points are then placed by
// oblique ascension (RA -/+ ascensional difference under that pole, on the
// point's own east/west side) and the arc is the difference.
//   direct   (promissor carried west onto the significator): significator's pole
//   converse (significator carried west onto the promissor): promissor's pole
// For an ASC/DSC significator the pole is the latitude itself, so a direct
// arc to the ASC is plain oblique-ascension difference.
// Primary motion is westward, so the moving point's RA DECREASES (raSign -1).
function regiomontanusPoleDeg(hourAngleDeg, decDeg, latDeg) {
  const r = Math.PI / 180, phi = latDeg * r, H = hourAngleDeg * r, d = decDeg * r;
  // Point in horizon-frame (East, North, Up); circle normal = North-axis × P.
  const P = [-Math.cos(d) * Math.sin(H),
    Math.sin(d) * Math.cos(phi) - Math.cos(d) * Math.sin(phi) * Math.cos(H),
    Math.sin(d) * Math.sin(phi) + Math.cos(d) * Math.cos(phi) * Math.cos(H)];
  const n = [P[2], 0, -P[0]], e = [0, Math.cos(phi), Math.sin(phi)];
  let X = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]];
  const m = Math.hypot(...X);
  if (m < 1e-12) return latDeg; // point on the pole axis — degenerate, fall back to horizon
  X = X.map(v => v / m);
  if (X[0] * P[0] + X[1] * P[1] + X[2] * P[2] < 0) X = X.map(v => -v);
  const A = Math.atan2(-X[0], X[2] / Math.cos(phi));
  return (Math.atan(Math.tan(phi) * Math.abs(Math.sin(A))) * 180) / Math.PI;
}

function regiomontanusArcs(pEq, sEq, ramcDeg, latDeg) {
  const r = Math.PI / 180;
  const hourAngle = eq => { const h = (((ramcDeg - eq.ra * 15) % 360) + 360) % 360; return h > 180 ? h - 360 : h; };
  const arcVia = (poleEq, fromEq, toEq) => {
    const pole = regiomontanusPoleDeg(hourAngle(poleEq), poleEq.dec, latDeg);
    const east = hourAngle(poleEq) < 0;
    const oa = eq => {
      const ad = (Math.asin(Math.max(-1, Math.min(1, Math.tan(eq.dec * r) * Math.tan(pole * r)))) * 180) / Math.PI;
      return eq.ra * 15 + (east ? -ad : ad);
    };
    return (((oa(fromEq) - oa(toEq)) % 360) + 360) % 360;
  };
  return {
    direct: arcVia(sEq, pEq, sEq), // promissor -> significator, significator's pole
    converse: arcVia(pEq, sEq, pEq), // significator -> promissor, promissor's pole
  };
}

// angles: { mc } — only mc.ra (= RAMC) is needed.
export function computeRegiomontanusDirection(promissor, significator, natalDate, observer, angles, radius = 1, opts = {}) {
  const pEq = resolveEquatorial(promissor, natalDate, observer);
  const sEq = resolveEquatorial(significator, natalDate, observer);
  const dirOpts = { ...opts, raSign: -1 };

  const isSelfReturn = opts.selfReturn && promissor.key === significator.key;
  if (isSelfReturn) return buildDirectionResult(promissor, significator, pEq, 360, false, natalDate, observer, radius, dirOpts);

  const { direct, converse } = regiomontanusArcs(pEq, sEq, angles.mc.ra * 15, observer.latitude);
  // Book's rule (Morinus): when the promissor's path to the significator's
  // circle of position exceeds 180°, hold the promissor still and carry the
  // significator to it instead — a converse direction.
  // opts.directOnly: never swap — return-chart directions run the full 360°.
  const swapped = !opts.directOnly && direct > 180;
  const moving = swapped ? significator : promissor;
  const fixed = swapped ? promissor : significator;
  const movingEq = swapped ? sEq : pEq;
  return buildDirectionResult(moving, fixed, movingEq, swapped ? converse : direct, swapped, natalDate, observer, radius, dirOpts);
}

// ── Placidus semi-arc helpers (used by the Placidus house construction) ───
function semiArcsOf(decDeg, latDeg) {
  const x = Math.max(-1, Math.min(1, -Math.tan((latDeg * Math.PI) / 180) * Math.tan((decDeg * Math.PI) / 180)));
  const diurnal = (Math.acos(x) * 180) / Math.PI;
  return { diurnal, nocturnal: 180 - diurnal };
}

function hourAngleDeg(raHours, ramcHours) {
  const h = ((ramcHours - raHours) * 15) % 360;
  return h > 180 ? h - 360 : h < -180 ? h + 360 : h;
}

// H reduced to (-180,180] -> M in [-180,180]: 0=MC, ±90=ASC/DSC, ±180=IC.
function placidusQuadrantAngle(hDeg, sDiurnal) {
  const sNoct = 180 - sDiurnal;
  if (hDeg >= 0 && hDeg <= sDiurnal) return (hDeg / sDiurnal) * 90; // MC -> DSC
  if (hDeg > sDiurnal) return 90 + ((hDeg - sDiurnal) / sNoct) * 90; // DSC -> IC
  if (hDeg < 0 && hDeg >= -sDiurnal) return (hDeg / sDiurnal) * 90; // MC -> ASC
  return -180 + ((hDeg + 180) / sNoct) * 90; // IC -> ASC
}

// Same, but continuous across repeated 360° cycles of H (needed since a
// direction's arc can span many decades — many quadrant crossings).
function placidusUnwrappedAngle(hUnwrapped, sDiurnal) {
  const cycle = Math.floor((hUnwrapped + 180) / 360);
  return placidusQuadrantAngle(hUnwrapped - cycle * 360, sDiurnal) + cycle * 360;
}

// Smallest E >= 0 (degrees of H-decrease, i.e. of primary motion) such that
// the moving point's mundo angle, starting at hourAngle0, first reaches
// target's fixed mundo angle (targetH/targetSDiurnal) going forward.
function placidusArcDeg(hourAngle0, sDiurnal, targetH, targetSDiurnal) {
  const startM = placidusQuadrantAngle(hourAngle0, sDiurnal);
  const targetMBase = placidusQuadrantAngle(targetH, targetSDiurnal);
  let targetM = targetMBase;
  while (targetM > startM) targetM -= 360;
  while (targetM <= startM - 360) targetM += 360;
  if (Math.abs(targetM - startM) < 1e-9) return 0;

  const mAt = E => placidusUnwrappedAngle(hourAngle0 - E, sDiurnal);
  let lo = 0, hi = Math.max(360, (startM - targetM) * 2);
  while (mAt(hi) > targetM) hi *= 1.5;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (mAt(mid) > targetM) lo = mid; else hi = mid;
  }
  return hi;
}


// Every Egyptian-bound change the moving point passes through over the
// course of a direction — a change of dignity mid-direction is itself
// traditionally read as significant, not just where the direction lands.
// Samples directedElon() at fine resolution, then bisects around each
// detected sign/term change for a tight year estimate (same numeric-first
// approach as the rest of this file, rather than solving in closed form).
export function computeBoundCrossings(direction, steps = 2000) {
  const { arcYears, directedElon } = direction;
  if (!directedElon || arcYears <= 0) return [];

  const key = b => `${b.signIndex}.${b.termIndex}`;
  const boundAt = t => boundOf(directedElon(t));

  const crossings = [];
  let prevT = 0;
  let prevBound = boundAt(0);
  for (let i = 1; i <= steps; i++) {
    const t = (i / steps) * arcYears;
    const bound = boundAt(t);
    if (key(bound) !== key(prevBound)) {
      let lo = prevT, hi = t;
      const loKey = key(prevBound);
      for (let k = 0; k < 30; k++) {
        const mid = (lo + hi) / 2;
        if (key(boundAt(mid)) === loKey) lo = mid; else hi = mid;
      }
      crossings.push({ years: hi, elon: directedElon(hi), from: boundOf(directedElon(lo)), to: boundOf(directedElon(hi)) });
      prevBound = bound;
    }
    prevT = t;
  }
  return crossings;
}

// ── Star field ────────────────────────────────────────────────────────────
// catalog: [[raHours, decDeg, mag, name], ...] — real per-star data (see
// public/bright_stars.json's own sourcing note), not a photographic
// texture. Positions are computed once at natal time, same as everything
// else; the caller reprojects the whole field for playback via a single
// rotation about the natal pole axis rather than recomputing each star
// (verified numerically to match per-star horizonOf to ~0.005°, well
// under a point-star's visual size — the residual is pure atmospheric
// refraction, not an approximation error in the rotation itself).
export function computeStarField(date, observer, radius, catalog) {
  return catalog.map(([raHours, dec, mag, name]) => {
    const { azimuth, altitude } = horizonOf(date, observer, raHours, dec);
    return { xyz: altAzToXYZ(altitude, azimuth, radius), mag, name };
  });
}

// ── Equatorial grid (RA/Dec) ──────────────────────────────────────────────
// Declination parallels (fixed Dec, all RA) — same as the plain celestial
// equator line elsewhere in this file, their alt/az SHAPE is invariant
// under sidereal rotation (every point on a Dec-parallel gets the same
// hour-angle shift as time passes, so the curve just slides along itself
// rather than changing shape) — computed once, no reprojection needed.
// RA meridians (fixed RA, pole to pole) don't have that property — a
// meridian's alt/az shape genuinely sweeps as time passes, the same way
// the ecliptic line does, so the caller needs to reproject these during
// playback (see reprojectRotatables in main.js).
export function computeEquatorialGrid(date, observer, radius = 1, opts = {}) {
  const decStep = opts.decStep ?? 10;
  const raStepHours = opts.raStepHours ?? 1;
  const labelDec = opts.labelDec ?? 75; // where RA-meridian hour labels sit, away from pole clutter
  const STEPS = 72;

  const decCircles = [];
  for (let dec = -80; dec <= 80; dec += decStep) {
    if (dec === 0) continue; // the plain celestial equator line already covers this
    const points = [];
    for (let i = 0; i <= STEPS; i++) {
      const raHours = (i / STEPS) * 24;
      const { azimuth, altitude } = horizonOf(date, observer, raHours, dec);
      points.push({ ra: raHours, dec, xyz: altAzToXYZ(altitude, azimuth, radius) });
    }
    const labelH = horizonOf(date, observer, 0, dec);
    decCircles.push({ dec, points, labelXYZ: altAzToXYZ(labelH.altitude, labelH.azimuth, radius) });
  }

  const raMeridians = [];
  for (let raHours = 0; raHours < 24; raHours += raStepHours) {
    const points = [];
    for (let i = 0; i <= STEPS; i++) {
      const dec = -90 + (i / STEPS) * 180;
      const { azimuth, altitude } = horizonOf(date, observer, raHours, dec);
      points.push({ ra: raHours, dec, xyz: altAzToXYZ(altitude, azimuth, radius) });
    }
    const labelH = horizonOf(date, observer, raHours, labelDec);
    raMeridians.push({
      raHours, points,
      labelRa: raHours, labelDec, labelXYZ: altAzToXYZ(labelH.altitude, labelH.azimuth, radius),
    });
  }

  return { decCircles, raMeridians };
}

// ── Azimuthal grid (Alt/Az) ────────────────────────────────────────────────
// This app's own local horizon frame already IS alt/az (altAzToXYZ) —
// unlike the equatorial grid above, these lines never depend on date or
// observer and never need reprojection during playback: an altitude
// parallel or azimuth meridian is fixed relative to the horizon by
// definition, full stop.
export function computeAzimuthalGrid(radius = 1, opts = {}) {
  const altStep = opts.altStep ?? 10;
  const azStep = opts.azStep ?? 30;
  const labelAlt = opts.labelAlt ?? 75; // where azimuth-meridian labels sit, away from pole clutter
  const STEPS = 72;

  const altCircles = [];
  for (let alt = -80; alt <= 80; alt += altStep) {
    if (alt === 0) continue; // the horizon ring already covers this
    const points = [];
    for (let i = 0; i <= STEPS; i++) {
      const az = (i / STEPS) * 360;
      points.push({ az, alt, xyz: altAzToXYZ(alt, az, radius) });
    }
    altCircles.push({ alt, points, labelXYZ: altAzToXYZ(alt, 0, radius) });
  }

  const azMeridians = [];
  for (let az = 0; az < 360; az += azStep) {
    const points = [];
    for (let i = 0; i <= STEPS; i++) {
      const alt = -90 + (i / STEPS) * 180;
      points.push({ az, alt, xyz: altAzToXYZ(alt, az, radius) });
    }
    azMeridians.push({ az, points, labelXYZ: altAzToXYZ(labelAlt, az, radius) });
  }

  return { altCircles, azMeridians };
}

// A short arc through a given ecliptic longitude, perpendicular to the
// ecliptic/zodiac band — spans elat [-halfWidthDeg, +halfWidthDeg] through
// that point, deliberately NOT a full pole-to-pole great circle. Used for
// the live "ASC now" marker's own short crosshair line during day-rotation
// playback (see buildAscPerpendicularLine/setDayRotationDeg in main.js) —
// halfWidthDeg defaults a bit wider than computeZodiacBand's own ±4°, so
// the line visibly pokes out past the band on both sides.
export function computeAscPerpendicular(elonDeg, date, observer, radius = 1, halfWidthDeg = 6) {
  const STEPS = 24;
  const points = [];
  for (let i = 0; i <= STEPS; i++) {
    const elat = -halfWidthDeg + (i / STEPS) * (halfWidthDeg * 2);
    const eq = eclipticPointToEquatorial(elonDeg, elat, date);
    const { azimuth, altitude } = horizonOf(date, observer, eq.ra, eq.dec);
    points.push({ elat, xyz: altAzToXYZ(altitude, azimuth, radius) });
  }
  return { points };
}

// ── Zodiacal constellations ───────────────────────────────────────────────
// The 12 real star figures the zodiac signs are named after — genuinely
// different from the zodiac BAND (which is 12 equal 30° slices of the
// ecliptic, a coordinate convention) and from ZODIAC_SIGNS' glyphs. A
// constellation's actual boundary/shape doesn't line up with its "sign"'s
// 30° slice — e.g. the Sun spends about 45 days in the constellation Virgo
// but the zodiac sign Virgo is exactly 30°/~30 days, and the constellation
// Ophiuchus overlaps the ecliptic too even though it's not one of the 12
// signs. Star positions from CONSTELLATION_LINES (see that file for
// sourcing/verification) are fixed points, same as a planet's instantaneous
// RA/Dec — reproject them during playback the same way (see
// reprojectRotatables in main.js), unlike the equatorial grid's Dec circles.
export function computeConstellations(date, observer, radius = 1) {
  return CONSTELLATION_LINES.map(c => ({
    id: c.id,
    name: c.name,
    strands: c.strands.map(strand => strand.map(([raDeg, decDeg]) => {
      const raHours = (((raDeg % 360) + 360) % 360) / 15;
      const { azimuth, altitude } = horizonOf(date, observer, raHours, decDeg);
      return { ra: raHours, dec: decDeg, xyz: altAzToXYZ(altitude, azimuth, radius) };
    })),
  }));
}

// ── Zodiac band ────────────────────────────────────────────────────────────
// A thick ribbon following the ecliptic, split into the 12 signs. Each
// segment's inner/outer edges are real ecliptic-latitude offsets (±halfWidth)
// run through the same equatorial/horizon pipeline as everything else, not a
// flat visual approximation — the ribbon actually curves with the sky.
export function computeZodiacBand(date, observer, radius = 1, halfWidthDeg = 4, samplesPerSign = 8) {
  return ZODIAC_SIGNS.map((sign, s) => {
    const inner = [];
    const outer = [];
    for (let i = 0; i <= samplesPerSign; i++) {
      const elon = s * 30 + (i / samplesPerSign) * 30;
      const eqOuter = eclipticPointToEquatorial(elon, halfWidthDeg, date);
      const eqInner = eclipticPointToEquatorial(elon, -halfWidthDeg, date);
      const hOuter = horizonOf(date, observer, eqOuter.ra, eqOuter.dec);
      const hInner = horizonOf(date, observer, eqInner.ra, eqInner.dec);
      outer.push({ ra: eqOuter.ra, dec: eqOuter.dec, xyz: altAzToXYZ(hOuter.altitude, hOuter.azimuth, radius) });
      inner.push({ ra: eqInner.ra, dec: eqInner.dec, xyz: altAzToXYZ(hInner.altitude, hInner.azimuth, radius) });
    }
    const midEq = eclipticPointToEquatorial(s * 30 + 15, 0, date);
    const midH = horizonOf(date, observer, midEq.ra, midEq.dec);
    return {
      ...sign, index: s, inner, outer,
      midRa: midEq.ra, midDec: midEq.dec,
      midXYZ: altAzToXYZ(midH.altitude, midH.azimuth, radius),
    };
  });
}

// ── Morinus's plane of aspects ──────────────────────────────────────────────
// A great circle that (a) always passes through the planet's current
// position and (b) is inclined to the ecliptic by exactly the planet's
// maximum celestial latitude over its CURRENT node-to-node swing (not an
// arbitrary sampling window — the swing bounded by the two nearest zero-
// latitude crossings on either side of "now"). Those two constraints pin
// down the plane's tilt but leave its exact orientation (which of two
// mirror-image circles) ambiguous from the constraints alone; resolved by
// requiring the plane's local direction of travel at the planet's position
// to match the planet's actual direction of motion.
//
// This is solved as vector geometry (a plane through the origin has a unit
// normal N), not trig-formula branching:
//   - N must make angle `inclination` with the ecliptic pole Z=(0,0,1).
//   - N must be perpendicular to the planet's position vector P (so the
//     plane through the origin with normal N contains P).
// Those two conditions generically admit exactly two solutions for N
// (mirror images), disambiguated as described above.

const Z_AXIS = [0, 0, 1];
const eclipticToCartesian = (elonDeg, elatDeg) => {
  const lon = (elonDeg * Math.PI) / 180, lat = (elatDeg * Math.PI) / 180;
  return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
};
const cartesianToEcliptic = ([x, y, z]) => {
  const elat = (Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI;
  const elon = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return { elon, elat };
};
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale3 = (v, s) => [v[0] * s, v[1] * s, v[2] * s];
const norm3 = v => { const n = Math.hypot(...v) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };

// How far either side of "now" to look for the neighbouring latitude nodes.
// A planet's latitude swing between nodes lasts about half its sidereal
// period, so a fixed window (250 days was the old one) works for Venus and
// Mercury but silently truncates Mars, Jupiter and above — Saturn's swing is
// years long, which put its whole aspect plane in the wrong place.
const NODE_SEARCH_DAYS = { Mercury: 250, Venus: 400, Mars: 900, Jupiter: 2500, Saturn: 6000 };

export function computeAspectPlane(body, date, observer, radius = 1, searchWindowDays = NODE_SEARCH_DAYS[body] ?? 250, steps = 120) {
  const nowEcl = eclipticOf(body, date);
  const P0 = eclipticToCartesian(nowEcl.elon, nowEcl.elat);
  const sampleElat = d => eclipticOf(body, new Date(date.getTime() + d * 86400000)).elat;

  // Coarse scan (a long window at 1-day resolution would be thousands of
  // ephemeris calls per planet), then refine day-by-day inside the one
  // coarse step that contains the node / the maximum.
  const stride = Math.max(1, Math.round(searchWindowDays / 300));
  const nowSign = Math.sign(nowEcl.elat) || 1;
  const findNode = dir => {
    for (let d = dir * stride; Math.abs(d) <= searchWindowDays; d += dir * stride) {
      if (Math.sign(sampleElat(d)) !== nowSign) {
        for (let f = d - dir * (stride - 1); f !== d + dir; f += dir) {
          if (Math.sign(sampleElat(f)) !== nowSign) return f;
        }
        return d;
      }
    }
    return dir * searchWindowDays;
  };
  const prevNodeDay = findNode(-1);
  const nextNodeDay = findNode(1);

  // Max |latitude| within this single swing only — and WHERE it happens.
  let maxAbsLat = Math.abs(nowEcl.elat), maxDay = 0;
  for (let d = prevNodeDay; d <= nextNodeDay; d += stride) {
    const e = Math.abs(sampleElat(d));
    if (e > maxAbsLat) { maxAbsLat = e; maxDay = d; }
  }
  if (stride > 1 && maxDay !== 0) {
    for (let d = maxDay - stride; d <= maxDay + stride; d++) {
      const e = Math.abs(sampleElat(d));
      if (e > maxAbsLat) { maxAbsLat = e; maxDay = d; }
    }
  }
  const inclinationDeg = maxAbsLat;
  const iRad = (inclinationDeg * Math.PI) / 180;

  // Morin's circle of aspects: the plane through the planet's current position
  // whose inclination to the ecliptic equals the planet's maximum latitude in
  // the current swing (previous node -> next node). Two mirror-image planes
  // have that inclination through P0 (planet on the ascending or descending
  // side); the right one is the one whose own highest point falls where the
  // planet really reached its maximum. (A motion-direction test would be
  // meaningless for a planet at a station, as Saturn is at one test chart.)
  const maxEcl = eclipticOf(body, new Date(date.getTime() + maxDay * 86400000));
  const Zperp = sub3(Z_AXIS, scale3(P0, dot3(Z_AXIS, P0)));
  const sinGamma = Math.hypot(...Zperp) || 1e-9; // |component of Z perpendicular to P0|
  const e1 = norm3(Zperp);
  const e2 = norm3(cross3(P0, e1));
  const cosTheta = Math.max(-1, Math.min(1, Math.cos(iRad) / sinGamma));
  const theta0 = Math.acos(cosTheta);
  const buildN = theta => norm3([
    Math.cos(theta) * e1[0] + Math.sin(theta) * e2[0],
    Math.cos(theta) * e1[1] + Math.sin(theta) * e2[1],
    Math.cos(theta) * e1[2] + Math.sin(theta) * e2[2],
  ]);
  const Na = buildN(theta0);
  const Nb = buildN(-theta0);
  const peakElon = M => {
    const zp = sub3(Z_AXIS, scale3(M, dot3(Z_AXIS, M))); // in-plane direction of steepest ascent
    return cartesianToEcliptic(scale3(norm3(zp), Math.sign(maxEcl.elat) || 1)).elon;
  };
  const angDiff = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
  let N;
  if (maxDay !== 0) {
    N = angDiff(peakElon(Na), maxEcl.elon) <= angDiff(peakElon(Nb), maxEcl.elon) ? Na : Nb;
  } else {
    // Planet is AT its maximum: fall back to its real motion direction.
    const laterEcl = eclipticOf(body, new Date(date.getTime() + 6 * 3600000));
    const P1 = eclipticToCartesian(laterEcl.elon, laterEcl.elat);
    const realDir = norm3(sub3(P1, P0));
    const score = M => Math.abs(dot3(norm3(cross3(M, P0)), realDir));
    N = score(Na) >= score(Nb) ? Na : Nb;
  }
  // Orient N so increasing phase runs toward INCREASING ecliptic longitude at
  // P0 — computeAspectPoint's sinister(+)/dexter(-) sign depends on it.
  const east = norm3(cross3(Z_AXIS, P0));
  if (dot3(cross3(N, P0), east) < 0) N = N.map(x => -x);

  // Sample the circle: any two orthonormal vectors spanning the plane ⊥ N.
  const ref = Math.abs(N[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const u = norm3(cross3(N, ref));
  const v = cross3(N, u);

  const points = [];
  for (let k = 0; k <= steps; k++) {
    const phi = (k / steps) * 2 * Math.PI;
    const vec = [
      Math.cos(phi) * u[0] + Math.sin(phi) * v[0],
      Math.cos(phi) * u[1] + Math.sin(phi) * v[1],
      Math.cos(phi) * u[2] + Math.sin(phi) * v[2],
    ];
    const { elon, elat } = cartesianToEcliptic(vec);
    const eq = eclipticPointToEquatorial(elon, elat, date);
    const h = horizonOf(date, observer, eq.ra, eq.dec);
    points.push(altAzToXYZ(h.altitude, h.azimuth, radius));
  }

  return { points, inclinationDeg, planetElon: nowEcl.elon, planetElat: nowEcl.elat, N, P0, u, v, date };
}

// A classical aspect of the planet, cast IN THE ASPECT PLANE (not the
// ecliptic) — Morinus's whole point. The aspect point is simply the
// position on the same great circle offset by the aspect angle, measured
// along the circle from the planet's own position — same u/v parametrization
// already used to sample the plane's points, so this is exact, not a second
// approximation layered on top.
//
// offsetDeg: 60=sextile, 90=square, 120=trine, 180=opposition. sinister
// (direction of increasing sign order, the classical default) is positive;
// dexter (against the order of signs) is negative — pass -offsetDeg for it.
export function computeAspectPoint(aspectPlane, offsetDeg) {
  const { P0, u, v, date } = aspectPlane;
  const phi0 = Math.atan2(dot3(P0, v), dot3(P0, u));
  const phi = phi0 + (offsetDeg * Math.PI) / 180;
  const vec = [
    Math.cos(phi) * u[0] + Math.sin(phi) * v[0],
    Math.cos(phi) * u[1] + Math.sin(phi) * v[1],
    Math.cos(phi) * u[2] + Math.sin(phi) * v[2],
  ];
  const { elon, elat } = cartesianToEcliptic(vec);
  const eq = eclipticPointToEquatorial(elon, elat, date);
  return { elon, elat, ra: eq.ra, dec: eq.dec };
}

// ── Houses (Regiomontanus) ───────────────────────────────────────────────
// Classical "rational" house system: the celestial EQUATOR (not the
// ecliptic) is divided into 12 equal 30° arcs starting at the RAMC (the
// meridian). Through each division point, together with the North/South
// points of the local horizon, runs a "house circle" — its intersection
// with the ecliptic is the house cusp. Solved numerically (sample the
// ecliptic, find where it crosses each house-circle's plane), matching this
// file's existing style for ASC/DSC/MC/IC rather than closed-form trig.
//
// Houses 1/4/7/10 are exactly the ASC/IC/DSC/MC already computed elsewhere
// (true for any quadrant house system) — only 11/12/2/3/5/6/8/9 need this.
// Cusp k and cusp k+6 always share one house circle (antipodal division
// points on the equator give the exact same great circle), so only 4
// circles are needed for the remaining 8 cusps.
export function computeRegiomontanusHouses(date, observer, angles, radius = 1) {
  const { mc, ic, asc, dsc } = angles;
  const rad = Math.PI / 180;
  const ramcDeg = mc.ra * 15;

  // Closed form, in equatorial-of-date coordinates (no refraction, no
  // sampling — the earlier sampled/refracted version was up to ~6' off).
  // A house circle contains the horizon's North point and the equatorial
  // division point D; its normal is n = North × D. The cusp is where the
  // ecliptic (unit vector cos(l)·e1 + sin(l)·e2) lies in that plane:
  //   n·e1 cos(l) + n·e2 sin(l) = 0.
  const vec = (raDeg, decDeg) => [
    Math.cos(decDeg * rad) * Math.cos(raDeg * rad),
    Math.cos(decDeg * rad) * Math.sin(raDeg * rad),
    Math.sin(decDeg * rad),
  ];
  const north = vec(ramcDeg + 180, 90 - observer.latitude); // horizon North point, on the meridian
  const eq0 = eclipticPointToEquatorial(0, 0, date), eq90 = eclipticPointToEquatorial(90, 0, date);
  const e1 = vec(eq0.ra * 15, eq0.dec), e2 = vec(eq90.ra * 15, eq90.dec);

  function circleCrossings(offsetDeg) {
    const n = cross3(north, vec(ramcDeg + offsetDeg, 0));
    const l = Math.atan2(-dot3(n, e1), dot3(n, e2)) / rad;
    return [((l % 360) + 360) % 360, (((l + 180) % 360) + 360) % 360];
  }

  // Does x lie strictly between lo and hi going forward (increasing) from
  // lo, wrapping through 360 if hi < lo? Used to tell a cusp apart from its
  // antipodal opposite among a house circle's two ecliptic crossings.
  const between = (x, lo, hi) => {
    const span = ((hi - lo) % 360 + 360) % 360;
    const rel = ((x - lo) % 360 + 360) % 360;
    return rel > 0 && rel < span;
  };

  const cusps = { 1: asc.deg, 4: ic.deg, 7: dsc.deg, 10: mc.deg };
  const RANGE = {
    11: [mc.deg, asc.deg], 12: [mc.deg, asc.deg],
    2: [asc.deg, ic.deg], 3: [asc.deg, ic.deg],
    5: [ic.deg, dsc.deg], 6: [ic.deg, dsc.deg],
    8: [dsc.deg, mc.deg], 9: [dsc.deg, mc.deg],
  };
  const PAIRS = [[30, 11, 5], [60, 12, 6], [120, 2, 8], [150, 3, 9]];

  for (const [offsetDeg, a, b] of PAIRS) {
    for (const x of circleCrossings(offsetDeg)) {
      const [loA, hiA] = RANGE[a];
      cusps[between(x, loA, hiA) ? a : b] = x;
    }
  }

  return cusps; // { 1..12: ecliptic longitude in degrees }
}

// Rodrigues' rotation formula — rotates unit-or-not vector v by angle theta
// (radians) around unit axis `axis`. Used below to trace out a FULL great
// circle (not just find where it crosses something) by spinning the
// division point all the way around its own house-circle's axis.
function rotateAroundAxis(v, axis, theta) {
  const cosT = Math.cos(theta), sinT = Math.sin(theta);
  const cr = cross3(axis, v);
  const dp = dot3(axis, v);
  return [
    v[0] * cosT + cr[0] * sinT + axis[0] * dp * (1 - cosT),
    v[1] * cosT + cr[1] * sinT + axis[1] * dp * (1 - cosT),
    v[2] * cosT + cr[2] * sinT + axis[2] * dp * (1 - cosT),
  ];
}

// Every intermediate object behind computeRegiomontanusHouses above — the
// 12 equal 30° equatorial division points (starting at RAMC), each one's
// full "house circle" (the great circle through it and the North/South
// horizon points — NOT the celestial pole, the actual local horizon's own
// N/S), and where each circle meets the ecliptic. Built for the "how
// Regiomontanus works" animated construction (see buildRegiomontanusConstruction
// in scene.js) — the live chart itself still uses the cheaper
// computeRegiomontanusHouses, whose already-verified cusp longitudes this
// reuses directly rather than re-deriving them (avoids re-solving the
// house-vs-house+6 disambiguation problem computeRegiomontanusHouses'
// own `between()` check already handles).
//
// offsetDeg → house mapping: RAMC itself (offset 0) IS house 10 (MC) by
// definition, and house numbers count DOWN from there as offset increases
// (10,11,12,1,2,...,9) — verified against computeRegiomontanusHouses'
// own PAIRS table (offset 30 → houses [11,5], offset 120 → [2,8], etc.).
export function computeRegiomontanusConstruction(date, observer, angles, radius = 1) {
  const cusps = computeRegiomontanusHouses(date, observer, angles, radius);
  const ramcHours = angles.mc.ra;
  const NORTH = altAzToXYZ(0, 0, radius); // North point of the LOCAL HORIZON, not the celestial pole
  const CIRCLE_STEPS = 180;

  const houses = [];
  for (let house = 1; house <= 12; house++) {
    const offsetDeg = (((house - 10) * 30) % 360 + 360) % 360;
    const raHours = (((ramcHours + offsetDeg / 15) % 24) + 24) % 24;
    const hz = horizonOf(date, observer, raHours, 0); // dec=0 — a point ON THE CELESTIAL EQUATOR
    const divisionXYZ = altAzToXYZ(hz.altitude, hz.azimuth, radius);
    const axis = norm3(cross3(NORTH, divisionXYZ));

    const circlePoints = [];
    for (let i = 0; i <= CIRCLE_STEPS; i++) {
      circlePoints.push(rotateAroundAxis(divisionXYZ, axis, (i / CIRCLE_STEPS) * 2 * Math.PI));
    }

    const cuspDeg = cusps[house];
    const cuspEq = eclipticPointToEquatorial(cuspDeg, 0, date);
    const cuspH = horizonOf(date, observer, cuspEq.ra, cuspEq.dec);
    const cuspXYZ = altAzToXYZ(cuspH.altitude, cuspH.azimuth, radius);
    // A short tick crossing the zodiac band's own width (±4° elat, same as
    // computeZodiacBand) at the cusp's longitude — same helper the live ASC
    // crosshair uses, reused here so a cusp reads as "this exact point
    // across the sign," not just a ball floating near the ribbon.
    const cuspTickXYZ = computeAscPerpendicular(cuspDeg, date, observer, radius).points.map((p) => p.xyz);

    houses.push({ house, offsetDeg, raHours, divisionXYZ, circlePoints, cuspDeg, cuspXYZ, cuspTickXYZ });
  }
  // Sorted by offsetDeg (0→330, i.e. 10,11,12,1,2,...,9) — the natural
  // "sweep around the equator from RAMC" order to animate in, rather than
  // jumping around by house NUMBER.
  houses.sort((a, b) => a.offsetDeg - b.offsetDeg);

  return { ramcHours, northXYZ: NORTH, houses };
}

// ── Placidus construction (pedagogical) ───────────────────────────────────
// Placidus is a TEMPORAL construction, unlike Regiomontanus's spatial one
// above: a cusp is the ecliptic point that has completed a given FRACTION
// (1/3 or 2/3) of its OWN diurnal or nocturnal semi-arc — not a point on
// any great circle at all. Reuses this file's already-verified Placidus
// primary-direction math (semiArcsOf/placidusQuadrantAngle/hourAngleDeg
// above) rather than re-deriving the trisection from scratch.
//
// Target "mundo angle" (see placidusQuadrantAngle's own 0=MC/±90=ASC,DSC/
// ±180=IC convention) for each of the 8 non-angular cusps — houses 11,12
// trisect the MC→ASC quadrant; 2,3 trisect ASC→IC; 5,6 trisect IC→DSC;
// 8,9 trisect DSC→MC. Verified against computeRegiomontanusHouses' own
// RANGE table (same quadrant pairings: 11/12↔[mc,asc], 2/3↔[asc,ic], etc.)
const PLACIDUS_CUSP_TARGET_M = { 11: -30, 12: -60, 2: -120, 3: -150, 5: 150, 6: 120, 8: 60, 9: 30 };

// placidusQuadrantAngle(H, sDiurnal) is monotonically increasing in H
// across H∈(-180,180] (its four quadrant branches connect continuously at
// the boundaries) — bisect for the H whose M matches targetM, for a FIXED
// sDiurnal. Used to trace the curved locus below at each declination
// (where sDiurnal is fixed per point, unlike the cusp search further down
// where declination — and hence sDiurnal — varies WITH the unknown itself).
function placidusInverseH(targetM, sDiurnal) {
  let lo = -180, hi = 180;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (placidusQuadrantAngle(mid, sDiurnal) < targetM) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// Every intermediate object behind a Placidus house cusp — the curved
// locus of points (across declination) that have completed the cusp's own
// target fraction of their semi-arc, and where that locus happens to cross
// the ecliptic (the actual cusp). Built for the "how Placidus is built"
// animated construction (see buildPlacidusConstruction in scene.js) — nothing
// here feeds the live chart, which only offers Regiomontanus/whole-sign.
//
// A point's semi-arc is only defined while it actually rises and sets
// (cos(S)=-tan(lat)tan(dec) must stay in [-1,1]) — circumpolar declinations
// (|dec| > 90-|lat|, the co-latitude) never cross the horizon at all, so
// Placidus is undefined there. maxDecDeg below is that exact cutoff, not
// an approximation — the curves are clipped hard at it, and a cusp whose
// OWN ecliptic crossing would require going past it is left undefined
// (`houses[house]` stays unset) rather than guessed at.
export function computePlacidusConstruction(date, observer, angles, radius = 1) {
  const ramcHours = angles.mc.ra;
  const latDeg = observer.latitude;
  const maxDecDeg = 90 - Math.abs(latDeg);

  const STEPS_ECLIPTIC = 1440; // finer than Regiomontanus's 720 — these curves can bend sharply near the cutoff
  const fineEcliptic = [];
  for (let i = 0; i <= STEPS_ECLIPTIC; i++) {
    const t = (i / STEPS_ECLIPTIC) * 360;
    const eq = eclipticPointToEquatorial(t, 0, date);
    fineEcliptic.push({ deg: t, ra: eq.ra, dec: eq.dec });
  }
  const mAt = (entry) => placidusQuadrantAngle(hourAngleDeg(entry.ra, ramcHours), semiArcsOf(entry.dec, latDeg).diurnal);

  const houses = { 1: angles.asc.deg, 4: angles.ic.deg, 7: angles.dsc.deg, 10: angles.mc.deg };
  // xyz for the 4 angular cusps too — same shape as each curve's own
  // {house, cuspDeg, cuspXYZ} below, so the scene-builder can treat all 12
  // uniformly (the angular ones just skip the curve-growth animation).
  const angleXYZByHouse = { 1: angles.asc.xyz, 4: angles.ic.xyz, 7: angles.dsc.xyz, 10: angles.mc.xyz };
  const angleDegByHouse = { 1: angles.asc.deg, 4: angles.ic.deg, 7: angles.dsc.deg, 10: angles.mc.deg };
  const angleTickByHouse = Object.fromEntries(
    Object.entries(angleDegByHouse).map(([h, deg]) => [h, computeAscPerpendicular(deg, date, observer, radius).points.map((p) => p.xyz)]),
  );
  const curves = {};

  for (const [houseStr, targetM] of Object.entries(PLACIDUS_CUSP_TARGET_M)) {
    const house = Number(houseStr);

    // The cusp itself: where the ecliptic's own M(λ) crosses targetM — same
    // sample-then-bisect style as computeRegiomontanusHouses' circleCrossings.
    // The `Math.abs(ga - gb) < 180` guard rejects the ±180 (IC) wraparound
    // artifact (a genuine step-to-step crossing changes by a small fraction
    // of a degree at this sampling density; the wrap jumps by ~360) —
    // none of our 8 targets sit near that seam, so a real crossing never
    // gets caught by this guard.
    let cuspDeg = null;
    for (let i = 0; i < fineEcliptic.length - 1; i++) {
      const a = fineEcliptic[i], b = fineEcliptic[i + 1];
      const ga = mAt(a) - targetM, gb = mAt(b) - targetM;
      if ((ga >= 0) !== (gb >= 0) && Math.abs(ga - gb) < 180) {
        const frac = ga / (ga - gb);
        cuspDeg = (((a.deg + frac * (b.deg - a.deg)) % 360) + 360) % 360;
        break;
      }
    }
    if (cuspDeg == null) continue; // undefined at this latitude/date — left out entirely, not guessed at

    // The curved locus itself, NOT confined to the ecliptic — for each
    // valid declination, the point that has completed exactly this
    // fraction of ITS OWN semi-arc. This is what actually looks different
    // from Regiomontanus's great circles: a genuinely curved sheet, hard-
    // clipped at ±maxDecDeg rather than continuing indefinitely.
    const CURVE_STEPS = 120;
    const curvePoints = [];
    for (let i = 0; i <= CURVE_STEPS; i++) {
      const dec = -maxDecDeg + (i / CURVE_STEPS) * (2 * maxDecDeg);
      const H = placidusInverseH(targetM, semiArcsOf(dec, latDeg).diurnal);
      const raHours = (((ramcHours - H / 15) % 24) + 24) % 24;
      const hz = horizonOf(date, observer, raHours, dec);
      curvePoints.push(altAzToXYZ(hz.altitude, hz.azimuth, radius));
    }

    const cuspEq = eclipticPointToEquatorial(cuspDeg, 0, date);
    const cuspH = horizonOf(date, observer, cuspEq.ra, cuspEq.dec);
    // Same zodiac-band-width tick as Regiomontanus's own cusps — see that
    // function's identical line for why.
    const cuspTickXYZ = computeAscPerpendicular(cuspDeg, date, observer, radius).points.map((p) => p.xyz);
    houses[house] = cuspDeg;
    curves[house] = { house, targetM, curvePoints, cuspDeg, cuspXYZ: altAzToXYZ(cuspH.altitude, cuspH.azimuth, radius), cuspTickXYZ };
  }

  return { ramcHours, maxDecDeg, houses, angleXYZByHouse, angleTickByHouse, curves };
}

// Which house (1-12) an ecliptic longitude falls in, given a cusps object
// from computeRegiomontanusHouses. A point exactly on cusp h belongs to
// house h (the standard convention — a house starts at its own cusp).
export function houseOf(elonDeg, cusps) {
  const norm = ((elonDeg % 360) + 360) % 360;
  for (let h = 1; h <= 12; h++) {
    const lo = cusps[h], hi = cusps[h === 12 ? 1 : h + 1];
    if (lo == null || hi == null) continue;
    const span = ((hi - lo) % 360 + 360) % 360;
    const rel = ((norm - lo) % 360 + 360) % 360;
    if (rel === 0 || rel < span) return h;
  }
  return null;
}

// ── Houses (Whole Sign) ───────────────────────────────────────────────────
// The oldest, simplest house system: house 1 IS the entire zodiac sign
// containing the Ascendant (cusp = that sign's own 0°), each next house the
// next whole sign in order — no equator/RAMC math at all, unlike
// Regiomontanus above. Same flat { 1..12: elon } shape, so it's a drop-in
// for houseOf/renderChart2D either way.
export function computeWholeSignHouses(asc) {
  const signStart = Math.floor((((asc.deg % 360) + 360) % 360) / 30) * 30;
  const cusps = {};
  for (let h = 1; h <= 12; h++) cusps[h] = (signStart + (h - 1) * 30) % 360;
  return cusps;
}

// ── Full directions table ("Prognosis") ─────────────────────────────────────
// Every promissor/significator/aspect combination the source material's own
// software lists, sorted chronologically — not just the one currently
// selected in the main panel.

// ── Promissor strength (Morinus, as Borealis models it) ──────────────────
// A promissor (a planet's aspect or antiscion) is an "invisible copy" of the
// planet. Its strength in points, after Borealis's simplified Morinus model
// (github.com/aborealis/primary-directions-study, basic_astro_functions.py):
//   state = DIGNITIES[planet][sign] (domicile +5, exaltation +4, detriment
//   -5, fall -4; his table also gives Mars +2 in Pisces).
//   conjunction: state of the planet itself.
//   aspect: a square/opposition keeps only the planet's bad side (min(state,0)),
//   a sextile/trine only its good side (max(state,0)); then add the planet's
//   state in the sign where the aspect falls.
//   antiscion (mundane): state + intrinsic nature (+1 benefic/luminary, -1
//   Mars/Saturn) + the state at the antiscion's degree for the FAR antiscion
//   (the near one sits next to the planet itself, so it adds nothing).
// He keeps only promissors with |strength| >= 3 ("bright" ones) as able to
// promise an event; the rest at most allow one.
// Signs: Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi
export const MORIN_DIGNITIES = {
  Sun: [4, 0, 0, 0, 5, 0, -4, 0, 0, 0, -5, 0],
  Moon: [0, 4, 0, 5, 0, 0, 0, -4, 0, -5, 0, 0],
  Mercury: [0, 0, 5, 0, 0, 5, 0, 0, -5, 0, 0, -5],
  Venus: [-5, 5, 0, 0, 0, -4, 5, -5, 0, 0, 0, 4],
  Mars: [5, -5, 0, -4, 0, 0, -5, 5, 0, 4, 0, 2],
  Jupiter: [0, 0, -5, 4, 0, -5, 0, 0, 5, -4, 0, 5],
  Saturn: [-4, 0, 0, -5, -5, 0, 4, 0, 0, 5, 5, 0],
};
const signOf = elon => Math.floor((((elon % 360) + 360) % 360) / 30);
export function morinState(planetKey, elon) {
  const t = MORIN_DIGNITIES[planetKey];
  return t ? t[signOf(elon)] : null;
}
// glyph: '☌' '⚹' '□' '△' '☍' or 'ant' (antiscion; dir 'near'|'far'|'' ).
export function promissorStrength(planetKey, planetElon, glyph, landingElon, dir = '') {
  const st = morinState(planetKey, planetElon);
  if (st === null) return null; // outer planets, angles: no rulership, no score
  if (glyph === '☌') return st;
  if (glyph === 'ant' || glyph === 'c-ant') {
    const nature = (planetKey === 'Mars' || planetKey === 'Saturn') ? -1 : 1;
    return st + nature + (dir === 'near' ? 0 : morinState(planetKey, landingElon));
  }
  const malefic = glyph === '□' || glyph === '☍';
  return (malefic ? Math.min(st, 0) : Math.max(st, 0)) + morinState(planetKey, landingElon);
}

// Mundane antiscia (Morin, Borealis): the two points where the planet's
// diurnal circle — its circle of constant declination — crosses the
// ecliptic. For a planet exactly on the ecliptic these are the planet itself
// and its zodiacal antiscion (180° − λ); a planet's latitude moves both, so
// the "near" one becomes a real point beside it and the "far" one differs
// from 180° − λ. Returns [] when |dec| exceeds the obliquity (no crossing).
export function mundaneAntiscia(planetElon, decDeg, date) {
  const r = Math.PI / 180;
  const eps = Astronomy.e_tilt(new Astronomy.AstroTime(date)).tobl;
  const x = Math.sin(decDeg * r) / Math.sin(eps * r);
  if (Math.abs(x) > 1) return [];
  const l1 = ((Math.asin(x) / r) + 360) % 360, l2 = (180 - Math.asin(x) / r + 360) % 360;
  const d = l => Math.abs(((l - planetElon) % 360 + 540) % 360 - 180);
  const [near, far] = d(l1) <= d(l2) ? [l1, l2] : [l2, l1];
  return [{ dir: 'near', elon: near }, { dir: 'far', elon: far }];
}

export const ASPECT_DEFS = [
  { deg: 0, glyph: '☌', dir: null },
  { deg: 60, glyph: '⚹', dir: 'sinister' }, { deg: -60, glyph: '⚹', dir: 'dexter' },
  { deg: 90, glyph: '□', dir: 'sinister' }, { deg: -90, glyph: '□', dir: 'dexter' },
  { deg: 120, glyph: '△', dir: 'sinister' }, { deg: -120, glyph: '△', dir: 'dexter' },
  { deg: 180, glyph: '☍', dir: null }, // sinister/dexter coincide exactly at opposition
];

// pointKeys: the set of usable promissor/significator keys.
// resolvePoint(key): key -> {key,body} or {key,ra,dec}, same shape computeDirection expects.
// bodyOf(key): key -> astronomy-engine Body, or undefined/null for an angle
//   (angles only get the plain-conjunction variant — their "aspect plane"
//   would just be the ecliptic itself, elat is 0 by definition).
// opts.includeBoundCrossings: also emit a row (kind:'bound') for every
// Egyptian-bound a PLANET (or angle) enters via its own primary motion, from
// its own natal position — one self-directed timeline per point, computed
// once (not once per promissor/significator/aspect combination: a bound
// crossing is intrinsic to the moving point's own path, independent of
// which significator it's eventually being directed toward). Deliberately
// scoped to plain natal points only, not aspect-cast promissor points
// (e.g. "Mercury's opposition point") — those are a real promissor concept
// elsewhere in this table, but reading "a planet enters a new bound" as
// "a synthetic aspect-derived point enters a new bound" is confusing more
// than it's useful.
// opts.angles: { mc, ic, asc, dsc } (from computeSkyState) — when given
// alongside includeBoundCrossings, each bound-change row also gets `house`:
// the NATAL house (fixed, Regiomontanus) the crossing's zodiac position
// falls in — not a house that itself moves with the direction, the same
// "which of my houses is being activated" reading transits use.
export function computeAllDirections(pointKeys, resolvePoint, bodyOf, natalDate, observer, radius = 1, maxYears = 150, opts = {}) {
  const includeBoundCrossings = opts.includeBoundCrossings ?? true;
  const direct = (p, s, o) => computeRegiomontanusDirection(p, s, natalDate, observer, opts.angles, radius, { ...o, directOnly: opts.directOnly });
  // opts.periodDays: time the arc as a share of one return cycle (360° = the
  // whole period) instead of by Naibod's key — see computeReturnDirections.
  const periodDays = opts.periodDays ?? null;
  // opts.significatorOnlyKeys: points that receive directions but are never
  // directed themselves (the Part of Fortune).
  const significatorKeys = [...pointKeys, ...(opts.significatorOnlyKeys ?? [])];
  const rows = [];
  for (const promissorKey of pointKeys) {
    const body = bodyOf(promissorKey);
    const basePoint = resolvePoint(promissorKey);
    const aspectPlane = body ? computeAspectPlane(body, natalDate, observer, radius) : null;
    // An angle sits on the ecliptic (latitude 0), so its aspect "plane" is the
    // ecliptic itself: aspects are the ecliptic points ±deg away. Morin used
    // angles only as significators; Morinus and modern practice (Louis) let
    // them act as promissors too. House cusps stay conjunction-only.
    const angleDeg = body ? undefined : opts.angles?.[promissorKey.toLowerCase()]?.deg;
    const variants = (body || angleDeg !== undefined) ? [...ASPECT_DEFS] : [ASPECT_DEFS[0]];
    // opts.antiscia: also direct each planet's antiscia, conjunction only.
    //   'mundane' (Morin/Borealis): the near and far points where the
    //     planet's diurnal circle crosses the ecliptic (mundaneAntiscia).
    //   true / 'zodiacal': antiscion (mirror across the Cancer–Capricorn
    //     axis, 180° − λ) and contra-antiscion (across Aries–Libra, 360° − λ).
    if (opts.antiscia === 'mundane' && body && aspectPlane) {
      const dec = geocentricEquatorialOf(body, natalDate).dec;
      for (const a of mundaneAntiscia(aspectPlane.planetElon, dec, natalDate))
        variants.push({ deg: 0, glyph: 'ant', dir: a.dir, antiscion: () => a.elon });
    } else if (opts.antiscia && body) variants.push(
      { deg: 0, glyph: 'ant', dir: '', antiscion: l => 180 - l },
      { deg: 0, glyph: 'c-ant', dir: '', antiscion: l => 360 - l });

    for (const variant of variants) {
      let promissorPoint = basePoint;
      let promissorElon = aspectPlane ? aspectPlane.planetElon : (angleDeg ?? null);
      if (variant.antiscion) {
        promissorElon = ((variant.antiscion(aspectPlane.planetElon) % 360) + 360) % 360;
        const eq = eclipticPointToEquatorial(promissorElon, 0, natalDate);
        promissorPoint = { key: promissorKey, ra: eq.ra, dec: eq.dec };
      } else if (variant.deg !== 0 && angleDeg !== undefined) {
        promissorElon = (((angleDeg + variant.deg) % 360) + 360) % 360;
        const eq = eclipticPointToEquatorial(promissorElon, 0, natalDate);
        promissorPoint = { key: promissorKey, ra: eq.ra, dec: eq.dec };
      } else if (variant.deg !== 0) {
        const aspectPoint = computeAspectPoint(aspectPlane, variant.deg);
        promissorPoint = { key: promissorKey, ra: aspectPoint.ra, dec: aspectPoint.dec };
        promissorElon = aspectPoint.elon;
      }

      const strength = aspectPlane ? promissorStrength(promissorKey, aspectPlane.planetElon, variant.glyph, promissorElon, variant.dir) : null;
      for (const significatorKey of significatorKeys) {
        // A planet's own aspect point directed to its natal self is a real
        // direction (e.g. Sun's sextile approaching the Sun); only the
        // plain self-conjunction is meaningless here.
        if (significatorKey === promissorKey && variant.deg === 0 && !variant.antiscion) continue;
        // A near mundane antiscion lies beside the planet itself (on top of it
        // when its latitude is ~0): directed to its own planet it's no event.
        if (significatorKey === promissorKey && variant.dir === 'near') continue;
        const significatorPoint = resolvePoint(significatorKey);
        const direction = direct(promissorPoint, significatorPoint, { skipSweep: true });
        if (!periodDays && direction.arcYears > maxYears) continue;
        const days = periodDays ? (direction.arcDeg / 360) * periodDays : direction.arcYears * 365.2422;
        const date = new Date(natalDate.getTime() + days * 86400000);
        rows.push({
          kind: 'direction', significatorKey, promissorKey, aspectGlyph: variant.glyph, aspectDir: variant.dir,
          promissorElon, strength, arcDeg: direction.arcDeg, arcYears: direction.arcYears,
          swapped: direction.swapped, date, days,
        });
      }
    }
  }

  if (includeBoundCrossings) {
    const houseCusps = opts.angles ? computeRegiomontanusHouses(natalDate, observer, opts.angles, radius) : null;
    for (const key of pointKeys) {
      const point = resolvePoint(key);
      const selfDirection = computeDirection(point, point, natalDate, observer, radius, { selfReturn: true, skipSweep: true });
      const steps = Math.max(200, Math.ceil((maxYears / selfDirection.arcYears) * 1500));
      for (const c of computeBoundCrossings(selfDirection, steps)) {
        if (c.years > maxYears) continue;
        rows.push({
          kind: 'bound', movingKey: key,
          fromRuler: c.from.ruler, toRuler: c.to.ruler, signIndex: c.to.signIndex,
          house: houseCusps ? houseOf(c.elon, houseCusps) : null,
          arcYears: c.years, date: new Date(natalDate.getTime() + c.years * 365.2422 * 86400000),
        });
      }
    }
  }

  rows.sort((a, b) => a.arcYears - b.arcYears);
  return rows;
}

// ── Directions inside a return chart ─────────────────────────────────────────
// Textbook Example №36: a return (revolution) chart is treated as a radix for
// the cycle it opens. The same Regiomontanus directions are computed in it, but
// the whole turn of the sphere (360°) stands for the whole cycle, so
//   days after the return = arc / 360 × (next return − this return)
// and the arc is always the direct one, 0…360° (no converse swap). Checked
// against the book's Table 3.11 in scripts/verify-directions.mjs.
// Returns { sky, angles, cusps, periodDays, rows } — rows as computeAllDirections,
// sorted by date, each with `days`.
export const RETURN_POINT_KEYS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'ASC', 'MC', 'DSC', 'IC'];
export function computeReturnDirections(returnDate, nextReturnDate, latitude, longitude, pointKeys = RETURN_POINT_KEYS) {
  const sky = computeSkyState(returnDate, latitude, longitude);
  const angles = { mc: sky.mc, ic: sky.ic, asc: sky.asc, dsc: sky.dsc };
  const bodyOf = key => PLANETS.find(p => p.key === key)?.body;
  const resolvePoint = key => {
    const body = bodyOf(key);
    return body ? { key, body } : { key, ra: angles[key.toLowerCase()].ra, dec: angles[key.toLowerCase()].dec };
  };
  const periodDays = (nextReturnDate.getTime() - returnDate.getTime()) / 86400000;
  const rows = computeAllDirections(pointKeys, resolvePoint, bodyOf, returnDate, sky.observer, 1, Infinity,
    { includeBoundCrossings: false, angles, directOnly: true, periodDays });
  rows.sort((a, b) => a.days - b.days);
  return { sky, angles, cusps: computeRegiomontanusHouses(returnDate, sky.observer, angles), periodDays, rows };
}

// ── Year view: solar return, annual/monthly profection, lunar return ────────
// The traditional funnel for timing an event: a primary direction gives the
// YEAR; the solar return and the annual profection say whether that year
// "activates" it; the month profection and the nearest lunar return narrow
// it to weeks (Gansten, Annual Predictive Techniques, chs.5, 7, 9; Louis,
// Primer, glossary: "profections and solar returns were used to pinpoint the
// timing of events indicated by primary directions"). Tropical throughout
// (the same zodiac as everything else here); place of the return = birthplace.
export const SIGN_RULERS = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
const TROPICAL_YEAR_DAYS = 365.2421904;
const DAY_MS = 86400000;

// The k-th solar return: the moment the Sun is back at its natal longitude
// (k = 0 is birth itself).
export function solarReturn(natalDate, k) {
  if (k <= 0) return natalDate;
  const natalSunLon = Astronomy.SunPosition(natalDate).elon;
  const start = new Date(natalDate.getTime() + (k * TROPICAL_YEAR_DAYS - 6) * DAY_MS);
  const t = Astronomy.SearchSunLongitude(natalSunLon, start, 12);
  return t ? t.date : new Date(natalDate.getTime() + k * TROPICAL_YEAR_DAYS * DAY_MS);
}

// The lunar return (Moon back at its natal longitude, ~every 27.32 d) nearest
// to targetDate. Bisection on the signed longitude difference.
function nearestLunarReturn(natalDate, targetDate) {
  const natalLon = eclipticOf(Astronomy.Body.Moon, natalDate).elon;
  const diff = t => ((eclipticOf(Astronomy.Body.Moon, new Date(t)).elon - natalLon + 540) % 360) - 180;
  const STEP = 6 * 3600000;
  let best = null;
  for (let t = targetDate.getTime() - 16 * DAY_MS; t < targetDate.getTime() + 16 * DAY_MS; t += STEP) {
    const a = diff(t), b = diff(t + STEP);
    if (a < 0 && b >= 0 && b - a < 90) { // increasing crossing (not the ±180 wrap)
      let lo = t, hi = t + STEP;
      for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (diff(mid) < 0) lo = mid; else hi = mid; }
      const found = (lo + hi) / 2;
      if (!best || Math.abs(found - targetDate.getTime()) < Math.abs(best - targetDate.getTime())) best = found;
    }
  }
  return best == null ? null : new Date(best);
}

// natalAscDeg: natal Ascendant longitude. Returns everything the panel shows.
export function computeYearView(natalDate, latitude, longitude, targetDate, natalAscDeg) {
  const ageYears = (targetDate.getTime() - natalDate.getTime()) / (TROPICAL_YEAR_DAYS * DAY_MS);
  // k = completed years of life at targetDate, i.e. solarReturn(k) <= target < solarReturn(k+1).
  let k = Math.max(0, Math.floor(ageYears));
  while (k > 0 && solarReturn(natalDate, k) > targetDate) k--;
  while (solarReturn(natalDate, k + 1) <= targetDate) k++;
  const sr = solarReturn(natalDate, k), nextSr = solarReturn(natalDate, k + 1);

  const ascSign = Math.floor((((natalAscDeg % 360) + 360) % 360) / 30);
  const profectedSign = (ascSign + k) % 12;
  const srSky = k > 0 ? computeSkyState(sr, latitude, longitude) : null;

  // Monthly profection: the profected point advances one sign per month, i.e.
  // 2°30′ a month = the solar year cut into 12 equal spans from the return.
  const span = (nextSr.getTime() - sr.getTime()) / 12;
  const months = [];
  let activeMonth = 0;
  for (let m = 0; m < 12; m++) {
    const start = new Date(sr.getTime() + m * span), end = new Date(sr.getTime() + (m + 1) * span);
    const signIndex = (profectedSign + m) % 12;
    months.push({ start, end, signIndex, ruler: SIGN_RULERS[signIndex] });
    if (targetDate >= start && targetDate < end) activeMonth = m;
  }

  return {
    ageYears, completedYears: k, sr, nextSr,
    // The first year (k = 0) runs from birth itself, the natal chart standing as its return.
    keyDates: computeKeyDates(natalDate, sr, nextSr, latitude, longitude, profectedSign),
    // Directions inside the solar return chart (360° = this solar year).
    returnDirections: k > 0 ? computeReturnDirections(sr, nextSr, latitude, longitude).rows : [],
    srAsc: srSky?.asc?.deg ?? null, srMc: srSky?.mc?.deg ?? null,
    profection: { house: (k % 12) + 1, signIndex: profectedSign, lord: SIGN_RULERS[profectedSign] },
    months, activeMonth,
    lunarReturn: nearestLunarReturn(natalDate, targetDate),
  };
}

// ── Key dates of the solar year (Benjamin Dykes, Revolutions workshop 2013) ──
// The solar return Ascendant is directed once around the zodiac during the
// year, at the rate of the signs' ascensions at the birthplace: 360 ascension
// units = the whole solar year (Dykes's "one year = one turn", with exact
// oblique ascensions per degree as in Delphic Oracle rather than his whole-sign
// table — within a day of it). Reported, as he recommends:
//  * chapters: the periods the directed Ascendant spends in the sign of the
//    profection and the signs square and opposite it (its whole-sign angles);
//  * days: the directed Ascendant reaching the lord of the year's conjunction,
//    squares, trines and opposition — from both its solar-return and its natal
//    position — and its sextiles only where they fall in one of the four signs
//    (events within ~1–2 days);
//  * transits: the lord of the year entering one of the four signs and its
//    stations. Not for the Sun or Moon as lords (Persian rule he follows).
// Checked against his worked dates in scripts/verify-directions.mjs.
// Chaldean order of the faces (decans), from the first decan of Aries: Mars.
const FACE_RULERS = ['Mars', 'Sun', 'Venus', 'Mercury', 'Moon', 'Saturn', 'Jupiter'];
const KEY_ASPECTS = [
  { deg: 0, glyph: '☌' }, { deg: 90, glyph: '□' }, { deg: -90, glyph: '□' }, { deg: 120, glyph: '△' },
  { deg: -120, glyph: '△' }, { deg: 180, glyph: '☍' }, { deg: 60, glyph: '⚹' }, { deg: -60, glyph: '⚹' },
];

// Days after the return at which the directed Ascendant reaches each ecliptic longitude.
export function ascendantDistributionDays(srDate, srAscDeg, latitude, yearDays) {
  const rad = Math.PI / 180;
  const oa = lon => {
    const e = eclipticPointToEquatorial(lon, 0, srDate);
    const x = Math.max(-1, Math.min(1, Math.tan(e.dec * rad) * Math.tan(latitude * rad)));
    return e.ra * 15 - Math.asin(x) / rad;
  };
  const base = oa(srAscDeg);
  return lon => ((((oa(lon) - base) % 360) + 360) % 360) / 360 * yearDays;
}

export function computeKeyDates(natalDate, sr, nextSr, latitude, longitude, profectedSign) {
  const norm = d => ((d % 360) + 360) % 360;
  const signOf = lon => Math.floor(norm(lon) / 30);
  const yearDays = (nextSr.getTime() - sr.getTime()) / DAY_MS;
  const at = days => new Date(sr.getTime() + days * DAY_MS);
  const srAsc = computeSkyState(sr, latitude, longitude).asc.deg;
  const days = ascendantDistributionDays(sr, srAsc, latitude, yearDays);
  const keySigns = [0, 3, 6, 9].map(q => (profectedSign + q) % 12);
  const lord = SIGN_RULERS[profectedSign];
  const lordBody = PLANETS.find(p => p.key === lord).body;

  // Chapters: the directed Ascendant inside each of the four signs. A sign the
  // Ascendant starts in is split: the opening days and the closing days.
  const chapters = [];
  for (const sign of keySigns) {
    const role = sign === profectedSign ? 'profection' : 'angle';
    if (signOf(srAsc) === sign) {
      chapters.push({ sign, role, start: sr, end: at(days(sign * 30 + 30)) });
      chapters.push({ sign, role, start: at(days(sign * 30)), end: nextSr });
    } else {
      chapters.push({ sign, role, start: at(days(sign * 30)), end: at(days(sign * 30 + 30)) });
    }
  }

  // Days: the Ascendant reaching the aspects of the lord (return and natal positions).
  const hits = [];
  for (const [from, when] of [['return', sr], ['natal', natalDate]]) {
    const lordLon = eclipticOf(lordBody, when).elon;
    for (const a of KEY_ASPECTS) {
      const lon = norm(lordLon + a.deg);
      if (a.glyph === '⚹' && !keySigns.includes(signOf(lon))) continue;
      hits.push({ kind: 'aspect', from, glyph: a.glyph, lordLon, lon, date: at(days(lon)) });
    }
  }

  // Transits of the lord: ingresses into the four signs, stations.
  const transits = [];
  if (lord !== 'Sun' && lord !== 'Moon') {
    const lonAt = t => eclipticOf(lordBody, new Date(t)).elon;
    const speedAt = t => ((lonAt(t + DAY_MS / 2) - lonAt(t - DAY_MS / 2) + 540) % 360) - 180;
    const bisect = (lo, hi, f) => { const flo = f(lo); for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if ((f(m) > 0) === (flo > 0)) lo = m; else hi = m; } return new Date((lo + hi) / 2); };
    const start = sr.getTime(), end = nextSr.getTime();
    if (keySigns.includes(signOf(lonAt(start)))) transits.push({ kind: 'transit', event: 'in', sign: signOf(lonAt(start)), date: sr });
    for (let t = start; t < end; t += DAY_MS) {
      const t2 = Math.min(t + DAY_MS, end);
      const s1 = signOf(lonAt(t)), s2 = signOf(lonAt(t2));
      if (s1 !== s2 && keySigns.includes(s2)) {
        const edge = (s2 === (s1 + 1) % 12 ? s2 : s1) * 30;
        transits.push({ kind: 'transit', event: 'enters', sign: s2, retro: s2 !== (s1 + 1) % 12, date: bisect(t, t2, x => ((lonAt(x) - edge + 540) % 360) - 180) });
      }
      const v1 = speedAt(t), v2 = speedAt(t2);
      if ((v1 > 0) !== (v2 > 0)) {
        const when = bisect(t, t2, speedAt);
        transits.push({ kind: 'transit', event: v1 > 0 ? 'stations retrograde' : 'stations direct', sign: signOf(lonAt(when.getTime())), date: when });
      }
    }
  }

  // Expanded view: every boundary the directed Ascendant crosses (sign, decan,
  // Egyptian bound — merged where they coincide) and its conjunctions with every
  // planet's body, return and natal. No aspects.
  const boundaries = [];
  for (let sign = 0; sign < 12; sign++) {
    const marks = new Map();
    const at0 = deg => { if (!marks.has(deg)) marks.set(deg, { sign, deg }); return marks.get(deg); };
    at0(0).signIngress = true;
    for (let d = 0; d < 3; d++) Object.assign(at0(d * 10), { decan: d + 1, faceRuler: FACE_RULERS[(sign * 3 + d) % 7] });
    EGYPTIAN_BOUNDS[sign].forEach((b, i) => { at0(i === 0 ? 0 : EGYPTIAN_BOUNDS[sign][i - 1].to).boundRuler = b.ruler; });
    for (const m of marks.values()) {
      const lon = sign * 30 + m.deg;
      boundaries.push({ ...m, lon, date: at(days(lon)) });
    }
  }
  const conjunctions = [];
  for (const [from, when] of [['return', sr], ['natal', natalDate]]) {
    for (const p of PLANETS) {
      const lon = eclipticOf(p.body, when).elon;
      conjunctions.push({ from, key: p.key, lon, date: at(days(lon)) });
    }
  }

  return { srAsc, yearDays, keySigns, profectedSign, lord, chapters, hits, transits, boundaries, conjunctions, sr, nextSr };
}

// Key-date rows (Dykes) of every solar year overlapping [from, to]: used to flag
// other techniques' dates that fall on one. Returns [{ date, label }].
export function keyDateEvents(natalDate, latitude, longitude, natalAscDeg, from, to) {
  const out = [];
  const ascSign = Math.floor((((natalAscDeg % 360) + 360) % 360) / 30);
  let k = Math.max(1, Math.floor((from - natalDate) / (TROPICAL_YEAR_DAYS * DAY_MS)));
  while (k > 1 && solarReturn(natalDate, k) > from) k--;
  for (; ; k++) {
    const sr = solarReturn(natalDate, k);
    if (sr > to) break;
    const nextSr = solarReturn(natalDate, k + 1);
    if (nextSr < from) continue;
    const kd = computeKeyDates(natalDate, sr, nextSr, latitude, longitude, (ascSign + k) % 12);
    for (const c of kd.chapters) out.push({ date: c.start, label: `return ASC enters the ${c.role === 'profection' ? 'sign of the year' : 'chapter'} ${ZODIAC_SIGNS[c.sign].name}` });
    for (const h of kd.hits) out.push({ date: h.date, label: `return ASC ${h.glyph} ${h.from} ${kd.lord}` });
    for (const t of kd.transits) out.push({ date: t.date, label: `${kd.lord} ${t.event === 'in' ? 'in' : t.event} ${ZODIAC_SIGNS[t.sign].name}` });
  }
  return out;
}

// ── Zodiacal releasing (Vettius Valens, Anthology IV) ─────────────────────────
// Periods are released from the sign of a lot, sign by sign in zodiacal order,
// each sign for its minor years: Aries 15, Taurus 8, Gemini 20, Cancer 25,
// Leo 19, Virgo 20, Libra 8, Scorpio 15, Sagittarius 12, Capricorn 27,
// Aquarius 30, Pisces 12. Valens counts 360-day years, so the units are
//   L1 = 360 days, L2 = 30 days, L3 = 2.5 days, L4 = 5 hours.
// A sub-period starts in its parent's sign and runs in order; if all twelve
// have passed and the parent is not over, it jumps to the sign opposite the
// parent's ("loosing of the bond") and continues from there. Sub-periods are
// cut at the parent's end. Following Brennan (Hellenistic Astrology, 2017).
export const ZR_YEARS = [15, 8, 20, 25, 19, 20, 8, 15, 12, 27, 30, 12];
export const ZR_UNIT_DAYS = [360, 30, 2.5, 5 / 24];

// Lots by sect (day: Sun above the horizon). Fortune by day Asc + Moon − Sun,
// by night Asc + Sun − Moon; Spirit the reverse. If both fall in one sign,
// Spirit is moved on one sign (Brennan's rule for releasing).
export function hellenisticLots(ascDeg, sunDeg, moonDeg, isDay) {
  const norm = d => ((d % 360) + 360) % 360;
  const fortune = norm(isDay ? ascDeg + moonDeg - sunDeg : ascDeg + sunDeg - moonDeg);
  const spirit = norm(isDay ? ascDeg + sunDeg - moonDeg : ascDeg + moonDeg - sunDeg);
  const fortuneSign = Math.floor(fortune / 30);
  let spiritSign = Math.floor(spirit / 30);
  if (spiritSign === fortuneSign) spiritSign = (spiritSign + 1) % 12;
  return { fortune, spirit, fortuneSign, spiritSign };
}

// Sub-periods of one period. parent: { sign, start, end } (Dates); level: 1..4.
// For level 1 pass parent = { sign: lotSign, start: birth, end: lastDate }.
export function zrSubperiods(parent, level) {
  const unit = ZR_UNIT_DAYS[level - 1] * DAY_MS;
  const out = [];
  let sign = parent.sign, t = parent.start.getTime(), count = 0, lb = false;
  const end = parent.end.getTime();
  while (t < end) {
    const len = ZR_YEARS[sign] * unit;
    out.push({ level, sign, start: new Date(t), end: new Date(Math.min(t + len, end)), loosing: lb });
    t += len; count++; lb = false;
    if (level > 1 && count === 12) { sign = (parent.sign + 6) % 12; lb = true; } else sign = (sign + 1) % 12;
  }
  return out;
}

// ── Vedic: ayanamsa, nakshatras, Vimshottari dasha ───────────────────────────
// Matched to vedic-horo.com's defaults (its manual, Settings): ayanamsa
// "Traditional Lahiri", year 365.2564 days (sidereal), dashas from the Moon.
// Their sidereal positions equal our apparent tropical longitudes minus the
// True Chitra ayanamsa with nutation — Spica held at 0° Libra — to within ~1″
// (checked on three of their charts; Swiss Ephemeris SIDM_TRUE_CITRA agrees to
// 0.1″). So the ayanamsa here is Spica's apparent longitude of date − 180°.
const SPICA = { ra: 13 + 25 / 60 + 11.5794 / 3600, dec: -(11 + 9 / 60 + 40.759 / 3600), pmRa: -42.35, pmDec: -30.67 }; // ICRS J2000, mas/yr
export function trueChitraAyanamsa(date) {
  const yrs = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / (365.25 * DAY_MS);
  const dec = SPICA.dec + (SPICA.pmDec * 1e-3 * yrs) / 3600;
  const ra = SPICA.ra + (SPICA.pmRa * 1e-3 * yrs) / 3600 / Math.cos(dec * Math.PI / 180) / 15;
  Astronomy.DefineStar(Astronomy.Body.Star1, ra, dec, 250);
  const lon = Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Star1, date, true)).elon;
  return ((lon - 180) % 360 + 360) % 360;
}

export const NAKSHATRAS = ['Ashvini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];
// Dasha lords in order, from Ashvini's (Ketu), and their years (120 in all).
export const VIMSHOTTARI = [['Ketu', 7], ['Venus', 20], ['Sun', 6], ['Moon', 10], ['Mars', 7], ['Rahu', 18], ['Jupiter', 16], ['Saturn', 19], ['Mercury', 17]];
export const VIMSHOTTARI_YEAR_DAYS = 365.2564;
const NAK_SPAN = 40 / 3; // 13°20′

// Sidereal Moon at birth and where its dasha cycle starts.
export function vimshottariStart(natalDate) {
  const ayanamsa = trueChitraAyanamsa(natalDate);
  const moon = ((eclipticOf(Astronomy.Body.Moon, natalDate).elon - ayanamsa) % 360 + 360) % 360;
  const nak = Math.floor(moon / NAK_SPAN);
  const elapsed = (moon - nak * NAK_SPAN) / NAK_SPAN; // share of the nakshatra already passed
  const lordIndex = nak % 9;
  const years = VIMSHOTTARI[lordIndex][1];
  const start = new Date(natalDate.getTime() - elapsed * years * VIMSHOTTARI_YEAR_DAYS * DAY_MS);
  return { ayanamsa, moon, nakshatra: nak, pada: Math.floor(elapsed * 4) + 1, elapsed, lordIndex, start };
}

// Periods of one level. Mahadashas: parent = null (whole 120-year cycle from the
// birth nakshatra's lord). Sub-periods start with the parent's own lord, in order,
// each lasting parentLength × lordYears / 120.
export function vimshottariPeriods(natalDate, parent = null) {
  const s = vimshottariStart(natalDate);
  const first = parent ? parent.lordIndex : s.lordIndex;
  const start = parent ? parent.start.getTime() : s.start.getTime();
  const totalMs = parent ? parent.end.getTime() - parent.start.getTime() : 120 * VIMSHOTTARI_YEAR_DAYS * DAY_MS;
  const level = parent ? parent.level + 1 : 1;
  const out = [];
  let t = start;
  for (let i = 0; i < 9; i++) {
    const li = (first + i) % 9;
    const len = totalMs * VIMSHOTTARI[li][1] / 120;
    out.push({ level, lordIndex: li, lord: VIMSHOTTARI[li][0], path: [...(parent?.path ?? []), VIMSHOTTARI[li][0]], start: new Date(t), end: new Date(t + len) });
    t += len;
  }
  return out;
}

// ── Vedic key dates of the year (a simple chain after Rath) ──────────────────
// Sidereal (Traditional Lahiri) chart, whole signs. One sidereal solar year at
// a time (the Sun back at its natal sidereal longitude). Rules used, nothing
// else:
//  * Sudarshana chakra (Rath, Crux §7.1): the year activates the sign k after
//    the Lagna, the Moon and the Sun (k = completed years). Jupiter progresses
//    one sign a year and Saturn one sign per 2½ years from their natal signs;
//    natal planets they conjoin or aspect (Jupiter 5/7/9, Saturn 3/7/10).
//  * Month: the Sun's transit through the trines of the Arudha Lagna — an
//    adaptation of Rath's Rule 2 (Crux p.327), which is stated for the A8 in
//    timing death, not for the AL.
//  * Vimshottari antar- and pratyantardashas starting in the year.
const VEDIC_PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
// Sign lords (Scorpio → Mars, Aquarius → Saturn; the co-lords Ketu/Rahu are not used).
const VEDIC_LORDS = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];

export function siderealLongitude(body, date) {
  return ((eclipticOf(body, date).elon - trueChitraAyanamsa(date)) % 360 + 360) % 360;
}

export function siderealChart(date, latitude, longitude) {
  const ay = trueChitraAyanamsa(date);
  const sky = computeSkyState(date, latitude, longitude);
  const norm = d => ((d % 360) + 360) % 360;
  const lagna = norm(sky.asc.deg - ay);
  const planets = {};
  for (const key of VEDIC_PLANETS) planets[key] = norm(eclipticOf(PLANETS.find(p => p.key === key).body, date).elon - ay);
  const lagnaSign = Math.floor(lagna / 30);
  const lordSign = Math.floor(planets[VEDIC_LORDS[lagnaSign]] / 30);
  // Arudha Lagna: as many signs from the lord as the lord is from the Lagna;
  // if that is the Lagna or its 7th, take the 10th from it.
  let al = (lordSign + (lordSign - lagnaSign + 12) % 12) % 12;
  if (al === lagnaSign || al === (lagnaSign + 6) % 12) al = (al + 9) % 12;
  return { ayanamsa: ay, lagna, lagnaSign, planets, arudhaLagna: al, lagnaLord: VEDIC_LORDS[lagnaSign] };
}

// k-th sidereal solar return (k = 0 is birth).
export function siderealSolarReturn(natalDate, k) {
  if (k <= 0) return natalDate;
  const target = siderealLongitude(Astronomy.Body.Sun, natalDate);
  const diff = t => ((siderealLongitude(Astronomy.Body.Sun, new Date(t)) - target + 540) % 360) - 180;
  let lo = natalDate.getTime() + (k * 365.2564 - 3) * DAY_MS, hi = lo + 6 * DAY_MS;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (diff(m) < 0) lo = m; else hi = m; }
  return new Date((lo + hi) / 2);
}

// Windows during which a body is in a sidereal sign within [from, to].
function signWindows(body, sign, from, to, step = DAY_MS) {
  const inSign = t => Math.floor(siderealLongitude(body, new Date(t)) / 30) === sign;
  const out = [];
  let start = inSign(from.getTime()) ? from.getTime() : null;
  const edge = (a, b) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (inSign(m) === inSign(a)) a = m; else b = m; } return (a + b) / 2; };
  for (let t = from.getTime(); t < to.getTime(); t += step) {
    const t2 = Math.min(t + step, to.getTime());
    if (inSign(t) !== inSign(t2)) {
      const e = edge(t, t2);
      if (inSign(t2)) start = e; else if (start != null) { out.push({ start: new Date(start), end: new Date(e) }); start = null; }
    }
  }
  if (start != null) out.push({ start: new Date(start), end: to });
  return out;
}

// Dates the sidereal Sun enters / leaves a sign within [from, to].
function sunInSign(sign, from, to) {
  const lonAt = t => siderealLongitude(Astronomy.Body.Sun, new Date(t));
  const inSign = t => Math.floor(lonAt(t) / 30) === sign;
  const out = [];
  let t = from.getTime(), start = inSign(t) ? t : null;
  const step = DAY_MS;
  const edge = (a, b) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (inSign(m) === inSign(a)) a = m; else b = m; } return (a + b) / 2; };
  for (; t < to.getTime(); t += step) {
    const t2 = Math.min(t + step, to.getTime());
    if (inSign(t) !== inSign(t2)) {
      const e = edge(t, t2);
      if (inSign(t2)) start = e; else { out.push({ start: new Date(start), end: new Date(e) }); start = null; }
    }
  }
  if (start != null) out.push({ start: new Date(start), end: to });
  return out;
}

export function computeVedicKeyDates(natalDate, latitude, longitude, targetDate) {
  const natal = siderealChart(natalDate, latitude, longitude);
  let k = Math.max(0, Math.floor((targetDate - natalDate) / (365.2564 * DAY_MS)));
  while (k > 0 && siderealSolarReturn(natalDate, k) > targetDate) k--;
  while (siderealSolarReturn(natalDate, k + 1) <= targetDate) k++;
  const yearStart = siderealSolarReturn(natalDate, k), yearEnd = siderealSolarReturn(natalDate, k + 1);
  const signOf = d => Math.floor(d / 30);

  const sudarshana = [['Lagna', natal.lagnaSign], ['Moon', signOf(natal.planets.Moon)], ['Sun', signOf(natal.planets.Sun)]]
    .map(([from, base]) => ({ from, sign: (base + k) % 12, house: (k % 12) + 1 }));
  // Progressed Jupiter (1 sign/year) and Saturn (1 sign per 2½ years) and the natal planets they touch.
  const ASPECTS = { Jupiter: [0, 4, 6, 8], Saturn: [0, 2, 6, 9] };
  const progressed = [['Jupiter', signOf(natal.planets.Jupiter) + k], ['Saturn', signOf(natal.planets.Saturn) + Math.floor(k / 2.5)]].map(([key, s]) => {
    const sign = s % 12;
    const touched = VEDIC_PLANETS.filter(p => p !== key && ASPECTS[key].includes((signOf(natal.planets[p]) - sign + 12) % 12))
      .map(p => ({ planet: p, how: (signOf(natal.planets[p]) - sign + 12) % 12 === 0 ? 'conjoins' : 'aspects' }));
    const lagnaTouched = ASPECTS[key].includes((natal.lagnaSign - sign + 12) % 12);
    return { planet: key, sign, house: (sign - natal.lagnaSign + 12) % 12 + 1, touched, lagnaTouched };
  });

  // Rule 2: the Sun in the trines of the Arudha Lagna.
  const trines = [0, 4, 8].map(o => (natal.arudhaLagna + o) % 12);
  const sunWindows = trines.flatMap(sign => sunInSign(sign, yearStart, yearEnd).map(w => ({ ...w, sign })))
    .sort((a, b) => a.start - b.start);

  // Vimshottari antar- and pratyantardashas starting in the year.
  const dashas = [];
  const overlaps = p => p.end > yearStart && p.start < yearEnd;
  for (const md of vimshottariPeriods(natalDate).filter(overlaps))
    for (const ad of vimshottariPeriods(natalDate, md).filter(overlaps)) {
      if (ad.start >= yearStart) dashas.push(ad);
      for (const pd of vimshottariPeriods(natalDate, ad).filter(overlaps)) if (pd.start >= yearStart && pd.start.getTime() !== ad.start.getTime()) dashas.push(pd);
    }
  const running = vimshottariPeriods(natalDate).find(p => p.start <= yearStart && yearStart < p.end);

  // Sudarshana months (Crux §7.1: antardasas one month per house): the year cut
  // into twelve from the return, month m activating the sign m after the year's
  // sign from the Lagna, Moon and Sun.
  const monthMs = (yearEnd - yearStart) / 12;
  const sudarshanaMonths = Array.from({ length: 12 }, (_, m) => ({
    start: new Date(yearStart.getTime() + m * monthMs), end: new Date(yearStart.getTime() + (m + 1) * monthMs),
    house: ((k + m) % 12) + 1, signs: sudarshana.map(x => ({ from: x.from, sign: (x.sign + m) % 12 })),
  }));

  // Jupiter and Saturn by transit (sidereal): sign ingresses and stations.
  const transits = [];
  for (const key of ['Jupiter', 'Saturn']) {
    const body = PLANETS.find(p => p.key === key).body;
    const lonAt = t => siderealLongitude(body, new Date(t));
    const speed = t => ((lonAt(t + DAY_MS / 2) - lonAt(t - DAY_MS / 2) + 540) % 360) - 180;
    const bisect = (lo, hi, f) => { const flo = f(lo) > 0; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if ((f(m) > 0) === flo) lo = m; else hi = m; } return new Date((lo + hi) / 2); };
    for (let t = yearStart.getTime(); t < yearEnd.getTime(); t += DAY_MS) {
      const t2 = Math.min(t + DAY_MS, yearEnd.getTime());
      const s1 = Math.floor(lonAt(t) / 30), s2 = Math.floor(lonAt(t2) / 30);
      if (s1 !== s2) {
        const edge = (s2 === (s1 + 1) % 12 ? s2 : s1) * 30;
        transits.push({ planet: key, event: 'enters', sign: s2, retro: s2 !== (s1 + 1) % 12, date: bisect(t, t2, x => ((lonAt(x) - edge + 540) % 360) - 180) });
      }
      const v1 = speed(t), v2 = speed(t2);
      if ((v1 > 0) !== (v2 > 0)) { const when = bisect(t, t2, speed); transits.push({ planet: key, event: v1 > 0 ? 'stations retrograde' : 'stations direct', sign: Math.floor(lonAt(when.getTime()) / 30), date: when }); }
    }
  }

  // Chandrashtama (Crux p.251): the Moon in the 8th sign from the natal Moon.
  const moon8 = (Math.floor(natal.planets.Moon / 30) + 7) % 12;
  const moonDays = signWindows(Astronomy.Body.Moon, moon8, yearStart, yearEnd, 3 * 3600000);

  return { k, yearStart, yearEnd, natal, sudarshana, progressed, trines, sunWindows, dashas, running, sudarshanaMonths, transits, moon8, moonDays };
}

// The sidereal Sun entering the Arudha Lagna's trines in [from, to] — the
// start dates of the "month" windows in computeVedicKeyDates.
export function vedicSunIngresses(natalDate, latitude, longitude, from, to) {
  const natal = siderealChart(natalDate, latitude, longitude);
  const out = [];
  for (const o of [0, 4, 8]) {
    const sign = (natal.arudhaLagna + o) % 12;
    for (const w of sunInSign(sign, new Date(from.getTime() - 40 * DAY_MS), to)) {
      if (w.start >= from && w.start <= to) out.push({ date: w.start, sign, onAL: o === 0 });
    }
  }
  return out.sort((a, b) => a.date - b.date);
}

// ── Narayana dasha (Sanjay Rath, "Narayana Dasa", ch.2–3) ─────────────────────
// Sign-based phalita dasha. Sidereal (Traditional Lahiri), years of 365.2564
// days, matched to vedic-horo.com's tables for three test charts (every
// mahadasha and antardasha of two cycles). Rules, in Rath's order:
//  * Start: the stronger of the Lagna and the 7th.
//  * Order: movable start → consecutive signs; fixed → every 6th sign; dual →
//    the sign and its trines, then the 10th and its trines, and so on. Zodiacal
//    if the 9th from the start is odd-footed (Aries–Gemini, Libra–Sagittarius),
//    else reverse. Ketu in the start sign reverses the direction; Saturn there
//    makes it plain zodiacal (consecutive signs).
//  * Length: signs from the sign to its lord (zodiacal for odd-footed signs,
//    reverse for even-footed) minus one; +1 if the lord is exalted, −1 if
//    debilitated (not for Rahu/Ketu, as vedic-horo.com does it); lord in the
//    sign itself → 12; at most 12. Scorpio (Mars/Ketu)
//    and Aquarius (Saturn/Rahu) by BPHS 46.158–163. Second cycle: 12 − first.
//  * Antardashas: twelve equal parts, from the sign holding the lord of the
//    stronger of the dasha sign and its 7th; zodiacal if that sign is odd,
//    reverse if even; Ketu in the stronger sign reverses it, Saturn there makes
//    it zodiacal.
//  * Strength of two signs: more planets (Rahu/Ketu counted); then the sign
//    joined or aspected (sign aspects) by more of Mercury, Jupiter and its lord;
//    then exalted/own-sign planets; then dual > fixed > movable; then the lord
//    with the higher degree in its sign; then the longer dasha.
const N_EXALT = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6, Rahu: 2, Ketu: 8 };
const N_DEBIL = { Sun: 6, Moon: 7, Mars: 3, Mercury: 11, Jupiter: 9, Venus: 5, Saturn: 0, Rahu: 8, Ketu: 2 };
const N_OWN = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10], Rahu: [10], Ketu: [7] };
const N_LORDS = [['Mars'], ['Venus'], ['Mercury'], ['Moon'], ['Sun'], ['Mercury'], ['Venus'], ['Mars', 'Ketu'], ['Jupiter'], ['Saturn'], ['Saturn', 'Rahu'], ['Jupiter']];
const oddFooted = s => [0, 1, 2, 6, 7, 8].includes(s);
const quality = s => s % 3; // 0 movable, 1 fixed, 2 dual

// True (osculating) lunar node, tropical of date: the ascending node of the
// Moon's instantaneous orbit (the plane of its geocentric position and velocity).
export function tropicalTrueNode(date) {
  const st = Astronomy.GeoMoonState(date), rot = Astronomy.Rotation_EQJ_ECT(date);
  const p = Astronomy.RotateVector(rot, new Astronomy.Vector(st.x, st.y, st.z, st.t));
  const v = Astronomy.RotateVector(rot, new Astronomy.Vector(st.vx, st.vy, st.vz, st.t));
  const hx = p.y * v.z - p.z * v.y, hy = p.z * v.x - p.x * v.z;
  return (Math.atan2(hx, -hy) * 180 / Math.PI + 360) % 360;
}
// True lunar node, sidereal; Ketu opposite.
function siderealTrueNode(date) {
  return ((tropicalTrueNode(date) - trueChitraAyanamsa(date)) % 360 + 720) % 360;
}
// Mean Black Moon Lilith: the mean lunar apogee, tropical of date (Meeus,
// Astronomical Algorithms ch. 47, mean perigee + 180°). The mean point, not
// the "true" (osculating) apogee, which Brett warns jumps around.
export function meanLilith(date) {
  const T = new Astronomy.AstroTime(date).tt / 36525;
  const perigee = 83.3532465 + 4069.0137287 * T - 0.0103200 * T * T - T ** 3 / 80053 + T ** 4 / 18999000;
  return ((perigee + 180) % 360 + 360) % 360;
}

// Sign aspects (rasi drishti): movable ↔ fixed except the adjacent one; dual ↔ dual.
function signAspects(a, b) {
  if (a === b) return false;
  const qa = quality(a), qb = quality(b);
  if (qa === 2) return qb === 2;
  if (qa === 0) return qb === 1 && b !== (a + 1) % 12;
  return qb === 0 && b !== (a + 11) % 12;
}

function narayanaContext(natalDate) {
  const ay = trueChitraAyanamsa(natalDate);
  const lon = {};
  for (const key of VEDIC_PLANETS) lon[key] = ((eclipticOf(PLANETS.find(p => p.key === key).body, natalDate).elon - ay) % 360 + 360) % 360;
  lon.Rahu = siderealTrueNode(natalDate);
  lon.Ketu = (lon.Rahu + 180) % 360;
  const sign = Object.fromEntries(Object.entries(lon).map(([k, v]) => [k, Math.floor(v / 30)]));
  const inSign = s => Object.keys(sign).filter(k => sign[k] === s);
  const dignity = k => (sign[k] === N_EXALT[k] ? 2 : N_OWN[k].includes(sign[k]) ? 1 : 0);
  const degree = k => (k === 'Rahu' || k === 'Ketu' ? 30 - lon[k] % 30 : lon[k] % 30);
  return { lon, sign, inSign, dignity, degree };
}

function narayanaPeriodYears(s, ctx, strongerSign) {
  const count = target => (oddFooted(s) ? (target - s + 12) % 12 : (s - target + 12) % 12) + 1;
  const fromLord = k => {
    if (ctx.sign[k] === s) return 12;
    let y = count(ctx.sign[k]) - 1;
    // Exaltation/debility for the seven planets only: vedic-horo.com gives Rahu in
    // Gemini no extra year (Rath's book would add one), and we follow the site.
    if (k !== 'Rahu' && k !== 'Ketu') { if (ctx.sign[k] === N_EXALT[k]) y += 1; else if (ctx.sign[k] === N_DEBIL[k]) y -= 1; }
    return Math.max(0, Math.min(12, y));
  };
  const lords = N_LORDS[s];
  if (lords.length === 1) return { years: fromLord(lords[0]), lord: lords[0] };
  const [a, b] = lords, inA = ctx.sign[a] === s, inB = ctx.sign[b] === s;
  if (inA && inB) return { years: 12, lord: a };
  if (ctx.sign[a] === ctx.sign[b]) return { years: fromLord(a), lord: a };
  if (inA) return { years: fromLord(b), lord: b };
  if (inB) return { years: fromLord(a), lord: a };
  const win = strongerSign(ctx.sign[a], ctx.sign[b], true);
  if (win === ctx.sign[a] && win !== ctx.sign[b]) return { years: fromLord(a), lord: a };
  if (win === ctx.sign[b] && win !== ctx.sign[a]) return { years: fromLord(b), lord: b };
  return fromLord(a) >= fromLord(b) ? { years: fromLord(a), lord: a } : { years: fromLord(b), lord: b };
}

function makeStronger(ctx) {
  const lordOf = s => N_LORDS[s][0];
  const stronger = (s1, s2, forLords = false) => {
    const n1 = ctx.inSign(s1).length, n2 = ctx.inSign(s2).length;
    if (n1 !== n2) return n1 > n2 ? s1 : s2;
    const second = s => ['Mercury', 'Jupiter', ...N_LORDS[s]].filter((k, i, arr) => arr.indexOf(k) === i)
      .filter(k => ctx.sign[k] === s || signAspects(ctx.sign[k], s)).length;
    const a1 = second(s1), a2 = second(s2);
    if (a1 !== a2) return a1 > a2 ? s1 : s2;
    const dig = s => ctx.inSign(s).reduce((m, k) => Math.max(m, ctx.dignity(k)), 0);
    const d1 = dig(s1), d2 = dig(s2);
    if (d1 !== d2) return d1 > d2 ? s1 : s2;
    const q = s => [0, 1, 2][quality(s)];
    if (q(s1) !== q(s2)) return q(s1) > q(s2) ? s1 : s2;
    const deg = s => Math.max(...N_LORDS[s].map(k => ctx.degree(k)));
    if (deg(s1) !== deg(s2)) return deg(s1) > deg(s2) ? s1 : s2;
    if (forLords) return null;
    return narayanaPeriodYears(s1, ctx, stronger).years >= narayanaPeriodYears(s2, ctx, stronger).years ? s1 : s2;
  };
  return { stronger, lordOf };
}

// Sign holding the (stronger) lord of a sign.
function lordSignOf(s, ctx, stronger) {
  const lords = N_LORDS[s];
  if (lords.length === 1) return ctx.sign[lords[0]];
  return ctx.sign[narayanaPeriodYears(s, ctx, stronger).lord];
}

// Order of the 12 signs from `start` for the mahadashas.
function narayanaOrder(start, ctx) {
  const has = (k, s) => ctx.sign[k] === s;
  if (has('Saturn', start)) return Array.from({ length: 12 }, (_, i) => (start + i) % 12);
  let dir = oddFooted((start + 8) % 12) ? 1 : -1;
  if (has('Ketu', start)) dir = -dir;
  const q = quality(start), out = [];
  if (q === 0) for (let i = 0; i < 12; i++) out.push((start + dir * i + 120) % 12);
  else if (q === 1) for (let i = 0; i < 12; i++) out.push((start + dir * 5 * i + 120) % 12);
  else for (let g = 0; g < 4; g++) { const k = (start + dir * 9 * g + 120) % 12; for (const t of [0, 4, 8]) out.push((k + dir * t + 120) % 12); }
  return out;
}

function narayanaSubOrder(s, ctx, stronger) {
  const base = stronger(s, (s + 6) % 12);
  const first = lordSignOf(base, ctx, stronger);
  let dir = first % 2 === 0 ? 1 : -1; // index 0 = Aries (odd sign)
  if (ctx.sign.Ketu === base) dir = -dir;
  if (ctx.sign.Saturn === base) dir = 1;
  return Array.from({ length: 12 }, (_, i) => (first + dir * i + 120) % 12);
}

// All Narayana periods to `levels` deep (1 = mahadashas). Returns mahadashas,
// each with .subs (antardashas), each with .subs (pratyantardashas) if levels ≥ 3.
export function computeNarayanaDasha(natalDate, latitude, longitude, maxYears = 120) {
  const ctx = narayanaContext(natalDate);
  const { stronger } = makeStronger(ctx);
  const chart = siderealChart(natalDate, latitude, longitude);
  const lagna = chart.lagnaSign;
  const start = stronger(lagna, (lagna + 6) % 12);
  const order = narayanaOrder(start, ctx);
  const first = Object.fromEntries(order.map(s => [s, narayanaPeriodYears(s, ctx, stronger).years]));
  const yearMs = 365.2564 * DAY_MS;
  const mds = [];
  let t = natalDate.getTime();
  for (let cycle = 0; cycle < 3 && t < natalDate.getTime() + maxYears * yearMs; cycle++) {
    for (const s of order) {
      const years = cycle === 0 ? first[s] : cycle === 1 ? 12 - first[s] : first[s];
      if (years <= 0) continue;
      mds.push({ level: 1, sign: s, path: [s], years, start: new Date(t), end: new Date(t + years * yearMs) });
      t += years * yearMs;
    }
  }
  const subs = p => {
    const len = (p.end - p.start) / 12;
    return narayanaSubOrder(p.sign, ctx, stronger).map((s, i) => ({
      level: p.level + 1, sign: s, path: [...p.path, s], start: new Date(p.start.getTime() + i * len), end: new Date(p.start.getTime() + (i + 1) * len),
    }));
  };
  return { start, order, firstCycle: first, ctx, mahadashas: mds, subperiods: subs };
}

// ── Astrocartography (Jim Lewis; Martin Davis, Astrolocality Astrology) ──────
// Lines are in mundo: where on Earth each natal body was on the meridian or the
// horizon at the birth moment. Geocentric, apparent, of date. A body is on the
// MC where the local sidereal time equals its right ascension, so the MC line
// is the meridian at longitude RA − GAST and the IC line 180° from it; it rises
// where LST = RA − H0 and sets where LST = RA + H0, H0 its semi-diurnal arc at
// that latitude (cos H0 = −tan φ tan δ), so those lines curve with latitude and
// stop where the body is circumpolar or never rises.
export const ACG_ANGLES = ['MC', 'IC', 'ASC', 'DSC'];
const norm180 = x => ((x % 360) + 540) % 360 - 180;

// Geocentric apparent RA/Dec of date, degrees — no topocentric parallax, as in
// the usual maps (the Moon's parallax would move its lines by up to ~1°).
export function geocentricEquatorial(body, date) {
  const v = Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(date), Astronomy.GeoVector(body, date, true));
  const eq = Astronomy.EquatorFromVector(v);
  return { ra: eq.ra * 15, dec: eq.dec };
}

// The natal points mapped: the seven planets and the Lot of Fortune (an
// ecliptic point, by its longitude on the ecliptic).
// Uranus, Neptune and Pluto are mapped too (Lewis's and Davis's 40 lines),
// though the rest of the app keeps to the seven.
export const OUTER_PLANETS = [
  { key: 'Uranus', body: Astronomy.Body.Uranus },
  { key: 'Neptune', body: Astronomy.Body.Neptune },
  { key: 'Pluto', body: Astronomy.Body.Pluto },
];
// zodiaco: map each planet by its ecliptic degree (latitude dropped), so a
// line marks where that zodiac degree is on the angle — the relocated chart's
// own angles — rather than where the body itself is (in mundo). They differ
// by the body's ecliptic latitude: up to several degrees for the Moon, Venus
// and Pluto. nodes: add the true North Node and mean Lilith, ecliptic points
// (latitude 0), so in mundo and in zodiaco coincide for them.
export function astroMapPoints(natalDate, fortuneElon, { outer = true, zodiaco = false, nodes = false } = {}) {
  const ecl = elon => { const e = eclipticPointToEquatorial(elon, 0, natalDate); return { ra: e.ra * 15, dec: e.dec }; };
  const pts = [...PLANETS, ...(outer ? OUTER_PLANETS : [])].map(p => ({
    key: p.key, outer: OUTER_PLANETS.includes(p),
    ...(zodiaco ? ecl(eclipticOf(p.body, natalDate).elon) : geocentricEquatorial(p.body, natalDate)),
  }));
  if (nodes) {
    pts.push({ key: 'Node', ...ecl(tropicalTrueNode(natalDate)) });
    pts.push({ key: 'Lilith', ...ecl(meanLilith(natalDate)) });
  }
  if (fortuneElon != null) pts.push({ key: 'Fortune', ...ecl(fortuneElon) });
  return { gst: Astronomy.SiderealTime(natalDate) * 15, points: pts };
}

// Aspect lines, drawn the way Astro Gold draws them: the aspect point is the
// planet's longitude ± the aspect, KEEPING the planet's ecliptic latitude, and
// its line is where that point is on each angle (MC, IC, rising, setting). So
// "IC ⚹ Venus" (point λ+60°, β) and "MC △ Venus" (point λ−120°, β) are two
// lines about 2β apart, not one. Checked against two Astro Gold maps to
// ~0.02°. In zodiaco the latitude is dropped and such pairs coincide.
// The opposition is left out: its lines run beside the planet's own.
export const ACG_ASPECTS = [{ deg: 60, glyph: '⚹' }, { deg: 90, glyph: '□' }, { deg: 120, glyph: '△' }];
export function astroMapAspectPoints(natalDate, keys, { zodiaco = false } = {}) {
  const points = [];
  for (const p of [...PLANETS, ...OUTER_PLANETS]) {
    if (!keys.includes(p.key)) continue;
    const { elon, elat } = eclipticOf(p.body, natalDate);
    for (const a of ACG_ASPECTS) for (const sgn of [1, -1]) {
      const e = eclipticPointToEquatorial(((elon + sgn * a.deg) % 360 + 360) % 360, zodiaco ? 0 : elat, natalDate);
      points.push({ key: p.key, asp: a.deg, ra: e.ra * 15, dec: e.dec });
    }
  }
  return { gst: Astronomy.SiderealTime(natalDate) * 15, points };
}

const semiArc = (latDeg, decDeg) => {
  const c = -Math.tan(latDeg * Math.PI / 180) * Math.tan(decDeg * Math.PI / 180);
  return Math.abs(c) <= 1 ? Math.acos(c) * 180 / Math.PI : null;
};

// Polylines [lon, lat] per body and angle, split where a curve wraps the
// antimeridian or ends (circumpolar). MC/IC are straight meridians.
export function astroMapLines({ gst, points }, maxLat = 85, step = 0.5) {
  const out = [];
  for (const p of points) {
    const mcLon = norm180(p.ra - gst);
    const asp = p.asp ? { asp: p.asp } : {};
    out.push({ key: p.key, ...asp, angle: 'MC', segments: [[[mcLon, -maxLat], [mcLon, maxLat]]] });
    out.push({ key: p.key, ...asp, angle: 'IC', segments: [[[norm180(mcLon + 180), -maxLat], [norm180(mcLon + 180), maxLat]]] });
    for (const [angle, sgn] of [['ASC', -1], ['DSC', 1]]) {
      const segments = []; let seg = [];
      for (let lat = -maxLat; lat <= maxLat + 1e-9; lat += step) {
        const h0 = semiArc(lat, p.dec);
        if (h0 == null) { if (seg.length > 1) segments.push(seg); seg = []; continue; }
        const lon = norm180(p.ra + sgn * h0 - gst);
        if (seg.length && Math.abs(lon - seg[seg.length - 1][0]) > 180) { if (seg.length > 1) segments.push(seg); seg = []; }
        seg.push([lon, lat]);
      }
      if (seg.length > 1) segments.push(seg);
      out.push({ key: p.key, ...asp, angle, segments });
    }
  }
  return out;
}

// Each line's east–west distance from a place, and which side of it the place
// lies. West of a line the body has not yet reached the angle (Davis p.43:
// angular — 10th, 4th, 1st, 7th); east of it the body has just passed it
// (cadent — 9th, 3rd, 12th, 6th). km along the parallel; ACG orbs have no
// standard (Lewis used 300–700 miles; Davis: "personal choice").
export function astroMapDistances({ gst, points }, lat, lon) {
  const lst = gst + lon, kmPerDeg = 111.32 * Math.cos(lat * Math.PI / 180), out = [];
  const HOUSE = { MC: [10, 9], IC: [4, 3], ASC: [1, 12], DSC: [7, 6] };
  for (const p of points) {
    const ha = norm180(lst - p.ra), h0 = semiArc(lat, p.dec);
    const targets = { MC: 0, IC: 180, ...(h0 != null ? { ASC: -h0, DSC: h0 } : {}) };
    for (const [angle, t] of Object.entries(targets)) {
      const dLon = norm180(ha - t); // > 0: the place is east of the line
      out.push({ key: p.key, ...(p.asp ? { asp: p.asp } : {}), angle, dLon, km: Math.abs(dLon) * kmPerDeg, side: dLon > 0 ? 'east' : 'west', house: HOUSE[angle][dLon > 0 ? 1 : 0] });
    }
  }
  return out.sort((a, b) => a.km - b.km);
}

// Parans (Rob Hand's term; Davis pp.36–38): where one body's meridian line
// (MC/IC) crosses another's horizon line (ASC/DSC) — both angular at once. The
// crossing is a point; its effect runs along that whole latitude (orb ±1°).
export function astroMapParans({ gst, points }, maxLat = 80) {
  const out = [];
  for (const p of points) for (const [mAngle, mOff] of [['MC', 0], ['IC', 180]]) {
    const lstM = p.ra + mOff;
    for (const q of points) {
      if (q === p) continue;
      for (const [hAngle, sgn] of [['ASC', -1], ['DSC', 1]]) {
        // q on the horizon at LST = RA_q ∓ H0, with H0 in [0°, 180°].
        const h0 = ((sgn * (lstM - q.ra)) % 360 + 360) % 360;
        if (h0 > 180) continue;
        const tanD = Math.tan(q.dec * Math.PI / 180);
        if (Math.abs(tanD) < 1e-9) continue;
        const lat = Math.atan(-Math.cos(h0 * Math.PI / 180) / tanD) * 180 / Math.PI;
        if (Math.abs(lat) > maxLat) continue;
        out.push({ meridian: { key: p.key, angle: mAngle }, horizon: { key: q.key, angle: hAngle }, lat, lon: norm180(lstM - gst) });
      }
    }
  }
  // Horizon × horizon (Davis: "opened up to include all crossings on an ACG
  // map"; Brett's co-rising / co-setting): latitudes where one body is on the
  // horizon when the other is, found by bisection along latitude.
  const lstH = (p, sgn, lat) => { const h0 = semiArc(lat, p.dec); return h0 == null ? null : p.ra + sgn * h0; };
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    for (const [aAngle, sa] of [['ASC', -1], ['DSC', 1]]) for (const [bAngle, sb] of [['ASC', -1], ['DSC', 1]]) {
      const p = points[i], q = points[j];
      const f = lat => { const a = lstH(p, sa, lat), b = lstH(q, sb, lat); return a == null || b == null ? null : norm180(a - b); };
      let prevLat = -maxLat, prev = f(prevLat);
      for (let lat = -maxLat + 0.5; lat <= maxLat + 1e-9; lat += 0.5) {
        const cur = f(lat);
        if (prev != null && cur != null && Math.sign(prev) !== Math.sign(cur) && Math.abs(prev - cur) < 90) {
          let lo = prevLat, hi = lat, flo = prev;
          for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2, fm = f(mid); if (Math.sign(fm) === Math.sign(flo)) { lo = mid; flo = fm; } else hi = mid; }
          const la = (lo + hi) / 2;
          out.push({ meridian: null, horizon: { key: p.key, angle: aAngle }, other: { key: q.key, angle: bAngle }, lat: la, lon: norm180(lstH(p, sa, la) - gst) });
        }
        prevLat = lat; prev = cur;
      }
    }
  }
  return out;
}

// Local space (Michael Erlewine; Astro Gold's "planetary directions"): each
// body's compass bearing (azimuth) from the birthplace at the birth moment,
// extended as a great circle round the Earth. The first half (distance
// 0–180°) runs toward the planet, the second half back from the antipode on
// the opposite bearing. Topocentric, no refraction (it does not change the
// azimuth). Ecliptic points (Node, Lilith, Fortune) use their zodiac degree.
const EARTH_KM = 6371.0;
export function localSpaceLines(natalDate, lat, lon, keys, extra = {}, step = 1) {
  const observer = makeObserver(lat, lon), d2r = Math.PI / 180, out = [];
  const bodies = [...PLANETS, ...OUTER_PLANETS].filter(p => keys.includes(p.key));
  const dirs = bodies.map(p => { const eq = equatorialOf(p.body, natalDate, observer); return { key: p.key, ...horizonOfAirless(natalDate, observer, eq.ra, eq.dec) }; });
  for (const [key, elon] of Object.entries(extra)) {
    const eq = eclipticPointToEquatorial(elon, 0, natalDate);
    dirs.push({ key, ...horizonOfAirless(natalDate, observer, eq.ra, eq.dec) });
  }
  const p1 = lat * d2r, l1 = lon * d2r;
  for (const { key, azimuth, altitude } of dirs) {
    const th = azimuth * d2r, segments = []; let seg = [], half = 0;
    for (let d = 0; d <= 360 + 1e-9; d += step) {
      const dr = d * d2r;
      const p2 = Math.asin(Math.sin(p1) * Math.cos(dr) + Math.cos(p1) * Math.sin(dr) * Math.cos(th));
      const l2 = l1 + Math.atan2(Math.sin(th) * Math.sin(dr) * Math.cos(p1), Math.cos(dr) - Math.sin(p1) * Math.sin(p2));
      const pt = [norm180(l2 / d2r), p2 / d2r];
      if (seg.length && (Math.abs(pt[0] - seg[seg.length - 1][0]) > 180 || (half === 0 && d > 180))) {
        // Split at the antimeridian, and at the antipode (toward / away halves).
        if (Math.abs(pt[0] - seg[seg.length - 1][0]) <= 180) seg.push(pt);
        if (seg.length > 1) segments.push({ half, pts: seg });
        seg = [];
        if (d > 180) half = 1;
      }
      seg.push(pt);
    }
    if (seg.length > 1) segments.push({ half, pts: seg });
    out.push({ key, azimuth, altitude, segments });
  }
  return out;
}
// Bearing (deg from north, clockwise) and great-circle distance (km) from one
// place to another, and how far (km) a place lies from a local space line.
export function bearingDistance(lat1, lon1, lat2, lon2) {
  const d2r = Math.PI / 180, p1 = lat1 * d2r, p2 = lat2 * d2r, dl = (lon2 - lon1) * d2r;
  const y = Math.sin(dl) * Math.cos(p2), x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  const c = Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl);
  return { bearing: (Math.atan2(y, x) / d2r + 360) % 360, km: Math.acos(Math.max(-1, Math.min(1, c))) * EARTH_KM };
}
export function localSpaceDistances(lines, lat0, lon0, lat, lon) {
  const { bearing, km } = bearingDistance(lat0, lon0, lat, lon), d13 = km / EARTH_KM, d2r = Math.PI / 180;
  return lines.map(l => {
    const dth = (bearing - l.azimuth) * d2r;
    const xt = Math.asin(Math.sin(d13) * Math.sin(dth)); // cross-track, radians
    const along = Math.atan2(Math.sin(d13) * Math.cos(dth), Math.cos(d13)); // + toward the planet
    return { key: l.key, azimuth: l.azimuth, km: Math.abs(xt) * EARTH_KM, toward: along >= 0 };
  }).sort((a, b) => a.km - b.km);
}

// The relocated chart (Davis's "original technique"; Brett's "crown jewel"):
// the birth moment cast for another place. Angles, Regiomontanus and
// whole-sign houses of each planet and of the natal Fortune, plus Placidus
// (Brett's quadrant system, "which so beautifully maps time"). Placidus is
// undefined above the polar circles; those houses come back null.
export function relocatedChart(natalDate, lat, lon, fortuneElon, { outer = true, nodes = false } = {}) {
  const s = computeSkyState(natalDate, lat, lon);
  const angles = { mc: s.mc, ic: s.ic, asc: s.asc, dsc: s.dsc };
  const cusps = computeRegiomontanusHouses(natalDate, s.observer, angles);
  const plac = computePlacidusConstruction(natalDate, s.observer, angles).houses;
  // Past 90° − obliquity part of the ecliptic never rises or sets, so the
  // semi-arcs Placidus divides do not exist there.
  const placOk = Math.abs(lat) < 90 - Astronomy.e_tilt(new Astronomy.AstroTime(natalDate)).tobl && Object.keys(plac).length === 12;
  const ascSign = Math.floor(s.asc.deg / 30);
  const place = (key, elon) => ({ key, elon, regio: houseOf(elon, cusps), placidus: placOk ? houseOf(elon, plac) : null, whole: ((Math.floor(elon / 30) - ascSign + 12) % 12) + 1 });
  const planets = s.planets.map(p => place(p.key, p.elon));
  if (outer) for (const p of OUTER_PLANETS) planets.push(place(p.key, eclipticOf(p.body, natalDate).elon));
  if (nodes) { planets.push(place('Node', tropicalTrueNode(natalDate))); planets.push(place('Lilith', meanLilith(natalDate))); }
  if (fortuneElon != null) planets.push(place('Fortune', fortuneElon));
  return { asc: s.asc.deg, mc: s.mc.deg, cusps, placidusCusps: placOk ? plac : null, planets };
}

// ── Best places: a traditional score for each place on the map ───────────────
// The app's own heuristic, not Lewis's, Davis's or Brett's (Brett: "look at
// the chart"). Each body gets a weight from the natal chart, each line near a
// place adds weight × closeness × angle × side:
//   base: Jupiter, Venus +2.5; Sun, Moon, Fortune +1.5; Mercury +0.5;
//         Mars, Saturn −1.5; Uranus, Neptune, Pluto −1.
//   sect (Sun above the horizon = day): benefic of the sect (Jupiter by day,
//         Venus by night) +0.5; malefic of the sect (Saturn by day, Mars by
//         night) +0.5, i.e. milder; malefic contrary to the sect −1.
//   dignity (by sign): domicile or exaltation +0.5, detriment or fall −0.5.
//   closeness exp(−(km/350)²); angles ASC 1, MC 0.9, DSC 0.7, IC 0.6 (the
//   traditional order of strength), a focus can stress one; west of a line
//   (angular) ×1, east (cadent) ×0.6.
const EXALT_SIGN = { Sun: 0, Moon: 1, Mercury: 5, Venus: 11, Mars: 9, Jupiter: 3, Saturn: 6 };
export function astroMapWeights(natalDate, latitude, longitude) {
  const s = computeSkyState(natalDate, latitude, longitude);
  const isDay = s.planets.find(p => p.key === 'Sun').altitude > 0;
  const base = { Jupiter: 2.5, Venus: 2.5, Sun: 1.5, Moon: 1.5, Fortune: 1.5, Mercury: 0.5, Mars: -1.5, Saturn: -1.5, Uranus: -1, Neptune: -1, Pluto: -1 };
  const notes = {};
  const w = { ...base };
  const add = (k, x, why) => { w[k] += x; (notes[k] ??= []).push(why); };
  add(isDay ? 'Jupiter' : 'Venus', 0.5, 'benefic of the sect');
  add(isDay ? 'Saturn' : 'Mars', 0.5, 'malefic of the sect');
  add(isDay ? 'Mars' : 'Saturn', -1, 'malefic contrary to the sect');
  for (const p of s.planets) {
    const sign = Math.floor(p.elon / 30), name = ZODIAC_SIGNS[sign].name;
    if (SIGN_RULERS[sign] === p.key) add(p.key, 0.5, `in its domicile ${name}`);
    else if (EXALT_SIGN[p.key] === sign) add(p.key, 0.5, `exalted in ${name}`);
    else if (SIGN_RULERS[(sign + 6) % 12] === p.key) add(p.key, -0.5, `in detriment in ${name}`);
    else if (EXALT_SIGN[p.key] === (sign + 6) % 12) add(p.key, -0.5, `in fall in ${name}`);
  }
  return { isDay, weights: w, notes };
}
export const BEST_PLACE_FOCUS = {
  overall: { label: 'Overall', angle: { ASC: 1, MC: 0.9, DSC: 0.7, IC: 0.6 }, body: {} },
  career: { label: 'Career & standing', angle: { ASC: 0.8, MC: 1.4, DSC: 0.5, IC: 0.3 }, body: { Sun: 1.3, Jupiter: 1.2, Mercury: 1.5 } },
  love: { label: 'Love & partners', angle: { ASC: 0.9, MC: 0.5, DSC: 1.4, IC: 0.6 }, body: { Venus: 1.5, Moon: 1.3 } },
  home: { label: 'Home & family', angle: { ASC: 0.7, MC: 0.4, DSC: 0.6, IC: 1.4 }, body: { Moon: 1.4, Venus: 1.2, Jupiter: 1.2 } },
};
export function astroMapScore(map, weights, lat, lon, focus = 'overall') {
  const F = BEST_PLACE_FOCUS[focus] ?? BEST_PLACE_FOCUS.overall;
  let score = 0; const lines = [];
  for (const d of astroMapDistances(map, lat, lon)) {
    const wt = weights[d.key]; if (wt == null) continue;
    const f = Math.exp(-((d.km / 350) ** 2)) * F.angle[d.angle] * (d.side === 'west' ? 1 : 0.6) * wt * (wt > 0 ? (F.body[d.key] ?? 1) : 1);
    if (Math.abs(f) > 0.15) lines.push({ ...d, contribution: f });
    score += f;
  }
  return { score, lines };
}
