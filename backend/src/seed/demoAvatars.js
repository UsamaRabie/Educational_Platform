// Illustrated demo portraits for the seeded teachers.
//
// These are flat vector illustrations, not photographs of real people: the demo
// teachers are fake accounts, so they must not wear a stranger's face. Each one
// is a small SVG built from the same parts with different age, hair, clothing
// and background, then stored as a data URI in the user's `avatar` field, which
// is exactly where a real uploaded photo lands. A teacher who uploads a real
// photo from the profile screen simply replaces this value.

const hairBack = ({ hair, headRx, headRy, style }) => {
  if (style !== 'long' && style !== 'wavy') return '';
  const half = headRx + 8;
  return `<path d="M${80 - half} 74 C${80 - half} 40 ${80 - 18} 22 80 22 C${80 + 18} 22 ${80 + half} 40 ${80 + half} 74 L${80 + half} 124 C${80 + half - 6} 124 ${80 + half - 10} 108 ${80 + half - 10} 88 L${80 - half + 10} 88 C${80 - half + 10} 108 ${80 - half + 6} 124 ${80 - half} 124 Z" fill="${hair}"/>`;
};

const hairCap = ({ hair, headRx, headRy, style }) => {
  const crown = 60 - headRy;
  const half = headRx + 1.5;
  const dome = `<path d="M${80 - half} 76 C${80 - half} ${crown + 14} ${80 - 12} ${crown} 80 ${crown} C${80 + 12} ${crown} ${80 + half} ${crown + 14} ${80 + half} 76 L${80 + half - 1} 76 C${80 + half - 1} ${crown + 26} ${80 + 10} ${crown + 20} 80 ${crown + 20} C${80 - 10} ${crown + 20} ${80 - half + 1} ${crown + 26} ${80 - half + 1} 76 Z" fill="${hair}"/>`;
  if (style === 'sidePart') {
    return `${dome}<path d="M${80 - headRx + 2} ${crown + 22} C${80 - headRx + 4} ${crown + 12} ${80 + 4} ${crown + 8} ${80 + headRx - 2} ${crown + 18} C${80 + 8} ${crown + 14} ${80 - 10} ${crown + 16} ${80 - headRx + 2} ${crown + 22} Z" fill="${hair}"/>`;
  }
  return dome;
};

const hijab = ({ color, shade, headRx, headRy }) => {
  const top = 60 - headRy - 5;
  const half = headRx + 8;
  return `<path d="M80 ${top} C${80 + half} ${top} ${80 + half + 4} ${top + 30} ${80 + half + 4} 78 C${80 + half + 4} 100 ${80 + half - 2} 112 ${80 + half - 10} 124 L${80 - half + 10} 124 C${80 - half + 2} 112 ${80 - half - 4} 100 ${80 - half - 4} 78 C${80 - half - 4} ${top + 30} ${80 - half} ${top} 80 ${top} Z" fill="${color}"/>
    <ellipse cx="80" cy="70" rx="${headRx + 1.5}" ry="${headRy + 0.5}" fill="none" stroke="${shade}" stroke-width="2.5" opacity="0.85"/>`;
};

const neck = ({ skin, shade }) => `
  <rect x="70" y="92" width="20" height="22" rx="9" fill="${shade}"/>
  <rect x="70" y="92" width="20" height="12" rx="6" fill="${skin}"/>`;

const torso = ({ clothing, clothingShade, collar, neckline = 'v' }) => `
  <path d="M16 160 C16 124 44 108 80 108 C116 108 144 124 144 160 Z" fill="${clothing}"/>
  ${
    neckline === 'v'
      ? `<path d="M80 108 C92 108 100 114 104 124 L80 142 L56 124 C60 114 68 108 80 108 Z" fill="${clothingShade}"/>`
      : `<path d="M80 108 C92 108 102 112 108 120 C98 132 62 132 52 120 C58 112 68 108 80 108 Z" fill="${clothingShade}"/>`
  }
  ${
    collar
      ? `<path d="M68 110 L80 124 L92 110 L98 114 L80 134 L62 114 Z" fill="#FFFFFF" opacity="0.92"/>`
      : ''
  }`;

