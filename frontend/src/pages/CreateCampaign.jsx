import { useState } from "react";
import api from "../api";
import { useToast } from "../components/Toast";

// Reusable image gallery manager: upload (multi), paste URL + Add, thumbnails with remove.
// Used for the distribution-photos galleries in both Create and Edit.
// Distribution-photo manager: each photo is { url, caption }. Upload (multi) or paste URL + Add,
// a caption/location text box per photo, and remove. Used in both Create and Edit.
function DistributionUploader({ images, setImages, uploadHeaders, onDeleteUrl }) {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const [urlVal, setUrlVal] = useState("");
  const imgs = (images || []).map((d) => (typeof d === "string" ? { url: d, caption: "" } : d));

  const addItems = (urls) => setImages([...imgs, ...urls.map((u) => ({ url: u, caption: "" }))]);
  const doUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("image", file);
        const { data } = await api.post("/admin/upload", fd, { headers: { ...uploadHeaders, "Content-Type": "multipart/form-data" } });
        urls.push(data.url);
      }
      addItems(urls);
    } catch { toast.error("Image upload failed."); }
    finally { setUploading(false); e.target.value = ""; }
  };
  const addUrl = () => {
    const u = urlVal.trim();
    if (!u) return;
    if (!imgs.some((x) => x.url === u)) addItems([u]);
    setUrlVal("");
  };
  const setCaption = (idx, caption) => setImages(imgs.map((x, i) => (i === idx ? { ...x, caption } : x)));
  const removeAt = (idx) => {
    const u = imgs[idx]?.url;
    setImages(imgs.filter((_, i) => i !== idx));
    if (onDeleteUrl) onDeleteUrl(u);
  };

  return (
    <div>
      <label className="block text-sm font-medium text-amber-800 mb-1">Distribution Photos <span className="text-amber-400 font-normal">(optional — slideshow with captions on the campaign page)</span></label>
      <label className={`inline-block px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer transition-all ${uploading ? "bg-amber-50 text-amber-400 border-amber-200" : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"}`}>
        {uploading ? "Uploading..." : "📷 Upload"}
        <input type="file" accept="image/*" multiple className="hidden" disabled={uploading} onChange={doUpload} />
      </label>
      <div className="flex gap-2 items-center mt-2">
        <input type="url" value={urlVal} onChange={(e) => setUrlVal(e.target.value)}
          placeholder="or paste image URL"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addUrl(); } }}
          className="flex-1 min-w-0 px-3 py-2 border border-amber-200 rounded-lg bg-white text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-gray-300 text-sm" />
        <button type="button" onClick={addUrl} disabled={!urlVal.trim()}
          className="px-4 py-2 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 text-sm font-medium hover:bg-amber-100 disabled:opacity-50 flex-shrink-0">Add</button>
      </div>
      {imgs.length > 0 && (
        <div className="mt-3 space-y-2">
          {imgs.map((item, idx) => (
            <div key={idx} className="flex items-center gap-3 bg-white border border-amber-200 rounded-lg p-2">
              <img src={item.url} alt={`Photo ${idx + 1}`} className="h-14 w-14 rounded-lg object-cover flex-shrink-0 border border-amber-100" />
              <input type="text" value={item.caption || ""} onChange={(e) => setCaption(idx, e.target.value)}
                placeholder="📍 Location / caption (e.g. Jhabua tribal village)"
                className="flex-1 min-w-0 px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300 text-sm" />
              <button type="button" onClick={() => removeAt(idx)} aria-label="Remove photo"
                className="w-7 h-7 flex-shrink-0 bg-red-100 text-red-600 rounded-full text-sm flex items-center justify-center hover:bg-red-200">×</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Optional per-campaign UPI override (UPI ID, QR image, WhatsApp). Blank fields fall back to global.
function UpiOverride({ upi, setUpi, uploadHeaders, onDeleteQr, theme = "amber" }) {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const u = upi || { upiId: "", qrImage: "", whatsappNo: "" };
  const t = theme === "indigo"
    ? { b: "border-indigo-200", bg: "bg-indigo-50", bgH: "hover:bg-indigo-100", tx: "text-indigo-700", ring: "focus:ring-indigo-400", input: "text-indigo-900", dim: "text-indigo-400" }
    : { b: "border-amber-200", bg: "bg-amber-50", bgH: "hover:bg-amber-100", tx: "text-amber-700", ring: "focus:ring-amber-400", input: "text-amber-900", dim: "text-amber-400" };
  const uploadQr = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const { data } = await api.post("/admin/upload", fd, { headers: { ...uploadHeaders, "Content-Type": "multipart/form-data" } });
      setUpi({ ...u, qrImage: data.url });
    } catch { toast.error("QR upload failed."); }
    finally { setUploading(false); e.target.value = ""; }
  };
  const removeQr = () => { const old = u.qrImage; setUpi({ ...u, qrImage: "" }); if (onDeleteQr) onDeleteQr(old); };
  return (
    <details className={`rounded-lg border ${t.b} ${t.bg} bg-opacity-30 p-3`}>
      <summary className={`text-sm font-medium ${t.tx} cursor-pointer`}>📱 Campaign QR / UPI <span className={`${t.dim} font-normal`}>(optional — blank uses the global UPI settings)</span></summary>
      <div className="mt-3 space-y-2">
        <input type="text" value={u.upiId} onChange={(e) => setUpi({ ...u, upiId: e.target.value })} placeholder="UPI ID (e.g. name@bank)"
          className={`w-full px-3 py-2 border ${t.b} rounded-lg bg-white ${t.input} focus:outline-none focus:ring-2 ${t.ring} text-sm`} />
        <input type="text" value={u.whatsappNo} onChange={(e) => setUpi({ ...u, whatsappNo: e.target.value })} placeholder="WhatsApp number for screenshot (e.g. 9176...)"
          className={`w-full px-3 py-2 border ${t.b} rounded-lg bg-white ${t.input} focus:outline-none focus:ring-2 ${t.ring} text-sm`} />
        <div className="flex items-center gap-2">
          <label className={`inline-block px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer ${uploading ? `${t.bg} ${t.dim} ${t.b}` : `${t.bg} ${t.tx} ${t.b} ${t.bgH}`}`}>
            {uploading ? "Uploading..." : "📷 Upload QR"}
            <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={uploadQr} />
          </label>
          {u.qrImage && (
            <>
              <img src={u.qrImage} alt="QR" className={`h-12 w-12 object-contain rounded border ${t.b}`} />
              <button type="button" onClick={removeQr} className="text-xs text-red-500 hover:underline">Remove</button>
            </>
          )}
        </div>
      </div>
    </details>
  );
}

export default function CreateCampaign() {
  const toast = useToast();
  const emptyBranding = { name: "", logo: "", email: "", phone: "", address: "" };
  const emptyForm = {
    title: "", description: "", image: "", images: [], distributionImages: [], priority: "", targetAmount: "", shareMessage: "",
    goalType: "amount", unitLabel: "", unitPrice: "", targetUnits: "", allowCustomAmount: true,
    branding: { ...emptyBranding },
    upi: { upiId: "", qrImage: "", whatsappNo: "" },
    presets: "",
    allowAnonymous: false,
  };
  const [form, setForm] = useState({ ...emptyForm });
  const [imageUrl, setImageUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [campaigns, setCampaigns] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [adminPw, setAdminPw] = useState("");
  const [authed, setAuthed] = useState(false);
  const [authError, setAuthError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [photoBusyId, setPhotoBusyId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [donorFilter, setDonorFilter] = useState("all");
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ title: "", description: "", image: "", images: [], targetAmount: "" });
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editOriginalImages, setEditOriginalImages] = useState([]);
  const [editOriginalDistImages, setEditOriginalDistImages] = useState([]);
  const [editOriginalBrandLogo, setEditOriginalBrandLogo] = useState("");
  const [brandDefaultOriginalLogo, setBrandDefaultOriginalLogo] = useState("");
  const [editOriginalUpiQr, setEditOriginalUpiQr] = useState("");
  const [editAmountId, setEditAmountId] = useState(null);
  const [editAmountVal, setEditAmountVal] = useState("");
  const [viewDonorsId, setViewDonorsId] = useState(null);
  const [viewDonorsList, setViewDonorsList] = useState([]);
  const [tab, setTab] = useState("campaigns");
  const [payMode, setPayMode] = useState("cashfree");
  const [upiId, setUpiId] = useState("");
  const [qrImage, setQrImage] = useState("");
  const [whatsappNo, setWhatsappNo] = useState("");
  const [form80gUrl, setForm80gUrl] = useState("");
  const [saved80gUrl, setSaved80gUrl] = useState("");
  const [editing80g, setEditing80g] = useState(false);
  const [confirmDeleteUpi, setConfirmDeleteUpi] = useState(false);
  const [confirmDelete80g, setConfirmDelete80g] = useState(false);
  const [editingUpi, setEditingUpi] = useState(false);
  const [manualDonation, setManualDonation] = useState({ campaignId: "", donorName: "", donorEmail: "", amount: "", units: "", transactionId: "" });
  const [pendingDonations, setPendingDonations] = useState([]);
  const [tierPerks, setTierPerks] = useState({ platinum: [], gold: [], silver: [], bronze: [] });
  const [editingTierPerks, setEditingTierPerks] = useState(false);
  const [perkInput, setPerkInput] = useState({ platinum: "", gold: "", silver: "", bronze: "" });
  const [brandDefault, setBrandDefault] = useState({ ...emptyBranding });
  const [editingBrand, setEditingBrand] = useState(false);
  const [platformBrand, setPlatformBrand] = useState({ ...emptyBranding });
  const [editingPlatform, setEditingPlatform] = useState(false);
  const [platformOriginalLogo, setPlatformOriginalLogo] = useState("");

  const update = (key, val) => setForm((f) => ({ ...f, [key]: val }));
  const headers = { "x-admin-password": adminPw };
  // Parse a comma-separated preset string ("1, 5, 11") into a clean positive-number array
  const parsePresets = (s) => String(s || "").split(",").map((x) => Number(x.trim())).filter((n) => n > 0);

  const fetchCampaigns = () => {
    api.get("/admin/campaigns", { headers }).then(({ data }) => setCampaigns(data));
  };

  const fetchAnalytics = () => {
    api.get("/admin/analytics", { headers }).then(({ data }) => setAnalytics(data));
  };

  const fetchSettings = () => {
    api.get("/settings/payment-mode").then(({ data }) => {
      setPayMode(data.mode);
      setUpiId(data.upiId);
      setQrImage(data.qrImage);
      setWhatsappNo(data.whatsappNo);
      setForm80gUrl(data.form80gUrl);
      setSaved80gUrl(data.form80gUrl);
    });
  };

  const switchPaymentMode = async (mode) => {
    try {
      await api.post("/admin/settings/payment-mode", { mode }, { headers });
      setPayMode(mode);
      toast.success(`Payment mode: ${mode === "upi" ? "UPI/QR" : "Cashfree"}`);
    } catch { toast.error("Failed to update."); }
  };

  const saveUpiDetails = async () => {
    try {
      await api.post("/admin/settings/payment-mode", { mode: payMode, upiId, qrImage, whatsappNo, form80gUrl }, { headers });
      toast.success("UPI details saved.");
    } catch { toast.error("Failed to save."); }
  };

  const save80gUrl = async () => {
    try {
      await api.post("/admin/settings/payment-mode", { mode: payMode, upiId, qrImage, whatsappNo, form80gUrl }, { headers });
      setSaved80gUrl(form80gUrl);
      toast.success("80G URL saved.");
    } catch { toast.error("Failed to save."); }
  };

  const deleteUpiDetails = async () => {
    try {
      await api.post("/admin/settings/payment-mode", { mode: payMode, upiId: "", qrImage: "", whatsappNo: "", form80gUrl }, { headers });
      setUpiId(""); setQrImage(""); setWhatsappNo(""); setConfirmDeleteUpi(false);
      toast.success("UPI details deleted.");
    } catch { toast.error("Failed to delete."); }
  };

  const delete80gUrl = async () => {
    try {
      await api.post("/admin/settings/payment-mode", { mode: payMode, upiId, qrImage, whatsappNo, form80gUrl: "" }, { headers });
      setForm80gUrl(""); setSaved80gUrl(""); setConfirmDelete80g(false);
      toast.success("80G form URL deleted.");
    } catch { toast.error("Failed to delete."); }
  };

  const recordManualDonation = async () => {
    const { campaignId, donorName, amount } = manualDonation;
    if (!campaignId || !donorName || !amount) { toast.error("Campaign, name, and amount are required."); return; }
    try {
      await api.post("/admin/manual-donation", { ...manualDonation, units: Number(manualDonation.units) || 0 }, { headers });
      setManualDonation({ campaignId: "", donorName: "", donorEmail: "", amount: "", units: "", transactionId: "" });
      fetchCampaigns();
      toast.success("Donation recorded!");
    } catch (err) { toast.error(err.response?.data?.error || "Failed."); }
  };

  const fetchPendingDonations = () => {
    api.get("/admin/pending-donations", { headers }).then(({ data }) => setPendingDonations(data)).catch(() => {});
  };

  const approveDonation = async (id) => {
    try {
      await api.post(`/admin/approve-donation/${id}`, {}, { headers });
      fetchPendingDonations(); fetchCampaigns();
      toast.success("Donation approved!");
    } catch { toast.error("Failed to approve."); }
  };

  const rejectDonation = async (id) => {
    try {
      await api.delete(`/admin/reject-donation/${id}`, { headers });
      fetchPendingDonations();
      toast.success("Donation rejected.");
    } catch { toast.error("Failed to reject."); }
  };

  const fetchBrandDefault = () => {
    api.get("/settings/brand-default").then(({ data }) => { setBrandDefault({ ...emptyBranding, ...data }); setBrandDefaultOriginalLogo(data.logo || ""); }).catch(() => {});
  };

  const saveBrandDefault = async () => {
    try {
      await api.post("/admin/settings/brand-default", { brand: brandDefault }, { headers });
      setEditingBrand(false);
      toast.success("Default brand updated.");
    } catch { toast.error("Failed to save brand."); }
  };

  const fetchPlatformBrand = () => {
    api.get("/settings/platform-brand").then(({ data }) => { setPlatformBrand({ ...emptyBranding, ...data }); setPlatformOriginalLogo(data.logo || ""); }).catch(() => {});
  };

  const savePlatformBrand = async () => {
    try {
      await api.post("/admin/settings/platform-brand", { brand: platformBrand }, { headers });
      setEditingPlatform(false);
      toast.success("Home page identity updated.");
    } catch { toast.error("Failed to save."); }
  };

  const refreshDonors = async (campaignId) => {
    try {
      const { data } = await api.get(`/admin/donors/${campaignId}`, { headers });
      setViewDonorsList(data.donors);
    } catch { /* ignore */ }
  };

  // Admin uploads/replaces a photo for a specific donation (Cloudinary + attach)
  const uploadDonationPhoto = async (donationId, file, campaignId) => {
    if (!file) return;
    setPhotoBusyId(donationId);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const { data } = await api.post("/admin/upload", fd, { headers: { ...headers, "Content-Type": "multipart/form-data" } });
      await api.patch(`/admin/donation/${donationId}/photo`, { photoUrl: data.url }, { headers });
      // Optimistically show the new photo immediately, then refresh from the server
      setViewDonorsList((list) => list.map((d) => d._id === donationId ? { ...d, photoUrl: data.url } : d));
      setPendingDonations((list) => list.map((d) => d._id === donationId ? { ...d, photoUrl: data.url } : d));
      toast.success("Photo updated.");
      if (campaignId) refreshDonors(campaignId);
      fetchPendingDonations();
    } catch { toast.error("Photo update failed."); }
    finally { setPhotoBusyId(null); }
  };

  const removeDonationPhoto = async (donationId, campaignId) => {
    setPhotoBusyId(donationId);
    try {
      await api.patch(`/admin/donation/${donationId}/photo`, { photoUrl: "" }, { headers });
      setViewDonorsList((list) => list.map((d) => d._id === donationId ? { ...d, photoUrl: "" } : d));
      setPendingDonations((list) => list.map((d) => d._id === donationId ? { ...d, photoUrl: "" } : d));
      toast.success("Photo removed.");
      if (campaignId) refreshDonors(campaignId);
      fetchPendingDonations();
    } catch { toast.error("Failed to remove photo."); }
    finally { setPhotoBusyId(null); }
  };

  // Upload a brand logo image file to Cloudinary, then hand the resulting URL to `apply`
  const uploadLogo = async (file, apply) => {
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append("image", file);
      const { data } = await api.post("/admin/upload", fd, { headers: { ...headers, "Content-Type": "multipart/form-data" } });
      apply(data.url);
      toast.success("Logo uploaded.");
    } catch { toast.error("Logo upload failed."); }
  };

  const fetchTierPerks = () => {
    api.get("/admin/tier-perks", { headers }).then(({ data }) => setTierPerks(data)).catch(() => {});
  };

  const saveTierPerks = async () => {
    try {
      await api.post("/admin/tier-perks", { perks: tierPerks }, { headers });
      setEditingTierPerks(false);
      toast.success("Tier perks updated!");
    } catch { toast.error("Failed to save perks."); }
  };

  const addPerk = (tier) => {
    const val = perkInput[tier].trim();
    if (!val) return;
    setTierPerks((p) => ({ ...p, [tier]: [...p[tier], val] }));
    setPerkInput((p) => ({ ...p, [tier]: "" }));
  };

  const removePerk = (tier, idx) => {
    setTierPerks((p) => ({ ...p, [tier]: p[tier].filter((_, i) => i !== idx) }));
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!adminPw.trim()) { setAuthError("Enter admin password."); return; }
    setLoggingIn(true); setAuthError("");
    try {
      await api.get("/admin/campaigns", { headers: { "x-admin-password": adminPw } }).then(({ data }) => {
        setCampaigns(data);
        setAuthed(true);
        setAuthError("");
        fetchAnalytics();
        fetchSettings();
        fetchBrandDefault();
        fetchPlatformBrand();
      });
    } catch { setAuthError("Wrong admin password."); }
    finally { setLoggingIn(false); }
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append("image", file);
        const { data } = await api.post("/admin/upload", formData, {
          headers: { ...headers, "Content-Type": "multipart/form-data" },
        });
        urls.push(data.url);
      }
      // First image becomes the cover
      setForm((f) => {
        const newImages = [...f.images, ...urls];
        return { ...f, images: newImages, image: newImages[0] };
      });
    } catch { toast.error("Image upload failed."); }
    finally { setUploading(false); e.target.value = ""; }
  };

  // Delete one of OUR uploaded images from Cloudinary (safe: backend ignores non-folder/external URLs)
  const deleteCloudImage = (url) => { if (url) api.post("/admin/delete-image", { url }, { headers }).catch(() => {}); };

  const removeImage = (idx) => {
    const url = form.images[idx];
    setForm((f) => {
      const newImages = f.images.filter((_, i) => i !== idx);
      return { ...f, images: newImages, image: newImages[0] || "" };
    });
    // In create, the image isn't referenced anywhere yet, so delete it from Cloudinary now
    deleteCloudImage(url);
  };

  // Add a pasted image URL to the create form (used by the Add button and the Enter key)
  const addImageUrlToForm = () => {
    const url = imageUrl.trim();
    if (!url) return;
    if (!form.images.includes(url)) {
      setForm((f) => ({ ...f, images: [...f.images, url], image: f.images.length === 0 ? url : f.image }));
    }
    setImageUrl("");
  };

  // Edit-form image management (mirrors the create form)
  const handleEditImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("image", file);
        const { data } = await api.post("/admin/upload", fd, { headers: { ...headers, "Content-Type": "multipart/form-data" } });
        urls.push(data.url);
      }
      setEditForm((f) => {
        const newImages = [...(f.images || []), ...urls];
        return { ...f, images: newImages, image: newImages[0] };
      });
    } catch { toast.error("Image upload failed."); }
    finally { setUploading(false); e.target.value = ""; }
  };

  const removeEditImage = (idx) => {
    const url = editForm.images?.[idx];
    setEditForm((f) => {
      const newImages = (f.images || []).filter((_, i) => i !== idx);
      return { ...f, images: newImages, image: newImages[0] || "" };
    });
    // Only delete immediately if it was newly added in this edit. Originals are cleaned up on
    // Save by the backend, so a Cancel never destroys an image the live campaign still uses.
    if (url && !editOriginalImages.includes(url)) deleteCloudImage(url);
  };

  // Add a pasted image URL to the edit form (used by the Add button and the Enter key)
  const addEditImageUrl = () => {
    const url = editImageUrl.trim();
    if (!url) return;
    if (!(editForm.images || []).includes(url)) {
      setEditForm((f) => { const imgs = [...(f.images || []), url]; return { ...f, images: imgs, image: imgs[0] }; });
    }
    setEditImageUrl("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.description || !form.image) { setError("Title, description and image are required."); return; }
    if (form.goalType === "quantity") {
      if (!form.unitLabel || !form.unitPrice || !form.targetUnits) { setError("Unit label, price per unit and target count are required."); return; }
    } else if (!form.targetAmount) { setError("Target amount is required."); return; }
    setLoading(true); setError("");
    try {
      await api.post("/campaign", {
        ...form, adminPassword: adminPw,
        targetAmount: Number(form.targetAmount) || 0,
        unitPrice: Number(form.unitPrice) || 0,
        targetUnits: Number(form.targetUnits) || 0,
        presets: parsePresets(form.presets),
      });
      setForm({ ...emptyForm, branding: { ...emptyBranding } });
      setImageUrl("");
      fetchCampaigns();
      toast.success("Campaign created successfully!");
    } catch (err) { setError(err.response?.data?.error || "Failed."); }
    finally { setLoading(false); }
  };

  // Move a campaign up/down in the display order (persists via the reorder endpoint)
  const moveCampaign = async (id, dir) => {
    const idx = campaigns.findIndex((c) => c._id === id);
    const swap = dir === "up" ? idx - 1 : idx + 1;
    if (idx < 0 || swap < 0 || swap >= campaigns.length) return;
    const reordered = [...campaigns];
    [reordered[idx], reordered[swap]] = [reordered[swap], reordered[idx]];
    setCampaigns(reordered);
    try {
      await api.post("/admin/campaigns/reorder", { ids: reordered.map((c) => c._id) }, { headers });
    } catch { toast.error("Failed to reorder."); fetchCampaigns(); }
  };

  const toggleHide = async (id) => {
    try { await api.patch(`/campaign/${id}/toggle-hide`, { adminPassword: adminPw }); fetchCampaigns(); toast.success("Visibility updated."); }
    catch (err) { toast.error(err.response?.data?.error || "Failed."); }
  };

  const deleteCampaign = async (id) => {
    try { await api.delete(`/campaign/${id}`, { data: { adminPassword: adminPw } }); setConfirmDelete(null); fetchCampaigns(); toast.success("Campaign deleted."); }
    catch (err) { toast.error(err.response?.data?.error || "Failed."); }
  };

  const startEdit = (c) => {
    setEditingId(c._id);
    setEditImageUrl("");
    const origImages = c.images?.length ? [...c.images] : (c.image ? [c.image] : []);
    const origDist = c.distributionImages?.length ? [...c.distributionImages] : [];
    setEditOriginalImages(origImages);
    setEditOriginalDistImages(origDist);
    setEditOriginalBrandLogo(c.branding?.logo || "");
    setEditOriginalUpiQr(c.upi?.qrImage || "");
    setEditForm({
      title: c.title, description: c.description, image: c.image,
      images: origImages,
      distributionImages: origDist,
      priority: c.priority != null ? String(c.priority) : "0",
      targetAmount: c.targetAmount != null ? String(c.targetAmount) : "",
      goalType: c.goalType || "amount",
      unitLabel: c.unitLabel || "",
      unitPrice: c.unitPrice != null ? String(c.unitPrice) : "",
      targetUnits: c.targetUnits != null ? String(c.targetUnits) : "",
      allowCustomAmount: c.allowCustomAmount !== false,
      branding: {
        name: c.branding?.name || "", logo: c.branding?.logo || "", email: c.branding?.email || "",
        phone: c.branding?.phone || "", address: c.branding?.address || "",
      },
      upi: { upiId: c.upi?.upiId || "", qrImage: c.upi?.qrImage || "", whatsappNo: c.upi?.whatsappNo || "" },
      presets: (c.presets || []).join(", "),
      allowAnonymous: c.allowAnonymous === true,
    });
  };

  const saveEdit = async () => {
    // Validate so a quantity campaign can never be saved with a 0 target (which made it "completed")
    if (editForm.goalType === "quantity") {
      if (!editForm.unitLabel?.trim() || !(Number(editForm.unitPrice) >= 1) || !(Number(editForm.targetUnits) >= 1)) {
        toast.error("Unit label, price per unit and target count are required."); return;
      }
    } else if (!(Number(editForm.targetAmount) >= 1)) {
      toast.error("Target amount is required."); return;
    }
    if (!editForm.images?.length) { toast.error("Add at least one image."); return; }
    try {
      await api.put(`/campaign/${editingId}`, {
        ...editForm, adminPassword: adminPw,
        image: editForm.images[0],
        targetAmount: Number(editForm.targetAmount) || 0,
        unitPrice: Number(editForm.unitPrice) || 0,
        targetUnits: Number(editForm.targetUnits) || 0,
        presets: parsePresets(editForm.presets),
      });
      setEditingId(null);
      fetchCampaigns();
      toast.success("Campaign updated.");
    } catch (err) { toast.error(err.response?.data?.error || "Failed to update."); }
  };

  const updateCampaignAmount = async (id) => {
    try {
      await api.patch(`/admin/campaign/${id}/amount`, { collectedAmount: Number(editAmountVal) }, { headers });
      setEditAmountId(null); setEditAmountVal("");
      fetchCampaigns();
      toast.success("Amount updated.");
    } catch { toast.error("Failed to update amount."); }
  };

  const loadDonors = async (campaignId) => {
    if (viewDonorsId === campaignId) { setViewDonorsId(null); return; }
    try {
      const { data } = await api.get(`/admin/donors/${campaignId}`, { headers });
      setViewDonorsList(data.donors);
      setViewDonorsId(campaignId);
    } catch { toast.error("Failed to load donors."); }
  };

  const deleteDonation = async (donationId) => {
    try {
      await api.delete(`/admin/donation/${donationId}`, { headers });
      refreshDonors(viewDonorsId);
      fetchCampaigns();
      toast.success("Donation deleted.");
    } catch { toast.error("Failed to delete."); }
  };

  const downloadDonors = async (campaignId) => {
    try {
      const { data } = await api.get(`/admin/donors/${campaignId}`, { headers });
      const { campaign, donors } = data;
      if (!donors.length) { toast.info("No donors for this campaign."); return; }
      const csvHeaders = ["S.No", "Donor Name", "Phone", "Email", "Amount (₹)", "Units", "Photo", "Payment ID", "Order ID", "Date"];
      const rows = donors.map((d, i) => [i + 1, d.donorName, d.donorPhone || "", d.donorEmail || "", d.amount, d.units || 0, d.photoUrl || "", d.paymentId || "", d.orderId, new Date(d.createdAt).toLocaleDateString("en-IN")]);
      const csv = [csvHeaders, ...rows].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = `${campaign.replace(/[^a-zA-Z0-9]/g, "_")}_donors.csv`; a.click();
      URL.revokeObjectURL(url);
    } catch { toast.error("Download failed."); }
  };

  // Distinct brands already used across campaigns (+ the saved default), for the reuse dropdown
  const brandOptions = (() => {
    const map = new Map();
    if (brandDefault?.name) map.set(brandDefault.name, { ...emptyBranding, ...brandDefault });
    campaigns.forEach((c) => {
      const b = c.branding;
      if (b && b.name && !map.has(b.name)) {
        map.set(b.name, { name: b.name, logo: b.logo || "", email: b.email || "", phone: b.phone || "", address: b.address || "" });
      }
    });
    return Array.from(map.values());
  })();

  if (!authed) {
    return (
      <div className="max-w-sm mx-auto mt-10">
        <div className="bg-white rounded-2xl shadow-md overflow-hidden border border-amber-100">
          <div className="bg-gradient-to-r from-amber-700 to-amber-800 px-6 py-4">
            <h1 className="text-lg font-serif font-bold text-white">🔒 Admin Login</h1>
          </div>
          <form onSubmit={handleLogin} className="p-5 space-y-3">
            <input type="password" value={adminPw} onChange={(e) => setAdminPw(e.target.value)} placeholder="Enter admin password"
              className="w-full px-3 py-2.5 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
            {authError && <p className="text-red-500 text-sm">{authError}</p>}
            <button type="submit" disabled={loggingIn}
              className="w-full py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 text-white font-bold rounded-xl hover:from-amber-700 hover:to-orange-700 transition-all shadow-md disabled:opacity-60 flex items-center justify-center gap-2">
              {loggingIn ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Logging in...</> : "Enter Admin Panel"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Tabs */}
      <div className="flex gap-2 flex-wrap">
        {["campaigns", "settings", "tiers", "analytics"].map((t) => (
          <button key={t} onClick={() => { setTab(t); if (t === "analytics" || t === "tiers") fetchAnalytics(); if (t === "tiers") fetchTierPerks(); if (t === "settings") { fetchSettings(); fetchPendingDonations(); fetchBrandDefault(); fetchPlatformBrand(); } }}
            className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
              tab === t ? "bg-amber-700 text-white shadow-md" : "bg-white text-amber-700 border border-amber-200 hover:bg-amber-50"
            }`}>
            {t === "campaigns" ? "📋 Campaigns" : t === "settings" ? "⚙️ Settings" : t === "tiers" ? "🏅 Donor Tiers" : "📊 Analytics"}
          </button>
        ))}
      </div>

      {tab === "campaigns" && (
        <>
          {/* Create Campaign */}
          <div className="bg-white rounded-2xl shadow-md overflow-hidden border border-amber-100">
            <div className="bg-gradient-to-r from-amber-700 to-amber-800 px-6 py-3">
              <h1 className="font-serif font-bold text-white">Create New Campaign</h1>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3">
              <div>
                <label className="block text-sm font-medium text-amber-800 mb-1">Title</label>
                <input type="text" value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="e.g. Janmashtami Mahotsav 2026"
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
              </div>
              <div>
                <label className="block text-sm font-medium text-amber-800 mb-1">Description</label>
                <textarea rows={2} value={form.description} onChange={(e) => update("description", e.target.value)} placeholder="Describe the seva..."
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
              </div>
              <div>
                <label className="block text-sm font-medium text-amber-800 mb-1">Campaign Images</label>
                <div className="space-y-2">
                  <label className={`inline-block px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer transition-all ${
                    uploading ? "bg-amber-100 text-amber-400 border-amber-200" : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                  }`}>
                    {uploading ? "Uploading..." : "📷 Upload Images"}
                    <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" disabled={uploading} />
                  </label>
                  <div className="flex gap-2 items-center">
                    <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="or paste image URL"
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addImageUrlToForm(); } }}
                      className="flex-1 min-w-0 px-3 py-2 border border-amber-200 rounded-lg bg-white text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300 text-sm" />
                    <button type="button" onClick={addImageUrlToForm} disabled={!imageUrl.trim()}
                      className="px-4 py-2 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 text-sm font-medium hover:bg-amber-100 disabled:opacity-50 flex-shrink-0">Add</button>
                  </div>
                </div>
                {form.images.length > 0 && (
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {form.images.map((img, idx) => (
                      <div key={idx} className="relative">
                        <img src={img} alt={`Image ${idx + 1}`} className="h-20 w-20 rounded-lg object-cover border border-amber-200" />
                        <button type="button" onClick={() => removeImage(idx)} aria-label="Remove image"
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center shadow">×</button>
                        {idx === 0 && <span className="absolute bottom-0.5 left-0.5 bg-[#D35400] text-white text-[8px] px-1 rounded">Cover</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-amber-800 mb-1">Quick-donate presets <span className="text-amber-400 font-normal">(comma-separated; blank = defaults)</span></label>
                <input type="text" value={form.presets} onChange={(e) => update("presets", e.target.value)}
                  placeholder={form.goalType === "quantity" ? `e.g. 1, 5, 11, 21 (number of ${form.unitLabel || "units"})` : "e.g. 101, 501, 1001, 2501 (₹)"}
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.allowAnonymous} onChange={(e) => update("allowAnonymous", e.target.checked)}
                  className="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-400" />
                <span className="text-sm text-amber-800">Allow anonymous donations on this campaign</span>
              </label>

              <DistributionUploader images={form.distributionImages} setImages={(v) => setForm((f) => ({ ...f, distributionImages: v }))}
                uploadHeaders={headers} onDeleteUrl={deleteCloudImage} />
              <div>
                <label className="block text-sm font-medium text-amber-800 mb-1">Goal Type</label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => update("goalType", "amount")}
                    className={`flex-1 py-2 rounded-lg text-sm font-semibold border transition-all ${form.goalType === "amount" ? "bg-amber-700 text-white border-amber-700" : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"}`}>
                    ₹ Amount
                  </button>
                  <button type="button" onClick={() => update("goalType", "quantity")}
                    className={`flex-1 py-2 rounded-lg text-sm font-semibold border transition-all ${form.goalType === "quantity" ? "bg-amber-700 text-white border-amber-700" : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"}`}>
                    # Quantity (e.g. Gita)
                  </button>
                </div>
              </div>

              {form.goalType === "quantity" ? (
                <div className="space-y-3 p-3 rounded-lg bg-amber-50/50 border border-amber-100">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-amber-800 mb-1">Unit Label</label>
                      <input type="text" value={form.unitLabel} onChange={(e) => update("unitLabel", e.target.value)} placeholder="e.g. Gita"
                        className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-amber-800 mb-1">Price / Unit (₹)</label>
                      <input type="number" min="1" value={form.unitPrice} onChange={(e) => update("unitPrice", e.target.value)} placeholder="e.g. 250"
                        className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-amber-800 mb-1">Target Count</label>
                      <input type="number" min="1" value={form.targetUnits} onChange={(e) => update("targetUnits", e.target.value)} placeholder="e.g. 1000"
                        className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
                    </div>
                  </div>
                  {form.unitPrice && form.targetUnits && (
                    <p className="text-xs text-amber-600">Equivalent target: ₹{(Number(form.unitPrice) * Number(form.targetUnits)).toLocaleString("en-IN")}</p>
                  )}
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.allowCustomAmount} onChange={(e) => update("allowCustomAmount", e.target.checked)}
                      className="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-400" />
                    <span className="text-sm text-amber-800">Allow donors to also pay a custom amount</span>
                  </label>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-amber-800 mb-1">Target Amount (₹)</label>
                  <input type="number" min="1" value={form.targetAmount} onChange={(e) => update("targetAmount", e.target.value)} placeholder="e.g. 500000"
                    className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
                </div>
              )}

              <p className="text-xs text-amber-500">New campaigns appear at the top automatically. Use the ▲ ▼ arrows in the list below to reorder.</p>

              <details className="rounded-lg border border-amber-100 bg-amber-50/30 p-3">
                <summary className="text-sm font-medium text-amber-800 cursor-pointer">🏷️ Branding for this campaign <span className="text-amber-400 font-normal">(optional — blank uses the default)</span></summary>
                <div className="mt-3 space-y-2">
                  {brandOptions.length > 0 && (
                    <div>
                      <label className="block text-xs text-amber-600 mb-1">Use an existing brand</label>
                      <select
                        value={brandOptions.some((b) => b.name === form.branding.name) ? form.branding.name : ""}
                        onChange={(e) => { const b = brandOptions.find((x) => x.name === e.target.value); setForm((f) => ({ ...f, branding: b ? { ...b } : { ...emptyBranding } })); }}
                        className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm">
                        <option value="">— Custom / new brand —</option>
                        {brandOptions.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}
                      </select>
                    </div>
                  )}
                  {["name", "logo", "email", "phone", "address"].map((k) => (
                    <div key={k}>
                      <input type="text" value={form.branding[k]}
                        onChange={(e) => setForm((f) => ({ ...f, branding: { ...f.branding, [k]: e.target.value } }))}
                        placeholder={k === "name" ? "Brand name (e.g. INSPIRE Help)" : k === "logo" ? "Logo image URL (or upload below)" : k === "email" ? "Contact / receipt email" : k === "phone" ? "Phone" : "Address"}
                        className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300 text-sm" />
                      {k === "logo" && (
                        <div className="flex items-center gap-2 mt-1">
                          <label className="text-xs text-[#D35400] font-medium cursor-pointer hover:underline">
                            📷 Upload logo
                            <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadLogo(e.target.files?.[0], (url) => setForm((f) => ({ ...f, branding: { ...f.branding, logo: url } })))} />
                          </label>
                          {form.branding.logo && (
                            <>
                              <img src={form.branding.logo} alt="logo" className="h-8 w-8 object-contain rounded border border-amber-200" />
                              <button type="button" onClick={() => { const old = form.branding.logo; setForm((f) => ({ ...f, branding: { ...f.branding, logo: "" } })); deleteCloudImage(old); }} className="text-xs text-red-500 hover:underline">Remove</button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </details>

              <UpiOverride upi={form.upi} setUpi={(v) => setForm((f) => ({ ...f, upi: v }))}
                uploadHeaders={headers} onDeleteQr={deleteCloudImage} theme="amber" />

              <div>
                <label className="block text-sm font-medium text-amber-800 mb-1">WhatsApp Share Message <span className="text-amber-400 font-normal">(optional)</span></label>
                <textarea rows={3} value={form.shareMessage} onChange={(e) => update("shareMessage", e.target.value)}
                  placeholder="Custom message for WhatsApp sharing. Use {title}, {link}, {raised}, {goal} as placeholders. Leave empty for default."
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300 text-sm" />
              </div>
              {error && <p className="text-red-500 text-sm">{error}</p>}
              <button type="submit" disabled={loading}
                className="w-full py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 text-white font-bold rounded-xl hover:from-amber-700 hover:to-orange-700 disabled:opacity-50 transition-all shadow-md">
                {loading ? "Creating..." : "Create Campaign"}
              </button>
            </form>
          </div>

          {/* Manage Campaigns */}
          <div className="bg-white rounded-2xl shadow-md overflow-hidden border border-amber-100">
            <div className="bg-gradient-to-r from-amber-700 to-amber-800 px-6 py-3 flex justify-between items-center">
              <h2 className="font-serif font-bold text-white">Manage Campaigns</h2>
              <span className="text-amber-200/70 text-sm">{campaigns.length} total</span>
            </div>
            <div className="divide-y divide-amber-50">
              {!campaigns.length && <p className="text-amber-400 text-center py-6">No campaigns yet.</p>}
              {campaigns.map((c, idx) => {
                const progress = Math.min((c.collectedAmount / c.targetAmount) * 100, 100);
                const completed = c.collectedAmount >= c.targetAmount;
                return (
                  <div key={c._id} className="px-5 py-4">
                    <div className="flex items-center gap-4">
                      <img src={c.image} alt={c.title} className="w-16 h-16 rounded-lg object-cover flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-amber-900 truncate">{c.title}</h3>
                          {c.hidden && <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded font-medium">Hidden</span>}
                          {completed && <span className="text-xs bg-green-100 text-green-600 px-2 py-0.5 rounded font-medium">Completed</span>}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="flex-1 bg-amber-100 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-amber-500 h-1.5 rounded-full" style={{ width: `${progress}%` }} />
                          </div>
                          <span className="text-xs text-amber-500">{progress.toFixed(0)}%</span>
                        </div>
                        <p className="text-xs text-amber-600/70 mt-0.5">₹{c.collectedAmount.toLocaleString("en-IN")} / ₹{c.targetAmount.toLocaleString("en-IN")}</p>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-3 sm:ml-20 flex-wrap items-center">
                      <div className="flex gap-1 mr-1">
                        <button onClick={() => moveCampaign(c._id, "up")} disabled={idx === 0} aria-label="Move up"
                          className="w-7 h-7 flex items-center justify-center text-xs rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed">▲</button>
                        <button onClick={() => moveCampaign(c._id, "down")} disabled={idx === campaigns.length - 1} aria-label="Move down"
                          className="w-7 h-7 flex items-center justify-center text-xs rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed">▼</button>
                      </div>
                      <button onClick={() => loadDonors(c._id)} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-teal-300 text-teal-700 hover:bg-teal-50 transition">{viewDonorsId === c._id ? "▲ Hide Donors" : "👥 View Donors"}</button>
                      <button onClick={() => downloadDonors(c._id)} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-blue-300 text-blue-700 hover:bg-blue-50 transition">📥 Donors CSV</button>
                      <button onClick={() => startEdit(c)} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-indigo-300 text-indigo-700 hover:bg-indigo-50 transition">✏️ Edit</button>
                      <button onClick={() => toggleHide(c._id)} className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition ${c.hidden ? "border-green-300 text-green-700 hover:bg-green-50" : "border-amber-300 text-amber-700 hover:bg-amber-50"}`}>
                        {c.hidden ? "👁 Show" : "🙈 Hide"}
                      </button>
                      {confirmDelete === c._id ? (
                        <div className="flex gap-1.5 items-center">
                          <span className="text-xs text-red-600">Sure?</span>
                          <button onClick={() => deleteCampaign(c._id)} className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 transition">Yes</button>
                          <button onClick={() => setConfirmDelete(null)} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 transition">No</button>
                        </div>
                      ) : (
                        <button onClick={() => setConfirmDelete(c._id)} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-red-300 text-red-600 hover:bg-red-50 transition">🗑 Delete</button>
                      )}
                    </div>

                    {/* Donor list with photo management */}
                    {viewDonorsId === c._id && (
                      <div className="mt-3 sm:ml-20 p-3 bg-teal-50 rounded-xl border border-teal-200 space-y-2">
                        {!viewDonorsList.length && <p className="text-teal-600 text-sm text-center py-2">No donors yet.</p>}
                        {viewDonorsList.map((d) => (
                          <div key={d._id} className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white rounded-lg p-2 border border-teal-100">
                            <div className="flex items-center gap-3 min-w-0 sm:flex-1">
                              {d.photoUrl ? (
                                <img src={d.photoUrl} alt={d.donorName} className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-500 text-lg flex-shrink-0">👤</div>
                              )}
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-gray-800 truncate">{d.donorName}</p>
                                <p className="text-xs text-gray-500">₹{d.amount.toLocaleString("en-IN")}{d.units ? ` · ${Math.round(d.units).toLocaleString("en-IN")} units` : ""}{d.donorPhone ? ` · 📱 ${d.donorPhone}` : ""}</p>
                              </div>
                            </div>
                            <div className="flex gap-3 items-center flex-wrap sm:justify-end pl-[52px] sm:pl-0">
                              <label className={`text-xs font-medium inline-flex items-center gap-1 ${photoBusyId === d._id ? "text-teal-400" : "text-teal-700 cursor-pointer hover:underline"}`}>
                                {photoBusyId === d._id ? <><span className="w-3 h-3 border-2 border-teal-300 border-t-teal-600 rounded-full animate-spin" /> Uploading...</> : (d.photoUrl ? "Replace" : "📷 Add photo")}
                                <input type="file" accept="image/*" className="hidden" disabled={photoBusyId === d._id} onChange={(e) => uploadDonationPhoto(d._id, e.target.files?.[0], c._id)} />
                              </label>
                              {d.photoUrl && photoBusyId !== d._id && <button onClick={() => removeDonationPhoto(d._id, c._id)} className="text-xs text-red-500 hover:underline">Remove</button>}
                              <button onClick={() => deleteDonation(d._id)} className="text-xs text-red-500 hover:underline">Delete</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Inline Edit Form */}
                    {editingId === c._id && (
                      <div className="mt-3 sm:ml-20 p-3 sm:p-4 bg-indigo-50 rounded-xl border border-indigo-200 space-y-2.5">
                        <input type="text" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                          placeholder="Title" className="w-full px-3 py-2 text-sm border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                        <textarea rows={2} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                          placeholder="Description" className="w-full px-3 py-2 text-sm border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                        <div>
                          <label className="block text-sm font-medium text-indigo-700 mb-1">Campaign Images</label>
                          <label className={`inline-block px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer transition-all ${uploading ? "bg-indigo-100 text-indigo-400 border-indigo-200" : "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"}`}>
                            {uploading ? "Uploading..." : "📷 Upload"}
                            <input type="file" accept="image/*" multiple className="hidden" disabled={uploading} onChange={handleEditImageUpload} />
                          </label>
                          <div className="flex gap-2 items-center mt-2">
                            <input type="url" value={editImageUrl} onChange={(e) => setEditImageUrl(e.target.value)}
                              placeholder="or paste image URL"
                              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addEditImageUrl(); } }}
                              className="flex-1 min-w-0 px-3 py-2 text-sm border border-indigo-200 rounded-lg bg-white text-indigo-900 focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                            <button type="button" onClick={addEditImageUrl} disabled={!editImageUrl.trim()}
                              className="px-4 py-2 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-sm font-medium hover:bg-indigo-100 disabled:opacity-50 flex-shrink-0">Add</button>
                          </div>
                          {(editForm.images || []).length > 0 && (
                            <div className="flex gap-2 mt-2 flex-wrap">
                              {editForm.images.map((img, idx) => (
                                <div key={idx} className="relative">
                                  <img src={img} alt={`Image ${idx + 1}`} className="h-16 w-16 rounded-lg object-cover border border-indigo-200" />
                                  <button type="button" onClick={() => removeEditImage(idx)} aria-label="Remove image"
                                    className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center shadow">×</button>
                                  {idx === 0 && <span className="absolute bottom-0.5 left-0.5 bg-[#D35400] text-white text-[8px] px-1 rounded">Cover</span>}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-indigo-700 mb-1">Quick-donate presets <span className="text-indigo-400 font-normal">(comma-separated; blank = defaults)</span></label>
                          <input type="text" value={editForm.presets ?? ""} onChange={(e) => setEditForm({ ...editForm, presets: e.target.value })}
                            placeholder={editForm.goalType === "quantity" ? "e.g. 1, 5, 11, 21" : "e.g. 101, 501, 1001, 2501"}
                            className="w-full px-3 py-2 text-sm border border-indigo-200 rounded-lg bg-white text-indigo-900 focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                        </div>

                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={!!editForm.allowAnonymous} onChange={(e) => setEditForm({ ...editForm, allowAnonymous: e.target.checked })}
                            className="w-4 h-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-400" />
                          <span className="text-sm text-indigo-700">Allow anonymous donations</span>
                        </label>

                        <DistributionUploader images={editForm.distributionImages || []} setImages={(v) => setEditForm((f) => ({ ...f, distributionImages: v }))}
                          uploadHeaders={headers} onDeleteUrl={(u) => { if (!editOriginalDistImages.some((x) => (x.url || x) === u)) deleteCloudImage(u); }} />
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setEditForm({ ...editForm, goalType: "amount" })}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border ${editForm.goalType === "amount" ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-indigo-600 border-indigo-200"}`}>₹ Amount</button>
                          <button type="button" onClick={() => setEditForm({ ...editForm, goalType: "quantity" })}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border ${editForm.goalType === "quantity" ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-indigo-600 border-indigo-200"}`}># Quantity</button>
                        </div>
                        {editForm.goalType === "quantity" ? (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input type="text" value={editForm.unitLabel} onChange={(e) => setEditForm({ ...editForm, unitLabel: e.target.value })}
                              placeholder="Unit" className="px-2 py-2 text-sm border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                            <input type="number" min="1" value={editForm.unitPrice} onChange={(e) => setEditForm({ ...editForm, unitPrice: e.target.value })}
                              placeholder="₹/unit" className="px-2 py-2 text-sm border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                            <input type="number" min="1" value={editForm.targetUnits} onChange={(e) => setEditForm({ ...editForm, targetUnits: e.target.value })}
                              placeholder="Target #" className="px-2 py-2 text-sm border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                          </div>
                        ) : (
                          <input type="number" min="1" value={editForm.targetAmount} onChange={(e) => setEditForm({ ...editForm, targetAmount: e.target.value })}
                            placeholder="Target Amount" className="w-full px-3 py-2 text-sm border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                        )}
                        <p className="text-[11px] font-medium text-indigo-500">Branding override (blank = default)</p>
                        {brandOptions.length > 0 && (
                          <select
                            value={brandOptions.some((b) => b.name === editForm.branding?.name) ? editForm.branding.name : ""}
                            onChange={(e) => { const b = brandOptions.find((x) => x.name === e.target.value); setEditForm((f) => ({ ...f, branding: b ? { ...b } : { ...emptyBranding } })); }}
                            className="w-full px-3 py-2 text-sm border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400">
                            <option value="">— Custom / new brand —</option>
                            {brandOptions.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}
                          </select>
                        )}
                        {["name", "logo", "email", "phone", "address"].map((k) => (
                          <div key={k}>
                            <input type="text" value={editForm.branding?.[k] || ""}
                              onChange={(e) => setEditForm({ ...editForm, branding: { ...editForm.branding, [k]: e.target.value } })}
                              placeholder={k === "name" ? "Brand name" : k === "logo" ? "Logo URL (or upload below)" : k}
                              className="w-full px-3 py-2 text-sm border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                            {k === "logo" && (
                              <div className="flex items-center gap-2 mt-1">
                                <label className="text-xs text-indigo-600 font-medium cursor-pointer hover:underline">
                                  📷 Upload logo
                                  <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadLogo(e.target.files?.[0], (url) => setEditForm((f) => ({ ...f, branding: { ...f.branding, logo: url } })))} />
                                </label>
                                {editForm.branding?.logo && (
                                  <>
                                    <img src={editForm.branding.logo} alt="logo" className="h-8 w-8 object-contain rounded border border-indigo-200" />
                                    <button type="button" onClick={() => { const old = editForm.branding.logo; setEditForm((f) => ({ ...f, branding: { ...f.branding, logo: "" } })); if (old && old !== editOriginalBrandLogo) deleteCloudImage(old); }} className="text-xs text-red-500 hover:underline">Remove</button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                        <UpiOverride upi={editForm.upi || { upiId: "", qrImage: "", whatsappNo: "" }} setUpi={(v) => setEditForm((f) => ({ ...f, upi: v }))}
                          uploadHeaders={headers} onDeleteQr={(old) => { if (old && old !== editOriginalUpiQr) deleteCloudImage(old); }} theme="indigo" />
                        <div className="flex gap-2">
                          <button onClick={saveEdit} className="px-4 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition">Save</button>
                          <button onClick={() => setEditingId(null)} className="px-4 py-1.5 text-xs font-medium rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 transition">Cancel</button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {tab === "settings" && (
        <div className="space-y-6">
          {/* Default Brand */}
          <div className="bg-white rounded-2xl shadow-md p-5 border border-amber-100 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="font-serif font-bold text-amber-900">🏷️ Default Brand</h3>
              {!editingBrand ? (
                <button onClick={() => setEditingBrand(true)} className="text-xs text-[#D35400] font-medium hover:underline">✏️ Edit</button>
              ) : (
                <div className="flex gap-2">
                  <button onClick={saveBrandDefault} className="text-xs bg-[#D35400] text-white px-3 py-1 rounded-lg hover:bg-[#B94500]">Save</button>
                  <button onClick={() => { setEditingBrand(false); fetchBrandDefault(); }} className="text-xs border border-gray-300 text-gray-500 px-3 py-1 rounded-lg hover:bg-gray-50">Cancel</button>
                </div>
              )}
            </div>
            <p className="text-xs text-[#5D6D7E]">Shown across the site and used as the fallback when a campaign doesn't set its own branding.</p>
            {editingBrand ? (
              <div className="space-y-2">
                {["name", "logo", "email", "phone", "address"].map((k) => (
                  <div key={k}>
                    <input type="text" value={brandDefault[k] || ""} onChange={(e) => setBrandDefault((b) => ({ ...b, [k]: e.target.value }))}
                      placeholder={k === "name" ? "Brand name" : k === "logo" ? "Logo image URL (or upload below)" : k === "email" ? "Contact email" : k === "phone" ? "Phone" : "Address"}
                      className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300 text-sm" />
                    {k === "logo" && (
                      <div className="flex items-center gap-2 mt-1">
                        <label className="text-xs text-[#D35400] font-medium cursor-pointer hover:underline">
                          📷 Upload logo
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadLogo(e.target.files?.[0], (url) => setBrandDefault((b) => ({ ...b, logo: url })))} />
                        </label>
                        {brandDefault.logo && (
                          <>
                            <img src={brandDefault.logo} alt="logo" className="h-8 w-8 object-contain rounded border border-amber-200" />
                            <button type="button" onClick={() => { const old = brandDefault.logo; setBrandDefault((b) => ({ ...b, logo: "" })); if (old && old !== brandDefaultOriginalLogo) deleteCloudImage(old); }} className="text-xs text-red-500 hover:underline">Remove</button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3 bg-[#FDF2E9] rounded-xl p-3">
                {brandDefault.logo && <img src={brandDefault.logo} alt={brandDefault.name} className="w-12 h-12 rounded-lg object-contain border border-[#E8DCCF] flex-shrink-0" />}
                <div className="text-sm min-w-0">
                  <p className="font-semibold text-[#D35400] truncate">{brandDefault.name}</p>
                  <p className="text-xs text-[#5D6D7E] truncate">{brandDefault.email}{brandDefault.phone ? ` · ${brandDefault.phone}` : ""}</p>
                  {brandDefault.address && <p className="text-xs text-[#5D6D7E] truncate">{brandDefault.address}</p>}
                </div>
              </div>
            )}
          </div>

          {/* Home Page / Platform Identity */}
          <div className="bg-white rounded-2xl shadow-md p-5 border border-amber-100 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="font-serif font-bold text-amber-900">🏠 Home Page Identity</h3>
              {!editingPlatform ? (
                <button onClick={() => setEditingPlatform(true)} className="text-xs text-[#D35400] font-medium hover:underline">✏️ Edit</button>
              ) : (
                <div className="flex gap-2">
                  <button onClick={savePlatformBrand} className="text-xs bg-[#D35400] text-white px-3 py-1 rounded-lg hover:bg-[#B94500]">Save</button>
                  <button onClick={() => { setEditingPlatform(false); fetchPlatformBrand(); }} className="text-xs border border-gray-300 text-gray-500 px-3 py-1 rounded-lg hover:bg-gray-50">Cancel</button>
                </div>
              )}
            </div>
            <p className="text-xs text-[#5D6D7E]">Name, logo and contact shown on the home page and global footer (independent of campaign branding).</p>
            {editingPlatform ? (
              <div className="space-y-2">
                {["name", "logo", "email", "phone", "address"].map((k) => (
                  <div key={k}>
                    <input type="text" value={platformBrand[k] || ""} onChange={(e) => setPlatformBrand((b) => ({ ...b, [k]: e.target.value }))}
                      placeholder={k === "name" ? "Platform name" : k === "logo" ? "Logo image URL (or upload below)" : k === "email" ? "Contact email" : k === "phone" ? "Phone number" : "Address"}
                      className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300 text-sm" />
                    {k === "logo" && (
                      <div className="flex items-center gap-2 mt-1">
                        <label className="text-xs text-[#D35400] font-medium cursor-pointer hover:underline">
                          📷 Upload logo
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadLogo(e.target.files?.[0], (url) => setPlatformBrand((b) => ({ ...b, logo: url })))} />
                        </label>
                        {platformBrand.logo && (
                          <>
                            <img src={platformBrand.logo} alt="logo" className="h-8 w-8 object-contain rounded border border-amber-200" />
                            <button type="button" onClick={() => { const old = platformBrand.logo; setPlatformBrand((b) => ({ ...b, logo: "" })); if (old && old !== platformOriginalLogo && old !== "/logo.svg") deleteCloudImage(old); }} className="text-xs text-red-500 hover:underline">Remove</button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3 bg-[#FDF2E9] rounded-xl p-3">
                {platformBrand.logo && <img src={platformBrand.logo} alt={platformBrand.name} className="w-12 h-12 rounded-lg object-contain border border-[#E8DCCF] flex-shrink-0" />}
                <div className="text-sm min-w-0">
                  <p className="font-semibold text-[#D35400] truncate">{platformBrand.name}</p>
                  <p className="text-xs text-[#5D6D7E] truncate">{platformBrand.email}{platformBrand.phone ? ` · ${platformBrand.phone}` : ""}</p>
                  {platformBrand.address && <p className="text-xs text-[#5D6D7E] truncate">{platformBrand.address}</p>}
                </div>
              </div>
            )}
          </div>

          {/* Payment Mode Toggle */}
          <div className="bg-white rounded-2xl shadow-md p-5 border border-amber-100">
            <h3 className="font-serif font-bold text-amber-900 mb-4">💳 Payment Mode</h3>
            <div className="flex gap-3">
              <button onClick={() => switchPaymentMode("cashfree")}
                className={`flex-1 py-3 rounded-xl font-semibold transition-all ${payMode === "cashfree" ? "bg-[#D35400] text-white shadow-md" : "bg-[#FDF2E9] text-[#D35400] border border-[#E8DCCF]"}`}>
                💳 Cashfree
              </button>
              <button onClick={() => switchPaymentMode("upi")}
                className={`flex-1 py-3 rounded-xl font-semibold transition-all ${payMode === "upi" ? "bg-[#D35400] text-white shadow-md" : "bg-[#FDF2E9] text-[#D35400] border border-[#E8DCCF]"}`}>
                📱 UPI / QR
              </button>
            </div>
          </div>

          {/* UPI Settings */}
          {payMode === "upi" && (
            <div className="bg-white rounded-2xl shadow-md p-5 border border-amber-100 space-y-3">
              <div className="flex justify-between items-center">
                <h3 className="font-serif font-bold text-amber-900">📱 UPI Details</h3>
                {upiId && !editingUpi && (
                  <div className="flex gap-2">
                    <button onClick={() => setEditingUpi(true)} className="text-xs text-[#D35400] font-medium hover:underline">✏️ Edit</button>
                    {confirmDeleteUpi ? (
                      <div className="flex gap-1.5 items-center">
                        <span className="text-xs text-red-500">Sure?</span>
                        <button onClick={deleteUpiDetails} className="text-xs bg-red-500 text-white px-2 py-0.5 rounded">Yes</button>
                        <button onClick={() => setConfirmDeleteUpi(false)} className="text-xs border border-gray-300 text-gray-500 px-2 py-0.5 rounded">No</button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirmDeleteUpi(true)} className="text-xs text-red-500 font-medium hover:underline">🗑 Delete</button>
                    )}
                  </div>
                )}
              </div>

              {/* Preview Mode */}
              {upiId && !editingUpi ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 bg-[#FDF2E9] rounded-xl p-3">
                    {qrImage && <img src={qrImage} alt="QR" className="w-20 h-20 rounded-lg border border-[#E8DCCF] object-contain" />}
                    <div className="space-y-1">
                      <div>
                        <p className="text-xs text-[#5D6D7E]">UPI ID</p>
                        <p className="font-semibold text-[#D35400]">{upiId}</p>
                      </div>
                      {whatsappNo && (
                        <div>
                          <p className="text-xs text-[#5D6D7E]">WhatsApp</p>
                          <p className="font-semibold text-[#D35400] text-sm">+{whatsappNo}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* Edit Mode */
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-amber-800 mb-1">UPI ID</label>
                    <input type="text" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="e.g. iskconujjain@upi"
                      className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-amber-800 mb-1">QR Code Image <span className="text-amber-400 font-normal">(shown to desktop donors to scan)</span></label>
                    <div className="flex items-center gap-2">
                      <label className="inline-block px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100">
                        📷 Upload QR
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadLogo(e.target.files?.[0], (url) => setQrImage(url))} />
                      </label>
                      {qrImage && (
                        <>
                          <img src={qrImage} alt="QR" className="h-12 w-12 object-contain rounded border border-amber-200" />
                          <button type="button" onClick={() => setQrImage("")} className="text-xs text-red-500 hover:underline">Remove</button>
                        </>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-amber-800 mb-1">WhatsApp Number (with country code)</label>
                    <input type="text" value={whatsappNo} onChange={(e) => setWhatsappNo(e.target.value)} placeholder="e.g. 917692932955 (ISKCON Ujjain)"
                      className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => { saveUpiDetails(); setEditingUpi(false); }}
                      className="flex-1 py-2.5 bg-[#D35400] text-white font-bold rounded-xl hover:bg-[#B94500] transition-all">
                      Save
                    </button>
                    {upiId && (
                      <button onClick={() => setEditingUpi(false)}
                        className="px-4 py-2.5 border border-[#E8DCCF] text-[#5D6D7E] font-medium rounded-xl hover:bg-[#FDF2E9] transition-all">
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 80G Form URL */}
          <div className="bg-white rounded-2xl shadow-md p-5 border border-amber-100 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="font-serif font-bold text-amber-900">🏛️ 80G Tax Receipt Form</h3>
              {saved80gUrl && !editing80g && (
                <div className="flex gap-2">
                  <button onClick={() => setEditing80g(true)} className="text-xs text-[#D35400] font-medium hover:underline">✏️ Edit</button>
                  {confirmDelete80g ? (
                    <div className="flex gap-1.5 items-center">
                      <span className="text-xs text-red-500">Sure?</span>
                      <button onClick={delete80gUrl} className="text-xs bg-red-500 text-white px-2 py-0.5 rounded">Yes</button>
                      <button onClick={() => setConfirmDelete80g(false)} className="text-xs border border-gray-300 text-gray-500 px-2 py-0.5 rounded">No</button>
                    </div>
                  ) : (
                    <button onClick={() => setConfirmDelete80g(true)} className="text-xs text-red-500 font-medium hover:underline">🗑 Delete</button>
                  )}
                </div>
              )}
            </div>

            {saved80gUrl && !editing80g ? (
              <div className="bg-[#FDF2E9] rounded-xl p-3">
                <p className="text-xs text-[#5D6D7E] mb-1">Form URL</p>
                <a href={saved80gUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[#D35400] font-medium hover:underline break-all">{saved80gUrl}</a>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-[#5D6D7E]">Link shown to donors after payment for claiming tax exemption. Leave empty to hide.</p>
                <input type="url" value={form80gUrl} onChange={(e) => setForm80gUrl(e.target.value)}
                  placeholder="e.g. https://forms.google.com/..."
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
                <div className="flex gap-2">
                  <button onClick={() => { save80gUrl(); setEditing80g(false); }}
                    className="flex-1 py-2.5 bg-[#D35400] text-white font-bold rounded-xl hover:bg-[#B94500] transition-all">
                    Save
                  </button>
                  {form80gUrl && (
                    <button onClick={() => { setEditing80g(false); fetchSettings(); }}
                      className="px-4 py-2.5 border border-[#E8DCCF] text-[#5D6D7E] font-medium rounded-xl hover:bg-[#FDF2E9] transition-all">
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Pending UPI Donations */}
          <div className="bg-white rounded-2xl shadow-md p-5 border border-amber-100 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="font-serif font-bold text-amber-900">⏳ Pending UPI Donations</h3>
              {pendingDonations.length > 0 && (
                <span className="bg-red-100 text-red-600 text-xs font-bold px-2.5 py-1 rounded-full">{pendingDonations.length}</span>
              )}
            </div>
            {!pendingDonations.length ? (
              <p className="text-[#5D6D7E] text-sm text-center py-3">No pending donations.</p>
            ) : (
              <div className="space-y-2">
                {pendingDonations.map((d) => (
                  <div key={d._id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-amber-50 rounded-xl border border-amber-200">
                    <div className="flex items-center gap-3 min-w-0">
                      {d.photoUrl ? (
                        <img src={d.photoUrl} alt={d.donorName} className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-500 flex-shrink-0">👤</div>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-amber-900 truncate">{d.donorName} — <span className="text-[#D35400] font-bold">₹{d.amount.toLocaleString("en-IN")}</span>{d.units ? <span className="text-xs text-amber-600"> ({Math.round(d.units).toLocaleString("en-IN")} units)</span> : null}</p>
                        <p className="text-xs text-[#5D6D7E]">{d.campaignId?.title || "Campaign"} · {new Date(d.createdAt).toLocaleString("en-IN")}</p>
                        {d.donorPhone && <p className="text-xs text-[#5D6D7E]">📱 {d.donorPhone}</p>}
                        {d.donorEmail && <p className="text-xs text-[#5D6D7E] truncate">✉️ {d.donorEmail}</p>}
                      </div>
                    </div>
                    <div className="flex gap-2 flex-wrap items-center">
                      <label className={`text-xs font-medium inline-flex items-center gap-1 ${photoBusyId === d._id ? "text-amber-400" : "text-amber-700 cursor-pointer hover:underline"}`}>
                        {photoBusyId === d._id ? <><span className="w-3 h-3 border-2 border-amber-300 border-t-amber-600 rounded-full animate-spin" /> Uploading...</> : (d.photoUrl ? "Replace photo" : "📷 Add photo")}
                        <input type="file" accept="image/*" className="hidden" disabled={photoBusyId === d._id} onChange={(e) => uploadDonationPhoto(d._id, e.target.files?.[0])} />
                      </label>
                      {d.photoUrl && photoBusyId !== d._id && <button onClick={() => removeDonationPhoto(d._id)} className="text-xs text-red-500 hover:underline">Remove</button>}
                      <button onClick={() => approveDonation(d._id)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-green-500 text-white hover:bg-green-600 transition">✅ Approve</button>
                      <button onClick={() => rejectDonation(d._id)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-red-300 text-red-600 hover:bg-red-50 transition">❌ Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Manual Donation Entry — for offline/cash donations */}
          <div className="bg-white rounded-2xl shadow-md p-5 border border-amber-100 space-y-3">
            <h3 className="font-serif font-bold text-amber-900 mb-2">✍️ Record Offline Donation</h3>
            <p className="text-xs text-[#5D6D7E]">For cash or other offline donations not captured automatically.</p>
            <select value={manualDonation.campaignId} onChange={(e) => setManualDonation({ ...manualDonation, campaignId: e.target.value })}
              className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400">
              <option value="">Select Campaign</option>
              {campaigns.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
            </select>
            <input type="text" value={manualDonation.donorName} onChange={(e) => setManualDonation({ ...manualDonation, donorName: e.target.value })}
              placeholder="Donor Name" className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
            <input type="email" value={manualDonation.donorEmail} onChange={(e) => setManualDonation({ ...manualDonation, donorEmail: e.target.value })}
              placeholder="Donor Email (optional)" className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
            <input type="number" min="1" value={manualDonation.amount} onChange={(e) => setManualDonation({ ...manualDonation, amount: e.target.value })}
              placeholder="Amount (₹)" className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
            <input type="number" min="0" value={manualDonation.units} onChange={(e) => setManualDonation({ ...manualDonation, units: e.target.value })}
              placeholder="Units (optional — for quantity campaigns)" className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
            <input type="text" value={manualDonation.transactionId} onChange={(e) => setManualDonation({ ...manualDonation, transactionId: e.target.value })}
              placeholder="UPI Transaction ID (optional)" className="w-full px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-amber-300" />
            <button onClick={recordManualDonation}
              className="w-full py-2.5 bg-[#D35400] text-white font-bold rounded-xl hover:bg-[#B94500] transition-all">
              Record Donation
            </button>
          </div>
        </div>
      )}

      {tab === "tiers" && analytics && (
        <div className="space-y-6">
          {(() => {
            const tiers = [
              { badge: "🏆", label: "Platinum", color: "border-purple-300 bg-purple-50", textColor: "text-purple-700", min: 100001 },
              { badge: "🥇", label: "Gold", color: "border-yellow-300 bg-yellow-50", textColor: "text-yellow-700", min: 51001 },
              { badge: "🥈", label: "Silver", color: "border-gray-300 bg-gray-50", textColor: "text-gray-700", min: 21001 },
              { badge: "🥉", label: "Bronze", color: "border-orange-300 bg-orange-50", textColor: "text-orange-700", min: 5001 },
            ];
            const allDonors = analytics.topDonors.map((d) => ({ name: d._id, amount: d.totalAmount, count: d.count }));

            return tiers.map((tier) => {
              const tierDonors = allDonors.filter((d) => {
                const nextTier = tiers[tiers.indexOf(tier) - 1];
                return d.amount >= tier.min && (!nextTier || d.amount < nextTier.min);
              });

              return (
                <div key={tier.label} className={`rounded-2xl shadow-md border p-5 ${tier.color}`}>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className={`font-serif font-bold text-lg ${tier.textColor}`}>
                      {tier.badge} {tier.label} Donors
                    </h3>
                    <span className={`text-xs font-semibold px-3 py-1 rounded-full border ${tier.color} ${tier.textColor}`}>
                      ₹{tier.min.toLocaleString("en-IN")}+
                    </span>
                  </div>
                  {tierDonors.length ? (
                    <div className="space-y-2">
                      {tierDonors.map((d) => (
                        <div key={d.name} className="flex items-center justify-between py-2 px-3 bg-white/70 rounded-xl">
                          <div>
                            <span className={`font-medium ${tier.textColor}`}>{d.name}</span>
                            <span className="text-gray-400 text-xs ml-2">({d.count} donation{d.count > 1 ? "s" : ""})</span>
                          </div>
                          <span className={`font-bold ${tier.textColor}`}>₹{d.amount.toLocaleString("en-IN")}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-400 text-sm text-center py-3">No donors in this tier yet.</p>
                  )}
                </div>
              );
            });
          })()}

          {/* Tier Perks */}
          <div className="bg-white rounded-2xl shadow-md p-5 border border-amber-100">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-serif font-bold text-amber-900">🎁 Tier Perks</h3>
              {!editingTierPerks ? (
                <button onClick={() => setEditingTierPerks(true)} className="text-xs text-[#D35400] font-medium hover:underline">✏️ Edit Perks</button>
              ) : (
                <div className="flex gap-2">
                  <button onClick={saveTierPerks} className="text-xs bg-[#D35400] text-white px-3 py-1 rounded-lg hover:bg-[#B94500]">Save</button>
                  <button onClick={() => { setEditingTierPerks(false); fetchTierPerks(); }} className="text-xs border border-gray-300 text-gray-500 px-3 py-1 rounded-lg hover:bg-gray-50">Cancel</button>
                </div>
              )}
            </div>
            <div className="space-y-4">
              {[
                { key: "platinum", badge: "🏆", label: "Platinum", color: "border-purple-200 bg-purple-50", textColor: "text-purple-700" },
                { key: "gold", badge: "🥇", label: "Gold", color: "border-yellow-200 bg-yellow-50", textColor: "text-yellow-700" },
                { key: "silver", badge: "🥈", label: "Silver", color: "border-gray-200 bg-gray-50", textColor: "text-gray-600" },
                { key: "bronze", badge: "🥉", label: "Bronze", color: "border-orange-200 bg-orange-50", textColor: "text-orange-700" },
              ].map((t) => (
                <div key={t.key} className={`rounded-xl border p-3 ${t.color}`}>
                  <p className={`font-semibold text-sm mb-2 ${t.textColor}`}>{t.badge} {t.label} Perks</p>
                  {tierPerks[t.key]?.length > 0 ? (
                    <ul className="space-y-1">
                      {tierPerks[t.key].map((perk, idx) => (
                        <li key={idx} className="flex items-center justify-between text-sm text-gray-700">
                          <span>• {perk}</span>
                          {editingTierPerks && (
                            <button onClick={() => removePerk(t.key, idx)} className="text-red-400 hover:text-red-600 text-xs ml-2">✕</button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-gray-400 text-xs">{editingTierPerks ? "Add perks below" : "No perks added yet"}</p>
                  )}
                  {editingTierPerks && (
                    <div className="flex gap-2 mt-2">
                      <input type="text" value={perkInput[t.key]} onChange={(e) => setPerkInput((p) => ({ ...p, [t.key]: e.target.value }))}
                        placeholder="e.g. Priority darshan"
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addPerk(t.key); } }}
                        className="flex-1 px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-400" />
                      <button onClick={() => addPerk(t.key)} className="px-3 py-1.5 text-xs bg-white border border-gray-300 rounded-lg hover:bg-gray-50">Add</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Summary */}
          <div className="bg-white rounded-2xl shadow-md p-5 border border-amber-100">
            <h3 className="font-serif font-bold text-amber-900 mb-3">📊 Tier Summary</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { badge: "🏆", label: "Platinum", min: 100001, color: "text-purple-700" },
                { badge: "🥇", label: "Gold", min: 51001, color: "text-yellow-700" },
                { badge: "🥈", label: "Silver", min: 21001, color: "text-gray-600" },
                { badge: "🥉", label: "Bronze", min: 5001, color: "text-orange-700" },
              ].map((t) => {
                const count = analytics.topDonors.filter((d) => {
                  const tiers = [100001, 51001, 21001, 5001];
                  const idx = tiers.indexOf(t.min);
                  return d.totalAmount >= t.min && (idx === 0 || d.totalAmount < tiers[idx - 1]);
                }).length;
                return (
                  <div key={t.label} className="text-center p-3 bg-amber-50 rounded-xl">
                    <p className="text-2xl">{t.badge}</p>
                    <p className={`font-bold text-lg ${t.color}`}>{count}</p>
                    <p className="text-xs text-gray-500">{t.label}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === "tiers" && !analytics && (
        <div className="text-center py-20 text-amber-400">Loading donor tiers...</div>
      )}

      {tab === "analytics" && analytics && (
        <div className="space-y-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-amber-100 text-center shadow-sm">
              <p className="text-xl sm:text-3xl font-bold text-amber-800 break-words">₹{analytics.total.totalAmount.toLocaleString("en-IN")}</p>
              <p className="text-xs text-amber-500 mt-1 uppercase tracking-wider">Total Collected</p>
            </div>
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-amber-100 text-center shadow-sm">
              <p className="text-xl sm:text-3xl font-bold text-amber-800 break-words">{analytics.total.totalDonors}</p>
              <p className="text-xs text-amber-500 mt-1 uppercase tracking-wider">Total Donations</p>
            </div>
          </div>

          {/* Daily Trend */}
          <div className="bg-white rounded-2xl p-5 border border-amber-100 shadow-sm">
            <h3 className="font-serif font-bold text-amber-900 mb-4">📈 Daily Donations (Last 30 Days)</h3>
            {analytics.dailyDonations.length ? (
              <div className="space-y-2">
                {analytics.dailyDonations.map((d) => {
                  const maxAmt = Math.max(...analytics.dailyDonations.map((x) => x.amount));
                  const pct = (d.amount / maxAmt) * 100;
                  return (
                    <div key={d._id} className="flex items-center gap-3">
                      <span className="text-xs text-amber-500 w-20 flex-shrink-0">{d._id.slice(5)}</span>
                      <div className="flex-1 bg-amber-50 rounded-full h-5 overflow-hidden">
                        <div className="bg-gradient-to-r from-amber-400 to-orange-500 h-5 rounded-full flex items-center justify-end pr-2 transition-all" style={{ width: `${pct}%` }}>
                          <span className="text-[10px] text-white font-bold">{d.count}</span>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-amber-700 w-20 text-right">₹{d.amount.toLocaleString("en-IN")}</span>
                    </div>
                  );
                })}
              </div>
            ) : <p className="text-amber-400 text-sm">No donations in the last 30 days.</p>}
          </div>

          {/* Top Campaigns */}
          <div className="bg-white rounded-2xl p-5 border border-amber-100 shadow-sm">
            <h3 className="font-serif font-bold text-amber-900 mb-3">🏛️ Top Campaigns</h3>
            <div className="space-y-2">
              {analytics.topCampaigns.map((c, i) => (
                <div key={c._id} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-amber-50 transition">
                  <div className="flex items-center gap-2">
                    <span className="text-amber-400 font-bold text-sm">#{i + 1}</span>
                    <span className="text-amber-900 font-medium">{c.title}</span>
                  </div>
                  <span className="text-amber-700 font-bold text-sm">₹{c.collectedAmount.toLocaleString("en-IN")}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Top Donors with Campaign Filter */}
          <div className="bg-white rounded-2xl p-5 border border-amber-100 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h3 className="font-serif font-bold text-amber-900">🏆 Top Donors</h3>
              <select
                value={donorFilter}
                onChange={(e) => setDonorFilter(e.target.value)}
                className="px-3 py-2 border border-amber-200 rounded-lg bg-amber-50/50 text-sm text-amber-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <option value="all">All Campaigns</option>
                {(analytics.topCampaigns || []).map((c) => (
                  <option key={c._id} value={c._id}>{c.title}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              {(donorFilter === "all"
                ? analytics.topDonors.map((d) => ({ name: d._id, amount: d.totalAmount, count: d.count }))
                : (analytics.donorsByCampaign?.find((c) => c.campaignId === donorFilter)?.donors || []).map((d) => ({ name: d._id, amount: d.totalAmount, count: d.count }))
              ).map((d, i) => {
                const tier = d.amount >= 100001 ? { badge: "🏆", label: "Platinum", color: "bg-purple-100 text-purple-700 border-purple-200" }
                  : d.amount >= 51001 ? { badge: "🥇", label: "Gold", color: "bg-yellow-100 text-yellow-700 border-yellow-200" }
                  : d.amount >= 21001 ? { badge: "🥈", label: "Silver", color: "bg-gray-100 text-gray-600 border-gray-200" }
                  : d.amount >= 5001 ? { badge: "🥉", label: "Bronze", color: "bg-orange-100 text-orange-700 border-orange-200" }
                  : null;
                return (
                <div key={d.name} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-amber-50 transition">
                  <div className="flex items-center gap-2">
                    <span className={`w-7 h-7 flex items-center justify-center rounded-full text-xs font-bold ${
                      i === 0 ? "bg-yellow-100 text-yellow-700" : i === 1 ? "bg-gray-100 text-gray-600" : i === 2 ? "bg-orange-100 text-orange-700" : "bg-amber-50 text-amber-500"
                    }`}>{i + 1}</span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-amber-900 font-medium">{d.name}</span>
                      {tier && <span className={`text-[10px] px-1.5 py-0.5 rounded-full border font-semibold ${tier.color}`}>{tier.badge} {tier.label}</span>}
                      {d.count > 1 && <span className="text-amber-400 text-xs">({d.count} donations)</span>}
                    </div>
                  </div>
                  <span className="text-amber-700 font-bold">₹{d.amount.toLocaleString("en-IN")}</span>
                </div>
                );
              })}
              {donorFilter !== "all" && !(analytics.donorsByCampaign?.find((c) => c.campaignId === donorFilter)?.donors?.length) && (
                <p className="text-amber-400 text-sm text-center py-3">No donors for this campaign.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "analytics" && !analytics && (
        <div className="text-center py-20 text-amber-400">Loading analytics...</div>
      )}
    </div>
  );
}
