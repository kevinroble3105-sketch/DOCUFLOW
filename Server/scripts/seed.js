// Creates sample accounts with bcrypt-hashed passwords. Run: npm run seed
require('dotenv').config();
const bcrypt = require('bcrypt');
const pool = require('../config/db');

const users = [
  { student_id: null, first_name: 'Registrar', last_name: 'Admin', email: 'admin@docuflow.edu', password: 'Admin@123', role: 'admin', course: null, year_level: null },
  { student_id: '2023-00123', first_name: 'Juan', last_name: 'Dela Cruz', email: 'student@docuflow.edu', password: 'Student@123', role: 'student', course: 'BS Information Technology', year_level: '3rd Year' },
  { student_id: '2022-00456', first_name: 'Maria', last_name: 'Santos', email: 'maria@docuflow.edu', password: 'Student@123', role: 'student', course: 'BS Computer Science', year_level: '4th Year' }
];

(async () => {
  for (const u of users) {
    const hash = await bcrypt.hash(u.password, 12);
    await pool.query(
      `INSERT INTO users (student_id, first_name, last_name, email, password_hash, role, course, year_level)
       VALUES (?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
      [u.student_id, u.first_name, u.last_name, u.email, hash, u.role, u.course, u.year_level]);
    console.log(`Seeded ${u.role}: ${u.email} / ${u.password}`);
  }
  await pool.end();
})().catch((e) => { console.error(e.message); process.exit(1); });