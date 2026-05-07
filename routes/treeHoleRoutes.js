const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// 获取树洞列表
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 10, user_id } = req.query;
    const offset = (page - 1) * limit;

    let query, params;
    
    if (user_id) {
      query = `
        SELECT th.id, th.content, th.is_anonymous, th.likes, th.user_id,
               DATE_FORMAT(th.created_at, '%Y-%m-%d %H:%i:%s') as created_at,
               u.username,
               CASE WHEN thl.id IS NOT NULL THEN 1 ELSE 0 END as is_liked
        FROM tree_holes th
        LEFT JOIN users u ON th.user_id = u.id
        LEFT JOIN tree_hole_likes thl ON th.id = thl.tree_hole_id AND thl.user_id = ?
        ORDER BY th.created_at DESC
        LIMIT ? OFFSET ?
      `;
      params = [parseInt(user_id), parseInt(limit), parseInt(offset)];
    } else {
      query = `
        SELECT th.id, th.content, th.is_anonymous, th.likes, th.user_id,
               DATE_FORMAT(th.created_at, '%Y-%m-%d %H:%i:%s') as created_at,
               u.username,
               0 as is_liked
        FROM tree_holes th
        LEFT JOIN users u ON th.user_id = u.id
        ORDER BY th.created_at DESC
        LIMIT ? OFFSET ?
      `;
      params = [parseInt(limit), parseInt(offset)];
    }

    const [rows] = await pool.query(query, params);

    // 获取总数
    const [countResult] = await pool.query('SELECT COUNT(*) as total FROM tree_holes');

    res.json({
      success: true,
      data: rows,
      total: countResult[0].total,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('获取树洞列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取树洞列表失败'
    });
  }
});

// 发布树洞
router.post('/', async (req, res) => {
  try {
    const { user_id, content, is_anonymous = true } = req.body;

    if (!user_id || !content) {
      return res.status(400).json({
        success: false,
        message: '用户ID和内容不能为空'
      });
    }

    const [result] = await pool.query(
      'INSERT INTO tree_holes (user_id, content, is_anonymous) VALUES (?, ?, ?)',
      [user_id, content, is_anonymous]
    );

    res.json({
      success: true,
      message: '发布成功',
      data: {
        id: result.insertId,
        user_id,
        content,
        is_anonymous,
        likes: 0,
        created_at: new Date()
      }
    });
  } catch (error) {
    console.error('发布树洞失败:', error);
    res.status(500).json({
      success: false,
      message: '发布树洞失败'
    });
  }
});

// 点赞树洞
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
      'SELECT * FROM tree_hole_likes WHERE tree_hole_id = ? AND user_id = ?',
      [id, user_id]
    );

    if (existingLike.length > 0) {
      // 取消点赞
      await pool.query(
        'DELETE FROM tree_hole_likes WHERE tree_hole_id = ? AND user_id = ?',
        [id, user_id]
      );
      await pool.query(
        'UPDATE tree_holes SET likes = likes - 1 WHERE id = ?',
        [id]
      );

      res.json({
        success: true,
        message: '取消点赞成功',
        liked: false
      });
    } else {
      // 添加点赞
      await pool.query(
        'INSERT INTO tree_hole_likes (tree_hole_id, user_id) VALUES (?, ?)',
        [id, user_id]
      );
      await pool.query(
        'UPDATE tree_holes SET likes = likes + 1 WHERE id = ?',
        [id]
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

// 检查用户是否已点赞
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
      'SELECT * FROM tree_hole_likes WHERE tree_hole_id = ? AND user_id = ?',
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

// 删除树洞（只能删除自己的）
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.body;

    if (!user_id) {
      return res.status(400).json({
        success: false,
        message: '用户ID不能为空'
      });
    }

    // 检查是否是树洞的作者
    const [treeHole] = await pool.query(
      'SELECT * FROM tree_holes WHERE id = ? AND user_id = ?',
      [id, user_id]
    );

    if (treeHole.length === 0) {
      return res.status(403).json({
        success: false,
        message: '无权删除此树洞'
      });
    }

    await pool.query('DELETE FROM tree_holes WHERE id = ?', [id]);

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    console.error('删除树洞失败:', error);
    res.status(500).json({
      success: false,
      message: '删除树洞失败'
    });
  }
});

// 获取用户点赞的树洞列表
router.get('/liked/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const query = `
      SELECT th.id, th.content, th.is_anonymous, th.likes, th.user_id,
             DATE_FORMAT(th.created_at, '%Y-%m-%d %H:%i:%s') as created_at,
             u.username,
             DATE_FORMAT(thl.created_at, '%Y-%m-%d %H:%i:%s') as liked_at
      FROM tree_hole_likes thl
      LEFT JOIN tree_holes th ON thl.tree_hole_id = th.id
      LEFT JOIN users u ON th.user_id = u.id
      WHERE thl.user_id = ?
      ORDER BY thl.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.query(query, [parseInt(user_id), parseInt(limit), parseInt(offset)]);

    // 获取总数
    const [countResult] = await pool.query(
      'SELECT COUNT(*) as total FROM tree_hole_likes WHERE user_id = ?',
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
    console.error('获取用户点赞的树洞失败:', error);
    res.status(500).json({
      success: false,
      message: '获取用户点赞的树洞失败'
    });
  }
});

module.exports = router;