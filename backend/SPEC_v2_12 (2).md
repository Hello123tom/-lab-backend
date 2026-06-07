# Hospital Lab System — Backend SPEC

> เอกสารนี้คือแหล่งความจริงหลัก (Single Source of Truth) สำหรับการพัฒนา Backend
> AI ที่รับงานต้องอ่านไฟล์นี้และ `schema.sql` ก่อนเขียนโค้ดทุกครั้ง

---

## 1. Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Framework | Express.js |
| Database | MySQL 8 |
| Authentication | JWT (jsonwebtoken) |
| Password Hashing | bcrypt |
| DB Driver | mysql2/promise (Connection Pool) |
| Deploy | Railway (Backend + MySQL) |

---

## 2. โครงสร้างโปรเจกต์

```
backend/
├── src/
│   ├── config/
│   │   └── db.js              ← MySQL Connection Pool
│   ├── middleware/
│   │   ├── auth.js            ← ตรวจ JWT Token
│   │   └── permission.js      ← เช็คสิทธิ์จาก Roles
│   ├── routes/
│   │   ├── auth.js            ← POST /api/auth/login
│   │   ├── patients.js        ← จัดการคนไข้
│   │   ├── orders.js          ← ใบสั่งตรวจ
│   │   ├── queues.js          ← ระบบคิว
│   │   ├── payments.js        ← การชำระเงิน + คืนเงิน
│   │   ├── results.js         ← ผลแล็บ
│   │   ├── tests.js           ← GET /api/tests, GET /api/tests/:id/parameters
│   │   ├── categories.js      ← GET /api/categories
│   │   └── admin.js           ← Staff / Roles / ราคา
│   └── app.js
├── .env
└── package.json
```

---

## 3. Environment Variables (.env)

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=hospital_lab

JWT_SECRET=random_long_secret_string
JWT_EXPIRES_IN=8h

PORT=3000
```

---

## 4. Database Connection (src/config/db.js)

```javascript
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  timezone: '+07:00',   // ← ล็อก Timezone ไทยเสมอ
  enableKeepAlive: true,  // ← ป้องกัน Pool ค้างเมื่อ MySQL Restart
  keepAliveInitialDelay: 10000  // ← ส่ง keepalive หลัง idle 10 วินาที
});

// ← ดักจับ connection error เงียบ ป้องกัน timeout ที่ไม่มี error message
pool.on('connection', (connection) => {
  connection.on('error', (err) => {
    console.error('[DB] Connection error:', err.code, err.message);
  });
});

module.exports = pool;
```

---

## 5. STRICT BUSINESS RULES (กฎเหล็ก ห้ามละเมิด)

### 5.1 Database Time Only
- **ห้าม** ใช้ `new Date()` หรือ `Date.now()` ฝั่ง Backend เด็ดขาด
- ใช้ `CURRENT_DATE()` และ `CURRENT_TIMESTAMP` จาก MySQL เท่านั้น
- เหตุผล: ป้องกัน Timezone ไม่ตรงกันระหว่าง Server กับ DB

### 5.2 Payment Status — ใช้ View เท่านั้น
- **ห้าม** เขียนโค้ดคำนวณยอดเงินเองหรือ Query จากตาราง `LabOrders` โดยตรง
- ทุกครั้งที่ต้องการยอดเงิน ให้ใช้คำสั่งนี้เท่านั้น:
  ```sql
  SELECT * FROM v_LabOrders_Dashboard WHERE Order_ID = ?;
  ```

### 5.3 Race Condition Prevention
- การออกเลขคิว และการสร้าง HN ต้องครอบด้วย Transaction + `FOR UPDATE` ทุกครั้ง

### 5.4 ห้าม DELETE
- **ห้าม** ใช้ `DELETE` ใน `LabOrderItems` เด็ดขาด
- **ห้าม** ใช้ `DELETE` ใน `LabOrders` เด็ดขาด
- ให้ใช้ `UPDATE` เปลี่ยน Status แทนเสมอ เพื่อรักษาประวัติข้อมูล

### 5.5 Order Cancellation
- เจ้าหน้าที่ทั่วไป (ทุก Role) มีสิทธิ์ยกเลิก Order ได้
- ยกเลิก Order ได้ก็ต่อเมื่อเงื่อนไขครบทุกข้อ:
  1. `Order_Status = 'Active'`
  2. ยังไม่มีคิว (`Queue = NULL`) หรือคิวอยู่ใน `Status = 'Waiting'` เท่านั้น — ถ้าคิวถูกเรียกไปแล้ว (`Calling` หรือ `In Progress`) ยกเลิกไม่ได้
  3. `Payment_Status = 'Unpaid'` หรือ `'No Charge'` เท่านั้น — ถ้ามีเงินเข้ามาแล้ว **ต้องคืนเงินให้ครบก่อน** จึงจะยกเลิกได้
- เมื่อยกเลิก Backend ต้องทำใน **1 Transaction** ดังนี้:
  ```
  1. UPDATE LabOrders     SET Order_Status = 'Cancelled' WHERE Order_ID = ?
  2. UPDATE Queues        SET Status = 'Cancelled'       WHERE Order_ID = ? AND Status = 'Waiting'
  3. UPDATE LabOrderItems SET Item_Status = 'Cancelled'  WHERE Order_ID = ? AND Item_Status IN ('Pending', 'Collected')
  ```
  (หมายเหตุ: Queues ที่ Calling/In Progress จะไม่มีในกรณีนี้ เพราะเงื่อนไขการยกเลิกการันตีแล้ว — Item ที่ Analyzing หรือ Reported จะไม่ถูก Cancel ตาม State Machine)
- Order ที่ถูกยกเลิก **ซ่อนจากประวัติคนไข้** โดยทุก Query ที่ดึงประวัติต้องใส่ `WHERE Order_Status = 'Active'` เสมอ (ข้อมูลยังอยู่ใน DB แต่ไม่แสดงผล)

### 5.6 Price Snapshot
- ตอนสร้าง Order ต้องดึงราคาจาก `TestPrices.Price` ณ วินาทีนั้น แล้วบันทึกลง `LabOrderItems.Price_At_moment` ทันที
- การแก้ราคาในอนาคตจะไม่กระทบ Order เก่า

### 5.7 Queue Number Immutable
- เลขคิวที่ออกให้คนไข้แล้ว ห้ามเปลี่ยนแปลงหรือ Renumber เด็ดขาด
- หากคิวถูก Cancel ให้เปลี่ยนแค่ Status และให้ระบบข้ามคิวนั้นไป

---

## 6. Authentication & Authorization

### 6.1 Login Flow
**Endpoint:** `POST /api/auth/login`
**Body:** `{ username, password }`

```
1. Query Staff ด้วย Username
   SELECT Staff_ID, Password_hash, Is_active FROM Staff WHERE Username = ?
   ถ้าไม่พบ → Return 401 "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"
   (ห้ามระบุว่า username ไม่มีอยู่จริง เพื่อป้องกัน user enumeration)
2. เปรียบเทียบ password กับ Password_hash ด้วย bcrypt.compare()
   ถ้าไม่ตรง → Return 401 "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"
   (ต้องทำ bcrypt.compare() ก่อนเช็ค Is_active เสมอ — ถ้าเช็ค Is_active ก่อนแล้ว return
    message ต่างออกไป จะเปิดช่อง user enumeration ให้รู้ว่า username นั้นมีอยู่จริง)
