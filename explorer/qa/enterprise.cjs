const views=require('../../enterprise/data/views.json');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const [app='../enterprise/Study.html',out='tmp/enterprise']=process.argv.slice(2); require('node:fs').mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try {
 for(const [width,height] of [[1360,850],[390,844]]){
 const context=await browser.newContext({viewport:{width,height},offline:true,hasTouch:width<500});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',req=>{if(!req.url().startsWith('file:'))errors.push(req.url())});
 await page.goto(pathToFileURL(app).href);page.setDefaultTimeout(3000);
 const check=async(name)=>{await page.screenshot({path:out+'/'+name+width+'.png',fullPage:true}); assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow');};
 await check('profile');
 let changed=await page.locator('#answer').textContent();
 assert.equal(changed,'233.85 m projected');await page.locator('#from').selectOption('1');assert.notEqual(await page.locator('#answer').textContent(),changed);
 for(let i=0;i<9;i++){
 await page.locator('#pick').selectOption({index:i});
 await page.waitForFunction(view=>document.querySelectorAll('[data-index]').length===view.points.length&&document.querySelector('aside h2')?.textContent===view.title,views[i]);
 if(i===1)await check('dorsal');
 if(i===6)await check('patent');
 }
 await page.click('#decks');await page.waitForSelector('tbody tr');
 assert.equal(await page.locator('tbody tr').count(),42);
 await page.fill('#query','36');assert.equal(await page.locator('tbody tr').count(),1);
 assert.match(await page.locator('tbody').innerText(),/Main engineering/);
 await page.fill('#query','shuttle');await check('decks');
 await page.click('#concepts');await page.waitForSelector('canvas:visible');
 for(const name of ['Shield','Arrowhead','Crescent']) {
 await page.locator('#pick').selectOption(name);
 await page.waitForFunction(n=>document.querySelector('aside h2')?.textContent===n,name);
 await page.click('#angle');await check(name);
 const image=await page.locator('canvas').screenshot();
 await page.click('#top');assert.ok(!image.equals(await page.locator('canvas').screenshot()));
 await page.click('#side');await page.click('#front');await page.click('#in');await page.click('#out');
 }
 await page.click('#drawings');await page.waitForSelector('#answer');assert.deepEqual(errors,[]);
 console.log('offline Chrome',width,'9 measurements, decks and all 3 concepts passed');await context.close();
 }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
