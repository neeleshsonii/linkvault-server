require('dotenv').config()

const express   = require('express')
const cors      = require('cors')
const mongoose  = require('mongoose')
const admin     = require('firebase-admin')

// 1. Initialize Firebase Admin BEFORE routes
try {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  })
  console.log('Firebase Admin initialized')
} catch (err) {
  console.error('Firebase Admin Error:', err.message)
  console.error('Make sure serviceAccountKey.json exists in your server root folder')
}

const app  = express()
const PORT = process.env.PORT || 5000

// 2. Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}))
app.use(express.json())

// 3. Routes
const authRouter  = require('./routes/auth')
const linksRouter = require('./routes/links')

app.use('/api/auth',  authRouter)
app.use('/api/links', linksRouter)
app.get('/health', (_, res) => res.json({ status: 'ok' }))

// 4. MongoDB connection
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('MongoDB connected')
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`))
  })
  .catch(err => {
    console.error('MongoDB connection error:', err.message)
    process.exit(1)
  })

// Export admin so routes/auth.js can use it
module.exports = { admin }