3. ตรวจ Is_active = 1 → ถ้า 0 ให้ Return 401 "บัญชีนี้ถูกระงับการใช้งาน"
4. ถ้าผ่าน → สร้าง JWT payload: { staff_id, role_id, permissions }
5. Return: { token, staff_info }
```

**Permissions ที่ใส่ใน JWT payload:**
```javascript
{
  staff_id: 1,
  role_id: 2,
  can_manage_staff: 0,
  can_manage_prices: 0,
  can_enter_results: 1,
  can_process_payment: 1,
  can_view_revenue: 0
}
```

### 6.2 JWT Middleware (middleware/auth.js)
- ตรวจ Header: `Authorization: Bearer <token>`
- ถ้าไม่มี Token หรือ Token ผิด → Return `401`
- ถ้าผ่าน → ใส่ข้อมูลลงใน `req.user` แล้วส่งต่อ

### 6.3 Permission Middleware (middleware/permission.js)
```javascript
// ตัวอย่างการใช้งาน
router.post('/staff', auth, permission('can_manage_staff'), createStaff);
router.post('/payments', auth, permission('can_process_payment'), createPayment);
```

### 6.4 Frontend — JWT หมดอายุ
- เมื่อ Backend ตอบกลับ `401` ให้ Frontend ล้าง localStorage แล้ว Redirect ไปหน้า Login ทันที (Hard Kick)
- ทำผ่าน Axios Interceptor (Global)

---

## 7. API List และ Workflow

---

### 7.1 Patients

#### GET /api/patients/search
ค้นหาคนไข้จาก HN หรือ ชื่อ-นามสกุล

**Query Params:** `?q=keyword`

**Logic:**
- ถ้า `q` ว่างหรือมีความยาวน้อยกว่า 2 ตัวอักษร → Return 400 "กรุณาระบุคำค้นหาอย่างน้อย 2 ตัวอักษร"

```sql
SELECT * FROM Patient
WHERE Hn_code = ? 
   OR First_name LIKE CONCAT('%', ?, '%') 
   OR Last_name LIKE CONCAT('%', ?, '%')
ORDER BY Patient_ID DESC
LIMIT 20;
```
> **หมายเหตุ:** Query มี `?` สามตัว ต้องส่ง params เป็น `[q, q, q]` (ค่าเดิมซ้ำสามครั้งตามลำดับ Hn_code → First_name → Last_name) ห้ามส่งแค่ `[q]` เพราะจะได้ error จาก driver

- ถ้าชื่อซ้ำกันหลายคน → แสดงสูงสุด 20 รายการ เรียงตาม `Patient_ID DESC` (ลงทะเบียนล่าสุดก่อน)
- ให้เจ้าหน้าที่เลือกเองจากรายการที่แสดง

#### POST /api/patients
ลงทะเบียนคนไข้ใหม่ พร้อม Auto-generate HN

**Workflow (Transaction):**
```
Step 0: Validate input (ก่อนแตะ DB ทุกกรณี)
        ถ้าไม่มี first_name → Return 400 "กรุณาระบุชื่อ"
        ถ้าไม่มี last_name  → Return 400 "กรุณาระบุนามสกุล"
        ถ้าไม่มี birth_date → Return 400 "กรุณาระบุวันเกิด"
        ถ้า birth_date format ไม่ใช่ YYYY-MM-DD หรือไม่ใช่วันที่ที่ถูกต้อง
        → Return 400 "รูปแบบวันเกิดไม่ถูกต้อง (YYYY-MM-DD)"
        ถ้าไม่มี gender หรือ gender ไม่ใช่ 'Male', 'Female', หรือ 'Other'
        → Return 400 "กรุณาระบุเพศ (Male / Female / Other)"

Step 1: START TRANSACTION
Step 2: SELECT Last_Value FROM System_Sequences 
        WHERE Seq_Name = 'HN_CODE' FOR UPDATE
Step 3: New_Value = Last_Value + 1
        Hn_code = 'HN' + New_Value.toString().padStart(6, '0')
        (เช่น HN000001)
Step 4: UPDATE System_Sequences SET Last_Value = New_Value 
        WHERE Seq_Name = 'HN_CODE'
Step 5: INSERT INTO Patient (Hn_code, First_name, Last_name, 
        Birth_date, Gender, Phone, Address, Status)
Step 6: COMMIT
Step 7: Return { hn_code, patient_id }
ถ้า Error ใด → ROLLBACK ทันที
```

**Body:**
```json
{
  "first_name": "สมชาย",
  "last_name": "ใจดี",
  "birth_date": "1990-01-15",
  "gender": "Male",
  "phone": "0812345678",
  "address": "123 ถนนสุขุมวิท"
}
```

#### PUT /api/patients/:id
แก้ไขข้อมูลคนไข้

**Body:** (ส่งมาเฉพาะ Field ที่ต้องการแก้)
```json
{
  "first_name": "สมชาย",
  "last_name": "ใจดี",
  "birth_date": "1990-01-15",
  "gender": "Male",
  "phone": "0812345678",
  "address": "123 ถนนสุขุมวิท"
}
```

**Logic:**
```
1. ตรวจว่า Patient_ID นี้มีอยู่จริง
   ถ้าไม่มี → Return 404 "ไม่พบข้อมูลคนไข้"
2. Backend ต้อง Ignore ฟิลด์ Hn_code และ Patient_ID ที่อาจส่งมาใน Body ทุกกรณี
   (ห้ามแก้ Hn_code เด็ดขาด เพราะเป็น Primary Identifier ของคนไข้)
3. Build dynamic SET จากเฉพาะ field ที่ส่งมาใน Body เท่านั้น
   (ห้าม SET field ที่ไม่ได้ส่งมา เพราะจะทับค่าเดิมเป็น NULL)
   Allowed fields: first_name, last_name, birth_date, gender, phone, address
   ถ้าไม่มี allowed field ใดใน Body เลย (เช่น ส่ง {} หรือส่งแต่ Hn_code/Patient_ID)
   → Return 400 "กรุณาระบุข้อมูลที่ต้องการแก้ไข"
   ถ้าส่ง gender มาด้วย ต้องตรวจว่าเป็น 'Male', 'Female', หรือ 'Other' เท่านั้น
   → ถ้าไม่ใช่ Return 400 "gender ไม่ถูกต้อง (Male / Female / Other)"
   ถ้าส่ง birth_date มาด้วย ต้องตรวจ format ว่าเป็น YYYY-MM-DD และเป็นวันที่ที่ถูกต้อง
   → ถ้าไม่ใช่ Return 400 "รูปแบบวันเกิดไม่ถูกต้อง (YYYY-MM-DD)"
   ตัวอย่าง: ถ้าส่งมาแค่ { "phone": "0999999999" } 
   → UPDATE Patient SET Phone = ? WHERE Patient_ID = ?
   (ไม่ SET First_name, Last_name หรือ field อื่นที่ไม่ได้ส่งมา)
4. Return ข้อมูลคนไข้ที่อัปเดตแล้ว
```

**สิทธิ์:** ทุก Role สามารถแก้ไขข้อมูลคนไข้ได้ ไม่ต้องการสิทธิ์พิเศษ

---

### 7.2 Lab Orders

#### POST /api/orders
สร้างใบสั่งตรวจใหม่

**Body:**
```json
{
  "patient_id": 1,
  "symptom": "ปวดหัว มีไข้",
  "diagnosis": "สงสัยติดเชื้อ",
  "test_ids": [1, 3, 5]
}
```

**Workflow (Transaction):**
```
Step 0: Validate input (ก่อนแตะ DB ทุกกรณี)
        ถ้าไม่มี patient_id → Return 400 "กรุณาระบุ patient_id"
        ถ้า test_ids ไม่ใช่ Array หรือมีความยาว = 0
        → Return 400 "ต้องระบุรายการตรวจอย่างน้อย 1 รายการ"
Step 1: START TRANSACTION
Step 2: ตรวจว่า Patient_ID มีอยู่จริง
        SELECT Patient_ID FROM Patient WHERE Patient_ID = ?
        ถ้าไม่พบ → ROLLBACK + Return 404 "ไม่พบข้อมูลคนไข้"
Step 3: INSERT INTO LabOrders (Patient_ID, Staff_ID, Symptom, Diagnosis)
        Staff_ID ดึงจาก req.user.staff_id
Step 4: Order_ID = LAST_INSERT_ID()
Step 5: ดึงราคาจาก TestPrices ทุก test_id ที่ส่งมา
        SELECT Test_ID, Price FROM TestPrices 
        WHERE Test_ID IN (?) AND Is_active = 1
        (หมายเหตุ mysql2: ต้องส่ง params เป็น [test_ids] คือ array ครอบอีกชั้น เช่น [[1,3,5]]
         ไม่ใช่ [1,3,5] ตรงๆ มิฉะนั้น mysql2 จะ expand ไม่ครบและ query ผิด)
        ถ้าจำนวนแถวที่ได้ != จำนวน test_ids ที่ส่งมา
        → ROLLBACK + Return 400 "รายการตรวจบางรายการไม่มีในระบบหรือถูกปิดใช้งานแล้ว"
