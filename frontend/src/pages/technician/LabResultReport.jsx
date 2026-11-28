import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useReactToPrint } from 'react-to-print'
import { useAuth } from '../../hooks/useAuth'
import api from '../../lib/axios'

const LabResultReport = () => {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const printRef = useRef()
  
  const [order, setOrder] = useState(null)
  const [items, setItems] = useState([])
  const [results, setResults] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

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
      
      // Fetch results for each reported item
      const reportedItems = (res.data.items || []).filter(item => item.item_status === 'Reported')
      const resultPromises = reportedItems.map(item => 
        item.result_id ? fetchResult(item.result_id) : Promise.resolve(null)
      )
      await Promise.all(resultPromises)
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ')
    } finally {
      setLoading(false)
    }
  }

  const fetchResult = async (resultId) => {
    try {
      const res = await api.get(`/api/results/${resultId}`)
      setResults(prev => ({
        ...prev,
        [resultId]: res.data.data
      }))
    } catch (err) {
      console.error('Failed to fetch result:', err)
    }
  }

  const handlePrint = useReactToPrint({
    contentRef: printRef,
  })

  const reportedItems = items.filter(item => item.item_status === 'Reported')
  const canPrint = reportedItems.length > 0
    && (order?.payment_status === 'Paid' || order?.payment_status === 'No Charge')

  const handleBack = () => {
    if (user?.role === 'Cashier') {
      navigate('/cashier')
    } else {
      navigate(`/technician/order/${orderId}`)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print">
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <div className="flex items-center justify-between">
            <button
              onClick={handleBack}
              className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              ກັບຄືນ
            </button>
            <button
              onClick={handlePrint}
              disabled={!canPrint}
              className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              {canPrint ? 'ພິມໃບຜົນ' : 'ຕ້ອງຊຳລະເງິນກ່ອນ'}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="no-print px-4 py-3 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200">
          {error}
        </div>
      )}

      {/* Report Preview */}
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
              ໃບລາຍງານຜົນການຕວດ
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
              </div>

              {/* Reported Items */}
              {reportedItems.length > 0 ? (
                reportedItems.map((item) => {
                  const result = results[item.result_id]
                  return (
                    <div key={item.order_item_id} className="mb-6 pb-6 border-b border-gray-200">
                      {/* Test Info */}
                      <div className="mb-4">
                        <h3 className="text-lg font-semibold mb-1" style={{ color: '#1e3a5f' }}>
                          {item.test_name}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {item.test_code} - {item.category_name}
                        </p>
                      </div>

                      {/* Result Details */}
                      {result && result.details && result.details.length > 0 ? (
                        <table className="w-full mb-4">
                          <thead>
                            <tr className="border-b">
                              <th className="text-left py-2" style={{ color: '#1e3a5f' }}>ພາລາມິເຕີ</th>
                              <th className="text-left py-2" style={{ color: '#1e3a5f' }}>ຫົວໜວຍ</th>
                              <th className="text-left py-2" style={{ color: '#1e3a5f' }}>ຄ່າອ້າງອີງ</th>
                              <th className="text-left py-2" style={{ color: '#1e3a5f' }}>ຜົນ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {result.details.map((detail) => (
                              <tr key={detail.parameter_id} className="border-b">
                                <td className="py-2">{detail.parameter_name}</td>
                                <td className="py-2">{detail.unit}</td>
                                <td className="py-2">{detail.reference_range}</td>
                                <td className="py-2 font-semibold">{detail.result_value}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : result && result.result_summary ? (
                        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                          <p className="font-medium">{result.result_summary}</p>
                        </div>
                      ) : null}

                      {/* Remark */}
                      {result && result.remark && (
                        <div className="mb-4">
                          <p className="text-sm text-gray-600">
                            <span className="font-semibold">ໝາຍເຫດ:</span> {result.remark}
                          </p>
                        </div>
                      )}
                    </div>
                  )
                })
              ) : (
                <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
                  ບໍ່ພົບຜົນການຕວດທີ່ລາຍງານແລ້ວ
                </div>
              )}

              {/* Footer */}
              <div className="mt-12 pt-6 border-t text-center">
                <p className="text-gray-600">ຜົນການຕວດນີ້ຖືກອະນຸມັດໂດຍພະນັກງານຫ້ອງແລັບ</p>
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

export default LabResultReport
