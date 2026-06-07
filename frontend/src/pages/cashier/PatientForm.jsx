import { useState, useEffect } from 'react'
import api from '../../lib/axios'

const PatientForm = ({ patient, onBack, onSuccess }) => {
  const isEditMode = !!patient
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    birth_date: '',
    gender: '',
    phone: '',
    address: ''
  })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (patient) {
      setFormData({
        first_name: patient.First_name || '',
        last_name: patient.Last_name || '',
        birth_date: patient.Birth_date ? patient.Birth_date.split('T')[0] : '',
        gender: patient.Gender || '',
        phone: patient.Phone || '',
        address: patient.Address || ''
      })
    }
  }, [patient])

  const genderOptions = [
    { label: 'ຊາຍ', value: 'Male' },
    { label: 'ຍິງ', value: 'Female' },
    { label: 'ອື່ນໆ', value: 'Other' }
  ]

  const validate = () => {
    const newErrors = {}
    if (!formData.first_name.trim()) newErrors.first_name = 'ກະລຸນາປ້ອນຊື່'
    if (!formData.last_name.trim()) newErrors.last_name = 'ກະລຸນາປ້ອນນາມສະກຸນ'
    if (!formData.birth_date) newErrors.birth_date = 'ກະລຸນາປ້ອນວັນເດືອນປີເກີດ'
    if (!formData.gender) newErrors.gender = 'ກະລຸນາເລືອກເພດ'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      const payload = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        birth_date: formData.birth_date,
        gender: formData.gender,
        phone: formData.phone,
        address: formData.address
      }

      let res
      if (isEditMode) {
        res = await api.put(`/api/patients/${patient.Patient_ID}`, payload)
      } else {
        res = await api.post('/api/patients', payload)
      }

      onSuccess(res.data)
    } catch (err) {
      setErrors({ submit: err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກຂໍ້ມູນ' })
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }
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
          <div>
            <button
              onClick={onBack}
              className="mb-4 px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              ກັບຄືນ
            </button>
            <h1 className="text-2xl font-bold" style={{ color: '#1e3a5f' }}>
              {isEditMode ? 'ແກ້ໄຂຂໍ້ມູນຄົນເຈັບ' : 'ລົງທະບຽນຄົນເຈັບໃໝ່'}
            </h1>
            {isEditMode && (
              <p className="text-gray-600 mt-1" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
                ລະຫັດ HN: {patient.Hn_code}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Form */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* First Name */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
              ຊື່ <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="first_name"
              value={formData.first_name}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="ປ້ອນຊື່..."
            />
            {errors.first_name && (
              <p className="text-red-500 text-sm mt-1">{errors.first_name}</p>
            )}
          </div>

          {/* Last Name */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
              ນາມສະກຸນ <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="last_name"
              value={formData.last_name}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="ປ້ອນນາມສະກຸນ..."
            />
            {errors.last_name && (
              <p className="text-red-500 text-sm mt-1">{errors.last_name}</p>
            )}
          </div>

          {/* Birth Date */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
              ວັນເດືອນປີເກີດ <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              name="birth_date"
              value={formData.birth_date}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.birth_date && (
              <p className="text-red-500 text-sm mt-1">{errors.birth_date}</p>
            )}
          </div>

          {/* Gender */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
              ເພດ <span className="text-red-500">*</span>
            </label>
            <select
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">ເລືອກເພດ</option>
              {genderOptions.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {errors.gender && (
              <p className="text-red-500 text-sm mt-1">{errors.gender}</p>
            )}
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
              ເບີໂທ
            </label>
            <input
              type="text"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="ປ້ອນເບີໂທ..."
            />
          </div>

          {/* Address */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
              ທີ່ຢູ່
            </label>
            <textarea
              name="address"
              value={formData.address}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              placeholder="ປ້ອນທີ່ຢູ່..."
            />
          </div>

          {/* Submit Error */}
          {errors.submit && (
            <div className="px-4 py-3 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200">
              {errors.submit}
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-4">
            <button
              type="button"
              onClick={onBack}
              className="flex-1 px-6 py-3 rounded-lg bg-gray-300 text-gray-700 font-medium transition-all duration-200 hover:opacity-90"
            >
              ກັບຄືນ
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
  )
}

export default PatientForm
