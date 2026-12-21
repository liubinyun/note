import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { FloatingBall } from './components/FloatingBall';
import './styles/index.css';

const isBallWindow = window.location.hash === '#ball';

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isBallWindow ? <FloatingBall /> : <App />}</StrictMode>
);
