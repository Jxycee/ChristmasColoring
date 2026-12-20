import {build} from 'esbuild';
import {h} from './browser.mjs';

// Measure layer storage independently of live drawings or accounts. The byte counts below
// exclude browser/GPU copies, the line-art canvas, FX, previews and undo history.
const bundle = await build({
  stdin:{contents:"export {decode,encode} from 'fast-png';export * from './src/lib/paintHistory';export * from './src/lib/historyStack'",resolveDir:process.cwd()},
  bundle:true,write:false,globalName:'paint',
});
for (const engine of ['chromium','webkit']) {
  const browser = await h[engine].launch();
  try {
    const page=await browser.newPage({serviceWorkers:'block'});
    await page.route('**/*',r=>r.abort());
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    for (const width of [900,1800]) {
      console.log(engine, await page.evaluate(async width=>{
        const height=width*4/3;
        const check=(v,msg)=>{if(!v)throw Error(msg)};
        function surface() {
          const canvas=document.createElement('canvas');
          canvas.width=width;
          canvas.height=height;
          return canvas.getContext('2d',{willReadFrequently:true});
        }
        const base=surface(), marks=surface(), view=surface();
        const sky=base.createLinearGradient(0,0,0,height);
        sky.addColorStop(0,'#182745');
        sky.addColorStop(1,'#ffeeaa');
        base.fillStyle=sky;
        base.fillRect(0,0,width,height);
        const before=base.canvas.toDataURL();
        let history=paint.createEmptyHistoryStack();
        const remember=()=>{
          const prev=history.entries[history.index];
          history=paint.pushToHistoryStack(history,{base:prev?.base??paint.capturePaint(base), marks:paint.capturePaint(marks,prev?.marks)});
        };
        function composite(opacity){
          view.globalAlpha=1;
          view.drawImage(base.canvas,0,0);
          view.globalAlpha=opacity;
          view.drawImage(marks.canvas,0,0);
          return view.canvas.toDataURL();
        }
        remember();
        let seed=101;
        const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        // Dense synthetic translucent stippling stresses lossless layer compression.
        for(let i=0;i<18000;i++){
          marks.fillStyle=i%2?'#f8eddd88':'#153829bb';
          marks.beginPath();
          marks.arc(rand()*width,rand()*height,(1+rand()*4)*width/900,0,Math.PI*2);
          marks.fill();
        }
        remember();
        const layered=composite(1), muted=composite(.35);
        check(layered!==muted && composite(0)===before,'visibility or opacity');
        history=paint.stepUndoInStack(history);
        paint.restoreFrame(marks,history.entries[history.index].marks);
        check(composite(1)===before,'undo polluted base');
        history=paint.stepRedoInStack(history);
        paint.restoreFrame(marks,history.entries[history.index].marks);
        check(composite(1)===layered && base.canvas.toDataURL()===before,'redo');
        const file=JSON.stringify({version:1,width,height,layers:[{name:'Sky',png:before},{name:'Stipple',png:marks.canvas.toDataURL()}]});
        const decoded=JSON.parse(file);
        for (const [i,ctx] of [base,marks].entries()){
          const raw=Uint8Array.from(atob(decoded.layers[i].png.split(',')[1]),c=>c.charCodeAt(0));
          const png=paint.decode(raw,{checkCrc:true});
          ctx.clearRect(0,0,width,height);
          ctx.putImageData(new ImageData(new Uint8ClampedArray(png.data),width,height),0,0);
        }
        check(composite(1)===layered && composite(0)===before,'reload');
        for(const ctx of [base,marks,view])ctx.canvas.width=0;
        return {width,height,threeSurfaceMiB:(width*height*12/1048576).toFixed(1),layerFileBytes:file.length,mergedPNGChars:layered.length};
      },width));
    }
  } finally {await browser.close()}
}