Step 6: Loop INSERT INTO LabOrderItems 
        (Order_ID, Test_ID, Price_At_moment) 
        ← Price_At_moment ต้องใส่ราคาที่ดึงมา ห้ามปล่อยว่าง
Step 7: COMMIT
Step 8: Return { order_id }
ถ้า Error ใด → ROLLBACK ทันที
```

#### GET /api/orders/:id
ดึงข้อมูล Order พร้อมยอดเงินและรายการตรวจทั้งหมด

```sql
-- ส่วนที่ 1: ดึงยอดเงินจาก View เท่านั้น
SELECT * FROM v_LabOrders_Dashboard WHERE Order_ID = ?;
```
**ถ้าได้ 0 rows → Return 404 "ไม่พบ Order"**

```sql
-- ส่วนที่ 2: ดึงรายการตรวจพร้อมสถานะ
SELECT 
    loi.Order_Item_ID,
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
ORDER BY loi.Order_Item_ID ASC;
```

**Response `data`:**
```json
{
  "order": {
    "order_id": 1,
    "order_date": "2026-06-01T10:00:00",
    "order_status": "Active",
    "total_amount": 350.00,
    "total_paid": 350.00,
    "payment_status": "Paid",
    "can_print_result": 1,
    "priority": "Normal"
  },
  "items": [
    {
      "order_item_id": 1,
      "test_name": "Complete Blood Count",
      "test_code": "CBC",
      "category_name": "Blood Test",
      "price_at_moment": 150.00,
      "item_status": "Analyzing",
      "result_id": 5,
      "result_status": "Draft"
    }
  ]
}
```

#### PATCH /api/orders/:id/cancel
ยกเลิก Order ทั้งใบ

**Logic (Transaction):**
```
Step 1: START TRANSACTION

Step 2: ล็อก LabOrders และ Queues พร้อมกันเพื่อป้องกัน Race กับ PATCH /call
        -- Statement A: Lock LabOrders + Queues + ดึง Queue_Status
        SELECT o.Order_Status, q.Status AS Queue_Status
        FROM LabOrders o
        LEFT JOIN Queues q ON o.Order_ID = q.Order_ID
          AND q.Status IN ('Waiting', 'Calling', 'In Progress')
        WHERE o.Order_ID = ?
        FOR UPDATE
        -- หมายเหตุ: FOR UPDATE ล็อกทั้งแถวใน LabOrders และแถวใน Queues ที่ JOIN ได้
        -- ป้องกัน PATCH /call เปลี่ยน Queue จาก Waiting → Calling ขณะที่กำลัง Cancel อยู่
        ถ้าได้ 0 rows → ROLLBACK + Return 404 "ไม่พบ Order"

        -- Statement B: ดึง Payment_Status จาก View แยกต่างหาก
        SELECT Payment_Status
        FROM v_LabOrders_Dashboard
        WHERE Order_ID = ?

Step 3: ตรวจเงื่อนไข
        ถ้า Order_Status = 'Cancelled'                             → ROLLBACK + Return 409 "Order ถูกยกเลิกไปแล้ว"
        ถ้า Queue_Status IS NOT NULL และ Queue_Status != 'Waiting' → ROLLBACK + Return 409 "ไม่สามารถยกเลิกได้ เนื่องจากคิวถูกเรียกแล้ว"
        ถ้า Payment_Status ไม่ใช่ 'Unpaid'
           และไม่ใช่ 'No Charge'                                  → ROLLBACK + Return 409 "มีการรับเงินแล้ว กรุณาคืนเงินก่อนยกเลิก"
        (หมายเหตุ: Queue_Status = NULL หมายความว่ายังไม่ได้ออกคิว → ยกเลิกได้ปกติ)

Step 4: UPDATE LabOrders SET Order_Status = 'Cancelled' WHERE Order_ID = ?
Step 5: UPDATE Queues SET Status = 'Cancelled' WHERE Order_ID = ? AND Status = 'Waiting'
          (Step 3 การันตีแล้วว่าไม่มีคิว Calling/In Progress — cancel เฉพาะ Waiting เท่านั้น)
Step 6: UPDATE LabOrderItems SET Item_Status = 'Cancelled' WHERE Order_ID = ?
          AND Item_Status IN ('Pending', 'Collected')
          (หมายเหตุ: Item ที่ Analyzing หรือ Reported ห้าม Cancel ตาม State Machine Section 11)

Step 7: COMMIT
        ถ้า Error ใด → ROLLBACK ทันที
```

#### GET /api/orders/patient/:patientId
ดึงประวัติ Order ของคนไข้

```
1. ตรวจว่า Patient_ID มีอยู่จริง
   SELECT Patient_ID FROM Patient WHERE Patient_ID = ?
   ถ้าไม่พบ → Return 404 "ไม่พบข้อมูลคนไข้"
```

```sql
-- แสดงเฉพาะ Order ที่ Active เท่านั้น (ซ่อน Order ที่ถูกยกเลิก)
-- JOIN กับ v_LabOrders_Dashboard เพื่อให้ได้ยอดเงินและ Payment_Status ครบ
SELECT 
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
ORDER BY lo.Order_date DESC;
```

#### PATCH /api/orders/:id/items/:itemId/collect
ยืนยันรับตัวอย่างเลือด (Pending → Collected)

**Logic:**
```
1. START TRANSACTION
2. เช็ค Item_Status ต้องเป็น 'Pending' เท่านั้น
   SELECT Item_Status FROM LabOrderItems
   WHERE Order_Item_ID = ? AND Order_ID = ?
   FOR UPDATE
   ถ้าไม่พบ → ROLLBACK + Return 404 "ไม่พบรายการตรวจ หรือรายการนี้ไม่ได้อยู่ใน Order นี้"
   ถ้าเป็น 'Collected'                    → ROLLBACK + Return 409 "รับตัวอย่างไปแล้ว"
   ถ้าเป็น 'Cancelled'                    → ROLLBACK + Return 409 "รายการนี้ถูกยกเลิกไปแล้ว"
   ถ้าเป็น 'Analyzing' หรือ 'Reported'    → ROLLBACK + Return 409 "ไม่สามารถยืนยันรับตัวอย่างได้ในสถานะนี้"
3. UPDATE LabOrderItems SET Item_Status = 'Collected'
   WHERE Order_Item_ID = ? AND Order_ID = ?
4. COMMIT
   ถ้า Error ใด → ROLLBACK ทันที
```

#### PATCH /api/orders/:id/items/:itemId/cancel
ยกเลิกรายการตรวจ

**Logic:**
```
1. START TRANSACTION
2. เช็ค Item_Status ต้องเป็น 'Pending' หรือ 'Collected' เท่านั้น
   SELECT Item_Status FROM LabOrderItems
   WHERE Order_Item_ID = ? AND Order_ID = ?
   FOR UPDATE
   ถ้าไม่พบ → ROLLBACK + Return 404 "ไม่พบรายการตรวจ หรือรายการนี้ไม่ได้อยู่ใน Order นี้"
   ถ้าเป็น 'Cancelled'                    → ROLLBACK + Return 409 "รายการนี้ถูกยกเลิกไปแล้ว"
   ถ้าเป็น 'Analyzing' หรือ 'Reported'    → ROLLBACK + Return 409 "ไม่สามารถยกเลิกได้ในสถานะนี้"
3. UPDATE LabOrderItems SET Item_Status = 'Cancelled'
   WHERE Order_Item_ID = ? AND Order_ID = ?
   (ห้ามใช้ DELETE เด็ดขาด)
4. COMMIT
   ถ้า Error ใด → ROLLBACK ทันที
