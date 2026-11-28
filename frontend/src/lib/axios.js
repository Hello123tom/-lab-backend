import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
})
// const api = axios.create({
//   baseURL: 'https://lab-backend-production-eb89.up.railway.app',
// })

// Request interceptor — attach token
api.interceptors.request.use((config) => {
  const stored = localStorage.getItem('lab_auth')
  if (stored) {
    const { token } = JSON.parse(stored)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  return config
})

// Response interceptor — hard kick on 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('lab_auth')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api
