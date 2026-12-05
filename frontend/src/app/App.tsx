import { useEffect } from 'react';
import { copy } from '../copy/en';
import { initTheme } from '../lib/theme';
import { Shell } from './Shell';

export function App(): React.JSX.Element {
  useEffect(() => {
    void initTheme();
  }, []);

  return (
    <Shell rail={<h2>{copy.shell.railHeading}</h2>}>
      <p role="status">{copy.shell.detailLoading}</p>
    </Shell>
  );
}
