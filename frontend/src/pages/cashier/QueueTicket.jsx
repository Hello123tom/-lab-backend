import { useRef } from 'react'
import { useReactToPrint } from 'react-to-print'

const QueueTicket = ({ queueNumber, priority, patientName, onClose }) => {
  const printRef = useRef()

  const handlePrint = useReactToPrint({
    contentRef: printRef,
  })

  const getPriorityBadge = (priority) => {
    const badges = {
      'Emergency': { bg: 'bg-red-100', text: 'text-red-700', label: 'ສຸກເສີນ' },
      'Urgent': { bg: 'bg-orange-100', text: 'text-orange-700', label: 'ຮີບດ່ວນ' },
      'Normal': { bg: 'bg-blue-100', text: 'text-blue-700', label: 'ປົກກະຕິ' }
    }
    const badge = badges[priority] || { bg: 'bg-gray-100', text: 'text-gray-700', label: priority }
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${badge.bg} ${badge.text}`}>
        {badge.label}
      </span>
    )
  }

  const now = new Date()
  const dateStr = now.toLocaleDateString('lo-LA')
  const timeStr = now.toLocaleTimeString('lo-LA', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex items-center justify-between">
        <button
          onClick={onClose}
          className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
          style={{ backgroundColor: '#1e3a5f' }}
        >
          ປິດ
        </button>
        <button
          onClick={handlePrint}
          className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
          style={{ backgroundColor: '#1e3a5f' }}
        >
          ພິມບັດຄິວ
        </button>
      </div>

      {/* Ticket Preview */}
      <div className="flex justify-center">
        <div
          ref={printRef}
          className="bg-white p-4 shadow-lg"
          style={{ width: '80mm', minHeight: '120mm' }}
        >
          {/* Header */}
          <div className="text-center border-b-2 border-gray-300 pb-3 mb-4">
            <h1 className="text-lg font-bold mb-1" style={{ color: '#1e3a5f' }}>
              ໂຮງໝໍລາວ - ຫ້ອງແລັບ
            </h1>
            <p className="text-sm text-gray-600">ບັດຄິວ</p>
          </div>

          {/* Queue Number */}
          <div className="text-center mb-4">
            <p className="text-6xl font-bold" style={{ color: '#1e3a5f' }}>
              {queueNumber}
            </p>
          </div>

          {/* Priority Badge */}
          <div className="flex justify-center mb-4">
            {getPriorityBadge(priority)}
          </div>

          {/* Patient Name */}
          <div className="text-center mb-4">
            <p className="text-sm text-gray-600 mb-1">ຊື່ຄົນເຈັບ</p>
            <p className="text-lg font-semibold text-gray-900">{patientName}</p>
          </div>

          {/* Date and Time */}
          <div className="text-center mb-6">
            <p className="text-sm text-gray-600 mb-1">ວັນທີ</p>
            <p className="text-base font-medium text-gray-900">{dateStr}</p>
            <p className="text-sm text-gray-600 mt-2 mb-1">ເວລາ</p>
            <p className="text-base font-medium text-gray-900">{timeStr}</p>
          </div>

          {/* Footer */}
          <div className="text-center pt-4 border-t border-gray-300">
            <p className="text-xs text-gray-500">ກະລຸນາລໍຖ້າເຮັຍກຊື່</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default QueueTicket
