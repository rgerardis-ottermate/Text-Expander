import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';

import { ElectronAPI } from '../preload';

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
