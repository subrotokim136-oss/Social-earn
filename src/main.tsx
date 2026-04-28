import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider } from './context/AuthContext';
import { StoryUploadProvider } from './context/StoryUploadContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <StoryUploadProvider>
        <App />
      </StoryUploadProvider>
    </AuthProvider>
  </StrictMode>,
);
