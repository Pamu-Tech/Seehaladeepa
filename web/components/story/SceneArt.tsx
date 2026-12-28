import type { Scene } from "@/domain/story/schema";

const night = "#0f1c18";
const deep = "#1b3029";
const mid = "#28463a";
const moss = "#3f6350";
const brass = "#c99b55";
const glow = "#f0d9a4";
const leaf = "#d9c08a";
const ink = "#2b2013";

function Leaves({ x, y, turn = 0, lion = false }: { x: number; y: number; turn?: number; lion?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${i * 5} ${i * 40})`}>
          <rect width="430" height="34" rx="5" fill={i % 2 ? "#cdb27a" : leaf} />
          {[8, 15, 22].map((l) => <path key={l} d={`M16 ${l + 2}H${lion && i === 1 ? 250 : 200 - ((l * i) % 17)}M236 ${l + 2}H${412 - ((l * 3 + i * 11) % 40)}`} stroke={ink} strokeWidth="1.8" strokeDasharray="7 3 3 3 11 4" opacity="0.7" />)}
          <circle cx="218" cy="17" r="4.5" fill={night} />
        </g>
      ))}
      <path d="M218 -8V160M218 160c14 22 40 8 58 30" stroke="#8c3b2a" strokeWidth="4" fill="none" />
    </g>
  );
}

/** A plain heraldic lion made of simple shapes. It copies no historical object. */
function Lion() {
  return (
    <g fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M44 92c2-26 24-38 60-36 22 1 38-2 50-12M44 92v34M60 96l-4 30M132 78l6 48M148 72l4 54" />
      <path d="M44 90C22 84 18 58 32 46c8-7 6-18-4-18" />
      <circle cx="166" cy="42" r="19" fill={brass} />
      <path d="M160 40h.1M172 40h.1M163 49c3 3 6 3 9 0" />
      <path d="M147 30l-8-7M156 21l-4-11M169 19l3-11M181 26l9-7M186 38l12-2" />
    </g>
  );
}

function Boat({ x, y, s, o = 1 }: { x: number; y: number; s: number; o?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
      <path d="M-70 0c20 26 120 26 144 -6l-12 0H-58z" fill="#1a120a" />
      <path d="M0 -4V-104" stroke="#1a120a" strokeWidth="5" />
      <path d="M4 -100C54 -84 58 -40 50 -14L4 -12z" fill={glow} />
      <path d="M-4 -92C-34 -70 -38 -36 -34 -14l30 2z" fill={leaf} />
    </g>
  );
}

function Art({ scene, island }: { scene: Scene; island: string }) {
  switch (scene) {
    case "archive":
      return (
        <>
          <rect width="800" height="600" fill={night} />
          {[70, 170, 270].map((y) => (
            <g key={y}>
              <path d={`M0 ${y + 62}H230M570 ${y + 62}H800`} stroke={moss} strokeWidth="5" />
              {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={14 + i * 43} y={y + 14 + ((i * y) % 13)} width="35" height={48 - ((i * y) % 13)} fill={i % 2 ? mid : deep} />)}
              {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={582 + i * 43} y={y + 10 + ((i * y) % 17)} width="35" height={52 - ((i * y) % 17)} fill={i % 2 ? deep : mid} />)}
            </g>
          ))}
          <circle cx="400" cy="235" r="205" fill={deep} />
          <path d={island} transform="translate(275 20) scale(1.25)" fill={mid} stroke={brass} strokeWidth="1.6" />
          <path d="M0 470H800V600H0z" fill="#33261a" />
          <path d="M0 470H800" stroke={brass} strokeWidth="2" />
          <Leaves x={180} y={418} turn={-3} />
        </>
      );
    case "cave":
      return (
        <>
          <rect width="800" height="600" fill="#9fb08a" />
          <path d="M0 0H800V330H0z" fill="#7c9670" />
          {[60, 170, 300, 430, 560, 690].map((x, i) => (
            <g key={x} fill={i % 2 ? moss : "#54785f"}>
              <rect x={x} y="60" width={12 + (i % 3) * 5} height="300" />
              <ellipse cx={x + 8} cy={90 + (i % 3) * 30} rx="86" ry="52" />
              <ellipse cx={x - 40} cy={150 + (i % 2) * 24} rx="54" ry="28" />
            </g>
          ))}
          <path d="M0 0H800V150C700 96 640 170 540 128 430 84 350 172 250 134 160 100 80 190 0 168z" fill="#221b14" />
          <path d="M0 0H90C110 200 60 330 96 430L0 440zM800 0H690c-26 170 40 290 6 430l104 10z" fill="#2b231a" />
          <path d="M0 416C160 392 300 424 440 404c130-18 250 16 360 2V600H0z" fill="#6b5232" />
          <path d="M0 480C180 462 330 494 500 474c110-12 210 6 300 0V600H0z" fill="#4b3923" />
          <path d="M0 540C200 524 420 556 800 534V600H0z" fill="#2e2418" />
          {[[150, 506], [236, 520], [340, 512], [470, 500], [560, 520], [660, 506], [296, 560], [520, 566], [700, 560]].map(([x, y], i) => <rect key={i} x={x} y={y} width="22" height="5" rx="2" fill="#e8dcc0" transform={`rotate(${i * 37} ${x} ${y})`} />)}
          <g transform="translate(410 398)">
            <path d="M-42 6L40 -8M-36 -8L42 8" stroke="#1d140c" strokeWidth="9" strokeLinecap="round" />
            <path d="M-24 -6C-34 -40 -8 -46 -8 -78 18 -56 30 -34 20 -6z" fill="#d9782d" />
            <path d="M-10 -6C-14 -26 2 -30 2 -48 14 -34 16 -18 10 -6z" fill={glow} />
          </g>
        </>
      );
    case "manuscript":
      return (
        <>
          <rect width="800" height="600" fill="#33261a" />
          {[90, 230, 360, 500].map((y) => <path key={y} d={`M0 ${y}C240 ${y - 14} 520 ${y + 16} 800 ${y - 4}`} stroke="#453422" strokeWidth="3" fill="none" />)}
          <path d="M62 96L744 70 760 520 78 548z" fill="#7d3527" />
          <path d="M78 110L730 86 744 506 92 532z" fill="#8f4030" />
          <g transform="translate(96 150) rotate(-2)">
            {[0, 1, 2, 3].map((i) => (
              <g key={i} transform={`translate(${(i % 2) * 8} ${i * 84})`}>
                <rect width="600" height="74" rx="8" fill={i % 2 ? "#cdb27a" : leaf} />
                {[16, 30, 44, 58].map((l) => <path key={l} d={`${i === 1 ? "" : `M24 ${l}H284`}M322 ${l}H${572 - ((l * 5 + i * 31) % 60)}`} stroke={ink} strokeWidth="2.4" strokeDasharray="10 4 4 4 16 5 6 4" opacity="0.72" />)}
                <circle cx="303" cy="37" r="7" fill="#33261a" />
              </g>
            ))}
            <g transform="translate(60 82) scale(0.56)"><Lion /></g>
          </g>
          <path d="M398 120V500c4 40 60 20 84 60" stroke={glow} strokeWidth="5" fill="none" />
        </>
      );
    case "voyage":
      return (
        <>
          <rect width="800" height="600" fill="#24413f" />
          <rect width="800" height="190" y="150" fill="#3a5f57" />
          <circle cx="600" cy="250" r="66" fill={glow} />
          <path d="M0 120C140 84 240 150 380 112S640 70 800 124V70H0z" fill="#1d3533" />
          <path d="M0 330C130 312 260 346 400 328s270 12 400-4V600H0z" fill="#183430" />
          <Boat x={640} y={352} s={0.45} o={0.85} />
          <Boat x={170} y={372} s={0.65} o={0.95} />
          <path d="M0 408C150 384 270 428 420 404s260 20 380 0V600H0z" fill="#12292a" />
          <Boat x={410} y={446} s={1.25} />
          <path d="M0 470C160 446 300 498 460 468s230 14 340 2V600H0z" fill="#0c1f20" />
          {[[60, 500], [230, 530], [420, 516], [620, 536], [300, 572], [520, 580]].map(([x, y]) => <path key={x} d={`M${x} ${y}q22 -12 44 0t44 0`} stroke="#5f8a80" strokeWidth="3" fill="none" strokeLinecap="round" />)}
        </>
      );
    case "pond":
      return (
        <>
          <rect width="800" height="600" fill="#2c4a4a" />
          <rect y="180" width="800" height="150" fill="#8a7450" opacity="0.45" />
          <path d="M0 300C120 250 220 290 330 262s260-20 470 34V420H0z" fill="#1f3a33" />
          <path d="M0 370C240 340 520 392 800 356V600H0z" fill={night} />
          <ellipse cx="350" cy="480" rx="300" ry="74" fill="#5c7a70" />
          <ellipse cx="350" cy="476" rx="286" ry="64" fill="#7d9a88" />
          <path d="M170 470h120M250 492h170M400 462h110" stroke="#c9d6bd" strokeWidth="3" strokeLinecap="round" />
          <path d="M620 430C600 330 640 270 606 170l52-6c-8 60 22 100 14 160 26-40 20-80 60-110l18 20c-44 40-48 110-52 200z" fill="#16110b" />
          {[[520, 120, 130, 66], [650, 80, 160, 80], [760, 150, 110, 70], [600, 170, 90, 40]].map(([x, y, a, b]) => <ellipse key={x} cx={x} cy={y} rx={a} ry={b} fill="#152923" />)}
          {[540, 570, 726, 756].map((x, i) => <path key={x} d={`M${x} 170C${x + 6} 240 ${x - 8} 300 ${x + 2} ${360 + i * 12}`} stroke="#152923" strokeWidth="4" fill="none" />)}
          <path d="M420 566c10-34 70-44 120-34 44 8 60 26 56 40z" fill="#4a463b" />
          <g transform="translate(500 516) rotate(24)">
            <path d="M0 -58V48" stroke={brass} strokeWidth="6" strokeLinecap="round" />
            <ellipse cy="-8" rx="15" ry="28" fill={glow} />
            <path d="M-14 -16h28M-15 -6h30M-14 4h28" stroke={brass} strokeWidth="1.6" />
            <circle cy="30" r="9" fill="#8f4030" />
          </g>
          <path d="M514 494C450 470 420 540 360 520S230 560 150 540" stroke={glow} strokeWidth="2.6" fill="none" />
        </>
      );
    case "desk":
      return (
        <>
          <rect width="800" height="600" fill={night} />
          <path d="M520 90L250 600H800V520z" fill={glow} opacity="0.13" />
          <path d="M0 400H800V600H0z" fill="#3a2a1b" />
          <g transform="translate(120 190) rotate(-4)">
            <path d="M-20 -26H150l20 26H480V330H-20z" fill="#b08a4c" />
            <rect width="450" height="300" fill="#efe5cc" />
            <rect x="28" y="30" width="180" height="180" fill="none" stroke={ink} strokeWidth="3" strokeDasharray="10 8" />
            <path d="M92 94l52 52M144 94l-52 52" stroke="#8f4030" strokeWidth="5" strokeLinecap="round" />
            {[44, 70, 96, 122, 148, 200, 240, 266].map((l) => <path key={l} d={l > 220 ? `M28 ${l}H${400 - (l % 50)}` : `M240 ${l}H${420 - ((l * 7) % 70)}`} stroke={ink} strokeWidth="4" opacity="0.38" />)}
          </g>
          <path d="M690 520V260L560 130" stroke={brass} strokeWidth="10" fill="none" strokeLinejoin="round" />
          <path d="M500 150l70-62 36 40-60 66z" fill={mid} stroke={brass} strokeWidth="3" />
          <ellipse cx="690" cy="524" rx="72" ry="16" fill={mid} />
          <g transform="translate(610 440)" fill="none"><circle r="38" stroke={brass} strokeWidth="8" fill="#ffffff" fillOpacity="0.14" /><path d="M28 28l46 46" stroke={brass} strokeWidth="13" strokeLinecap="round" /></g>
        </>
      );
    case "coast":
      return (
        <>
          <rect width="800" height="600" fill="#8fa79a" />
          <rect y="150" width="800" height="180" fill="#e3c48a" />
          <circle cx="250" cy="300" r="54" fill="#f7ecca" />
          <path d="M0 300C110 250 190 276 280 262s150-70 260-30 170 20 260-14V360H0z" fill="#5d7f70" />
          <path d="M0 336C200 312 380 350 800 318V600H0z" fill="#33594f" />
          <path d="M0 400C220 372 420 414 620 388c80-10 130-4 180-12V600H0z" fill="#6f9184" />
          <path d="M0 470C180 440 330 500 520 470s200-40 280-34V600H0z" fill="#d8c08c" />
          <path d="M0 540C220 516 420 566 800 520V600H0z" fill="#b89a62" />
          <path d="M688 536C700 440 672 380 706 290" stroke="#2b2013" strokeWidth="13" fill="none" />
          {[-150, -115, -70, -25, 15, 45].map((a) => <path key={a} d="M0 0C40 -26 90 -20 124 14 84 -2 40 2 0 0z" fill={mid} transform={`translate(706 290) rotate(${a})`} />)}
        </>
      );
  }
}

export function SceneArt({ scene, alt, island }: { scene: Scene; alt: string; island: string }) {
  return (
    <svg className="scene-art" viewBox="0 0 800 600" role="img" aria-label={alt} lang="en" preserveAspectRatio="xMidYMid slice">
      <Art scene={scene} island={island} />
    </svg>
  );
}
