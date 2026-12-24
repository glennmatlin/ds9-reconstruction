// From the repository root, after installing the locked library and photo environment.
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {inventory, route, routes} from './specialists.mjs';

const work = mkdtempSync('.local-tools/tmp/specialist-test-');
const cli = fileURLToPath(new URL('./specialists.mjs', import.meta.url));
const python = (...args) => execFileSync('.local-tools/library/photo/.venv/bin/python',
  ['-B', ...args], {encoding:'utf8', env: {...process.env, TMPDIR:resolve(work),
    PYTHONPATH:'', PYTHONNOUSERSITE:'1', PYTHONDONTWRITEBYTECODE:'1'}});

test('every stage resolves a single lead and only its own background', () => {
  const leads = new Set();
  for (const key of Object.keys(routes)) {
    const {lead, background} = route(key);
    assert(!lead.includes('.claude/'));
    assert(!leads.has(lead));
    leads.add(lead);
    if (background) {
      assert.equal(dirname(dirname(background)), dirname(dirname(lead)));
      assert.notEqual(lead, background);
    }
  }
  assert.match(route('bake').lead, /scenario-blender-uv-baking/);
  assert.match(route('flattenShader').lead, /blender-texture-baking/);
  assert.equal(route('flatten').background, null);
  assert.throws(() => route('constructor'), /Choose one task/);
  const both = spawnSync(process.execPath, [cli,'route','bake','shade'], {encoding:'utf8'});
  assert.notEqual(both.status, 0);
  assert.match(both.stderr, /one operation/);
});

test('installed guides retain their local links and licenses', () => {
  const packages = new Set(Object.values(routes).map(([name]) => name));
  for (const name of packages) {
    const root = resolve('.local-tools/library', name);
    assert(existsSync(join(root,'LICENSE')));
    for (const file of readdirSync(root,{recursive:true}).filter(p => p.endsWith('.md'))) {
      const guide = join(root, file);
      for (const [,link] of readFileSync(guide,'utf8').matchAll(/\]\(([^\s#)]+)/g)) {
        if (link.includes('://')) continue;
        const target = resolve(dirname(guide),link);
        assert(target.startsWith(root+'/') && existsSync(target), guide + ' -> ' + link);
      }
    }
  }
});

test('inventory covers edits and extra helpers', () => {
  const folder = mkdtempSync(join(work, 'inventory-'));
  const file = join(folder, 'SKILL.md');
  writeFileSync(file, 'initial');
  const before = inventory(folder);
  writeFileSync(file, 'changed');
  const after = inventory(folder);
  assert.notEqual(before.digest, after.digest);
  writeFileSync(join(folder, 'extra.py'), '');
  assert.notEqual(after.digest, inventory(folder).digest);
});

test('the original core resolves only its own sibling tools', () => {
  const entry = dirname(route('paint').background);
  const data = JSON.parse(python(join(entry, 'scripts/run_in_blender.py'), '--list'));
  assert.equal(data.tools.bake_maps, 'blender-texture-baking');
  assert.equal(data.tools.decal, 'blender-pbr-materials');
  assert.equal(data.tools.qa_check, 'blender-asset-qa');
  assert(!Object.hasOwn(data.tools, 'bx_uvbake'));
});

test('the photo plane and the mask comparison both detect a four-pixel offset', () => {
  const solution = join(work, 'camera.json');
  writeFileSync(solution, JSON.stringify({
    f:32, k1:0, image_size:[64,64], cameras:{1:{pos:[0,0,-1], R:[[1,0,0],[0,1,0],[0,0,1]]}},
    surfaces:{ground:{origin:[0,0,0], u:[1,0,0], v:[0,1,0]}}
  }));
  const flatten = join(dirname(route('flatten').lead), 'scripts/flatten.py');
  const marks = python(flatten, solution, work, '--mark','1:0,0','1:0.125,0').trim().split('\n');
  const centers = marks.map(line => JSON.parse(line.slice(line.indexOf('['))));
  assert.deepEqual(centers, [[32,32],[36,32]]);
  function mask([x,y]) {
    const data = Buffer.alloc(64*64);
    for (let row=y-6; row<=y+6; row++) data.fill(255, row*64+x-8, row*64+x+9);
    const path = join(work, x+'.pgm');
    writeFileSync(path, Buffer.concat([Buffer.from('P5\n64 64\n255\n'),data]));
    return path;
  }
  const [source,product] = centers.map(mask);
  const out = join(work, 'delta.json');
  python(join(dirname(route('contour').lead),'scripts/contour_correspondence_report.py'),
    '--source-mask', source, '--product-mask', product, '--out', out);
  const report = JSON.parse(readFileSync(out));
  assert.deepEqual(report.mean_delta_px,[4,0]);
  assert.equal(report.max_sample_error_px,4);
});

test('the upstream projection suite including occlusion and material fallback passes', () => {
  const root = resolve(dirname(route('project').lead),'../..');
  python(join(root,'tests/test_projection.py'));
});
