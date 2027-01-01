// The platypuses, as text: each drawing goes in an `svg` of its size.

const foot = (x, y, r, s, fill, line) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-9-4C-12 8-18 18-20 26c3 5 9 4 11 0 2 7 9 9 13 3 4 5 11 3 12-3C15 16 11 6 8-4Z" fill="${fill}"/><path d="M-3 6-8 24M2 6l2 20" stroke="${line}" stroke-width="2.600" stroke-linecap="round" fill="none"/></g>`;

/** Seen from above, swimming to the right. 300 × 200. */
export const swimmer = (c = {}) => {
  const {
    fur = '#7a3b2e',
    dark = '#5c2820',
    light = '#9a5240',
    bill = '#2b3a67',
    billLight = '#4a5c94',
    strap = '#ffd23f',
    web = '#2b3a67',
    webLine = '#5a6ca6',
  } = c;
  return `<g>
<clipPath id="tail"><path d="M88 100C70 84 42 70 22 74 4 78-2 90-2 100s6 22 24 26c20 4 48-10 66-26Z"/></clipPath>
<path d="M88 100C70 84 42 70 22 74 4 78-2 90-2 100s6 22 24 26c20 4 48-10 66-26Z" fill="${dark}"/>
<g clip-path="url(#tail)" stroke="${light}" stroke-width="3.500" fill="none"><path d="M-14 84 40 138M6 76l54 54M28 70l54 54M-14 116 40 62M6 124l54-54M28 130l54-54"/></g>
${foot(104, 62, 160, 1.05, web, webLine)}${foot(104, 138, 20, 1.05, web, webLine)}${foot(176, 58, 196, 1.3, web, webLine)}${foot(176, 142, -16, 1.3, web, webLine)}
<path d="M70 100C74 68 104 54 140 56c34 2 58 14 70 26 8 8 8 28 0 36-12 12-36 24-70 26-36 2-66-12-70-44Z" fill="${fur}"/>
<path d="M92 98c4-20 26-28 50-26 20 2 34 6 44 12-22-2-70-6-94 14Z" fill="${light}"/>
<path d="M206 78c10-2 18-12 34-16 26-6 50 8 50 38s-24 44-50 38c-16-4-24-14-34-16-6-8-6-36 0-44Z" fill="${bill}"/>
<path d="M222 82c12-10 40-14 52 4-16-6-34-6-52-4Z" fill="${billLight}"/>
<circle cx="262" cy="91" r="3.600" fill="#0f1836"/><circle cx="262" cy="109" r="3.600" fill="#0f1836"/>
<path d="M176 60c8 24 8 56 0 80" stroke="${strap}" stroke-width="8" fill="none"/>
<path d="M190 96h8v8h-8z" fill="${strap}"/>
<g><circle cx="194" cy="82" r="15" fill="${strap}"/><circle cx="194" cy="118" r="15" fill="${strap}"/><circle cx="194" cy="82" r="10" fill="#fff"/><circle cx="194" cy="118" r="10" fill="#fff"/><circle cx="197" cy="83" r="6" fill="#141b33"/><circle cx="197" cy="117" r="6" fill="#141b33"/><circle cx="199" cy="80.500" r="2" fill="#fff"/><circle cx="199" cy="114.500" r="2" fill="#fff"/></g></g>`;
};

/** What it has in its hand: 50 × 66, from 24 150. */
const heartCard =
  '<rect x="24" y="150" width="50" height="66" rx="9" fill="#fff" stroke="#1a1040" stroke-width="4"/><path d="M49 170c5-9 17-5 15 5-1 8-10 13-15 18-5-5-14-10-15-18-2-10 10-14 15-5Z" fill="#ff3d7f"/>';

