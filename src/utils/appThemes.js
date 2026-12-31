const THEME_STORAGE_KEY = 'love_space_app_theme_v1';

export const APP_THEMES = [
  {
    id: 'blush',
    name: 'Light Pink',
    swatch: 'linear-gradient(135deg, #fff5f8 0%, #f472b6 100%)',
  },
  {
    id: 'lavender',
    name: 'Lavender',
    swatch: 'linear-gradient(135deg, #f5f3ff 0%, #a78bfa 100%)',
  },
  {
    id: 'peach',
    name: 'Peach Sunset',
    swatch: 'linear-gradient(135deg, #fff7ed 0%, #fb923c 100%)',
  },
  {
    id: 'dark',
    name: 'Midnight Rose',
    swatch: 'linear-gradient(135deg, #1b1019 0%, #be185d 100%)',
  },
];

export function getSavedAppTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return APP_THEMES.some((t) => t.id === saved) ? saved : 'blush';
  } catch {
    return 'blush';
  }
}

export function applyAppTheme(themeId) {
  const valid = APP_THEMES.some((t) => t.id === themeId) ? themeId : 'blush';
  try {
    localStorage.setItem(THEME_STORAGE_KEY, valid);
    document.documentElement.setAttribute('data-theme', valid);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        valid === 'dark' ? '#160d14' : valid === 'lavender' ? '#f5f3ff' : valid === 'peach' ? '#fff7ed' : '#fff5f8'
      );
    }
  } catch {
    // ignore
  }
  return valid;
}
