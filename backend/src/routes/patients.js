const express = require('express');
const router = express.Router();
const pool = require('../config/db');

// GET /api/patients/search
router.get('/search', async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q || q.length < 2) {
      return res.status(400).json({ error: 'กรุณาระบุคำค้นหาอย่างน้อย 2 ตัวอักษร' });
    }
    
    const [patients] = await pool.query(
      `SELECT * FROM Patient 
       WHERE Hn_code = ? 
          OR First_name LIKE CONCAT('%', ?, '%') 
          OR Last_name LIKE CONCAT('%', ?, '%')
       ORDER BY Patient_ID DESC
       LIMIT 20`,
      [q, q, q]
    );
    
    res.json(patients);
  } catch (error) {
    console.error('Search patients error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการค้นหา' });
  }
});

// POST /api/patients
router.post('/', async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { first_name, last_name, birth_date, gender, phone, address } = req.body;
    
    // Step 0: Validate input (before touching DB)
    if (!first_name) {
      return res.status(400).json({ error: 'กรุณาระบุชื่อ' });
    }
    if (!last_name) {
      return res.status(400).json({ error: 'กรุณาระบุนามสกุล' });
    }
    if (!birth_date) {
      return res.status(400).json({ error: 'กรุณาระบุวันเกิด' });
    }
    
    // Validate birth_date format (YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(birth_date)) {
      return res.status(400).json({ error: 'รูปแบบวันเกิดไม่ถูกต้อง (YYYY-MM-DD)' });
    }
    
    const dateObj = new Date(birth_date);
    if (isNaN(dateObj.getTime())) {
      return res.status(400).json({ error: 'รูปแบบวันเกิดไม่ถูกต้อง (YYYY-MM-DD)' });
    }
    
    if (!gender || !['Male', 'Female', 'Other'].includes(gender)) {
      return res.status(400).json({ error: 'กรุณาระบุเพศ (Male / Female / Other)' });
    }
    
    // Step 1: START TRANSACTION
    await connection.beginTransaction();
    
    // Step 2: SELECT Last_Value FROM System_Sequences WHERE Seq_Name = 'HN_CODE' FOR UPDATE
    const [sequences] = await connection.query(
      'SELECT `Last_Value` FROM System_Sequences WHERE Seq_Name = ? FOR UPDATE',
      ['HN_CODE']
    );
    
    if (sequences.length === 0) {
      await connection.rollback();
      return res.status(500).json({ error: 'ไม่พบข้อมูล Sequence' });
    }
    
    // Step 3: New_Value = Last_Value + 1
    const new_value = sequences[0].Last_Value + 1;
    const hn_code = 'HN' + new_value.toString().padStart(6, '0');
    
    // Step 4: UPDATE System_Sequences SET Last_Value = New_Value WHERE Seq_Name = 'HN_CODE'
    await connection.query(
      'UPDATE System_Sequences SET `Last_Value` = ? WHERE Seq_Name = ?',
      [new_value, 'HN_CODE']
    );
    
    // Step 5: INSERT INTO Patient
    const [result] = await connection.query(
      'INSERT INTO Patient (Hn_code, First_name, Last_name, Birth_date, Gender, Phone, Address, Status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [hn_code, first_name, last_name, birth_date, gender, phone || '', address || null, 'Active']
    );
    
    // Step 6: COMMIT
    await connection.commit();
    
    // Step 7: Return { hn_code, patient_id }
    res.json({
      hn_code,
      patient_id: result.insertId
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create patient error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการลงทะเบียนคนไข้' });
  } finally {
    connection.release();
  }
});

// PUT /api/patients/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body;
    
    // Step 1: Check if Patient_ID exists
    const [patients] = await pool.query(
      'SELECT Patient_ID FROM Patient WHERE Patient_ID = ?',
      [id]
    );
    
    if (patients.length === 0) {
      return res.status(404).json({ error: 'ไม่พบข้อมูลคนไข้' });
    }
    
    // Step 2: Ignore Hn_code and Patient_ID from body
    const { Hn_code, Patient_ID, ...allowedFields } = body;
    
    // Step 3: Build dynamic SET from only fields sent
    const allowedFieldNames = ['first_name', 'last_name', 'birth_date', 'gender', 'phone', 'address'];
    const updates = [];
    const values = [];
    
    for (const field of allowedFieldNames) {
      if (field in allowedFields) {
        // Validate gender if sent
        if (field === 'gender') {
          if (!['Male', 'Female', 'Other'].includes(allowedFields[field])) {
            return res.status(400).json({ error: 'gender ไม่ถูกต้อง (Male / Female / Other)' });
          }
        }
        
        // Validate birth_date format if sent
        if (field === 'birth_date') {
          const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
          if (!dateRegex.test(allowedFields[field])) {
            return res.status(400).json({ error: 'รูปแบบวันเกิดไม่ถูกต้อง (YYYY-MM-DD)' });
          }
          
          const dateObj = new Date(allowedFields[field]);
          if (isNaN(dateObj.getTime())) {
            return res.status(400).json({ error: 'รูปแบบวันเกิดไม่ถูกต้อง (YYYY-MM-DD)' });
          }
        }
        
        // Map field names to DB column names
        const columnMap = {
          first_name: 'First_name',
          last_name: 'Last_name',
          birth_date: 'Birth_date',
          gender: 'Gender',
          phone: 'Phone',
          address: 'Address'
        };
        
        updates.push(`${columnMap[field]} = ?`);
        values.push(allowedFields[field]);
      }
    }
    
    // If no allowed fields in body
    if (updates.length === 0) {
      return res.status(400).json({ error: 'กรุณาระบุข้อมูลที่ต้องการแก้ไข' });
    }
    
    values.push(id);
    
    // Execute UPDATE
    await pool.query(
      `UPDATE Patient SET ${updates.join(', ')} WHERE Patient_ID = ?`,
      values
    );
    
    // Step 4: Return updated patient data
    const [updatedPatient] = await pool.query(
      'SELECT * FROM Patient WHERE Patient_ID = ?',
      [id]
    );
    
    res.json(updatedPatient[0]);
  } catch (error) {
    await connection.rollback();
    console.error('Create patient error:', error.message); // ← เพิ่ม .message
    console.error('SQL State:', error.sqlMessage); 
    console.error('Update patient error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการแก้ไขข้อมูลคนไข้' });
  }
});

module.exports = router;
