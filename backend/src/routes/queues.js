const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');
const permission = require('../middleware/permission');

// POST /api/queues
router.post('/', auth, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { order_id, priority } = req.body;
    
    // Step 0: Validate input (before touching DB)
    if (!order_id) {
      return res.status(400).json({ error: 'กรุณาระบุ order_id' });
    }
    if (!priority || !['Normal', 'Urgent', 'Emergency'].includes(priority)) {
      return res.status(400).json({ error: 'priority ไม่ถูกต้อง ต้องเป็น Normal / Urgent / Emergency' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Check and lock Order to prevent Race with Cancel
    const [orders] = await connection.query(
      'SELECT Order_Status FROM LabOrders WHERE Order_ID = ? FOR UPDATE',
      [order_id]
    );
    
    if (orders.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'ไม่พบ Order' });
    }
    
    if (orders[0].Order_Status !== 'Active') {
      await connection.rollback();
      return res.status(409).json({ error: 'ไม่สามารถออกคิวได้ เนื่องจาก Order ถูกยกเลิกแล้ว' });
    }
    
    // Step 3: Check and lock to prevent Race Condition (Double-click / Concurrent Request)
    const [existingQueues] = await connection.query(
      'SELECT Queue_ID FROM Queues WHERE Order_ID = ? AND Status IN (?, ?, ?) FOR UPDATE',
      [order_id, 'Waiting', 'Calling', 'In Progress']
    );
    
    if (existingQueues.length > 0) {
      await connection.rollback();
      return res.status(409).json({ error: 'Order นี้มีคิว Active อยู่แล้ว' });
    }
    
    // Step 4: Determine Seq_Name based on Priority
    const seqNameMap = {
      'Normal': 'QUEUE_A',
      'Urgent': 'QUEUE_U',
      'Emergency': 'QUEUE_E'
    };
    const seqName = seqNameMap[priority];
    const prefixMap = {
      'Normal': 'A',
      'Urgent': 'U',
      'Emergency': 'E'
    };
    const prefix = prefixMap[priority];
    
    // Step 5: SELECT Last_Value, Last_Reset_Date, CURRENT_DATE() AS DB_Today
    const [sequences] = await connection.query(
      'SELECT `Last_Value`, DATE_FORMAT(Last_Reset_Date, "%Y-%m-%d") AS Last_Reset_Date, DATE_FORMAT(CURRENT_DATE(), "%Y-%m-%d") AS DB_Today FROM System_Sequences WHERE Seq_Name = ? FOR UPDATE',
      [seqName]
    );
    
    if (sequences.length === 0) {
      await connection.rollback();
      return res.status(500).json({ error: 'ไม่พบข้อมูล Sequence' });
    }
    
    // Step 6: Compare on Backend
    const { Last_Value, Last_Reset_Date, DB_Today } = sequences[0];
    let new_value;
    
    if (Last_Reset_Date !== DB_Today) {
      new_value = 1;
    } else {
      new_value = Last_Value + 1;
    }
    
    // Step 7: UPDATE System_Sequences
    await connection.query(
      'UPDATE System_Sequences SET `Last_Value` = ?, Last_Reset_Date = CURRENT_DATE() WHERE Seq_Name = ?',
      [new_value, seqName]
    );
    
    // Step 8: Queue_number = prefix + New_Value.toString().padStart(3, '0')
    const queue_number = prefix + new_value.toString().padStart(3, '0');
    
    // Step 9: INSERT INTO Queues
    const [result] = await connection.query(
      'INSERT INTO Queues (Order_ID, Queue_number, Queue_Date, Priority, Status) VALUES (?, ?, CURRENT_DATE(), ?, ?)',
      [order_id, queue_number, priority, 'Waiting']
    );
    
    // Step 10: COMMIT
    await connection.commit();
    
    // Step 11: Return { queue_number, queue_id }
    res.json({
      queue_number,
      queue_id: result.insertId
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create queue error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการออกคิว' });
  } finally {
    connection.release();
  }
});

// GET /api/queues/board
router.get('/board', auth, async (req, res) => {
  try {
    const [queues] = await pool.query(
      `SELECT 
        q.Queue_ID,
        q.Queue_number,
        q.Priority,
        q.Status,
        lo.Order_ID,
        p.First_name,
        p.Last_name,
        v.Payment_Status
      FROM Queues q
      JOIN LabOrders lo ON q.Order_ID = lo.Order_ID
      JOIN Patient p ON lo.Patient_ID = p.Patient_ID
      JOIN v_LabOrders_Dashboard v ON lo.Order_ID = v.Order_ID
      WHERE q.Status IN ('Waiting', 'Calling', 'In Progress')
        AND q.Queue_Date = CURRENT_DATE()
      ORDER BY 
        CASE 
          WHEN q.Priority = 'Emergency' THEN 3
          WHEN q.Priority = 'Urgent'    THEN 2
          WHEN q.Priority = 'Normal'    THEN 1
          ELSE 0
        END DESC,
        q.Queue_ID ASC`
    );
    
    res.json(queues);
  } catch (error) {
    console.error('Get queue board error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการดึงข้อมูลคิว' });
  }
});

