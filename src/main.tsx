import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/gabarito/wght.css';
import './ui/app.css';
import { App } from './ui/App.tsx';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
