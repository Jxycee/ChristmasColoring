import { edition } from '../data/edition';
import React from 'react';
import { Plate } from './NookArt';

const cream = '#fff2cf',
  red = '#e45743',
  gold = '#ffc359',
  green = '#21786b',
  ink = '#342333';
function animal(title: string) {
  const dog = title === 'dog',
    cat = title === 'cat',
    bunny = title === 'rabbit';
  const fur = dog ? '#a95638' : cat ? '#eaa454' : bunny ? '#efe2ca' : '#e7af73';
  return (
    <g>
      {[-1, 1].map((side) => (
        <g key={side} transform={'scale(' + side + ' 1)'}>
          {cat ? (
            <path d="M15 -35L48 -67L53 -4Z" fill={fur} />
          ) : (
            <ellipse cx="32" cy={bunny ? -46 : -30} rx="17" ry={bunny ? 32 : 18} fill={fur} />
          )}
          <ellipse cx="32" cy={bunny ? -46 : -30} rx="9" ry={bunny ? 24 : 10} fill="#f08b7d" />
        </g>
      ))}
      <ellipse cy="6" rx="55" ry="47" fill={fur} />
      <path fill={cream} d="M-43 27Q-44 4 -17 6Q0 -6 17 6Q44 4 43 27Q0 73 -43 27" />
      {[-1, 1].map((side) => (
        <g key={side} transform={'scale(' + side + ' 1)'}>
          {dog && <path d="M35 -29Q62 -47 73 16Q74 55 51 34L35 -10" fill="#72362e" />}
          <circle cx="22" cy="-6" r="5" fill={ink} />
          <circle cx="23" cy="-7" r="2" fill="white" stroke="none" />
          <path d="M0 16Q6 29 14 18" fill="none" />
          {cat && <path d="M31 8L62 3M31 16L61 21M8 -39L6 -26" />}
        </g>
      ))}
      <path d="M-8 9Q0 4 8 9Q0 25 -8 9" fill={ink} />
      <path d="M-38 39Q0 55 38 39L39 54Q0 70 -39 54Z" fill={red} />
    </g>
  );
}

