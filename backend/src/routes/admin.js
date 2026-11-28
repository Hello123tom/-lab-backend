const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');
const permission = require('../middleware/permission');
const bcrypt = require('bcrypt');

// GET /api/admin/staff
router.get('/staff', auth, permission('can_manage_staff'), async (req, res) => {
  try {
    const [staff] = await pool.query(
      `SELECT s.Staff_ID, s.Staff_code, s.First_name, s.Last_name, s.Username, s.Is_active, s.Create_at,
              r.Role_ID, r.Role_Name, r.Can_Manage_Staff, r.Can_Manage_Prices, r.Can_Enter_Results, r.Can_Process_Payment, r.Can_View_Revenue
       FROM Staff s
       JOIN Roles r ON s.Role_ID = r.Role_ID
       ORDER BY s.Staff_ID ASC`
    );
    
    res.json({
      success: true,
      data: staff
    });
  } catch (error) {
    console.error('Get staff error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูลพนักงาน' });
  }
});

// POST /api/admin/staff
router.post('/staff', auth, permission('can_manage_staff'), async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { staff_code, first_name, last_name, role_id, username, password } = req.body;
    
    // Step 0: Validate input
    if (!staff_code || !first_name || !last_name || !role_id || !username || !password) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุข้อมูลให้ครบถ้วน' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: Hash password with bcrypt
    const password_hash = await bcrypt.hash(password, 10);
    
    // Step 3: INSERT INTO Staff
    const [result] = await connection.query(
      'INSERT INTO Staff (Staff_code, First_name, Last_name, Role_ID, Username, Password_hash) VALUES (?, ?, ?, ?, ?, ?)',
      [staff_code, first_name, last_name, role_id, username, password_hash]
    );
    
    // Step 4: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { staff_id: result.insertId }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create staff error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการเพิ่มพนักงาน' });
  } finally {
    connection.release();
  }
});

// PUT /api/admin/staff/:id
router.put('/staff/:id', auth, permission('can_manage_staff'), async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id } = req.params;
    const { first_name, last_name, role_id, is_active } = req.body;
    
    // Step 0: Validate input
    if (!first_name || !last_name || role_id === undefined || is_active === undefined) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุข้อมูลให้ครบถ้วน' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: UPDATE Staff
    await connection.query(
      'UPDATE Staff SET First_name = ?, Last_name = ?, Role_ID = ?, Is_active = ? WHERE Staff_ID = ?',
      [first_name, last_name, role_id, is_active, id]
    );
    
    // Step 3: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { staff_id: id }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Update staff error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการแก้ไขพนักงาน' });
  } finally {
    connection.release();
  }
});

// PATCH /api/admin/staff/:id/deactivate
router.patch('/staff/:id/deactivate', auth, permission('can_manage_staff'), async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id } = req.params;
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: UPDATE Staff SET Is_active = 0
    await connection.query(
      'UPDATE Staff SET Is_active = 0 WHERE Staff_ID = ?',
      [id]
    );
    
    // Step 3: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { staff_id: id }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Deactivate staff error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการระงับบัญชีพนักงาน' });
  } finally {
    connection.release();
  }
});

// GET /api/admin/roles
router.get('/roles', auth, permission('can_manage_staff'), async (req, res) => {
  try {
    const [roles] = await pool.query(
      'SELECT Role_ID, Role_Name, Can_Manage_Staff, Can_Manage_Prices, Can_Enter_Results, Can_Process_Payment, Can_View_Revenue FROM Roles ORDER BY Role_ID ASC'
    );
    
    res.json({
      success: true,
      data: roles
    });
  } catch (error) {
    console.error('Get roles error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูล Role' });
  }
});

// POST /api/admin/roles
router.post('/roles', auth, permission('can_manage_staff'), async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { role_name, can_manage_staff, can_manage_prices, can_enter_results, can_process_payment, can_view_revenue } = req.body;
    
    // Step 0: Validate input
    if (!role_name) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุ Role_Name' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: INSERT INTO Roles
    const [result] = await connection.query(
      'INSERT INTO Roles (Role_Name, Can_Manage_Staff, Can_Manage_Prices, Can_Enter_Results, Can_Process_Payment, Can_View_Revenue) VALUES (?, ?, ?, ?, ?, ?)',
      [role_name, can_manage_staff || 0, can_manage_prices || 0, can_enter_results || 0, can_process_payment || 0, can_view_revenue || 0]
    );
    
    // Step 3: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { role_id: result.insertId }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create role error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการเพิ่ม Role' });
  } finally {
    connection.release();
  }
});