const face = ({ skin, headRx, headRy }) => `
  <ellipse cx="80" cy="70" rx="${headRx}" ry="${headRy}" fill="${skin}"/>
  <ellipse cx="80" cy="73" rx="${headRx}" ry="${headRy - 2}" fill="${skin}"/>
  <circle cx="${80 - headRx}" cy="72" r="4.4" fill="${skin}"/>
  <circle cx="${80 + headRx}" cy="72" r="4.4" fill="${skin}"/>`;

const features = ({
  hair,
  shade,
  glasses,
  moustache,
  beard,
  smile = 1,
  eyeR = 2.8,
  browW = 2.4,
  eyeGap = 10,
  headRy,
}) => {
  const eyeY = 66;
  const mouthY = 66 + headRy * 0.62;
  const eyes = `
    <circle cx="${80 - eyeGap}" cy="${eyeY}" r="${eyeR}" fill="#2B2118"/>
    <circle cx="${80 + eyeGap}" cy="${eyeY}" r="${eyeR}" fill="#2B2118"/>
    <circle cx="${81 - eyeGap}" cy="${eyeY - 1}" r="1" fill="#FFFFFF" opacity="0.85"/>
    <circle cx="${81 + eyeGap}" cy="${eyeY - 1}" r="1" fill="#FFFFFF" opacity="0.85"/>`;
  const brows = `
    <path d="M${80 - eyeGap - 6} ${eyeY - 8} Q${80 - eyeGap} ${eyeY - 11} ${80 - eyeGap + 6} ${eyeY - 8}" stroke="${hair}" stroke-width="${browW}" fill="none" stroke-linecap="round"/>
    <path d="M${80 + eyeGap - 6} ${eyeY - 8} Q${80 + eyeGap} ${eyeY - 11} ${80 + eyeGap + 6} ${eyeY - 8}" stroke="${hair}" stroke-width="${browW}" fill="none" stroke-linecap="round"/>`;
  const nose = `<path d="M80 ${eyeY + 4} L80 ${eyeY + 11} Q80 ${eyeY + 13} 83 ${eyeY + 13}" stroke="${shade}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  const mouth = `<path d="M${80 - 7} ${mouthY} Q80 ${mouthY + 4 * smile} ${80 + 7} ${mouthY}" stroke="#B4635B" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  const glass = glasses
    ? `<g stroke="#3A3A3A" stroke-width="2" fill="none" opacity="0.9">
         <rect x="${80 - eyeGap - 10}" y="${eyeY - 8}" width="20" height="16" rx="5"/>
         <rect x="${80 + eyeGap - 10}" y="${eyeY - 8}" width="20" height="16" rx="5"/>
         <path d="M${80 - eyeGap + 10} ${eyeY} L${80 + eyeGap - 10} ${eyeY}"/>
         <path d="M${80 - eyeGap - 10} ${eyeY - 1} L${80 - eyeGap - 17} ${eyeY + 1}"/>
         <path d="M${80 + eyeGap + 10} ${eyeY - 1} L${80 + eyeGap + 17} ${eyeY + 1}"/>
       </g>`
    : '';
  const tache = moustache
    ? `<path d="M${80 - 10} ${mouthY - 6} Q80 ${mouthY - 10} ${80 + 10} ${mouthY - 6} Q80 ${mouthY - 3} ${80 - 10} ${mouthY - 6} Z" fill="${hair}" opacity="0.92"/>`
    : '';
  const chin = beard
    ? `<path d="M${80 - 24} 74 C${80 - 24} 100 ${80 - 12} 106 80 106 C${80 + 12} 106 ${80 + 24} 100 ${80 + 24} 74 C${80 + 22} 94 ${80 + 12} 98 80 98 C${80 - 12} 98 ${80 - 22} 94 ${80 - 24} 74 Z" fill="${hair}" opacity="0.95"/>`
    : '';
  return `${chin}${eyes}${brows}${nose}${tache}${mouth}${glass}`;
};

