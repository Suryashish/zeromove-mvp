import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from "react-router-dom";
import './index.css'
import App from './App.tsx'
import { AppProviders } from './contexts/AppProviders'; // new provider wrapper
import { Analytics } from "@vercel/analytics/react"

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProviders>
        <App />
        <Analytics /> 
      </AppProviders>
    </BrowserRouter>
  </StrictMode>,
)
