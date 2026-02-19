import React, { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import router from './routes/router'
import { useAuth } from './context/AuthContext'
import { initAuthStorageGuard } from './utils/authStorageGuard'

const App = () => {
  const { logout } = useAuth();

    useEffect(() => {
    initAuthStorageGuard(logout);
  }, [logout]);

  return (
    <RouterProvider router={router} />
  )
}

export default App