import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Dashboard Demo mode badge uniqueness', () => {
  it('renders DemoModeBanner in AppShell and does not duplicate it in DashboardPage', () => {
    const appShellSource = readFileSync(
      resolve(process.cwd(), 'src/components/layout/AppShell.jsx'),
      'utf8'
    );
    const dashboardSource = readFileSync(
      resolve(process.cwd(), 'src/pages/DashboardPage.jsx'),
      'utf8'
    );

    expect(appShellSource).toContain('<DemoModeBanner');
    expect(dashboardSource).not.toContain('DemoModeBanner');
  });
});
