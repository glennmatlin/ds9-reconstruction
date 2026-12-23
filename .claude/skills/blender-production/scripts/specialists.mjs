// Project-only specialist library. Read the selected documents, never execute them here.
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const sources = JSON.parse(readFileSync(new URL('./upstream.json', import.meta.url)));
const library = '.local-tools/library';
const cache = '.local-tools/tmp/blender-specialist-inputs';
const background = {core: 'blender-core', scenario: 'scenario-blender-expert'};
export const routes = {
  flatten: ['measure', 'blender-anything'],
  project: ['project', 'gaussian-splat-to-blender-nodes'],
  contour: ['fit', 'texture-driven-mesh-fitting'],
  model: ['scenario', 'scenario-blender-hard-surface'],
  shade: ['scenario', 'scenario-blender-texturing-shading'],
  bake: ['scenario', 'scenario-blender-uv-baking'],
  paint: ['core', 'blender-pbr-materials'],
  flattenShader: ['core', 'blender-texture-baking'],
  optimize: ['core', 'blender-game-optimization'],
  export: ['core', 'blender-export-pipelines'],
  qa: ['core', 'blender-asset-qa'],
};

function directory(path, create = false) {
  if (create && !existsSync(path)) mkdirSync(path, {mode: 0o700});
  assert(lstatSync(path).isDirectory(), 'Expected a real directory at ' + path);
}

function fingerprint(entries) {
  return createHash('sha256').update(entries.sort().join('\n')).digest('hex');
}

// Recompute the Git blob identities and modes from installed bytes, including
// support files. The lock covers filenames as well as contents and permissions.
export function inventory(folder) {
  const files = [];
  function walk(relative) {
    const here = join(folder, relative);
    directory(here);
    for (const name of readdirSync(here)) {
      const file = join(here, name);
      const meta = lstatSync(file);
      if (meta.isDirectory()) {
        walk(join(relative, name));
        continue;
      }
      assert(meta.isFile(), 'Unexpected link or device at ' + file);
      const data = readFileSync(file);
      const id = createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex');
      const mode = (meta.mode & 0o100) ? '100755' : '100644';
      files.push(mode + ' blob ' + id + '\t' + join(relative, name));
    }
  }
  walk('');
  return {digest: fingerprint(files), files: files.length,
    skills: files.filter(line => line.endsWith('/SKILL.md')).length};
}

function check(name, where = join(library, name)) {
  const result = inventory(where);
  assert.equal(result.digest, sources[name].inventory, 'Changed specialist files in ' + where);
  return result;
}

export function route(task) {
  assert(Object.hasOwn(routes, task), 'Choose one task from ' + Object.keys(routes).join(', '));
  const [name, lead] = routes[task];
  directory(library);
  check(name);
  const skill = id => {
    const path = join(library, name, sources[name].root, id, 'SKILL.md');
    assert(readFileSync(path, 'utf8').split('\n').includes('name: ' + id), 'Entry mismatch at ' + path);
    return path;
  };
  return {lead: skill(lead), background: background[name] ? skill(background[name]) : null};
}

function install(name, allowFetch) {
  const target = join(library, name);
  if (existsSync(target)) return check(name);
  const {repo, revision, paths, inventory: expected} = sources[name];
  const db = join(cache, revision + '.git');
  const git = (...args) => execFileSync('git', ['--no-replace-objects', '--git-dir=' + db,
    '-c', 'core.hooksPath=/dev/null', '-c', 'credential.helper=', ...args],
  {env: {...process.env, GIT_TERMINAL_PROMPT: '0'}, maxBuffer: 16 << 20});
  if (!existsSync(db)) {
    assert(allowFetch, 'Missing offline source for ' + name + '. Use install --fetch to restore.');
    execFileSync('git', ['init', '--bare', '--template=', '--quiet', db]);
  }
  directory(db);
  assert.equal(git('rev-parse', '--is-bare-repository').toString().trim(), 'true');
  if (allowFetch && spawnSync('git', ['--no-replace-objects', '--git-dir=' + db, 'cat-file',
    '-e', revision + '^{commit}']).status !== 0) {
    git('-c', 'fetch.fsckObjects=true', 'fetch', '--no-tags', '--no-recurse-submodules',
      '--depth=1', 'https://github.com/' + repo + '.git', revision);
  }
  const selected = [revision, '--', 'LICENSE', ...paths];
  const entries = git('ls-tree', '-r', ...selected).toString().trimEnd().split('\n');
  assert.equal(fingerprint(entries), expected, 'Revision or selection changed for ' + name);
  assert(entries.every(line => /^100(644|755) blob [0-9a-f]{40}\t[a-zA-Z0-9_./ -]+$/.test(line)
    && !line.includes('..') && !line.includes('\t/')), 'Unsafe archive entry');
  const work = mkdtempSync(join(library, '.install-'));
  execFileSync('tar', ['-xf', '-', '-C', work], {input: git('archive', '--format=tar', ...selected)});
  const result = check(name, work);
  assert(!existsSync(target), 'Refusing to replace ' + target);
  renameSync(work, target);
  return result;
}

function main([action, option, ...extra]) {
  assert(existsSync('.claude/skills/blender-production/SKILL.md'), 'Run from the Blender repository root');
  directory('.local-tools', action === 'install');
  assert(!extra.length, 'Select one operation at a time');
  if (action === 'route') {
    console.log(JSON.stringify(route(option), null, 2));
    return;
  }
  assert((action === 'install' && (!option || option === '--fetch')) ||
    (action === 'verify' && !option), 'Use install [--fetch], verify or route TASK');
  directory(library, action === 'install');
  if (action === 'install') {
    directory('.local-tools/tmp', true);
    directory(cache, true);
  }
  for (const name of Object.keys(sources)) {
    const {skills, files} = action === 'install' ? install(name, option === '--fetch') : check(name);
    console.log(name, skills, 'skills,', files, 'verified files');
  }
  for (const task of Object.keys(routes)) route(task);
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