const portrait = (config) => {
  const {
    skin,
    shade,
    hair = '#2B2118',
    hairStyle = 'short',
    hijabColors = null,
    clothing,
    clothingShade,
    background,
    backgroundAccent,
    glasses = false,
    moustache = false,
    beard = false,
    collar = false,
    earrings = null,
    smile = 1,
    headRx = 25,
    headRy = 29,
    eyeR = 2.8,
    browW = 2.4,
    eyeGap = 10,
    neckline = 'v',
  } = config;

  const parts = [
    `<rect width="160" height="160" fill="${background}"/>`,
    `<circle cx="132" cy="26" r="30" fill="${backgroundAccent}" opacity="0.55"/>`,
    `<circle cx="24" cy="140" r="24" fill="${backgroundAccent}" opacity="0.35"/>`,
    neck({ skin, shade }),
    torso({ clothing, clothingShade, collar, neckline }),
    hijabColors ? '' : hairBack({ hair, headRx, headRy, style: hairStyle }),
    face({ skin, headRx, headRy }),
    hijabColors
      ? hijab({ color: hijabColors[0], shade: hijabColors[1], headRx, headRy })
      : hairCap({ hair, headRx, headRy, style: hairStyle }),
    features({ hair, shade, glasses, moustache, beard, smile, eyeR, browW, eyeGap, headRy }),
    earrings
      ? `<circle cx="${80 - headRx - 1}" cy="82" r="2.4" fill="${earrings}"/><circle cx="${80 + headRx + 1}" cy="82" r="2.4" fill="${earrings}"/>`
      : '',
  ];

  return `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">${parts.filter(Boolean).join('')}</svg>`;
};

export const DEMO_PORTRAITS = {
  ahmed: portrait({
    skin: '#E3B189',
    shade: '#CE9A73',
    hair: '#241B14',
    hairStyle: 'short',
    beard: true,
    clothing: '#0F766E',
    clothingShade: '#0B5A54',
    background: '#FDF3E4',
    backgroundAccent: '#F2DCC0',
    smile: 0.8,
    headRx: 26,
    headRy: 30,
    browW: 3,
    eyeGap: 10.5,
  }),
  fatima: portrait({
    skin: '#EBC49E',
    shade: '#D6A97F',
    hijabColors: ['#1F4E79', '#2C6395'],
    clothing: '#C8802E',
    clothingShade: '#A96721',
    background: '#EAF2F8',
    backgroundAccent: '#CFE0EE',
    glasses: true,
    headRx: 23,
    headRy: 28,
    eyeR: 3.1,
    browW: 2,
    eyeGap: 9,
    neckline: 'round',
  }),
  khalid: portrait({
    skin: '#D2A075',
    shade: '#B98A61',
    hair: '#6E6558',
    hairStyle: 'short',
    moustache: true,
    glasses: true,
    collar: true,
    clothing: '#22314A',
    clothingShade: '#182437',
    background: '#F1F1EE',
    backgroundAccent: '#DCDCD6',
    smile: 0.6,
    headRx: 27,
    headRy: 31,
    eyeR: 2.5,
    browW: 3.4,
    eyeGap: 11,
  }),
  mona: portrait({
    skin: '#F0C9A4',
    shade: '#DBB089',
    hair: '#3A2A20',
    hairStyle: 'long',
    clothing: '#D6588C',
    clothingShade: '#B84674',
    background: '#EAF6EF',
    backgroundAccent: '#CFE9D8',
    earrings: '#E8B84B',
    headRx: 24,
    headRy: 28,
    eyeR: 3,
    eyeGap: 9.5,
    neckline: 'round',
  }),
  reem: portrait({
    skin: '#DCA97F',
    shade: '#C48F66',
    hijabColors: ['#7B3F61', '#93507A'],
    clothing: '#2F7D5D',
    clothingShade: '#246247',
    background: '#FBF1E7',
    backgroundAccent: '#EEDCC9',
    smile: 0.9,
    headRx: 23,
    headRy: 28,
    eyeR: 2.7,
    browW: 2.1,
    eyeGap: 9,
  }),
};

export const demoAvatarDataUri = (key) => {
  const svg = DEMO_PORTRAITS[key];
  if (!svg) throw new Error(`unknown demo portrait: ${key}`);
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
};

export default DEMO_PORTRAITS;
