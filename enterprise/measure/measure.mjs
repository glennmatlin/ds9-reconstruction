import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {parseArgs} from 'node:util';

const data = new URL('../data/views.json', import.meta.url);
const ratios = new Set(['H/L', 'B/L', 'H/B']);

function positive(value, description) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${description} must be positive and finite`);
  }
}

function nonnegative(value, description) {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${description} must be nonnegative and finite`);
  }
}

function integerTuple(value, length) {
  return Array.isArray(value) && value.length === length && value.every(Number.isSafeInteger);
}

export function validateViews(views) {
  if (!Array.isArray(views) || views.length === 0) {
    throw new Error('Expected an array of measurement sheets');
  }
  const keys = new Set();
  for (const view of views) {
    const {key, basis, box, points, ratio, referenceMetres, vertical} = view;
    if (typeof key !== 'string' || !key || keys.has(key)) {
      throw new Error('Missing or repeated sheet key');
    }
    keys.add(key);
    if (!ratios.has(ratio) || typeof vertical !== 'boolean') {
      throw new Error(`Invalid measurement axes in ${key}`);
    }
    positive(referenceMetres, `Reference dimension in ${key}`);
    if (!integerTuple(basis, 2) || !integerTuple(box, 4)) {
      throw new Error(`Invalid basis or measurement box in ${key}`);
    }
    const [left, top, right, bottom] = box;
    if (!(0 <= left && left < right && right < basis[0]
       && 0 <= top && top < bottom && bottom < basis[1])) {
      throw new Error(`Measurement box outside the pixel basis in ${key}`);
    }
    if (!Array.isArray(points) || points.length === 0) {
      throw new Error(`No landmarks in ${key}`);
    }
    const labels = new Set();
    for (const point of points) {
      if (!Array.isArray(point) || point.length !== 3) {
        throw new Error(`Invalid landmark row in ${key}`);
      }
      const [label, x, y] = point;
      if (typeof label !== 'string' || !label || labels.has(label)
          || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)
          || x < left || x > right || y < top || y > bottom) {
        throw new Error(`Invalid, repeated or out-of-box landmark in ${key}`);
      }
      labels.add(label);
    }
  }
  return {sheets: views.length, points: views.reduce((total, view) => total + view.points.length, 0)};
}

export function readViews() {
  const views = JSON.parse(readFileSync(data, 'utf8'));
  const counts = validateViews(views);
  if (counts.sheets !== 9 || counts.points !== 75) {
    throw new Error('The distributed study must contain nine sheets and 75 landmarks');
  }
  return views;
}

function axes(view) {
  const [left, top, right, bottom] = view.box;
  return view.vertical ? [bottom - top, right - left] : [right - left, bottom - top];
}

function scaleBounds(view, edgePx) {
  nonnegative(edgePx, 'Box endpoint tolerance');
  const [referencePx] = axes(view);
  const margin = 2 * edgePx;
  if (margin >= referencePx) {
    throw new Error('Box endpoint tolerance permits a zero reference span');
  }
  return [
    view.referenceMetres / (referencePx + margin),
    view.referenceMetres / (referencePx - margin),
  ];
}

export function dimensions(view, edgePx = null) {
  const [referencePx, spanPx] = axes(view);
  const metresPerPixel = view.referenceMetres / referencePx;
  const result = {
    key: view.key,
    ratio: view.ratio,
    referencePx,
    spanPx,
    spanRatio: spanPx / referencePx,
    referenceMetres: view.referenceMetres,
    impliedMetres: spanPx * metresPerPixel,
    metresPerPixel,
  };
  if (edgePx !== null) {
    const [lowScale, highScale] = scaleBounds(view, edgePx);
    result.bounds = {
      edgePx,
      spanRatio: [
        Math.max(0, spanPx - 2 * edgePx) / (referencePx + 2 * edgePx),
        (spanPx + 2 * edgePx) / (referencePx - 2 * edgePx),
      ],
      impliedMetres: [
        Math.max(0, spanPx - 2 * edgePx) * lowScale,
        (spanPx + 2 * edgePx) * highScale,
      ],
      metresPerPixel: [lowScale, highScale],
    };
  }
  return result;
}

function projectedPixels(view, x, y) {
  const [left, , right, bottom] = view.box;
  return view.vertical ? [bottom - y, right - x] : [x - left, bottom - y];
}

export function projectPoints(view) {
  const {metresPerPixel} = dimensions(view);
  return view.points.map(([label, x, y], index) => ({
    index: index + 1,
    label,
    pixel: [x, y],
    normalizedImage: [x / view.basis[0], y / view.basis[1]],
    rightUpMetres: projectedPixels(view, x, y).map(value => value * metresPerPixel),
  }));
}

function landmark(view, index) {
  if (!Number.isSafeInteger(index) || index < 1 || index > view.points.length) {
    throw new Error(`Landmark index must be between 1 and ${view.points.length} in ${view.key}`);
  }
  return view.points[index - 1];
}

