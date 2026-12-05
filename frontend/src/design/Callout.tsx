type Props = {
  tone?: 'info' | 'warning' | 'error';
  lead: string;
  children: React.ReactNode;
  action?: React.ReactNode;
};

/** A ruled note: semantic rule, bold lead word, no tinted box. Errors are announced at once. */
export function Callout({ tone = 'info', lead, children, action }: Props): React.JSX.Element {
  return (
    <div className="callout" data-tone={tone} role={tone === 'error' ? 'alert' : undefined}>
      <div>
        <strong>{lead}</strong> {children}
      </div>
      {action}
    </div>
  );
}