```

---

### 7.3 Queues

#### POST /api/queues
ออกคิวให้คนไข้

**Body:**
```json
{
  "order_id": 1,
  "priority": "Normal"
}
```

**Workflow (Transaction):**
```
Step 0: Validate input (ก่อนแตะ DB ทุกกรณี)
        ถ้าไม่มี order_id → Return 400 "กรุณาระบุ order_id"
        ถ้า priority ไม่ใช่ 'Normal', 'Urgent', หรือ 'Emergency'
        → Return 400 "priority ไม่ถูกต้อง ต้องเป็น Normal / Urgent / Emergency"

Step 1: START TRANSACTION

Step 2: เช็คและล็อก Order เพื่อป้องกัน Race กับ Cancel
        SELECT Order_Status FROM LabOrders WHERE Order_ID = ? FOR UPDATE
        ถ้าไม่พบ → ROLLBACK + Return 404 "ไม่พบ Order"
        ถ้า Order_Status != 'Active' → ROLLBACK + Return 409 "ไม่สามารถออกคิวได้ เนื่องจาก Order ถูกยกเลิกแล้ว"

Step 3: เช็คและล็อกแถวเพื่อป้องกัน Race Condition (Double-click / Concurrent Request)
        SELECT Queue_ID FROM Queues 
        WHERE Order_ID = ? AND Status IN ('Waiting', 'Calling', 'In Progress')
        FOR UPDATE
        ถ้ามี → ROLLBACK + Return 409 "Order นี้มีคิว Active อยู่แล้ว"
        (หมายเหตุ: ถ้าคิวเดิม Cancelled หรือ Completed → ออกคิวใหม่ได้เลย
         เช่น คนไข้จ่ายเงินแล้วแต่คิวปิดวัน กลับมาวันรุ่งขึ้นออกคิวใหม่ได้โดยไม่ต้องสร้าง Order ใหม่)

Step 4: กำหนด Seq_Name ตาม Priority
        Normal    → 'QUEUE_A' (prefix 'A')
        Urgent    → 'QUEUE_U' (prefix 'U')
        Emergency → 'QUEUE_E' (prefix 'E')

Step 5: SELECT Last_Value, Last_Reset_Date, CURRENT_DATE() AS DB_Today
        FROM System_Sequences WHERE Seq_Name = ? FOR UPDATE

Step 6: เปรียบเทียบบน Backend
        ถ้า Last_Reset_Date != DB_Today → New_Value = 1
        ถ้า Last_Reset_Date = DB_Today  → New_Value = Last_Value + 1

Step 7: UPDATE System_Sequences 
        SET Last_Value = New_Value, Last_Reset_Date = CURRENT_DATE()
        WHERE Seq_Name = ?

Step 8: Queue_number = prefix + New_Value.toString().padStart(3, '0')
        (เช่น 'A005', 'U001', 'E003')

Step 9: INSERT INTO Queues 
        (Order_ID, Queue_number, Queue_Date, Priority, Status)
        VALUES (?, ?, CURRENT_DATE(), ?, 'Waiting')

Step 10: COMMIT
Step 11: Return { queue_number, queue_id }
ถ้า Error ใด → ROLLBACK ทันที
```

#### GET /api/queues/board
ดึงรายการคิวสำหรับแสดงบนหน้าจอเรียกคิว

```sql
SELECT 
    q.Queue_ID,
    q.Queue_number,
    q.Priority,
    q.Status,
    lo.Order_ID,
    p.First_name,
    p.Last_name,
    v.Payment_Status   -- Frontend ใช้ตรวจสอบก่อนแสดงปุ่ม "เรียก"
FROM Queues q
JOIN LabOrders lo ON q.Order_ID = lo.Order_ID
JOIN Patient p ON lo.Patient_ID = p.Patient_ID
JOIN v_LabOrders_Dashboard v ON lo.Order_ID = v.Order_ID
WHERE q.Status IN ('Waiting', 'Calling', 'In Progress')
  AND q.Queue_Date = CURRENT_DATE()
  -- แสดงทุกคิว Waiting ของวันนี้ ไม่ว่าจะจ่ายแล้วหรือยัง
  -- Frontend ควร disable ปุ่ม "เรียก" เมื่อ Payment_Status != 'Paid' และ Priority != 'Emergency'
ORDER BY 
    CASE 
        WHEN q.Priority = 'Emergency' THEN 3
        WHEN q.Priority = 'Urgent'    THEN 2
        WHEN q.Priority = 'Normal'    THEN 1
        ELSE 0
    END DESC,
    q.Queue_ID ASC;
```

#### PATCH /api/queues/:id/call
เรียกคิวเข้าห้องแล็บ (Waiting → Calling)

**Logic:**
```
1. START TRANSACTION
2. ล็อก LabOrders ก่อนเพื่อป้องกัน Race กับ PATCH /cancel
   SELECT lo.Order_Status FROM Queues q
   JOIN LabOrders lo ON q.Order_ID = lo.Order_ID
   WHERE q.Queue_ID = ?
   FOR UPDATE
   ถ้าไม่พบ → ROLLBACK + Return 404 "ไม่พบคิว"
   (FOR UPDATE ล็อกทั้ง Queues และ LabOrders — ป้องกัน Cancel Order วิ่งมาพร้อมกัน)
3. ดึง Queue Status + Payment_Status จาก View
   SELECT q.Status, q.Priority, v.Payment_Status
   FROM Queues q
   JOIN v_LabOrders_Dashboard v ON q.Order_ID = v.Order_ID
   WHERE q.Queue_ID = ?
4. ตรวจ State: ถ้า Queue.Status != 'Waiting'
   → ROLLBACK + Return 409 "ไม่สามารถเรียกคิวได้ในสถานะนี้"
5. ถ้า Priority != 'Emergency' และ Payment_Status NOT IN ('Paid', 'No Charge')
   → ROLLBACK + Return 403 "ต้องชำระเงินก่อนเรียกคิว"
6. UPDATE Queues SET Status = 'Calling' WHERE Queue_ID = ?
7. COMMIT
   ถ้า Error ใด → ROLLBACK ทันที
```

#### PATCH /api/queues/:id/status
เปลี่ยนสถานะคิว

**Body:** `{ "status": "In Progress" }`

**Allowed Transitions (Backend ต้องตรวจทุกครั้ง):**

| จาก | ไป | อนุญาต |
|---|---|---|
| Waiting | Calling | ❌ ใช้ PATCH /call แทน |
| Calling | In Progress | ✅ |
| Calling | Cancelled | ✅ |
| In Progress | Completed | ✅ |
| In Progress | Cancelled | ✅ |
| Completed | ใดก็ตาม | ❌ ห้ามทุกกรณี |
| Cancelled | ใดก็ตาม | ❌ ห้ามทุกกรณี |

**Logic:**
```
0. Validate input
   ถ้าไม่มี status ใน body → Return 400 "กรุณาระบุ status"
   ถ้า status ไม่ใช่ 'In Progress', 'Completed', หรือ 'Cancelled'
   → Return 400 "status ไม่ถูกต้อง"
   (หมายเหตุ: 'Calling' และ 'Waiting' ไม่อยู่ใน allowed values เพราะ Waiting ใช้ /call แทน)
1. START TRANSACTION
2. ดึง Status ปัจจุบันของคิว พร้อมล็อก
   SELECT Status FROM Queues WHERE Queue_ID = ?
   FOR UPDATE
   ถ้าไม่พบ → ROLLBACK + Return 404 "ไม่พบคิว"
3. ตรวจ Allowed Transitions ตาม Table ด้านบน
   ถ้าไม่อนุญาต → ROLLBACK + Return 409 "ไม่สามารถเปลี่ยนสถานะได้"
4. UPDATE Queues SET Status = ? WHERE Queue_ID = ?
5. COMMIT
   ถ้า Error ใด → ROLLBACK ทันที
```

---

### 7.4 Payments

#### POST /api/payments
บันทึกการรับเงิน

**Body:**
```json
{
  "order_id": 1,
  "amount_paid": 500.00,
  "payment_method": "Cash"
}
```

**Logic:**
```
0. Validate input (ก่อนแตะ DB)
   ถ้าไม่มี order_id → Return 400 "กรุณาระบุ order_id"
   ถ้าไม่มี amount_paid หรือ amount_paid ไม่ใช่ตัวเลข → Return 400 "กรุณาระบุยอดชำระ"
   ถ้าไม่มี payment_method → Return 400 "กรุณาระบุวิธีชำระเงิน"
