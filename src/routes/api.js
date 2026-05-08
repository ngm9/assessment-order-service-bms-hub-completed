const express = require('express');
const { Order, OrderProcessingLog } = require('../models/models');
const { validateCreateOrder } = require('../schemas/schemas');

const router = express.Router();

// List orders - returns orders with DB-side item counting, field projection, regex filtering, and pagination
router.get('/orders', async (req, res, next) => {
  try {
    const status = req.query.status;
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const skip = (page - 1) * limit;

    let query = {};
    if (status) {
      query.status = new RegExp(status, 'i');
    }

    const [totalCount, orders] = await Promise.all([
      Order.countDocuments(query),
      Order.aggregate([
        { $match: query },
        { $sort: { createdAt: 1 } },
        {
          $project: {
            userId: 1,
            status: 1,
            totalAmount: 1,
            createdAt: 1,
            metadata: 1,
            itemCount: { $size: { $ifNull: ['$items', []] } }
          }
        },
        { $skip: skip },
        { $limit: limit }
      ])
    ]);

    const result = orders.map((order) => ({
      id: order._id,
      userId: order.userId,
      status: order.status,
      totalAmount: order.totalAmount,
      itemCount: order.itemCount,
      createdAt: order.createdAt,
      metadata: order.metadata
    }));

    res.json({ data: result, count: totalCount, page, limit });
  } catch (err) {
    next(err);
  }
});

// Fetch a single order with its processing history using indexed log lookup
router.get('/orders/:id', async (req, res, next) => {
  try {
    const id = req.params.id;

    const order = await Order.findById(id).lean();
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const logs = await OrderProcessingLog.find({ orderId: String(order._id) })
      .sort({ createdAt: 1 })
      .lean();

    res.json({
      id: order._id,
      userId: order.userId,
      status: order.status,
      totalAmount: order.totalAmount,
      items: order.items,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      logs
    });
  } catch (err) {
    next(err);
  }
});

// Orders for a specific user - queried directly with pagination and projection
router.get('/users/:userId/orders', async (req, res, next) => {
  try {
    const userId = req.params.userId;
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const skip = (page - 1) * limit;

    const [totalCount, userOrders] = await Promise.all([
      Order.countDocuments({ userId }),
      Order.find({ userId })
        .select('userId status totalAmount createdAt metadata')
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(limit)
        .lean()
    ]);

    res.json({ data: userOrders, count: totalCount, page, limit });
  } catch (err) {
    next(err);
  }
});

// Simple order creation endpoint with validation
router.post('/orders', async (req, res, next) => {
  try {
    const { error, value } = validateCreateOrder(req.body);
    if (error) {
      return res.status(400).json({ error: error.details.map((d) => d.message).join(', ') });
    }

    const newOrder = await Order.create(value);
    res.status(201).json({ id: newOrder._id });
  } catch (err) {
    next(err);
  }
});

// Summary endpoint uses DB aggregation for pending order metrics
router.get('/orders/pending/summary', async (req, res, next) => {
  try {
    const [summaryData] = await Order.aggregate([
      { $match: { status: 'PENDING' } },
      {
        $group: {
          _id: '$userId',
          count: { $sum: 1 },
          totalAmount: { $sum: { $ifNull: ['$totalAmount', 0] } }
        }
      },
      {
        $group: {
          _id: null,
          count: { $sum: '$count' },
          totalAmount: { $sum: '$totalAmount' },
          byUser: {
            $push: {
              k: '$_id',
              v: { count: '$count', totalAmount: '$totalAmount' }
            }
          }
        }
      },
      {
        $project: {
          _id: 0,
          count: 1,
          totalAmount: 1,
          byUser: {
            $cond: [
              { $gt: [{ $size: '$byUser' }, 0] },
              { $arrayToObject: '$byUser' },
              {}
            ]
          }
        }
      }
    ]);

    res.json(summaryData || { count: 0, totalAmount: 0, byUser: {} });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
