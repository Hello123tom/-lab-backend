import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../lib/axios'

const TestManagement = () => {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('tests')
  const [tests, setTests] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  // Test modal states
  const [showTestModal, setShowTestModal] = useState(false)
  const [selectedTest, setSelectedTest] = useState(null)
  const [testFormData, setTestFormData] = useState({
    test_code: '',
    test_name: '',
    category_id: '',
    price: '',
    description: '',
    is_active: 1
  })
  
  // Category modal states
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [categoryFormData, setCategoryFormData] = useState({
    category_name: '',
    description: '',
    is_active: 1
  })

  useEffect(() => {
    fetchTests()
    fetchCategories()
  }, [])

  const fetchTests = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/api/admin/tests')
      setTests(res.data.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນລາຍການຕວດ')
    } finally {
      setLoading(false)
    }
  }

  const fetchCategories = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/api/admin/categories')
      setCategories(res.data.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນໝວດໝູ່')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenTestModal = (test = null) => {
    if (test) {
      setSelectedTest(test)
      setTestFormData({
        test_code: test.Test_Code,
        test_name: test.Test_Name,
        category_id: test.Category_ID,
        price: test.Price,
        description: test.Description || '',
        is_active: test.Is_active
      })
    } else {
      setSelectedTest(null)
      setTestFormData({
        test_code: '',
        test_name: '',
        category_id: '',
        price: '',
        description: '',
        is_active: 1
      })
    }
    setShowTestModal(true)
  }

  const handleCloseTestModal = () => {
    setShowTestModal(false)
    setSelectedTest(null)
    setTestFormData({
      test_code: '',
      test_name: '',
      category_id: '',
      price: '',
      description: '',
      is_active: 1
    })
  }

  const handleTestSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      if (selectedTest) {
        await api.put(`/api/admin/tests/${selectedTest.Test_ID}`, testFormData)
      } else {
        await api.post('/api/admin/tests', testFormData)
      }
      setShowTestModal(false)
      setSelectedTest(null)
      setTestFormData({
        test_code: '',
        test_name: '',
        category_id: '',
        price: '',
        description: '',
        is_active: 1
      })
      fetchTests()
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກລາຍການຕວດ')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenCategoryModal = (category = null) => {
    if (category) {
      setSelectedCategory(category)
      setCategoryFormData({
        category_name: category.Category_Name,
        description: category.Description || '',
        is_active: category.Is_active
      })
    } else {
      setSelectedCategory(null)
      setCategoryFormData({
        category_name: '',
        description: '',
        is_active: 1
      })
    }
    setShowCategoryModal(true)
  }

  const handleCloseCategoryModal = () => {
    setShowCategoryModal(false)
    setSelectedCategory(null)
    setCategoryFormData({
      category_name: '',
      description: '',
      is_active: 1
    })
  }

  const handleCategorySubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      if (selectedCategory) {
        await api.put(`/api/admin/categories/${selectedCategory.Category_ID}`, categoryFormData)
      } else {
        await api.post('/api/admin/categories', categoryFormData)
      }
      setShowCategoryModal(false)
      setSelectedCategory(null)
      setCategoryFormData({
        category_name: '',
        description: '',
        is_active: 1
      })
      fetchCategories()
      fetchTests() // Refresh tests to update category names
    } catch (err) {
      setError(err.response?.data?.message || 'ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກໝວດໝູ່')
    } finally {
      setLoading(false)
    }
  }

  const getActiveBadge = (isActive) => {
    if (isActive) {
      return (
        <span className="px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-700">
          ໃຊ້ງານຢູ່
        </span>
      )
    }
    return (
      <span className="px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-700">
        ລະງັບແລ້ວ
      </span>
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
          <h1 className="text-2xl font-bold" style={{ color: '#1e3a5f' }}>
            ຈັດການລາຍການຕວດ ໻ລະ ໝວດໝູ່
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

      {/* Tabs */}
      <div className="flex gap-4">
        <button
          onClick={() => setActiveTab('tests')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${
            activeTab === 'tests'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
          style={activeTab === 'tests' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ລາຍການຕວດ
        </button>
        <button
          onClick={() => setActiveTab('categories')}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${
            activeTab === 'categories'
              ? 'text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
          style={activeTab === 'categories' ? { backgroundColor: '#1e3a5f' } : {}}
        >
          ໝວດໝູ່
        </button>
      </div>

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
              ລາຍການຕວດ ({tests.length} ລາຍການ)
            </h2>
            <button
              onClick={() => handleOpenTestModal()}
              className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              ເພີ່ມລາຍການຕວດ
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ກຳລັງໂຫຼດຂໍ້ມູນ...
            </div>
          ) : tests.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ລະຫັດຕວດ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ຊື່ການຕວດ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ໝວດໝູ່
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ລາຄາ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ສະຖານະ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ດຳເນີນການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tests.map((test) => (
                    <tr key={test.Test_ID} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">{test.Test_Code}</td>
                      <td className="py-3 px-4">{test.Test_Name}</td>
                      <td className="py-3 px-4">{test.Category_Name}</td>
                      <td className="py-3 px-4">{parseFloat(test.Price).toFixed(2)} ກີບ</td>
                      <td className="py-3 px-4">{getActiveBadge(test.Is_active)}</td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleOpenTestModal(test)}
                          className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
                          style={{ backgroundColor: '#1e3a5f' }}
                        >
                          ແກ້ໄຂ
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ບໍ່ພົບຂໍ້ມູນລາຍການຕວດ
            </div>
          )}
        </div>
      )}

      {/* Categories Tab */}
      {activeTab === 'categories' && (
        <div
          className="rounded-xl p-6 backdrop-blur-md"
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            border: '1px solid rgba(30, 58, 95, 0.1)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold" style={{ color: '#1e3a5f' }}>
              ໝວດໝູ່ ({categories.length} ລາຍການ)
            </h2>
            <button
              onClick={() => handleOpenCategoryModal()}
              className="px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#1e3a5f' }}
            >
              ເພີ່ມໝວດໝູ່
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ກຳລັງໂຫຼດຂໍ້ມູນ...
            </div>
          ) : categories.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ຊື່ໝວດໝູ່
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ລາຍລະອຽດ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ສະຖານະ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold" style={{ color: '#1e3a5f' }}>
                      ດຳເນີນການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((category) => (
                    <tr key={category.Category_ID} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">{category.Category_Name}</td>
                      <td className="py-3 px-4">{category.Description || '-'}</td>
                      <td className="py-3 px-4">{getActiveBadge(category.Is_active)}</td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleOpenCategoryModal(category)}
                          className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
                          style={{ backgroundColor: '#1e3a5f' }}
                        >
                          ແກ້ໄຂ
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
              ບໍ່ພົບຂໍ້ມູນໝວດໝູ່
            </div>
          )}
        </div>
      )}

      {/* Test Modal */}
      {showTestModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div
            className="rounded-xl p-6 w-full max-w-md backdrop-blur-md"
            style={{
              background: 'rgba(255, 255, 255, 0.95)',
              border: '1px solid rgba(30, 58, 95, 0.1)',
            }}
          >
            <h2 className="text-xl font-bold mb-4" style={{ color: '#1e3a5f' }}>
              {selectedTest ? 'ແກ້ໄຂລາຍການຕວດ' : 'ເພີ່ມລາຍການຕວດໃໝ່'}
            </h2>
            <form onSubmit={handleTestSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ລະຫັດຕວດ
                </label>
                <input
                  type="text"
                  value={testFormData.test_code}
                  onChange={(e) => setTestFormData({ ...testFormData, test_code: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="ປ້ອນລະຫັດຕວດ..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ຊື່ການຕວດ
                </label>
                <input
                  type="text"
                  value={testFormData.test_name}
                  onChange={(e) => setTestFormData({ ...testFormData, test_name: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="ປ້ອນຊື່ການຕວດ..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ໝວດໝູ່
                </label>
                <select
                  value={testFormData.category_id}
                  onChange={(e) => setTestFormData({ ...testFormData, category_id: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">ເລືອກໝວດໝູ່</option>
                  {categories.map((category) => (
                    <option key={category.Category_ID} value={category.Category_ID}>
                      {category.Category_Name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ລາຄາ
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={testFormData.price}
                  onChange={(e) => setTestFormData({ ...testFormData, price: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="ປ້ອນລາຄາ..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ລາຍລະອຽດ
                </label>
                <textarea
                  value={testFormData.description}
                  onChange={(e) => setTestFormData({ ...testFormData, description: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="ປ້ອນລາຍລະອຽດ..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ສະຖານະ
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="test_is_active"
                    checked={testFormData.is_active === 1}
                    onChange={(e) => setTestFormData({ ...testFormData, is_active: e.target.checked ? 1 : 0 })}
                    className="w-5 h-5 rounded"
                  />
                  <label htmlFor="test_is_active" className="text-gray-700">
                    ໃຊ້ງານຢູ່
                  </label>
                </div>
              </div>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={handleCloseTestModal}
                  className="flex-1 px-6 py-3 rounded-lg bg-gray-300 text-gray-700 font-medium transition-all duration-200 hover:opacity-90"
                >
                  ຍົກເລີກ
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: '#1e3a5f' }}
                >
                  {loading ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div
            className="rounded-xl p-6 w-full max-w-md backdrop-blur-md"
            style={{
              background: 'rgba(255, 255, 255, 0.95)',
              border: '1px solid rgba(30, 58, 95, 0.1)',
            }}
          >
            <h2 className="text-xl font-bold mb-4" style={{ color: '#1e3a5f' }}>
              {selectedCategory ? 'ແກ້ໄຂໝວດໝູ່' : 'ເພີ່ມໝວດໝູ່ໃໝ່'}
            </h2>
            <form onSubmit={handleCategorySubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ຊື່ໝວດໝູ່
                </label>
                <input
                  type="text"
                  value={categoryFormData.category_name}
                  onChange={(e) => setCategoryFormData({ ...categoryFormData, category_name: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="ປ້ອນຊື່ໝວດໝູ່..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ລາຍລະອຽດ
                </label>
                <textarea
                  value={categoryFormData.description}
                  onChange={(e) => setCategoryFormData({ ...categoryFormData, description: e.target.value })}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="ປ້ອນລາຍລະອຽດ..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: '#1e3a5f' }}>
                  ສະຖານະ
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="category_is_active"
                    checked={categoryFormData.is_active === 1}
                    onChange={(e) => setCategoryFormData({ ...categoryFormData, is_active: e.target.checked ? 1 : 0 })}
                    className="w-5 h-5 rounded"
                  />
                  <label htmlFor="category_is_active" className="text-gray-700">
                    ໃຊ້ງານຢູ່
                  </label>
                </div>
              </div>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={handleCloseCategoryModal}
                  className="flex-1 px-6 py-3 rounded-lg bg-gray-300 text-gray-700 font-medium transition-all duration-200 hover:opacity-90"
                >
                  ຍົກເລີກ
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-6 py-3 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: '#1e3a5f' }}
                >
                  {loading ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default TestManagement