export function measurePair(view, from, to, pickPx = null, edgePx = null) {
  const [firstLabel, x0, y0] = landmark(view, from);
  const [secondLabel, x1, y1] = landmark(view, to);
  const first = projectedPixels(view, x0, y0);
  const second = projectedPixels(view, x1, y1);
  const pixelDelta = second.map((value, i) => value - first[i]);
  const {metresPerPixel} = dimensions(view);
  const projectedDelta = pixelDelta.map(value => metresPerPixel * value);
  const result = {
    key: view.key,
    from: {index: from, label: firstLabel},
    to: {index: to, label: secondLabel},
    pixelDeltaRightUp: pixelDelta,
    deltaRightUpMetres: projectedDelta,
    projectedMetres: Math.hypot(...projectedDelta),
  };
  if (pickPx !== null || edgePx !== null) {
    nonnegative(pickPx ?? 0, 'Landmark tolerance');
    const [lowScale, highScale] = scaleBounds(view, edgePx ?? 0);
    const margin = from === to ? 0 : 2 * (pickPx ?? 0);
    const low = pixelDelta.map(value => Math.max(0, Math.abs(value) - margin));
    const high = pixelDelta.map(value => Math.abs(value) + margin);
    result.bounds = {
      pickPx: pickPx ?? 0,
      edgePx: edgePx ?? 0,
      projectedMetres: [Math.hypot(...low) * lowScale, Math.hypot(...high) * highScale],
    };
  }
  return result;
}

export function compare(firstView, secondView, edgePx = null) {
  const first = dimensions(firstView, edgePx);
  const second = dimensions(secondView, edgePx);
  if (first.ratio !== second.ratio) {
    throw new Error('Direct comparison requires sheets with the same dimension ratio');
  }
  return {
    first,
    second,
    spanRatioDifference: second.spanRatio - first.spanRatio,
    impliedMetresDifference: second.impliedMetres - first.impliedMetres,
    sameReferenceMetres: first.referenceMetres === second.referenceMetres,
  };
}

export function summarize(views, edgePx = null, statedHeight = null) {
  const sheets = views.map(view => dimensions(view, edgePx));
  const comparisons = [...new Set(sheets.map(sheet => sheet.ratio))].map(ratio => {
    const compatible = sheets.filter(sheet => sheet.ratio === ratio);
    return {
      ratio,
      sheets: compatible.map(sheet => sheet.key),
      spanRatioRange: [
        Math.min(...compatible.map(sheet => sheet.spanRatio)),
        Math.max(...compatible.map(sheet => sheet.spanRatio)),
      ],
      impliedMetresRange: [
        Math.min(...compatible.map(sheet => sheet.impliedMetres)),
        Math.max(...compatible.map(sheet => sheet.impliedMetres)),
      ],
    };
  });
  const alternateBeamHeights = sheets.filter(sheet => sheet.ratio === 'H/B').flatMap(height =>
    sheets.filter(sheet => sheet.ratio === 'B/L').map(beam => ({
      heightSheet: height.key,
      beamSheet: beam.key,
      heightSheetReferenceMetres: height.referenceMetres,
      alternativeBeamMetres: beam.impliedMetres,
      beamDifferenceMetres: beam.impliedMetres - height.referenceMetres,
      alternativeHeightMetres: height.spanRatio * beam.impliedMetres,
    })),
  );
  const result = {sheets, comparisons, alternateBeamHeights};
  if (statedHeight !== null) {
    positive(statedHeight, 'Stated height');
    result.heightComparison = sheets.filter(sheet => sheet.ratio.startsWith('H/')).map(sheet => ({
      key: sheet.key,
      statedHeightMetres: statedHeight,
      impliedHeightMetres: sheet.impliedMetres,
      impliedMinusStatedMetres: sheet.impliedMetres - statedHeight,
    }));
  }
  return result;
}

const usage = `Usage:
  node enterprise/measure/measure.mjs validate
  node enterprise/measure/measure.mjs summary [--edge-px N] [--height METRES]
  node enterprise/measure/measure.mjs points SHEET
  node enterprise/measure/measure.mjs pair SHEET FROM TO [--pick-px N] [--edge-px N]
  node enterprise/measure/measure.mjs compare SHEET_A SHEET_B [--edge-px N]
Landmark indices are one-based. All distances are in projected metres.`;

function numberOption(values, key) {
  const value = values[key];
  if (value === undefined) return null;
  if (value.trim() === '') throw new Error(`Missing numeric value for --${key}`);
  const number = Number(value);
  nonnegative(number, key);
  return number;
}

function main(args) {
  const {values, positionals} = parseArgs({
    args,
    allowPositionals: true,
    options: {
      'pick-px': {type: 'string'},
      'edge-px': {type: 'string'},
      height: {type: 'string'},
      help: {type: 'boolean'},
    },
  });
  if (values.help) return usage;
  const [command = 'summary', ...operands] = positionals;
  const parameters = {
    validate: [0, []],
    summary: [0, ['edge-px', 'height']],
    points: [1, []],
    pair: [3, ['edge-px', 'pick-px']],
    compare: [2, ['edge-px']],
  };
  if (!Object.hasOwn(parameters, command)) throw new Error(usage);
  const [arity, options] = parameters[command];
  if (operands.length !== arity || Object.keys(values).some(key => !options.includes(key))) {
    throw new Error(usage);
  }
  const views = readViews();
  const sheet = key => {
    const view = views.find(view => view.key === key);
    if (!view) throw new Error(`Unknown sheet ${key}. Available sheets: ${views.map(v => v.key).join(', ')}`);
    return view;
  };
  const edgePx = numberOption(values, 'edge-px');
  if (command === 'validate') return validateViews(views);
  if (command === 'summary') return summarize(views, edgePx, numberOption(values, 'height'));
  if (command === 'points') return projectPoints(sheet(operands[0]));
  if (command === 'compare') return compare(sheet(operands[0]), sheet(operands[1]), edgePx);
  return measurePair(sheet(operands[0]), Number(operands[1]), Number(operands[2]),
    numberOption(values, 'pick-px'), edgePx);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = main(process.argv.slice(2));
    console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
