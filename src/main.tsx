import { createRoot } from 'react-dom/client';
import '@/i18n';
import App from '@/App.tsx';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { initMonitoring } from '@/lib/monitoring';
import '@/index.css';

initMonitoring();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
