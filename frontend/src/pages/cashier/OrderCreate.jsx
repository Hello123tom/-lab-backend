import { useState, useEffect } from 'react'
import api from '../../lib/axios'
import QueueCreate from './QueueCreate'

const OrderCreate = ({ patient, onBack, onSuccess }) => {
  const [categories, setCategories] = useState([])
  const [tests, setTests] = useState([])
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [selectedTests, setSelectedTests] = useState([])
  const [symptom, setSymptom] = useState('')
  const [diagnosis, setDiagnosis] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [createdOrderId, setCreatedOrderId] = useState(null)

  useEffect(() => {
    fetchCategories()
  }, [])

  useEffect(() => {
    if (selectedCategory) {
      fetchTests(selectedCategory)
    } else {
      setTests([])
    }
  }, [selectedCategory])

  const fetchCategories = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/api/categories')
      setCategories(res.data.data || [])
      if (res.data.data && res.data.data.length > 0) {
        setSelectedCategory(res.data.data[0].Category_ID)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການໂຫຼດຂໍ້ມູນ')
    } finally {
      setLoading(false)
    }
  }

  const fetchTests = async (categoryId) => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(`/api/tests?category_id=${categoryId}`)
      setTests(res.data.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການໂຫຼດຂໍ້ມູນ')
      setTests([])
    } finally {
      setLoading(false)
    }
  }

  const handleTestToggle = (test) => {
  setSelectedTests(prev => {
    if (prev.find(t => t.Test_ID === test.Test_ID)) {
      return prev.filter(t => t.Test_ID !== test.Test_ID)
    } else {
      return [...prev, test]
    }
  })
}

  const handleSubmit = async () => {
    if (selectedTests.length === 0) {
      setError('ກະລຸນາເລືອກຢ່າງໜ້ອຍ 1 ລາຍການ')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      const res = await api.post('/api/orders', {
        patient_id: patient.Patient_ID,
        symptom,
        diagnosis,
        test_ids: selectedTests.map(t => t.Test_ID)
      })
      setCreatedOrderId(res.data.order_id)
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກ')
    } finally {
      setSubmitting(false)
    }
  }

  const handleQueueSuccess = (queueNumber) => {
    setCreatedOrderId(null)
    onSuccess(queueNumber)
  }

  const calculateTotal = () => {
  return selectedTests.reduce((sum, test) => {
    const price = parseFloat(test.Price) || 0
    return sum + price
  }, 0)
}

  // const getSelectedTestsDetails = () => selectedTests
  const getSelectedTestsDetails = () => {
  console.log('selectedTests:', selectedTests)
  return selectedTests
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
              ສ້າງໃບສັ່ງຕວດໃໝ່
            </h1>
            <p className="text-gray-600 mt-1" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              {patient.First_name} {patient.Last_name} (HN: {patient.Hn_code})
            </p>
          </div>
        </div>
      </div>

      {/* Form Section */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
          ຂໍ້ມູນການຕວດ
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
              ອາການ (Symptom) <span className="text-gray-400">(ບໍ່ບັງຄັບ)</span>
            </label>
            <input
              type="text"
              value={symptom}
              onChange={(e) => setSymptom(e.target.value)}
              placeholder="ປ້ອນອາການ..."
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
              style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
              ການວິນິດໄສ (Diagnosis) <span className="text-gray-400">(ບໍ່ບັງຄັບ)</span>
            </label>
            <input
              type="text"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              placeholder="ປ້ອນການວິນິດໄສ..."
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
              style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}
            />
          </div>
        </div>

        {/* Category Tabs */}
        <h3 className="text-md font-semibold mb-3" style={{ color: '#1e3a5f' }}>
          ໝວດໝູ່ການຕວດ
        </h3>
        <div className="flex gap-2 mb-6 flex-wrap">
          {categories.map((category) => (
            <button
              key={category.Category_ID}
              onClick={() => setSelectedCategory(category.Category_ID)}
              className={`px-4 py-2 rounded-lg font-medium transition-all duration-200 ${
                selectedCategory === category.Category_ID
                  ? 'text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
              style={
                selectedCategory === category.Category_ID
                  ? { backgroundColor: '#1e3a5f' }
                  : {}
              }
            >
              {category.Category_Name}
            </button>
          ))}
        </div>

        {/* Tests List */}
        {loading && (
          <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
            ກຳລັງໂຫຼດຂໍ້ມູນ...
          </div>
        )}

        {!loading && tests.length > 0 && (
          <div className="space-y-3 mb-6">
            {tests.map((test) => (
              <label
                key={test.Test_ID}
                className="flex items-center justify-between p-4 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer transition"
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={selectedTests.find(t => t.Test_ID === test.Test_ID) !== undefined}
onChange={() => handleTestToggle(test)}
                    className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <p className="font-medium text-gray-900">{test.Test_Name}</p>
                    <p className="text-sm text-gray-500">{test.Test_Code}</p>
                  </div>
                </div>
                <p className="font-semibold" style={{ color: '#1e3a5f' }}>
                  {parseFloat(test.Price).toFixed(2)} ກີບ
                </p>
              </label>
            ))}
          </div>
        )}

        {!loading && tests.length === 0 && selectedCategory && (
          <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
            ບໍ່ພົບລາຍການຕວດໃນໝວດໝູ່ນີ້
          </div>
        )}

        {error && (
          <div className="px-4 py-3 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200">
            {error}
          </div>
        )}
      </div>

      {/* Summary Section */}
      {selectedTests.length > 0 && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
            ສະຫຼຸບລາຍການ
          </h2>

          <div className="space-y-2 mb-4">
            {getSelectedTestsDetails().map((test) => (
              <div key={test.Test_ID} className="flex justify-between text-sm">
                <span className="text-gray-700">{test.Test_Name}</span>
                <span className="font-medium">{(parseFloat(test.Price) || 0).toFixed(2)} ກີບ</span>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-200 pt-4 flex justify-between items-center">
            <span className="text-lg font-semibold" style={{ color: '#1e3a5f' }}>
              ຍອດຮວມ
            </span>
            <span className="text-2xl font-bold" style={{ color: '#1e3a5f' }}>
              {calculateTotal().toFixed(2)} ກີບ
            </span>
          </div>
        </div>
      )}

      {/* Submit Button */}
      <button
        onClick={handleSubmit}
        disabled={submitting || selectedTests.length === 0}
        className="w-full py-4 rounded-lg text-white font-semibold text-lg transition-all duration-200 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
        style={{ backgroundColor: '#1e3a5f' }}
      >
        {submitting ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກ Order'}
      </button>

      {/* Queue Create Modal */}
      {createdOrderId && (
        <QueueCreate 
          orderId={createdOrderId} 
          patientName={`${patient.First_name} ${patient.Last_name}`}
          onSuccess={handleQueueSuccess} 
        />
      )}
    </div>
  )
}

export default OrderCreate
