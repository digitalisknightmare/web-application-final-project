var express = require('express');
var router = express.Router();
/*
// localhost:3000/users/
router.get('/', function(req, res, next) {
  res.send('respond with a resource');
});
*/
var db = require('../db');
// new stuff
var path = require('path');
// Connect to process.env.DATABASE_URL when your app initializes:
// get only Client class from pg package
const Client = require('pg').Client;

// create an instance from Client
const client = new Client({
  connectionString: process.env.DATABASE_URL
});

// connect to the DATABASE_URL
client.connect();

var passport = require('passport');
var bcrypt = require('bcryptjs');

router.get('/logout', function(req, res, next){
  req.logout(function(err) {
    if (err) {
      console.log("unable to logout:", err);
      return next(err);
    }
  });   //passport provide it
  res.redirect('/'); // Successful. redirect to localhost:3000/
});



function loggedIn(req, res, next) {
  if (req.user) {
    next(); // req.user exists, go to the next function (right after loggedIn)
  } else {
    res.redirect('/users/login'); // user doesn't exists redirect to localhost:3000/users/login
  }
}

router.get('/stats',loggedIn, function(req, res){
  // req.user: passport middleware adds "user" object to HTTP req object
  res.sendFile(path.join(__dirname,'..', 'public','stats.html'));
});

router.get('/statsOut', function(req, res, next) {
  client.query('SELECT username, wins, losses FROM players WHERE id=$1', [req.user.id], function(err, result) {
    if (err) {
      return next(err);
    }
    res.json(result.rows[0]);
  });
});


function notLoggedIn(req, res, next) {
  if (!req.user) {
    next();
  } else {
    res.redirect('/users/stats');
  }
}

// localhost:3000/users/login
router.get('/login', notLoggedIn, function(req, res){
  //success is set true in sign up page
  res.sendFile(path.join(__dirname,'..', 'public','login.html'));
});

// localhost:3000/users/login
// authentication locally (not using passport-google, passport-twitter, passport-github...)
router.post('/login',
  passport.authenticate('local', {
    failureRedirect: '/users/login?message=Incorrect+credentials'
  }),
  function(req, res, next) {
    //let prefer = req.user.prefer;
    //console.log("preferred Name: ", prefer);
    res.redirect('/users/stats');
});


router.get('/register',function(req, res) {

  res.sendFile(path.join(__dirname,'..', 'public','register.html'));
});

function createUser(req, res, next){
  var salt = bcrypt.genSaltSync(10);
  var password = bcrypt.hashSync(req.body.password, salt);

  client.query('INSERT INTO players (username, password) VALUES($1, $2)', [req.body.username, password], function(err, result) {
    if (err) {
      console.log("unable to query INSERT");
      return next(err); // throw error.
    }
    console.log("Account created successfully");
    res.redirect('/users/register?message=Account+Created+Successfully!');
  });
}

router.post('/register', function(req, res, next) {
  if (req.body.password !== req.body.confirmPassword) {
          res.redirect('/users/register?message=Passwords+Do+Not+Match');
      }
  else {
  client.query('SELECT * FROM players WHERE username=$1',[req.body.username], function(err,result){
    if (err) {
      console.log("sql error ");
      next(err); // throw error.
    }
    else if (result.rows.length > 0) {
      console.log("account exists");
      res.redirect('/users/register?message=Username+Is+Taken');
    }
    else {
      console.log("no account with that name");
      createUser(req, res, next);
    }
  }); }
});

// Function for saving wins and losses to the database.
router.post('/game-result', async function (req, res) {
  if (!req.loggedIn()) {
    return res.status(401).json({ error: 'Not logged in' });
  }

  const { result } = req.body;
  let column;
  if (result === 'win') column = 'wins';
  else if (result === 'loss') column = 'losses';
  else return res.status(400).json({ error: 'Invalid result' });

  try {
    await db.query(`UPDATE players SET ${column} = ${column} + 1 WHERE username = $1`, [req.user.username]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

router.get('/player-stats', async function (req, res) {
  if (!req.loggedIn()) {
    return res.status(401).json({ error: 'Not logged in' });
  }
  client.query('SELECT username, wins, losses FROM players WHERE username = $1',[req.body.username], function(err,result) {
    if(err) {
      console.log("sql error");
      next(err);
    }
  });
});

module.exports = router;
