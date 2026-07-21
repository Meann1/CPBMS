import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AppProviders } from './app/providers/AppProviders';
import { MOCK_API_ENABLED } from './services/api/apiConfig';
import './styles/app.css';

async function enableMockApi() {
  if (!MOCK_API_ENABLED) return;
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
