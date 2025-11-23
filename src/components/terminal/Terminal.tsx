import { useEffect, useState, useRef } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import clsx from 'clsx';
import './Terminal.css';

type TerminalLine = {
  type: 'input' | 'output' | 'system';
  content: string;
};

interface TerminalProps {
  sidebarPanelOpen?: boolean;
}

const TERMINAL_LINES: TerminalLine[] = [
  { type: 'system', content: 'Initializing Aptos Move workspace... done' },
  { type: 'input', content: 'aptos move compile --named-addresses default' },
  { type: 'output', content: 'Fetching dependencies from aptos-core Git...' },
  { type: 'output', content: 'Compiling package `sample_project` (0.4s)' },
  { type: 'output', content: 'Emitting bytecode to build/package/bytecode_modules' },
  { type: 'system', content: 'Build pipeline ready. Ship your modules!' }
];

export default function Terminal({ sidebarPanelOpen = false }: TerminalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [lines, setLines] = useState<TerminalLine[]>(TERMINAL_LINES);
  const screenRef = useRef<HTMLDivElement | null>(null);

  // Listen for Move IDE events and append to terminal
  useEffect(() => {
    const handler = (ev: Event) => {
      const ce = ev as CustomEvent;
      const detail = ce?.detail || {};
      const message = detail.message || String(detail);
      const level = detail.level || 'info';

      let type: TerminalLine['type'] = 'system';
      if (level === 'info') type = 'system';
      if (level === 'success') type = 'output';
      if (level === 'error') type = 'system';

      setLines(prev => [...prev, { type, content: message }]);
      // auto-open terminal when new message arrives
      setIsOpen(true);
    };

    window.addEventListener('move-ide-log', handler as EventListener);
    return () => window.removeEventListener('move-ide-log', handler as EventListener);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Auto-scroll to bottom whenever lines change or terminal opens
  useEffect(() => {
    const el = screenRef.current;
    if (!el) return;

    // Wait for the DOM to update then scroll
    const raf = requestAnimationFrame(() => {
      try {
        el.scrollTop = el.scrollHeight;
      } catch (e) {
        /* ignore */
      }
    });

    return () => cancelAnimationFrame(raf);
  }, [lines, isOpen]);

  const toggleTerminal = () => setIsOpen((prev) => !prev);

  return (
    <div 
      className="landing-terminal" 
      data-open={isOpen} 
      data-sidebar-open={sidebarPanelOpen}
    >
      <div className="landing-terminal__inner">
        <button
          type="button"
          className="landing-terminal__toggle"
          aria-expanded={isOpen}
          aria-controls="landing-terminal-body"
          onClick={toggleTerminal}
        >
          <div className="landing-terminal__toggle-content">
            <span className="landing-terminal__toggle-label">Terminal</span>
            <span className="landing-terminal__toggle-hint">
              {isOpen ? 'Press Esc to collapse' : 'Click to open'}
            </span>
          </div>
          {isOpen ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </button>
        <div className="landing-terminal__body" id="landing-terminal-body">
          <div className="landing-terminal__screen" ref={screenRef}>
            {lines.map((line, index) => (
              <div
                key={`${line.type}-${index}`}
                className={clsx('landing-terminal__line', {
                  'landing-terminal__line--input': line.type === 'input',
                  'landing-terminal__line--output': line.type === 'output',
                  'landing-terminal__line--system': line.type === 'system'
                })}
              >
                {line.type === 'input' ? (
                  <span className="landing-terminal__prompt">&gt;&gt;</span>
                ) : (
                  <span className="landing-terminal__prompt" aria-hidden="true">
                    {line.type === 'system' ? '**' : '--'}
                  </span>
                )}
                <p 
                  className="landing-terminal__text"
                  dangerouslySetInnerHTML={{ __html: line.content }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
