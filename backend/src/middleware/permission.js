const permission = (permissionField) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'ไม่พบข้อมูลผู้ใช้' });
    }
    
    if (req.user[permissionField] !== 1) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์เข้าถึง' });
    }
    
    next();
  };
};

module.exports = permission;
