import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {chromium} from 'playwright';

const read=name=>readFile(new URL('../src/'+name,import.meta.url),'utf8');
const [picker,css,base]=await Promise.all([read('blade-picker.js'),read('blade-picker.css'),read('style.css')]);

async function fixture(browser,viewport,hasTouch=false){
  const page=await browser.newPage({viewport,hasTouch,isMobile:hasTouch});
  page.setDefaultTimeout(3000);
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<nav id="interact"><button id="chooseDeck">Choose a deck [U]</button></nav>');
  await page.addStyleTag({content:base.replace(/^@font-face[^\n]+\n/,'')+'\n'+css});
  await page.addScriptTag({type:'module',content:picker+`
    const labels=Array.from({length:42},(_,i)=>i===41?'Terminal':'Level '+(i+1));
    const state={choices:[],moving:false,reads:0,releases:0,rides:[]};
    const picker=bladePicker({
      walk:{get choices(){state.reads++;return state.choices;},get moving(){return state.moving;}},
      choose:slot=>state.rides.push([slot,state.choices[slot],picker.active]),
      release:()=>state.releases++
    });
    Object.assign(window,{destinations:labels,state,picker});
  `});
  await page.waitForFunction(()=>window.picker);
  return page;
}

test('pylon lift selector supports native modal keyboard and touch operation',async t=>{
  const settings=existsSync(chromium.executablePath())?{}:{channel:'chrome'};
  let browser;
  try{browser=await chromium.launch(settings);}
  catch(error){
    if(/Executable doesn't exist|distribution .* is not found/.test(error.message)){
      t.skip('Chromium or Chrome is required for the browser test');
      return;
    }
    throw error;
  }
  t.after(()=>browser.close());

  await t.test('tracks live choices without reading them on repeated updates',async()=>{
    const page=await fixture(browser,{width:1200,height:780});
    try{
      const button=page.getByRole('button',{name:'Choose a deck [U]'});
      assert.ok(await button.isHidden());
      assert.equal(await page.evaluate(()=>{
        for(let i=0;i<10;i++)window.picker.update(false);
        window.picker.open();
        return window.state.reads;
      }),0);
      await page.evaluate(()=>{
        window.picker.update(true);
        window.state.choices=window.destinations.filter(name=>name!=='Level 8').reverse();
        window.state.moving=true;
      });
      assert.equal(await page.evaluate(()=>window.picker.open()),false);
      await page.evaluate(()=>{window.state.moving=false;});
      await button.click();
      const dialog=page.getByRole('dialog',{name:'Choose a deck'});
      assert.ok(await dialog.isVisible());
      assert.equal(await dialog.locator('[data-level]').count(),42);
      assert.ok(await dialog.getByRole('button',{name:'Level 8 (current deck)'}).isDisabled());
      assert.equal(await dialog.locator(':focus').textContent(),'Close');
      await dialog.getByRole('button',{name:'Level 1',exact:true}).focus();
      await page.keyboard.press('ArrowDown');
      assert.equal(await dialog.locator(':focus').getAttribute('data-level'),'15');
      await page.keyboard.press('Escape');
      assert.ok(await dialog.isHidden());
      assert.equal(await page.locator(':focus').getAttribute('id'),'chooseDeck');
      assert.equal(await page.evaluate(()=>window.state.rides.length),0);
      await button.click();
      await page.evaluate(()=>window.state.choices.reverse());
      await dialog.getByRole('button',{name:'Level 39',exact:true}).click();
      assert.deepEqual(await page.evaluate(()=>window.state.rides),[[37,'Level 39',false]]);
      assert.equal(await page.evaluate(()=>window.state.releases),2);
    }finally{await page.close();}
  });

  await t.test('shows the deck grid at 320 pixels and scrolls on short touch screens',async()=>{
    const page=await fixture(browser,{width:320,height:568},true);
    try{
      await page.evaluate(()=>{
        window.state.choices=window.destinations.filter(name=>name!=='Level 1');
        window.picker.update(true);
      });
      await page.locator('#chooseDeck').tap();
      const dialog=page.locator('#bladePicker'),terminal=dialog.locator('[data-level="42"]');
      const area=await dialog.boundingBox(),first=await dialog.locator('[data-level="1"]').boundingBox();
      const seventh=await dialog.locator('[data-level="7"]').boundingBox();
      assert.ok(area.x>=0&&area.x+area.width<=320);
      assert.ok(first.width>=36&&first.height>=44);
      assert.equal(first.y,seventh.y);
      assert.ok(seventh.x+seventh.width<=area.x+area.width);
      await page.setViewportSize({width:568,height:320});
      const short=await dialog.boundingBox();
      assert.ok(short.y>=0&&short.y+short.height<=320);
      assert.ok(await dialog.locator('.blade-picker-decks').evaluate(grid=>grid.scrollHeight>grid.clientHeight));
      assert.ok(await dialog.getByRole('button',{name:'Close'}).isVisible());
      await terminal.tap();
      assert.ok(await dialog.isHidden());
      assert.deepEqual(await page.evaluate(()=>window.state.rides),[[40,'Terminal',false]]);
    }finally{await page.close();}
  });
});

test('Lower Core selector keeps real level IDs on the touch grid',async t=>{
  const settings=existsSync(chromium.executablePath())?{}:{channel:'chrome'};
  let browser;
  try{browser=await chromium.launch(settings);}
  catch(error){
    if(/Executable doesn't exist|distribution .* is not found/.test(error.message)){
      t.skip('Chromium or Chrome is required for the browser test');
      return;
    }
    throw error;
  }
  t.after(()=>browser.close());
  const page=await fixture(browser,{width:320,height:568},true);
  try{
    for(const high of [34,36]){
      await page.evaluate(last=>{
        window.state.choices=Array.from({length:last-17},(_,i)=>'Level '+(i+18))
          .filter(name=>name!=='Level 23').reverse();
        window.picker.update(true);
      },high);
      await page.locator('#chooseDeck').tap();
      const dialog=page.locator('#bladePicker');
      const keys=dialog.locator('[data-level]');
      assert.deepEqual(await keys.evaluateAll(items=>items.map(button=>Number(button.dataset.level))),
        Array.from({length:high-17},(_,i)=>i+18));
      assert.ok(await dialog.getByRole('button',{name:'Level 23 (current deck)'}).isDisabled());
      const first=await keys.first().boundingBox(),fifth=await keys.nth(4).boundingBox();
      assert.ok(first.width>=44&&first.height>=44&&first.y===fifth.y);
      assert.ok((await keys.nth(5).boundingBox()).y>first.y);
      await keys.first().focus();
      await page.keyboard.press('ArrowDown');
      assert.equal(await dialog.locator(':focus').getAttribute('data-level'),'28');
      await page.setViewportSize({width:568,height:320});
      const area=await dialog.boundingBox();
      assert.ok(area.y>=0&&area.y+area.height<=320);
      await dialog.getByRole('button',{name:'Level '+high,exact:true}).tap();
      assert.ok(await dialog.isHidden());
      assert.deepEqual((await page.evaluate(()=>window.state.rides)).at(-1),[0,'Level '+high,false]);
      await page.setViewportSize({width:320,height:568});
    }
  }finally{await page.close();}
});