1. START TRANSACTION
2. ล็อก LabOrders ก่อนเพื่อป้องกัน race condition
   SELECT Order_ID FROM LabOrders WHERE Order_ID = ? FOR UPDATE
   ถ้าได้ 0 rows → ROLLBACK + Return 404 "ไม่พบ Order"
   จากนั้นดึงข้อมูลยอดเงินจาก v_LabOrders_Dashboard
   SELECT * FROM v_LabOrders_Dashboard WHERE Order_ID = ?
   (หมายเหตุ: ต้อง FOR UPDATE ก่อนเสมอ เพื่อให้ lock เกิดขึ้นก่อนตรวจยอด
    ป้องกัน cashier 2 คนรับเงิน Order เดียวกันพร้อมกันแล้วผ่าน Remaining check ทั้งคู่)
   ถ้า Payment_Status = 'Paid' → ROLLBACK + Return 409 "ชำระเงินครบแล้ว"
   ถ้า Order_Status != 'Active' → ROLLBACK + Return 409 "ไม่สามารถรับเงินได้ เนื่องจาก Order ถูกยกเลิกแล้ว"
3. ตรวจยอดค้างชำระ
   Remaining = Total_Amount - Total_Paid  (ดึงจาก v_LabOrders_Dashboard)
   ถ้า amount_paid <= 0 → ROLLBACK + Return 400 "ยอดชำระต้องมากกว่า 0"
   ถ้า amount_paid > Remaining → ROLLBACK + Return 400 "ยอดชำระเกินกว่ายอดค้างชำระ (ค้างอยู่ {Remaining} บาท)"
4. INSERT INTO Payments (Order_ID, Cashier_Staff_ID, Amount_Paid, Payment_method)
   Cashier_Staff_ID ดึงจาก req.user.staff_id
5. COMMIT
   ถ้า Error ใด → ROLLBACK ทันที
6. Return ข้อมูลจาก v_LabOrders_Dashboard ล่าสุด (Payment_Status ใหม่)
```

**หมายเหตุ Partial Payment:**
- จ่ายบางส่วนได้ → ออกใบเสร็จชั่วคราวได้
- จ่ายไม่ครบ → ห้ามเรียกคิวและห้ามพิมพ์ผล (ยกเว้น Emergency)

#### GET /api/payments/order/:orderId
ดึงประวัติการรับเงินของ Order

**Logic:**
```
1. ตรวจว่า Order มีอยู่จริง
   SELECT Order_ID FROM v_LabOrders_Dashboard WHERE Order_ID = ?
   ถ้าไม่พบ → Return 404 "ไม่พบ Order"
2. ดึงประวัติ Payment ทั้งหมดของ Order นั้น
```

```sql
SELECT
    p.Payment_ID,
    p.Amount_Paid,
    p.Payment_method,
    p.Payment_Date,
    s.First_name AS cashier_first_name,
    s.Last_name  AS cashier_last_name
FROM Payments p
JOIN Staff s ON p.Cashier_Staff_ID = s.Staff_ID
WHERE p.Order_ID = ?
ORDER BY p.Payment_Date ASC;
```

#### POST /api/payments/refund
บันทึกการคืนเงิน (ต้องมีสิทธิ์ `can_process_payment`)

**Body:**
```json
{
  "order_id": 1,
  "amount_refunded": 500.00,
  "refund_method": "Cash",
  "remark": "คนไข้ยกเลิกการตรวจ"
}
```

**Logic:**
```
0. Validate input (ก่อนแตะ DB)
   ถ้าไม่มี order_id        → Return 400 "กรุณาระบุ order_id"
   ถ้าไม่มี amount_refunded หรือไม่ใช่ตัวเลข
                            → Return 400 "กรุณาระบุยอดคืนเงิน"
   ถ้าไม่มี refund_method   → Return 400 "กรุณาระบุวิธีคืนเงิน"

1. START TRANSACTION

2. ล็อก LabOrders ก่อนเพื่อป้องกัน race condition
   SELECT Order_ID, Order_Status FROM LabOrders WHERE Order_ID = ? FOR UPDATE
   ถ้าได้ 0 rows → ROLLBACK + Return 404 "ไม่พบ Order"
   จากนั้นดึงยอดเงินจาก v_LabOrders_Dashboard
   SELECT * FROM v_LabOrders_Dashboard WHERE Order_ID = ?
   ถ้า Order_Status = 'Cancelled'
      และ Total_Paid <= 0              → ROLLBACK + Return 409 "ไม่มียอดชำระที่จะคืนเงิน"
   ถ้า Total_Paid = 0                  → ROLLBACK + Return 409 "ไม่มียอดชำระที่จะคืนเงิน"
   ถ้า Order_Status = 'Active' และ Payment_Status ไม่ใช่ 'Partial', 'Paid', หรือ 'Refund Due'
                               → ROLLBACK + Return 409 "ไม่มียอดชำระที่จะคืนเงิน"

3. ตรวจยอดคืนเงิน
   ถ้า amount_refunded <= 0          → ROLLBACK + Return 400 "ยอดคืนเงินต้องมากกว่า 0"
   ถ้า amount_refunded > Total_Paid  → ROLLBACK + Return 400 "ยอดคืนเงินเกินกว่ายอดที่รับไว้ (รับไว้ {Total_Paid} บาท)"

4. INSERT INTO Payments
   (Order_ID, Cashier_Staff_ID, Amount_Paid, Payment_method, Remark)
   VALUES (?, ?, -amount_refunded, refund_method, remark)
   (หมายเหตุ: บันทึกเป็นค่าติดลบใน Amount_Paid เพื่อให้ View คำนวณ Total_Paid ถูกต้องอัตโนมัติ
    ไม่ต้องสร้างตารางใหม่ — view จะ SUM(Amount_Paid) รวมทั้งบวกและลบ)
   Cashier_Staff_ID ดึงจาก req.user.staff_id

5. COMMIT
   ถ้า Error ใด → ROLLBACK ทันที

6. Return ข้อมูลจาก v_LabOrders_Dashboard ล่าสุด (Payment_Status ใหม่)
```

**หมายเหตุ:** หลังคืนเงินครบ (`Total_Paid = 0`) Payment_Status จะกลับเป็น `Unpaid` อัตโนมัติผ่าน View — เจ้าหน้าที่จึงสามารถกดยกเลิก Order ได้ตามปกติ

---

### 7.5 Lab Results

#### POST /api/results
บันทึกผลแล็บครั้งแรก

**Body:**
```json
{
  "order_item_id": 1,
  "result_summary": "พบภาวะโลหิตจางเล็กน้อย",
  "remark": "",
  "details": [
    { "parameter_id": 1, "result_value": "14.2" },
    { "parameter_id": 2, "result_value": "Positive" }
  ]
}
```

**Logic (ต้องครอบทั้งหมดด้วย Transaction):**
```
Step 0: Validate input (ก่อนแตะ DB ทุกกรณี)
        ถ้าไม่มี order_item_id → Return 400 "กรุณาระบุ order_item_id"
        ถ้า details ไม่ใช่ Array หรือมีความยาว = 0
        → Return 400 "ต้องระบุรายละเอียดผลแล็บอย่างน้อย 1 รายการ"

Step 1: START TRANSACTION

Step 2: เช็ค Item_Status ต้องเป็น 'Collected' เท่านั้น
        SELECT Item_Status FROM LabOrderItems WHERE Order_Item_ID = ? FOR UPDATE
        ถ้าได้ 0 rows      → ROLLBACK + Return 404 "ไม่พบรายการตรวจ"
        ถ้าเป็น 'Reported'  → ROLLBACK + Return 403 "ผลถูก Approve แล้ว แก้ไขไม่ได้"
        ถ้าเป็น 'Pending'   → ROLLBACK + Return 409 "ต้องยืนยันรับตัวอย่างก่อน (Collect)"
        ถ้าเป็น 'Cancelled' → ROLLBACK + Return 409 "รายการนี้ถูกยกเลิกแล้ว"
        ถ้าเป็น 'Analyzing' → ROLLBACK + Return 409 "มีผลแล็บอยู่แล้ว ให้ใช้ PUT /results/:id"

