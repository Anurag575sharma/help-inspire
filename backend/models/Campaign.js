const mongoose = require("mongoose");

const campaignSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  image: { type: String, required: true },
  images: [{ type: String }],
  // Distribution / "seva in action" photos, each with an optional location/caption, shown as a slideshow
  distributionImages: [{ url: { type: String }, caption: { type: String, default: "" } }],
  // Higher priority appears first on the public list; ties broken by newest
  priority: { type: Number, default: 0 },
  targetAmount: { type: Number, required: true },
  collectedAmount: { type: Number, default: 0 },
  hidden: { type: Boolean, default: false },
  shareMessage: { type: String, default: "" },

  // Goal type: "amount" (rupee target) or "quantity" (unit count target, e.g. Gita)
  goalType: { type: String, enum: ["amount", "quantity"], default: "amount" },
  unitLabel: { type: String, default: "" },
  unitPrice: { type: Number, default: 0 },
  targetUnits: { type: Number, default: 0 },
  collectedUnits: { type: Number, default: 0 },
  allowCustomAmount: { type: Boolean, default: true },

  // Per-campaign branding override. Blank fields fall back to the global default brand.
  branding: {
    name: { type: String, default: "" },
    logo: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    address: { type: String, default: "" },
  },

  // Optional per-campaign UPI override. Blank fields fall back to the global UPI settings.
  upi: {
    upiId: { type: String, default: "" },
    qrImage: { type: String, default: "" },
    whatsappNo: { type: String, default: "" },
  },
}, { timestamps: true });

module.exports = mongoose.model("Campaign", campaignSchema);
