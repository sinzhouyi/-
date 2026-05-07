const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// 获取正音列表
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 10, category } = req.query;
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM pronunciations';
    let queryParams = [];

    if (category) {
      query += ' WHERE category = ?';
      queryParams.push(category);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    queryParams.push(parseInt(limit), parseInt(offset));

    const [rows] = await pool.query(query, queryParams);

    // 获取总数
    let countQuery = 'SELECT COUNT(*) as total FROM pronunciations';
    let countParams = [];
    if (category) {
      countQuery += ' WHERE category = ?';
      countParams.push(category);
    }

    const [countResult] = await pool.query(countQuery, countParams);

    res.json({
      success: true,
      data: rows,
      total: countResult[0].total,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('获取正音列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取正音列表失败'
    });
  }
});

// 获取正音详情
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      'SELECT * FROM pronunciations WHERE id = ?',
      [parseInt(id)]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '正音不存在'
      });
    }

    res.json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error('获取正音详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取正音详情失败'
    });
  }
});

// 点赞正音
router.post('/:id/like', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.body;

    // 检查是否已点赞
    const [existingLike] = await pool.query(
      'SELECT * FROM pronunciation_likes WHERE pronunciation_id = ? AND user_id = ?',
      [parseInt(id), parseInt(user_id)]
    );

    if (existingLike.length > 0) {
      // 取消点赞
      await pool.query(
        'DELETE FROM pronunciation_likes WHERE pronunciation_id = ? AND user_id = ?',
        [parseInt(id), parseInt(user_id)]
      );

      // 更新点赞数
      await pool.query(
        'UPDATE pronunciations SET likes = likes - 1 WHERE id = ?',
        [parseInt(id)]
      );

      res.json({
        success: true,
        message: '取消点赞成功',
        liked: false
      });
    } else {
      // 添加点赞
      await pool.query(
        'INSERT INTO pronunciation_likes (pronunciation_id, user_id) VALUES (?, ?)',
        [parseInt(id), parseInt(user_id)]
      );

      // 更新点赞数
      await pool.query(
        'UPDATE pronunciations SET likes = likes + 1 WHERE id = ?',
        [parseInt(id)]
      );

      res.json({
        success: true,
        message: '点赞成功',
        liked: true
      });
    }
  } catch (error) {
    console.error('点赞失败:', error);
    res.status(500).json({
      success: false,
      message: '点赞失败'
    });
  }
});

// 获取用户点赞的正音列表
router.get('/liked/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const query = `
      SELECT p.id, p.title, p.category, p.description, p.audio_file, p.likes,
             DATE_FORMAT(p.created_at, '%Y-%m-%d %H:%i:%s') as created_at,
             pl.created_at as liked_at
      FROM pronunciation_likes pl
      LEFT JOIN pronunciations p ON pl.pronunciation_id = p.id
      WHERE pl.user_id = ?
      ORDER BY pl.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.query(query, [parseInt(user_id), parseInt(limit), parseInt(offset)]);

    // 获取总数
    const [countResult] = await pool.query(
      'SELECT COUNT(*) as total FROM pronunciation_likes WHERE user_id = ?',
      [parseInt(user_id)]
    );

    res.json({
      success: true,
      data: rows,
      total: countResult[0].total,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('获取用户点赞的正音失败:', error);
    res.status(500).json({
      success: false,
      message: '获取用户点赞的正音失败'
    });
  }
});

// 获取正音点赞状态
router.get('/:id/like/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.query;

    const [rows] = await pool.query(
      'SELECT * FROM pronunciation_likes WHERE pronunciation_id = ? AND user_id = ?',
      [parseInt(id), parseInt(user_id)]
    );

    res.json({
      success: true,
      liked: rows.length > 0
    });
  } catch (error) {
    console.error('获取点赞状态失败:', error);
    res.status(500).json({
      success: false,
      message: '获取点赞状态失败'
    });
  }
});

module.exports = router;