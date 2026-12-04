import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/lora/latin-500.css';
import '@fontsource/lora/latin-600.css';
import '@fontsource/marcellus/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-800.css';
import App from './App.tsx';
import NotFoundPage from './components/NotFoundPage.tsx';
import './index.css';

function isHomePath(pathname: string): boolean {
  return pathname === '/' || pathname === '' || pathname === '/index.html';
}

function RootRouter() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (!isHomePath(pathname)) {
    return (
      <NotFoundPage
        onGoHome={() => {
          window.history.pushState({}, '', '/');
          setPathname('/');
        }}
      />
    );
  }

  return <App />;
}

createRoot(document.getElementById('root')!).render(<RootRouter />);
