import { memo } from 'react';
import '@/styles/scenery.css';

function Sea() {
  return (
    <svg className="sky-sea" viewBox="0 0 1600 245" preserveAspectRatio="none" fill="none">
      <path fill="var(--water)" d="M0 0H1600V245H0Z"/>
      <path fill="var(--water-glint)" d="M0 0H1600V5H0ZM0 12H210L92 16 246 22 352 25 85 27 30 25 0 26ZM1180 17l215-6 205 2v12l-50-1-118 4 62-8ZM494 20l196-4 88 3-89 3ZM152 66l132-8 72 4 113-1-42 4-175 5ZM1191 68l33-6 124 1 64-2 102 7-184 4ZM0 108l31 3 80-5 123 2-39 4 68 3-88 5-175-1ZM263 149l165-8 124 7-37 3-120-2-79 6ZM1127 129l102-10 168 4 41 5-104 3-41-5-59 4ZM1210 203l113-8 58 3 117 1-68 6-151 4ZM429 211l-119 2-88-4 40-4 64 3 41-2Z"/>
      <path fill="var(--water-deep)" d="M0 34l174 2-59 3 151 3-87 2-75-1-24 3-80 1ZM0 77l113-5 67 7-94 1 111 6-142 3-55-2ZM285 97l46-6 96 1-33 7ZM1050 65l76-4 94-1-35 4-65 3ZM1388 42l98-6 95 3 19-1v8l-67 1-25-4ZM1130 95l245-7 93 8 132-4v11l-173-4-115 4-66-7ZM0 151l110-6 107 5 94-1-24 6-193 3-94 8ZM1086 160l153-4 57 7-171 3ZM1465 179l58-6 77 1v16l-79-2ZM0 237l61-4 226 8-182 4H0ZM510 235l62-5 101 5-141 4ZM988 229l137-8 82 6-113 1-51 6Z"/>
      <path d="M0 50h114m40-1h204m50 2h68m756-6h118m35 13h215M80 100h70m166 15h177m544-8h101m54 7h170m-926 62h125m484 0h64m-958 35h104m939 4h90m231-24h155" stroke="var(--cloud-rim)" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );
}

const lights = [
  [8, 28, 18], [18, 18, 12], [25, 32, 25], [28, 13, 9], [34, 25, 11],
  [65, 17, 8], [71, 29, 21], [74, 14, 13], [86, 24, 26], [91, 21, 10],
  [4, 66, 13], [11, 73, 24], [22, 84, 19], [30, 90, 12], [38, 81, 9],
  [71, 85, 18], [79, 90, 12], [88, 76, 23], [96, 67, 14],
];

export const CelestialSky = memo(function CelestialSky() {
  return (
    <div className="sky-scene" aria-hidden>
      <div className="sky-art">
        <svg className="sky-streaks" viewBox="0 0 1600 940" preserveAspectRatio="none" fill="currentColor">
          <path d="M86 235 346 80 89 236ZM323 252 572 90 326 252ZM1010 257 1337 62 1013 257ZM1287 179 1487 56 1290 179Z"/>
          <path opacity=".65" d="M-50 343 229 157-48 343ZM1177 297 1444 130 1179 297ZM351 252 508 156 353 252Z"/>
        </svg>
        <svg className="distant-stars" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMin slice" fill="none" stroke="currentColor" strokeLinecap="round">
          <path strokeWidth="1.8" d="M35 122h.1M77 164h.1m46-59h.1m38-22h.1m4 64h.1m71-23h.1m7 62h.1m22-29h.1m15 77h.1m43-30h.1m18-81h.1m72-53h.1m32 114h.1m42-24h.1m212 9h.1m23-102h.1m85 56h.1m62 65h.1m59-25h.1m41-83h.1m33 38h.1m97-16h.1m45 90h.1m40-75h.1"/>
          <path strokeWidth="3" d="M109 158h.1m65 25h.1m44-72h.1m24 24h.1m57-3h.1M837 105h.1m60 47h.1m28-33h.1m74 36h.1m39-77h.1m57 32h.1"/>
          <path opacity=".2" d="m109 158 65 25 44-72 24 24 57-3M837 105l60 47 28-33 74 36 39-77 57 32"/>
        </svg>
        <div className="cloud-bank west"/>
        <div className="cloud-bank east"/>
        <Sea/>
        {lights.map(([x, y, size], index) => (
          <svg key={`${x}-${y}`} className="sky-light" viewBox="0 0 20 20" fill="currentColor"
            style={{ left: x + '%', top: y + '%', width: size, animationDelay: -index * 1.139 + 's' }}>
            <path d="M10 0Q11 9 18 10Q11 11 10 20Q9 11 2 10Q9 9 10 0Z"/>
          </svg>
        ))}
      </div>
    </div>
  );
});
