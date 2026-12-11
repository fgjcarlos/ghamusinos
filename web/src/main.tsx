import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './AppRoutes';
import { AuthRoot } from './auth';
import { UpdatePrompt } from './pwa';
import './styles/fonts.css';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthRoot>
        <AppRoutes />
      </AuthRoot>
      <UpdatePrompt />
    </BrowserRouter>
  </StrictMode>,
);
