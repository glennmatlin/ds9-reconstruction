import {stationFinish} from './station-finish.mjs';
import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {dirname,join,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=dirname(fileURLToPath(import.meta.url));
const {values}=parseArgs({options:{out:{type:'string'},surface:{type:'string'},station:{type:'string'}}});
const output=values.out?resolve(values.out):join(root,'output');
// Keep the Blender link portable. External distributions supply a sibling scene.
const folder = relative(join(root,'..'),output);
const scene = folder.split(sep)[0]==='..' ? 'Danube.blend'
  : relative(output,join(root,'..','Danube.blend')).split(sep).join('/');
const text=(path)=>readFile(join(root,path),'utf8');
const licenses=await Promise.all([
  'licenses/three.txt','licenses/three-fonts.txt','licenses/barlow-condensed.txt','licenses/fflate.txt'
].map(text));
const plugins=[];
if(values.station){
  const data=JSON.parse(await readFile(resolve(values.station),'utf8'));
  plugins.push(stationFinish(data));
  console.log('Pylon and receiver source',data.source_sha256);
}
if(values.surface){
  const replacement=JSON.parse(await readFile(resolve(values.surface),'utf8'));
  if(replacement.format!=='danube-surface-1'||!Array.isArray(replacement.parts)||
      replacement.parts.length!==replacement.meshes||!replacement.materials){
    throw Error('Expected a Danube surface export with meshes and materials');
  }
  delete replacement.runtime;
  plugins.push({name:'runabout-surface',setup(builder){
    builder.onLoad({filter:/runabout-09-surface\.json$/},()=>({
      loader:'json',contents:JSON.stringify(replacement)
    }));
  }});
}
const font=await readFile(join(root,'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2'));
const css=(await Promise.all(['style.css','blade-picker.css','pylon-pass.css'].map(name=>text('src/'+name))))
  .join('\n').replace('FONTDATA',font.toString('base64'));
const outputs=[
  {file:'Explore.html',entry:'src/main.js',template:(await text('src/index.html')).replace('/*CSS*/',()=>css),notice:[0,1,2,3]},
  {file:'Runabout.html',entry:'src/runabout-inspector.js',template:(await text('src/runabout-inspector.html')).replace('href="Danube.blend"','href="'+scene+'"'),notice:[0,1,3]},
];
await mkdir(output,{recursive:true});
for(const {file,entry,template,notice} of outputs){
  const {outputFiles}=await build({absWorkingDir:root,entryPoints:[entry],bundle:true,write:false,
    minify:true,format:'iife',target:'es2022',legalComments:'inline',plugins});
  if(!template.includes('/*APP*/'))throw Error('Missing viewer script placeholder: '+file);
  const js=outputFiles[0].text.replaceAll('</script','<\\/script');
  let html=template.replace('/*APP*/',()=>js);
  for(const index of notice)html+='\n<!--\n'+licenses[index]+'\n-->\n';
  await writeFile(join(output,file),html);
  console.log(file,Buffer.byteLength(html),'bytes');
}
