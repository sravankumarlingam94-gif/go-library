import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

// Always run the newest published version: if the site has been updated since this page was
// loaded (or cached by the phone), reload once to pick it up.
;(async () => {
  try {
    const cur = [...document.scripts].map(x => x.src).find(x => /assets\/app-/.test(x)) || ''
    const html = await (await fetch('./index.html?nocache=' + Date.now(), { cache: 'no-store' })).text()
    const m = html.match(/assets\/app-[^"']+\.js/)
    if (m && cur && !cur.endsWith(m[0])) {
      const k = 'golib-reloaded-' + m[0]
      if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); location.reload() }
    }
  } catch { /* offline: keep running */ }
})()
