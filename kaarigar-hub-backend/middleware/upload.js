const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (file.fieldname === 'images') {
      cb(null, 'uploads/products/');
    } else if (file.fieldname === 'profile_image') {
      cb(null, 'uploads/profiles/');
    } else {
      cb(null, 'uploads/');
    }
  },
  filename: function (req, file, cb) {
    const originalname = file.originalname.replace(/ /g, '-');
    cb(null, Date.now() + '-' + originalname);
  }
});

const fileFilter = (req, file, cb) => {
  const filetypes = /jpeg|jpg|png|webp/;
  const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = filetypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only image files allowed'));
  }
};

const limits = {
  fileSize: 5 * 1024 * 1024
};

const uploadProductImages = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: limits
}).array('images', 4);

const uploadProfileImage = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: limits
}).single('profile_image');

module.exports = {
  uploadProductImages,
  uploadProfileImage
};
