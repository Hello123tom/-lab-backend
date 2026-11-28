import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../../lib/axios'

const OrderDetail = () => {
  const navigate = useNavigate()
  const { orderId } = useParams()
  const [order, setOrder] = useState(null)
  const [items, setItems] = useState([])
  const [parameters, setParameters] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [editingItem, setEditingItem] = useState(null)
  const [formData, setFormData] = useState({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchOrder()
  }, [orderId])

  const fetchOrder = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(`/api/orders/${orderId}`)
      setOrder(res.data.order)
      setItems(res.data.items || [])
      
      // Fetch parameters for each item
      const paramsPromises = (res.data.items || []).map(item =>
        fetchParameters(item.test_id)
      )
      await Promise.all(paramsPromises)
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ')
    } finally {
      setLoading(false)
    }
  }

  const fetchParameters = async (testId) => {
    try {
      const res = await api.get(`/api/tests/${testId}/parameters`)
      setParameters(prev => ({
        ...prev,
        [testId]: res.data.data || []
      }))
    } catch (err) {
      console.error('Failed to fetch parameters:', err)
    }
  }

  const handleCollect = async (itemId) => {
    try {
      await api.patch(`/api/orders/${orderId}/items/${itemId}/collect`)
      fetchOrder()
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການຢືນຢັນຮັບຕົວຢ່າງ')
    }
  }

  const handleCancelItem = async (itemId) => {
    if (!window.confirm('ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການຍົກເລີກລາຍການນີ້?')) {
      return
    }
    try {
      await api.patch(`/api/orders/${orderId}/items/${itemId}/cancel`)
      fetchOrder()
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການຍົກເລີກລາຍການ')
    }
  }

  const handleStartEditing = async (itemId, resultId) => {
    try {
      const res = await api.get(`/api/results/${resultId}`)
      const result = res.data.data
      setEditingItem(itemId)
      setFormData({
        result_summary: result.result_summary || '',
        remark: result.remark || '',
        details: result.details || []
      })
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນຜົນ')
    }
  }

  const handleSaveResult = async (itemId) => {
    setSubmitting(true)
    setError('')
    try {
      const payload = {
        order_item_id: itemId,
        result_summary: formData.result_summary,
        remark: formData.remark,
        details: formData.details || []
      }
      await api.post('/api/results', payload)
      setEditingItem(null)
      setFormData({})
      fetchOrder()
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກຜົນ')
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdateResult = async (itemId, resultId) => {
    setSubmitting(true)
    setError('')
    try {
      const payload = {
        order_item_id: itemId,
        result_summary: formData.result_summary,
        remark: formData.remark,
        details: formData.details || []
      }
      await api.put(`/api/results/${resultId}`, payload)
      setEditingItem(null)
      setFormData({})
      fetchOrder()
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການແກ້ໄຂຜົນ')
    } finally {
      setSubmitting(false)
    }
  }

  const handleApprove = async (resultId) => {
    try {
      await api.patch(`/api/results/${resultId}/approve`)
      fetchOrder()
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການອະນຸມັດຜົນ')
    }
  }

  const handleDetailChange = (paramId, value) => {
    setFormData(prev => ({
      ...prev,
      details: prev.details.map(d => 
        d.parameter_id === paramId ? { ...d, result_value: value } : d
      )
    }))
  }

  const getItemStatusBadge = (status) => {
    const badges = {
      'Pending': { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'ລໍຖ້າ' },
      'Collected': { bg: 'bg-blue-100', text: 'text-blue-700', label: 'ຮັບຕົວຢ່າງແລ້ວ' },
      'Analyzing': { bg: 'bg-purple-100', text: 'text-purple-700', label: 'ກຳລັງວິເຄາະ' },
      'Reported': { bg: 'bg-green-100', text: 'text-green-700', label: 'ລາຍງານແລ້ວ' },
      'Cancelled': { bg: 'bg-red-100', text: 'text-red-700', label: 'ຍົກເລີກ' }
    }
    const badge = badges[status] || { bg: 'bg-gray-100', text: 'text-gray-700', label: status }
    return (
      <span className={`px-3 py-1 rounded-full text-sm font-medium ${badge.bg} ${badge.text}`}>
        {badge.label}
      </span>
    )
  }

  const renderFormItem = (item) => {
    const testParams = parameters[item.test_id] || []
    const hasParams = testParams.length > 0

    if (editingItem === item.order_item_id) {
      return (
        <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
          {hasParams ? (
            <div className="space-y-3">
              {testParams.map(param => (
                <div key={param.Parameter_ID} className="grid grid-cols-4 gap-4 items-center">
                  <div className="font-medium text-gray-700">{param.Parameter_Name}</div>
                  <div className="text-sm text-gray-500">{param.Unit}</div>
                  <div className="text-sm text-gray-500">{param.Reference_Range}</div>
                  <input
                    type="text"
                    value={formData.details?.find(d => d.parameter_id === param.Parameter_ID)?.result_value || ''}
                    onChange={(e) => handleDetailChange(param.Parameter_ID, e.target.value)}
                    className="px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="ຜົນ"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ຜົນສະຫຼຸບ (Result Summary)
                </label>
                <textarea
                  value={formData.result_summary}
                  onChange={(e) => setFormData(prev => ({ ...prev, result_summary: e.target.value }))}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="ປ້ອນຜົນສະຫຼຸບ..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ໝາຍເຫດ (Remark)
                </label>
                <textarea
                  value={formData.remark}
                  onChange={(e) => setFormData(prev => ({ ...prev, remark: e.target.value }))}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={2}
                  placeholder="ປ້ອນໝາຍເຫດ..."
                />
              </div>
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => item.result_id ? handleUpdateResult(item.order_item_id, item.result_id) : handleSaveResult(item.order_item_id)}
              disabled={submitting}
              className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              {submitting ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກຜົນ'}
            </button>
            <button
              onClick={() => {
                setEditingItem(null)
                setFormData({})
              }}
              className="px-4 py-2 rounded-lg bg-gray-300 text-gray-700 font-medium transition-all duration-200 hover:opacity-90"
            >
              ຍົກເລີກ
            </button>
          </div>
        </div>
      )
    }

    // Display result based on status
    if (item.item_status === 'Pending') {
      return (
        <div className="flex gap-2">
          <button
            onClick={() => handleCollect(item.order_item_id)}
            className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
            style={{ backgroundColor: '#1e3a5f' }}
          >
            ຢືນຢັນຮັບຕົວຢ່າງ
          </button>
          <button
            onClick={() => handleCancelItem(item.order_item_id)}
            className="px-4 py-2 rounded-lg bg-red-500 text-white font-medium transition-all duration-200 hover:opacity-90"
          >
            ຍົກເລີກລາຍການ
          </button>
        </div>
      )
    }

    if (item.item_status === 'Collected') {
      return (
        <button
          onClick={() => {
            setFormData({
              result_summary: '',
              remark: '',
              details: (parameters[item.test_id] || []).map(p => ({
                parameter_id: p.Parameter_ID,
                result_value: ''
              }))
            })
            setEditingItem(item.order_item_id)
          }}
          className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
          style={{ backgroundColor: '#1e3a5f' }}
        >
          ກຳລັງຕວດ
        </button>
      )
    }

    if (item.item_status === 'Analyzing') {
      return (
        <div className="flex gap-2">
          <button
            onClick={() => handleStartEditing(item.order_item_id, item.result_id)}
            className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
            style={{ backgroundColor: '#1e3a5f' }}
          >
            ແກ້ໄຂຜົນ
          </button>
          <button
            onClick={() => handleApprove(item.result_id)}
            disabled={order?.can_print_result === 0}
            className="px-4 py-2 rounded-lg bg-green-500 text-white font-medium transition-all duration-200 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ອະນຸມັດຜົນ
          </button>
        </div>
      )
    }

    if (item.item_status === 'Reported') {
      return <span className="text-gray-500">ລາຍງານແລ້ວ - ບໍ່ສາມາດແກ້ໄຂ</span>
    }

    if (item.item_status === 'Cancelled') {
      return <span className="text-red-500">ຍົກເລີກແລ້ວ</span>
    }

    return null
  }

  const renderResultDisplay = (item) => {
    if (!item.result_id) return null

    // Try to get result from item if available, otherwise we'd need to fetch it
    // For now, we'll show a placeholder
    return (
      <div className="mt-4 p-4 bg-gray-50 rounded-lg">
        <p className="text-sm text-gray-600">ຜົນຖືກບັນທຶກແລ້ວ</p>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
        ກຳລັງໂຫຼດຂໍ້ມູນ...
      </div>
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
          <div>
            <button
              onClick={() => navigate('/technician')}
              className="mb-4 px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              ກັບຄືນ
            </button>
            <h1 className="text-2xl font-bold" style={{ color: '#1e3a5f' }}>
              ລາຍລະອຽດ Order #{orderId}
            </h1>
            {order && (
              <div className="mt-2 flex gap-4">
                <span className="text-gray-600">
                  ສະຖານະ Order: <strong>{order.order_status}</strong>
                </span>
                <span className="text-gray-600">
                  ສະຖານະຊຳລະ: <strong>{order.payment_status}</strong>
                </span>
              </div>
            )}
          </div>
          {items.some(item => item.item_status === 'Reported') && (order?.payment_status === 'Paid' || order?.payment_status === 'No Charge') && (
            <button
              onClick={() => navigate(`/technician/result/${orderId}`)}
              className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              ພິມໃບຜົນ
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200">
          {error}
        </div>
      )}

      {/* Items List */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
          ລາຍການຕຣວ ({items.length} ລາຍການ)
        </h2>

        {items.length === 0 ? (
          <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
            ບໍ່ພົບລາຍການຕຣວ
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <div
                key={item.order_item_id}
                className="p-4 rounded-lg border border-gray-200"
                style={{ background: 'rgba(255, 255, 255, 0.9)' }}
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-gray-900">{item.test_name}</h3>
                    <p className="text-sm text-gray-500">{item.test_code} - {item.category_name}</p>
                    <p className="text-sm text-gray-500 mt-1">
                      ລາຄາ: {parseFloat(item.price_at_moment).toFixed(2)} ກີບ
                    </p>
                  </div>
                  {getItemStatusBadge(item.item_status)}
                </div>
                {renderFormItem(item)}
                {renderResultDisplay(item)}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default OrderDetail
