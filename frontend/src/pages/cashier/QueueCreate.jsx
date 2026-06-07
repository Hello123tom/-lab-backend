import { useState } from 'react'
import api from '../../lib/axios'
import QueueTicket from './QueueTicket'

const QueueCreate = ({ orderId, patientName, onSuccess }) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [queueNumber, setQueueNumber] = useState(null)
  const [selectedPriority, setSelectedPriority] = useState(null)
  const [showTicket, setShowTicket] = useState(false)

  const handlePrioritySelect = async (priority) => {
    setLoading(true)
    setError('')
    try {
      const res = await api.post('/api/queues', {
        order_id: orderId,
        priority
      })
      setQueueNumber(res.data.queue_number)
      setSelectedPriority(priority)
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການອອກຄິວ')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (queueNumber) {
      onSuccess(queueNumber)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div
        className="w-full max-w-md mx-4 rounded-2xl p-8 shadow-2xl"
        style={{
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        }}
      >
        {!queueNumber ? (
          <>
            <h2 className="text-2xl font-bold text-center mb-8" style={{ color: '#1e3a5f' }}>
              ເລືອກລະດັບຄວາມຮີບດ່ວນ
            </h2>

            <div className="space-y-4">
              <button
                onClick={() => handlePrioritySelect('Normal')}
                disabled={loading}
                className="w-full py-6 rounded-xl text-white font-bold text-lg transition-all duration-200 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ backgroundColor: '#1e3a5f' }}
              >
                ປົກກະຕິ (Normal)
              </button>

              <button
                onClick={() => handlePrioritySelect('Urgent')}
                disabled={loading}
                className="w-full py-6 rounded-xl text-white font-bold text-lg transition-all duration-200 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ backgroundColor: '#f59e0b' }}
              >
                ຮີບດ່ວນ (Urgent)
              </button>

              <button
                onClick={() => handlePrioritySelect('Emergency')}
                disabled={loading}
                className="w-full py-6 rounded-xl text-white font-bold text-lg transition-all duration-200 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ backgroundColor: '#dc2626' }}
              >
                ສຸກເສີນ (Emergency)
              </button>
            </div>

            {error && (
              <div className="mt-4 px-4 py-3 rounded-lg text-sm bg-red-50 text-red-600 border border-red-200 text-center">
                {error}
              </div>
            )}
          </>
        ) : (
          <div className="text-center">
            <h2 className="text-xl font-semibold mb-4" style={{ color: '#1e3a5f' }}>
              ອອກຄິວສຳເລັດ!
            </h2>
            <div
              className="inline-flex items-center justify-center w-32 h-32 rounded-full mb-6"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              <span className="text-5xl font-bold text-white">{queueNumber}</span>
            </div>
            <p className="text-gray-600 mb-6" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ເລກຄິວຂອງທ່ານ
            </p>
            <div className="space-y-3">
              <button
                onClick={() => setShowTicket(true)}
                className="w-full py-3 rounded-lg text-white font-semibold transition-all duration-200 hover:opacity-90"
                style={{ backgroundColor: '#1e3a5f' }}
              >
                ພິມບັດຄິວ
              </button>
              <button
                onClick={handleClose}
                className="w-full py-3 rounded-lg bg-gray-200 text-gray-700 font-semibold transition-all duration-200 hover:bg-gray-300"
              >
                ປິດ
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Queue Ticket Modal */}
      {showTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-4xl mx-4">
            <QueueTicket
              queueNumber={queueNumber}
              priority={selectedPriority}
              patientName={patientName}
              onClose={() => setShowTicket(false)}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default QueueCreate
