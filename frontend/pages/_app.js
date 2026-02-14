import { useEffect } from 'react';
import { useStore } from '../lib/store';
import '../styles/globals.css';

function MyApp({ Component, pageProps }) {
  useEffect(() => {
    const store = useStore();
    store.hydrate();
  }, []);

  return <Component {...pageProps} />;
}

export default MyApp;
