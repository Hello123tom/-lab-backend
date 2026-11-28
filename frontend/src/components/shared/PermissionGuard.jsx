import { useAuth } from '../../hooks/useAuth'

const PermissionGuard = ({ permission, permissions, children }) => {
  const { user } = useAuth()
  
  const hasPermission = (perm) => {
    if (!user || !user.permissions) return false
    if (Array.isArray(perm)) {
      return perm.some(p => user.permissions[p] === 1)
    }
    return user.permissions[perm] === 1
  }

  const checkPermission = permission || permissions
  
  if (!hasPermission(checkPermission)) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-red-500 text-lg">ທ່ານບໍ່ມີສິດເຂົ້າເຖິງໜ້ານີ້</p>
      </div>
    )
  }
  return children
}

export default PermissionGuard
