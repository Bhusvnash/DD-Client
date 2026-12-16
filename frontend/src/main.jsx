/**
 * Punto de entrada de la aplicación React. Carga iconos Phosphor y estilos, e inicia el árbol.
 */
import '@phosphor-icons/web/duotone'
import 'highlight.js/styles/github-dark.min.css'
import './styles/app.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)
