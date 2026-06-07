const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');

// POST /api/results
router.post('/', auth, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { order_item_id, result_summary, remark, details } = req.body;
    
    // Step 0: Validate input (before touching DB)
    if (!order_item_id) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุ order_item_id' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Check Item_Status must be 'Collected' only
    const [items] = await connection.query(
      'SELECT Item_Status FROM LabOrderItems WHERE Order_Item_ID = ? FOR UPDATE',
      [order_item_id]
    );
    
    if (items.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'ไม่พบรายการตรวจ' });
    }
    
    const { Item_Status } = items[0];
    
    if (Item_Status === 'Reported') {
      await connection.rollback();
      return res.status(403).json({ success: false, message: 'ผลถูก Approve แล้ว แก้ไขไม่ได้' });
    }
    
    if (Item_Status === 'Pending') {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'ต้องยืนยันรับตัวอย่างก่อน (Collect)' });
    }
    
    if (Item_Status === 'Cancelled') {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'รายการนี้ถูกยกเลิกแล้ว' });
    }
    
    if (Item_Status === 'Analyzing') {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'มีผลแล็บอยู่แล้ว ให้ใช้ PUT /results/:id' });
    }
    
    // Step 3: Check if test has parameters
    const [paramCount] = await connection.query(
      'SELECT COUNT(*) AS total FROM TestParameters WHERE Test_ID = (SELECT Test_ID FROM LabOrderItems WHERE Order_Item_ID = ?)',
      [order_item_id]
    );
    
    const totalParams = paramCount[0].total;
    
    // Step 4: Validate based on whether test has parameters
    if (totalParams > 0) {
      // Test requires parameters
      if (!Array.isArray(details) || details.length === 0) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'การตรวจนี้ต้องระบุผลแล็บย่อย (details)' });
      }
    } else {
      // Test has no parameters (e.g., PCR, Pregnancy Test)
      if (!result_summary || result_summary.trim() === '') {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'กรุณาระบุผลการตรวจ (result_summary)' });
      }
    }
    
    // Step 5: INSERT INTO LabResult
    const [result] = await connection.query(
      'INSERT INTO LabResult (Order_Item_ID, Lab_tech_staff_ID, Result_Summary, Remark) VALUES (?, ?, ?, ?)',
      [order_item_id, req.user.staff_id, result_summary || null, remark || null]
    );
    
    const result_id = result.insertId;
    
    // Step 6: If test has parameters, validate and insert details
    if (totalParams > 0) {
      // Check Parameter_ID belongs to Test
      const [parameters] = await connection.query(
        'SELECT Parameter_ID FROM TestParameters WHERE Test_ID = (SELECT Test_ID FROM LabOrderItems WHERE Order_Item_ID = ?)',
        [order_item_id]
      );
      
      const validParameterIds = parameters.map(p => p.Parameter_ID);
      
      for (const detail of details) {
        if (!validParameterIds.includes(detail.parameter_id)) {
          await connection.rollback();
          return res.status(400).json({ success: false, message: `Parameter_ID ${detail.parameter_id} ไม่ได้เป็นของรายการตรวจนี้` });
        }
      }
      
      // Loop INSERT INTO LabResultDetails
      for (const detail of details) {
        await connection.query(
          'INSERT INTO LabResultDetails (Result_ID, Parameter_ID, Result_Value) VALUES (?, ?, ?)',
          [result_id, detail.parameter_id, detail.result_value]
        );
      }
    }
    
    // Step 7: UPDATE LabOrderItems
    await connection.query(
      'UPDATE LabOrderItems SET Item_Status = ? WHERE Order_Item_ID = ?',
      ['Analyzing', order_item_id]
    );
    
    // Step 8: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { result_id }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create result error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการบันทึกผลแล็บ' });
  } finally {
    connection.release();
  }
});

