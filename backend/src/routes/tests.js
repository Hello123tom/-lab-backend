const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');

// GET /api/tests
router.get('/', auth, async (req, res) => {
  try {
    const { category_id } = req.query;
    const categoryId = category_id ? parseInt(category_id) : null;
    
    const [tests] = await pool.query(
      `SELECT 
        tp.Test_ID,
        tp.Test_Code,
        tp.Test_Name,
        tp.Price,
        tp.Description,
        tc.Category_ID,
        tc.Category_Name
      FROM TestPrices tp
      JOIN TestCategories tc ON tp.Category_ID = tc.Category_ID
      WHERE tp.Is_active = 1
        AND tc.Is_active = 1
        AND (? IS NULL OR tp.Category_ID = ?)
      ORDER BY tc.Category_Name ASC, tp.Test_Name ASC`,
      [categoryId ?? null, categoryId ?? null]
    );
    
    res.json({
      success: true,
      data: tests
    });
  } catch (error) {
    console.error('Get tests error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูลรายการตรวจ' });
  }
});

// GET /api/tests/:id/parameters
router.get('/:id/parameters', auth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Step 1: Check if Test_ID exists and Is_active = 1
    const [tests] = await pool.query(
      'SELECT Test_ID FROM TestPrices WHERE Test_ID = ? AND Is_active = 1',
      [id]
    );
    
    if (tests.length === 0) {
      return res.status(404).json({ success: false, message: 'ไม่พบรายการตรวจ' });
    }
    
    // Step 2: Get parameters
    const [parameters] = await pool.query(
      'SELECT Parameter_ID, Parameter_Name, Unit, Reference_Range FROM TestParameters WHERE Test_ID = ? ORDER BY Parameter_ID ASC',
      [id]
    );
    
    res.json({
      success: true,
      data: parameters
    });
  } catch (error) {
    console.error('Get test parameters error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูล Parameter' });
  }
});

module.exports = router;
