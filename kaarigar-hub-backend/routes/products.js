const express = require('express');
const router = express.Router();
const { protect, isArtisan, isBuyer } = require('../middleware/authMiddleware');
const { uploadProductImages } = require('../middleware/upload');
const {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  updateProductStatus,
  getArtisanProducts,
  toggleWishlist,
  getWishlist,
  addReview
} = require('../controllers/productController');

// Priority routes must come before parameter routes (`/:id`)
router.get('/artisan/my-products', protect, isArtisan, getArtisanProducts);
router.get('/wishlist/my-list', protect, getWishlist);

router.get('/', getAllProducts);
router.get('/:id', getProductById);
router.post('/', protect, isArtisan, uploadProductImages, createProduct);
router.put('/:id', protect, isArtisan, uploadProductImages, updateProduct);
router.delete('/:id', protect, isArtisan, deleteProduct);
router.patch('/:id/status', protect, isArtisan, updateProductStatus);

router.post('/:id/wishlist', protect, toggleWishlist);
router.post('/:id/reviews', protect, isBuyer, addReview);

module.exports = router;
