const router = require('express').Router();
const { protect, optionalProtect } = require('../middleware/authMiddleware');
const { getArtisanById, toggleFollow } = require('../controllers/artisanController');

router.post('/:id/follow', protect, toggleFollow);
router.get('/:id', optionalProtect, getArtisanById);

module.exports = router;
