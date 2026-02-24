import './styles/globals.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { PermissionGate } from './components/shared/PermissionGate'

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <PermissionGate>
      <App />
    </PermissionGate>
  </React.StrictMode>
)
