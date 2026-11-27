import { createRoot } from 'react-dom/client';
import '@fontsource/cinzel/400.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/cinzel/900.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import './ui/styles/base.css';
import './ui/styles/card.css';
import './ui/styles/battle.css';
import './ui/styles/fx.css';
import './ui/styles/menus.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(<App />);
