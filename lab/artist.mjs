import {h} from './browser.mjs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const mom = process.argv.includes('--mom');
const origin = 'http://127.0.0.1:' + (mom ? 4243 : 4214);
const root = mom ? resolve(process.env.MOM_CHECK,'dist') : resolve('.scratch-qa/edition');
for(const engine of ['chromium','webkit']){
  const browser = await h[engine].launch();
  const page = await browser.newPage({viewport:{width:820,height:1180},hasTouch:true,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.setDefaultTimeout(5000);
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin!==origin) return r.abort();
    return r.fulfill({path:resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname))});
  });
  const button = name=>page.getByRole('button',{name,exact:true}).first();
  const input = async (name,value)=>{
    const field=page.getByLabel(name,{exact:true});
    await field.fill(value);
    await field.press('Enter');
  };
  const surface=page.locator('canvas.studio-canvas-surface');
  async function stroke(){
    const r=await surface.boundingBox();
    await page.mouse.move(r.x+r.width*.25,r.y+r.height*.25);
    await page.mouse.down();
    await page.mouse.move(r.x+r.width*.75,r.y+r.height*.75,{steps:15});
    await page.mouse.up();
  }
  try {
    await page.goto(origin);
    await page.getByText('Blank Sheet',{exact:true}).first().tap();
    await surface.waitFor();
    await input('Hex color','f00');
    assert.equal(await page.getByLabel('Hex color',{exact:true}).inputValue(),'#FF0000');
    await input('Hex color','oops');
    assert.equal(await page.getByLabel('Hex color',{exact:true}).inputValue(),'#FF0000');
    await button('Toggle color palettes').tap();
    await button('Pin color').tap();
    await button('Use pinned #FF0000').waitFor();
    await page.getByLabel('Perspective guides').check();
    await page.getByLabel('Snap strokes').selectOption('vertical');
    await button('Hide palettes').tap();
    await stroke();
    const extent = await surface.evaluate(c=>{
      const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let l=c.width,r=0,t=c.height,b=0;
      for(let i=0;i<data.length;i+=4) if(data[i+3]){
        const x=i/4%c.width,y=Math.floor(i/4/c.width);
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
      }
      return [r-l,b-t];
    });
    assert(extent[0]<120 && extent[1]>400,JSON.stringify(extent));
    await page.keyboard.press('Control+z');
    await button('Brushes').tap();
    await page.getByLabel('Search brushes').fill('Tap-to-Fill Bucket');
    await button('Choose Tap-to-Fill Bucket from preview').tap();
    await button('Fade (Drag)').tap();
    await input('Hex color','FF0000');
    await input('Fade end hex','0000FF');
    await stroke();
    const colors = await surface.evaluate(c=>[.1,.9].map(v=>Array.from(c.getContext('2d').getImageData(c.width*v,c.height*v,1,1).data)));
    assert(colors[0][0]>240 && colors[1][2]>240,JSON.stringify(colors));
    await button('Auto').tap();
    assert.notEqual(await page.getByLabel('Fade end hex').inputValue(),'#0000FF');
    for(const [width,height] of [[390,844],[1180,820],[820,1180]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(250);
      if (width===390) {
        const picker=page.getByLabel('Fill effect');
        await picker.selectOption('solid');
        await picker.selectOption('fade');
        assert(await picker.isVisible());
      }
      const r=await surface.boundingBox();
      assert(r.height>120 && r.y>=0 && r.y+r.height<=height,JSON.stringify(r));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(engine==='chromium')await page.screenshot({path:'.scratch-qa/color-'+width+'.png'});
    }
    await page.goBack();
    await page.getByText('The Coloring Bookshop').waitFor();
    await page.reload();
    await page.getByText('Blank Sheet',{exact:true}).first().tap();
    await button('Toggle color palettes').tap();
    await button('Use pinned #FF0000').tap();
    await button('Unpin color').tap();
    assert.deepEqual(errors,[]);
    console.log(engine,mom?'Mom':'synthetic','PASS hex, pins, vertical snap, Fade pixels, layout');
  } catch(e) {
    console.log((await page.locator('body').innerText()).slice(0,420),errors);
    throw e;
  } finally {await browser.close()}
}
