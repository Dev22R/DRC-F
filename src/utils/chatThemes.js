export const CHAT_THEMES = [
  {
    key: 'blush',
    name: 'Blush Dream',
    swatch: 'from-pink-200 via-rose-200 to-pink-300',
    bgColor: '#ffebf2',
    bgGradient: 'linear-gradient(180deg, #fff5f8 0%, #ffe6ef 50%, #ffd6e5 100%)',
    pattern: 'radial-gradient(rgba(236,72,153,0.12) 1px, transparent 1px)',
    patternSize: '18px 18px',
    dark: false,
  },
  {
    key: 'lavender',
    name: 'Lavender Mist',
    swatch: 'from-violet-200 via-purple-200 to-fuchsia-200',
    bgColor: '#eee5ff',
    bgGradient: 'linear-gradient(180deg, #f6f0ff 0%, #ebe0ff 50%, #dfd0ff 100%)',
    pattern: 'radial-gradient(rgba(139,92,246,0.14) 1px, transparent 1px)',
    patternSize: '20px 20px',
    dark: false,
  },
  {
    key: 'peach',
    name: 'Sunset Peach',
    swatch: 'from-orange-200 via-amber-100 to-rose-200',
    bgColor: '#ffe7dc',
    bgGradient: 'linear-gradient(180deg, #fff5ec 0%, #ffe4d1 50%, #ffd6cc 100%)',
    pattern: 'radial-gradient(rgba(249,115,22,0.12) 1px, transparent 1px)',
    patternSize: '22px 22px',
    dark: false,
  },
  {
    key: 'mint',
    name: 'Mint Breeze',
    swatch: 'from-emerald-200 via-teal-100 to-sky-200',
    bgColor: '#dffaf2',
    bgGradient: 'linear-gradient(180deg, #effef9 0%, #d8f8ee 50%, #cfefff 100%)',
    pattern: 'radial-gradient(rgba(16,185,129,0.13) 1px, transparent 1px)',
    patternSize: '20px 20px',
    dark: false,
  },
  {
    key: 'starry',
    name: 'Midnight Rose',
    swatch: 'from-slate-800 via-fuchsia-950 to-rose-900',
    bgColor: '#1a1026',
    bgGradient: 'linear-gradient(180deg, #160c22 0%, #241232 50%, #36152c 100%)',
    pattern: 'radial-gradient(rgba(255,255,255,0.22) 1.2px, transparent 1.2px)',
    patternSize: '26px 26px',
    dark: true,
  },
];

export function getChatTheme(themeKey) {
  return CHAT_THEMES.find((t) => t.key === themeKey) || CHAT_THEMES[0];
}