// PUT /api/results/:id
router.put('/:id', auth, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id } = req.params;
    const { result_summary, remark, details } = req.body;
    
    // Step 0: Validate input (before touching DB)
    // (details validation will be done after checking if test has parameters)
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Check Item_Status of Order_Item linked to this Result
    const [results] = await connection.query(
      'SELECT loi.Item_Status, lr.Order_Item_ID FROM LabResult lr JOIN LabOrderItems loi ON lr.Order_Item_ID = loi.Order_Item_ID WHERE lr.Result_ID = ? FOR UPDATE',
      [id]
    );
    
    if (results.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'ไม่พบผลแล็บ' });
    }
    
    const { Item_Status, Order_Item_ID } = results[0];
    
    if (Item_Status === 'Reported') {
      await connection.rollback();
      return res.status(403).json({ success: false, message: 'ผลถูก Approve แล้ว แก้ไขไม่ได้' });
    }
    
    // Step 3: Check if test has parameters
    const [paramCount] = await connection.query(
      'SELECT COUNT(*) AS total FROM TestParameters WHERE Test_ID = (SELECT Test_ID FROM LabOrderItems WHERE Order_Item_ID = ?)',
      [Order_Item_ID]
    );
    
    const totalParams = paramCount[0].total;
    
    // Step 4: Validate based on whether test has parameters
    if (totalParams > 0) {
      // Test requires parameters
      if (!Array.isArray(details) || details.length === 0) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'การตรวจนี้ต้องระบุผลแล็บย่อย (details)' });
      }
    } else {
      // Test has no parameters (e.g., PCR, Pregnancy Test)
      if (!result_summary || result_summary.trim() === '') {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'กรุณาระบุผลการตรวจ (result_summary)' });
      }
    }
    
    // Step 5: UPDATE LabResult
    await connection.query(
      'UPDATE LabResult SET Result_Summary = ?, Remark = ? WHERE Result_ID = ?',
      [result_summary || null, remark || null, id]
    );
    
    // Step 6: If test has parameters, delete old details and insert new
    if (totalParams > 0) {
      // DELETE FROM LabResultDetails (replace-on-edit pattern)
      await connection.query(
        'DELETE FROM LabResultDetails WHERE Result_ID = ?',
        [id]
      );
      
      // Check Parameter_ID belongs to Test
      const [parameters] = await connection.query(
        'SELECT Parameter_ID FROM TestParameters WHERE Test_ID = (SELECT Test_ID FROM LabOrderItems WHERE Order_Item_ID = ?)',
        [Order_Item_ID]
      );
      
      const validParameterIds = parameters.map(p => p.Parameter_ID);
      
      for (const detail of details) {
        if (!validParameterIds.includes(detail.parameter_id)) {
          await connection.rollback();
          return res.status(400).json({ success: false, message: `Parameter_ID ${detail.parameter_id} ไม่ได้เป็นของรายการตรวจนี้` });
        }
      }
      
      // Loop INSERT INTO LabResultDetails
      for (const detail of details) {
        await connection.query(
          'INSERT INTO LabResultDetails (Result_ID, Parameter_ID, Result_Value) VALUES (?, ?, ?)',
          [id, detail.parameter_id, detail.result_value]
        );
      }
    }
    
    // Step 7: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { result_id: id }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Update result error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการแก้ไขผลแล็บ' });
  } finally {
    connection.release();
  }
});

// PATCH /api/results/:id/approve
router.patch('/:id/approve', auth, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id } = req.params;
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Get relevant data with lock to prevent Double-Approve
    const [results] = await connection.query(
      'SELECT lr.Result_ID, lr.Result_Status, loi.Order_Item_ID, loi.Item_Status, loi.Order_ID FROM LabResult lr JOIN LabOrderItems loi ON lr.Order_Item_ID = loi.Order_Item_ID WHERE lr.Result_ID = ? FOR UPDATE',
      [id]
    );
    
    if (results.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'ไม่พบผลแล็บ' });
    }
    
    const { Result_Status, Item_Status, Order_Item_ID, Order_ID } = results[0];
    
    // Step 3: Check conditions
    if (Item_Status === 'Reported') {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'ผลถูก Approve ไปแล้ว' });
    }
    
    if (Item_Status !== 'Analyzing') {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'ไม่สามารถ Approve ได้ในสถานะนี้' });
    }
    
    // Step 4: Check print permission
    const [dashboard] = await connection.query(
      'SELECT Can_Print_Result FROM v_LabOrders_Dashboard WHERE Order_ID = ?',
      [Order_ID]
    );
    
    if (dashboard.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'ไม่พบ Order' });
    }
    
    if (dashboard[0].Can_Print_Result === 0) {
      await connection.rollback();
      return res.status(403).json({ success: false, message: 'ต้องชำระเงินก่อน Approve ผล' });
    }
    
    // Step 5: UPDATE LabResult
    await connection.query(
      'UPDATE LabResult SET Result_Status = ?, Approved_at = CURRENT_TIMESTAMP, Approved_by_Staff_ID = ? WHERE Result_ID = ?',
      ['Approved', req.user.staff_id, id]
    );
    
    // Step 6: UPDATE LabOrderItems
    await connection.query(
      'UPDATE LabOrderItems SET Item_Status = ? WHERE Order_Item_ID = ?',
      ['Reported', Order_Item_ID]
    );
    
    // Step 7: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { result_id: id }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Approve result error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการ Approve ผลแล็บ' });
  } finally {
    connection.release();
  }
});

// GET /api/results/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if Result_ID exists
    const [results] = await pool.query(
      'SELECT Result_ID, Order_Item_ID, Result_Summary, Remark, Result_Status FROM LabResult WHERE Result_ID = ?',
      [id]
    );
    
    if (results.length === 0) {
      return res.status(404).json({ success: false, message: 'ไม่พบผลแล็บ' });
    }
    
    const result = results[0];
    
    // Fetch LabResultDetails with parameter names
    const [details] = await pool.query(
      `SELECT 
        lrd.Result_Detail_ID AS detail_id,
        lrd.Parameter_ID AS parameter_id,
        tp.Parameter_Name AS parameter_name,
        tp.Unit AS unit,
        tp.Reference_Range AS reference_range,
        lrd.Result_Value AS result_value
      FROM LabResultDetails lrd
      JOIN TestParameters tp ON lrd.Parameter_ID = tp.Parameter_ID
      WHERE lrd.Result_ID = ?
      ORDER BY lrd.Result_Detail_ID ASC`,
      [id]
    );
    
    res.json({
      success: true,
      data: {
        result_id: result.Result_ID,
        order_item_id: result.Order_Item_ID,
        result_summary: result.Result_Summary,
        remark: result.Remark,
        result_status: result.Result_Status,
        details: details
      }
    });
  } catch (error) {
    console.error('Get result error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูลผลแล็บ' });
  }
});

module.exports = router;
