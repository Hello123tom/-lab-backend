const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');
const permission = require('../middleware/permission');

// POST /api/payments
router.post('/', auth, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { order_id, amount_paid, payment_method } = req.body;
    
    // Step 0: Validate input (before touching DB)
    if (!order_id) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุ order_id' });
    }
    if (!amount_paid || isNaN(amount_paid)) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุยอดชำระ' });
    }
    if (!payment_method) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุวิธีชำระเงิน' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Lock LabOrders first to prevent race condition
    const [orders] = await connection.query(
      'SELECT `Order_ID` FROM LabOrders WHERE `Order_ID` = ? FOR UPDATE',
      [order_id]
    );
    
    if (orders.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'ไม่พบ Order' });
    }
    
    // Get payment info from v_LabOrders_Dashboard
    const [paymentInfo] = await connection.query(
      'SELECT * FROM v_LabOrders_Dashboard WHERE `Order_ID` = ?',
      [order_id]
    );
    
    if (paymentInfo.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'ไม่พบ Order' });
    }
    
    const { Payment_Status, Order_Status, Total_Amount, Total_Paid } = paymentInfo[0];
    
    if (Payment_Status === 'Paid') {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'ชำระเงินครบแล้ว' });
    }
    
    if (Order_Status !== 'Active') {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'ไม่สามารถรับเงินได้ เนื่องจาก Order ถูกยกเลิกแล้ว' });
    }
    
    // Step 3: Check remaining amount
    const remaining = Total_Amount - Total_Paid;
    
    if (amount_paid <= 0) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'ยอดชำระต้องมากกว่า 0' });
    }
    
    if (amount_paid > remaining) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: `ຍອດຊຳລະຫຼາຍກວ່າຍອດຄ້າງຊ່ຳລະ (ຄ້າງຊຳລະຢູ່ ${remaining} ກີບ)` });
    }
    
    // Step 4: INSERT INTO Payments
    const [result] = await connection.query(
      'INSERT INTO Payments (`Order_ID`, Cashier_Staff_ID, Amount_Paid, Payment_method) VALUES (?, ?, ?, ?)',
      [order_id, req.user.staff_id, amount_paid, payment_method]
    );
    
    // Step 5: COMMIT
    await connection.commit();
    
    // Step 6: Return latest data from v_LabOrders_Dashboard
    const [updatedInfo] = await pool.query(
      'SELECT * FROM v_LabOrders_Dashboard WHERE `Order_ID` = ?',
      [order_id]
    );
    
    res.json({
      success: true,
      data: updatedInfo[0]
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create payment error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการบันทึกการรับเงิน' });
  } finally {
    connection.release();
  }
});

// GET /api/payments/order/:orderId
router.get('/order/:orderId', auth, async (req, res) => {
  try {
    const { orderId } = req.params;
    
    // Step 1: Check if Order exists
    const [orders] = await pool.query(
      'SELECT `Order_ID` FROM v_LabOrders_Dashboard WHERE `Order_ID` = ?',
      [orderId]
    );
    
    if (orders.length === 0) {
      return res.status(404).json({ success: false, message: 'ไม่พบ Order' });
    }
    
    // Step 2: Get payment history
    const [payments] = await pool.query(
      `SELECT
        p.Payment_ID,
        p.Amount_Paid,
        p.Payment_method,
        p.Payment_Date,
        p.Remark,
        s.First_name AS cashier_first_name,
        s.Last_name AS cashier_last_name
      FROM Payments p
      JOIN Staff s ON p.Cashier_Staff_ID = s.Staff_ID
      WHERE p.Order_ID = ?
      ORDER BY p.Payment_Date ASC`,
      [orderId]
    );
    
    res.json({
      success: true,
      data: payments
    });
  } catch (error) {
    console.error('Get payment history error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงประวัติการรับเงิน' });
  }
});

// POST /api/payments/refund
router.post('/refund', auth, permission('can_process_payment'), async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { order_id, amount_refunded, refund_method, remark } = req.body;
    
    // Step 0: Validate input (before touching DB)
    if (!order_id) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุ order_id' });
    }
    if (!amount_refunded || isNaN(amount_refunded)) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุยอดคืนเงิน' });
    }
    if (!refund_method) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุวิธีคืนเงิน' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Lock LabOrders first to prevent race condition
    const [orders] = await connection.query(
      'SELECT `Order_ID`, `Order_Status` FROM LabOrders WHERE `Order_ID` = ? FOR UPDATE',
      [order_id]
    );
    
    if (orders.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'ไม่พบ Order' });
    }
    
    // Get payment info from v_LabOrders_Dashboard
    const [paymentInfo] = await connection.query(
      'SELECT * FROM v_LabOrders_Dashboard WHERE `Order_ID` = ?',
      [order_id]
    );
    
    if (paymentInfo.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'ไม่พบ Order' });
    }
    
    const { Order_Status, Payment_Status, Total_Paid } = paymentInfo[0];
    
    // Check Cancelled + Total_Paid <= 0 (BF-2)
    if (Order_Status === 'Cancelled' && Total_Paid <= 0) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'ไม่มียอดชำระที่จะคืนเงิน' });
    }
    
    // Check Total_Paid = 0
    if (Total_Paid === 0) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'ไม่มียอดชำระที่จะคืนเงิน' });
    }
    
    // Whitelist statuses (BF-6)
    if (Order_Status === 'Active' && !['Partial', 'Paid', 'Refund Due'].includes(Payment_Status)) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'ไม่มียอดชำระที่จะคืนเงิน' });
    }
    
    // Step 3: Check refund amount
    if (amount_refunded <= 0) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'ยอดคืนเงินต้องมากกว่า 0' });
    }
    
    if (amount_refunded > Total_Paid) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: `ยอดคืนเงินเกินกว่ายอดที่รับไว้ (รับไว้ ${Total_Paid} บาท)` });
    }
    
    // Step 4: INSERT INTO Payments with negative amount
    const [result] = await connection.query(
      'INSERT INTO Payments (`Order_ID`, Cashier_Staff_ID, Amount_Paid, Payment_method, Remark) VALUES (?, ?, ?, ?, ?)',
      [order_id, req.user.staff_id, -amount_refunded, refund_method, remark || null]
    );
    
    // Step 5: COMMIT
    await connection.commit();
    
    // Step 6: Return latest data from v_LabOrders_Dashboard
    const [updatedInfo] = await pool.query(
      'SELECT * FROM v_LabOrders_Dashboard WHERE `Order_ID` = ?',
      [order_id]
    );
    
    res.json({
      success: true,
      data: updatedInfo[0]
    });
  } catch (error) {
    await connection.rollback();
    console.error('Refund payment error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการคืนเงิน' });
  } finally {
    connection.release();
  }
});

module.exports = router;
