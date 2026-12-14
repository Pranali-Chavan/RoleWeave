const express = require('express')
const {
  getLiveness,
  getReadiness,
  getIntelligenceHealth,
} = require('../controllers/health.controller')

const router = express.Router()

router.get('/', getLiveness)
router.get('/ready', getReadiness)
router.get('/intelligence', getIntelligenceHealth)

module.exports = router
