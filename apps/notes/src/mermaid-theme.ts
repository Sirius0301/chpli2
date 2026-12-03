export type MermaidTheme = 'color' | 'minimal';

export const MERMAID_THEME_KEY = 'chpli2-mermaid-theme';

const THEMES: readonly MermaidTheme[] = ['color', 'minimal'];

export function readMermaidTheme(): MermaidTheme {
  try {
    const raw = localStorage.getItem(MERMAID_THEME_KEY);
    return THEMES.includes(raw as MermaidTheme) ? (raw as MermaidTheme) : 'color';
  } catch {
    return 'color';
  }
}

export function writeMermaidTheme(theme: MermaidTheme): void {
  try {
    localStorage.setItem(MERMAID_THEME_KEY, theme);
  } catch {
    /* preference persistence is best-effort */
  }
}

interface BranchPalette {
  bg: string;
  border: string;
  text: string;
  edge: string;
}

const COLOR_BRANCHES: readonly BranchPalette[] = [
  { bg: '#e0f2fe', border: '#7dd3fc', text: '#075985', edge: '#38bdf8' },
  { bg: '#dcfce7', border: '#86efac', text: '#166534', edge: '#4ade80' },
  { bg: '#fef3c7', border: '#fcd34d', text: '#92400e', edge: '#fbbf24' },
  { bg: '#ede9fe', border: '#c4b5fd', text: '#5b21b6', edge: '#a78bfa' },
  { bg: '#ffe4e6', border: '#fda4af', text: '#9f1239', edge: '#fb7185' },
  { bg: '#cffafe', border: '#67e8f9', text: '#155e75', edge: '#22d3ee' },
  { bg: '#ecfccb', border: '#bef264', text: '#3f6212', edge: '#a3e635' },
  { bg: '#ffedd5', border: '#fdba74', text: '#9a3412', edge: '#fb923c' },
  { bg: '#f3e8ff', border: '#d8b4fe', text: '#6b21a8', edge: '#c084fc' },
  { bg: '#ccfbf1', border: '#5eead4', text: '#115e59', edge: '#2dd4bf' },
  { bg: '#fef9c3', border: '#fde047', text: '#854d0e', edge: '#facc15' },
  { bg: '#e2e8f0', border: '#cbd5e1', text: '#334155', edge: '#94a3b8' },
];

const MINIMAL_BRANCHES: readonly BranchPalette[] = COLOR_BRANCHES.map(() => ({
  bg: '#ffffff',
  border: '#cbd5e1',
  text: '#334155',
  edge: '#94a3b8',
}));

/**
 * Mermaid's built-in mindmap theme renders flat gray boxes. This style is
 * injected into the generated SVG because Mermaid's own `<style>` uses id
 * selectors that an app-level stylesheet cannot reliably override.
 *
 * XMind-like qualities: dark central topic, branch-specific palettes, thick
 * colored root edges that taper with depth, pill nodes, no hard outlines.
 */
export function mindmapThemeCss(svgId: string, theme: MermaidTheme): string {
  const palette = theme === 'color' ? COLOR_BRANCHES : MINIMAL_BRANCHES;
  const root = `#${svgId}`;
  const rootFill = theme === 'color' ? '#111827' : '#0f172a';
  const nodeBg = theme === 'color' ? '#ffffff' : '#ffffff';
  const nodeBorder = theme === 'color' ? '#cbd5e1' : '#e2e8f0';

  let css = `
${root}{max-width:100%!important;}
${root} .mindmap-node{filter:drop-shadow(0 2px 3px rgba(15,23,42,.10));}
${root} .mindmap-node .node-bkg{background:${nodeBg}!important;stroke-width:1.25px!important;}
${root} .mindmap-node .node-line{stroke:transparent!important;}
${root} .mindmap-node .nodeLabel,
${root} .mindmap-node .nodeLabel p,
${root} .mindmap-node span{font-size:14px!important;line-height:1.25!important;}
${root} .mindmap-node.section-root .basic,
${root} .mindmap-node.section-root .node-bkg{fill:${rootFill}!important;stroke:${rootFill}!important;stroke-width:2px!important;}
${root} .mindmap-node.section-root .nodeLabel,
${root} .mindmap-node.section-root .nodeLabel p,
${root} .mindmap-node.section-root span{color:#ffffff!important;fill:#ffffff!important;font-size:14px!important;font-weight:700!important;}
${root} .edge{stroke-linecap:round!important;fill:none!important;}
${root} .edge-depth-1{stroke-width:6px!important;}
${root} .edge-depth-3{stroke-width:3.5px!important;}
${root} .edge-depth-5{stroke-width:2px!important;}
${root} .edge-depth-7{stroke-width:1.5px!important;}
`;
  palette.forEach(({ bg, border, text, edge }, index) => {
    css += `
${root} .mindmap-node.section-${index} .node-bkg{fill:${bg}!important;stroke:${border}!important;}
${root} .mindmap-node.section-${index} .nodeLabel,
${root} .mindmap-node.section-${index} .nodeLabel p,
${root} .mindmap-node.section-${index} span{color:${text}!important;fill:${text}!important;}
${root} .section-edge-${index}{stroke:${edge}!important;}
`;
  });
  return css;
}
