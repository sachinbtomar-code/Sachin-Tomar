/*
 * fauna.js — vector silhouettes for the species in succession-stages.json.
 *
 * Every shape is drawn in a 100 x 100 local box with its ANCHOR at the
 * bottom centre (50, 100) — the point that sits on the branch, the ground or
 * the water's edge. The scene places an animal by translating that anchor;
 * nothing ever floats.
 *
 * Parts carry classes so the idle micro-loops in ecosystem.css can move one
 * piece rather than the whole animal:
 *   .part-tail  .part-head  .part-wing
 *
 * Species are limited to the Madhya Pradesh natives named in the brief.
 * Do not add a shape here without adding its entry to succession-stages.json.
 */

/* Shared tones, so the animals sit in the same palette as the forest. */
const C = {
  dark: '#241C16',
  black: '#1A1614',
  cream: '#EFE3CC',
  white: '#FBFAF6',
  tan: '#C08B4E',
  fawn: '#D2A972',
  rust: '#8C4A2F',
  grey: '#7C8388',
  slate: '#4A5A63',
  teal: '#1E7A8C',
  blue: '#2F6FA8',
  gold: '#E8B735',
  amber: '#D98E22',
  leaf: '#4C9A51',
  deep: '#1F3D2B',
  red: '#B5462F',
};

