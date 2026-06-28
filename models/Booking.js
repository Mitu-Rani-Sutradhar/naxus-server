const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    itemId: {
      type: String, // তোমার naxusdata এর _id String টাইপে, তাই এখানেও String রাখছি
      required: true,
    },
    itemTitle: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
    },
    customerName: {
      type: String,
      required: true,
    },
    customerEmail: {
      type: String,
      required: true,
    },
    customerPhone: {
      type: String,
    },
    bookingDate: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled"],
      default: "pending",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Booking || mongoose.model("Booking", bookingSchema);