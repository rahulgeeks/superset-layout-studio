import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import DashboardViewer from './pages/DashboardViewer'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 1000 * 60 * 5 } },
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <Routes>
        <Route path="/"       element={<App />} />
        <Route path="/view"   element={<DashboardViewer />} />
        <Route path="/view/:encoded" element={<DashboardViewer />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>
)
