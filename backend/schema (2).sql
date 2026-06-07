-- ============================================================
--  Hospital Lab System — schema.sql
--  สร้างครั้งแรก: ใช้คำสั่งนี้เพื่อสร้าง Database ใหม่ทั้งหมด
--  อ้างอิง SPEC v2.12
--
--  การเปลี่ยนแปลงหลักจาก v1.x → v2.12:
--  1. Patient.Gender เพิ่ม 'Other'
--  2. Payments เพิ่ม Remark column + comment รองรับ Amount_Paid ติดลบ
--  3. Patient Index เปลี่ยนจาก B-Tree เป็น FULLTEXT
--  4. v_LabOrders_Dashboard แก้ Unpaid branch รองรับ Total_Paid <= 0
--
--  แก้ไขเพิ่มเติม (bugfix):
--  [BF-1] TestPrices.Description เปลี่ยนจาก NOT NULL → NULL
--         (Description เป็น optional field — บังคับกรอกทำให้ POST admin/tests ล้มเหลวถ้าไม่ส่งมา)
--  [BF-2] v_LabOrders_Dashboard.Can_Print_Result แก้ Logic ป้องกัน Refund Due
--         (เดิม Total_Paid >= Total_Amount ผ่านได้แม้ Refund Due — แก้ให้เช็ค Total_Amount > 0 ด้วย)
--  [BF-3] Queues FK เปลี่ยนจาก ON DELETE CASCADE → ON DELETE RESTRICT
--         (สอดคล้องกับ Rule 5.4 ที่ห้าม DELETE LabOrders — ป้องกันคิวหายเงียบ)
-- ============================================================

CREATE DATABASE IF NOT EXISTS `hospital_lab`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE `hospital_lab`;

