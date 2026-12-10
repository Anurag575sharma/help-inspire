const cloudinary = require("cloudinary").v2;
const multer = require("multer");

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Store in memory, upload to cloudinary (image-only, 5MB max)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\//.test(file.mimetype)) cb(null, true);
    else cb(new Error("Only image files are allowed."));
  },
});

function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "iskcon-campaigns", transformation: [{ width: 800, crop: "limit", quality: "auto" }] },
      (err, result) => {
        if (err) reject(err);
        else resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
}

// Derive the Cloudinary public_id from a secure_url, but ONLY for assets we uploaded
// (our "iskcon-campaigns/" folder). Returns null for external/pasted URLs so we never
// delete images we don't own.
function publicIdFromUrl(url) {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com")) return null;
  const m = url.match(/\/upload\/(?:v\d+\/)?(.+)$/);
  if (!m) return null;
  const id = m[1].replace(/\.[a-zA-Z0-9]+$/, "");
  return id.startsWith("iskcon-campaigns/") ? id : null;
}

async function deleteFromCloudinary(url) {
  const publicId = publicIdFromUrl(url);
  if (!publicId) return;
  try { await cloudinary.uploader.destroy(publicId); }
  catch (e) { console.error("Cloudinary delete failed"); }
}

async function deleteManyFromCloudinary(urls) {
  const unique = [...new Set((urls || []).filter(Boolean))];
  await Promise.all(unique.map((u) => deleteFromCloudinary(u)));
}

module.exports = { upload, uploadToCloudinary, deleteFromCloudinary, deleteManyFromCloudinary };
