import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const mobile=process.argv.includes('--touch');
const label=mobile?'phone':'desktop';
const target=pathToFileURL(process.env.SHIP_HTML??'output/Explore.html').href;
const folder='tmp/pilot-'+label;
await mkdir(folder,{recursive:true});
const page=await browser.newPage({offline:true,viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',msg=>{if(msg.type()==='error'||/Route obstructed|Expected Ride/.test(msg.text()))errors.push(msg.text());});
page.on('request',r=>{if(!r.url().startsWith('data:')&&r.url()!==target)errors.push(r.url());});
const click=selector=>mobile?page.tap(selector):page.click(selector);
const key=k=>page.keyboard.press(k);
const see=(selector,text,timeout=120_000)=>page.locator(selector).filter({hasText:text}).waitFor({state:'visible',timeout});
const action=label=>see('#action',label);
async function shot(tag){
  await page.screenshot({path:folder+'/'+tag+'.png'});
  console.log(tag,await page.innerText('#action'),await page.innerText('#range'));
  assert.deepEqual(errors,[]);
}
try{
  await page.goto(target);
  assert.ok(await page.locator('#notice').isHidden());
  if(!mobile){
    await click('#walk');await click('[data-area="1"]');await click('[data-stop="12"]');
    await action('Call ring lift');await click('#action');await action('Enter turbolift');
    await page.keyboard.down('w');
    try{await action('Ride to Habitat');}finally{await page.keyboard.up('w');}
    await page.keyboard.down('w');
    await page.waitForTimeout(226);
    await page.keyboard.up('w');
    await shot('destinations');
    await click('#action');await action('Traveling to Habitat');await shot('moving-car');
    await action('Ride to Docking');await key('m');await see('#deckName','Ring lift');
    await shot('arrived');await key('m');await key('k');
  }else{
    await click('#board');await shot('bay');
    await click('[data-stop="22"]');
  }
  await action('Take pilot seat');await shot('chair');
  await click('#action');await action('Launch runabout');await shot('ready');
  if(mobile)await click('#bayView');else await key('u');
  await see('#hint','Exchange window');
  await shot('bay-window');await click('#cockpit');
  await page.locator('#cockpit[aria-pressed="true"]').waitFor();
  await click(mobile?'#action':'#third');
  await action('Retracting bridge');await click('#chase');
  await action('Opening bay');await shot('roof');
  await action('Raising platform');await shot('lift');
  await click('#bayView');
  await action('Leaving station');await shot('clear');
  await page.waitForFunction(()=>/Leaving station.*[67][0-9]%/.test(document.getElementById('action').textContent));await shot('overlook');
  await action(mobile?'Dock at bay':'Take control');await shot('outside');
  await page.locator('#bayView').waitFor({state:'hidden'});
  await page.locator('#chase[aria-pressed="true"]').waitFor();
  await click('#cockpit');await shot('flight-deck');
  if(mobile){
    const f=page.locator('[data-key="KeyW"]');
    assert.ok(await f.isVisible());
    const touch=await page.context().newCDPSession(page);
    const send=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
    const center=async locator=>{
      const {x,y,width,height}=await locator.boundingBox();
      return {x:x+width/2,y:y+height/2,id:0};
    };
    const press=async(locator,ms)=>{
      await send('touchStart',await center(locator));
      try{await page.waitForTimeout(ms);}finally{await send('touchEnd');}
    };
    await press(page.locator('[data-key="Space"]'),610);
    await page.waitForFunction(()=>Number(document.querySelector('#range').textContent.match(/Y (\d+)/)?.[1])>162);
    const button=await center(f);
    const pt=x=>({x,y:334,id:1});
    await send('touchStart',button);
    try{
      await send('touchStart',button,pt(120));
      for(let x=140;x<270;x+=20)await send('touchMove',button,pt(x));
      await page.waitForTimeout(640);
      await page.waitForFunction(()=>parseInt(document.querySelector('#range').textContent,10)>30);
    }finally{await send('touchEnd');}
    await page.waitForFunction(()=>document.querySelector('#range').textContent.startsWith('0 m/s'));
    await touch.detach();
    await shot('piloting');await click('#action');
  }else{
    await click('#chase');
    await see('#action',/Take control.*[4-6][0-9]%/);
    await shot('circuit');
  }
  await action('Final approach');await shot('approach');
  await click('#bayView');await see('#hint','Exchange window');
  await page.waitForFunction(()=>/Final approach.*3[0-6]%/.test(document.getElementById('action').textContent));await shot('window-return');
  await action('Lowering platform');await shot('descent');
  await action('Launch runabout');
  await click('#cockpit');await shot('back');
  await click('#alternate');await action('Take pilot seat');
  await shot('on-foot');
  assert.deepEqual(errors,[]);
  console.log(label,'launch and return passed offline');
}catch(e){
  await page.screenshot({path:folder+'/failed.png'});console.error(errors);throw e;
}finally{await browser.close();}
