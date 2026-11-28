import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../lib/axios'
import * as XLSX from 'xlsx'

const RevenueDashboard = () => {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('revenue')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [revenueData, setRevenueData] = useState(null)
  const [ordersData, setOrdersData] = useState([])
  const [queuesData, setQueuesData] = useState([])
  const [patientsData, setPatientsData] = useState([])
  const [resultsSummary, setResultsSummary] = useState([])
  const [patientsByCategory, setPatientsByCategory] = useState([])
  const [waitingSummary, setWaitingSummary] = useState([])
  const [patientStats, setPatientStats] = useState(null)
  const [testsData, setTestsData] = useState([])

  useEffect(() => {
    fetchAllData()
  }, [])

  useEffect(() => {
    if (activeTab === 'tests') {
      fetchTests()
    }
  }, [activeTab])

  const fetchAllData = async () => {
    // First load: determine initial date range
    await fetchRevenueInit();
    // After dates are set, fetch the rest
    await Promise.all([
      fetchOrders(),
      fetchQueues(),
      fetchPatients(),
      fetchPatientStats()
    ]);
  };

  // Initial load: no date filter, auto-detect earliest date
  const fetchRevenueInit = async () => {
    setLoading(true)
    setError('')
    try {
      // Get the earliest payment date from the system
      const earliestRes = await api.get('/api/admin/revenue/earliest')
      const earliest = earliestRes.data.data.earliest_date
      const today = new Date().toISOString().split('T')[0]

      if (earliest) {
        // Format: earliest might be "2026-06-26T00:00:00.000Z" or "2026-06-26"
        const formattedEarliest = earliest.split('T')[0]
        setDateFrom(formattedEarliest)
      } else {
        setDateFrom(today)
      }
      setDateTo(today)

      // Now fetch revenue with full date range
      const fromDate = earliest ? earliest.split('T')[0] : today
      const res = await api.get(`/api/admin/revenue?from=${fromDate}&to=${today}`)
      setRevenueData(res.data.data)
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນລາຍຮັບ')
    } finally {
      setLoading(false)
    }
  }

  // Search with selected date range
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
      setResultsSummary(res.data.data.results_summary || [])
      setPatientsByCategory(res.data.data.patients_by_category || [])
    } catch (err) {
      console.error('Failed to fetch orders:', err)
    }
  }

  const fetchQueues = async () => {
    try {
      const res = await api.get(`/api/admin/reports/queues?from=${dateFrom}&to=${dateTo}`)
      console.log('queues raw:', res.data.data.queue_history[0])
      setQueuesData(res.data.data.queue_history || [])
      setWaitingSummary(res.data.data.waiting_summary || [])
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

  const fetchPatientStats = async () => {
    try {
      const res = await api.get(`/api/admin/reports/patients?from=${dateFrom}&to=${dateTo}`)
      setPatientStats(res.data.data.patient_stats || null)
    } catch (err) {
      console.error('Failed to fetch patient stats:', err)
    }
  }

  const fetchTests = async () => {
    try {
      const res = await api.get('/api/admin/tests')
      setTestsData(res.data.data || [])
    } catch (err) {
      console.error('Failed to fetch tests:', err)
    }
  }

  const handleSearch = () => {
    Promise.all([
      fetchRevenue(),
      fetchOrders(),
      fetchQueues(),
      fetchPatients(),
      fetchPatientStats()
    ])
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

  const exportResultsSummary = () => {
    const exportData = resultsSummary.map(item => ({
      'Result_ID': item.Result_ID,
      'Test_Name': item.Test_Name,
      'Result_Status': item.Result_Status,
      'Approved_at': item.Approved_at?.split('T')[0]
    }))
    exportToExcel(exportData, 'ຜົນຕວດພາບລວມ')
  }

  const exportPatientsByCategory = () => {
    const exportData = patientsByCategory.map(item => ({
      'Category_Name': item.Category_Name,
      'patient_count': item.patient_count
    }))
    exportToExcel(exportData, 'ຄົນເຈັບຕາມປະເພດ')
  }

  const exportPatientStats = () => {
    if (!patientStats) return

    const wb = XLSX.utils.book_new()

    // Sheet 1: ແຍກເພດ
    if (patientStats.by_gender && patientStats.by_gender.length > 0) {
      const genderData = patientStats.by_gender.map(item => ({
        'Gender': item.Gender,
        'count': item.count
      }))
      const wsGender = XLSX.utils.json_to_sheet(genderData)
      XLSX.utils.book_append_sheet(wb, wsGender, 'ແຍກເພດ')
    }

    // Sheet 2: ແຍກອາຍຸ
    if (patientStats.by_age_group && patientStats.by_age_group.length > 0) {
      const ageData = patientStats.by_age_group.map(item => ({
        'age_group': item.age_group,
        'count': item.count
      }))
      const wsAge = XLSX.utils.json_to_sheet(ageData)
      XLSX.utils.book_append_sheet(wb, wsAge, 'ແຍກອາຍຸ')
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    XLSX.writeFile(wb, `ສະຖິຕິຄົນເຈັບ_${timestamp}.xlsx`)
  }

  const exportTests = () => {
    const exportData = testsData.map(item => ({
      'Test_Code': item.Test_Code,
      'Test_Name': item.Test_Name,
      'Category_Name': item.Category_Name,
      'Price': parseFloat(item.Price).toFixed(2),
      'Description': item.Description || '-',
      'Is_active': item.Is_active === 1 ? 'ເປີດໃຊ້' : 'ປິດໃຊ້'
    }))
    exportToExcel(exportData, 'ລາຄາການຕວດ')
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
              {(parseFloat(revenueData.summary.total_revenue) || 0).toFixed(2)} ກີບ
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
              {(parseFloat(revenueData.summary.total_refund) || 0).toFixed(2)} ກີບ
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
              {(parseFloat(revenueData.summary.net_amount) || 0).toFixed(2)} ກີບ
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
      <div className="flex gap-4 flex-wrap">
        <button
          onClick={() => setActiveTab('revenue')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${activeTab === 'revenue'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          style={activeTab === 'revenue' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ລາຍຮັບ
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${activeTab === 'orders'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          style={activeTab === 'orders' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ລາຍການ Order
        </button>
        <button
          onClick={() => setActiveTab('queues')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${activeTab === 'queues'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          style={activeTab === 'queues' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ຄິວ
        </button>
        <button
          onClick={() => setActiveTab('patients')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${activeTab === 'patients'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          style={activeTab === 'patients' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ຄົນເຈັບ
        </button>
        <button
          onClick={() => setActiveTab('results_summary')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${activeTab === 'results_summary'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          style={activeTab === 'results_summary' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ຜົນຕວດພາບລວມ
        </button>
        <button
          onClick={() => setActiveTab('patients_by_category')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${activeTab === 'patients_by_category'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          style={activeTab === 'patients_by_category' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ຄົນເຈັບຕາມປະເພດ
        </button>
        <button
          onClick={() => setActiveTab('patient_stats')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${activeTab === 'patient_stats'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          style={activeTab === 'patient_stats' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ສະຖິຕິຄົນເຈັບ
        </button>
        <button
          onClick={() => setActiveTab('tests')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${activeTab === 'tests'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          style={activeTab === 'tests' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ລາຄາການຕວດ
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
                      ວິທີຊຳລະ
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

          {/* Waiting Summary Section */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <h3 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
              ສະຫຼຸບຄິວລໍຖ້າ
            </h3>
            {waitingSummary.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                        Category_Name
                      </th>
                      <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                        waiting_count
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {waitingSummary.map((item) => (
                      <tr key={item.Category_Name} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-4">{item.Category_Name}</td>
                        <td className="py-3 px-4">{item.waiting_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
                ບໍ່ມີຂໍ້ມູນໃນຊ່ວງເວລານີ້
              </div>
            )}
          </div>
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

      {/* Results Summary Tab */}
      {activeTab === 'results_summary' && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: '#1e3a5f' }}>
              ຜົນຕວດພາບລວມ
            </h2>
            <button
              onClick={exportResultsSummary}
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
          ) : resultsSummary.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Result_ID
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Test_Name
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Result_Status
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Approved_at
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {resultsSummary.map((result) => (
                    <tr key={result.Result_ID} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">{result.Result_ID}</td>
                      <td className="py-3 px-4">{result.Test_Name}</td>
                      <td className="py-3 px-4">{result.Result_Status}</td>
                      <td className="py-3 px-4">{result.Approved_at?.split('T')[0]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ບໍ່ມີຂໍ້ມູນໃນຊ່ວງເວລານີ້
            </div>
          )}
        </div>
      )}

      {/* Patients By Category Tab */}
      {activeTab === 'patients_by_category' && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: '#1e3a5f' }}>
              ຄົນເຈັບຕາມປະເພດ
            </h2>
            <button
              onClick={exportPatientsByCategory}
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
          ) : patientsByCategory.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Category_Name
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      patient_count
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {patientsByCategory.map((item) => (
                    <tr key={item.Category_Name} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">{item.Category_Name}</td>
                      <td className="py-3 px-4">{item.patient_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ບໍ່ມີຂໍ້ມູນໃນຊ່ວງເວລານີ້
            </div>
          )}
        </div>
      )}

      {/* Patient Stats Tab */}
      {activeTab === 'patient_stats' && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: '#1e3a5f' }}>
              ສະຖິຕິຄົນເຈັບ
            </h2>
            <button
              onClick={exportPatientStats}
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
          ) : patientStats ? (
            <div className="space-y-6">
              {/* Total */}
              <div
                className="rounded-xl p-6 backdrop-blur-md"
                style={{
                  background: 'rgba(255, 255, 255, 0.9)',
                  border: '1px solid rgba(30, 58, 95, 0.1)',
                }}
              >
                <p className="text-sm text-gray-600 mb-2">ຍອດຮວມຄົນເຈັບ</p>
                <p className="text-3xl font-bold" style={{ color: '#1e3a5f' }}>
                  {patientStats.total}
                </p>
              </div>

              {/* By Gender */}
              {patientStats.by_gender && patientStats.by_gender.length > 0 && (
                <div
                  className="rounded-xl p-6 backdrop-blur-md"
                  style={{
                    background: 'rgba(255, 255, 255, 0.9)',
                    border: '1px solid rgba(30, 58, 95, 0.1)',
                  }}
                >
                  <h3 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
                    ແຍກເພດ
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                            ເພດ
                          </th>
                          <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                            ຈຳນວນ
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {patientStats.by_gender.map((item) => (
                          <tr key={item.Gender} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-3 px-4">{item.Gender}</td>
                            <td className="py-3 px-4">{item.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* By Age Group */}
              {patientStats.by_age_group && patientStats.by_age_group.length > 0 && (
                <div
                  className="rounded-xl p-6 backdrop-blur-md"
                  style={{
                    background: 'rgba(255, 255, 255, 0.9)',
                    border: '1px solid rgba(30, 58, 95, 0.1)',
                  }}
                >
                  <h3 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
                    ແຍກກຸ່ມອາຍຸ
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                            ກຸ່ມອາຍຸ
                          </th>
                          <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                            ຈຳນວນ
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {patientStats.by_age_group.map((item) => (
                          <tr key={item.age_group} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-3 px-4">{item.age_group}</td>
                            <td className="py-3 px-4">{item.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ບໍ່ມີຂໍ້ມູນໃນຊ່ວງເວລານີ້
            </div>
          )}
        </div>
      )}

      {/* Tests Tab */}
      {activeTab === 'tests' && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: '#1e3a5f' }}>
              ລາຄາການຕວດ
            </h2>
            <button
              onClick={exportTests}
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
          ) : testsData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Test_Code
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Test_Name
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Category_Name
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      Price
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ສະຖານະ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {testsData.map((test) => (
                    <tr key={test.Test_ID} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">{test.Test_Code}</td>
                      <td className="py-3 px-4">{test.Test_Name}</td>
                      <td className="py-3 px-4">{test.Category_Name}</td>
                      <td className="py-3 px-4">{parseFloat(test.Price).toFixed(2)} ກີບ</td>
                      <td className="py-3 px-4">
                        {test.Is_active === 1 ? (
                          <span className="px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-700">
                            ເປີດໃຊ້
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-full text-sm font-medium bg-gray-100 text-gray-700">
                            ປິດໃຊ້
                          </span>
                        )}
                      </td>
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
