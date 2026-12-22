/** The second line-up. Same rules as the first (see members.tsx). */

import { INK, line, Shine, thin, type Member } from "./ink";

export const NEWCOMERS: readonly Member[] = [
  {
    name: "Red Herring",
    what: "fish in a trilby",
    color: "#7ee8d0",
    face: { x: 100, y: 100, s: 1 },
    arms: { y: 130, l: 56, r: 144 },
    legs: { y: 178, l: 84, r: 116 },
    shoes: "#3b2a63",
    limb: "#ff5b57",
    crop: { x: 100, y: 88, w: 142 },
    crown: { x: 100, y: 30 },
    body: (
      <>
        <path d="M146 92c20-10 34-4 40 8-8 4-10 10-8 18-12 4-24 2-32-4z" fill="#d92f4b" {...line} />
        <path d="M100 46c32 0 50 28 50 62 0 32-14 52-30 64l22 26c-14 6-30 2-42-10-12 12-28 16-42 10l22-26c-16-12-30-32-30-64 0-34 18-62 50-62z" fill="#ff5b57" {...line} />
        <path d="M134 60c10 12 16 28 16 48 0 32-14 52-30 64l22 26c-10 4-20 4-30-1 0-10-2-18-6-24 28-26 38-72 28-113z" fill="#b81f45" opacity=".42" />
        <path d="M100 150c-14 0-24 6-30 14 8 8 16 13 22 16h16c6-3 14-8 22-16-6-8-16-14-30-14z" fill="#ffc9b8" />
        <path d="M80 142q8 9 16 0q8 9 16 0q8 9 16 0" {...thin} stroke="#b81f45" />
        <path d="M66 82c-6 12-6 26-1 38" {...thin} stroke="#b81f45" />
        <path d="M66 58c2-26 14-38 34-38s32 12 34 38z" fill="#5a4a86" {...line} />
        <path d="M65 54c20 8 50 8 70 0l1 10c-22 8-50 8-72 0z" fill="#ffcc3d" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        <path d="M44 62c18 10 94 10 112 0 8 8-14 18-56 18s-64-10-56-18z" fill="#5a4a86" {...line} />
        <path d="M92 22c4 6 12 6 16 0" {...thin} />
      </>
    ),
  },
  {
    name: "Cat Burglar",
    what: "cat in a mask",
    color: "#ffd45c",
    face: { x: 100, y: 88, s: 1.02 },
    arms: { y: 138, l: 58, r: 142 },
    legs: { y: 184, l: 84, r: 116 },
    shoes: "#22143f",
    limb: "#a79fd0",
    crop: { x: 100, y: 82, w: 136 },
    crown: { x: 100, y: 42 },
    body: (
      <>
        <path d="M140 172c34 6 46-14 40-34-4-14-18-14-18-2" fill="none" stroke={INK} strokeWidth="19" strokeLinecap="round" />
        <path d="M140 172c34 6 46-14 40-34-4-14-18-14-18-2" fill="none" stroke="#a79fd0" strokeWidth="9" strokeLinecap="round" />
        <path d="M66 116h68c10 16 14 34 12 52-2 16-18 24-46 24s-44-8-46-24c-2-18 2-36 12-52z" fill="#fff" {...line} />
        <path d="M58 134c26 8 58 8 84 0l3 14c-28 8-62 8-90 0zM54 162c30 9 62 9 92 0-1 10-6 16-14 20-22 6-42 6-64 0-8-4-13-10-14-20z" fill="#3b2a63" />
        <path d="M66 116h68c10 16 14 34 12 52-2 16-18 24-46 24s-44-8-46-24c-2-18 2-36 12-52z" fill="none" {...line} />
        <path d="M54 56L52 20l28 20c12-4 28-4 40 0l28-20-2 36c6 10 8 20 8 32 0 26-20 42-54 42s-54-16-54-42c0-12 2-22 8-32z" fill="#a79fd0" {...line} />
        <path d="M60 32l14 11c-5 2-9 5-13 9zM140 32l-14 11c5 2 9 5 13 9z" fill="#ff8fb8" />
        <path d="M146 56c6 10 8 20 8 32 0 26-20 42-54 42 28-12 44-40 38-82z" fill="#6f649f" opacity=".5" />
        <path d="M47 80c20-12 38-10 53-2 15-8 33-10 53 2 0 10-2 14-5 20-20 6-36 4-48-6-12 10-28 12-48 6-3-6-5-10-5-20z" fill="#3b2a63" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
        <path d="M52 108l-16-3M54 116l-15 5M148 108l16-3M146 116l15 5" {...thin} />
      </>
    ),
  },
  {
    name: "Mugshot",
    what: "coffee mug",
    color: "#ffb199",
    face: { x: 96, y: 108, s: 1.04 },
    arms: { y: 148, l: 52, r: 140 },
    legs: { y: 184, l: 80, r: 114 },
    shoes: "#ff5470",
    limb: "#27c0ae",
    crop: { x: 102, y: 104, w: 150 },
    crown: { x: 96, y: 56 },
    body: (
      <>
        <path d="M138 88c34-6 46 12 42 34-3 20-20 30-42 26" fill="none" stroke={INK} strokeWidth="20" strokeLinecap="round" />
        <path d="M138 88c34-6 46 12 42 34-3 20-20 30-42 26" fill="none" stroke="#27c0ae" strokeWidth="10" strokeLinecap="round" />
        <path d="M80 44c-8-8 6-14-2-24M104 42c-8-8 6-16-2-26" fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="6" strokeLinecap="round" />
        <path d="M48 66h96v104c0 14-10 20-22 20H70c-12 0-22-6-22-20z" fill="#27c0ae" {...line} />
        <path d="M128 70h16v100c0 14-10 20-22 20h-20c22-24 30-72 26-120z" fill="#0d7a70" opacity=".45" />
        <ellipse cx="96" cy="66" rx="48" ry="15" fill="#e8fffb" {...line} />
        <ellipse cx="96" cy="68" rx="37" ry="9" fill="#7a4524" />
        <path d="M66 68c10-5 22-7 36-6" stroke="#a8683d" strokeWidth="4" fill="none" strokeLinecap="round" />
        <Shine d="M59 92v34" />
        <g transform="rotate(-3 96 165)">
          <rect x="66" y="152" width="60" height="26" rx="4" fill="#fff" stroke={INK} strokeWidth={4} />
          <path d="M76 159v12M83 159h7l-7 12h7M97 159v6h7M104 159v12M111 159h7v12h-7z" {...thin} strokeWidth={3} />
        </g>
      </>
    ),
  },
  {
    name: "Squid Pro Quo",
    what: "squid in a tie",
    color: "#7f86ff",
    face: { x: 100, y: 112, s: 1.04 },
    arms: { y: 142, l: 56, r: 144 },
    legs: null,
    shoes: "#ffffff",
    limb: "#ff9a6b",
    crop: { x: 100, y: 92, w: 156 },
    crown: { x: 100, y: 28 },
    body: (
      <>
        <g fill="#ff9a6b" {...line}>
          <path d="M62 156c-6 18-24 22-28 40-2 10 10 14 14 6 6-14 24-14 30-34z" />
          <path d="M138 156c6 18 24 22 28 40 2 10-10 14-14 6-6-14-24-14-30-34z" />
          <path d="M78 164c4 20-10 30-6 46 3 9 14 6 13-3-2-14 12-20 11-41z" />
          <path d="M122 164c-4 20 10 30 6 46-3 9-14 6-13-3 2-14-12-20-11-41z" />
        </g>
        <path d="M100 18c18 14 30 32 36 50 14 2 24 10 30 22-10 6-20 8-28 7 6 14 10 28 10 42 0 24-18 36-48 36s-48-12-48-36c0-14 4-28 10-42-8 1-18-1-28-7 6-12 16-20 30-22 6-18 18-36 36-50z" fill="#ff9a6b" {...line} />
        <path d="M100 18c18 14 30 32 36 50 14 2 24 10 30 22-10 6-20 8-28 7 6 14 10 28 10 42 0 24-18 36-46 36 32-34 34-104-2-157z" fill="#d9543a" opacity=".4" />
        <g fill="#d9543a" opacity=".75">
          <ellipse cx="88" cy="62" rx="5" ry="6" />
          <ellipse cx="108" cy="50" rx="4" ry="5" />
          <ellipse cx="114" cy="72" rx="6" ry="6" />
        </g>
        <Shine d="M74 76c4-12 9-22 15-30" />
        <path d="M74 158l26 8 26-8-3 14-23 2-23-2z" fill="#fff" {...line} strokeWidth={4} />
        <path d="M94 164h12l3 9-9 32-9-32z" fill="#34e8ad" {...line} strokeWidth={4} />
      </>
    ),
  },
  {
    name: "Loan Shark",
    what: "shark in a suit",
    color: "#ffc94d",
    face: { x: 100, y: 92, s: 1.04 },
    arms: { y: 144, l: 56, r: 144 },
    legs: { y: 186, l: 84, r: 116 },
    shoes: "#22143f",
    limb: "#6fa3d8",
    crop: { x: 104, y: 86, w: 146 },
    crown: { x: 100, y: 30 },
    body: (
      <>
        <path d="M142 74c22-14 42-8 48 10-14 2-22 12-24 26-10-2-20-6-26-14z" fill="#4f7fb5" {...line} />
        <path d="M100 22c30 16 50 50 50 92 0 6 0 10-1 14H51c-1-4-1-8-1-14 0-42 20-76 50-92z" fill="#6fa3d8" {...line} />
        <path d="M100 22c30 16 50 50 50 92 0 6 0 10-1 14h-23c10-40 2-80-26-106z" fill="#2f5b91" opacity=".45" />
        <path d="M66 108c10-8 58-8 68 0 3 6 4 12 3 22H63c-1-10 0-16 3-22z" fill="#f4f9ff" />
        <path d="M80 48l-5 9M71 60l-5 9" {...thin} stroke="#2f5b91" />
        <path d="M50 126c18-6 82-6 100 0 6 14 6 30 4 44-2 14-20 22-54 22s-52-8-54-22c-2-14-2-30 4-44z" fill="#4a3a78" {...line} />
        <path d="M78 124h44l-22 44z" fill="#fff" {...line} strokeWidth={4} />
        <path d="M100 134l-7 8 7 26 7-26z" fill="#ff5470" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
        <path d="M76 124l-14 10 10 6-6 6 34 24 34-24-6-6 10-6-14-10-24 46z" fill="#5f4d94" {...line} strokeWidth={4} />
        <circle cx="124" cy="176" r="3.5" fill="#ffcc3d" />
        <circle cx="100" cy="180" r="3.5" fill="#ffcc3d" />
      </>
    ),
  },
  {
    name: "Sitting Duck",
    what: "rubber duck",
    color: "#6cc4ff",
    face: { x: 98, y: 78, s: 0.98 },
    arms: { y: 146, l: 48, r: 146 },
    legs: { y: 192, l: 84, r: 114 },
    shoes: "#ff7a2f",
    limb: "#ffd93b",
    crop: { x: 98, y: 80, w: 130 },
    crown: { x: 98, y: 34 },
    beak: true,
    body: (
      <>
        <path d="M94 34c-6-8-4-18 4-24 2 6 4 8 9 8 0-4 2-7 6-9 3 8 0 18-6 25z" fill="#ffd93b" {...line} strokeWidth={4} />
        <path d="M58 108C44 98 42 60 60 44c20-18 58-18 76 0 18 18 14 50 0 62 10 6 18 12 24 18 6-6 14-10 26-10 0 14-4 24-10 32 2 30-24 50-76 50s-74-20-70-50c2-18 12-30 28-38z" fill="#ffd93b" {...line} />
        <path d="M128 38c22 14 24 50 8 68 10 6 18 12 24 18 6-6 14-10 26-10 0 14-4 24-10 32 2 30-24 50-72 50 44-20 56-54 26-84 16-22 14-50-2-74z" fill="#e59a00" opacity=".42" />
        <circle cx="96" cy="154" r="30" fill="#fff" {...line} strokeWidth={4} />
        <circle cx="96" cy="154" r="19.5" fill="#ff5470" />
        <circle cx="96" cy="154" r="10.5" fill="#fff" />
        <circle cx="96" cy="154" r="4.5" fill="#ff5470" />
        <Shine d="M60 74c1-10 5-17 12-22" />
      </>
    ),
  },
  {
    name: "Hissy Fit",
    what: "coiled cobra",
    color: "#ff9ac8",
    face: { x: 100, y: 78, s: 1.02 },
    arms: { y: 128, l: 72, r: 128 },
    legs: null,
    shoes: "#ffffff",
    limb: "#25c9c0",
    crop: { x: 100, y: 84, w: 142 },
    crown: { x: 100, y: 32 },
    body: (
      <>
        <path d="M148 206c20 4 36-4 40-20" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" />
        <path d="M148 206c20 4 36-4 40-20" fill="none" stroke="#25c9c0" strokeWidth="7" strokeLinecap="round" />
        <path d="M100 26c40 0 64 28 60 62-3 26-22 46-34 62H74C62 134 43 114 40 88c-4-34 20-62 60-62z" fill="#1aa59f" {...line} />
        <path d="M58 78c0 18 6 32 16 44M142 78c0 18-6 32-16 44" {...thin} stroke="#0c6f70" />
        <path d="M100 34c26 0 40 18 40 42 0 20-12 34-14 54v40H74v-40c-2-20-14-34-14-54 0-24 14-42 40-42z" fill="#25c9c0" {...line} />
        <path d="M84 116h32c2 6 2 12 2 18v36H82v-36c0-6 0-12 2-18z" fill="#fff1a8" />
        <path d="M83 128h34M82 142h36M82 156h36" {...thin} stroke="#d9b23a" />
        <ellipse cx="100" cy="196" rx="60" ry="20" fill="#25c9c0" {...line} />
        <ellipse cx="100" cy="174" rx="46" ry="17" fill="#25c9c0" {...line} />
        <path d="M66 180c8 6 20 9 34 9s26-3 34-9M50 204c12 6 30 9 50 9s38-3 50-9" {...thin} stroke="#fff1a8" strokeWidth={5} />
        <Shine d="M70 74c1-14 8-24 17-29" />
      </>
    ),
  },
  {
    name: "Bad Apple",
    what: "apple with a worm",
    color: "#a4f0b0",
    face: { x: 98, y: 116, s: 1.06 },
    arms: { y: 146, l: 48, r: 146 },
    legs: { y: 182, l: 82, r: 116 },
    shoes: "#ffcc3d",
    limb: "#e2334f",
    crop: { x: 100, y: 104, w: 154 },
    crown: { x: 104, y: 50 },
    body: (
      <>
        <path d="M100 64c-2-16 2-28 10-38" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
        <path d="M100 64c-2-16 2-28 10-38" fill="none" stroke="#8a5a34" strokeWidth="4" strokeLinecap="round" />
        <path d="M106 48c8-18 26-24 44-18-4 18-24 28-44 18z" fill="#6cc644" {...line} />
        <path d="M100 66c14-12 40-12 52 6 4 6 6 12 7 18-9 0-15 6-13 14-8 3-10 12-4 18-2 8 4 14 12 14-6 32-26 54-42 54-6 0-8-3-12-3s-6 3-12 3c-22 0-48-36-46-78 2-46 38-60 58-46z" fill="#e2334f" {...line} />
        <path d="M146 104c-8 3-10 12-4 18-2 8 4 14 12 14-6 32-26 54-42 54-5 0-7-2-10-3 24-14 38-46 36-90 2 3 5 6 8 7z" fill="#8f0f34" opacity=".45" />
        <path d="M159 90c-9 0-15 6-13 14-8 3-10 12-4 18-2 8 4 14 12 14 5-14 7-32 5-46z" fill="#fff3cf" {...line} strokeWidth={4} />
        <Shine d="M56 108c0-16 6-28 16-33" />
        <ellipse cx="70" cy="68" rx="13" ry="7" fill="#5e0a24" {...line} strokeWidth={4} />
        <path d="M70 68c0-14-14-14-14-26" fill="none" stroke={INK} strokeWidth="19" strokeLinecap="round" />
        <path d="M70 68c0-14-14-14-14-26" fill="none" stroke="#c5f068" strokeWidth="10" strokeLinecap="round" />
        <circle cx="53" cy="40" r="2.6" fill={INK} />
        <circle cx="61" cy="40" r="2.6" fill={INK} />
      </>
    ),
  },
  {
    name: "Banana Split",
    what: "half-peeled banana",
    color: "#a3b3ff",
    face: { x: 100, y: 82, s: 1 },
    arms: { y: 142, l: 66, r: 134 },
    legs: { y: 186, l: 88, r: 112 },
    shoes: "#ff5470",
    limb: "#ffd93b",
    crop: { x: 100, y: 84, w: 140 },
    crown: { x: 104, y: 24 },
    body: (
      <>
        <path d="M66 126C60 78 70 28 104 22c30-4 38 44 32 104z" fill="#fff6d8" {...line} />
        <path d="M118 26c18 14 22 52 18 100h-24c10-32 12-70 6-100z" fill="#e8cf8f" opacity=".6" />
        <path d="M82 116c1 4 1 7 1 10M118 116c-1 4-1 7-1 10" {...thin} stroke="#d9b978" />
        <path d="M66 116c4-6 64-6 68 0 6 26 2 52-10 74h-48c-12-22-16-48-10-74z" fill="#ffd93b" {...line} />
        <path d="M122 114c6 0 10 1 12 2 6 26 2 52-10 74h-20c14-22 20-48 18-76z" fill="#d18b00" opacity=".45" />
        <path d="M68 114c-8-2-22 0-32 14-10 13-12 30-6 44 10-4 16-14 20-24 6-14 14-20 24-20z" fill="#ffd93b" {...line} />
        <path d="M132 114c8-2 22 0 32 14 10 13 12 30 6 44-10-4-16-14-20-24-6-14-14-20-24-20z" fill="#ffd93b" {...line} />
        <path d="M80 116h40c2 16-6 32-20 42-14-10-22-26-20-42z" fill="#ffe97a" {...line} />
        <path d="M100 124v20" {...thin} stroke="#d18b00" />
        <Shine d="M78 70c2-14 7-25 14-31" />
      </>
    ),
  },
  {
    name: "Cry Baby",
    what: "onion",
    color: "#ffe27a",
    face: { x: 100, y: 124, s: 1.06 },
    arms: { y: 152, l: 44, r: 156 },
    legs: { y: 186, l: 84, r: 116 },
    shoes: "#34c98f",
    limb: "#c98bf0",
    crop: { x: 100, y: 106, w: 156 },
    crown: { x: 100, y: 58 },
    body: (
      <>
        <g fill="#7fd46a" {...line} strokeWidth={4.5}>
          <path d="M94 62C82 48 76 32 78 14c12 8 20 24 22 46z" />
          <path d="M106 62c12-14 20-28 20-44-14 6-22 22-24 42z" />
          <path d="M94 62c-1-20 0-36 8-52 6 16 6 34 4 52z" />
        </g>
        <path d="M100 52c6 12 14 18 30 26 24 12 34 30 34 52 0 36-28 60-64 60s-64-24-64-60c0-22 10-40 34-52 16-8 24-14 30-26z" fill="#c98bf0" {...line} />
        <path d="M130 78c24 12 34 30 34 52 0 36-28 60-62 60 38-26 50-74 28-112z" fill="#7b35b5" opacity=".42" />
        <path d="M92 70c-28 18-42 38-38 74M108 70c28 18 42 38 38 74M100 66v14" {...thin} stroke="#8b46c4" />
        <path d="M62 172c10 8 24 12 38 12s28-4 38-12" {...thin} stroke="#8b46c4" />
        <Shine d="M50 122c1-12 6-20 14-27" />
      </>
    ),
  },
  {
    name: "Common Tater",
    what: "potato with a headset",
    color: "#b8ef6e",
    face: { x: 98, y: 100, s: 1.06 },
    arms: { y: 142, l: 48, r: 150 },
    legs: { y: 186, l: 82, r: 118 },
    shoes: "#5b3df5",
    limb: "#d8a05e",
    crop: { x: 100, y: 94, w: 146 },
    crown: { x: 98, y: 34 },
    body: (
      <>
        <path d="M94 40c30-6 52 14 56 44 3 20 8 32 6 56-2 34-22 52-56 52s-56-16-58-48c-1-20 6-34 6-54 0-28 18-44 46-50z" fill="#d8a05e" {...line} />
        <path d="M134 50c10 8 15 20 16 34 3 20 8 32 6 56-2 34-22 52-54 52 38-28 50-88 32-142z" fill="#96602a" opacity=".45" />
        <g fill="#96602a">
          <ellipse cx="72" cy="152" rx="6" ry="4" transform="rotate(-14 72 152)" />
          <ellipse cx="126" cy="164" rx="7" ry="4" transform="rotate(12 126 164)" />
          <ellipse cx="100" cy="172" rx="4" ry="3" />
          <ellipse cx="84" cy="56" rx="5" ry="3.5" />
        </g>
        <path d="M48 98C44 50 66 30 98 30s54 20 50 68" fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
        <path d="M48 98C44 50 66 30 98 30s54 20 50 68" fill="none" stroke="#6d6af8" strokeWidth="6" strokeLinecap="round" />
        <rect x="34" y="84" width="22" height="38" rx="10" fill="#6d6af8" {...line} />
        <rect x="142" y="84" width="22" height="38" rx="10" fill="#6d6af8" {...line} />
      </>
    ),
    over: (
      <g>
        <path d="M44 120c2 18 12 26 28 25" fill="none" {...line} />
        <ellipse cx="76" cy="144" rx="9" ry="7" fill="#22143f" stroke="#6d6af8" strokeWidth="3" />
      </g>
    ),
  },
  {
    name: "Count Down",
    what: "alarm clock in a cape",
    color: "#ff8fa3",
    face: { x: 100, y: 118, s: 1 },
    arms: { y: 146, l: 48, r: 152 },
    legs: { y: 180, l: 80, r: 120 },
    shoes: "#22143f",
    limb: "#8fd0ff",
    crop: { x: 100, y: 102, w: 160 },
    crown: { x: 100, y: 44 },
    body: (
      <>
        <path d="M100 96C70 92 44 74 26 78c4 40 2 88-6 122 20-4 34 2 46 8 12-8 22-8 34 0 12-8 22-8 34 0 12-6 26-12 46-8-8-34-10-82-6-122-18-4-44 14-74 18z" fill="#4a2a78" {...line} />
        <path d="M44 92c2 36 0 74-8 100M156 92c-2 36 0 74 8 100" {...thin} stroke="#e2334f" strokeWidth={6} />
        <path d="M66 62L54 48M134 62l12-14" {...line} />
        <path d="M38 62c-4-18 12-34 34-28L48 66c-5 1-9 0-10-4zM162 62c4-18-12-34-34-28l24 32c5 1 9 0 10-4z" fill="#ffcc3d" {...line} />
        <path d="M94 48h12v12H94z" fill="#8fd0ff" {...line} />
        <circle cx="100" cy="122" r="62" fill="#8fd0ff" {...line} />
        <path d="M144 80c24 26 22 72-8 92-10 8-22 12-36 12 44-16 60-62 44-104z" fill="#2f74b8" opacity=".45" />
        <circle cx="100" cy="122" r="49" fill="#fffdf4" stroke={INK} strokeWidth={4} />
        <path d="M100 162v6M61 122h-6M139 122h6M72 150l-4 4M128 150l4 4" {...thin} />
        <path d="M56 104c4-20 22-33 44-33s40 13 44 33c-12-12-24-16-32-14-6 2-9 7-12 14-3-7-6-12-12-14-8-2-20 2-32 14z" fill={INK} />
      </>
    ),
  },
  {
    name: "Miss Fortune",
    what: "fortune cookie",
    color: "#bd9bff",
    face: { x: 100, y: 92, s: 1.04 },
    arms: { y: 134, l: 30, r: 170 },
    legs: { y: 178, l: 68, r: 132 },
    shoes: "#ff5470",
    limb: "#f2b65a",
    crop: { x: 100, y: 104, w: 164 },
    crown: { x: 100, y: 42 },
    body: (
      <>
        <path d="M40 150c4 26 30 38 60 38s56-12 60-38c-14-18-34-24-60-24s-46 6-60 24z" fill="#b9762a" {...line} />
        <path d="M100 42c48 0 84 30 84 76 0 18-6 32-15 44-5 6-12 5-14-2-6-18-26-28-55-28s-49 10-55 28c-2 7-9 8-14 2-9-12-15-26-15-44 0-46 36-76 84-76z" fill="#f2b65a" {...line} />
        <path d="M150 62c22 12 34 32 34 56 0 18-6 32-15 44-5 6-12 5-14-2-3-9-9-16-18-20 22-14 28-46 13-78z" fill="#a86414" opacity=".42" />
        <path d="M58 54c-20 12-32 32-34 56" {...thin} stroke="#a86414" />
        <Shine d="M54 92c5-14 13-22 24-28" />
        <path d="M82 150h36v42l-6-5-6 5-6-5-6 5-6-5-6 5z" fill="#fff" {...line} strokeWidth={4} />
        <path d="M90 162h20M90 171h13" {...thin} stroke="#ff5470" strokeWidth={3} />
      </>
    ),
  },
  {
    name: "Cold Shoulder",
    what: "ice lolly",
    color: "#ffb59a",
    face: { x: 98, y: 92, s: 1.02 },
    arms: { y: 134, l: 58, r: 142 },
    legs: { y: 176, l: 78, r: 122 },
    shoes: "#5b3df5",
    limb: "#8fe3ff",
    crop: { x: 100, y: 84, w: 144 },
    crown: { x: 90, y: 24 },
    body: (
      <>
        <path d="M90 176h20v32c0 12-20 12-20 0z" fill="#f0c98a" {...line} />
        <path d="M54 74c0-32 18-52 46-52 6 0 11 1 16 3-6 8-2 18 7 19-2 9 5 17 14 16 1 8 4 12 9 14v92c0 10-6 16-16 16H70c-10 0-16-6-16-16z" fill="#8fe3ff" {...line} />
        <path d="M54 116h92v50c0 10-6 16-16 16H70c-10 0-16-6-16-16z" fill="#ff7fb6" />
        <path d="M54 112c10 8 20-4 31 2s20 6 31 0 20 4 30-2v18H54z" fill="#fff" />
        <path d="M137 60c1 8 4 12 9 14v92c0 10-6 16-16 16h-24c20-30 28-76 22-124 3 2 6 3 9 2z" fill="#3a6fc4" opacity=".3" />
        <path d="M54 74c0-32 18-52 46-52 6 0 11 1 16 3-6 8-2 18 7 19-2 9 5 17 14 16 1 8 4 12 9 14v92c0 10-6 16-16 16H70c-10 0-16-6-16-16z" fill="none" {...line} />
        <Shine d="M67 78c1-16 7-27 17-33" />
        <path d="M78 148v18M100 148v18M122 148v18" {...thin} stroke="#c93b7e" strokeWidth={5} />
        <path d="M160 40v14M153 47h14M172 66v10M167 71h10" {...thin} stroke="#fff" />
      </>
    ),
  },
  {
    name: "Dicey",
    what: "loaded die",
    color: "#ffd0a0",
    face: { x: 88, y: 120, s: 1.06 },
    arms: { y: 148, l: 40, r: 162 },
    legs: { y: 184, l: 72, r: 116 },
    shoes: "#ffcc3d",
    limb: "#4c8dff",
    crop: { x: 100, y: 108, w: 156 },
    crown: { x: 104, y: 58 },
    body: (
      <>
        <path d="M38 80L66 50c2-2 5-3 8-3h84c8 0 12 6 11 13l-2 86c0 4-1 6-4 9l-26 28z" fill="#2d62d6" {...line} />
        <path d="M38 80l28-30c2-2 5-3 8-3h84c6 0 10 4 11 8l-32 27z" fill="#9cc2ff" {...line} />
        <path d="M46 76h82c7 0 12 5 12 12v84c0 9-5 14-13 14H49c-8 0-13-5-13-14V88c0-7 4-12 10-12z" fill="#4c8dff" {...line} />
        <g fill="#fff">
          <ellipse cx="82" cy="61" rx="8" ry="4.5" />
          <ellipse cx="128" cy="61" rx="8" ry="4.5" />
          <ellipse cx="153" cy="92" rx="4.5" ry="8" />
          <ellipse cx="153" cy="118" rx="4.5" ry="8" />
          <ellipse cx="153" cy="144" rx="4.5" ry="8" />
          <circle cx="54" cy="168" r="6.5" />
          <circle cx="122" cy="168" r="6.5" />
        </g>
        <Shine d="M50 108V94" />
      </>
    ),
  },
  {
    name: "Paige Turner",
    what: "book in glasses",
    color: "#7feadb",
    face: { x: 92, y: 100, s: 1.02 },
    arms: { y: 142, l: 46, r: 150 },
    legs: { y: 186, l: 76, r: 118 },
    shoes: "#8b5cf6",
    limb: "#f0713f",
    crop: { x: 98, y: 98, w: 152 },
    crown: { x: 98, y: 40 },
    body: (
      <>
        <path d="M124 34v-14l8 7 8-7v20z" fill="#ffcc3d" {...line} strokeWidth={4} />
        <path d="M52 40h94c8 0 12 4 12 12v126c0 8-4 12-12 12H52z" fill="#b63d1c" {...line} />
        <path d="M54 48h90c4 0 7 2 7 6v122c0 4-3 6-7 6H54z" fill="#fffaf0" {...line} strokeWidth={4} />
        <path d="M143 60v112M147 60v112" {...thin} stroke="#c9b79a" strokeWidth={2.5} />
        <path d="M52 40h76c6 0 10 4 10 10v130c0 6-4 10-10 10H52c-8 0-12-4-12-12V52c0-8 4-12 12-12z" fill="#f0713f" {...line} />
        <path d="M122 40h6c6 0 10 4 10 10v130c0 6-4 10-10 10h-22c18-40 24-96 16-150z" fill="#8f2408" opacity=".36" />
        <path d="M54 42v146" {...thin} stroke="#b63d1c" strokeWidth={5} />
        <path d="M68 56h54M68 172h54" {...thin} stroke="#ffd98a" strokeWidth={4.5} />
        <path d="M95 158l6 5-6 5-6-5z" fill="#ffd98a" />
      </>
    ),
    over: (
      <g fill="none" stroke={INK} strokeWidth={4}>
        <circle cx="73" cy="98" r="19" fill="#fff" fillOpacity=".14" />
        <circle cx="111" cy="98" r="19" fill="#fff" fillOpacity=".14" />
        <path d="M54 95l-8-4M130 95l6-4" strokeLinecap="round" />
      </g>
    ),
  },
];