// PUT /api/admin/roles/:id
router.put('/roles/:id', auth, permission('can_manage_staff'), async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id } = req.params;
    const { role_name, can_manage_staff, can_manage_prices, can_enter_results, can_process_payment, can_view_revenue } = req.body;
    
    // Step 0: Validate input
    if (!role_name) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุ Role_Name' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: UPDATE Roles
    await connection.query(
      'UPDATE Roles SET Role_Name = ?, Can_Manage_Staff = ?, Can_Manage_Prices = ?, Can_Enter_Results = ?, Can_Process_Payment = ?, Can_View_Revenue = ? WHERE Role_ID = ?',
      [role_name, can_manage_staff || 0, can_manage_prices || 0, can_enter_results || 0, can_process_payment || 0, can_view_revenue || 0, id]
    );
    
    // Step 3: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { role_id: id }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Update role error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการแก้ไข Role' });
  } finally {
    connection.release();
  }
});

// GET /api/admin/tests
router.get('/tests', auth, permission('can_manage_prices'), async (req, res) => {
  try {
    const [tests] = await pool.query(
      `SELECT tp.Test_ID, tp.Test_Code, tp.Test_Name, tp.Price, tp.Description, tp.Is_active,
              tc.Category_ID, tc.Category_Name
       FROM TestPrices tp
       JOIN TestCategories tc ON tp.Category_ID = tc.Category_ID
       ORDER BY tp.Test_ID ASC`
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

// POST /api/admin/tests
router.post('/tests', auth, permission('can_manage_prices'), async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { test_code, test_name, category_id, price, description, is_active } = req.body;
    
    // Step 0: Validate input
    if (!test_code || !test_name || !category_id || price === undefined) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุข้อมูลให้ครบถ้วน' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: INSERT INTO TestPrices
    const [result] = await connection.query(
      'INSERT INTO TestPrices (Test_Code, Test_Name, Category_ID, Price, Description, Is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [test_code, test_name, category_id, price, description || null, is_active !== undefined ? is_active : 1]
    );
    
    // Step 3: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { test_id: result.insertId }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create test error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการเพิ่มรายการตรวจ' });
  } finally {
    connection.release();
  }
});

// PUT /api/admin/tests/:id
router.put('/tests/:id', auth, permission('can_manage_prices'), async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id } = req.params;
    const { test_code, test_name, category_id, price, description, is_active } = req.body;
    
    // Step 0: Validate input
    if (!test_code || !test_name || !category_id || price === undefined) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุข้อมูลให้ครบถ้วน' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: UPDATE TestPrices
    await connection.query(
      'UPDATE TestPrices SET Test_Code = ?, Test_Name = ?, Category_ID = ?, Price = ?, Description = ?, Is_active = ? WHERE Test_ID = ?',
      [test_code, test_name, category_id, price, description || null, is_active !== undefined ? is_active : 1, id]
    );
    
    // Step 3: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { test_id: id }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Update test error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการแก้ไขรายการตรวจ' });
  } finally {
    connection.release();
  }
});

