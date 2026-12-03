import { describe, expect, it } from 'vitest';
import { mindmapThemeCss } from '../mermaid-theme';

describe('Mermaid mindmap themes (N-11 follow-up)', () => {
  it('builds a colored branch palette and a neutral minimal palette', () => {
    const color = mindmapThemeCss('map', 'color');
    expect(color).toContain('fill:#e0f2fe!important');
    expect(color).toContain('stroke:#38bdf8!important');
    const minimal = mindmapThemeCss('map', 'minimal');
    expect(minimal).toContain('fill:#ffffff!important');
    expect(minimal).not.toContain('#e0f2fe');
  });
});
