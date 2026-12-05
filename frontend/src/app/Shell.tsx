import type { ReactNode } from 'react';
import { copy } from '../copy/en';
import { AskAgent } from '../features/agent/AskAgent';
import './shell.css';

type Props = { rail: ReactNode; children: ReactNode };

/** Page frame: brand line, grant rail on the left, detail column beside it. */
export function Shell({ rail, children }: Props): React.JSX.Element {
  return (
    <div className="shell">
      <header className="shell-header">
        <span className="brand">{copy.appName}</span>
        <AskAgent />
      </header>
      <div className="shell-body">
        <nav className="rail" aria-label={copy.shell.railLabel}>
          {rail}
        </nav>
        <main className="detail">{children}</main>
      </div>
    </div>
  );
}
