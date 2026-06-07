import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import api from '../lib/axios'

const Login = () => {
  const navigate = useNavigate()
  const { login } = useAuth()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  const validate = () => {
    const errors = {}
    if (!username.trim()) errors.username = 'ກະລຸນາປ້ອນຊື່ຜູ້ໃຊ້'
    if (!password.trim()) errors.password = 'ກະລຸນາປ້ອນລະຫັດຜ່ານ'
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async () => {
    setError('')
    if (!validate()) return
    setLoading(true)
    try {
      const res = await api.post('/api/auth/login', { username, password })
      const data = res.data
      const payload = JSON.parse(atob(data.token.split('.')[1]))
      login({
        token: data.token,
        user: {
          staff_id: data.staff_info.Staff_ID,
          staff_code: data.staff_info.Staff_code,
          first_name: data.staff_info.First_name,
          last_name: data.staff_info.Last_name,
          permissions: {
            can_manage_staff: payload.can_manage_staff,
            can_manage_prices: payload.can_manage_prices,
            can_enter_results: payload.can_enter_results,
            can_process_payment: payload.can_process_payment,
            can_view_revenue: payload.can_view_revenue,
          }
        }
      })
      // redirect based on permission
      if (payload.can_manage_staff === 1) navigate('/admin')
      else if (payload.can_process_payment === 1) navigate('/cashier')
      else if (payload.can_enter_results === 1) navigate('/technician')
      else navigate('/login')
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່')
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSubmit()
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ background: 'linear-gradient(135deg, #1e3a5f 0%, #2d5986 50%, #1e3a5f 100%)' }}
    >
      <div
        className="w-full max-w-md mx-4 rounded-2xl p-8 shadow-2xl"
        style={{
          background: 'rgba(255, 255, 255, 0.12)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.25)',
        }}
      >
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-full mb-4"
            style={{ background: 'rgba(255,255,255,0.2)' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white">ລະບົບຫ້ອງແລັບໂຮງໝໍ</h1>
          <p className="text-blue-200 text-sm mt-1">Hospital Lab System</p>
        </div>

        {error && (
          <div
            className="mb-4 px-4 py-3 rounded-lg text-sm"
            style={{ background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5' }}
          >
            {error}
          </div>
        )}

        <div className="mb-4">
          <label className="block text-white text-sm font-medium mb-1">Username</label>
          <input
            type="text"
            value={username}
            onChange={(e) => { setUsername(e.target.value); setFieldErrors(p => ({ ...p, username: '' })) }}
            onKeyDown={handleKeyDown}
            placeholder="ປ້ອນ Username"
            className="w-full px-4 py-3 rounded-lg text-white placeholder-blue-200 outline-none transition"
            style={{
              background: 'rgba(255,255,255,0.15)',
              border: fieldErrors.username ? '1px solid rgba(239,68,68,0.7)' : '1px solid rgba(255,255,255,0.3)',
            }}
          />
          {fieldErrors.username && (
            <p className="text-red-300 text-xs mt-1">{fieldErrors.username}</p>
          )}
        </div>

        <div className="mb-6">
          <label className="block text-white text-sm font-medium mb-1">ລະຫັດຜ່ານ</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setFieldErrors(p => ({ ...p, password: '' })) }}
              onKeyDown={handleKeyDown}
              placeholder="ປ້ອນລະຫັດຜ່ານ"
              className="w-full px-4 py-3 pr-12 rounded-lg text-white placeholder-blue-200 outline-none transition"
              style={{
                background: 'rgba(255,255,255,0.15)',
                border: fieldErrors.password ? '1px solid rgba(239,68,68,0.7)' : '1px solid rgba(255,255,255,0.3)',
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword(p => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-200 hover:text-white transition"
            >
              {showPassword ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              )}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="text-red-300 text-xs mt-1">{fieldErrors.password}</p>
          )}
        </div>

        <button
          onClick={handleSubmit}
          disabled={loading}
          className="w-full py-3 rounded-lg font-semibold text-white transition-all duration-200 flex items-center justify-center gap-2"
          style={{
            background: loading ? 'rgba(30,58,95,0.5)' : '#1e3a5f',
            border: '1px solid rgba(255,255,255,0.3)',
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          {loading ? (
            <>
              <svg className="animate-spin w-5 h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
              ກຳລັງເຂົ້າສູ່ລະບົບ...
            </>
          ) : (
            'ເຂົ້າສູ່ລະບົບ'
          )}
        </button>
      </div>
    </div>
  )
}

export default Login
