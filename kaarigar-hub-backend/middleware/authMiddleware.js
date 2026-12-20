const jwt = require('jsonwebtoken');

const protect = (req, res, next) => {
  let token;
  
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ error: "No token, access denied" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Token is not valid" });
  }
};

const optionalProtect = (req, res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return next();
  }

  try {
    req.user = jwt.verify(authorization.split(' ')[1], process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: "Token is not valid" });
  }
};

const isArtisan = (req, res, next) => {
  if (req.user && req.user.role === 'artisan') {
    next();
  } else {
    return res.status(403).json({ error: "Artisan access required" });
  }
};

const isBuyer = (req, res, next) => {
  if (req.user && req.user.role === 'buyer') {
    next();
  } else {
    return res.status(403).json({ error: "Buyer access required" });
  }
};

module.exports = {
  protect,
  optionalProtect,
  isArtisan,
  isBuyer
};
