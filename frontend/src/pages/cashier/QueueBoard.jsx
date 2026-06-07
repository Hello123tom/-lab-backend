import { useState, useEffect, useRef } from 'react'
import api from '../../lib/axios'

const QueueBoard = () => {
  const [queues, setQueues] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isPaused, setIsPaused] = useState(false)
  const pollingRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    fetchQueues()
    startPolling()

    return () => {
      stopPolling()
    }
  }, [])

  const startPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current)
    }
    pollingRef.current = setInterval(() => {
      if (!isPaused) {
        fetchQueues()
      }
    }, 10000)
  }

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current)
      pollingRef.current = null
    }
  }

  const fetchQueues = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/api/queues/board')
      setQueues(res.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ')
    } finally {
      setLoading(false)
    }
  }

  const handleInputFocus = () => {
    setIsPaused(true)
  }

  const handleInputBlur = () => {
    setIsPaused(false)
  }

  const getPriorityBadge = (priority) => {
    const badges = {
      'Emergency': { bg: 'bg-red-100', text: 'text-red-700', label: 'ສຸກເສີນ' },
      'Urgent': { bg: 'bg-orange-100', text: 'text-orange-700', label: 'ຮີບດ່ວນ' },
      'Normal': { bg: 'bg-blue-100', text: 'text-blue-700', label: 'ປົກກະຕິ' }
    }
    const badge = badges[priority] || { bg: 'bg-gray-100', text: 'text-gray-700', label: priority }
    return (
      <span className={`px-3 py-1 rounded-full text-sm font-medium ${badge.bg} ${badge.text}`}>
        {badge.label}
      </span>
    )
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

  const activeQueues = queues.filter(q => q.Status === 'Calling' || q.Status === 'In Progress')
  const waitingQueues = queues.filter(q => q.Status === 'Waiting')

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold" style={{ color: '#1e3a5f' }}>
        ກະດານຄິວ
      </h1>

      {error && (
        <div className="px-4 py-3 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200">
          {error}
        </div>
      )}

      {/* Active Queues */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
          ກຳລັງເຮັດ ({activeQueues.length})
        </h2>

        {loading && queues.length === 0 ? (
          <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
            ກຳລັງໂຫຼດຂໍ້ມູນ...
          </div>
        ) : activeQueues.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeQueues.map((queue) => (
              <div
                key={queue.Queue_ID}
                className="p-4 rounded-lg border-2"
                style={{
                  background: 'rgba(255, 255, 255, 0.9)',
                  borderColor: queue.Status === 'Calling' ? '#3b82f6' : '#10b981',
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <span
                    className="text-3xl font-bold"
                    style={{ color: '#1e3a5f' }}
                  >
                    {queue.Queue_number}
                  </span>
                  {getPriorityBadge(queue.Priority)}
                </div>
                <div className="space-y-2">
                  <p className="font-medium text-gray-900">
                    {queue.First_name} {queue.Last_name}
                  </p>
                  <div className="flex items-center gap-2">
                    {getPaymentStatusBadge(queue.Payment_Status)}
                    <span className="text-sm text-gray-500">
                      {queue.Status === 'Calling' ? 'ກຳລັງເອີ້ນ' : 'ກຳລັງຕຣວ'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
            ບໍ່ມີຄິີວທີ່ກຳລັງເຮັດ
          </div>
        )}
      </div>

      {/* Waiting Queues */}
      <div
        className="rounded-xl p-6 backdrop-blur-md"
        style={{
          background: 'rgba(255, 255, 255, 0.8)',
          border: '1px solid rgba(30, 58, 95, 0.1)',
        }}
      >
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#1e3a5f' }}>
          ລໍຖ້າ ({waitingQueues.length})
        </h2>

        {waitingQueues.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {waitingQueues.map((queue) => (
              <div
                key={queue.Queue_ID}
                className="p-4 rounded-lg border border-gray-200"
                style={{
                  background: 'rgba(255, 255, 255, 0.9)',
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <span
                    className="text-2xl font-bold"
                    style={{ color: '#1e3a5f' }}
                  >
                    {queue.Queue_number}
                  </span>
                  {getPriorityBadge(queue.Priority)}
                </div>
                <div className="space-y-2">
                  <p className="font-medium text-gray-900">
                    {queue.First_name} {queue.Last_name}
                  </p>
                  <div className="flex items-center gap-2">
                    {getPaymentStatusBadge(queue.Payment_Status)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
            ບໍ່ມີຄິວທີ່ລໍຖ້າ
          </div>
        )}
      </div>
    </div>
  )
}

export default QueueBoard
