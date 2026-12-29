export const CHAT_THEMES = [
  {
    key: 'blush',
    name: 'Blush Dream',
    swatch: 'from-pink-200 via-rose-200 to-pink-300',
    bgClass: 'bg-gradient-to-b from-[#fff5f8] via-[#ffebf2] to-[#ffe1ec]',
    pattern: 'radial-gradient(rgba(236,72,153,0.09) 1px, transparent 1px)',
    patternSize: '18px 18px',
    dark: false,
  },
  {
    key: 'lavender',
    name: 'Lavender Mist',
    swatch: 'from-violet-200 via-purple-200 to-fuchsia-200',
    bgClass: 'bg-gradient-to-b from-[#f7f3ff] via-[#f0e9ff] to-[#ebe1ff]',
    pattern: 'radial-gradient(rgba(139,92,246,0.10) 1px, transparent 1px)',
    patternSize: '20px 20px',
    dark: false,
  },
  {
    key: 'peach',
    name: 'Sunset Peach',
    swatch: 'from-orange-200 via-amber-100 to-rose-200',
    bgClass: 'bg-gradient-to-b from-[#fff6ee] via-[#ffece0] to-[#ffe3db]',
    pattern: 'radial-gradient(rgba(249,115,22,0.09) 1px, transparent 1px)',
    patternSize: '22px 22px',
    dark: false,
  },
  {
    key: 'mint',
    name: 'Mint Breeze',
    swatch: 'from-emerald-200 via-teal-100 to-sky-200',
    bgClass: 'bg-gradient-to-b from-[#f0fdf8] via-[#e6fbf5] to-[#e0f5ff]',
    pattern: 'radial-gradient(rgba(16,185,129,0.09) 1px, transparent 1px)',
    patternSize: '20px 20px',
    dark: false,
  },
  {
    key: 'starry',
    name: 'Midnight Rose',
    swatch: 'from-slate-800 via-fuchsia-950 to-rose-900',
    bgClass: 'bg-gradient-to-b from-[#1a1026] via-[#261433] to-[#34162c]',
    pattern: 'radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px)',
    patternSize: '28px 28px',
    dark: true,
  },
];

export function getChatTheme(themeKey) {
  return CHAT_THEMES.find((t) => t.key === themeKey) || CHAT_THEMES[0];
}
