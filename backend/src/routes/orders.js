const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');

// POST /api/orders
router.post('/', auth, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { patient_id, symptom, diagnosis, test_ids } = req.body;
    
    // Step 0: Validate input (before touching DB)
    if (!patient_id) {
      return res.status(400).json({ error: 'กรุณาระบุ patient_id' });
    }
    if (!Array.isArray(test_ids) || test_ids.length === 0) {
      return res.status(400).json({ error: 'ต้องระบุรายการตรวจอย่างน้อย 1 รายการ' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Check if Patient_ID exists
    const [patients] = await connection.query(
      'SELECT Patient_ID FROM Patient WHERE Patient_ID = ?',
      [patient_id]
    );
    
    if (patients.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'ไม่พบข้อมูลคนไข้' });
    }
    
    // Step 3: INSERT INTO LabOrders
    const [result] = await connection.query(
      'INSERT INTO LabOrders (Patient_ID, Staff_ID, Symptom, Diagnosis) VALUES (?, ?, ?, ?)',
      [patient_id, req.user.staff_id, symptom || null, diagnosis || null]
    );
    
    // Step 4: Order_ID = LAST_INSERT_ID()
    const order_id = result.insertId;
    
    // Step 5: Get prices from TestPrices
    const [prices] = await connection.query(
      'SELECT Test_ID, Price FROM TestPrices WHERE Test_ID IN (?) AND Is_active = 1',
      [test_ids]
    );
    
    if (prices.length !== test_ids.length) {
      await connection.rollback();
      return res.status(400).json({ error: 'รายการตรวจบางรายการไม่มีในระบบหรือถูกปิดใช้งานแล้ว' });
    }
    
    // Step 6: Loop INSERT INTO LabOrderItems
    for (const price of prices) {
      await connection.query(
        'INSERT INTO LabOrderItems (Order_ID, Test_ID, Price_At_moment) VALUES (?, ?, ?)',
        [order_id, price.Test_ID, price.Price]
      );
    }
    
    // Step 7: COMMIT
    await connection.commit();
    
    // Step 8: Return { order_id }
    res.json({ order_id });
  } catch (error) {
    await connection.rollback();
    console.error('Create order error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการสร้างใบสั่งตรวจ' });
  } finally {
    connection.release();
  }
});

// GET /api/orders/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Part 1: Get payment info from View only
    const [orders] = await pool.query(
      'SELECT * FROM v_LabOrders_Dashboard WHERE Order_ID = ?',
      [id]
    );
    
    if (orders.length === 0) {
      return res.status(404).json({ error: 'ไม่พบ Order' });
    }
    
    const order = orders[0];
    
    // Part 2: Get items with status
    const [items] = await pool.query(
      `SELECT 
        loi.Order_Item_ID,
        loi.Test_ID,
        loi.Item_Status,
        loi.Price_At_moment,
        tp.Test_Name,
        tp.Test_Code,
        tc.Category_Name,
        lr.Result_ID,
        lr.Result_Status
      FROM LabOrderItems loi
      JOIN TestPrices tp ON loi.Test_ID = tp.Test_ID
      JOIN TestCategories tc ON tp.Category_ID = tc.Category_ID
      LEFT JOIN LabResult lr ON loi.Order_Item_ID = lr.Order_Item_ID
      WHERE loi.Order_ID = ?
      ORDER BY loi.Order_Item_ID ASC`,
      [id]
    );
    
    res.json({
      order: {
        order_id: order.Order_ID,
        order_date: order.Order_date,
        order_status: order.Order_Status,
        total_amount: order.Total_Amount,
        total_paid: order.Total_Paid,
        payment_status: order.Payment_Status,
        can_print_result: order.Can_Print_Result,
        priority: order.Priority
      },
      items: items.map(item => ({
        order_item_id: item.Order_Item_ID,
        test_id: item.Test_ID,
        test_name: item.Test_Name,
        test_code: item.Test_Code,
        category_name: item.Category_Name,
        price_at_moment: item.Price_At_moment,
        item_status: item.Item_Status,
        result_id: item.Result_ID,
        result_status: item.Result_Status
      }))
    });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการดึงข้อมูลใบสั่งตรวจ' });
  }
});

// PATCH /api/orders/:id/cancel
router.patch('/:id/cancel', auth, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id } = req.params;
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Lock LabOrders and Queues together
    const [orderStatus] = await connection.query(
      `SELECT o.Order_Status, q.Status AS Queue_Status
      FROM LabOrders o
      LEFT JOIN Queues q ON o.Order_ID = q.Order_ID
        AND q.Status IN ('Waiting', 'Calling', 'In Progress')
      WHERE o.Order_ID = ?
      FOR UPDATE`,
      [id]
    );
    
    if (orderStatus.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'ไม่พบ Order' });
    }
    
    const { Order_Status, Queue_Status } = orderStatus[0];
    
    // Statement B: Get Payment_Status from View separately
    const [paymentStatus] = await connection.query(
      'SELECT Payment_Status FROM v_LabOrders_Dashboard WHERE Order_ID = ?',
      [id]
    );
    
    if (paymentStatus.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'ไม่พบ Order' });
    }
    
    // Step 3: Check conditions
    if (Order_Status === 'Cancelled') {
      await connection.rollback();
      return res.status(409).json({ error: 'Order ถูกยกเลิกไปแล้ว' });
    }
    
    if (Queue_Status !== null && Queue_Status !== 'Waiting') {
      await connection.rollback();
      return res.status(409).json({ error: 'ไม่สามารถยกเลิกได้ เนื่องจากคิวถูกเรียกแล้ว' });
    }
    
    if (paymentStatus[0].Payment_Status !== 'Unpaid' && paymentStatus[0].Payment_Status !== 'No Charge') {
      await connection.rollback();
      return res.status(409).json({ error: 'มีการรับเงินแล้ว กรุณาคืนเงินก่อนยกเลิก' });
    }
    
    // Step 4: UPDATE LabOrders
    await connection.query(
      'UPDATE LabOrders SET Order_Status = ? WHERE Order_ID = ?',
      ['Cancelled', id]
    );
    
    // Step 5: UPDATE Queues
    await connection.query(
      'UPDATE Queues SET Status = ? WHERE Order_ID = ? AND Status = ?',
      ['Cancelled', id, 'Waiting']
    );
    
    // Step 6: UPDATE LabOrderItems
    await connection.query(
      'UPDATE LabOrderItems SET Item_Status = ? WHERE Order_ID = ? AND Item_Status IN (?, ?)',
      ['Cancelled', id, 'Pending', 'Collected']
    );
    
    // Step 7: COMMIT
    await connection.commit();
    
    res.json({ message: 'ยกเลิก Order สำเร็จ' });
  } catch (error) {
    await connection.rollback();
    console.error('Cancel order error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการยกเลิก Order' });
  } finally {
    connection.release();
  }
});

