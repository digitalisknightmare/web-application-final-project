var express = require('express');
var path = require('path');
var router = express.Router();

/* GET home page. */
router.get('/', function(req, res, next) {
  res.render('index', { title: 'Express' });
});

router.get('/checkers', function(req, res, next) {
  // forces player to login before starting match
  if (!req.user) {
    req.session.redirectTo = '/checkers';
    return res.redirect('/users/login');
  }
  res.sendFile(path.join(__dirname, '..', 'public', 'checkers.html'));
});

module.exports = router;