Step 3: INSERT INTO LabResult (Order_Item_ID, Lab_tech_staff_ID, Result_Summary, Remark)
        Lab_tech_staff_ID ดึงจาก req.user.staff_id

Step 4: ตรวจว่า Parameter_ID ทุกตัวใน details เป็นของ Test นี้จริง
        SELECT Parameter_ID FROM TestParameters
        WHERE Test_ID = (SELECT Test_ID FROM LabOrderItems WHERE Order_Item_ID = ?)
        เอา Parameter_ID ที่ได้มาเทียบกับ details array
        ถ้า Parameter_ID ใดใน details ไม่อยู่ใน list นี้
        → ROLLBACK + Return 400 "Parameter_ID {x} ไม่ได้เป็นของรายการตรวจนี้"

Step 5: Loop INSERT INTO LabResultDetails (Result_ID, Parameter_ID, Result_Value)

Step 6: UPDATE LabOrderItems SET Item_Status = 'Analyzing' WHERE Order_Item_ID = ?

Step 7: COMMIT
        ถ้า Error ใด → ROLLBACK ทันที
```

#### PUT /api/results/:id
แก้ไขผลแล็บ (แก้ทับได้จนกว่าจะ Approve)

**Logic (ต้องครอบทั้งหมดด้วย Transaction):**
```
Step 0: Validate input (ก่อนแตะ DB ทุกกรณี)
        ถ้า details ไม่ใช่ Array → Return 400 "details ต้องเป็น Array"
        ถ้า details มีความยาว = 0 → Return 400 "ต้องระบุรายละเอียดผลแล็บอย่างน้อย 1 รายการ"

Step 1: START TRANSACTION

Step 2: เช็ค Item_Status ของ Order_Item ที่ผูกกับ Result นี้
        SELECT loi.Item_Status FROM LabResult lr
        JOIN LabOrderItems loi ON lr.Order_Item_ID = loi.Order_Item_ID
        WHERE lr.Result_ID = ?
        FOR UPDATE
        ถ้าได้ 0 rows    → ROLLBACK + Return 404 "ไม่พบผลแล็บ"
        ถ้าเป็น 'Reported' → ROLLBACK + Return 403 "ผลถูก Approve แล้ว แก้ไขไม่ได้"

Step 3: UPDATE LabResult SET Result_Summary = ?, Remark = ?
        WHERE Result_ID = ?

Step 4: DELETE FROM LabResultDetails WHERE Result_ID = ?
        (ข้อยกเว้นจาก Rule 5.4: LabResultDetails ได้รับอนุญาตให้ DELETE เพราะเป็น
         child table ของ LabResult ไม่ใช่ตาราง Order — pattern นี้คือ replace-on-edit
         ที่ถูกต้อง ไม่ใช่การลบประวัติ)

Step 5: Loop INSERT INTO LabResultDetails (Result_ID, Parameter_ID, Result_Value)

Step 6: COMMIT
        ถ้า Error ใดใน Step 3-5 → ROLLBACK ทันที (ข้อมูลเดิมยังอยู่ครบ)
```

#### PATCH /api/results/:id/approve
Approve ผลแล็บ (ยืนยันผลสมบูรณ์)

**Logic (Transaction):**
```
Step 1: START TRANSACTION

Step 2: ดึงข้อมูลที่เกี่ยวข้อง พร้อมล็อกเพื่อป้องกัน Double-Approve
        SELECT lr.Result_ID, lr.Result_Status, loi.Order_Item_ID, loi.Item_Status,
               loi.Order_ID
        FROM LabResult lr
        JOIN LabOrderItems loi ON lr.Order_Item_ID = loi.Order_Item_ID
        WHERE lr.Result_ID = ?
        FOR UPDATE
        ถ้าได้ 0 rows → ROLLBACK + Return 404 "ไม่พบผลแล็บ"
        (หมายเหตุ: ต้องเก็บ Order_ID จาก result แถวนี้ไว้ใช้ใน Step 4)

Step 3: ตรวจสอบเงื่อนไข
        ถ้า Item_Status = 'Reported'    → ROLLBACK + Return 409 "ผลถูก Approve ไปแล้ว"
        ถ้า Item_Status != 'Analyzing'  → ROLLBACK + Return 409 "ไม่สามารถ Approve ได้ในสถานะนี้"
        (หมายเหตุ: ต้องเช็ค Reported ก่อนเสมอ มิฉะนั้นเงื่อนไขที่สองจะดักก่อนและ message จะผิด)

Step 4: เช็คสิทธิ์การพิมพ์ผล
        SELECT Can_Print_Result FROM v_LabOrders_Dashboard WHERE Order_ID = ?
        ถ้า Can_Print_Result = 0 → ROLLBACK + Return 403 "ต้องชำระเงินก่อน Approve ผล"

Step 5: UPDATE LabResult 
        SET Result_Status = 'Approved',
            Approved_at = CURRENT_TIMESTAMP,
            Approved_by_Staff_ID = ? -- ดึงจาก req.user.staff_id
        WHERE Result_ID = ?

Step 6: UPDATE LabOrderItems 
        SET Item_Status = 'Reported' 
        WHERE Order_Item_ID = ?

Step 7: COMMIT
        ถ้า Error ใด → ROLLBACK ทันที
```
**หลังจาก Approve แล้ว:** ทั้ง `LabResult` และ `LabOrderItems` ถูกล็อกถาวร แก้ไขไม่ได้อีก


#### GET /api/results/:id

- ตรวจว่า Result_ID มีอยู่จริง ถ้าไม่พบ → 404
- ดึง LabResult + LabResultDetails ทั้งหมด

Response:
{
  "success": true,
  "data": {
    "result_id": 1,
    "order_item_id": 1,
    "result_summary": "ข้อความสรุป",
    "remark": "หมายเหตุ",
    "result_status": "Analyzing",
    "details": [
      {
        "detail_id": 1,
        "parameter_id": 1,
        "parameter_name": "WBC",
        "unit": "x10³/µL",
        "reference_range": "4.5-11.0",
        "result_value": "8.2"
      }
    ]
  }
}



---

### 7.6 Tests & Categories (Public)

Endpoint เหล่านี้ **ไม่ต้องการสิทธิ์พิเศษ** — ทุก Role ที่ Login แล้วเข้าถึงได้ เพื่อให้ Frontend แสดงรายการตรวจให้เจ้าหน้าที่เลือกตอนสร้าง Order

#### GET /api/tests
ดึงรายการตรวจทั้งหมดที่ยังเปิดใช้งาน

**Query Params:** `?category_id=1` (optional — กรองตามหมวดหมู่)

```sql
SELECT 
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
ORDER BY tc.Category_Name ASC, tp.Test_Name ASC;
```
> **หมายเหตุ:** Query มี `?` สองตัวสำหรับ `category_id` ต้องส่ง params เป็น `[categoryId ?? null, categoryId ?? null]` (ค่าเดิมซ้ำสองครั้ง) — ถ้าไม่ได้ส่ง `category_id` มาใน query string ให้ใช้ `null` ทั้งสองตัว ซึ่งจะทำให้ `? IS NULL` เป็น true และดึงทุกรายการ

#### GET /api/tests/:id/parameters
ดึง Parameter ของรายการตรวจ (สำหรับแสดงช่องกรอกผลแล็บ)

**Logic:**
```
1. ตรวจว่า Test_ID มีอยู่จริง
   SELECT Test_ID FROM TestPrices WHERE Test_ID = ? AND Is_active = 1
   ถ้าไม่พบ → Return 404 "ไม่พบรายการตรวจ"
