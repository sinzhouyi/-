const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// 获取文章列表
router.get('/', async (req, res) => {
  try {
    const { category, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT id, title, author, category, cover_image, views, 
             DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') as created_at,
             SUBSTRING(content, 1, 200) as summary
      FROM articles
    `;
    const params = [];

    if (category) {
      query += ' WHERE category = ?';
      params.push(category);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const [rows] = await pool.query(query, params);

    // 获取总数
    let countQuery = 'SELECT COUNT(*) as total FROM articles';
    if (category) {
      countQuery += ' WHERE category = ?';
    }
    const [countResult] = await pool.query(countQuery, category ? [category] : []);

    res.json({
      success: true,
      data: rows,
      total: countResult[0].total,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('获取文章列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取文章列表失败'
    });
  }
});

// 获取文章详情
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      `SELECT id, title, content, author, category, cover_image, views,
              DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') as created_at,
              DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s') as updated_at
       FROM articles WHERE id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '文章不存在'
      });
    }

    // 增加浏览量
    await pool.query('UPDATE articles SET views = views + 1 WHERE id = ?', [id]);

    res.json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error('获取文章详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取文章详情失败'
    });
  }
});

// 获取文章分类
router.get('/categories/list', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT DISTINCT category FROM articles ORDER BY category'
    );

    res.json({
      success: true,
      data: rows.map(row => row.category)
    });
  } catch (error) {
    console.error('获取文章分类失败:', error);
    res.status(500).json({
      success: false,
      message: '获取文章分类失败'
    });
  }
});

// 搜索文章
router.get('/search/query', async (req, res) => {
  try {
    const { keyword, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    if (!keyword) {
      return res.status(400).json({
        success: false,
        message: '请提供搜索关键词'
      });
    }

    const query = `
      SELECT id, title, author, category, cover_image, views,
             DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') as created_at,
             SUBSTRING(content, 1, 200) as summary
      FROM articles
      WHERE title LIKE ? OR content LIKE ?
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `;
    const searchPattern = `%${keyword}%`;

    const [rows] = await pool.query(query, [searchPattern, searchPattern, parseInt(limit), parseInt(offset)]);

    // 获取总数
    const [countResult] = await pool.query(
      'SELECT COUNT(*) as total FROM articles WHERE title LIKE ? OR content LIKE ?',
      [searchPattern, searchPattern]
    );

    res.json({
      success: true,
      data: rows,
      total: countResult[0].total,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('搜索文章失败:', error);
    res.status(500).json({
      success: false,
      message: '搜索文章失败'
    });
  }
});

// 点赞文章
router.post('/:id/like', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.body;

    if (!user_id) {
      return res.status(400).json({
        success: false,
        message: '用户ID不能为空'
      });
    }

    // 检查是否已经点赞
    const [existingLike] = await pool.query(
      'SELECT * FROM article_likes WHERE article_id = ? AND user_id = ?',
      [id, user_id]
    );

    if (existingLike.length > 0) {
      // 取消点赞
      await pool.query(
        'DELETE FROM article_likes WHERE article_id = ? AND user_id = ?',
        [id, user_id]
      );

      res.json({
        success: true,
        message: '取消点赞成功',
        liked: false
      });
    } else {
      // 添加点赞
      await pool.query(
        'INSERT INTO article_likes (article_id, user_id) VALUES (?, ?)',
        [id, user_id]
      );

      res.json({
        success: true,
        message: '点赞成功',
        liked: true
      });
    }
  } catch (error) {
    console.error('点赞文章失败:', error);
    res.status(500).json({
      success: false,
      message: '点赞文章失败'
    });
  }
});

// 获取文章点赞数
router.get('/:id/likes/count', async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await pool.query(
      'SELECT COUNT(*) as count FROM article_likes WHERE article_id = ?',
      [id]
    );

    res.json({
      success: true,
      count: result[0].count
    });
  } catch (error) {
    console.error('获取文章点赞数失败:', error);
    res.status(500).json({
      success: false,
      message: '获取文章点赞数失败'
    });
  }
});

// 检查用户是否已点赞文章
router.get('/:id/like/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.query;

    if (!user_id) {
      return res.status(400).json({
        success: false,
        message: '用户ID不能为空'
      });
    }

    const [existingLike] = await pool.query(
      'SELECT * FROM article_likes WHERE article_id = ? AND user_id = ?',
      [id, user_id]
    );

    res.json({
      success: true,
      liked: existingLike.length > 0
    });
  } catch (error) {
    console.error('检查点赞状态失败:', error);
    res.status(500).json({
      success: false,
      message: '检查点赞状态失败'
    });
  }
});

// 获取用户点赞的文章列表
router.get('/liked/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const query = `
      SELECT a.id, a.title, a.author, a.category, a.cover_image, a.views,
             DATE_FORMAT(a.created_at, '%Y-%m-%d %H:%i:%s') as created_at,
             SUBSTRING(a.content, 1, 200) as summary,
             DATE_FORMAT(al.created_at, '%Y-%m-%d %H:%i:%s') as liked_at
      FROM article_likes al
      LEFT JOIN articles a ON al.article_id = a.id
      WHERE al.user_id = ?
      ORDER BY al.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.query(query, [parseInt(user_id), parseInt(limit), parseInt(offset)]);

    // 获取总数
    const [countResult] = await pool.query(
      'SELECT COUNT(*) as total FROM article_likes WHERE user_id = ?',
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
    console.error('获取用户点赞的文章失败:', error);
    res.status(500).json({
      success: false,
      message: '获取用户点赞的文章失败'
    });
  }
});

module.exports = router;