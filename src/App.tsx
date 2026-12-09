import { HashRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './lib/auth'
import { Shell } from './ui'
import Library from './pages/Library'
import DocView from './pages/DocView'
import Add from './pages/Add'
import Login from './pages/Login'
export default function App() {
  return <AuthProvider><HashRouter><Shell><Routes>
    <Route path="/" element={<Library />} />
    <Route path="/mine" element={<Library mine />} />
    <Route path="/d/:id" element={<DocView />} />
    <Route path="/add" element={<Add />} />
    <Route path="/login" element={<Login />} />
    <Route path="*" element={<Library />} />
  </Routes></Shell></HashRouter></AuthProvider>
}
