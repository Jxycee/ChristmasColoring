import React from 'react';

// Small original linocut-style plates. The spine, foil, name and ribbon stay separate.
export function Plate({ kind }: { kind: number }) {
  const night = kind === 2;
  const sky = night ? '#242349' : kind === 1 ? '#7f3034' : '#184c45';
  const gold = '#ffcf80';
  return (
    <svg aria-hidden="true" viewBox="0 0 240 325" preserveAspectRatio="xMidYMid slice">
      <rect width="240" height="325" fill={sky} />
      {Array.from({ length: 60 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 137) % 237}
          cy={12 + ((i * i * 31) % 296)}
          r={i % 3 === 0 ? 1.25 : 0.68}
          fill={gold}
        />
      ))}
      {kind === 1 ? (
        <Garden />
      ) : (
        <>
          <circle cx="134" cy="177" r="47" fill={night ? '#ffdf98' : '#f3a451'} />
          {night && <circle cx="153" cy="159" r="44" fill={sky} />}
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              d={
                [
                  'M0 199L36 162L63 191L97 168L168 216L204 165L240 205V325H0',
                  'M0 211Q30 181 113 220T240 187V325H0',
                  'M0 247Q96 194 240 240V325H0',
                ][i]
              }
              fill={(night ? ['#745088', '#4e416e', '#28274f'] : ['#829d85', '#468376', '#1b574f'])[i]}
            />
          ))}
          {night ? (
            <>
              {Array.from({ length: 6 }, (_, i) => (
                <path
                  key={i}
                  d={`M${92 - i * 6} ${236 + i * 9}h${63 + i * 6}l-14 2h-30`}
                  fill={gold}
                  opacity=".75"
                />
              ))}
              <path d="M154 230h43l-8 7h-31z M175 225v-39l-17 39z M179 197v28h12z" fill="#fbe6ac" />
            </>
          ) : (
            <>
              <path d="M84 249V217L110 192L134 217V249" fill="#de8446" />
              <path d="M134 249v-32h46v32" fill="#a5422c" />
              <path d="M144 201v-20h10v22M77 220l33-35h45l33 35h-54l-24-26-26 26" fill="#1a3437" />
              <path
                d="M147 179q-12-9 0-19t0-19"
                stroke="#fce5ad"
                strokeWidth="3"
                opacity=".6"
                fill="none"
              />
              {[95, 115, 141, 161].map((x) => (
                <path key={x} d={`M${x} 225h9v13h-9z`} fill="#ffe694" />
              ))}
              <path d="M105 325Q166 286 114 274T110 245Q60 277 107 280T66 325" fill="#e1b873" />
            </>
          )}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
            <path
              key={i}
              transform={`translate(${i < 5 ? 12 + i * 16 : 240 - (i - 5) * 13} ${132 + ((i * 53) % 91)}) scale(${0.55 + ((i * 23) % 50) / 100})`}
              d="M0 0l-14 46 6-3-16 32 11-4-20 41 15-6-23 48h82l-22-48 14 6-19-41 10 4-16-32 7 3Z"
              fill={i % 2 ? '#102c31' : night ? '#151937' : '#113e3b'}
            />
          ))}
          <path d="M0 262Q80 265 103 325H0M240 261Q180 269 135 325H240" fill="#102729" />
        </>
      )}
      {[false, true].map((side) => (
        <g key={String(side)} transform={side ? 'translate(253 0) scale(-1 1)' : ''}>
          <path
            d="M37 113Q34 47 99 28 M37 199Q26 271 98 303"
            stroke={gold}
            fill="none"
            strokeWidth="1.5"
          />
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i}>
              <path
                transform={`translate(${37 + i * i} ${97 - 10 * i}) rotate(${-28 + i * 9})`}
                d="M0 0Q-10-6 -6-16Q3-10 0 0"
                fill={gold}
              />
              <path
                transform={`translate(${37 + i * i} ${230 + 10 * i}) rotate(${50 + i * 6})`}
                d="M0 0Q-10-6 -6-16Q3-10 0 0"
                fill={gold}
              />
            </g>
          ))}
        </g>
      ))}
      {[
        [126, 30],
        [77, 144],
        [192, 133],
        [53, 177],
        [127, 298],
      ].map(([x, y], i) => (
        <path
          key={i}
          transform={`translate(${x} ${y})`}
          d="M0-10L2-2 8 0 2 2 0 10-2 2-8 0-2-2Z"
          fill={gold}
        />
      ))}
    </svg>
  );
}
function Garden() {
  return (
    <>
      {Array.from({ length: 13 }, (_, i) => {
        const x = 42 + ((i * 71) % 176),
          y = 133 + ((i * 37) % 143);
        return (
          <g key={i}>
            <path d={`M128 325Q${x} 272 ${x} ${y}`} fill="none" stroke="#b1b66c" strokeWidth="3" />
            {[0, 1, 2, 3].map((j) => (
              <ellipse
                key={j}
                cx={x + (j % 2 ? 10 : -10)}
                cy={y + 26 + j * 13}
                rx="7"
                ry="17"
                transform={`rotate(${j % 2 ? 42 : -42} ${x + (j % 2 ? 10 : -10)} ${y + 26 + j * 13})`}
                fill={j % 2 ? '#708c63' : '#b2b678'}
              />
            ))}
            <g transform={`translate(${x} ${y}) scale(${i % 3 === 0 ? 0.63 : 1})`}>
              {Array.from({ length: 8 }, (_, k) => (
                <ellipse
                  key={k}
                  cy="-12"
                  rx="7.2"
                  ry="13"
                  transform={`rotate(${k * 45})`}
                  fill={['#efa04a', '#f7dca5', '#e06d52'][i % 3]}
                  stroke="#80322c"
                  strokeWidth=".65"
                />
              ))}
              <circle r="8" fill="#542e2d" />
              <circle r="5" stroke="#f9c656" fill="none" strokeWidth="2" strokeDasharray="2 2" />
            </g>
          </g>
        );
      })}
    </>
  );
}

export function Lamp() {
  return (
    <svg className="nook-lamp" aria-hidden="true" viewBox="0 0 170 300">
      <defs>
        <linearGradient id="brass">
          <stop stopColor="#67351b" />
          <stop offset=".39" stopColor="#f7c467" />
          <stop offset="1" stopColor="#713c20" />
        </linearGradient>
        <linearGradient id="shade" x2="0" y2="1">
          <stop stopColor="#d68a41" />
          <stop offset="1" stopColor="#ffed9b" />
        </linearGradient>
      </defs>
      <g fill="url(#brass)">
        <ellipse cx="85" cy="287" rx="54" ry="12" />
        <ellipse cx="85" cy="281" rx="39" ry="10" />
        <path d="M80 8h10v222q0 23 27 50H53q27-27 27-50Z" />
        <ellipse cx="85" cy="229" rx="13" ry="27" />
        <circle cx="85" cy="13" r="9" />
      </g>
      <path
        d="M44 28Q85 17 126 28L163 130Q85 155 7 130Z"
        fill="url(#shade)"
        stroke="#945324"
        strokeWidth="4"
      />
      {Array.from({ length: 14 }, (_, i) => (
        <path
          key={i}
          d={`M${45 + 6 * i} 28L${10 + 11.5 * i} ${131 + 12 * Math.sin(i * 0.24)}`}
          stroke="#9f5d23"
          strokeWidth="3"
          opacity=".37"
        />
      ))}
      <path d="M125 141v46" stroke="#d2a55c" strokeWidth="2" />
      <circle cx="125" cy="188" r="4" fill="#e4bc67" />
    </svg>
  );
}