// GET /api/orders/patient/:patientId
router.get('/patient/:patientId', auth, async (req, res) => {
  try {
    const { patientId } = req.params;
    
    // Check if Patient_ID exists
    const [patients] = await pool.query(
      'SELECT Patient_ID FROM Patient WHERE Patient_ID = ?',
      [patientId]
    );
    
    if (patients.length === 0) {
      return res.status(404).json({ error: 'ไม่พบข้อมูลคนไข้' });
    }
    
    // Get orders with v_LabOrders_Dashboard JOIN
    const [orders] = await pool.query(
      `SELECT 
        v.Order_ID,
        v.Order_date,
        v.Order_Status,
        v.Total_Amount,
        v.Total_Paid,
        v.Payment_Status,
        v.Priority,
        v.Can_Print_Result
      FROM v_LabOrders_Dashboard v
      JOIN LabOrders lo ON v.Order_ID = lo.Order_ID
      WHERE lo.Patient_ID = ?
        AND lo.Order_Status = 'Active'
      ORDER BY lo.Order_date DESC`,
      [patientId]
    );
    
    res.json(orders);
  } catch (error) {
    console.error('Get patient orders error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการดึงประวัติใบสั่งตรวจ' });
  }
});

// PATCH /api/orders/:id/items/:itemId/collect
router.patch('/:id/items/:itemId/collect', auth, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id, itemId } = req.params;
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Check Item_Status must be 'Pending' only
    const [items] = await connection.query(
      'SELECT Item_Status FROM LabOrderItems WHERE Order_Item_ID = ? AND Order_ID = ? FOR UPDATE',
      [itemId, id]
    );
    
    if (items.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'ไม่พบรายการตรวจ หรือรายการนี้ไม่ได้อยู่ใน Order นี้' });
    }
    
    const { Item_Status } = items[0];
    
    if (Item_Status === 'Collected') {
      await connection.rollback();
      return res.status(409).json({ error: 'รับตัวอย่างไปแล้ว' });
    }
    
    if (Item_Status === 'Cancelled') {
      await connection.rollback();
      return res.status(409).json({ error: 'รายการนี้ถูกยกเลิกไปแล้ว' });
    }
    
    if (Item_Status === 'Analyzing' || Item_Status === 'Reported') {
      await connection.rollback();
      return res.status(409).json({ error: 'ไม่สามารถยืนยันรับตัวอย่างได้ในสถานะนี้' });
    }
    
    // Step 3: UPDATE LabOrderItems
    await connection.query(
      'UPDATE LabOrderItems SET Item_Status = ? WHERE Order_Item_ID = ? AND Order_ID = ?',
      ['Collected', itemId, id]
    );
    
    // Step 4: COMMIT
    await connection.commit();
    
    res.json({ message: 'ยืนยันรับตัวอย่างสำเร็จ' });
  } catch (error) {
    await connection.rollback();
    console.error('Collect sample error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการยืนยันรับตัวอย่าง' });
  } finally {
    connection.release();
  }
});

// PATCH /api/orders/:id/items/:itemId/cancel
router.patch('/:id/items/:itemId/cancel', auth, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id, itemId } = req.params;
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Check Item_Status must be 'Pending' or 'Collected' only
    const [items] = await connection.query(
      'SELECT Item_Status FROM LabOrderItems WHERE Order_Item_ID = ? AND Order_ID = ? FOR UPDATE',
      [itemId, id]
    );
    
    if (items.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'ไม่พบรายการตรวจ หรือรายการนี้ไม่ได้อยู่ใน Order นี้' });
    }
    
    const { Item_Status } = items[0];
    
    if (Item_Status === 'Cancelled') {
      await connection.rollback();
      return res.status(409).json({ error: 'รายการนี้ถูกยกเลิกไปแล้ว' });
    }
    
    if (Item_Status === 'Analyzing' || Item_Status === 'Reported') {
      await connection.rollback();
      return res.status(409).json({ error: 'ไม่สามารถยกเลิกได้ในสถานะนี้' });
    }
    
    // Step 3: UPDATE LabOrderItems (NO DELETE)
    await connection.query(
      'UPDATE LabOrderItems SET Item_Status = ? WHERE Order_Item_ID = ? AND Order_ID = ?',
      ['Cancelled', itemId, id]
    );
    
    // Step 4: COMMIT
    await connection.commit();
    
    res.json({ message: 'ยกเลิกรายการตรวจสำเร็จ' });
  } catch (error) {
    await connection.rollback();
    console.error('Cancel item error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการยกเลิกรายการตรวจ' });
  } finally {
    connection.release();
  }
});

module.exports = router;
