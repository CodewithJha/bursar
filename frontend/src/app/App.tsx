import { useEffect } from 'react';
import { copy } from '../copy/en';
import { initTheme } from '../lib/theme';

export function App(): React.JSX.Element {
  useEffect(() => {
    void initTheme();
  }, []);

  return (
    <main>
      <h1>{copy.appName}</h1>
    </main>
  );
}
