const mysql = require('mysql2/promise');


const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: process.env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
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
