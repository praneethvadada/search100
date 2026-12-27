import type { CSSProperties } from 'react';

/**
 * Each kind of place has its own colour, so a page tells you at a glance whether you are
 * looking at a school, a college or a coaching centre. Every `strong` colour carries white
 * text at 4.5:1 or better; `soft` is the tint behind dark text.
 */
export type CategoryTheme = { key: string; strong: string; soft: string };

const THEMES = {
  school: { key: 'school', strong: '#0D3B3E', soft: '#EDF4F3' },
  preschool: { key: 'preschool', strong: '#be185d', soft: '#fdebf3' },
  college: { key: 'college', strong: '#2F7F80', soft: '#CBE3E0' },
  coaching: { key: 'coaching', strong: '#A53B0A', soft: '#FFE9CB' },
  skills: { key: 'skills', strong: '#0f766e', soft: '#e3f5f2' },
  services: { key: 'services', strong: '#43605F', soft: '#EDF4F3' },
} satisfies Record<string, CategoryTheme>;

/** Takes a category slug ("jee-coaching") or a card's label ("JEE coaching centre"). */
export function categoryTheme(slugOrLabel: string): CategoryTheme {
  const slug = slugOrLabel.toLowerCase();
  if (slug === 'schools' || slug === 'school') return THEMES.school;
  if (slug.startsWith('preschool')) return THEMES.preschool;
  if (slug.includes('college')) return THEMES.college;
  if (slug.includes('coaching') || slug.includes('tuition')) return THEMES.coaching;
  if (slug.includes('language') || slug.includes('computer')) return THEMES.skills;
  return THEMES.services;
}

/** Sets --cat and --cat-soft, used by classes such as bg-(--cat) and text-(--cat). */
export function themeStyle(slug: string): CSSProperties {
  const theme = categoryTheme(slug);
  return { '--cat': theme.strong, '--cat-soft': theme.soft } as CSSProperties;
}