/** To put on the one that sits: a hat, glasses and a false moustache. */
export const disguise =
  '<path d="M66 32C70 2 88-10 104-4c6 3 26 3 32 0 16-6 34 6 38 36Z" fill="#1a1040"/><path d="M69 22h102l3 11H66Z" fill="#ff3d7f"/><path d="M44 38c20-12 132-12 152 0-14 9-138 9-152 0Z" fill="#1a1040"/><g fill="none" stroke="#1a1040" stroke-width="6"><circle cx="96" cy="60" r="21" fill="#ffffff55"/><circle cx="144" cy="60" r="21" fill="#ffffff55"/><path d="M117 58q3-4 6 0M75 56 60 52M165 56l15-4"/></g><path d="M120 104c-10-12-28-9-34 0-5 8-16 9-22 4 4 16 40 22 56 6 16 16 52 10 56-6-6 5-17 4-22-4-6-9-24-12-34 0Z" fill="#1a1040"/>';
/** And in its hand, a card with a question mark. */
export const question =
  '<rect x="24" y="150" width="50" height="66" rx="9" fill="#fff" stroke="#1a1040" stroke-width="4"/><path d="M40 173c0-13 19-13 19-1 0 8-9 8-9 15" fill="none" stroke="#ff3d7f" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="199" r="4" fill="#ff3d7f"/>';

/** A painter's hat, for the one that sits. */
export const beret =
  '<path d="M46 34C30 2 78-26 128-18c44 6 74 30 64 50-8 14-38 8-72 8s-62 8-74-6Z" fill="#ff3d7f"/><path d="M60 14C70-4 98-10 120-8" fill="none" stroke="#ff9bc0" stroke-width="8" stroke-linecap="round"/><path d="M128-16c0-4 2-7 6-8" fill="none" stroke="#1a1040" stroke-width="8" stroke-linecap="round"/><path d="M54 36c34-9 98-9 132 0" fill="none" stroke="#c81f5c" stroke-width="10" stroke-linecap="round"/>';
/** In its hand, to draw with. */
export const pencil =
  '<g transform="rotate(24 58 184)"><path d="M46 132h24v82H46Z" fill="#ffd21f"/><path d="M54 132h8v82h-8Z" fill="#f0a800"/><path d="M46 132h24v-14a6 6 0 0 0-6-6H52a6 6 0 0 0-6 6Z" fill="#ff6f9f"/><path d="M46 124h24v10H46Z" fill="#d9d0f5"/><path d="M46 214h24l-12 26Z" fill="#ffe3bd"/><path d="M53 229h10l-5 11Z" fill="#1a1040"/></g>';
/** A captain's hat, for the one that sits. */
export const cap =
  '<path d="M50 24C44-6 84-20 120-20s76 14 70 44c-30-12-110-12-140 0Z" fill="#fff"/><path d="M50 24C44-6 84-20 120-20" fill="none" stroke="#d9d0f5" stroke-width="5" stroke-linecap="round"/><path d="M52 20c34-12 102-12 136 0l-3 18c-32-10-98-10-130 0Z" fill="#1a1040"/><path d="M58 37c34-11 90-11 124 0 2 9-20 15-62 15S56 46 58 37Z" fill="#3a2a78"/><circle cx="120" cy="10" r="12" fill="#ffd21f"/><path d="M120 3v14M114 11c0 8 12 8 12 0M116 6h8" fill="none" stroke="#1a1040" stroke-width="2.600" stroke-linecap="round"/>';
/** In its hand, to shout with. */
export const megaphone =
  '<path d="M44 176 84 150v64L44 192Z" fill="#ff3d7f"/><ellipse cx="84" cy="182" rx="9" ry="33" fill="#1a1040"/><ellipse cx="85" cy="182" rx="5" ry="25" fill="#ff9bc0"/><rect x="28" y="174" width="18" height="20" rx="6" fill="#1a1040"/><path d="M46 194l4 18h-11l-4-18Z" fill="#1a1040"/>';

