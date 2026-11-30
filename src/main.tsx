import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { seedSampleData } from './maps/sampleJourneys';
import './styles/app.css';
import './styles/maps.css';

if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('seed')) {
  seedSampleData();
  window.history.replaceState(null, '', window.location.pathname);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
