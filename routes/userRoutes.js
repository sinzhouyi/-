const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const router = express.Router();

// 注册路由
router.post('/register', async (req, res) => {
  try {
    const { phone, password } = req.body;

    // 检查手机号是否已存在
    const [existingUsers] = await pool.execute('SELECT * FROM users WHERE phone = ?', [phone]);
    if (existingUsers.length > 0) {
      return res.status(400).json({ message: '手机号已注册' });
    }

    // 加密密码
    const hashedPassword = await bcrypt.hash(password, 10);

    // 获取当前最大id，用于生成用户名
    const [maxIdResult] = await pool.execute('SELECT MAX(id) as max_id FROM users');
    const maxId = maxIdResult[0].max_id || 0;
    const newId = maxId + 1;
    const username = `新用户${newId}`;

    // 创建新用户
    const [result] = await pool.execute(
      'INSERT INTO users (username, phone, password) VALUES (?, ?, ?)',
      [username, phone, hashedPassword]
    );

    res.status(201).json({ message: '注册成功' });
  } catch (error) {
    console.error('注册错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 登录路由
router.post('/login', async (req, res) => {
  try {
    const { phone, password } = req.body;

    // 查找用户
    const [users] = await pool.execute('SELECT * FROM users WHERE phone = ?', [phone]);
    if (users.length === 0) {
      return res.status(401).json({ message: '手机号或密码错误' });
    }

    const user = users[0];

    // 验证密码
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: '手机号或密码错误' });
    }

    // 生成token
    const token = jwt.sign({ id: user.id, phone: user.phone }, 'secret_key', { expiresIn: '1h' });

    res.status(200).json({ 
      message: '登录成功', 
      token,
      userId: user.id,
      username: user.username
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取用户信息
router.get('/profile/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;

    const [users] = await pool.execute('SELECT id, username, phone, created_at FROM users WHERE id = ?', [user_id]);
    if (users.length === 0) {
      return res.status(404).json({ message: '用户不存在' });
    }

    res.status(200).json(users[0]);
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 修改用户名
router.put('/profile/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { username } = req.body;

    if (!username || username.trim() === '') {
      return res.status(400).json({ message: '用户名不能为空' });
    }

    const [result] = await pool.execute('UPDATE users SET username = ? WHERE id = ?', [username, user_id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: '用户不存在' });
    }

    res.status(200).json({ message: '用户名修改成功', username });
  } catch (error) {
    console.error('修改用户名错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
