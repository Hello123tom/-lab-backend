import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../lib/axios'
import * as XLSX from 'xlsx'

const RevenueDashboard = () => {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('revenue')
  const [dateFrom, setDateFrom] = useState(new Date().toISOString().split('T')[0])
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  const [revenueData, setRevenueData] = useState(null)
  const [ordersData, setOrdersData] = useState([])
  const [queuesData, setQueuesData] = useState([])
  const [patientsData, setPatientsData] = useState([])

  useEffect(() => {
    fetchAllData()
  }, [])

  const fetchAllData = async () => {
    await Promise.all([
      fetchRevenue(),
      fetchOrders(),
      fetchQueues(),
      fetchPatients()
    ])
  }

  const fetchRevenue = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(`/api/admin/revenue?from=${dateFrom}&to=${dateTo}`)
      setRevenueData(res.data.data)
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນລາຍຮັບ')
    } finally {
      setLoading(false)
    }
  }

  const fetchOrders = async () => {
    try {
      const res = await api.get(`/api/admin/reports/orders?from=${dateFrom}&to=${dateTo}`)
      console.log('orders raw:', res.data.data.orders[0])
      setOrdersData(res.data.data.orders || [])
    } catch (err) {
      console.error('Failed to fetch orders:', err)
    }
  }

  const fetchQueues = async () => {
    try {
      const res = await api.get(`/api/admin/reports/queues?from=${dateFrom}&to=${dateTo}`)
       console.log('queues raw:', res.data.data.queue_history[0])
      setQueuesData(res.data.data.queue_history || [])
    } catch (err) {
      console.error('Failed to fetch queues:', err)
    }
  }

  const fetchPatients = async () => {
    try {
      const res = await api.get('/api/admin/reports/patients')
      setPatientsData(res.data.data.patients_list || [])
    } catch (err) {
      console.error('Failed to fetch patients:', err)
    }
  }

  const handleSearch = () => {
    fetchAllData()
  }

  const exportToExcel = (data, filename) => {
    const ws = XLSX.utils.json_to_sheet(data)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Report')
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    XLSX.writeFile(wb, `${filename}_${timestamp}.xlsx`)
  }

  const exportRevenue = () => {
    if (!revenueData?.by_day) return
    const exportData = revenueData.by_day.map(item => ({
      'ວັນທີ': item.payment_date,
      'ວິຘທີຊຳລະ': item.payment_method,
      'ຍອດຮັບ': parseFloat(item.total_revenue).toFixed(2),
      'ຍອດຄືນ': parseFloat(item.total_refund).toFixed(2),
      'ຍອດສຸດທິ': parseFloat(item.net_amount).toFixed(2),
      'ຈຳນວນຄັ້ງຊຳລະ': item.payment_count,
      'ຈຳນວນຄືນ': item.refund_count,
      'ຈຳນວນ Order': item.total_orders
    }))
    exportToExcel(exportData, 'ລາຍງານລາຍຮັບ')
  }

  const exportOrders = () => {
    const exportData = ordersData.map(item => ({
      'Order_ID': item.Order_ID,
      'ວັນທີ': item.Order_date?.split('T')[0],
      'HN': item.Hn_code,
      'ຊື່ຄົນເຈັບ': item.patient_name,
      'ຍອດລວມ': parseFloat(item.Total_Amount).toFixed(2),
      'ສະຖານະຊຳລະ': item.Payment_Status
    }))
    exportToExcel(exportData, 'ລາຍງານລາຍການOrder')
  }

  const exportQueues = () => {
    const exportData = queuesData.map(item => ({
      'Queue_Number': item.Queue_number,
      'Priority': item.Priority,
      'Status': item.Status,
      'ຊື່ຄົນເຈັບ': item.patient_name,
      'ວັນທີ': item.Queue_Date?.split('T')[0]
    }))
    exportToExcel(exportData, 'ລາຍງານຄິວ')
  }

  const exportPatients = () => {
    const exportData = patientsData.map(item => ({
      'HN': item.Hn_code,
      'ຊື່': item.First_name,
      'ນາມສະກຸນ': item.Last_name,
      'ເພດ': item.Gender,
      'ວັນເດືອນປີເກີດ': item.Birth_date?.split('T')[0],
      'ເບີໂທ': item.Phone
    }))
    exportToExcel(exportData, 'ລາຍງານຄົນເຈັບ')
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
            ລາຍງານລາຍຮັບ
          </h1>
          <button
            onClick={() => navigate('/admin')}
            className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
            style={{ backgroundColor: '#1e3a5f' }}
          >
            ກັບຄືນ
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200">
          {error}
        </div>
      )}

      {/* Date Range Picker */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        <div className="flex items-end gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
              ຈາກວັນທີ
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
              ຫາວັນທີ
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={handleSearch}
            disabled={loading}
            className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: '#1e3a5f' }}
          >
            {loading ? 'ກຳລັງຄົ້ນຫາ...' : 'ຄົ້ນຫາ'}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      {revenueData?.summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            className="rounded-xl p-6 backdrop-blur-md"
            style={{
              background: 'rgba(255, 255, 255, 0.8)',
              border: '1px solid rgba(30, 58, 95, 0.1)',
            }}
          >
            <p className="text-sm text-gray-600 mb-2">ຍອດຮັບທັງໝົດ</p>
            <p className="text-2xl font-bold" style={{ color: '#1e3a5f' }}>
              {parseFloat(revenueData.summary.total_revenue).toFixed(2)} ກີບ
            </p>
          </div>
          <div
            className="rounded-xl p-6 backdrop-blur-md"
            style={{
              background: 'rgba(255, 255, 255, 0.8)',
              border: '1px solid rgba(30, 58, 95, 0.1)',
            }}
          >
            <p className="text-sm text-gray-600 mb-2">ຍອດຄືນທັງໝົດ</p>
            <p className="text-2xl font-bold text-red-600">
              {parseFloat(revenueData.summary.total_refund).toFixed(2)} ກີບ
            </p>
          </div>
          <div
            className="rounded-xl p-6 backdrop-blur-md"
            style={{
              background: 'rgba(255, 255, 255, 0.8)',
              border: '1px solid rgba(30, 58, 95, 0.1)',
            }}
          >
            <p className="text-sm text-gray-600 mb-2">ຍອດສຸດທິ</p>
            <p className="text-2xl font-bold text-green-600">
              {parseFloat(revenueData.summary.net_amount).toFixed(2)} ກີບ
            </p>
          </div>
          <div
            className="rounded-xl p-6 backdrop-blur-md"
            style={{
              background: 'rgba(255, 255, 255, 0.8)',
              border: '1px solid rgba(30, 58, 95, 0.1)',
            }}
          >
            <p className="text-sm text-gray-600 mb-2">ຈຳນວນ Order</p>
            <p className="text-2xl font-bold" style={{ color: '#1e3a5f' }}>
              {revenueData.summary.total_orders}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-4">
        <button
          onClick={() => setActiveTab('revenue')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${
            activeTab === 'revenue'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
          style={activeTab === 'revenue' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ລາຍຮັບ
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${
            activeTab === 'orders'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
          style={activeTab === 'orders' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ລາຍການ Order
        </button>
        <button
          onClick={() => setActiveTab('queues')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${
            activeTab === 'queues'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
          style={activeTab === 'queues' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ຄິວ
        </button>
        <button
          onClick={() => setActiveTab('patients')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${
            activeTab === 'patients'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
          style={activeTab === 'patients' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ຄົນເຈັບ
        </button>
      </div>

      {/* Revenue Tab */}
      {activeTab === 'revenue' && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: '#1e3a5f' }}>
              ລາຍຮັບລາຍວັນ
            </h2>
            <button
              onClick={exportRevenue}
              className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              Export Excel
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ກຳລັງໂຫຼດຂໍ້ມູນ...
            </div>
          ) : revenueData?.by_day && revenueData.by_day.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ວັນທີ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ວິຘທີຊຳລະ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ຍອດຮັບ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ຍອດຄືນ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ຍອດສຸດທິ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ຈຳນວນຄັ້ງ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {revenueData.by_day.map((item, index) => (
                    <tr key={index} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">{item.payment_date}</td>
                      <td className="py-3 px-4">{item.payment_method}</td>
                      <td className="py-3 px-4">{parseFloat(item.total_revenue).toFixed(2)} ກີບ</td>
                      <td className="py-3 px-4">{parseFloat(item.total_refund).toFixed(2)} ກີບ</td>
                      <td className="py-3 px-4">{parseFloat(item.net_amount).toFixed(2)} ກີບ</td>
                      <td className="py-3 px-4">{item.payment_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ບໍ່ພົບຂໍ້ມູນ
            </div>
          )}
        </div>
      )}

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: '#1e3a5f' }}>
              ລາຍການ Order
            </h2>
            <button
              onClick={exportOrders}
              className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              Export Excel
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ກຳລັງໂຫຼດຂໍ້ມູນ...
            </div>
          ) : ordersData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Order_ID
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ວັນທີ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      HN
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ຊື່ຄົນເຈັບ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ຍອດ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ສະຖານະຊຳລະ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ordersData.map((order) => (
                    <tr key={order.Order_ID} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">{order.Order_ID}</td>
                      <td className="py-3 px-4">{order.Order_date?.split('T')[0]}</td>
                      <td className="py-3 px-4">{order.Hn_code}</td>
                      <td className="py-3 px-4">{order.patient_name}</td>
                      <td className="py-3 px-4">{parseFloat(order.Total_Amount).toFixed(2)} ກີບ</td>
                      <td className="py-3 px-4">{order.Payment_Status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ບໍ່ພົບຂໍ້ມູນ
            </div>
          )}
        </div>
      )}

      {/* Queues Tab */}
      {activeTab === 'queues' && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: '#1e3a5f' }}>
              ຄິວ
            </h2>
            <button
              onClick={exportQueues}
              className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              Export Excel
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ກຳລັງໂຫຼດຂໍ້ມູນ...
            </div>
          ) : queuesData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Queue_Number
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Priority
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Status
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ຊື່ຄົນເຈັບ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ວັນທີ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {queuesData.map((queue) => (
                    <tr key={queue.Queue_ID} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">{queue.Queue_number}</td>   
                      <td className="py-3 px-4">{queue.Priority}</td>
                      <td className="py-3 px-4">{queue.Status}</td>
                      <td className="py-3 px-4">{queue.patient_name}</td> 
                      <td className="py-3 px-4">{queue.Queue_Date?.split('T')[0]}</td> 
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ບໍ່ພົບຂໍ້ມູນ
            </div>
          )}
        </div>
      )}

      {/* Patients Tab */}
      {activeTab === 'patients' && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: '#1e3a5f' }}>
              ຄົນເຈັບ
            </h2>
            <button
              onClick={exportPatients}
              className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              Export Excel
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ກຳລັງໂຫຼດຂໍ້ມູນ...
            </div>
          ) : patientsData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      HN
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ຊື່
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ນາມສະກຸນ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ເພດ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ວັນເດືອນປີເກີດ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ເບີໂທ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {patientsData.map((patient) => (
                    <tr key={patient.Patient_ID} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">{patient.Hn_code}</td>
                      <td className="py-3 px-4">{patient.First_name}</td>
                      <td className="py-3 px-4">{patient.Last_name}</td>
                      <td className="py-3 px-4">{patient.Gender}</td>
                      <td className="py-3 px-4">{patient.Birth_date?.split('T')[0]}</td>
                      <td className="py-3 px-4">{patient.Phone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ບໍ່ພົບຂໍ້ມູນ
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default RevenueDashboard
