const express = require('express');
const cors = require('cors');
const userRoutes = require('./routes/userRoutes');
const moodRoutes = require('./routes/moodRoutes');
const articleRoutes = require('./routes/articleRoutes');
const treeHoleRoutes = require('./routes/treeHoleRoutes');
const pronunciationRoutes = require('./routes/pronunciationRoutes');
const pool = require('./config/database');

const app = express();
const PORT = 3000;

// 中间件
app.use(cors());
app.use(express.json());

// 测试数据库连接
async function testDatabaseConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('数据库连接成功');
    connection.release();
  } catch (error) {
    console.error('数据库连接失败:', error);
  }
}

// 路由
app.use('/api/users', userRoutes);
app.use('/api/mood', moodRoutes);
app.use('/api/articles', articleRoutes);
app.use('/api/treeholes', treeHoleRoutes);
app.use('/api/pronunciations', pronunciationRoutes);

// 测试路由
app.get('/', (req, res) => {
  res.send('心理健康陪伴与疏导系统后端服务');
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
  testDatabaseConnection();
});
