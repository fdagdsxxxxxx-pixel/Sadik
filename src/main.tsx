import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Automatically register and update the service worker so the game launches smoothly from the Home Screen & offline
registerSW({immediate: true});

createRoot(document.getElementById('root')!).render(<App />);
