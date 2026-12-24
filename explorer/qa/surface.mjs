// Compare the Blender export with the meshes submitted to the WebGL renderer.
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const [pageFile='output/Runabout.html',surfaceFile='src/runabout-09-surface.json']=process.argv.slice(2);
const data=JSON.parse(await readFile(surfaceFile,'utf8'));
const grouped=new Map();
for(const part of data.parts)for(const batch of part.batches){
  const key=batch.material;
  if(!grouped.has(key))grouped.set(key,createHash('sha256'));
  grouped.get(key).update(Buffer.from(batch.points,'base64'));
}
const expected=Array.from(grouped.values(),hash=>hash.digest('hex')).sort();
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({offline:true,viewport:{width:960,height:640}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    window.danubeRegistration=(_renderer,_scene,_camera,body)=>{
      const exterior=body.getObjectByName('Danube measured exterior');
      const hashes=exterior.children.map(async mesh=>{
        const positions=mesh.geometry.getAttribute('position').array;
        const digest=await crypto.subtle.digest('SHA-256',positions);
        return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
      });
      window.report=Promise.all(hashes).then(values=>({source:body.userData.danubeSource,values:values.sort()}));
    };
  });
  await page.goto(pathToFileURL(pageFile).href,{timeout:120000});
  await page.waitForFunction(()=>Boolean(window.report),null,{timeout:90000});
  const {source,values}=await page.evaluate(()=>window.report);
  assert.deepEqual(errors,[]);
  assert.equal(source,data.source_sha256);
  assert.deepEqual(values,expected);
  console.log(data.meshes,'exported parts matched',values.length,'displayed position buffers',source);
} finally {await browser.close();}
