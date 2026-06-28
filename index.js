require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const Booking = require("./models/Booking");
const cors = require("cors");

const app = express();

// ─── Middleware ───────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── MongoDB Connection (cached for serverless) ────────────────
// On Vercel, each request can hit a fresh function instance, so we
// cache the connection promise to avoid reconnecting (and exhausting
// MongoDB Atlas connection limits) on every invocation.
let cached = global._mongooseConn;
if (!cached) {
  cached = global._mongooseConn = { conn: null, promise: null };
}

async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.MONGO_URI, {
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
        bufferCommands: false,
      })
      .then((mongooseInstance) => {
        console.log("✅ MongoDB connected");
        return mongooseInstance;
      })
      .catch((err) => {
        console.error("❌ MongoDB connection error:", err.message);
        console.error("💡 Fix: Go to MongoDB Atlas → Network Access → Add 0.0.0.0/0 (allow all IPs)");
        cached.promise = null; // allow retry on next request
        throw err;
      });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

// Make sure every request waits for a DB connection before hitting routes
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    res.status(500).json({ error: "Database connection failed" });
  }
});

// ─── Example Model ───────────────────────────────────────────
const userSchema = new mongoose.Schema(
  {
    name:  { type: String, required: true },
    email: { type: String, required: true, unique: true },
  },
  { timestamps: true }
);
const User = mongoose.models.User || mongoose.model("User", userSchema);

// ─── NaxusData Model ───────────────────────────────────────────
// strict: false so it reads whatever fields already exist in your
// "naxusdata" collection, even if you add more fields later.
const naxusDataSchema = new mongoose.Schema(
  {},
  {
    strict: false,
    timestamps: true,
    collection: "naxusdata", // force it to use your existing collection name
  }
);
const NaxusData = mongoose.models.NaxusData || mongoose.model("NaxusData", naxusDataSchema);

// ─── Routes ──────────────────────────────────────────────────
app.use("/api/tools", require("./routes/tools"));

// Health check
app.get("/", (req, res) => {
  res.json({ message: "Server is running 🚀" });
});

// GET all users
app.get("/api/users", async (req, res) => {
  try {
    const users = await User.find();
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create user
app.post("/api/users", async (req, res) => {
  try {
    const { name, email } = req.body;
    const user = await User.create({ name, email });
    res.status(201).json(user);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET single user by id
app.get("/api/users/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update user
app.put("/api/users/:id", async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE user
app.delete("/api/users/:id", async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ message: "User deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET all naxusdata (supports ?page=1&limit=20)
app.get("/api/naxusdata", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const page = parseInt(req.query.page) || 1;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      NaxusData.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
      NaxusData.countDocuments(),
    ]);

    res.json({
      success: true,
      total,
      page,
      limit,
      count: data.length,
      data,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET single naxusdata item by id
app.get("/api/naxusdata/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const collection = mongoose.connection.db.collection("naxusdata");
    const item = await collection.findOne({ _id: id });

    if (!item) {
      return res.status(404).json({ success: false, error: "Item not found" });
    }

    res.json({ success: true, data: item });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST create a new booking
app.post("/api/bookings", async (req, res) => {
  try {
    const { itemId, itemTitle, price, customerName, customerEmail, customerPhone } = req.body;

    if (!itemId || !itemTitle || !price || !customerName || !customerEmail) {
      return res.status(400).json({
        success: false,
        error: "itemId, itemTitle, price, customerName, and customerEmail are required",
      });
    }

    const booking = await Booking.create({
      itemId,
      itemTitle,
      price,
      customerName,
      customerEmail,
      customerPhone,
    });

    res.status(201).json({ success: true, data: booking });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET all bookings (supports ?page=1&limit=20)
app.get("/api/bookings", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const page = parseInt(req.query.page) || 1;
    const skip = (page - 1) * limit;

    const [bookings, total] = await Promise.all([
      Booking.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
      Booking.countDocuments(),
    ]);

    res.json({
      success: true,
      total,
      page,
      limit,
      count: bookings.length,
      data: bookings,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET single booking by id
app.get("/api/bookings/:id", async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, error: "Booking not found" });
    }
    res.json({ success: true, data: booking });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT update booking status (e.g. confirm/cancel)
app.put("/api/bookings/:id", async (req, res) => {
  try {
    const booking = await Booking.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!booking) {
      return res.status(404).json({ success: false, error: "Booking not found" });
    }
    res.json({ success: true, data: booking });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// DELETE booking
app.delete("/api/bookings/:id", async (req, res) => {
  try {
    const booking = await Booking.findByIdAndDelete(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, error: "Booking not found" });
    }
    res.json({ success: true, message: "Booking deleted successfully" });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── 404 Handler ─────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// ─── Global Error Handler ─────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Something went wrong!" });
});

// ─── Start Server ─────────────────────────────────────────────
// Only call app.listen() when running locally (e.g. `node server.js`).
// On Vercel, the platform itself invokes the exported app as a
// serverless function — calling listen() there would do nothing useful.
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;