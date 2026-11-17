/**
 * Punto de entrada de la aplicación React. Carga los estilos globales (Bootstrap, Bootstrap Icons, Highlight.js, App.css) y monta la aplicación.
 */
// src/main.jsx
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.min.css'
import 'highlight.js/styles/github-dark.min.css'
import './styles/app.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
