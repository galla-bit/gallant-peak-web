import React from 'react';
import ReactDOM from 'react-dom/client';
import {HashRouter} from 'react-router-dom';
import App from './App';
import './styles.css';
import {normalizeRetailerCallback} from './retailer/bootstrap';

normalizeRetailerCallback();

if (import.meta.env.VITE_DROP_ADMIN_ENABLED === 'true') {
  const manifest = document.createElement('link');
  manifest.rel = 'manifest';
  manifest.href = `${import.meta.env.BASE_URL}control.webmanifest`;
  document.head.appendChild(manifest);

  const icon = document.createElement('link');
  icon.rel = 'apple-touch-icon';
  icon.href = `${import.meta.env.BASE_URL}control-artwork-icon-v2.png`;
  document.head.appendChild(icon);

  const capable = document.createElement('meta');
  capable.name = 'apple-mobile-web-app-capable';
  capable.content = 'yes';
  document.head.appendChild(capable);

  const title = document.createElement('meta');
  title.name = 'apple-mobile-web-app-title';
  title.content = 'GP Control';
  document.head.appendChild(title);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <App/>
    </HashRouter>
  </React.StrictMode>
);
