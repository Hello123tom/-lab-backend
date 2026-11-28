import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../lib/axios'
import OrderCreate from './OrderCreate'
import Payment from './Payment'
import PatientForm from './PatientForm'

const PatientHistory = ({ patient, onBack }) => {
  const navigate = useNavigate()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedOrderId, setSelectedOrderId] = useState(null)
  const [showOrderCreate, setShowOrderCreate] = useState(false)
  const [showPayment, setShowPayment] = useState(false)
  const [showPatientForm, setShowPatientForm] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    fetchOrders()
  }, [patient])

  const fetchOrders = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(`/api/orders/patient/${patient.Patient_ID}`)
      setOrders(res.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ')
      setOrders([])
    } finally {
      setLoading(false)
    }
  }

  const getPaymentStatusBadge = (status) => {
    const badges = {
      'Paid': { bg: 'bg-green-100', text: 'text-green-700', label: 'ຈ່າຍແລ້ວ' },
      'Unpaid': { bg: 'bg-red-100', text: 'text-red-700', label: 'ຍັງບໍ່ໄດ້ຈ່າຍ' },
      'Partial': { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'ຈ່າຍບາງສ່ວນ' },
      'No Charge': { bg: 'bg-gray-100', text: 'text-gray-700', label: 'ບໍ່ຕ້ອງຈ່າຍ' }
    }
    const badge = badges[status] || { bg: 'bg-gray-100', text: 'text-gray-700', label: status }
    return (
      <span className={`px-3 py-1 rounded-full text-sm font-medium ${badge.bg} ${badge.text}`}>
        {badge.label}
      </span>
    )
  }

  const formatDate = (dateString) => {
    if (!dateString) return '-'
    const date = new Date(dateString)
    return date.toLocaleDateString('en-GB', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    })
  }

  const handleViewDetails = (orderId) => {
    setSelectedOrderId(orderId)
    setShowPayment(true)
  }

  const handleCreateOrder = () => {
    setShowOrderCreate(true)
  }

  const handleBackFromOrderCreate = () => {
    setShowOrderCreate(false)
    fetchOrders()
  }

  const handleOrderSuccess = (orderId) => {
    setShowOrderCreate(false)
    fetchOrders()
  }

  const handleBackFromPayment = () => {
    setShowPayment(false)
    fetchOrders()
  }

  const canCancelOrder = (order) => {
  return (order.Payment_Status === 'Unpaid' || order.Payment_Status === 'No Charge')
    && (order.Queue_Status == null || order.Queue_Status === 'Waiting')
}

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການຍົກເລີກ Order ນີ້?')) {
      return
    }

    try {
      await api.patch(`/api/orders/${orderId}/cancel`)
      setOrders(prev => prev.filter(order => order.Order_ID !== orderId))
      setToast('ຍົກເລີກສຳເລັດແລ້ວ ແລະ ລາຍການຖືກຍ້າຍອອກແລ້ວ')
      setTimeout(() => setToast(null), 3000)
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການຍົກເລີກ Order')
    }
  }

  const handleOpenPatientForm = () => {
    setShowPatientForm(true)
  }

  const handleClosePatientForm = () => {
    setShowPatientForm(false)
  }

  const handlePatientFormSuccess = (updatedPatient) => {
    setShowPatientForm(false)
    // Optionally refresh patient data
  }

  if (showOrderCreate) {
    return (
      <OrderCreate
        patient={patient}
        onBack={handleBackFromOrderCreate}
        onSuccess={handleOrderSuccess}
      />
    )
  }

  if (showPayment && selectedOrderId) {
    return <Payment orderId={selectedOrderId} onBack={handleBackFromPayment} />
  }

  if (showPatientForm) {
    return <PatientForm patient={patient} onBack={handleClosePatientForm} onSuccess={handlePatientFormSuccess} />
  }

  return (
    <div className="space-y-6">
      {/* Patient Info Header */}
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
              {patient.First_name} {patient.Last_name}
            </h1>
            <p className="text-gray-600 mt-1" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ລະຫັດ HN: {patient.Hn_code}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleOpenPatientForm}
              className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              ແກ້ໄຂຂໍ້ມູນ
            </button>
            <button
              onClick={handleCreateOrder}
              className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              ສ້າງ Order ໃໝ່
            </button>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
          ປະວັດການສັ່ງຕວດ ({orders.length} ລາຍການ)
        </h2>

        {loading && (
          <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
            ກຳລັງໂຫຼດຂໍ້ມູນ...
          </div>
        )}

        {error && (
          <div className="px-4 py-3 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200">
            {error}
          </div>
        )}

        {!loading && !error && orders.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ວັນທີ
                  </th>
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ຍອດລວມ
                  </th>
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ຍອດຊຳລະ
                  </th>
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ສະຖານະຊຳລະ
                  </th>
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ຄວາມສຳຄັນ
                  </th>
                  <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                    ດຳເນີນການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.Order_ID} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">{formatDate(order.Order_date)}</td>
                    <td className="py-3 px-4">{parseFloat(order.Total_Amount).toFixed(2)} ກີບ</td>
                    <td className="py-3 px-4">{parseFloat(order.Total_Paid).toFixed(2)} ກີບ</td>
                    <td className="py-3 px-4">{getPaymentStatusBadge(order.Payment_Status)}</td>
                    <td className="py-3 px-4">{order.Priority}</td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleViewDetails(order.Order_ID)}
                          className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
                          style={{ backgroundColor: '#1e3a5f' }}
                        >
                          ລາຍລະອຽດ
                        </button>
                        {(order.Payment_Status === 'Paid' || order.Payment_Status === 'No Charge') && (
                          <button
                            onClick={() => navigate(`/technician/result/${order.Order_ID}`)}
                            className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
                            style={{ backgroundColor: '#3b82f6' }}
                          >
                            ພິມໃບຜົນ
                          </button>
                        )}
                        {canCancelOrder(order) && (
                          <button
                            onClick={() => handleCancelOrder(order.Order_ID)}
                            className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90 bg-red-500"
                          >
                            ຍົກເລີກ Order
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
            ບໍ່ພົບປະວັດການສັ່ງຕວດ
          </div>
        )}
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-4 right-4 px-6 py-3 rounded-lg text-white font-medium shadow-lg transition-all duration-300 bg-green-500">
          {toast}
        </div>
      )}
    </div>
  )
}

export default PatientHistory
