import { useState, useEffect } from 'react'
import api from '../../lib/axios'

const StaffManagement = () => {
  const [staff, setStaff] = useState([])
  const [roles, setRoles] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [selectedStaff, setSelectedStaff] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [formData, setFormData] = useState({
    staff_code: '',
    first_name: '',
    last_name: '',
    role_id: '',
    username: '',
    password: '',
    confirm_password: '',
    is_active: 1
  })

  useEffect(() => {
    fetchStaff()
    fetchRoles()
  }, [])

  const fetchStaff = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/api/admin/staff')
      setStaff(res.data.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນພະນັກງານ')
    } finally {
      setLoading(false)
    }
  }

  const fetchRoles = async () => {
    try {
      const res = await api.get('/api/admin/roles')
      setRoles(res.data.data || [])
    } catch (err) {
      console.error('Failed to fetch roles:', err)
    }
  }

  const handleOpenAddModal = () => {
    setFormData({
      staff_code: '',
      first_name: '',
      last_name: '',
      role_id: '',
      username: '',
      password: '',
      confirm_password: '',
      is_active: 1
    })
    setShowAddModal(true)
    setShowPassword(false)
    setShowConfirmPassword(false)
  }

  const handleOpenEditModal = (staffMember) => {
    setSelectedStaff(staffMember)
    setFormData({
      first_name: staffMember.First_name,
      last_name: staffMember.Last_name,
      role_id: staffMember.Role_ID,
      is_active: staffMember.Is_active
    })
    setShowEditModal(true)
  }

  const handleCloseAddModal = () => {
    setShowAddModal(false)
    setFormData({
      staff_code: '',
      first_name: '',
      last_name: '',
      role_id: '',
      username: '',
      password: '',
      confirm_password: '',
      is_active: 1
    })
    setShowPassword(false)
    setShowConfirmPassword(false)
  }

  const handleCloseEditModal = () => {
    setShowEditModal(false)
    setSelectedStaff(null)
    setFormData({
      first_name: '',
      last_name: '',
      role_id: '',
      is_active: 1
    })
  }

  const handleAddSubmit = async (e) => {
    e.preventDefault()
    
    // Validate password match
    if (formData.password !== formData.confirm_password) {
      setError('ລະຫັດຜ່ານບໍ່ຕົງກັນ')
      return
    }
    
    setLoading(true)
    setError('')
    try {
      await api.post('/api/admin/staff', {
        staff_code: formData.staff_code,
        first_name: formData.first_name,
        last_name: formData.last_name,
        role_id: formData.role_id,
        username: formData.username,
        password: formData.password
      })
      setShowAddModal(false)
      setFormData({
        staff_code: '',
        first_name: '',
        last_name: '',
        role_id: '',
        username: '',
        password: '',
        confirm_password: '',
        is_active: 1
      })
      setShowPassword(false)
      setShowConfirmPassword(false)
      fetchStaff()
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການເພີ່ມພະນັກງານ')
    } finally {
      setLoading(false)
    }
  }

  const handleEditSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await api.put(`/api/admin/staff/${selectedStaff.Staff_ID}`, {
        first_name: formData.first_name,
        last_name: formData.last_name,
        role_id: formData.role_id,
        is_active: formData.is_active
      })
      setShowEditModal(false)
      setSelectedStaff(null)
      setFormData({
        first_name: '',
        last_name: '',
        role_id: '',
        is_active: 1
      })
      fetchStaff()
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການແກ້ໄຂພະນັກງານ')
    } finally {
      setLoading(false)
    }
  }

  const handleDeactivate = async (staffId) => {
    if (!window.confirm('ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລະງັບບັນຊີນີ້?')) {
      return
    }
    try {
      await api.patch(`/api/admin/staff/${staffId}/deactivate`)
      fetchStaff()
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການລະງັບບັນຊີ')
    }
  }

  const getActiveBadge = (isActive) => {
    if (isActive) {
      return (
        <span className="px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-700">
          ໃຊ້ງານຢູ່
        </span>
      )
    }
    return (
      <span className="px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-700">
        ລະງັບແລ້ວ
      </span>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold" style={{ color: '#1e3a5f' }}>
            ຈັດການພະນັກງານ
          </h1>
          <button
            onClick={handleOpenAddModal}
            className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
            style={{ backgroundColor: '#1e3a5f' }}
          >
            ເພີ່ມພະນັກງານ
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200">
          {error}
        </div>
      )}

      {/* Staff Table */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        {loading ? (
          <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
            ກຳລັງໂຫຼດຂໍ້ມູນ...
          </div>
        ) : staff.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ລະຫັດພະນັກງານ
                  </th>
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ຊື່ ໻ລະ ນາມສະກຸນ
                  </th>
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ຊື່ຜູ້ໃຊ້
                  </th>
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ບົດບາດ
                  </th>
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ສະຖານະ
                  </th>
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ດຳເນີນການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {staff.map((staffMember) => (
                  <tr key={staffMember.Staff_ID} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">{staffMember.Staff_code}</td>
                    <td className="py-3 px-4">
                      {staffMember.First_name} {staffMember.Last_name}
                    </td>
                    <td className="py-3 px-4">{staffMember.Username}</td>
                    <td className="py-3 px-4">{staffMember.Role_Name}</td>
                    <td className="py-3 px-4">{getActiveBadge(staffMember.Is_active)}</td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleOpenEditModal(staffMember)}
                          className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
                          style={{ backgroundColor: '#1e3a5f' }}
                        >
                          ແກ້ໄຂ
                        </button>
                        {staffMember.Is_active === 1 && (
                          <button
                            onClick={() => handleDeactivate(staffMember.Staff_ID)}
                            className="px-4 py-2 rounded-lg bg-red-500 text-white font-medium transition-all duration-200 hover:opacity-90"
                          >
                            ລະງັບ
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
            ບໍ່ພົບຂໍ້ມູນພະນັກງານ
          </div>
        )}
      </div>

      {/* Add Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div
            className="rounded-xl p-6 w-full max-w-md backdrop-blur-md"
            style={{
              background: 'rgba(255, 255, 255, 0.95)',
              border: '1px solid rgba(30, 58, 95, 0.1)',
            }}
          >
            <h2 className="text-xl font-bold mb-4" style={{ color: '#1e3a5f' }}>
              ເພີ່ມພະນັກງານໃໝ່
            </h2>
            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ລະຫັດພະນັກງານ
                </label>
                <input
                  type="text"
                  value={formData.staff_code}
                  onChange={(e) => setFormData({ ...formData, staff_code: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="ປ້ອນລະຫັດພະນັກງານ..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ຊື່
                </label>
                <input
                  type="text"
                  value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="ປ້ອນຊື່..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ນາມສະກຸນ
                </label>
                <input
                  type="text"
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="ປ້ອນນາມສະກຸນ..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ບົດບາດ
                </label>
                <select
                  value={formData.role_id}
                  onChange={(e) => setFormData({ ...formData, role_id: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">ເລືອກບົດບາດ</option>
                  {roles.map((role) => (
                    <option key={role.Role_ID} value={role.Role_ID}>
                      {role.Role_Name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ຊື່ຜູ້ໃຊ້
                </label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="ປ້ອນຊື່ຜູ້ໃຊ້..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ລະຫັດຜ່ານ
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-4 py-3 pr-12 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="ປ້ອນລະຫັດຜ່ານ..."
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 transition"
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
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ຢືນຢັນລະຫັດຜ່ານ
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={formData.confirm_password}
                    onChange={(e) => setFormData({ ...formData, confirm_password: e.target.value })}
                    className="w-full px-4 py-3 pr-12 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="ປ້ອນລະຫັດຜ່ານອີກຄັ້ງ..."
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 transition"
                  >
                    {showConfirmPassword ? (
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
              </div>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={handleCloseAddModal}
                  className="flex-1 px-6 py-3 rounded-lg bg-gray-300 text-gray-700 font-medium transition-all duration-200 hover:opacity-90"
                >
                  ຍົກເລີກ
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: '#1e3a5f' }}
                >
                  {loading ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Staff Modal */}
      {showEditModal && selectedStaff && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div
            className="rounded-xl p-6 w-full max-w-md backdrop-blur-md"
            style={{
              background: 'rgba(255, 255, 255, 0.95)',
              border: '1px solid rgba(30, 58, 95, 0.1)',
            }}
          >
            <h2 className="text-xl font-bold mb-4" style={{ color: '#1e3a5f' }}>
              ແກ້ໄຂຂໍ້ມູນພະນັກງານ
            </h2>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ຊື່
                </label>
                <input
                  type="text"
                  value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ນາມສະກຸນ
                </label>
                <input
                  type="text"
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ບົດບາດ
                </label>
                <select
                  value={formData.role_id}
                  onChange={(e) => setFormData({ ...formData, role_id: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  {roles.map((role) => (
                    <option key={role.Role_ID} value={role.Role_ID}>
                      {role.Role_Name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ສະຖານະ
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={formData.is_active === 1}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked ? 1 : 0 })}
                    className="w-5 h-5 rounded"
                  />
                  <label htmlFor="is_active" className="text-gray-700">
                    ໃຊ້ງານຢູ່
                  </label>
                </div>
              </div>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={handleCloseEditModal}
                  className="flex-1 px-6 py-3 rounded-lg bg-gray-300 text-gray-700 font-medium transition-all duration-200 hover:opacity-90"
                >
                  ຍົກເລີກ
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: '#1e3a5f' }}
                >
                  {loading ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default StaffManagement
