const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();
const User = require('../model/User');
const { updateRanks } = require('../utils/rank');


router.use((req, res, next) => {
  const token = req.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, {algorithms: ['HS256']});
    const username = decoded?.UserInfo?.username;
    if (typeof username !== 'string' || !username.trim()) {
      return res.sendStatus(401);
    }
    req.profileUsername = String(decoded.UserInfo.username).trim();
    next();
  } catch {
    res.sendStatus(401);
  }
});

router.get('/', async (req, res) => {
    await updateRanks(req.profileUsername);
    const user = await User.findOne({username: req.profileUsername});
    if (!user){
        return res.status(404).json({message: "User not found!"});
    }

    res.json({

        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        role: user.role,
        rank: user.rank ?? 0,
        darkMode: user.darkMode ?? false,
    
    });
    
});

router.patch('/settings', async (req, res) => {
  const darkMode = req.body?.darkMode;
  if (typeof darkMode !== 'boolean') {
    return res.status(400).json({ message: 'Dark Mode must be true or false.' });
  }

  const user = await User.findOneAndUpdate(
    { username: req.profileUsername },
    { $set: { darkMode } },
    { new: true, sanitizeFilter: true }
  );
  if (!user) {
    return res.status(404).json({ message: 'User not found!' });
  }
  res.json({ darkMode: user.darkMode });
});

router.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  
  res.status(500).json({ message: req.method === 'PATCH'
    ? 'Unable to save settings. Please try again.'
    : 'Unable to load profile. Please try again.' });
});

module.exports = router;