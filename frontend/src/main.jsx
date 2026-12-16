/**
 * Punto de entrada de la aplicación React. Carga fuentes locales, estilos e inicia el árbol.
 */
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/600.css'
import '@fontsource/silkscreen/400.css'
import 'bootstrap-icons/font/bootstrap-icons.min.css'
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
