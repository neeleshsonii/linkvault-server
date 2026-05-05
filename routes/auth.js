const express = require('express')
const router  = express.Router()
const jwt     = require('jsonwebtoken')
const User    = require('../models/User')
const admin   = require('firebase-admin')

const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' })

router.post('/google-login', async (req, res) => {
  try {
    const { token } = req.body
    if (!token) return res.status(400).json({ error: 'Firebase token required' })

    // 1. Verify the Google token
    const decoded = await admin.auth().verifyIdToken(token)
    const { uid, email, name, picture } = decoded

    let user = await User.findOne({ firebaseUid: uid })

    // 2. Create user with a STRICT matching schema field ('username')
    if (!user) {
      const baseName = name ? name.replace(/\s+/g, '').toLowerCase() : email.split('@')[0]
      const uniqueUsername = `${baseName}${Math.floor(1000 + Math.random() * 9000)}`

      user = await User.create({
        firebaseUid: uid,
        email: email,
        username: uniqueUsername // This fixes the 'null' crash!
      })
    }

    // 3. Generate your app's session token
    const appToken = signToken(user._id)
    
    // 4. Send back the token AND the display details for the navbar
    res.json({ 
      token: appToken, 
      user: { 
        _id: user._id,
        username: user.username,
        email: user.email,
        name: name || user.username, // Sends the real name to frontend
        photo: picture || null
      } 
    })

  } catch (err) {
    console.error('Google login error:', err.message)
    res.status(401).json({ error: 'Google authentication failed' })
  }
})

router.get('/me', require('../middleware/auth'), (req, res) => {
  res.json({ user: req.user })
})

module.exports = router