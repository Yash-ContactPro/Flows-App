import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'; // Import TanStack Query
import './index.css';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

// Create a client instance
// This holds the cache for all your flows and API data
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Enterprise-grade defaults
      staleTime: 1000 * 60, // Data stays "fresh" for 1 minute
      gcTime: 1000 * 60 * 5, // Keep unused data in cache for 5 minutes
      retry: 2,             // Retry failed requests twice before showing error
      refetchOnWindowFocus: true, // Auto-sync when user returns to tab
    },
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>
);