/** With a platypus at the window, and the tail of the screw on the left. 340 × 250. */
export const submarine = () =>
  '<path d="M196 62V30c0-9 5-14 14-14h16v15h-13v31Z" fill="#1a1040"/><circle cx="230" cy="23.500" r="9" fill="#9fe3ff" stroke="#1a1040" stroke-width="5"/>' +
  '<path d="M124 92c0-26 12-36 34-36h46c22 0 32 12 34 36Z" fill="#e0487c"/><path d="M150 72h56" stroke="#ff9bc0" stroke-width="7" stroke-linecap="round"/>' +
  '<path d="M44 158 14 120c-6-8 2-14 9-10l44 24Zm0 0L14 196c-6 8 2 14 9 10l44-24Z" fill="#1a1040"/><rect x="4" y="150" width="34" height="16" rx="8" fill="#5b3df0"/>' +
  '<path d="M40 158c0-46 58-76 142-76 92 0 150 30 150 76s-58 76-150 76c-84 0-142-30-142-76Z" fill="#ff6f9f"/>' +
  '<path d="M44 176c14 36 66 58 138 58 80 0 134-22 147-58-50 22-232 24-285 0Z" fill="#e0487c"/>' +
  '<path d="M92 104c30-14 86-18 130-13" fill="none" stroke="#ffc2d8" stroke-width="8" stroke-linecap="round"/>' +
  '<circle cx="252" cy="152" r="54" fill="#1a1040"/><circle cx="252" cy="152" r="45" fill="#9fe3ff"/>' +
  `<clipPath id="window"><circle cx="252" cy="152" r="45"/></clipPath><g clip-path="url(#window)"><g transform="translate(194 112) scale(.58)">${mug()}</g></g>` +
  '<path d="M222 124a42 42 0 0 1 18-13" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>' +
  '<circle cx="164" cy="152" r="21" fill="#1a1040"/><circle cx="164" cy="152" r="14" fill="#ffd21f"/><circle cx="104" cy="152" r="21" fill="#1a1040"/><circle cx="104" cy="152" r="14" fill="#ffd21f"/>' +
  '<g fill="#1a1040" opacity=".35"><circle cx="76" cy="128" r="4"/><circle cx="76" cy="180" r="4"/><circle cx="134" cy="206" r="4"/><circle cx="194" cy="212" r="4"/></g>';

