import {readFileSync, writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const file = name => new URL(name, import.meta.url);
const text = name => readFileSync(file(name), 'utf8');
export function studyPage(directory) {
  const models = {};
  for (const name of ['Shield', 'Arrowhead', 'Crescent']) {
    models[name] = readFileSync(directory ? join(directory, name + '.glb') : file(name + '.glb')).toString('base64');
  }
  const data = {models, views: JSON.parse(text('data/views.json')), decks: JSON.parse(text('data/decks.json'))};
  return text('src/study.html')
    .replace('/*STYLES*/', () => text('src/study.css'))
    .replace('/*DATA*/', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
    .replace('/*ORBIT*/', () => text('src/orbit.js'))
    .replace('/*SCREEN*/', () => text('src/study.js'));
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const {values} = parseArgs({options: {models: {type:'string'}, out: {type:'string'}}});
  if (values.models && !values.out) throw Error('Use --out for a study with alternative models.');
  if (values.out) writeFileSync(values.out, studyPage(values.models), {flag: 'wx'});
  else writeFileSync(file('Study.html'), studyPage());
}
