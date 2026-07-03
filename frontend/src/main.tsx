import React, { useState } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import SlideDeck from './components/slides/SlideDeck.tsx'
import './index.css'
import L from 'leaflet'

// Fix Leaflet default marker icon paths when using bundlers
delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const Root: React.FC = () => {
  const [showSlides, setShowSlides] = useState(
    window.location.hash === '#slides'
  );

  const openSlides = () => {
    window.location.hash = 'slides';
    setShowSlides(true);
  };
  const closeSlides = () => {
    window.location.hash = '';
    setShowSlides(false);
  };

  if (showSlides) return <SlideDeck onExit={closeSlides} />;
  return <App onOpenSlides={openSlides} />;
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
)
