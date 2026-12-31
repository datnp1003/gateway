import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { language, t } from './lib/i18n.js'

document.documentElement.lang = language
document.title = t('Gateway · Admin console', 'Gateway · Trang quản trị')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
