import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../lib/axios'

const Payment = ({ orderId, onBack }) => {
  const navigate = useNavigate()
  const [orderData, setOrderData] = useState(null)
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Payment form state
  const [amountPaid, setAmountPaid] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('Cash')

  // Refund form state
  const [amountRefunded, setAmountRefunded] = useState('')
  const [refundMethod, setRefundMethod] = useState('Cash')
  const [refundRemark, setRefundRemark] = useState('')

  useEffect(() => {
    fetchOrderData()
    fetchPayments()
  }, [orderId])

  const fetchOrderData = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(`/api/orders/${orderId}`)
      setOrderData(res.data)
      // Set default payment amount
      const remaining = parseFloat(res.data.order.total_amount) - parseFloat(res.data.order.total_paid)
      setAmountPaid(remaining > 0 ? remaining.toString() : '')
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ')
    } finally {
      setLoading(false)
    }
  }

  const fetchPayments = async () => {
    try {
      const res = await api.get(`/api/payments/order/${orderId}`)
      setPayments(res.data.data || [])
    } catch (err) {
      console.error('Failed to fetch payments:', err)
    }
  }

  const handlePaymentSubmit = async () => {
    if (!amountPaid || parseFloat(amountPaid) <= 0) {
      setError('ກະລຸນາປ້ອນຈຳນວນເງິນທີ່ຖືກຕ້ອງ')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      await api.post('/api/payments', {
        order_id: orderId,
        amount_paid: parseFloat(amountPaid),
        payment_method: paymentMethod
      })
      // Reload data
      await fetchOrderData()
      await fetchPayments()
      setAmountPaid('')
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການຮັບເງິນ')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRefundSubmit = async () => {
    if (!amountRefunded || parseFloat(amountRefunded) <= 0) {
      setError('ກະລຸນາປ້ອນຈຳນວນເງິນທີ່ຖືກຕ້ອງ')
      return
    }

    const totalPaid = parseFloat(orderData.order.total_paid)
    if (parseFloat(amountRefunded) > totalPaid) {
      setError(`ບໍ່ສາມາດຄືນເງິນເກີນ ${totalPaid.toFixed(2)} ກີບ`)
      return
    }

    setError('')
    setSubmitting(true)
    try {
      await api.post('/api/payments/refund', {
        order_id: orderId,
        amount_refunded: parseFloat(amountRefunded),
        refund_method: refundMethod,
        remark: refundRemark
      })
      // Reload data
      await fetchOrderData()
      await fetchPayments()
      setAmountRefunded('')
      setRefundRemark('')
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການຄືນເງິນ')
    } finally {
      setSubmitting(false)
    }
  }

  const getPaymentStatusBadge = (status) => {
    const badges = {
      'Paid': { bg: 'bg-green-100', text: 'text-green-700', label: 'ຈ່າຍແລ້ວ' },
      'Unpaid': { bg: 'bg-red-100', text: 'text-red-700', label: 'ຍັງບໍ່ໄດ້ຈ່າຍ' },
      'Partial': { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'ຈ່າຍບາງສ່ວນ' },
      'No Charge': { bg: 'bg-gray-100', text: 'text-gray-700', label: 'ບໍ່ຕ້ອງຈ່າຍ' },
      'Refund Due': { bg: 'bg-orange-100', text: 'text-orange-700', label: 'ຕ້ອງຄືນເງິນ' }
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
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  if (loading && !orderData) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
          ກຳລັງໂຫຼດຂໍ້ມູນ...
        </div>
      </div>
    )
  }

  if (!orderData) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
          ບໍ່ພົບຂໍ້ມູນ Order
        </p>
      </div>
    )
  }

  const { order, items } = orderData
  const remainingAmount = parseFloat(order.total_amount) - parseFloat(order.total_paid)
  const isUnpaidOrPartial = order.payment_status === 'Unpaid' || order.payment_status === 'Partial'
  const isRefundDue = ['Refund Due', 'Paid', 'Partial'].includes(order.payment_status)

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
              ຊຳລະເງິນ
            </h1>
            <p className="text-gray-600 mt-1" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              Order ID: {order.order_id}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {getPaymentStatusBadge(order.payment_status)}
            {['Paid', 'Partial', 'No Charge'].includes(order.payment_status) && (
              <button
                onClick={() => navigate(`/cashier/invoice/${orderId}`)}
                className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
                style={{ backgroundColor: '#1e3a5f' }}
              >
                ພິມໃບເສັດ
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Order Summary */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
          ສະຫຼຸບ Order
        </h2>

        {/* Order Items */}
        <div className="space-y-2 mb-4">
          {items.map((item) => (
            <div key={item.order_item_id} className="flex justify-between text-sm py-2 border-b border-gray-100">
              <div>
                <p className="font-medium text-gray-900">{item.test_name}</p>
                <p className="text-gray-500">{item.test_code} - {item.category_name}</p>
              </div>
              <span className="font-medium">{parseFloat(item.price_at_moment).toFixed(2)} ກີບ</span>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="border-t border-gray-200 pt-4 space-y-2">
          <div className="flex justify-between">
            <span className="text-gray-600">ຍອດຮວມ</span>
            <span className="font-semibold">{parseFloat(order.total_amount).toFixed(2)} ກີບ</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">ຈ່າຍແລ້ວ</span>
            <span className="font-semibold text-green-600">{parseFloat(order.total_paid).toFixed(2)} ກີບ</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">ຄ້າງຊຳລະ</span>
            <span className={`font-semibold ${remainingAmount > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {remainingAmount.toFixed(2)} ກີບ
            </span>
          </div>
        </div>
      </div>

      {/* Payment History */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
          ປະວັດການຊຳລະເງິນ
        </h2>

        {payments.length > 0 ? (
          <div className="space-y-2">
            {payments.map((payment) => (
              <div key={payment.Payment_ID} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">{parseFloat(payment.Amount_Paid).toFixed(2)} ກີບ</p>
                  <p className="text-sm text-gray-500">{payment.Payment_method} - {formatDate(payment.Payment_Date)}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500 text-center py-4" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
            ບໍ່ມີປະວັດການຊຳລະເງິນ
          </p>
        )}
      </div>

      {/* Payment Form */}
      {isUnpaidOrPartial && remainingAmount > 0 && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
            ຮັບເງິນ
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                ຈຳນວນເງິນ
              </label>
              <input
                type="number"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                ວິທີການຊຳລະ
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}
              >
                <option value="Cash">ເງິນສົດ (Cash)</option>
                <option value="Transfer">ໂອນເງິນ (Transfer)</option>
              </select>
            </div>

            <button
              onClick={handlePaymentSubmit}
              disabled={submitting}
              className="w-full py-3 rounded-lg text-white font-semibold transition-all duration-200 hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              {submitting ? 'ກຳລັງບັນທຶກ...' : 'ຮັບເງິນ'}
            </button>
          </div>
        </div>
      )}

      {/* Refund Form */}
      {isRefundDue && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
            ຄືນເງິນ
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                ຈຳນວນເງິນທີ່ຄືນ (ສູງສຸດ {parseFloat(order.total_paid).toFixed(2)} ກີບ)
              </label>
              <input
                type="number"
                value={amountRefunded}
                onChange={(e) => setAmountRefunded(e.target.value)}
                max={parseFloat(order.total_paid)}
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                ວິທີການຄືນເງິນ
              </label>
              <select
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}
              >
                <option value="Cash">ເງິນສົດ (Cash)</option>
                <option value="Transfer">ໂອນເງິນ (Transfer)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                ໝາຍເຫດ
              </label>
              <textarea
                value={refundRemark}
                onChange={(e) => setRefundRemark(e.target.value)}
                rows={3}
                placeholder="ປ້ອນໝາຍເຫດ..."
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}
              />
            </div>

            <button
              onClick={handleRefundSubmit}
              disabled={submitting}
              className="w-full py-3 rounded-lg text-white font-semibold transition-all duration-200 hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              {submitting ? 'ກຳລັງບັນທຶກ...' : 'ຄືນເງິນ'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="px-4 py-3 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200">
          {error}
        </div>
      )}
    </div>
  )
}

export default Payment
