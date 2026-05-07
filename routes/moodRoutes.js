const express = require('express');
const pool = require('../config/database');
const router = express.Router();

// 今日打卡
router.post('/checkin', async (req, res) => {
  try {
    const { user_id, mood_type, note } = req.body;

    // 检查今天是否已经打卡
    const today = new Date().toISOString().split('T')[0];
    const [existingCheckin] = await pool.execute(
      'SELECT * FROM mood_checkins WHERE user_id = ? AND DATE(checkin_time) = ?',
      [user_id, today]
    );

    if (existingCheckin.length > 0) {
      return res.status(400).json({ message: '今天已经打卡了' });
    }

    // 创建打卡记录
    await pool.execute(
      'INSERT INTO mood_checkins (user_id, mood_type, note) VALUES (?, ?, ?)',
      [user_id, mood_type, note]
    );

    res.status(201).json({ message: '打卡成功' });
  } catch (error) {
    console.error('打卡错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取今日打卡记录
router.get('/today/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const today = new Date().toISOString().split('T')[0];

    const [checkin] = await pool.execute(
      'SELECT * FROM mood_checkins WHERE user_id = ? AND DATE(checkin_time) = ?',
      [user_id, today]
    );

    res.status(200).json(checkin[0] || null);
  } catch (error) {
    console.error('获取今日打卡记录错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取历史打卡记录
router.get('/history/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { year, month } = req.query;

    let query = 'SELECT * FROM mood_checkins WHERE user_id = ?';
    const params = [user_id];

    if (year && month) {
      query += ' AND YEAR(checkin_time) = ? AND MONTH(checkin_time) = ?';
      params.push(year, month);
    }

    query += ' ORDER BY checkin_time DESC';

    const [checkins] = await pool.execute(query, params);

    res.status(200).json(checkins);
  } catch (error) {
    console.error('获取历史打卡记录错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取情绪统计数据
router.get('/statistics/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { year, month } = req.query;

    if (!year || !month) {
      return res.status(400).json({ message: '请提供年份和月份' });
    }

    const [statistics] = await pool.execute(
      'SELECT mood_type, COUNT(*) as count FROM mood_checkins WHERE user_id = ? AND YEAR(checkin_time) = ? AND MONTH(checkin_time) = ? GROUP BY mood_type',
      [user_id, year, month]
    );

    res.status(200).json(statistics);
  } catch (error) {
    console.error('获取情绪统计数据错误:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
