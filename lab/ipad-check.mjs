import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';

export async function ipadCheck(browser,origin){
 const ctx=await browser.newContext({viewport:{width:820,height:1180},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const errors=[];
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(30000);
 try{
 const scenes=await build({entryPoints:['lab/p4-scenes.js'],write:false,bundle:true,globalName:'Synthetic'});
 await page.addScriptTag({content:scenes.outputFiles[0].text});
 const inputs=await page.evaluate(()=>[0,1,2,3].map(i=>Synthetic.scene(i).c.canvas.toDataURL()));
 const samples='.scratch-qa/ipad-samples';
 mkdirSync(samples,{recursive:true});
 const paths=inputs.map((url,i)=>{
 const path=samples+'/'+['Portrait','Bear','Flower','House'][i]+'.png';
 writeFileSync(path,Buffer.from(url.split(',')[1],'base64'));
 return path;
 });
 const button=name=>page.getByRole('button',{name,exact:true}).first();
 for(const [index,preset] of ['Portraits','Pets & Fur'].entries()){
 await page.goto(origin);
 await button('Custom Art').tap();
 await page.getByText('Bold Cartoony',{exact:true}).tap();
 await button(preset).tap();
 await page.locator('input[type=file]').first().setInputFiles(paths[index]);
 const start=button('Start Coloring Page');
 await page.waitForFunction(()=>document.querySelector('img[alt="Prepared coloring page preview"]')?.naturalWidth===1200);
 const preview=page.getByAltText('Prepared coloring page preview');
 assert.equal(await preview.evaluate(img=>img.naturalHeight),1600);
 const original=await preview.getAttribute('src');
 await button('Original').tap();
 assert.equal(await page.getByAltText('Original uploaded image').getAttribute('src'),inputs[index]);
 await button('Line Art').tap();
 assert.equal(await preview.getAttribute('src'),original);
 for(const [width,height] of [[768,1024],[820,1180],[1024,768],[1180,820]]){
 await page.setViewportSize({width,height});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
 if(overflow>1) console.log(await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth).slice(0,7).map(el=>[el.tagName,el.className.toString().slice(0,40),el.getBoundingClientRect().right])));
 assert(overflow<=1,'horizontal overflow '+overflow+' at '+width);
 }
 await start.tap();
 await page.locator('canvas.studio-canvas-surface').waitFor();
 console.log('PASS touch upload, 1200x1600, source preserved, rotation and studio',preset);
 await page.setViewportSize({width:820,height:1180});
 }
 assert.deepEqual(errors,[]);
 }catch(e){console.error((await page.locator('body').innerText()).slice(0,470));throw e}
 finally{await ctx.close()}
}
