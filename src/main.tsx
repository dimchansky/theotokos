import '@fontsource/pt-serif/400.css'
import '@fontsource/pt-sans/400.css'
import '@fontsource/pt-sans/700.css'
import './style.css'
import { createRoot } from 'react-dom/client'
import App from './App'
import { lang } from './content'

document.documentElement.lang = lang
const root = document.getElementById('root')
if (root) createRoot(root).render(<App />)
