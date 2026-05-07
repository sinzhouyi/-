const mysql = require('mysql2/promise');

// 创建数据库连接池
const pool = mysql.createPool({
  host: '127.0.0.1',
  user: 'root', // 替换为你的MySQL用户名
  password: '123456', // 替换为你的MySQL密码
  database: 'mental_health',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = pool;
