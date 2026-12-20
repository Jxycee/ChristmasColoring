import React from 'react';

export type Guide = {visible: boolean; horizon: number; snap: 'off' | 'left' | 'right' | 'vertical'};
type Point = {x: number; y: number};

function vanishingX(side: 'left' | 'right', width: number) {
  return side === 'left' ? -width * 0.65 : width * 1.65;
}

export function projectPoint(point: Point, start: Point, guide: Guide, width: number, height: number) {
  if (!guide.visible || guide.snap === 'off') return point;
  if (guide.snap === 'vertical') return {x:start.x, y:point.y};
  const dx = vanishingX(guide.snap, width) - start.x;
  const dy = height * guide.horizon / 100 - start.y;
  const t = ((point.x-start.x)*dx + (point.y-start.y)*dy) / (dx*dx + dy*dy);
  return {x:start.x+t*dx, y:start.y+t*dy};
}

export function PerspectiveGrid({guide, width, height}: {guide:Guide; width:number; height:number}) {
  const horizon = height * guide.horizon / 100;
  return <svg aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none"
    viewBox={'0 0 '+width+' '+height} fill="none" strokeWidth="1.6">
    {(['left','right'] as const).map(side => <g key={side} stroke={side === 'left' ? '#00738F' : '#BD4A19'}
      opacity={guide.snap === side ? .75 : .35}>
      {Array.from({length:25}, (_,i) => <line key={i} x1={vanishingX(side,width)} y1={horizon}
        x2={side === 'left' ? width : 0} y2={horizon + (i-12)*height/5} />)}
    </g>)}
    <path d={'M0 '+horizon+' H'+width} stroke="#BD4A19" strokeDasharray="8 5" strokeWidth="3"/>
  </svg>;
}

export function GuideControls({guide, change}: {guide:Guide; change:(g:Guide)=>void}) {
  return <div className="space-y-2 text-xs">
    <label className="flex justify-between items-center min-h-10">Perspective guides
      <input className="w-4 h-4" type="checkbox" checked={guide.visible}
        onChange={e=>change({...guide,visible:e.target.checked,snap:'off'})}/>
    </label>
    {guide.visible && <>
      <label className="flex justify-between items-center">Horizon {guide.horizon}%
        <input type="range" min="10" max="90" value={guide.horizon}
          onChange={e=>change({...guide,horizon:Number(e.target.value)})}/>
      </label>
      <label className="flex justify-between items-center">Snap strokes
        <select className="rounded border p-2 dark:bg-[#1B1A18]" value={guide.snap}
          onChange={e=>change({...guide,snap:e.target.value as Guide['snap']})}>
          <option value="off">Off</option><option value="left">Left (blue)</option>
          <option value="right">Right (orange)</option><option value="vertical">Vertical</option>
        </select>
      </label>
      <p>Guides stay off the finished picture. Turn snapping off to draw freely.</p>
    </>}
  </div>;
}