export const FAUNA_SHAPES = {
  /* ---- insects ---------------------------------------------------------- */

  'plain-tiger': () => `
    <g class="part-wing">
      <path d="M50 66 C30 40 14 36 12 50 C10 64 28 72 50 72 Z" fill="${C.amber}"/>
      <path d="M50 66 C70 40 86 36 88 50 C90 64 72 72 50 72 Z" fill="${C.amber}"/>
      <path d="M12 50 C14 36 30 40 50 66 L44 68 C30 50 20 46 16 52 Z" fill="${C.dark}"/>
      <path d="M88 50 C86 36 70 40 50 66 L56 68 C70 50 80 46 84 52 Z" fill="${C.dark}"/>
      <circle cx="22" cy="52" r="2.6" fill="${C.white}"/>
      <circle cx="78" cy="52" r="2.6" fill="${C.white}"/>
    </g>
    <ellipse cx="50" cy="70" rx="3" ry="11" fill="${C.dark}"/>
    <path d="M50 60 L44 50 M50 60 L56 50" stroke="${C.dark}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,

  'dung-beetle': () => `
    <circle cx="30" cy="86" r="13" fill="#6B5638"/>
    <circle cx="26" cy="82" r="3" fill="#7E6845" opacity="0.7"/>
    <ellipse cx="62" cy="88" rx="17" ry="11" fill="${C.black}"/>
    <ellipse cx="56" cy="85" rx="6" ry="4" fill="#3A322C"/>
    <path d="M50 96 L44 100 M62 97 L60 100 M74 96 L80 100" stroke="${C.black}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M76 84 L84 79" stroke="${C.black}" stroke-width="2.4" stroke-linecap="round"/>`,

  honeybee: () => `
    <g class="part-wing">
      <ellipse cx="42" cy="72" rx="14" ry="6" fill="${C.white}" opacity="0.4" transform="rotate(-24 42 72)"/>
      <ellipse cx="58" cy="72" rx="14" ry="6" fill="${C.white}" opacity="0.4" transform="rotate(24 58 72)"/>
    </g>
    <ellipse cx="50" cy="86" rx="18" ry="12" fill="${C.gold}"/>
    <path d="M44 75 L44 97 M55 76 L55 96" stroke="${C.black}" stroke-width="5"/>
    <circle cx="30" cy="84" r="8" fill="${C.black}"/>
    <path d="M26 78 L20 70 M32 77 L30 68" stroke="${C.black}" stroke-width="1.8" stroke-linecap="round"/>`,

  /* ---- birds ------------------------------------------------------------ */

  'black-drongo': () => `
    <g class="part-tail">
      <path d="M58 62 L92 44 L84 58 L94 62 L60 74 Z" fill="${C.black}"/>
    </g>
    <ellipse cx="48" cy="66" rx="20" ry="12" fill="${C.black}" transform="rotate(-14 48 66)"/>
    <g class="part-head">
      <circle cx="30" cy="52" r="10" fill="${C.black}"/>
      <path d="M21 51 L10 53 L21 56 Z" fill="#3A332C"/>
      <circle cx="27" cy="50" r="1.9" fill="${C.red}"/>
    </g>
    <path d="M46 76 L44 96 M54 76 L56 96" stroke="#3A332C" stroke-width="2.6" stroke-linecap="round"/>`,

  'indian-roller': () => `
    <g class="part-tail"><path d="M62 62 L94 74 L60 76 Z" fill="${C.blue}"/></g>
    <ellipse cx="50" cy="64" rx="21" ry="14" fill="#A8935F"/>
    <path d="M46 60 C58 58 68 64 70 72 C58 74 48 70 46 60 Z" fill="${C.teal}"/>
    <g class="part-head">
      <circle cx="30" cy="50" r="11" fill="#8E9BB8"/>
      <path d="M31 42 C36 44 38 48 37 52 C33 50 31 46 31 42 Z" fill="#B08A55"/>
      <path d="M20 50 L8 52 L20 55 Z" fill="${C.dark}"/>
      <circle cx="26" cy="48" r="2" fill="${C.dark}"/>
    </g>
    <path d="M46 78 L44 96 M56 78 L58 96" stroke="#A8763F" stroke-width="2.6" stroke-linecap="round"/>`,

  'golden-oriole': () => `
    <g class="part-tail"><path d="M64 60 L92 70 L62 72 Z" fill="${C.black}"/></g>
    <ellipse cx="50" cy="62" rx="21" ry="13" fill="${C.gold}"/>
    <g class="part-wing"><path d="M44 58 C58 56 68 62 70 70 C56 72 46 68 44 58 Z" fill="${C.black}"/></g>
    <g class="part-head">
      <circle cx="30" cy="50" r="10" fill="${C.gold}"/>
      <path d="M22 47 L34 45 L34 50 L22 51 Z" fill="${C.black}"/>
      <path d="M21 50 L9 52 L21 55 Z" fill="${C.red}"/>
      <circle cx="26" cy="48" r="1.9" fill="${C.dark}"/>
    </g>
    <path d="M46 74 L44 96 M56 74 L58 96" stroke="#7A5748" stroke-width="2.4" stroke-linecap="round"/>`,

  'paradise-flycatcher': () => `
    <g class="part-tail">
      <path d="M60 58 C76 62 92 78 96 96" stroke="${C.white}" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M62 62 C78 68 90 84 92 98" stroke="#E4E8E2" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>
    <ellipse cx="48" cy="58" rx="19" ry="12" fill="${C.white}"/>
    <g class="part-wing"><path d="M42 54 C56 52 64 58 66 66 C54 68 44 64 42 54 Z" fill="#E4E8E2"/></g>
    <g class="part-head">
      <circle cx="30" cy="44" r="10" fill="#2C3440"/>
      <path d="M30 34 L34 26 L38 36 Z" fill="#2C3440"/>
      <path d="M21 44 L10 46 L21 49 Z" fill="${C.teal}"/>
      <circle cx="26" cy="42" r="1.9" fill="${C.dark}"/>
    </g>
    <path d="M46 70 L45 96 M54 70 L56 96" stroke="#5B5B5B" stroke-width="2.2" stroke-linecap="round"/>`,

  kingfisher: () => `
    <g class="part-tail"><path d="M66 56 L90 66 L64 70 Z" fill="${C.teal}"/></g>
    <ellipse cx="50" cy="58" rx="21" ry="14" fill="${C.teal}"/>
    <g class="part-wing"><path d="M46 54 C60 52 70 60 72 68 C58 70 48 64 46 54 Z" fill="#146277"/></g>
    <g class="part-head">
      <circle cx="30" cy="44" r="12" fill="${C.rust}"/>
      <path d="M28 50 C34 50 38 54 38 60 C32 62 28 58 28 50 Z" fill="${C.white}"/>
      <path d="M19 42 L2 46 L19 50 Z" fill="${C.red}"/>
      <circle cx="27" cy="41" r="2" fill="${C.dark}"/>
    </g>
    <path d="M46 72 L45 96 M56 72 L58 96" stroke="${C.red}" stroke-width="2.6" stroke-linecap="round"/>`,

  'grey-hornbill': () => `
    <g class="part-tail"><path d="M66 50 L96 74 L86 78 L62 60 Z" fill="#6E7377"/></g>
    <ellipse cx="52" cy="54" rx="22" ry="15" fill="${C.grey}"/>
    <g class="part-wing"><path d="M48 48 C64 46 74 56 76 66 C60 68 50 60 48 48 Z" fill="#636A6F"/></g>
    <g class="part-head">
      <circle cx="30" cy="38" r="11" fill="#868D91"/>
      <path d="M22 34 C10 32 2 40 4 48 C12 50 20 46 24 40 Z" fill="#59605F"/>
      <path d="M22 31 C12 29 6 33 6 38 C12 38 18 35 22 33 Z" fill="#454B4B"/>
      <circle cx="28" cy="36" r="2" fill="${C.dark}"/>
    </g>
    <path d="M48 68 L46 96 M58 68 L60 96" stroke="#4E5457" stroke-width="2.8" stroke-linecap="round"/>`,

  /* ---- reptiles and amphibians ------------------------------------------ */

  'indian-chameleon': () => `
    <g class="part-tail">
      <path d="M70 72 C86 70 92 80 84 86 C78 90 74 84 78 80" stroke="${C.leaf}" stroke-width="6" fill="none" stroke-linecap="round"/>
    </g>
    <ellipse cx="50" cy="70" rx="24" ry="15" fill="${C.leaf}"/>
    <path d="M30 62 C42 56 60 56 70 62" stroke="#3E8E41" stroke-width="3" fill="none"/>
    <g class="part-head">
      <path d="M30 66 C20 66 14 60 16 54 C22 50 30 54 32 60 Z" fill="#5FA95F"/>
      <path d="M22 54 L30 48 L33 57 Z" fill="#3E8E41"/>
      <circle cx="22" cy="60" r="2.6" fill="${C.gold}"/>
      <circle cx="22" cy="60" r="1" fill="${C.dark}"/>
    </g>
    <path d="M40 84 L38 96 M60 84 L62 96" stroke="#3E8E41" stroke-width="4" stroke-linecap="round"/>`,

  'bengal-monitor': () => `
    <g class="part-tail">
      <path d="M74 84 C88 84 96 90 98 96" stroke="#7A6E58" stroke-width="7" fill="none" stroke-linecap="round"/>
    </g>
    <ellipse cx="52" cy="84" rx="26" ry="11" fill="#8A7C63"/>
    <path d="M34 80 C46 76 62 76 72 80" stroke="#6D6250" stroke-width="2.4" fill="none"/>
    <g class="part-head">
      <path d="M28 84 C16 84 8 80 8 76 C14 72 26 74 30 78 Z" fill="#9A8C71"/>
      <circle cx="20" cy="78" r="1.8" fill="${C.dark}"/>
      <path d="M8 76 L2 77" stroke="${C.dark}" stroke-width="1.4" stroke-linecap="round"/>
    </g>
    <path d="M40 92 L34 100 M64 92 L70 100" stroke="#7A6E58" stroke-width="4" stroke-linecap="round"/>`,

  bullfrog: () => `
    <ellipse cx="50" cy="82" rx="26" ry="17" fill="#6C9A46"/>
    <path d="M28 78 C40 68 60 68 72 78" stroke="#4F7A32" stroke-width="3" fill="none"/>
    <ellipse cx="50" cy="92" rx="18" ry="7" fill="#C8CE7E"/>
    <g class="part-head">
      <circle cx="36" cy="70" r="7" fill="#7CA850"/>
      <circle cx="64" cy="70" r="7" fill="#7CA850"/>
      <circle cx="36" cy="69" r="3" fill="${C.gold}"/>
      <circle cx="64" cy="69" r="3" fill="${C.gold}"/>
      <circle cx="36" cy="69" r="1.3" fill="${C.dark}"/>
      <circle cx="64" cy="69" r="1.3" fill="${C.dark}"/>
    </g>
    <path d="M24 90 C14 92 12 98 20 100 M76 90 C86 92 88 98 80 100" stroke="#5E8A3E" stroke-width="5" fill="none" stroke-linecap="round"/>`,

  /* ---- mammals ---------------------------------------------------------- */

  'palm-squirrel': () => `
    <g class="part-tail">
      <path d="M70 82 C92 78 96 50 78 40 C84 56 80 70 66 74 Z" fill="#9B8A6E"/>
      <path d="M72 78 C88 74 90 54 78 46" stroke="${C.cream}" stroke-width="3" fill="none"/>
    </g>
    <ellipse cx="50" cy="80" rx="23" ry="14" fill="#8A7654"/>
    <path d="M30 74 C44 70 62 70 72 76" stroke="${C.cream}" stroke-width="2.6" fill="none"/>
    <path d="M30 82 C44 79 62 79 72 84" stroke="${C.cream}" stroke-width="2.6" fill="none"/>
    <g class="part-head">
      <circle cx="30" cy="68" r="11" fill="#93805D"/>
      <path d="M24 59 L26 52 L32 58 Z" fill="#7A6849"/>
      <path d="M22 66 L14 68 L22 71 Z" fill="#7A6849"/>
      <circle cx="25" cy="65" r="2" fill="${C.dark}"/>
    </g>
    <path d="M42 92 L40 100 M60 92 L62 100" stroke="#7A6849" stroke-width="4" stroke-linecap="round"/>`,

  'giant-squirrel': () => `
    <g class="part-tail">
      <path d="M66 76 C96 72 100 30 76 22 C86 44 80 62 62 66 Z" fill="#5E3324"/>
      <path d="M70 72 C92 66 94 38 78 30" stroke="#7A4530" stroke-width="3.4" fill="none"/>
    </g>
    <ellipse cx="48" cy="76" rx="24" ry="16" fill="${C.rust}"/>
    <path d="M30 82 C42 88 58 88 68 82 C58 92 40 92 30 82 Z" fill="${C.cream}"/>
    <g class="part-head">
      <circle cx="28" cy="60" r="12" fill="#9A5636"/>
      <path d="M21 50 L23 42 L30 49 Z" fill="#7A4530"/>
      <path d="M33 49 L38 43 L40 51 Z" fill="#7A4530"/>
      <path d="M19 58 L9 60 L19 63 Z" fill="${C.cream}"/>
      <circle cx="23" cy="57" r="2.2" fill="${C.dark}"/>
    </g>
    <path d="M40 90 L38 100 M58 90 L60 100" stroke="#7A4530" stroke-width="4.4" stroke-linecap="round"/>`,

  chital: () => `
    <g class="part-tail"><path d="M74 60 C82 58 84 66 78 70" stroke="${C.cream}" stroke-width="4" fill="none" stroke-linecap="round"/></g>
    <ellipse cx="50" cy="66" rx="27" ry="16" fill="${C.tan}"/>
    <path d="M26 74 C40 80 62 80 74 74 C62 84 38 84 26 74 Z" fill="${C.cream}"/>
    <g fill="${C.cream}" opacity="0.9">
      <circle cx="40" cy="60" r="2"/><circle cx="52" cy="58" r="2"/><circle cx="64" cy="61" r="2"/>
      <circle cx="46" cy="68" r="2"/><circle cx="58" cy="68" r="2"/><circle cx="68" cy="70" r="1.8"/>
    </g>
    <g class="part-head">
      <path d="M28 66 C22 56 20 44 24 36 L30 38 C28 46 30 56 34 62 Z" fill="${C.tan}"/>
      <ellipse cx="24" cy="34" rx="7" ry="9" fill="#B07C44"/>
      <path d="M22 26 C18 18 14 14 10 12 M22 26 C24 18 22 14 20 10 M27 27 C31 19 34 16 38 14" stroke="#8A6134" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <circle cx="21" cy="33" r="1.9" fill="${C.dark}"/>
    </g>
    <path d="M36 80 L34 100 M46 82 L44 100 M58 82 L60 100 M68 80 L70 100" stroke="#A8763F" stroke-width="3.4" stroke-linecap="round"/>`,

  chinkara: () => `
    <g class="part-tail"><path d="M76 62 C82 62 82 70 77 72" stroke="#B08A55" stroke-width="3" fill="none" stroke-linecap="round"/></g>
    <ellipse cx="52" cy="68" rx="25" ry="14" fill="${C.fawn}"/>
    <path d="M30 74 C44 80 64 80 76 74 C64 82 42 82 30 74 Z" fill="${C.white}"/>
    <path d="M30 62 C44 58 64 58 76 62" stroke="#B08A55" stroke-width="2" fill="none"/>
    <g class="part-head">
      <path d="M32 68 C26 58 24 46 28 38 L34 40 C32 48 34 58 38 64 Z" fill="${C.fawn}"/>
      <ellipse cx="28" cy="36" rx="6.5" ry="8.5" fill="#DCB77F"/>
      <path d="M26 28 C24 20 24 14 25 9 M31 29 C31 21 32 15 34 10" stroke="#8A6134" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="M23 34 L18 36 L23 38 Z" fill="${C.white}"/>
      <circle cx="26" cy="35" r="1.8" fill="${C.dark}"/>
    </g>
    <path d="M40 80 L38 100 M50 82 L48 100 M62 82 L64 100 M72 80 L74 100" stroke="#B08A55" stroke-width="3" stroke-linecap="round"/>`,

  'sloth-bear': () => `
    <g class="part-tail"><path d="M80 66 C86 66 86 72 81 73" stroke="${C.black}" stroke-width="4" fill="none" stroke-linecap="round"/></g>
    <path d="M24 78 C22 58 34 48 52 48 C72 48 82 58 80 78 C78 90 66 94 52 94 C38 94 26 90 24 78 Z" fill="${C.black}"/>
    <path d="M28 58 L24 50 M40 50 L36 42 M54 47 L52 39 M68 50 L70 42 M78 60 L84 54" stroke="${C.black}" stroke-width="4" stroke-linecap="round"/>
    <path d="M44 62 C50 70 58 70 64 62 C60 76 48 76 44 62 Z" fill="${C.cream}"/>
    <g class="part-head">
      <ellipse cx="24" cy="60" rx="13" ry="12" fill="#2A2521"/>
      <path d="M14 62 C6 62 2 66 4 70 C10 72 16 68 18 64 Z" fill="#C8B79A"/>
      <circle cx="21" cy="56" r="1.9" fill="${C.cream}"/>
      <circle cx="16" cy="49" r="5" fill="#2A2521"/>
    </g>
    <path d="M36 92 L34 100 M64 92 L66 100" stroke="${C.black}" stroke-width="7" stroke-linecap="round"/>`,

  /* ---- sign, not spectacle ---------------------------------------------- */

  /*
   * The tiger is present as pugmarks only. The brief is explicit: presence,
   * not spectacle. Do not replace this with an animal.
   */
  'tiger-pugmarks': () => `
    <g fill="#3C2A20" opacity="0.82">
      <ellipse cx="26" cy="86" rx="9" ry="7"/>
      <ellipse cx="20" cy="76" rx="3.4" ry="3"/>
      <ellipse cx="28" cy="73" rx="3.4" ry="3"/>
      <ellipse cx="36" cy="77" rx="3.4" ry="3"/>
      <ellipse cx="64" cy="62" rx="9" ry="7"/>
      <ellipse cx="58" cy="52" rx="3.4" ry="3"/>
      <ellipse cx="66" cy="49" rx="3.4" ry="3"/>
      <ellipse cx="74" cy="53" rx="3.4" ry="3"/>
    </g>`,
};

/** Ids in the shape library, for the data/shape parity test. */
export const FAUNA_SHAPE_IDS = Object.keys(FAUNA_SHAPES);
