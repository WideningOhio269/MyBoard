import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Lets the test board's browser tab be told apart from the main board's.
const boardLabel = import.meta.env.VITE_BOARD_LABEL
if (boardLabel) document.title = `${boardLabel} - MyBoard`

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
