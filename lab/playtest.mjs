import {h} from './browser.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const origin = 'http://127.0.0.1:4214';
for (const engine of ['chromium','webkit']) {
  const browser = await h[engine].launch();
  const page = await browser.newPage({viewport:{width:820,height:1180},serviceWorkers:'block'});
  const errors = [];
  page.on('pageerror', e=>errors.push(String(e)));
  page.setDefaultTimeout(5000);
  await page.route('**/*', route=>{
    const u = new URL(route.request().url());
    if(u.origin !== origin) return route.abort();
    return route.fulfill({path:resolve('.scratch-qa/edition','.'+(u.pathname==='/'?'/index.html':u.pathname))});
  });
  const button = name => page.getByRole('button',{name,exact:true}).first();
  try {
    await page.goto(origin+'/#/mysteries/mystery-sample-panels');
    const ready = () => page.locator('[aria-label="Find next tile"]:enabled').waitFor();
    await ready();
    await page.getByLabel("Mosaic colors").locator('button').nth(2).click();
    const count = () => page.evaluate(()=>JSON.parse(localStorage.getItem('mosaic_order_mystery-sample-panels')||'[]').length);
    const paint = async i=>{
      const rect = await page.locator('main canvas').first().boundingBox();
      await page.mouse.click(rect.x+rect.width/2+(i%2 ? 1:-1)*rect.width*.16,rect.y+rect.height*(.32+.03*i));
    };
    for(let i=0;i<4 && await count()<1;i++) await paint(i);
    assert.equal(await count(),1);
    await page.waitForTimeout(400);
    for(let i=4;i<8 && await count()<2;i++) await paint(i);
    assert.equal(await count(),2);
    await page.reload();
    await ready();
    await page.getByLabel("Mosaic colors").locator('button').nth(2).click();
    assert.equal(await count(),2);
    await page.getByText('2/7,500',{exact:false}).first().waitFor();
    for(let i=8;i<20 && await count()<6;i++) await paint(i);
    assert.equal(await count(),6);
    const replay=button('Watch coloring timelapse');
    await replay.focus();
    await replay.click();
    const modal=page.getByRole('dialog',{name:'Coloring timelapse'});
    await modal.waitFor();
    await page.keyboard.press('Escape');
    await modal.waitFor({state:'detached'});
    assert(await replay.evaluate(el=>el===document.activeElement));
    await page.setViewportSize({width:390,height:844});
    await button('Download PNG').waitFor();
    console.log(engine,'PASS immediate reload, six tile fills, timelapse Escape, focus and compact export');
    await page.setViewportSize({width:1500,height:1050});
    await page.goto(origin+'/');
    const puzzle = origin+'/#/mysteries/mystery-sample-panels';
    const setTotal = total => page.evaluate(total=>{
      const key='mosaic_meta_mystery-sample-panels';
      const order='mosaic_order_mystery-sample-panels';
      const saved=JSON.parse(localStorage.getItem(key));
      const missing=JSON.parse(localStorage.getItem(order))[0];
      if(total===7500) localStorage.setItem(order,JSON.stringify(Array.from({length:7500},(_,i)=>i).filter(i=>i!==missing)));
      localStorage.setItem(key,JSON.stringify({...saved,totalCount:total,filledCount:7499,completed:true,percent:100}));
    },total);
    await setTotal(7500);
    await page.goto(origin+'/#/mysteries');
    await page.getByText('99%',{exact:true}).first().waitFor();
    assert(!(await page.locator('body').innerText()).includes('Two Panels'));
    await setTotal(7499);
    await page.goto(puzzle);
    await page.getByText(/Saved cells need the original mosaic/).waitFor();
    assert.equal(await count(),7499);
    console.log(engine,'PASS one tile short, incompatible board refused without overwrite');
    await page.goto(origin+'/');
    for(const [filledCount,percent,shown] of [[1,0,1],[384,100,99]]) {
      await page.evaluate(meta=>localStorage.setItem('cbn_meta_sample-panels',JSON.stringify(meta)),
        {filledCount,percent,totalCount:385,updatedAt:5});
      await page.goto(origin+'/#/numbers');
      await button('In Progress').click();
      await page.getByText(shown+'% complete',{exact:true}).waitFor();
      await page.goto(origin+'/');
    }
    await page.evaluate(()=>localStorage.removeItem('cbn_meta_sample-panels'));
    console.log(engine,'PASS first and penultimate shape in progress');
    await page.goto(origin+'/#/numbers/sample-panels');
    const readyCbn = () => page.locator('[aria-label="Find next region"]:enabled').waitFor();
    await readyCbn();
    await page.mouse.click(550,500);
    await page.getByText('50%',{exact:false}).first().waitFor();
    await button('Masterpiece+').click();
    await page.waitForTimeout(600);
    await readyCbn();
    await page.mouse.click(950,500);
    await page.getByText('1/6',{exact:false}).first().waitFor();
    await button('Back to Color by Number gallery').click();
    await page.getByText('Resume Masterpiece+', {exact:true}).first().click();
    await readyCbn();
    assert(await button('Masterpiece+').evaluate(el=>el.className.includes('bg-[#1E4D3B]')));
    console.log(engine,'PASS Standard then Masterpiece+ resume');
    await page.goto(origin+'/');
    await page.getByText('Blank Sheet',{exact:true}).first().click();
    const choose = async name=>{
      await button('Brushes').click();
      await page.getByLabel('Search brushes').fill(name);
      await button('Choose '+name+' from preview').click();
    };
    for(const [width,height] of [[1500,1050],[820,1180]]){
      await page.setViewportSize({width,height});
      await choose('Tap-to-Fill Bucket');
      await button('Solid').click();
      await choose('Pen & Ink');
    }
    assert.deepEqual(errors,[]);
    console.log(engine,'PASS Fill to Brushes to Pen & Ink');
  } catch(e) {
    console.error(errors,(await page.locator('body').innerText()).slice(0,350));
    throw e;
  } finally {await browser.close()}
}