// GET /api/admin/categories
router.get('/categories', auth, permission('can_manage_prices'), async (req, res) => {
  try {
    const [categories] = await pool.query(
      'SELECT Category_ID, Category_Name, Description, Is_active FROM TestCategories ORDER BY Category_ID ASC'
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

// POST /api/admin/categories
router.post('/categories', auth, permission('can_manage_prices'), async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { category_name, description, is_active } = req.body;
    
    // Step 0: Validate input
    if (!category_name) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุ Category_Name' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: INSERT INTO TestCategories
    const [result] = await connection.query(
      'INSERT INTO TestCategories (Category_Name, Description, Is_active) VALUES (?, ?, ?)',
      [category_name, description || null, is_active !== undefined ? is_active : 1]
    );
    
    // Step 3: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { category_id: result.insertId }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create category error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการเพิ่มหมวดหมู่' });
  } finally {
    connection.release();
  }
});

// PUT /api/admin/categories/:id
router.put('/categories/:id', auth, permission('can_manage_prices'), async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { id } = req.params;
    const { category_name, description, is_active } = req.body;
    
    // Step 0: Validate input
    if (!category_name) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุ Category_Name' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: UPDATE TestCategories
    await connection.query(
      'UPDATE TestCategories SET Category_Name = ?, Description = ?, Is_active = ? WHERE Category_ID = ?',
      [category_name, description || null, is_active !== undefined ? is_active : 1, id]
    );
    
    // Step 3: COMMIT
    await connection.commit();
    
    res.json({
      success: true,
      data: { category_id: id }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Update category error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการแก้ไขหมวดหมู่' });
  } finally {
    connection.release();
  }
});

// GET /api/admin/revenue/earliest
// Returns the earliest payment date in the system
router.get('/revenue/earliest', auth, permission('can_view_revenue'), async (req, res) => {
  try {
    const [result] = await pool.query(
      'SELECT MIN(DATE(Payment_Date)) AS earliest_date FROM Payments'
    );
    const earliest = result[0]?.earliest_date || null;
    res.json({ success: true, data: { earliest_date: earliest } });
  } catch (error) {
    console.error('Get earliest date error:', error);
    res.status(500).json({ success: false, message: 'Error fetching earliest date' });
  }
});

// GET /api/admin/revenue
router.get('/revenue', auth, permission('can_view_revenue'), async (req, res) => {
  try {
    const { from, to } = req.query;
    
    // If from/to not sent, get CURRENT_DATE() from DB first (Rule 5.1 - no new Date())
    let date_from = from;
    let date_to = to;
    
    if (!from || !to) {
      const [todayResult] = await pool.query('SELECT CURRENT_DATE() AS today');
      const today = todayResult[0].today;
      date_from = from || today;
      date_to = to || today;
    }
    
    // Query by day and payment method (separate Revenue and Refund)
    const [byDay] = await pool.query(
      `SELECT 
        DATE(p.Payment_Date) AS payment_date,
        p.Payment_method,
        SUM(CASE WHEN p.Amount_Paid > 0 THEN p.Amount_Paid ELSE 0 END) AS total_revenue,
        SUM(CASE WHEN p.Amount_Paid < 0 THEN ABS(p.Amount_Paid) ELSE 0 END) AS total_refund,
        SUM(p.Amount_Paid) AS net_amount,
        COUNT(CASE WHEN p.Amount_Paid > 0 THEN 1 END) AS payment_count,
        COUNT(CASE WHEN p.Amount_Paid < 0 THEN 1 END) AS refund_count,
        COALESCE(ord.order_count, 0) AS total_orders
      FROM Payments p
      LEFT JOIN (
        SELECT DATE(Order_date) AS order_date, COUNT(*) AS order_count
        FROM LabOrders
        WHERE DATE(Order_date) BETWEEN ? AND ?
          AND Order_Status = 'Active'
        GROUP BY DATE(Order_date)
      ) ord ON DATE(p.Payment_Date) = ord.order_date
      WHERE DATE(p.Payment_Date) BETWEEN ? AND ?
      GROUP BY DATE(p.Payment_Date), p.Payment_method, ord.order_count
      ORDER BY payment_date DESC`,
      [date_from, date_to, date_from, date_to]
    );
    
    // Summary query (separate Revenue and Refund)
    const [summary] = await pool.query(
      `SELECT
        SUM(CASE WHEN p.Amount_Paid > 0 THEN p.Amount_Paid ELSE 0 END) AS total_revenue,
        SUM(CASE WHEN p.Amount_Paid < 0 THEN ABS(p.Amount_Paid) ELSE 0 END) AS total_refund,
        SUM(p.Amount_Paid) AS net_amount,
        COUNT(CASE WHEN p.Amount_Paid > 0 THEN 1 END) AS payment_count,
        COUNT(CASE WHEN p.Amount_Paid < 0 THEN 1 END) AS refund_count
      FROM Payments p
      WHERE DATE(p.Payment_Date) BETWEEN ? AND ?`,
      [date_from, date_to]
    );
    
    // Total orders query
    const [totalOrders] = await pool.query(
      `SELECT COUNT(*) AS total_orders
      FROM LabOrders
      WHERE DATE(Order_date) BETWEEN ? AND ?
        AND Order_Status = 'Active'`,
      [date_from, date_to]
    );
    
    res.json({
      success: true,
      data: {
        summary: {
          ...summary[0],
          total_orders: totalOrders[0].total_orders,
          date_from: date_from,
          date_to: date_to
        },
        by_day: byDay
      }
    });
  } catch (error) {
    console.error('Get revenue error:', error);
    res.status(500).json({ success: false, message: 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນລາຍຮັບ' });
  }
});

// GET /api/admin/reports/queues
router.get('/reports/queues', auth, permission('can_view_revenue'), async (req, res) => {
  try {
    const { from, to } = req.query;
    
    // If from/to not sent, get CURRENT_DATE() from DB first (Rule 5.1 - no new Date())
    let date_from = from;
    let date_to = to;
    
    if (!from || !to) {
      const [todayResult] = await pool.query('SELECT CURRENT_DATE() AS today');
      const today = todayResult[0].today;
      date_from = from || today;
      date_to = to || today;
    }
    
    // queue_history
    const [queueHistory] = await pool.query(
      `SELECT q.Queue_ID, q.Queue_number, q.Priority, q.Status,
              CONCAT(p.First_name, ' ', p.Last_name) AS patient_name,
              q.Queue_Date
       FROM Queues q
       JOIN LabOrders lo ON q.Order_ID = lo.Order_ID
       JOIN Patient p ON lo.Patient_ID = p.Patient_ID
       WHERE q.Queue_Date BETWEEN ? AND ?
       ORDER BY q.Queue_Date DESC, q.Queue_ID DESC`,
      [date_from, date_to]
    );
    
    // waiting_summary
    const [waitingSummary] = await pool.query(
      `SELECT Priority, COUNT(*) AS count
       FROM Queues
       WHERE Status = 'Waiting' AND Queue_Date = CURRENT_DATE()
       GROUP BY Priority`
    );
    
    res.json({
      success: true,
      data: {
        queue_history: queueHistory,
        waiting_summary: waitingSummary
      }
    });
  } catch (error) {
    console.error('Get queues report error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูลรายงานคิว' });
  }
});

// GET /api/admin/reports/orders
router.get('/reports/orders', auth, permission('can_view_revenue'), async (req, res) => {
  try {
    const { from, to } = req.query;
    
    // If from/to not sent, get CURRENT_DATE() from DB first (Rule 5.1 - no new Date())
    let date_from = from;
    let date_to = to;
    
    if (!from || !to) {
      const [todayResult] = await pool.query('SELECT CURRENT_DATE() AS today');
      const today = todayResult[0].today;
      date_from = from || today;
      date_to = to || today;
    }
    
    // orders
    const [orders] = await pool.query(
      `SELECT lo.Order_ID, lo.Order_date, p.Hn_code,
              CONCAT(p.First_name, ' ', p.Last_name) AS patient_name,
              v.Total_Amount, v.Payment_Status, lo.Order_Status
       FROM LabOrders lo
       JOIN Patient p ON lo.Patient_ID = p.Patient_ID
       JOIN v_LabOrders_Dashboard v ON lo.Order_ID = v.Order_ID
       WHERE DATE(lo.Order_date) BETWEEN ? AND ?
       ORDER BY lo.Order_date DESC`,
      [date_from, date_to]
    );
    
    // results_summary
    const [resultsSummary] = await pool.query(
      `SELECT lr.Result_ID, tp.Test_Name, lr.Result_Status, lr.Approved_at
       FROM LabResult lr
       JOIN LabOrderItems loi ON lr.Order_Item_ID = loi.Order_Item_ID
       JOIN TestPrices tp ON loi.Test_ID = tp.Test_ID
       JOIN LabOrders lo ON loi.Order_ID = lo.Order_ID
       WHERE DATE(lo.Order_date) BETWEEN ? AND ?`,
      [date_from, date_to]
    );
    
    // patients_by_category
    const [patientsByCategory] = await pool.query(
      `SELECT tc.Category_Name, COUNT(DISTINCT lo.Patient_ID) AS patient_count
       FROM TestCategories tc
       JOIN TestPrices tp ON tc.Category_ID = tp.Category_ID
       JOIN LabOrderItems loi ON tp.Test_ID = loi.Test_ID
       JOIN LabOrders lo ON loi.Order_ID = lo.Order_ID
       WHERE DATE(lo.Order_date) BETWEEN ? AND ?
       GROUP BY tc.Category_ID`,
      [date_from, date_to]
    );
    
    res.json({
      success: true,
      data: {
        orders,
        results_summary: resultsSummary,
        patients_by_category: patientsByCategory
      }
    });
  } catch (error) {
    console.error('Get orders report error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูลรายงานออเดอร์' });
  }
});

// GET /api/admin/reports/patients
router.get('/reports/patients', auth, permission('can_view_revenue'), async (req, res) => {
  try {
    // patients_list
    const [patientsList] = await pool.query(
      'SELECT Hn_code, First_name, Last_name, Gender, Birth_date, Phone FROM Patient ORDER BY Hn_code ASC'
    );
    
    // patient_stats (by_gender)
    const [byGender] = await pool.query(
      'SELECT Gender, COUNT(*) AS count FROM Patient GROUP BY Gender'
    );
    
    // patient_stats (by_age_group)
    const [byAgeGroup] = await pool.query(
      `SELECT
        CASE
          WHEN TIMESTAMPDIFF(YEAR, Birth_date, CURRENT_DATE()) < 18 THEN '0-17'
          WHEN TIMESTAMPDIFF(YEAR, Birth_date, CURRENT_DATE()) < 36 THEN '18-35'
          WHEN TIMESTAMPDIFF(YEAR, Birth_date, CURRENT_DATE()) < 61 THEN '36-60'
          ELSE '60+'
        END AS age_group,
        COUNT(*) AS count
      FROM Patient
      GROUP BY age_group`
    );
    
    res.json({
      success: true,
      data: {
        patients_list: patientsList,
        patient_stats: {
          total: patientsList.length,
          by_gender: byGender,
          by_age_group: byAgeGroup
        }
      }
    });
  } catch (error) {
    console.error('Get patients report error:', error);
    res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูลรายงานผู้ป่วย' });
  }
});

module.exports = router;
