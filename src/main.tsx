import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/ErrorBoundary';
import { registerHvslotServiceWorker } from './services/alertService';
import App from './App.tsx';
import './index.css';

void registerHvslotServiceWorker();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
