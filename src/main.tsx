import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/ErrorBoundary';
import { registerHvslotServiceWorker } from './services/alertService';
import { RootRouter } from './RootRouter';
import './index.css';

void registerHvslotServiceWorker();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <RootRouter />
  </ErrorBoundary>
);