```

```sql
SELECT Parameter_ID, Parameter_Name, Unit, Reference_Range
FROM TestParameters
WHERE Test_ID = ?
ORDER BY Parameter_ID ASC;
```

#### GET /api/categories
ดึงหมวดหมู่การตรวจทั้งหมดที่ยังเปิดใช้งาน

```sql
SELECT Category_ID, Category_Name, Description
FROM TestCategories
WHERE Is_active = 1
ORDER BY Category_Name ASC;
```

---

### 7.7 Admin

#### GET/POST/PUT /api/admin/staff
จัดการพนักงาน (ต้องมีสิทธิ์ `can_manage_staff`)

- GET: ดึงรายชื่อ Staff ทั้งหมด
- POST: เพิ่ม Staff ใหม่ (Hash password ด้วย bcrypt ก่อน INSERT)
- PUT /:id: แก้ไขข้อมูล / เปิด-ปิด Is_active

#### PATCH /api/admin/staff/:id/deactivate
ระงับบัญชีพนักงาน → `UPDATE Staff SET Is_active = 0`

#### GET/POST/PUT /api/admin/roles
จัดการ Role และสิทธิ์ (ต้องมีสิทธิ์ `can_manage_staff`)

#### GET/POST/PUT /api/admin/tests
จัดการรายการตรวจและราคา (ต้องมีสิทธิ์ `can_manage_prices`)

#### GET/POST/PUT /api/admin/categories
จัดการหมวดหมู่การตรวจ (ต้องมีสิทธิ์ `can_manage_prices`)

#### GET /api/admin/revenue
ดูรายรับและสถิติ (ต้องมีสิทธิ์ `can_view_revenue`)

**Query Params:** `?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `from` และ `to` เป็น optional — ถ้าไม่ส่งมาให้ default เป็นวันนี้วันเดียว
- **ห้ามใช้ `new Date()` ฝั่ง Backend (Rule 5.1)** — ถ้า `from` หรือ `to` ไม่ได้ส่งมา ให้ดึงวันปัจจุบันจาก DB ก่อน:
  ```sql
  SELECT CURRENT_DATE() AS today
  ```
  แล้วใช้ค่า `today` นั้นเป็น default ของทั้ง `from` และ `to`

**Query:**
```sql
-- ยอดรายรับแยกตามวันและวิธีชำระ (แยก Revenue กับ Refund ออกจากกัน)
-- ใช้ LEFT JOIN กับ Subquery แทน Correlated Subquery เพื่อประสิทธิภาพ
SELECT 
    DATE(p.Payment_Date)                                                     AS payment_date,
    p.Payment_method,
    SUM(CASE WHEN p.Amount_Paid > 0 THEN p.Amount_Paid ELSE 0 END)           AS total_revenue,
    SUM(CASE WHEN p.Amount_Paid < 0 THEN ABS(p.Amount_Paid) ELSE 0 END)      AS total_refund,
    SUM(p.Amount_Paid)                                                        AS net_amount,
    COUNT(CASE WHEN p.Amount_Paid > 0 THEN 1 END)                            AS payment_count,
    COUNT(CASE WHEN p.Amount_Paid < 0 THEN 1 END)                            AS refund_count,
    COALESCE(ord.order_count, 0)                                              AS total_orders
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
ORDER BY payment_date DESC;
-- หมายเหตุ: params ลำดับคือ [from, to, from, to]

-- ยอดสรุปรวมทั้งช่วง (แยก Revenue กับ Refund)
SELECT
    SUM(CASE WHEN p.Amount_Paid > 0 THEN p.Amount_Paid ELSE 0 END)  AS total_revenue,
    SUM(CASE WHEN p.Amount_Paid < 0 THEN ABS(p.Amount_Paid) ELSE 0 END) AS total_refund,
    SUM(p.Amount_Paid)                                               AS net_amount,
    COUNT(CASE WHEN p.Amount_Paid > 0 THEN 1 END)                    AS payment_count,
    COUNT(CASE WHEN p.Amount_Paid < 0 THEN 1 END)                    AS refund_count
FROM Payments p
WHERE DATE(p.Payment_Date) BETWEEN ? AND ?;

SELECT COUNT(*) AS total_orders
FROM LabOrders
WHERE DATE(Order_date) BETWEEN ? AND ?
  AND Order_Status = 'Active';
```

**Response `data`:**
```json
{
  "summary": {
    "total_revenue": 16000.00,
    "total_refund": 800.00,
    "net_amount": 15200.00,
    "total_orders": 32,
    "payment_count": 35,
    "refund_count": 2,
    "date_from": "2026-05-01",
    "date_to": "2026-05-31"
  },
  "by_day": [
    {
      "payment_date": "2026-05-31",
      "payment_method": "Cash",
      "total_revenue": 1500.00,
      "total_refund": 0.00,
      "net_amount": 1500.00,
      "total_orders": 3,
      "payment_count": 3,
      "refund_count": 0
    }
  ]
}
```

---

## Section 7.8 — Reports API

Base path: /api/admin/reports
Middleware: auth + permission('can_view_revenue') ทุก endpoint

---

### GET /api/admin/reports/queues

Query params: ?from=YYYY-MM-DD&to=YYYY-MM-DD (optional)
ถ้าไม่ส่งมา ให้ดึง CURRENT_DATE() จาก DB เป็น default ทั้ง from และ to

Response:
{
  "success": true,
  "data": {
    "queue_history": [
      {
        "queue_id": 1,
        "queue_number": "A001",
        "priority": "Normal",
        "status": "Completed",
        "patient_name": "ສົມສີ ວົງໄຊ",
        "queue_date": "2026-06-05"
      }
    ],
    "waiting_summary": [
      { "priority": "Normal", "count": 5 },
      { "priority": "Urgent", "count": 2 },
      { "priority": "Emergency", "count": 0 }
    ]
  }
}

SQL logic:
-- queue_history
SELECT q.Queue_ID, q.Queue_number, q.Priority, q.Status,
       CONCAT(p.First_name, ' ', p.Last_name) AS patient_name,
       q.Queue_Date
FROM Queues q
JOIN LabOrders lo ON q.Order_ID = lo.Order_ID
JOIN Patient p ON lo.Patient_ID = p.Patient_ID
WHERE q.Queue_Date BETWEEN ? AND ?
ORDER BY q.Queue_Date DESC, q.Queue_ID DESC

-- waiting_summary
SELECT Priority, COUNT(*) AS count
FROM Queues
WHERE Status = 'Waiting' AND Queue_Date = CURRENT_DATE()
GROUP BY Priority

---

### GET /api/admin/reports/orders

Query params: ?from=YYYY-MM-DD&to=YYYY-MM-DD (optional)
ถ้าไม่ส่งมา ให้ดึง CURRENT_DATE() จาก DB เป็น default

Response:
{
  "success": true,
  "data": {
    "orders": [
      {
        "order_id": 1,
        "order_date": "2026-06-05",
        "hn_code": "HN00001",
        "patient_name": "ສົມສີ ວົງໄຊ",
        "total_amount": 500,
        "payment_status": "Paid",
        "order_status": "Active"
      }
    ],
    "results_summary": [
      {
        "result_id": 1,
        "test_name": "CBC",
        "result_status": "Approved",
        "approved_at": "2026-06-05"
      }
    ],
    "patients_by_category": [
      {
        "category_name": "Blood Test",
        "patient_count": 10
      }
    ]
  }
}

SQL logic:
-- orders
SELECT lo.Order_ID, lo.Order_date, p.Hn_code,
       CONCAT(p.First_name, ' ', p.Last_name) AS patient_name,
       v.Total_Amount, v.Payment_Status, lo.Order_Status
FROM LabOrders lo
JOIN Patient p ON lo.Patient_ID = p.Patient_ID
JOIN v_LabOrders_Dashboard v ON lo.Order_ID = v.Order_ID
WHERE DATE(lo.Order_date) BETWEEN ? AND ?
ORDER BY lo.Order_date DESC

-- results_summary
SELECT lr.Result_ID, tp.Test_Name, lr.Result_Status, lr.Approved_at
FROM LabResult lr
JOIN LabOrderItems loi ON lr.Order_Item_ID = loi.Order_Item_ID
JOIN TestPrices tp ON loi.Test_ID = tp.Test_ID
JOIN LabOrders lo ON loi.Order_ID = lo.Order_ID
WHERE DATE(lo.Order_date) BETWEEN ? AND ?

