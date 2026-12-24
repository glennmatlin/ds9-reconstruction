import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {
  compare, dimensions, measurePair, projectPoints, readViews, summarize, validateViews,
} from './measure.mjs';

const views = readViews();
const sheet = key => views.find(view => view.key === key);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} vs ${expected}`);

test('distribution has nine independently calibrated sheets and 75 picks', () => {
  assert.deepEqual(validateViews(views), {sheets: 9, points: 75});
  const expected = [138.49, 467.90, 467.21, 139.19, 139.19, 138.18, 135.10, 133.15, 138.76];
  assert.deepEqual(views.map(view => Number(dimensions(view).impliedMetres.toFixed(2))), expected);
  assert.equal(dimensions(sheet('patent')).referencePx, 818);
  assert.equal(dimensions(sheet('patent')).spanPx, 172);
});

test('top-left image coordinates become right-up metres, including vertical sheet', () => {
  const profile = sheet('profile');
  const [stern] = projectPoints(profile);
  assert.deepEqual(stern.pixel, [85, 542]);
  close(stern.normalizedImage[0], 85 / 1030);
  close(stern.normalizedImage[1], 542 / 671);
  close(stern.rightUpMetres[0], 0);
  close(stern.rightUpMetres[1], 90 * (642.51 / 849));

  const patent = sheet('patent');
  const [bow, bridge, keel, tail] = projectPoints(patent);
  close(bow.rightUpMetres[0], 642.51);
  close(tail.rightUpMetres[0], 0);
  close(bridge.rightUpMetres[1], 172 * (642.51 / 818));
  close(keel.rightUpMetres[1], 0);
});

test('calculate projected separation and signed delta using numbered real points', () => {
  const dorsal = sheet('dorsal');
  const rim = measurePair(dorsal, 15, 16);
  assert.deepEqual(rim.pixelDeltaRightUp, [0, -617]);
  close(rim.projectedMetres, 617 * 642.51 / 850);
  close(rim.deltaRightUpMetres[1], -rim.projectedMetres);
  const reverse = measurePair(dorsal, 16, 15);
  close(reverse.projectedMetres, rim.projectedMetres);
  assert.deepEqual(reverse.pixelDeltaRightUp, [0, 617]);
  assert.throws(() => measurePair(dorsal, 0, 16));
});

test('uncertainty bounds are deterministic pixel perturbations with fixed reference metres', () => {
  const view = sheet('dorsal');
  const envelope = dimensions(view, 1);
  close(envelope.bounds.impliedMetres[0], 617 * 642.51 / 852);
  close(envelope.bounds.impliedMetres[1], 621 * 642.51 / 848);
  const rim = measurePair(view, 15, 16, 1, 1);
  close(rim.bounds.projectedMetres[0], 615 * 642.51 / 852);
  close(rim.bounds.projectedMetres[1], Math.hypot(2, 619) * 642.51 / 848);
  assert.deepEqual(measurePair(view, 15, 15, 1, 1).bounds.projectedMetres, [0, 0]);
  assert.throws(() => dimensions(view, 425), /zero reference span/);
  assert.throws(() => measurePair(view, 1, 2, -1), /nonnegative/);
});

test('compare like ratios and show alternate assumptions without combining projections', () => {
  const beam = compare(sheet('dorsal'), sheet('ventral'));
  assert.ok(beam.sameReferenceMetres);
  close(beam.impliedMetresDifference, 621 * 642.51 / 854 - 619 * 642.51 / 850);
  assert.throws(() => compare(sheet('dorsal'), sheet('bow')), /same dimension ratio/);
  const report = summarize(views, 1, 195.26);
  assert.equal(report.sheets.length, 9);
  assert.equal(report.alternateBeamHeights.length, 4);
  assert.equal(report.heightComparison.length, 7);
  const alternative = report.alternateBeamHeights[0];
  close(alternative.alternativeHeightMetres, 184 / 613 * 619 / 850 * 642.51);
  assert.ok(report.heightComparison.every(row => row.impliedMinusStatedMetres < 0));
});

test('reject repeated sheet identity and wrong measurement coordinates', () => {
  const repeated = [structuredClone(views[0]), structuredClone(views[0])];
  assert.throws(() => validateViews(repeated), /repeated sheet key/);
  const outside = structuredClone(views);
  outside[0].points[0][1] = 0;
  assert.throws(() => validateViews(outside), /out-of-box landmark/);
  const invalid = structuredClone(views);
  invalid[0].referenceMetres = 0;
  assert.throws(() => validateViews(invalid), /positive/);
});

test('local CLI takes only numeric input and finds data independently of working directory', () => {
  const script = fileURLToPath(new URL('./measure.mjs', import.meta.url));
  const cwd = fileURLToPath(new URL('../', import.meta.url));
  const run = (...args) => execFileSync(process.execPath, [script, ...args], {encoding: 'utf8', cwd});
  assert.deepEqual(JSON.parse(run('validate')), {sheets: 9, points: 75});
  assert.equal(JSON.parse(run('points', 'patent')).length, 4);
  assert.ok(JSON.parse(run('summary', '--height', '195.26')).heightComparison.length > 0);
  assert.equal(spawnSync(process.execPath, [script, 'pair', 'dorsal', '0', '2']).status, 1);
  assert.equal(spawnSync(process.execPath, [script, 'validate', '--edge-px', '1']).status, 1);
});
