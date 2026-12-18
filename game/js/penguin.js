// penguin.js — hand-drawn SVG penguins: the sailor hero and the three rivals.

/**
 * A penguin portrait as inline SVG. `hat`: sailor | bandana | captain |
 * admiral | none. `mood`: happy | stern | dizzy.
 */
export function penguinSvg({ hat = 'sailor', body = '#22364e', mood = 'happy' } = {}) {
  const eyes = mood === 'dizzy'
    ? '<path d="M38 44 l7 7 M45 44 l-7 7 M56 44 l7 7 M63 44 l-7 7" stroke="#16283c" stroke-width="3" stroke-linecap="round"/>'
    : `<circle cx="42" cy="47" r="4.4" fill="#16283c"/><circle cx="59" cy="47" r="4.4" fill="#16283c"/>
       <circle cx="43.6" cy="45.4" r="1.5" fill="#fff"/><circle cx="60.6" cy="45.4" r="1.5" fill="#fff"/>`;
  const brows = mood === 'stern'
    ? '<path d="M34 38 l13 4 M67 38 l-13 4" stroke="#16283c" stroke-width="3.4" stroke-linecap="round"/>'
    : '';
  const hats = {
    sailor: `<path d="M26 30 Q50 8 74 30 L70 36 Q50 26 30 36 Z" fill="#fdfdf8" stroke="#c9d4de" stroke-width="2"/>
             <rect x="29" y="33" width="42" height="6" rx="3" fill="#1e5f9e"/>
             <circle cx="50" cy="24" r="4" fill="#e8b34b"/>`,
    bandana: `<path d="M25 34 Q50 10 75 34 L75 40 Q50 30 25 40 Z" fill="#c93b32"/>
              <circle cx="38" cy="27" r="2.6" fill="#ffd9d4"/><circle cx="56" cy="22" r="2.6" fill="#ffd9d4"/>
              <path d="M73 36 q10 4 8 14 q-7-2-10-8 Z" fill="#a82e27"/>`,
    captain: `<path d="M24 36 Q50 6 76 36 L72 42 Q50 32 28 42 Z" fill="#173650"/>
              <rect x="27" y="38" width="46" height="6" rx="3" fill="#0e2438"/>
              <path d="M42 24 h16 l-3 7 h-10 Z" fill="#e8b34b"/>
              <circle cx="50" cy="20" r="3.4" fill="#e8b34b"/>`,
    admiral: `<path d="M22 38 Q50 2 78 38 L73 44 Q50 33 27 44 Z" fill="#101f3d"/>
              <rect x="26" y="40" width="48" height="6" rx="3" fill="#e8b34b"/>
              <path d="M50 12 l3.2 6.4 7 .8 -5.2 4.8 1.4 6.9 -6.4-3.6 -6.4 3.6 1.4-6.9 -5.2-4.8 7-.8 Z" fill="#ffd873"/>`,
    none: '',
  };
  return `<svg viewBox="0 0 100 100" role="img" aria-label="penguin">
    <ellipse cx="50" cy="94" rx="30" ry="5" fill="rgba(0,0,0,.25)"/>
    <path d="M18 58 Q6 70 14 84 Q24 76 26 64 Z" fill="${body}"/>
    <path d="M82 58 Q94 70 86 84 Q76 76 74 64 Z" fill="${body}"/>
    <ellipse cx="50" cy="60" rx="31" ry="36" fill="${body}"/>
    <ellipse cx="50" cy="66" rx="20" ry="27" fill="#fdfdf6"/>
    <ellipse cx="38" cy="94" rx="9" ry="4" fill="#f29b38"/>
    <ellipse cx="62" cy="94" rx="9" ry="4" fill="#f29b38"/>
    ${eyes}${brows}
    <path d="M43 55 Q50 51 57 55 Q53 63 50 63 Q47 63 43 55 Z" fill="#f29b38"/>
    <circle cx="33" cy="56" r="4.6" fill="#ffb3a0" opacity=".75"/>
    <circle cx="67" cy="56" r="4.6" fill="#ffb3a0" opacity=".75"/>
    ${hats[hat] || ''}
  </svg>`;
}

export const HERO = { hat: 'sailor', body: '#22364e', mood: 'happy' };
