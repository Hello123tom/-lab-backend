import { useAuth } from '../../hooks/useAuth'

const PermissionGuard = ({ permission, children }) => {
  const { user } = useAuth()
  if (!user || user.permissions?.[permission] !== 1) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-red-500 text-lg">ທ່ານບໍ່ມີສິດທິ໌ເຂົ້າເຖິງໜ້ານີ້</p>
      </div>
    )
  }
  return children
}

export default PermissionGuard
