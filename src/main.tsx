import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AppProviders } from './app/providers/AppProviders';
import './styles/app.css';

async function enableMockApi() {
  if (String(import.meta.env.VITE_ENABLE_MOCK_API ?? 'true').toLowerCase() !== 'true') return;
  const { startMockWorker } = await import('./mocks/browser');
  await startMockWorker();
}

void enableMockApi().then(() => {
  const root = document.getElementById('root');
  if (!root) throw new Error('Không tìm thấy phần tử gốc của ứng dụng.');
  createRoot(root).render(
    <StrictMode>
      <AppProviders>
        <App />
      </AppProviders>
    </StrictMode>,
  );
});
