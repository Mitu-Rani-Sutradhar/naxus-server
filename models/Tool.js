const mongoose = require("mongoose");

const toolSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    shortDescription: { type: String, required: true },
    description: { type: String, required: true },
    category: {
      type: String,
      required: true,
      enum: [
        "Productivity",
        "Image AI",
        "Code AI",
        "Writing AI",
        "Video AI",
        "Audio AI",
        "Data AI",
        "Other",
      ],
    },
    price: { type: Number, required: true },
    pricingType: {
      type: String,
      enum: ["Free", "Freemium", "Paid"],
      default: "Paid",
    },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    location: { type: String, default: "Global" },
    images: [{ type: String }],
    tags: [{ type: String }],
    specifications: [
      {
        label: { type: String },
        value: { type: String },
      },
    ],
    reviews: [
      {
        author: String,
        avatar: String,
        rating: Number,
        comment: String,
        date: { type: Date, default: Date.now },
      },
    ],
    featured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Tool", toolSchema);