-- ============================================================
--  1. Roles
--  สร้างก่อนเพราะ Staff ต้องอ้างอิงมา
-- ============================================================
CREATE TABLE `Roles` (
  `Role_ID`            int          NOT NULL AUTO_INCREMENT,
  `Role_Name`          varchar(50)  NOT NULL,
  `Can_Manage_Staff`   tinyint(1)   NOT NULL DEFAULT 0,
  `Can_Manage_Prices`  tinyint(1)   NOT NULL DEFAULT 0,
  `Can_Enter_Results`  tinyint(1)   NOT NULL DEFAULT 0,
  `Can_Process_Payment` tinyint(1)  NOT NULL DEFAULT 0,
  `Can_View_Revenue`   tinyint(1)   NOT NULL DEFAULT 0,
  PRIMARY KEY (`Role_ID`),
  UNIQUE KEY `Role_Name_UNIQUE` (`Role_Name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  2. Staff
-- ============================================================
CREATE TABLE `Staff` (
  `Staff_ID`      int          NOT NULL AUTO_INCREMENT,
  `Staff_code`    varchar(45)  NOT NULL,
  `First_name`    varchar(45)  NOT NULL,
  `Last_name`     varchar(45)  NOT NULL,
  `Role_ID`       int          NOT NULL,
  `Username`      varchar(45)  NOT NULL,
  `Password_hash` varchar(255) NOT NULL,
  `Is_active`     tinyint(1)   NOT NULL DEFAULT 1,
  `Create_at`     timestamp    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`Staff_ID`),
  UNIQUE KEY `Username_UNIQUE`   (`Username`),
  UNIQUE KEY `Staff_code_UNIQUE` (`Staff_code`),
  KEY `FK_Role_ID_idx` (`Role_ID`),
  CONSTRAINT `FK_Role_ID`
    FOREIGN KEY (`Role_ID`) REFERENCES `Roles` (`Role_ID`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  3. Patient
-- ============================================================
CREATE TABLE `Patient` (
  `Patient_ID` int          NOT NULL AUTO_INCREMENT,
  `Hn_code`    varchar(45)  NOT NULL,
  `First_name` varchar(45)  NOT NULL,
  `Last_name`  varchar(45)  NOT NULL,
  `Birth_date` date         NOT NULL,
  `Gender`     enum('Male','Female','Other') NOT NULL,
  `Phone`      varchar(25)  NOT NULL,
  `Address`    text         NULL,
  `Status`     enum('Active','Inactive') NOT NULL DEFAULT 'Active',
  PRIMARY KEY (`Patient_ID`),
  UNIQUE KEY `Hn_code_UNIQUE` (`Hn_code`),
  -- [v2.11] FULLTEXT Index สำหรับค้นหาชื่อ-นามสกุล
  -- หมายเหตุ: Query ยังใช้ LIKE '%...%' อยู่ (leading wildcard) ซึ่ง B-Tree ช่วยไม่ได้
  -- ถ้าข้อมูลมาก (>100,000 แถว) ให้เปลี่ยน Query เป็น MATCH...AGAINST ในอนาคต
  FULLTEXT KEY `ft_patient_name` (`First_name`, `Last_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  4. TestCategories
--  สร้างก่อน TestPrices เพราะ TestPrices อ้างอิงมา
-- ============================================================
CREATE TABLE `TestCategories` (
  `Category_ID`   int          NOT NULL AUTO_INCREMENT,
  `Category_Name` varchar(100) NOT NULL,
  `Description`   text         NULL,
  `Is_active`     tinyint(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (`Category_ID`),
  UNIQUE KEY `Category_Name_UNIQUE` (`Category_Name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  5. TestPrices
-- ============================================================
CREATE TABLE `TestPrices` (
  `Test_ID`     int            NOT NULL AUTO_INCREMENT,
  `Test_Code`   varchar(20)    NOT NULL,
  `Test_Name`   varchar(80)    NOT NULL,
  `Category_ID` int            NOT NULL,
  `Price`       decimal(10,2)  NOT NULL,
  `Description` text           NULL,
  `Is_active`   tinyint(1)     NOT NULL DEFAULT 1,
  PRIMARY KEY (`Test_ID`),
  UNIQUE KEY `Test_Code_UNIQUE` (`Test_Code`),
  KEY `FK_Category_ID_idx` (`Category_ID`),
  CONSTRAINT `FK_Category_ID`
    FOREIGN KEY (`Category_ID`) REFERENCES `TestCategories` (`Category_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  6. TestParameters
-- ============================================================
CREATE TABLE `TestParameters` (
  `Parameter_ID`    int         NOT NULL AUTO_INCREMENT,
  `Test_ID`         int         NOT NULL,
  `Parameter_Name`  varchar(50) NOT NULL,
  `Unit`            varchar(20) DEFAULT NULL,
  `Reference_Range` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`Parameter_ID`),
  KEY `FK_Param_Test_ID_idx` (`Test_ID`),
  CONSTRAINT `FK_Param_Test_ID`
    FOREIGN KEY (`Test_ID`) REFERENCES `TestPrices` (`Test_ID`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  7. LabOrders
--  [v1.2] เพิ่ม Order_Status
-- ============================================================
CREATE TABLE `LabOrders` (
  `Order_ID`     int      NOT NULL AUTO_INCREMENT,
  `Patient_ID`   int      NOT NULL,
  `Staff_ID`     int      NOT NULL,
  `Symptom`      text     NULL,
  `Diagnosis`    text     NULL,
  `Order_date`   datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `Order_Status` enum('Active','Cancelled') NOT NULL DEFAULT 'Active',
  PRIMARY KEY (`Order_ID`),
  KEY `FK_Patient_ID_idx` (`Patient_ID`),
  KEY `FK_Staff_ID_idx`   (`Staff_ID`),
  CONSTRAINT `FK_Patient_ID`
    FOREIGN KEY (`Patient_ID`) REFERENCES `Patient`  (`Patient_ID`),
  CONSTRAINT `FK_Staff_ID`
    FOREIGN KEY (`Staff_ID`)   REFERENCES `Staff`    (`Staff_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  8. LabOrderItems
-- ============================================================
CREATE TABLE `LabOrderItems` (
  `Order_Item_ID`   int           NOT NULL AUTO_INCREMENT,
  `Order_ID`        int           NOT NULL,
  `Test_ID`         int           NOT NULL,
  `Price_At_moment` decimal(10,2) NOT NULL,
  `Item_Status`     enum('Pending','Collected','Analyzing','Reported','Cancelled')
                                  NOT NULL DEFAULT 'Pending',
  PRIMARY KEY (`Order_Item_ID`),
  KEY `FK_Order_ID_idx` (`Order_ID`),
  KEY `FK_Test_ID_idx`  (`Test_ID`),
  CONSTRAINT `FK_Order_ID`
    FOREIGN KEY (`Order_ID`) REFERENCES `LabOrders`  (`Order_ID`),
  CONSTRAINT `FK_Test_ID`
    FOREIGN KEY (`Test_ID`)  REFERENCES `TestPrices` (`Test_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  9. LabResult
-- ============================================================
CREATE TABLE `LabResult` (
  `Result_ID`            int      NOT NULL AUTO_INCREMENT,
  `Order_Item_ID`        int      NOT NULL,
  `Lab_tech_staff_ID`    int      NOT NULL,
  `Result_Summary`       text     NULL,
  `Remark`               text     NULL,
  `Result_Status`        enum('Draft','Approved') NOT NULL DEFAULT 'Draft',
  `Approved_at`          datetime NULL,
  `Approved_by_Staff_ID` int      NULL,
  `Recorded_at`          datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`Result_ID`),
  UNIQUE KEY `Unique_Order_Item` (`Order_Item_ID`),
  KEY `FK_Order_Item_ID_idx`  (`Order_Item_ID`),
  KEY `FK_Lab_tech_staff_idx` (`Lab_tech_staff_ID`),
  CONSTRAINT `FK_Order_Item_ID`
    FOREIGN KEY (`Order_Item_ID`)     REFERENCES `LabOrderItems` (`Order_Item_ID`),
  CONSTRAINT `FK_Lab_tech_staff`
    FOREIGN KEY (`Lab_tech_staff_ID`) REFERENCES `Staff` (`Staff_ID`),
  CONSTRAINT `FK_Approved_by`
    FOREIGN KEY (`Approved_by_Staff_ID`) REFERENCES `Staff` (`Staff_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  10. LabResultDetails
-- ============================================================
CREATE TABLE `LabResultDetails` (
  `Result_Detail_ID` int         NOT NULL AUTO_INCREMENT,
  `Result_ID`        int         NOT NULL,
  `Parameter_ID`     int         NOT NULL,
  `Result_Value`     varchar(50) NOT NULL,
  PRIMARY KEY (`Result_Detail_ID`),
  KEY `FK_Detail_Result_ID_idx`    (`Result_ID`),
  KEY `FK_Detail_Parameter_ID_idx` (`Parameter_ID`),
  CONSTRAINT `FK_Detail_Result_ID`
    FOREIGN KEY (`Result_ID`)    REFERENCES `LabResult`       (`Result_ID`)    ON DELETE CASCADE,
  CONSTRAINT `FK_Detail_Parameter_ID`
    FOREIGN KEY (`Parameter_ID`) REFERENCES `TestParameters`  (`Parameter_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  11. Payments
-- ============================================================
CREATE TABLE `Payments` (
  `Payment_ID`       int           NOT NULL AUTO_INCREMENT,
  `Order_ID`         int           NOT NULL,
  `Cashier_Staff_ID` int           NOT NULL,
  -- หมายเหตุ: Amount_Paid เป็นค่าลบได้ — กรณี Refund จะบันทึกเป็นตัวเลขติดลบ
  -- View จะ SUM() รวมทั้งบวกและลบอัตโนมัติ
  `Amount_Paid`      decimal(10,2) NOT NULL,
  `Payment_method`   enum('QR Payment','Cash','Insurance') NOT NULL,
  `Remark`           text          NULL, -- [v2.12] เพิ่มสำหรับ Refund remark
  `Payment_Date`     datetime      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`Payment_ID`),
  KEY `FK_Order_ID_InPayment_idx`  (`Order_ID`),
  KEY `Cashier_Staff_ID_idx`       (`Cashier_Staff_ID`),
  CONSTRAINT `FK_Order_ID_InPayment`
    FOREIGN KEY (`Order_ID`)         REFERENCES `LabOrders` (`Order_ID`),
  CONSTRAINT `FK_Cashier_Staff_ID`
    FOREIGN KEY (`Cashier_Staff_ID`) REFERENCES `Staff`     (`Staff_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  12. Queues
-- ============================================================
CREATE TABLE `Queues` (
  `Queue_ID`     int         NOT NULL AUTO_INCREMENT,
  `Order_ID`     int         NOT NULL,
  `Queue_number` varchar(10) NOT NULL,
  `Queue_Date`   date        NOT NULL,
  `Priority`     enum('Normal','Urgent','Emergency') NOT NULL DEFAULT 'Normal',
  `Status`       enum('Waiting','Calling','In Progress','Completed','Cancelled') NOT NULL DEFAULT 'Waiting',
  `Created_at`   timestamp   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `Updated_at`   timestamp   NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`Queue_ID`),
  UNIQUE KEY `Unique_Queue_Per_Day`  (`Queue_Date`, `Queue_number`),
  -- หมายเหตุ: ไม่มี UNIQUE KEY บน Order_ID เพราะ 1 Order อาจมีหลายคิวได้
  -- (เช่น คิวเดิม Cancelled แล้วออกคิวใหม่วันรุ่งขึ้น)
  -- ควบคุมด้วย Backend แทน: ห้ามออกคิวถ้ามี Status IN ('Waiting','Calling','In Progress') อยู่
  -- ON DELETE RESTRICT (ไม่ใช่ CASCADE) — สอดคล้องกับ Rule 5.4 ที่ห้าม DELETE LabOrders
  KEY `FK_Order_ID_Queue_idx`        (`Order_ID`),
  CONSTRAINT `FK_Order_ID_Queue`
    FOREIGN KEY (`Order_ID`) REFERENCES `LabOrders` (`Order_ID`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  13. System_Sequences
--  ใช้สำหรับ HN และ Queue Number (ป้องกัน Race Condition)
-- ============================================================
CREATE TABLE `System_Sequences` (
  `Seq_Name`        varchar(50) NOT NULL,
  `Last_Value`      int         NOT NULL DEFAULT 0,
  `Last_Reset_Date` date        NOT NULL DEFAULT '2026-01-01',
  PRIMARY KEY (`Seq_Name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
--  14. View: v_LabOrders_Dashboard
--  ห้าม Query ยอดเงินจากที่อื่น ให้ใช้ View นี้เท่านั้น
-- ============================================================
CREATE OR REPLACE VIEW `v_LabOrders_Dashboard` AS
SELECT
    lo.`Order_ID`,
    lo.`Patient_ID`,
    lo.`Order_date`,
    lo.`Order_Status`,
    COALESCE(items.`Total_Amount`, 0) AS `Total_Amount`,
    COALESCE(p.`Total_Paid`, 0)       AS `Total_Paid`,
    q.`Priority`,

    -- [v2.12] Payment_Status logic รองรับ Refund (Amount_Paid ติดลบได้)
    -- ลำดับ CASE สำคัญมาก: ต้องเช็ค No Charge และ Paid ก่อนเสมอ
    CASE
        WHEN COALESCE(items.`Total_Amount`, 0) = 0
         AND COALESCE(p.`Total_Paid`, 0)       = 0 THEN 'No Charge'
        WHEN COALESCE(p.`Total_Paid`, 0) = COALESCE(items.`Total_Amount`, 0) THEN 'Paid'
        WHEN COALESCE(p.`Total_Paid`, 0) > COALESCE(items.`Total_Amount`, 0) THEN 'Refund Due'
        WHEN COALESCE(p.`Total_Paid`, 0) <= 0                                THEN 'Unpaid'
        ELSE 'Partial'
    END AS `Payment_Status`,

    CASE
        WHEN COALESCE(p.`Total_Paid`, 0) > COALESCE(items.`Total_Amount`, 0)
        THEN COALESCE(p.`Total_Paid`, 0) - COALESCE(items.`Total_Amount`, 0)
        ELSE 0
    END AS `Refund_Amount`,

    CASE
        WHEN COALESCE(items.`Total_Amount`, 0) = 0
         AND COALESCE(p.`Total_Paid`, 0)       = 0  THEN 1  -- No Charge
        WHEN COALESCE(p.`Total_Paid`, 0) >= COALESCE(items.`Total_Amount`, 0)
         AND COALESCE(items.`Total_Amount`, 0) > 0   THEN 1  -- Paid ปกติ
        WHEN q.`Priority` = 'Emergency'               THEN 1
        ELSE 0
    END AS `Can_Print_Result`

FROM `LabOrders` lo

LEFT JOIN (
    SELECT `Order_ID`, SUM(`Price_At_moment`) AS `Total_Amount`
    FROM   `LabOrderItems`
    WHERE  `Item_Status` != 'Cancelled'
    GROUP  BY `Order_ID`
) items ON lo.`Order_ID` = items.`Order_ID`

LEFT JOIN (
    SELECT `Order_ID`, SUM(`Amount_Paid`) AS `Total_Paid`
    FROM   `Payments`
    GROUP  BY `Order_ID`
) p ON lo.`Order_ID` = p.`Order_ID`

LEFT JOIN (
    SELECT `Order_ID`, `Priority`
    FROM   `Queues`
    WHERE  `Queue_ID` IN (
        SELECT MAX(`Queue_ID`) FROM `Queues` GROUP BY `Order_ID`
    )
) q ON lo.`Order_ID` = q.`Order_ID`;

-- ============================================================
--  SEED DATA
-- ============================================================

-- Sequence เริ่มต้น
INSERT INTO `System_Sequences` (`Seq_Name`, `Last_Value`, `Last_Reset_Date`) VALUES
('HN_CODE', 0,  '2026-01-01'),
('QUEUE_A',  0, CURRENT_DATE()),
('QUEUE_U',  0, CURRENT_DATE()),
('QUEUE_E',  0, CURRENT_DATE());

-- Roles
INSERT INTO `Roles`
  (`Role_Name`, `Can_Manage_Staff`, `Can_Manage_Prices`, `Can_Enter_Results`, `Can_Process_Payment`, `Can_View_Revenue`)
VALUES
  ('Lab Manager',    1, 1, 1, 1, 1),
  ('Lab Technician', 0, 0, 1, 0, 0),
  ('Cashier',        0, 0, 0, 1, 0);

-- Staff Demo Accounts
-- ⚠️  Password ทุก account คือ "password123"
-- ⚠️  Hash ด้านล่างต้องสร้างใหม่โดยรันคำสั่งนี้ใน Node.js ก่อน Seed:
--     const bcrypt = require('bcrypt');
--     console.log(await bcrypt.hash('password123', 10));
-- ⚠️  แล้วนำ Hash ที่ได้มาแทนที่ REPLACE_WITH_BCRYPT_HASH ด้านล่าง
-- ⚠️  ห้ามใช้ค่า REPLACE_WITH_BCRYPT_HASH นี้ตรงๆ เพราะ Login จะไม่ผ่าน
INSERT INTO `Staff`
  (`Staff_code`, `First_name`, `Last_name`, `Role_ID`, `Username`, `Password_hash`)
VALUES
  ('ST001', 'สมศักดิ์',  'จัดการดี',  1, 'manager',    '$2b$10$SfenrSYS1EmobiYt754sluLAnsKsTgz8GITV8mDCHwESIQ0GwAKNe'),
  ('ST002', 'วิภา',      'ตรวจเก่ง',  2, 'technician', '$2b$10$SfenrSYS1EmobiYt754sluLAnsKsTgz8GITV8mDCHwESIQ0GwAKNe'),
  ('ST003', 'มานี',      'รับเงินดี', 3, 'cashier',    '$2b$10$SfenrSYS1EmobiYt754sluLAnsKsTgz8GITV8mDCHwESIQ0GwAKNe');

-- TestCategories
INSERT INTO `TestCategories` (`Category_Name`, `Description`) VALUES
  ('Blood Test',  'การตรวจเลือด'),
  ('Urine Test',  'การตรวจปัสสาวะ'),
  ('PCR Test',    'การตรวจทางพันธุกรรม');

-- TestPrices
INSERT INTO `TestPrices` (`Test_Code`, `Test_Name`, `Category_ID`, `Price`, `Description`) VALUES
  ('CBC',   'Complete Blood Count',       1, 150.00, 'ตรวจความสมบูรณ์ของเม็ดเลือด'),
  ('BUN',   'Blood Urea Nitrogen',        1, 120.00, 'ตรวจการทำงานของไต'),
  ('UA',    'Urinalysis',                 2,  80.00, 'ตรวจปัสสาวะทั่วไป'),
  ('PCR',   'COVID-19 PCR Test',          3, 500.00, 'ตรวจหาเชื้อ COVID-19'),
  ('LFT',   'Liver Function Test',        1, 200.00, 'ตรวจการทำงานของตับ');

-- TestParameters ตัวอย่างสำหรับ CBC
INSERT INTO `TestParameters` (`Test_ID`, `Parameter_Name`, `Unit`, `Reference_Range`) VALUES
  (1, 'WBC',        '10^3/uL', '4.5 - 11.0'),
  (1, 'RBC',        '10^6/uL', '4.2 - 5.4'),
  (1, 'Hemoglobin', 'g/dL',    '12.0 - 16.0'),
  (1, 'Hematocrit', '%',       '37.0 - 47.0'),
  (1, 'Platelet',   '10^3/uL', '150 - 400');
