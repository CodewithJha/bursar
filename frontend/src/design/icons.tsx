type Props = { size?: number };

const DEFAULT_SIZE = 16;

function Icon({
  size = DEFAULT_SIZE,
  children,
}: Props & { children: React.ReactNode }): React.JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function PlusIcon(props: Props): React.JSX.Element {
  return (
    <Icon {...props}>
      <path d="M8 2v12M2 8h12" />
    </Icon>
  );
}

export function WarningIcon(props: Props): React.JSX.Element {
  return (
    <Icon {...props}>
      <path d="M8 2 14.5 13.5h-13zM8 6.5v3.5M8 11.5v.5" />
    </Icon>
  );
}

export function InfoIcon(props: Props): React.JSX.Element {
  return (
    <Icon {...props}>
      <path d="M2.5 2.5h11v11h-11zM8 7v4.5M8 4.5v.5" />
    </Icon>
  );
}
