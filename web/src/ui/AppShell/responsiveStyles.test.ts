import { describe, expect, it } from 'vitest';
import topBarCss from './TopBar.module.css?raw';
import bottomNavCss from './BottomNav.module.css?raw';
import workoutsCss from '../../features/workouts/Workouts.module.css?raw';

describe('mobile layout styles', () => {
  it('hides the desktop top navigation at the bottom-nav breakpoint', () => {
    expect(topBarCss).toMatch(
      /@media\s*\(max-width:\s*767px\)[\s\S]*?\.nav\s*\{[^}]*display:\s*none/,
    );
  });

  it('fits the five bottom entries and lets long workout content wrap', () => {
    expect(bottomNavCss).toMatch(/grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/);
    expect(bottomNavCss).toMatch(/\.item\s*\{[^}]*min-width:\s*0/);
    expect(bottomNavCss).toMatch(/env\(safe-area-inset-bottom\)/);
    expect(workoutsCss).toMatch(/\.sessionActions\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(workoutsCss).toMatch(/\.sessionActions\s*>\s*button\s*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(workoutsCss).toMatch(/\.notes\s*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(workoutsCss).toMatch(/\.sessionHeading\s+h3\s*\{[^}]*overflow-wrap:\s*anywhere/);
  });
});
