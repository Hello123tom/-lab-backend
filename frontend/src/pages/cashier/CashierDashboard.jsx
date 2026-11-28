import { useState } from 'react'
import api from '../../lib/axios'
import PatientHistory from './PatientHistory'
import QueueBoard from './QueueBoard'
import PatientForm from './PatientForm'

const CashierDashboard = () => {
  const [activeTab, setActiveTab] = useState('search')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedPatient, setSelectedPatient] = useState(null)
  const [showPatientForm, setShowPatientForm] = useState(false)

  const handleSearch = async () => {
    if (searchQuery.trim().length < 2) {
      setError('ກະລຸນາປ້ອນຢ່າງໜ້ອຍ 2 ຕົວອັກສອນ')
      return
    }

    setError('')
    setLoading(true)
    try {
      const res = await api.get(`/api/patients/search?q=${encodeURIComponent(searchQuery.trim())}`)
      setSearchResults(res.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການຄົ້ນຫາ')
      setSearchResults([])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSearch()
  }

  const handleSelectPatient = (patient) => {
    setSelectedPatient(patient)
  }

  const handleBackToSearch = () => {
    setSelectedPatient(null)
  }

  const handleOpenPatientForm = () => {
    setShowPatientForm(true)
  }

  const handleClosePatientForm = () => {
    setShowPatientForm(false)
  }

  const handlePatientFormSuccess = (patient) => {
    setShowPatientForm(false)
    // Optionally refresh search or select the newly created patient
  }

  if (showPatientForm) {
    return <PatientForm patient={null} onBack={handleClosePatientForm} onSuccess={handlePatientFormSuccess} />
  }

  if (selectedPatient) {
    return <PatientHistory patient={selectedPatient} onBack={handleBackToSearch} />
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold" style={{ color: '#1e3a5f' }}>
          ໜ້າຫຼັກພະນັກງານການເງິນ
        </h1>
        <button
          onClick={handleOpenPatientForm}
          className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
          style={{ backgroundColor: '#1e3a5f' }}
        >
          ລົງທະບຽນຄົນເຈັບໃໝ່
        </button>
      </div>

      {/* Tab Buttons */}
      <div className="flex gap-4">
        <button
          onClick={() => setActiveTab('search')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${
            activeTab === 'search'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
          style={activeTab === 'search' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ຄົ້ນຫາຄົນເຈັບ
        </button>
        <button
          onClick={() => setActiveTab('queue')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${
            activeTab === 'queue'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
          style={activeTab === 'queue' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ກະດານຄິວ
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'search' ? (
        <>
          {/* Search Section */}
          <div
            className="rounded-xl p-6 backdrop-blur-md"
            style={{
              background: 'rgba(255, 255, 255, 0.8)',
              border: '1px solid rgba(30, 58, 95, 0.1)',
            }}
          >
            <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
              ຄົ້ນຫາຄົນເຈັບ
            </h2>

            <div className="flex gap-4">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="ປ້ອນຊື່, ນາມສະກຸນ, ຫຼື ລະຫັດ HN..."
                className="flex-1 px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}
              />
              <button
                onClick={handleSearch}
                disabled={loading}
                className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: '#1e3a5f' }}
              >
                {loading ? 'ກຳລັງຄົ້ນຫາ...' : 'ຄົ້ນຫາ'}
              </button>
            </div>

            {error && (
              <div className="mt-3 px-4 py-2 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200">
                {error}
              </div>
            )}
          </div>

          {/* Search Results */}
          {searchResults.length > 0 && (
            <div
              className="rounded-xl p-6 backdrop-blur-md"
              style={{
                background: 'rgba(255, 255, 255, 0.8)',
                border: '1px solid rgba(30, 58, 95, 0.1)',
              }}
            >
              <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
                ຜົນການຄົ້ນຫາ ({searchResults.length} ລາຍການ)
              </h2>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                        ລະຫັດ HN
                      </th>
                      <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                        ຊື່ ແລະ ນາມສະກຸນ
                      </th>
                      <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                        ວັນເດືອນປີເກີດ
                      </th>
                      <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                        ເພດ
                      </th>
                      <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                        ດຳເນີນການ
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {searchResults.map((patient) => (
                      <tr key={patient.Patient_ID} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-4">{patient.Hn_code}</td>
                        <td className="py-3 px-4">
                          {patient.First_name} {patient.Last_name}
                        </td>
                        <td className="py-3 px-4">{patient.Birth_date?.split('T')[0]}</td>
                        <td className="py-3 px-4">{patient.Gender}</td>
                        <td className="py-3 px-4">
                          <button
                            onClick={() => handleSelectPatient(patient)}
                            className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
                            style={{ backgroundColor: '#1e3a5f' }}
                          >
                            ເລືອກ
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {searchResults.length === 0 && searchQuery.trim().length >= 2 && !loading && !error && (
            <div
              className="rounded-xl p-6 text-center backdrop-blur-md"
              style={{
                background: 'rgba(255, 255, 255, 0.8)',
                border: '1px solid rgba(30, 58, 95, 0.1)',
              }}
            >
              <p className="text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
                ບໍ່ພົບຂໍ້ມູນຄົນເຈັບ
              </p>
            </div>
          )}
        </>
      ) : (
        <QueueBoard />
      )}
    </div>
  )
}

export default CashierDashboard
