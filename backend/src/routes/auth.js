const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'กรุณาระบุชื่อผู้ใช้และรหัสผ่าน' });
    }
    
    // Step 1: Query Staff by Username
    const [staff] = await pool.query(
      'SELECT Staff_ID, Password_hash, Is_active, Role_ID FROM Staff WHERE Username = ?',
      [username]
    );
    
    if (staff.length === 0) {
      return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }
    
    const user = staff[0];
    
    // Step 2: Compare password with hash (must do this BEFORE checking Is_active)
    const passwordMatch = await bcrypt.compare(password, user.Password_hash);
    
    if (!passwordMatch) {
      return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }
    
    // Step 3: Check Is_active
    if (user.Is_active !== 1) {
      return res.status(401).json({ error: 'บัญชีนี้ถูกระงับการใช้งาน' });
    }
    
    // Step 4: Get role permissions
    const [roles] = await pool.query(
      'SELECT Role_ID, Can_Manage_Staff, Can_Manage_Prices, Can_Enter_Results, Can_Process_Payment, Can_View_Revenue FROM Roles WHERE Role_ID = ?',
      [user.Role_ID]
    );
    
    if (roles.length === 0) {
      return res.status(500).json({ error: 'ไม่พบข้อมูล Role' });
    }
    
    const role = roles[0];
    
    // Step 5: Create JWT payload
    const payload = {
      staff_id: user.Staff_ID,
      role_id: role.Role_ID,
      can_manage_staff: role.Can_Manage_Staff,
      can_manage_prices: role.Can_Manage_Prices,
      can_enter_results: role.Can_Enter_Results,
      can_process_payment: role.Can_Process_Payment,
      can_view_revenue: role.Can_View_Revenue
    };
    
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h'
    });
    
    // Step 6: Get staff info for response
    const [staffInfo] = await pool.query(
      'SELECT Staff_ID, Staff_code, First_name, Last_name, Username FROM Staff WHERE Staff_ID = ?',
      [user.Staff_ID]
    );
    
    res.json({
      token,
      staff_info: staffInfo[0]
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' });
  }
});

module.exports = router;
