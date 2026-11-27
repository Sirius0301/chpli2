import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

type MermaidApi = typeof import('mermaid').default;

let mermaidPromise: Promise<MermaidApi> | null = null;

function token(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/** Lazy-loads Mermaid once and configures strict, theme-token rendering. */
function loadMermaid(): Promise<MermaidApi> {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then(({ default: mermaid }) => {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        suppressErrorRendering: true,
        theme: 'base',
        fontFamily: token('--chpli-font-family', 'system-ui, sans-serif'),
        themeVariables: {
          primaryColor: token('--chpli-primary-bg', '#e6f4ff'),
          primaryTextColor: token('--chpli-text', 'rgba(0,0,0,0.88)'),
          primaryBorderColor: token('--chpli-primary-border', '#91caff'),
          lineColor: token('--chpli-border', '#d9d9d9'),
          secondaryColor: token('--chpli-surface', '#ffffff'),
          tertiaryColor: token('--chpli-bg', '#f5f5f5'),
          fontFamily: token('--chpli-font-family', 'system-ui, sans-serif'),
        },
      });
      return mermaid;
    });
  }
  return mermaidPromise;
}

interface MermaidDiagramProps {
  chart: string;
}

/**
 * Renders one ```mermaid fenced block. The Markdown source remains the
 * single source of truth; only the preview/reading surfaces mount Mermaid.
 * Dynamic import keeps the (large) renderer out of the note editor's initial
 * bundle, and strict security mode prevents raw HTML labels.
 */
export default function MermaidDiagram({ chart }: MermaidDiagramProps) {
  const { t } = useTranslation();
  const hostRef = useRef<HTMLDivElement>(null);
  const renderSeq = useRef(0);
  const idRef = useRef(`mermaid-${Math.random().toString(36).slice(2)}`);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const seq = ++renderSeq.current;
    let cancelled = false;
    setState('loading');
    setMessage('');

    loadMermaid()
      .then((mermaid) => mermaid.render(idRef.current, chart))
      .then(({ svg, bindFunctions }) => {
        if (cancelled || seq !== renderSeq.current || !hostRef.current) return;
        hostRef.current.innerHTML = svg;
        bindFunctions?.(hostRef.current);
        setState('ready');
      })
      .catch((error: unknown) => {
        if (cancelled || seq !== renderSeq.current) return;
        setState('error');
        setMessage(error instanceof Error ? error.message : String(error));
      });

    return () => {
      cancelled = true;
    };
  }, [chart]);

  return (
    <div
      className={`mermaid-diagram mermaid-diagram--${state}`}
      data-testid="mermaid-diagram"
      data-state={state}
      role="img"
      aria-label={t('notes.diagram.label')}
      aria-busy={state === 'loading'}
    >
      {state === 'loading' && (
        <span className="mermaid-diagram__loading">{t('notes.diagram.loading')}</span>
      )}
      {state === 'error' && (
        <div className="mermaid-diagram__error" role="alert">
          <p>{t('notes.diagram.error')}</p>
          {message && <p className="mermaid-diagram__detail">{message}</p>}
          <pre>
            <code>{chart}</code>
          </pre>
        </div>
      )}
      <div ref={hostRef} className="mermaid-diagram__canvas" hidden={state !== 'ready'} />
    </div>
  );
}