// PATCH /api/queues/:id/call
router.patch('/:id/call', auth, permission('can_enter_results'), async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id } = req.params;
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Lock LabOrders first to prevent Race with PATCH /cancel
    const [orderStatus] = await connection.query(
      'SELECT lo.Order_Status FROM Queues q JOIN LabOrders lo ON q.Order_ID = lo.Order_ID WHERE q.Queue_ID = ? AND q.Queue_Date = CURRENT_DATE() FOR UPDATE',
      [id]
    );
    
    if (orderStatus.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'ไม่พบคิว' });
    }
    
    // Step 3: Get Queue Status + Payment_Status from View
    const [queueInfo] = await connection.query(
      'SELECT q.Status, q.Priority, v.Payment_Status FROM Queues q JOIN v_LabOrders_Dashboard v ON q.Order_ID = v.Order_ID WHERE q.Queue_ID = ? AND q.Queue_Date = CURRENT_DATE()',
      [id]
    );
    
    if (queueInfo.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'ไม่พบคิว' });
    }
    
    const { Status, Priority, Payment_Status } = queueInfo[0];
    
    // Step 4: Check State
    if (Status !== 'Waiting') {
      await connection.rollback();
      return res.status(409).json({ error: 'ไม่สามารถเรียกคิวได้ในสถานะนี้' });
    }
    
    // Step 5: Check payment
    if (Priority !== 'Emergency' && !['Paid', 'No Charge'].includes(Payment_Status)) {
      await connection.rollback();
      return res.status(403).json({ error: 'ต้องชำระเงินก่อนเรียกคิว' });
    }
    
    // Step 6: UPDATE Queues
    await connection.query(
      'UPDATE Queues SET Status = ? WHERE Queue_ID = ?',
      ['Calling', id]
    );
    
    // Step 7: COMMIT
    await connection.commit();
    
    res.json({ message: 'เรียกคิวสำเร็จ' });
  } catch (error) {
    await connection.rollback();
    console.error('Call queue error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเรียกคิว' });
  } finally {
    connection.release();
  }
});

// PATCH /api/queues/:id/status
router.patch('/:id/status', auth, async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    // Step 0: Validate input
    if (!status) {
      return res.status(400).json({ error: 'กรุณาระบุ status' });
    }
    if (!['In Progress', 'Completed', 'Cancelled'].includes(status)) {
      return res.status(400).json({ error: 'status ไม่ถูกต้อง' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Get current Status with lock
    const [queues] = await connection.query(
      'SELECT Status FROM Queues WHERE Queue_ID = ? AND Queue_Date = CURRENT_DATE() FOR UPDATE',
      [id]
    );
    
    if (queues.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'ไม่พบคิว' });
    }
    
    const currentStatus = queues[0].Status;
    
    // Step 3: Check Allowed Transitions
    const allowedTransitions = {
      'Waiting': [],
      'Calling': ['In Progress', 'Cancelled'],
      'In Progress': ['Completed', 'Cancelled'],
      'Completed': [],
      'Cancelled': []
    };
    
    if (!allowedTransitions[currentStatus].includes(status)) {
      await connection.rollback();
      return res.status(409).json({ error: 'ไม่สามารถเปลี่ยนสถานะได้' });
    }
    
    // Step 4: UPDATE Queues
    await connection.query(
      'UPDATE Queues SET Status = ? WHERE Queue_ID = ?',
      [status, id]
    );
    
    // Step 5: COMMIT
    await connection.commit();
    
    res.json({ message: 'เปลี่ยนสถานะคิวสำเร็จ' });
  } catch (error) {
    await connection.rollback();
    console.error('Update queue status error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเปลี่ยนสถานะคิว' });
  } finally {
    connection.release();
  }
});

module.exports = router;
