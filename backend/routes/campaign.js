const express = require("express");
const router = express.Router();
const Campaign = require("../models/Campaign");
const Donation = require("../models/Donation");
const Settings = require("../models/Settings");
const { upload, uploadToCloudinary, deleteFromCloudinary, deleteManyFromCloudinary } = require("../utils/cloudinary");
const { sanitizeBranding, getDefaultBrand, getPlatformBrand, resolveBrand } = require("../utils/brand");

// Normalize distribution images into [{ url, caption }]; tolerant of legacy string entries
function sanitizeDist(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((d) => (typeof d === "string"
      ? { url: d, caption: "" }
      : { url: String(d?.url || ""), caption: typeof d?.caption === "string" ? d.caption.slice(0, 200) : "" }))
    .filter((d) => d.url);
}
const distUrls = (arr) => (arr || []).map((d) => (typeof d === "string" ? d : d?.url)).filter(Boolean);

// Normalize per-campaign UPI override; blank fields fall back to global settings at display time
function sanitizeUpi(u) {
  u = u || {};
  const pick = (v) => (typeof v === "string" ? v.trim() : "");
  return { upiId: pick(u.upiId), qrImage: pick(u.qrImage), whatsappNo: pick(u.whatsappNo) };
}

// Get all visible campaigns (public) with donor counts
router.get("/campaigns", async (req, res) => {
  try {
    const campaigns = await Campaign.find({ hidden: { $ne: true } }).sort({ priority: -1, createdAt: -1 }).lean();

    // Get donor counts for each campaign
    const donorCounts = await Donation.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: "$campaignId", donorCount: { $sum: 1 } } },
    ]);
    const countMap = {};
    donorCounts.forEach((d) => { countMap[d._id.toString()] = d.donorCount; });

    const result = campaigns.map((c) => ({ ...c, donorCount: countMap[c._id.toString()] || 0 }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Get ALL campaigns including hidden (admin — requires password in header)
router.get("/admin/campaigns", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const campaigns = await Campaign.find().sort({ priority: -1, createdAt: -1 });
    res.json(campaigns);
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Get campaign by ID
router.get("/campaign/:id", async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });
    res.json(campaign);
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Create a new campaign (admin only)
router.post("/campaign", async (req, res) => {
  try {
    const { title, description, image, images, adminPassword } = req.body;

    if (adminPassword !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Wrong admin password." });
    }

    const goalType = req.body.goalType === "quantity" ? "quantity" : "amount";
    // New campaigns automatically go to the top (highest priority + 1)
    const top = await Campaign.findOne().sort({ priority: -1 }).select("priority").lean();
    const doc = {
      title, description, image, images: images || [],
      distributionImages: sanitizeDist(req.body.distributionImages),
      priority: (top?.priority || 0) + 1,
      shareMessage: req.body.shareMessage || "",
      goalType,
      allowCustomAmount: req.body.allowCustomAmount !== false,
      allowAnonymous: req.body.allowAnonymous === true,
      branding: sanitizeBranding(req.body.branding),
      upi: sanitizeUpi(req.body.upi),
      presets: Array.isArray(req.body.presets) ? req.body.presets.map(Number).filter((n) => n > 0) : [],
    };

    if (goalType === "quantity") {
      const unitPrice = Number(req.body.unitPrice) || 0;
      const targetUnits = Number(req.body.targetUnits) || 0;
      if (!req.body.unitLabel || unitPrice < 1 || targetUnits < 1) {
        return res.status(400).json({ error: "Unit label, price per unit, and target count are required for quantity campaigns." });
      }
      doc.unitLabel = String(req.body.unitLabel).trim();
      doc.unitPrice = unitPrice;
      doc.targetUnits = targetUnits;
      doc.targetAmount = unitPrice * targetUnits;
    } else {
      doc.targetAmount = Number(req.body.targetAmount);
    }

    const campaign = await Campaign.create(doc);
    res.json(campaign);
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Toggle campaign visibility (admin only)
router.patch("/campaign/:id/toggle-hide", async (req, res) => {
  try {
    const { adminPassword } = req.body;
    if (adminPassword !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Wrong admin password." });
    }

    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });

    campaign.hidden = !campaign.hidden;
    await campaign.save();
    res.json(campaign);
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Delete campaign (admin only)
router.delete("/campaign/:id", async (req, res) => {
  try {
    const { adminPassword } = req.body;
    if (adminPassword !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Wrong admin password." });
    }

    const campaign = await Campaign.findByIdAndDelete(req.params.id);
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });

    deleteManyFromCloudinary([campaign.image, ...(campaign.images || []), ...distUrls(campaign.distributionImages), campaign.branding?.logo, campaign.upi?.qrImage]);
    res.json({ message: "Campaign deleted." });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Edit campaign (admin only)
router.put("/campaign/:id", async (req, res) => {
  try {
    const { adminPassword, title, description, image, images, targetAmount } = req.body;
    if (adminPassword !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Wrong admin password." });
    }

    const updates = {};
    if (title) updates.title = title;
    if (description) updates.description = description;
    if (image) updates.image = image;
    if (images) updates.images = images;
    if (req.body.distributionImages !== undefined) updates.distributionImages = sanitizeDist(req.body.distributionImages);
    if (req.body.priority !== undefined) updates.priority = Number(req.body.priority) || 0;
    if (req.body.shareMessage !== undefined) updates.shareMessage = req.body.shareMessage;
    if (req.body.branding !== undefined) updates.branding = sanitizeBranding(req.body.branding);
    if (req.body.upi !== undefined) updates.upi = sanitizeUpi(req.body.upi);
    if (req.body.presets !== undefined) updates.presets = Array.isArray(req.body.presets) ? req.body.presets.map(Number).filter((n) => n > 0) : [];
    if (req.body.allowCustomAmount !== undefined) updates.allowCustomAmount = req.body.allowCustomAmount !== false;
    if (req.body.allowAnonymous !== undefined) updates.allowAnonymous = req.body.allowAnonymous === true;

    if (req.body.goalType === "quantity") {
      const unitPrice = Number(req.body.unitPrice) || 0;
      const targetUnits = Number(req.body.targetUnits) || 0;
      updates.goalType = "quantity";
      updates.unitLabel = (req.body.unitLabel || "").trim();
      updates.unitPrice = unitPrice;
      updates.targetUnits = targetUnits;
      updates.targetAmount = unitPrice * targetUnits;
    } else if (req.body.goalType === "amount") {
      updates.goalType = "amount";
      if (targetAmount) updates.targetAmount = Number(targetAmount);
    } else if (targetAmount) {
      updates.targetAmount = Number(targetAmount);
    }

    const old = await Campaign.findById(req.params.id);
    if (!old) return res.status(404).json({ error: "Campaign not found" });

    const campaign = await Campaign.findByIdAndUpdate(req.params.id, updates, { new: true });

    // Clean up any of our images that were removed or replaced by this edit
    const newImages = campaign.images || [];
    const removed = (old.images || []).filter((u) => !newImages.includes(u));
    if (old.image && old.image !== campaign.image && !newImages.includes(old.image)) removed.push(old.image);
    const oldLogo = old.branding?.logo;
    const newLogo = campaign.branding?.logo;
    if (oldLogo && oldLogo !== newLogo) removed.push(oldLogo);
    // Distribution images removed by this edit
    const newDistUrls = distUrls(campaign.distributionImages);
    distUrls(old.distributionImages).forEach((u) => { if (!newDistUrls.includes(u)) removed.push(u); });
    // Campaign QR image replaced/removed by this edit
    const oldQr = old.upi?.qrImage, newQr = campaign.upi?.qrImage;
    if (oldQr && oldQr !== newQr) removed.push(oldQr);
    deleteManyFromCloudinary(removed);

    res.json(campaign);
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Get all donors for a campaign (admin - for export, requires password)
router.get("/admin/donors/:campaignId", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const donors = await Donation.find({
      campaignId: req.params.campaignId,
      status: "paid",
    }).sort({ createdAt: -1 });

    const campaign = await Campaign.findById(req.params.campaignId);
    res.json({ campaign: campaign?.title || "Unknown", donors });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Upload image to Cloudinary (admin only)
router.post("/admin/upload", upload.single("image"), async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    if (!req.file) return res.status(400).json({ error: "No image provided." });
    const url = await uploadToCloudinary(req.file.buffer);
    res.json({ url });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Delete a single uploaded image from Cloudinary (admin only).
// Safe by design: deleteFromCloudinary only touches assets in our own "iskcon-campaigns/" folder,
// so pasted external URLs are ignored.
router.post("/admin/delete-image", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    await deleteFromCloudinary(req.body.url);
    res.json({ message: "ok" });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Analytics dashboard (admin only)
router.get("/admin/analytics", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }

    // Total stats
    const totalStats = await Donation.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: null, totalAmount: { $sum: "$amount" }, totalDonors: { $sum: 1 } } },
    ]);

    // Daily donations (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const dailyDonations = await Donation.aggregate([
      { $match: { status: "paid", createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          amount: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Top campaigns by collection
    const topCampaigns = await Campaign.find().sort({ collectedAmount: -1 }).limit(5)
      .select("title collectedAmount targetAmount");

    // Top donors (aggregated across all)
    const topDonors = await Donation.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: "$donorName", totalAmount: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $sort: { totalAmount: -1 } },
      { $limit: 10 },
    ]);

    // Top donors per campaign
    const allCampaigns = await Campaign.find().select("title");
    const donorsByCampaign = [];
    for (const camp of allCampaigns) {
      const donors = await Donation.aggregate([
        { $match: { status: "paid", campaignId: camp._id } },
        { $group: { _id: "$donorName", totalAmount: { $sum: "$amount" }, count: { $sum: 1 } } },
        { $sort: { totalAmount: -1 } },
        { $limit: 5 },
      ]);
      if (donors.length) {
        donorsByCampaign.push({ campaignId: camp._id, campaignTitle: camp.title, donors });
      }
    }

    res.json({
      total: totalStats[0] || { totalAmount: 0, totalDonors: 0 },
      dailyDonations,
      topCampaigns,
      topDonors,
      donorsByCampaign,
    });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Get payment settings (public)
router.get("/settings/payment-mode", async (req, res) => {
  try {
    const setting = await Settings.findOne({ key: "paymentMode" });
    const upiSetting = await Settings.findOne({ key: "upiDetails" });
    const formSetting = await Settings.findOne({ key: "form80gUrl" });
    res.json({
      mode: setting?.value || "cashfree",
      upiId: upiSetting?.value?.upiId || "",
      qrImage: upiSetting?.value?.qrImage || "",
      whatsappNo: upiSetting?.value?.whatsappNo || "",
      form80gUrl: formSetting?.value || "",
    });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Update payment settings (admin)
router.post("/admin/settings/payment-mode", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const { mode, upiId, qrImage, whatsappNo, form80gUrl } = req.body;
    await Settings.findOneAndUpdate({ key: "paymentMode" }, { value: mode }, { upsert: true });
    if (upiId || qrImage || whatsappNo) {
      await Settings.findOneAndUpdate({ key: "upiDetails" }, { value: { upiId, qrImage, whatsappNo } }, { upsert: true });
    }
    if (form80gUrl !== undefined) {
      await Settings.findOneAndUpdate({ key: "form80gUrl" }, { value: form80gUrl }, { upsert: true });
    }
    res.json({ message: "Settings updated." });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Get tier perks (admin)
router.get("/admin/tier-perks", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const setting = await Settings.findOne({ key: "tierPerks" });
    res.json(setting?.value || { platinum: [], gold: [], silver: [], bronze: [] });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Update tier perks (admin)
router.post("/admin/tier-perks", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const { perks } = req.body;
    await Settings.findOneAndUpdate({ key: "tierPerks" }, { value: perks }, { upsert: true });
    res.json({ message: "Tier perks updated." });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Record manual donation (admin — for UPI/QR payments)
router.post("/admin/manual-donation", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const { campaignId, donorName, donorEmail, amount, transactionId } = req.body;
    if (!campaignId || !donorName || !amount) return res.status(400).json({ error: "Campaign, name, and amount are required." });

    const units = Number(req.body.units) || 0;
    await Donation.create({
      campaignId,
      donorName: donorName.replace(/<[^>]*>/g, "").trim(),
      donorEmail: donorEmail || "",
      donorPhone: typeof req.body.donorPhone === "string" ? req.body.donorPhone.trim() : "",
      amount: Number(amount),
      units,
      photoUrl: typeof req.body.photoUrl === "string" ? req.body.photoUrl : "",
      orderId: transactionId || `manual_${Date.now()}`,
      paymentId: "manual",
      status: "paid",
    });

    await Campaign.findByIdAndUpdate(campaignId, { $inc: { collectedAmount: Number(amount), collectedUnits: units } });

    res.json({ message: "Donation recorded." });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Get pending UPI donations (admin)
router.get("/admin/pending-donations", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const donations = await Donation.find({ status: "created", paymentId: "upi_pending" })
      .sort({ createdAt: -1 })
      .populate("campaignId", "title");
    res.json(donations);
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Approve pending UPI donation (admin)
router.post("/admin/approve-donation/:id", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const donation = await Donation.findOneAndUpdate(
      { _id: req.params.id, status: "created", paymentId: "upi_pending" },
      { status: "paid", paymentId: "upi_approved" },
      { new: true }
    );
    if (!donation) return res.status(404).json({ error: "Donation not found or already approved." });

    await Campaign.findByIdAndUpdate(donation.campaignId, { $inc: { collectedAmount: donation.amount, collectedUnits: donation.units || 0 } });

    if (donation.donorEmail) {
      const { sendDonationReceipt } = require("../utils/mailer");
      const campaign = await Campaign.findById(donation.campaignId);
      const brand = await resolveBrand(campaign);
      sendDonationReceipt({
        donorName: donation.donorName,
        donorEmail: donation.donorEmail,
        amount: donation.amount,
        campaignTitle: campaign?.title || "Campaign",
        paymentId: "UPI Payment",
        brand,
      });
    }

    res.json({ message: "Donation approved." });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Reject/delete pending UPI donation (admin)
router.delete("/admin/reject-donation/:id", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const donation = await Donation.findOneAndDelete({ _id: req.params.id, status: "created", paymentId: "upi_pending" });
    if (!donation) return res.status(404).json({ error: "Donation not found." });
    if (donation.photoUrl) deleteFromCloudinary(donation.photoUrl);
    res.json({ message: "Donation rejected." });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Delete any paid donation and deduct from campaign (admin)
router.delete("/admin/donation/:id", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const donation = await Donation.findByIdAndDelete(req.params.id);
    if (!donation) return res.status(404).json({ error: "Donation not found." });

    if (donation.status === "paid") {
      await Campaign.findByIdAndUpdate(donation.campaignId, { $inc: { collectedAmount: -donation.amount, collectedUnits: -(donation.units || 0) } });
    }
    if (donation.photoUrl) deleteFromCloudinary(donation.photoUrl);
    res.json({ message: "Donation deleted." });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Update campaign collected amount manually (admin)
router.patch("/admin/campaign/:id/amount", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const { collectedAmount } = req.body;
    if (collectedAmount === undefined || collectedAmount < 0) return res.status(400).json({ error: "Invalid amount." });

    const campaign = await Campaign.findByIdAndUpdate(req.params.id, { collectedAmount: Number(collectedAmount) }, { new: true });
    if (!campaign) return res.status(404).json({ error: "Campaign not found." });
    res.json(campaign);
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Set or clear a donation's photo (admin — used to add a photo for a donor who didn't)
router.patch("/admin/donation/:id/photo", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const photoUrl = typeof req.body.photoUrl === "string" ? req.body.photoUrl : "";
    const existing = await Donation.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Donation not found." });
    const oldPhoto = existing.photoUrl;
    existing.photoUrl = photoUrl;
    await existing.save();
    if (oldPhoto && oldPhoto !== photoUrl) deleteFromCloudinary(oldPhoto);
    res.json({ message: "Photo updated.", photoUrl });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Get global default brand (public) — campaign branding falls back to this
router.get("/settings/brand-default", async (req, res) => {
  try {
    res.json(await getDefaultBrand());
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Update global default brand (admin)
router.post("/admin/settings/brand-default", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const existing = await Settings.findOne({ key: "brandDefault" });
    const oldLogo = existing?.value?.logo;
    const value = sanitizeBranding(req.body.brand);
    await Settings.findOneAndUpdate({ key: "brandDefault" }, { value }, { upsert: true });
    if (oldLogo && oldLogo !== value.logo) deleteFromCloudinary(oldLogo);
    res.json({ message: "Default brand updated.", brand: value });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Get home-page / platform identity (public)
router.get("/settings/platform-brand", async (req, res) => {
  try {
    res.json(await getPlatformBrand());
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Update home-page / platform identity (admin)
router.post("/admin/settings/platform-brand", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const existing = await Settings.findOne({ key: "platformBrand" });
    const oldLogo = existing?.value?.logo;
    const value = sanitizeBranding(req.body.brand);
    await Settings.findOneAndUpdate({ key: "platformBrand" }, { value }, { upsert: true });
    if (oldLogo && oldLogo !== value.logo && oldLogo !== "/logo.svg") deleteFromCloudinary(oldLogo);
    res.json({ message: "Platform identity updated.", brand: value });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Reorder campaigns (admin) — receives ids top-to-bottom and assigns descending priorities
router.post("/admin/campaigns/reorder", async (req, res) => {
  try {
    if (req.headers["x-admin-password"] !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
    if (!ids.length) return res.status(400).json({ error: "No order provided." });
    const n = ids.length;
    await Campaign.bulkWrite(ids.map((id, i) => ({
      updateOne: { filter: { _id: id }, update: { $set: { priority: n - i } } },
    })));
    res.json({ message: "Reordered." });
  } catch (err) {
    res.status(500).json({ error: "Something went wrong." });
  }
});

module.exports = router;