-- patients_by_category
SELECT tc.Category_Name, COUNT(DISTINCT lo.Patient_ID) AS patient_count
FROM TestCategories tc
JOIN TestPrices tp ON tc.Category_ID = tp.Category_ID
JOIN LabOrderItems loi ON tp.Test_ID = loi.Test_ID
JOIN LabOrders lo ON loi.Order_ID = lo.Order_ID
WHERE DATE(lo.Order_date) BETWEEN ? AND ?
GROUP BY tc.Category_ID

---

### GET /api/admin/reports/patients

Query params: ไม่มี

Response:
{
  "success": true,
  "data": {
    "patients_list": [
      {
        "hn_code": "HN00001",
        "first_name": "ສົມສີ",
        "last_name": "ວົງໄຊ",
        "gender": "Male",
        "birth_date": "1990-01-01",
        "phone": "020xxxxxxxx"
      }
    ],
    "patient_stats": {
      "total": 100,
      "by_gender": [
        { "gender": "Male", "count": 60 },
        { "gender": "Female", "count": 38 },
        { "gender": "Other", "count": 2 }
      ],
      "by_age_group": [
        { "age_group": "0-17", "count": 10 },
        { "age_group": "18-35", "count": 40 },
        { "age_group": "36-60", "count": 35 },
        { "age_group": "60+", "count": 15 }
      ]
    }
  }
}

SQL logic:
-- patients_list
SELECT Hn_code, First_name, Last_name, Gender, Birth_date, Phone
FROM Patient
ORDER BY Hn_code ASC

-- patient_stats (by_gender)
SELECT Gender, COUNT(*) AS count FROM Patient GROUP BY Gender

-- patient_stats (by_age_group)
SELECT
  CASE
    WHEN TIMESTAMPDIFF(YEAR, Birth_date, CURRENT_DATE()) < 18 THEN '0-17'
    WHEN TIMESTAMPDIFF(YEAR, Birth_date, CURRENT_DATE()) < 36 THEN '18-35'
    WHEN TIMESTAMPDIFF(YEAR, Birth_date, CURRENT_DATE()) < 61 THEN '36-60'
    ELSE '60+'
  END AS age_group,
  COUNT(*) AS count
FROM Patient
GROUP BY age_group

---

### กฎเหล็ก Section 7.8

- ห้ามใช้ new Date() ทุกกรณี ใช้ CURRENT_DATE() จาก DB เท่านั้น
- ทุก endpoint ใช้ permission('can_view_revenue')
- Response format ต้องตาม Section 8 ทุกจุด
- ไม่มี Transaction เพราะเป็นแค่ SELECT ทั้งหมด

## 8. HTTP Response Format (มาตรฐานทุก API)

**Success:**
```json
{
  "success": true,
  "data": { ... }
}
```

**Error:**
```json
{
  "success": false,
  "message": "ข้อความอธิบาย Error"
}
```

**HTTP Status Codes:**
| Code | ความหมาย |
|---|---|
| 200 | สำเร็จ |
| 201 | สร้างข้อมูลสำเร็จ |
| 400 | ข้อมูลที่ส่งมาผิด |
| 401 | ไม่ได้ Login หรือ Token หมดอายุ |
| 403 | ไม่มีสิทธิ์ทำรายการนี้ |
| 404 | ไม่พบข้อมูล |
| 409 | ข้อมูลซ้ำ (เช่น Order มีคิวอยู่แล้ว) |
| 500 | Server Error |

---

## 9. Partial Payment Permission Matrix

| การกระทำ | จ่ายครบ (Paid) | จ่ายบางส่วน (Partial) | ไม่ได้จ่าย (Unpaid) | Emergency |
|---|---|---|---|---|
| ออกใบเสร็จ | ✅ | ✅ (ชั่วคราว) | ❌ | ✅ |
| เรียกเข้าห้องแล็บ | ✅ | ❌ | ❌ | ✅ |
| Approve ผลตรวจ | ✅ | ❌ | ❌ | ✅ |
| พิมพ์ผลตรวจ | ✅ | ❌ | ❌ | ✅ |

---

## 10. Queue State Machine

```
ออกคิว → [Waiting] → [Calling] → [In Progress] → [Completed]
                   ↘           ↘              ↘
                   [Cancelled] [Cancelled]   [Cancelled]
```
*(Cancelled ออกได้จาก Waiting, Calling, และ In Progress — ห้ามจาก Completed)*

**กฎ:**
- `Waiting → Calling`: ต้องจ่ายเงินครบแล้ว (ยกเว้น Emergency)
- ห้าม Renumber หลังจากออกคิวแล้ว
- Reset เลขคิวทุกวัน (ตรวจสอบจาก `Last_Reset_Date` ใน `System_Sequences`)

---

## 11. Item_Status State Machine

```
[Pending] → [Collected] → [Analyzing] → [Reported]
     ↘             ↘
  [Cancelled]   [Cancelled]
  (ยกเลิกก่อนเจาะเลือด)  (ยกเลิกหลังเจาะแต่ก่อนคีย์ผล)
```

**Allowed Transitions (Backend ต้องตรวจทุกครั้ง):**

| จาก → ไป | อนุญาต | เงื่อนไขเพิ่มเติม |
|---|---|---|
| Pending → Collected | ✅ | เจ้าหน้าที่ยืนยันรับตัวอย่างเลือดแล้ว |
| Pending → Cancelled | ✅ | ยกเลิกก่อนเจาะเลือด |
| Collected → Analyzing | ✅ | เมื่อคีย์ผลครั้งแรก (POST /api/results) |
| Collected → Cancelled | ✅ | ยกเลิกหลังเจาะแต่ก่อนคีย์ผล |
| Analyzing → Reported | ✅ | เมื่อกด Approve (PATCH /api/results/:id/approve) |
| Analyzing → Cancelled | ❌ | ห้าม — คีย์ผลไปแล้ว ต้องไป Reported เท่านั้น |
| Reported → ใดก็ตาม | ❌ | ห้ามทุกกรณี — ล็อกถาวร |

**กฎ:**
- ห้ามย้อนกลับทุกกรณี (คุมที่ Frontend ด้วยการซ่อน/ปิดปุ่ม และ Backend validate transition)
- Backend ต้องปฏิเสธการแก้ไข LabResult หลัง `Item_Status = 'Reported'`
- Backend ต้องตรวจ current status ก่อนทุก transition และ return 409 หากไม่อนุญาต

---

## 12. Queue Prefix & Sequence

| Priority | Prefix | Seq_Name | ตัวอย่าง |
|---|---|---|---|
| Normal | A | QUEUE_A | A001, A002 |
| Urgent | U | QUEUE_U | U001, U002 |
| Emergency | E | QUEUE_E | E001, E002 |

- Format: ตัวอักษร + เลข 3 หลัก (เช่น A005)
- Reset ทุกวันเที่ยงคืน โดยเช็คจาก `Last_Reset_Date` เทียบกับ `CURRENT_DATE()` ของ DB

---

## 13. ลำดับการ Build แนะนำ

```
1.  ตั้งโปรเจกต์ + db.js + app.js
2.  Auth: POST /api/auth/login + JWT Middleware + Permission Middleware
3.  Patients: Search + Register (HN auto-gen) + Edit
4.  Orders: Create + Collect Item + Cancel Item
5.  Queues: Generate + Board + Call + Status (with state guard)
6.  Payments: Create + History
7.  Results: Create + Update (Transaction) + Approve
8.  Admin: Staff / Roles / Tests / Categories / Revenue (with date filter)
9.  ทดสอบทุก Flow + Seed Data
10. Deploy Railway
```

---

## 14. Demo Accounts (Seed Data ที่ต้องมีก่อนสอบ)

| Role | Username | สิทธิ์ |
|---|---|---|
| Lab Manager | manager | ทุกสิทธิ์ |
| Lab Technician | technician | can_enter_results |
| Cashier | cashier | can_process_payment |

---

