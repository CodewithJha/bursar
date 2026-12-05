import { useEffect, useState } from 'react';
import { copy } from '../copy/en';
import { ping } from '../lib/api';

export function App(): React.JSX.Element {
  const [message, setMessage] = useState<string>(copy.pingLoading);

  useEffect(() => {
    ping()
      .then((data) => {
        setMessage(`${copy.pingOk} ${data}`);
      })
      .catch(() => {
        setMessage(copy.pingFailed);
      });
  }, []);

  return (
    <main>
      <h1>{copy.appName}</h1>
      <p role="status">{message}</p>
    </main>
  );
}
