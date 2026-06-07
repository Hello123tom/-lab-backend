const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');

// GET /api/categories
router.get('/', auth, async (req, res) => {
  try {
    const [categories] = await pool.query(
      'SELECT Category_ID, Category_Name, Description FROM TestCategories WHERE Is_active = 1 ORDER BY Category_Name ASC'
    );
    
    res.json({
      success: true,
      data: categories
    });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูลหมวดหมู่' });
  }
});

module.exports = router;