/** Facing us, sitting, with something in its hand. 240 × 260. */
export const sitter = (c = {}) => {
  const {
    fur = '#5b3df0',
    dark = '#3f22c4',
    belly = '#a996ff',
    bill = '#ffb300',
    billDark = '#e07f00',
    ink = '#1a1040',
    held = heartCard,
  } = c;
  return `<g>
<clipPath id="t2"><path d="M166 222c4-44 22-104 54-104 34 0 34 66 10 96-16 20-46 26-64 8Z"/></clipPath>
<path d="M166 222c4-44 22-104 54-104 34 0 34 66 10 96-16 20-46 26-64 8Z" fill="${dark}"/>
<g clip-path="url(#t2)" stroke="${fur}" stroke-width="5" fill="none"><path d="M160 176l70 70M168 148l80 80M190 134l70 70M206 110l60 60M262 130l-90 90M240 112l-76 76M268 164l-70 70"/></g>
<path d="M120 14c44 0 66 34 70 84 3 40 14 60 10 94-4 36-34 52-80 52s-76-16-80-52c-4-34 7-54 10-94 4-50 26-84 70-84Z" fill="${fur}"/>
<path d="M120 142c34 0 50 22 50 52s-20 42-50 42-50-12-50-42 16-52 50-52Z" fill="${belly}"/>
<path d="M44 238c-6-14 8-24 26-22 20 2 34 12 34 24 0 8-8 10-14 6-4 8-16 8-20 1-6 6-22 4-26-9Z" fill="${bill}"/><path d="M196 238c6-14-8-24-26-22-20 2-34 12-34 24 0 8 8 10 14 6 4 8 16 8 20 1 6 6 22 4 26-9Z" fill="${bill}"/>
<path d="M62 230l6 14M84 230l4 12M178 230l-6 14M156 230l-4 12" stroke="${billDark}" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="97" cy="58" rx="15" ry="18" fill="#fff"/><ellipse cx="143" cy="58" rx="15" ry="18" fill="#fff"/>
<ellipse cx="101" cy="61" rx="8.500" ry="11" fill="${ink}"/><ellipse cx="139" cy="61" rx="8.500" ry="11" fill="${ink}"/><circle cx="104" cy="56" r="3.500" fill="#fff"/><circle cx="142" cy="56" r="3.500" fill="#fff"/>
<path d="M120 74c20 0 26 8 48 12 28 5 42 12 40 26-3 20-42 32-88 32s-85-12-88-32c-2-14 12-21 40-26 22-4 28-12 48-12Z" fill="${bill}"/>
<path d="M33 116c14 16 48 22 87 22s73-6 87-22c-2 20-40 34-87 34s-85-14-87-34Z" fill="${billDark}"/>
<ellipse cx="108" cy="92" rx="4" ry="3" fill="${billDark}"/><ellipse cx="132" cy="92" rx="4" ry="3" fill="${billDark}"/>
<g transform="rotate(-14 58 178)">${held}</g>
<path d="M54 146c-14 8-22 20-20 34" stroke="${dark}" stroke-width="19" stroke-linecap="round" fill="none"/>
<path d="M190 148c12 14 8 34-10 40" stroke="${dark}" stroke-width="17" stroke-linecap="round" fill="none"/></g>`;
};

/** Its face alone: the back of the album's cards, and the icon. 200 × 150. */
export const mug = (c = {}) => {
  const { fur = '#5b3df0', bill = '#ffb300', billDark = '#e07f00', ink = '#1a1040' } = c;
  return `<path d="M100 8c42 0 62 34 62 78v44H38V86c0-44 20-78 62-78Z" fill="${fur}"/><ellipse cx="78" cy="52" rx="15" ry="18" fill="#fff"/><ellipse cx="122" cy="52" rx="15" ry="18" fill="#fff"/><ellipse cx="81" cy="55" rx="8.500" ry="11" fill="${ink}"/><ellipse cx="119" cy="55" rx="8.500" ry="11" fill="${ink}"/><path d="M100 68c20 0 26 8 48 12 28 5 42 12 40 26-3 20-42 32-88 32s-85-12-88-32c-2-14 12-21 40-26 22-4 28-12 48-12Z" fill="${bill}"/><path d="M13 110c14 16 48 22 87 22s73-6 87-22c-2 20-40 34-87 34s-85-14-87-34Z" fill="${billDark}"/><ellipse cx="88" cy="86" rx="4" ry="3" fill="${billDark}"/><ellipse cx="112" cy="86" rx="4" ry="3" fill="${billDark}"/>`;
};

export const svg = (width, height, body, pad = 0) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${width + 2 * pad} ${height + 2 * pad}" ` +
  `width="${width + 2 * pad}" height="${height + 2 * pad}">${body}</svg>`;

/** With the white edge of a sticker. */
export const sticker = (width, height, body, edge) =>
  svg(
    width,
    height,
    `<filter id="edge" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" ` +
      `radius="${edge}" result="wide"/><feGaussianBlur in="wide" stdDeviation="1.2" result="soft"/><feComponentTransfer ` +
      `in="soft" result="crisp"><feFuncA type="linear" slope="6" intercept="-2.5"/></feComponentTransfer><feFlood ` +
      `flood-color="#fff"/><feComposite in2="crisp" operator="in" result="white"/><feMerge><feMergeNode in="white"/>` +
      `<feMergeNode in="SourceGraphic"/></feMerge></filter><g filter="url(#edge)">${body}</g>`,
    edge + 4,
  );
