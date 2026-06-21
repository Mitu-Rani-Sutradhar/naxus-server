const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Tool = require("../models/Tool");

// ── helper: check DB is actually ready ────────────────────────
function dbReady(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      error: "Database not connected",
      hint: "MongoDB Atlas may be blocking this IP. Go to Atlas → Network Access → Add 0.0.0.0/0",
    });
    return false;
  }
  return true;
}

// GET /api/tools/featured  — must be before /:slug
router.get("/featured", async (req, res) => {
  if (!dbReady(res)) return;
  try {
    // If no featured, return first 4 tools
    let tools = await Tool.find({ featured: true }).limit(4).lean();
    if (tools.length === 0) {
      tools = await Tool.find().limit(4).lean();
    }
    res.json(tools);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/tools — list with filtering, sorting, pagination
router.get("/", async (req, res) => {
  if (!dbReady(res)) return;
  try {
    const {
      search,
      category,
      minPrice,
      maxPrice,
      minRating,
      pricingType,
      sort,
      page = 1,
      limit = 8,
    } = req.query;

    const filter = {};

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      filter.$or = [{ title: regex }, { shortDescription: regex }];
    }

    if (category) filter.category = category;
    if (pricingType) filter.pricingType = pricingType;

    if (minPrice !== undefined && minPrice !== "" || maxPrice !== undefined && maxPrice !== "") {
      filter.price = {};
      if (minPrice && minPrice !== "") filter.price.$gte = Number(minPrice);
      if (maxPrice && maxPrice !== "") filter.price.$lte = Number(maxPrice);
    }

    if (minRating && minRating !== "") {
      filter.rating = { $gte: Number(minRating) };
    }

    let sortOption = {};
    switch (sort) {
      case "oldest":      sortOption = { createdAt: 1 };  break;
      case "price_asc":  sortOption = { price: 1 };       break;
      case "price_desc": sortOption = { price: -1 };      break;
      case "rating":     sortOption = { rating: -1 };     break;
      default:           sortOption = { createdAt: -1 };  break;
    }

    const pageNum  = Math.max(1, parseInt(page,  10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip     = (pageNum - 1) * limitNum;

    const [tools, total] = await Promise.all([
      Tool.find(filter).sort(sortOption).skip(skip).limit(limitNum).lean(),
      Tool.countDocuments(filter),
    ]);

    res.json({ tools, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/tools/:slug
router.get("/:slug", async (req, res) => {
  if (!dbReady(res)) return;
  try {
    const tool = await Tool.findOne({ slug: req.params.slug }).lean();
    if (!tool) return res.status(404).json({ error: "Tool not found" });
    res.json(tool);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tools — create
router.post("/", async (req, res) => {
  if (!dbReady(res)) return;
  try {
    const tool = await Tool.create(req.body);
    res.status(201).json(tool);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/tools/:id
router.delete("/:id", async (req, res) => {
  if (!dbReady(res)) return;
  try {
    const tool = await Tool.findByIdAndDelete(req.params.id);
    if (!tool) return res.status(404).json({ error: "Tool not found" });
    res.json({ message: "Tool deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/tools/:id
router.put("/:id", async (req, res) => {
  if (!dbReady(res)) return;
  try {
    const tool = await Tool.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!tool) return res.status(404).json({ error: "Tool not found" });
    res.json(tool);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
