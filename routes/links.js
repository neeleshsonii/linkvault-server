const express = require('express')
const router  = require('express').Router()
const mql     = require('@microlink/mql')
const Link    = require('../models/Link')
const fetch   = require('node-fetch')
const auth    = require('../middleware/auth')

// ── Helpers ───────────────────────────────────────────────────────────────────

const UNSAFE_PATTERNS = [
  /login/i, /signin/i, /sign-in/i, /log-in/i,
  /verify/i, /validate/i, /secure/i, /account/i,
  /password/i, /credential/i, /banking/i, /paypal/i,
  /update.*info/i, /confirm.*detail/i,
]

const checkSafety = (url, title, description) => {
  const combined = `${url} ${title} ${description}`.toLowerCase()
  const sketchyScore = UNSAFE_PATTERNS.filter(p => p.test(combined)).length
  return sketchyScore < 2
}

// ── POST / — save a new link ──────────────────────────────────────────────────
router.post('/', auth, async (req, res) => {
  try {
    const { url, tags = [] } = req.body
    if (!url) return res.status(400).json({ error: 'url is required' })

    let title, description, image, favicon

    try {
      const { data } = await mql(url, {
        screenshot: true,
        meta: true,
        waitForTimeout: 3000,
      })

      title = data.title

      let rawDesc = data.description || ''
      description = rawDesc.replace(/\s+/g, ' ').trim()

      if (description.length < 30) {
        description = `Resource saved from ${new URL(url).hostname}. Visit the link to explore the full content and details of this entry.`
      }

      image   = data.screenshot?.url || data.image?.url
      favicon = data.logo?.url || `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`

    } catch (mqlError) {
      console.log('Microlink blocked, attempting basic scrape fallback...')

      const domain = new URL(url).hostname
      favicon = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`
      image   = null

      try {
        const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
        const html     = await response.text()

        const descMatch  = html.match(/<meta name="description" content="(.*?)"/i)
        description      = descMatch ? descMatch[1] : `Resource saved from ${domain}. Direct preview restricted.`

        const titleMatch = html.match(/<title>(.*?)<\/title>/i)
        title            = titleMatch ? titleMatch[1] : domain

      } catch (fallbackError) {
        title       = new URL(url).hostname
        description = 'Preview restricted by website security.'
      }
    }

    const isSafe = checkSafety(url, title, description)

    const link = await Link.create({
      url,
      tags,
      title:       title || 'Untitled Entry',
      description,
      image,
      favicon,
      isSafe,
      user: req.user.id,
    })

    res.status(201).json(link)

  } catch (err) {
    console.error('Final Route Error:', err.message)
    res.status(500).json({ error: err.message })
  }
})

// ── GET / — return links for the logged-in user only ─────────────────────────
router.get('/', auth, async (req, res) => {
  try {
    const { q, tag } = req.query
    const filter = { user: req.user.id }

    if (tag) filter.tags = tag
    if (q)   filter.$text = { $search: q }

    const links = await Link.find(filter).sort({ isFavorite: -1, createdAt: -1 })
    res.json(links)

  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ── PATCH /:id/visit — increment visit counter ────────────────────────────────
router.patch('/:id/visit', auth, async (req, res) => {
  try {
    const link = await Link.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $inc: { visits: 1 } },
      { new: true }
    )
    if (!link) return res.status(404).json({ error: 'Link not found' })
    res.json(link)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ── PATCH /:id/favorite — toggle isFavorite ───────────────────────────────────
router.patch('/:id/favorite', auth, async (req, res) => {
  try {
    const link = await Link.findOne({ _id: req.params.id, user: req.user.id })
    if (!link) return res.status(404).json({ error: 'Link not found' })
    link.isFavorite = !link.isFavorite
    await link.save()
    res.json(link)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ── PATCH /:id/tags — replace tags array ─────────────────────────────────────
router.patch('/:id/tags', auth, async (req, res) => {
  try {
    const { tags } = req.body
    if (!Array.isArray(tags)) return res.status(400).json({ error: 'tags must be an array' })

    const link = await Link.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { tags },
      { new: true }
    )
    if (!link) return res.status(404).json({ error: 'Link not found' })
    res.json(link)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ── DELETE /:id ───────────────────────────────────────────────────────────────
router.delete('/:id', auth, async (req, res) => {
  try {
    const link = await Link.findOneAndDelete({ _id: req.params.id, user: req.user.id })
    if (!link) return res.status(404).json({ error: 'Link not found' })
    res.json({ success: true, id: req.params.id })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router