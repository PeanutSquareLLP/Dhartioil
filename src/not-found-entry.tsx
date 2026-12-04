// Standalone production 404 entry — same NotFoundPage as the SPA route.
import { createRoot } from 'react-dom/client';
import '@fontsource/lora/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import NotFoundPage from './components/NotFoundPage.tsx';

createRoot(document.getElementById('root')!).render(<NotFoundPage />);
