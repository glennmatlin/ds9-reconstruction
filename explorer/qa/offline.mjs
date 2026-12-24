import {access,mkdir} from "node:fs/promises";
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2]??"output", out=process.argv[3]??"tmp/screens";
await mkdir(out,{recursive:true});
const paths=[];
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try {
 for(const file of ['Runabout','Explore']){
  const url=pathToFileURL(resolve(root,file+'.html')).href;
  const page=await browser.newPage({offline:true,viewport:{width:1400,height:880}});
  page.setDefaultTimeout(100000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url()!==url&&!/^(data:|blob:)/.test(r.url()))paths.push(r.url().slice(0,90));});
  page.on('console',v=>{if(v.type()==='error')errors.push(v.text().slice(0,160));});
  await page.goto(url,{timeout:140000});
  const shot=async name=>{
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    await page.screenshot({path:resolve(out,name+'.jpg'),quality:95});
    console.log('Saved',name,JSON.stringify(errors).slice(0,190));
  };
  if(file==='Runabout'){
    await page.waitForFunction(()=>window.danubeInspection?.state().triangles>100000);
    const get=()=>page.evaluate(()=>window.danubeInspection.state());
    const init=await get();
    console.log('Runabout',init.active,init.triangles,init.bounds);
    await shot('runabout');
    await page.click('[data-view=hatch]');
    await page.click('#hatch');
    await page.waitForFunction(()=>window.danubeInspection.state().hatchCurrent===0);
    assert.notEqual((await get()).hatchZ,init.hatchZ);
    await page.click('#power');
    assert.notEqual((await get()).powered,init.powered);
    await page.click('[data-view=stern]');
    assert.equal((await get()).active,'stern');
    const scene=new URL(await page.getAttribute('a','href'),url);
    assert.equal(scene.protocol,'file:');
    assert(scene.pathname.endsWith('/Danube.blend'));
    await access(scene);
  }else{
    await page.waitForSelector('#notice',{state:'hidden'});
    assert(await page.locator('#orbit').isVisible());
    await shot('station');
    await page.click('#guide');
    assert(await page.isVisible('#flightTour'));
    await page.click('#close');
    await page.click('#walk');
    await page.waitForSelector('#walk[aria-pressed=true]');
    await shot('walk');
    await page.keyboard.press('o');
    await page.click('#board');
    await page.click('[data-stop="22"]');
    await page.locator('#action').filter({hasText:'Take pilot seat'}).waitFor();
    await page.click('#action');
    await page.locator('#action').filter({hasText:'Launch runabout'}).waitFor();
    await shot('helm');
  }
  assert.deepEqual(errors,[]);assert.deepEqual(paths,[]);
  console.log(file,'offline passed');
  await page.close();
 }
}finally{await browser.close()}
