const express = require('express');
const router = express.Router();
const { protect, isArtisan, isBuyer } = require('../middleware/authMiddleware');
const {
  placeOrder,
  getBuyerOrders,
  getOrderById,
  updateOrderStatus,
  getArtisanOrders,
  cancelOrder,
  getDashboardStats
} = require('../controllers/orderController');

router.post('/', protect, isBuyer, placeOrder);

router.get('/my-orders', protect, isBuyer, getBuyerOrders);
router.get('/artisan-orders', protect, isArtisan, getArtisanOrders);
router.get('/dashboard-stats', protect, isArtisan, getDashboardStats);

router.get('/:id', protect, getOrderById);
router.patch('/:id/status', protect, isArtisan, updateOrderStatus);
router.delete('/:id/cancel', protect, isBuyer, cancelOrder);

module.exports = router;
