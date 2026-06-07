import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useReactToPrint } from 'react-to-print'
import api from '../../lib/axios'

const Invoice = () => {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const printRef = useRef()
  
  const [order, setOrder] = useState(null)
  const [items, setItems] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchOrder()
    fetchPayments()
  }, [orderId])

  const fetchOrder = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(`/api/orders/${orderId}`)
      setOrder(res.data.order)
      setItems(res.data.items || [])
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ Order')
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

  const handlePrint = useReactToPrint({
    contentRef: printRef,
  })

  const getStatusBadge = (status) => {
    const badges = {
      'Paid': { bg: 'bg-green-100', text: 'text-green-700', label: 'ຈ່າຍແລ້ວ' },
      'Partial': { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'ຈ່າຍບາງສ່ວນ' },
      'Pending': { bg: 'bg-red-100', text: 'text-red-700', label: 'ລໍຖ້າຈ່າຍ' },
      'No Charge': { bg: 'bg-blue-100', text: 'text-blue-700', label: 'ບໍ່ມີຄ່າໃຊ້ຈ່າຍ' },
      'Refunded': { bg: 'bg-purple-100', text: 'text-purple-700', label: 'ຄືນເງິນແລ້ວ' }
    }
    const badge = badges[status] || badges['Pending']
    return (
      <span className={`px-3 py-1 rounded-full text-sm font-medium ${badge.bg} ${badge.text}`}>
        {badge.label}
      </span>
    )
  }

  const totalAmount = items.reduce((sum, item) => sum + parseFloat(item.price_at_moment), 0)
  const totalPaid = payments.reduce((sum, payment) => sum + parseFloat(payment.Amount_Paid), 0)
  const remainingAmount = totalAmount - totalPaid

  return (
    <div className="no-print space-y-6">
      {/* Header */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate('/cashier')}
            className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
            style={{ backgroundColor: '#1e3a5f' }}
          >
            ກັບຄືນ
          </button>
          <button
            onClick={handlePrint}
            className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
            style={{ backgroundColor: '#1e3a5f' }}
          >
            ພິມໃບເສັດ
          </button>
        </div>
      </div>

      {error && (
        <div className="no-print px-4 py-3 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200">
          {error}
        </div>
      )}

      {/* Invoice Preview */}
      <div className="flex justify-center">
        <div
          ref={printRef}
          className="bg-white p-8 shadow-lg"
          style={{ width: '210mm', minHeight: '297mm' }}
        >
          {/* Header */}
          <div className="text-center border-b-2 border-gray-300 pb-6 mb-6">
            <h1 className="text-3xl font-bold mb-2" style={{ color: '#1e3a5f' }}>
              ໂຮງໝໍລາວ - ຫ້ອງແລັບ
            </h1>
            <h2 className="text-xl font-semibold" style={{ color: '#1e3a5f' }}>
              ໃບເສັດຮັບເງິນ
            </h2>
          </div>

          {loading ? (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ກຳລັງໂຫຼດຂໍ້ມູນ...
            </div>
          ) : order ? (
            <>
              {/* Order Info */}
              <div className="mb-6">
                <div className="flex justify-between mb-2">
                  <span className="font-semibold" style={{ color: '#1e3a5f' }}>Order ID:</span>
                  <span>{order.order_id}</span>
                </div>
                <div className="flex justify-between mb-2">
                  <span className="font-semibold" style={{ color: '#1e3a5f' }}>ວັນທີ:</span>
                  <span>{new Date(order.order_date).toLocaleDateString('lo-LA')}</span>
                </div>
                <div className="flex justify-between mb-2">
                  <span className="font-semibold" style={{ color: '#1e3a5f' }}>ສະຖານະຊຳລະ:</span>
                  {getStatusBadge(order.order_status)}
                </div>
              </div>

              {/* Test Items */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold mb-3 pb-2 border-b" style={{ color: '#1e3a5f' }}>
                  ລາຍການຕວດ
                </h3>
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2" style={{ color: '#1e3a5f' }}>ລະຫັດ</th>
                      <th className="text-left py-2" style={{ color: '#1e3a5f' }}>ຊື່ການຕວດ</th>
                      <th className="text-right py-2" style={{ color: '#1e3a5f' }}>ລາຄາ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.order_item_id} className="border-b">
                        <td className="py-2">{item.test_code}</td>
                        <td className="py-2">{item.test_name}</td>
                        <td className="py-2 text-right">{parseFloat(item.price_at_moment).toFixed(2)} ກີບ</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Summary */}
              <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                <div className="flex justify-between mb-2">
                  <span className="font-semibold">ຍອດລວມ:</span>
                  <span className="font-semibold">{totalAmount.toFixed(2)} ກີບ</span>
                </div>
                <div className="flex justify-between mb-2">
                  <span className="font-semibold">ຈ່າຍແລ້ວ:</span>
                  <span className="font-semibold text-green-600">{totalPaid.toFixed(2)} ກີບ</span>
                </div>
                <div className="flex justify-between mb-2">
                  <span className="font-semibold">ຄ້າງຈ່າຍ:</span>
                  <span className="font-semibold text-red-600">{remainingAmount.toFixed(2)} ກີບ</span>
                </div>
              </div>

              {/* Payment History */}
              {payments.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-3 pb-2 border-b" style={{ color: '#1e3a5f' }}>
                    ປະວັດການຊຳລະ
                  </h3>
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2" style={{ color: '#1e3a5f' }}>ຈຳນວນ</th>
                        <th className="text-left py-2" style={{ color: '#1e3a5f' }}>ວິຘທີ</th>
                        <th className="text-left py-2" style={{ color: '#1e3a5f' }}>ວັນທີ</th>
                        <th className="text-left py-2" style={{ color: '#1e3a5f' }}>Cashier</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((payment) => (
                        <tr key={payment.Payment_ID} className="border-b">
                          <td className="py-2">{parseFloat(payment.Amount_Paid).toFixed(2)} ກີບ</td>
                          <td className="py-2">{payment.Payment_method}</td>
                          <td className="py-2">{new Date(payment.Payment_Date).toLocaleString('lo-LA')}</td>
                          <td className="py-2">{payment.cashier_first_name} {payment.cashier_last_name}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Footer */}
              <div className="mt-12 pt-6 border-t text-center">
                <p className="text-gray-600">ຂອບໃຈທີ່ໃຊ້ບໍລິການ</p>
                <p className="text-sm text-gray-500 mt-2">ຖ້າມີຂໍ້ສົງໃຈ ກະລຸນາຕິດຕໍ່: 021-XXX-XXX</p>
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ບໍ່ພົບຂໍ້ມູນ
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Invoice