function motif(title: string) {
  switch (title) {
    case 'hamster':
    case 'cat':
    case 'rabbit':
    case 'dog':
      return animal(title);
    case 'snowman':
      return (
        <>
          <circle r="47" cy="31" fill={cream} />
          <circle cy="-17" r="37" fill={cream} />
          <path d="M-29 6Q0 19 29 6L37 19L21 22L32 52H15L5 25Q-20 24 -36 19Z" fill={red} />
          <path d="M-34 -34Q-34 -79 21 -67L48 -46L28 -49L33 -33Z" fill={red} />
          <circle cx="47" cy="-46" r="10" fill={cream} />
          <rect x="-40" y="-43" width="79" height="14" rx="7" fill={cream} />
          <path d="M-4 -11L24 -6L-4 -2Z" fill="#f89027" />
          <path d="M-12 -1Q0 10 12 -1" fill="none" />
          <path d="M-13 -18h1M12 -18h1M-5 36h1M-5 51h1" strokeWidth="7" />
        </>
      );
    case 'tree':
      return (
        <>
          <path d="M-10 63V24H10V63" fill="#8d4430" />
          <path d="M0 -63L-37 -14H-23L-52 19H-32L-64 51H64L32 19H52L23 -14H37Z" fill={green} />
          <path d="M-22 -24Q0 -2 27 -23M-35 3Q0 23 36 3M-43 33Q0 48 43 33" stroke={gold} fill="none" />
          <path
            d="M0 -79L6 -66L21 -65L10 -54L13 -40L0 -48L-13 -40L-10 -54L-21 -65L-6 -66Z"
            fill={gold}
          />
          {[-28, -10, 14, 34].map((x, i) => (
            <circle key={x} cx={x} cy={[18, -4, 28, 41][i]} r="7" fill={red} />
          ))}
        </>
      );
    case 'cookie':
      return (
        <>
          <path
            d="M-24 -18A33 33 0 1 1 24 -18L53 -24Q78 -14 62 5L29 12L45 42Q42 71 19 61L0 37L-19 61Q-42 71 -45 42L-29 12L-62 5Q-78 -14 -53 -24Z"
            fill="#d9853d"
          />
          <path
            d="M-12 -32Q0 -20 12 -32M-47 -18L-42 3M47 -18L42 3M-33 30L-16 43M33 30L16 43"
            stroke={cream}
            fill="none"
            strokeWidth="6"
          />
          <path d="M-11 -44h1M11 -44h1" strokeWidth="7" />
          <circle r="7" fill={red} />
          <circle cy="21" r="7" fill={green} />
        </>
      );
    case 'hearts':
      return (
        <>
          {[-1, 1].map((side) => (
            <g key={side} transform={'scale(' + side + ' 1) translate(29 0) rotate(15)'}>
              <path
                d="M0 44C-95 -11 -27 -59 0 -25C32 -65 85 -7 0 44Z"
                fill={side === 1 ? red : '#ffad91'}
              />
            </g>
          ))}
        </>
      );
    case 'pumpkin':
    case 'jack-o-lantern':
      return (
        <>
          <path d="M-8 -24Q0 -56 18 -58L24 -47Q7 -43 9 -21" fill={green} />
          {[-31, 31, 0].map((x) => (
            <ellipse key={x} cx={x} cy="11" rx="34" ry="45" fill={x ? '#e97129' : '#ff9e2f'} />
          ))}
          {title === 'jack-o-lantern' && (
            <path
              d="M-36 4L-24 -12L-14 6ZM36 4L24 -12L14 6ZM-38 17L-17 23V31H-6V25L37 17Q4 66 -38 17"
              fill={ink}
            />
          )}
        </>
      );
    case 'house':
      return (
        <>
          <path d="M-52 -9V52H52V-9L0 -54Z" fill={cream} />
          <path d="M-67 -10L0 -65L67 -10L57 1L0 -46L-57 1Z" fill={red} />
          <path d="M-13 52V10H13V52" fill={green} />
          <circle cy="-17" r="11" fill={gold} />
          <path d="M-42 8h17v22h-17ZM42 8h-17v22h17Z" fill={gold} />
        </>
      );
    case 'flowers':
      return (
        <>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <ellipse key={a} transform={'rotate(' + a + ')'} cy="-36" rx="17" ry="29" fill={cream} />
          ))}
          <circle r="24" fill={gold} />
        </>
      );
    default:
      return null;
  }
}

// A bound-in illustration stays behind any custom jacket, even offline.
export function CategoryPlate({ title, kind }: { title: string; kind: number }) {
  const art = motif(edition.covers?.[title] ?? '');
  if (!art) return <Plate kind={kind} />;
  return (
    <svg aria-hidden="true" viewBox="0 0 240 325" preserveAspectRatio="xMidYMid slice">
      <rect width="240" height="325" fill="var(--cloth)" />
      <circle
        cx="126"
        cy="191"
        r="86"
        fill={['#84bbac', '#f6c784', '#9183b3'][kind]}
        stroke={gold}
        strokeWidth="3"
      />
      <path
        d="M39 200Q77 156 120 207Q156 153 212 191Q214 264 126 278Q53 269 39 200"
        fill="#fff1ce"
        opacity=".58"
      />
      {Array.from({ length: 34 }, (_, i) => (
        <circle
          key={i}
          cx={34 + ((i * 71) % 185)}
          cy={107 + ((i * i * 13) % 140)}
          r={i % 2 ? 2 : 3}
          fill={cream}
        />
      ))}
      <g
        transform="translate(126 195)"
        stroke={ink}
        strokeWidth="3.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {art}
      </g>
      <path d="M49 36H203M66 41H186" stroke={gold} strokeWidth="2" />
    </svg>
  );
}
