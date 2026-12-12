import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import Loader from "../components/Loader";
import { useToast } from "../components/Toast";
import { useBrand, resolveBrand } from "../brand";

export default function CampaignDetail({ id, onBack }) {
  const toast = useToast();
  const navigate = useNavigate();
  const { brand, defaultBrand, setActiveBrand } = useBrand();
  const [campaign, setCampaign] = useState(null);
  const [donors, setDonors] = useState([]);
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [donorPhone, setDonorPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [qty, setQty] = useState("");
  const [unitsToRecord, setUnitsToRecord] = useState(0);
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoToken, setPhotoToken] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [paymentMode, setPaymentMode] = useState("cashfree");
  const [upiDetails, setUpiDetails] = useState({ upiId: "", qrImage: "", whatsappNo: "" });
  const [showQr, setShowQr] = useState(false);
  const [paidAck, setPaidAck] = useState(false);
  const [recording, setRecording] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [distSlide, setDistSlide] = useState(0);
  const touchStart = { current: 0 };
  const mouseStart = { current: 0, dragging: false };

  const fetchCampaign = () => api.get(`/campaign/${id}`)
    .then(({ data }) => setCampaign(data))
    .catch(() => setCampaign("not_found"));
  const fetchDonors = () => api.get(`/donors/${id}`).then(({ data }) => setDonors(data));
  const fetchPaymentMode = () => api.get("/settings/payment-mode").then(({ data }) => {
    setPaymentMode(data.mode);
    setUpiDetails({ upiId: data.upiId, qrImage: data.qrImage, whatsappNo: data.whatsappNo });
  });
  useEffect(() => { fetchCampaign(); fetchDonors(); fetchPaymentMode(); }, [id]);

  // Auto-rotate slideshow every 4 seconds
  useEffect(() => {
    if (!campaign || !campaign.images?.length || campaign.images.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((i) => (i + 1) % campaign.images.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [campaign]);

  // Auto-rotate the distribution-photos slideshow
  useEffect(() => {
    if (!campaign || campaign === "not_found") return;
    const n = campaign.distributionImages?.length || 0;
    if (n <= 1) return;
    const timer = setInterval(() => setDistSlide((i) => (i + 1) % n), 4000);
    return () => clearInterval(timer);
  }, [campaign]);

  // Make the page (nav/footer/messages) render with this campaign's brand
  useEffect(() => {
    if (campaign && campaign !== "not_found") {
      setActiveBrand(resolveBrand(defaultBrand, campaign.branding));
    }
    return () => setActiveBrand(null);
  }, [campaign, defaultBrand, setActiveBrand]);

  // Pre-select the highest quick-donate preset by default
  useEffect(() => {
    if (!campaign || campaign === "not_found") return;
    if (campaign.goalType === "quantity") {
      const p = campaign.presets?.length ? campaign.presets : [1, 5, 11, 21];
      setQty(String(Math.max(...p)));
      setAmount("");
    } else {
      const t = campaign.targetAmount;
      const p = campaign.presets?.length ? campaign.presets
        : t <= 10000 ? [101, 501, 1001, 2501]
        : t <= 50000 ? [1001, 2501, 5001, 11001]
        : t <= 200000 ? [5001, 11001, 21001, 51001]
        : t <= 400000 ? [11001, 21001, 51001, 100001]
        : [25001, 51001, 100001, 251001];
      setAmount(String(Math.max(...p)));
    }
  }, [campaign]);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const { data } = await api.post("/upload", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setPhotoUrl(data.url);
      setPhotoToken(data.deleteToken || "");
    } catch { toast.error("Photo upload failed."); }
    finally { setUploadingPhoto(false); e.target.value = ""; }
  };

  // Remove a just-uploaded photo (before the donation is submitted) and delete it from Cloudinary
  const removePhoto = async () => {
    const url = photoUrl, token = photoToken;
    setPhotoUrl(""); setPhotoToken("");
    if (url && token) { try { await api.post("/delete-upload", { url, deleteToken: token }); } catch { /* ignore */ } }
  };

  const handleDonate = async () => {
    if (!isAnonymous && !donorName.trim()) { setMessage("Please enter your name."); return; }
    if (donorPhone.length !== 10) { setMessage("Please enter a valid 10-digit phone number."); return; }

    const isQty = campaign.goalType === "quantity";
    const unitPrice = campaign.unitPrice || 0;
    const unitName = campaign.unitLabel || "units";
    let val, unitsVal;

    if (isQty) {
      if (qty && Number(qty) > 0) {
        unitsVal = Number(qty);
        val = unitsVal * unitPrice;
      } else if (campaign.allowCustomAmount && Number(amount) > 0) {
        val = Number(amount);
        unitsVal = unitPrice > 0 ? val / unitPrice : 0;
      } else {
        setMessage(`Choose how many ${unitName}${campaign.allowCustomAmount ? " or enter an amount" : ""}.`); return;
      }
    } else {
      val = Number(amount);
      unitsVal = 0;
      if (!val || val < 1) { setMessage("Enter a valid amount (min ₹1)."); return; }
    }

    const finalName = isAnonymous ? "Anonymous" : donorName.trim();

    if (paymentMode === "upi") {
      // Record only when the user confirms payment in the QR modal
      setAmount(String(val));
      setUnitsToRecord(unitsVal);
      setPaidAck(false);
      setRecording(false);
      setShowQr(true);
      return;
    }

    setLoading(true); setMessage("");
    try {
      const { data: order } = await api.post("/create-order", {
        amount: val, campaignId: id, donorName: finalName, donorEmail: donorEmail.trim(), donorPhone: donorPhone.trim(),
      });

      const cashfree = window.Cashfree({
        mode: import.meta.env.VITE_CASHFREE_ENV === "production" ? "production" : "sandbox",
      });

      await cashfree.checkout({
        paymentSessionId: order.paymentSessionId,
        redirectTarget: "_self",
      });
    } catch (err) {
      setMessage(err?.response?.data?.error || "Something went wrong. Please try again.");
    }
    finally { setLoading(false); }
  };



  if (!campaign) return <Loader message="Loading campaign details..." />;

  if (campaign === "not_found") {
    return (
      <div className="max-w-md mx-auto text-center py-20 animate-fade-up">
        <div className="text-6xl mb-4">🙏</div>
        <h1 className="text-2xl font-serif font-bold text-[#7B241C] mb-2">Campaign Not Found</h1>
        <p className="text-[#5D6D7E] mb-6">This campaign may have been removed or doesn't exist.</p>
        <button onClick={onBack} className="px-6 py-3 text-white font-semibold rounded-xl glow-btn" style={{ background: "linear-gradient(135deg, #D35400, #E67E22)" }}>
          Back to Home
        </button>
      </div>
    );
  }

  const isQty = campaign.goalType === "quantity";
  const unit = campaign.unitLabel || "units";
  const unitPrice = campaign.unitPrice || 0;
  // Distinct donation amounts (donors already sorted desc) → medal by amount, so equal amounts get the same tag
  const donorAmounts = [...new Set(donors.map((x) => x.amount))];
  // Per-campaign UPI override, falling back to the global UPI settings for any blank field
  const resolvedUpi = {
    upiId: campaign.upi?.upiId || upiDetails.upiId,
    qrImage: campaign.upi?.qrImage || upiDetails.qrImage,
    whatsappNo: campaign.upi?.whatsappNo || upiDetails.whatsappNo,
  };
  const progress = isQty
    ? Math.min(((campaign.collectedUnits || 0) / (campaign.targetUnits || 1)) * 100, 100)
    : Math.min((campaign.collectedAmount / campaign.targetAmount) * 100, 100);
  const isCompleted = isQty
    ? (campaign.collectedUnits || 0) >= (campaign.targetUnits || 0)
    : campaign.collectedAmount >= campaign.targetAmount;

  return (
    <>
    <div className="animate-fade-up">
      <button onClick={onBack} className="text-[#D35400] mb-5 hover:text-[#7B241C] flex items-center gap-2 transition-colors group">
        <span className="bg-[#FDF2E9] group-hover:bg-[#FADBD8] w-7 h-7 rounded-full flex items-center justify-center transition-colors">←</span>
        <span className="text-sm font-medium">All Campaigns</span>
      </button>

      <div className="max-w-xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-[#E8DCCF]">
          {(() => {
            const allImages = campaign.images?.length ? campaign.images : [campaign.image];
            return (
              <div className="relative h-64 sm:h-72 bg-black cursor-grab active:cursor-grabbing select-none"
                onTouchStart={(e) => { touchStart.current = e.touches[0].clientX; }}
                onTouchEnd={(e) => {
                  const diff = touchStart.current - e.changedTouches[0].clientX;
                  if (Math.abs(diff) > 50) {
                    setSlideIndex((i) => diff > 0 ? (i + 1) % allImages.length : (i - 1 + allImages.length) % allImages.length);
                  }
                }}
                onMouseDown={(e) => { mouseStart.current = e.clientX; mouseStart.dragging = true; }}
                onMouseUp={(e) => {
                  if (!mouseStart.dragging) return;
                  mouseStart.dragging = false;
                  const diff = mouseStart.current - e.clientX;
                  if (Math.abs(diff) > 50) {
                    setSlideIndex((i) => diff > 0 ? (i + 1) % allImages.length : (i - 1 + allImages.length) % allImages.length);
                  }
                }}
                onMouseLeave={() => { mouseStart.dragging = false; }}>
                <img src={allImages[slideIndex] || campaign.image} alt={campaign.title} className="w-full h-full object-contain transition-opacity duration-700"
                  onError={(e) => { e.target.src = "https://placehold.co/800x400/FDF2E9/D35400?text=🙏"; }} />
                {allImages.length > 1 && (
                  <span className="absolute top-3 right-3 bg-black/40 backdrop-blur-sm text-white text-xs font-medium px-2.5 py-1 rounded-full">
                    {slideIndex + 1} / {allImages.length}
                  </span>
                )}
              </div>
            );
          })()}

          <div className="px-4 sm:px-6 pt-5 pb-1">
            <div className="flex items-start gap-3">
              <div className="w-1 self-stretch bg-gradient-to-b from-[#D35400] to-[#E67E22] rounded-full flex-shrink-0" />
              <h1 className="text-2xl font-serif font-bold text-[#7B241C] leading-tight tracking-wide">{campaign.title}</h1>
            </div>
          </div>
          </div>

          <div className="p-4 sm:p-6 space-y-5">
            <p className="text-[#5D6D7E] leading-relaxed whitespace-pre-line"
              dangerouslySetInnerHTML={{
                __html: campaign.description
                  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
                  .replace(/\*\*(.+?)\*\*/g, '<strong style="color:#7B241C;">$1</strong>')
                  .replace(/\*(.+?)\*/g, '<em>$1</em>')
                  .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" style="color:#D35400;text-decoration:underline;word-break:break-all;">$1</a>')
              }}
            />

            {/* Progress */}
            <div className="bg-[#FDF2E9] rounded-2xl p-4 sm:p-5 border border-[#E8DCCF]">
              <div className="flex justify-between items-end mb-3 gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] text-[#5D6D7E] uppercase tracking-[0.15em] font-semibold">Raised</p>
                  {isQty ? (
                    <p className="text-xl sm:text-2xl font-serif font-bold text-[#D35400] truncate">{Math.round(campaign.collectedUnits || 0).toLocaleString("en-IN")} <span className="text-sm">{unit}</span></p>
                  ) : (
                    <p className="text-xl sm:text-2xl font-serif font-bold text-[#D35400] truncate">₹{campaign.collectedAmount.toLocaleString("en-IN")}</p>
                  )}
                </div>
                <div className="text-center min-w-0">
                  <p className="text-[10px] text-[#5D6D7E] uppercase tracking-[0.15em] font-semibold">Remaining</p>
                  {isQty ? (
                    <p className="text-base sm:text-lg font-serif font-semibold text-[#7B241C] truncate">{Math.max((campaign.targetUnits || 0) - Math.round(campaign.collectedUnits || 0), 0).toLocaleString("en-IN")} {unit}</p>
                  ) : (
                    <p className="text-base sm:text-lg font-serif font-semibold text-[#7B241C] truncate">₹{Math.max(campaign.targetAmount - campaign.collectedAmount, 0).toLocaleString("en-IN")}</p>
                  )}
                </div>
                <div className="text-right min-w-0">
                  <p className="text-[10px] text-[#5D6D7E] uppercase tracking-[0.15em] font-semibold">Goal</p>
                  {isQty ? (
                    <p className="text-base sm:text-lg font-serif font-semibold text-[#5D6D7E] truncate">{(campaign.targetUnits || 0).toLocaleString("en-IN")} {unit}</p>
                  ) : (
                    <p className="text-base sm:text-lg font-serif font-semibold text-[#5D6D7E] truncate">₹{campaign.targetAmount.toLocaleString("en-IN")}</p>
                  )}
                </div>
              </div>
              <div className="w-full bg-[#E8DCCF]/50 rounded-full h-3 overflow-hidden">
                <div className="h-3 rounded-full transition-all duration-1000 relative" style={{ width: `${progress}%`, background: "linear-gradient(90deg, #D35400, #E67E22)" }}>
                  <div className="absolute right-0 top-0 w-3 h-3 bg-white rounded-full shadow-md animate-pulse" />
                </div>
              </div>
              <p className="text-xs text-[#5D6D7E] mt-2 text-center font-medium">{progress.toFixed(1)}% funded</p>
            </div>

            {isCompleted ? (
              <div className="text-center py-6 bg-green-50 rounded-2xl border border-green-200/50">
                <div className="text-4xl mb-2">🎉</div>
                <p className="text-green-700 font-bold text-lg">Campaign Fully Funded!</p>
                <p className="text-green-600/70 mt-1">Hare Krishna! Thank you to all donors.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-3">
                  {campaign.allowAnonymous && (
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={isAnonymous} onChange={(e) => { setIsAnonymous(e.target.checked); if (e.target.checked) setDonorName(""); }}
                        className="w-4 h-4 rounded border-[#E8DCCF] text-[#D35400] focus:ring-[#D35400]" />
                      <span className="text-sm text-[#5D6D7E]">Donate Anonymously</span>
                    </label>
                  )}
                  {!isAnonymous && (
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#D35400]/50">👤</span>
                      <input type="text" placeholder="Your name" value={donorName} onChange={(e) => setDonorName(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 border border-[#E8DCCF] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#D35400] focus:border-transparent placeholder-[#BDC3C7] transition-all" />
                    </div>
                  )}
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#D35400]/50">📱</span>
                    <input type="tel" inputMode="numeric" maxLength={10} placeholder="10-digit phone number (required)" value={donorPhone} onChange={(e) => setDonorPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      className="w-full pl-11 pr-4 py-3 border border-[#E8DCCF] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#D35400] focus:border-transparent placeholder-[#BDC3C7] transition-all" />
                  </div>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#D35400]/50">✉️</span>
                    <input type="email" placeholder="Email – optional (for receipt)" value={donorEmail} onChange={(e) => setDonorEmail(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 border border-[#E8DCCF] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#D35400] focus:border-transparent placeholder-[#BDC3C7] transition-all" />
                  </div>
                </div>

                {isQty ? (
                  <>
                    <p className="text-sm text-[#5D6D7E] text-center">Each <span className="font-semibold text-[#17202A]">{unit}</span> = <span className="font-bold text-[#D35400]">₹{unitPrice.toLocaleString("en-IN")}</span></p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(campaign.presets?.length ? campaign.presets : [1, 5, 11, 21]).map((q) => (
                        <button key={q} onClick={() => { setQty(String(q)); setAmount(""); }}
                          className={`py-2.5 text-xs sm:text-sm font-semibold rounded-xl border-2 transition-all duration-200 ${
                            qty === String(q)
                              ? "border-[#D35400] bg-[#D35400] text-white shadow-md scale-105"
                              : "border-[#E8DCCF] text-[#D35400] hover:border-[#D35400] hover:bg-[#FDF2E9]"
                          }`}>
                          {q} {unit}
                          <span className="block text-[10px] font-normal opacity-80">₹{(q * unitPrice).toLocaleString("en-IN")}</span>
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input type="number" min="1" placeholder={`Number of ${unit}`} value={qty}
                        onChange={(e) => { setQty(e.target.value); setAmount(""); }}
                        className="flex-1 px-4 py-3.5 border border-[#E8DCCF] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#D35400] placeholder-[#BDC3C7] text-lg font-semibold text-[#17202A] transition-all" />
                      {campaign.allowCustomAmount && (
                        <div className="relative flex-1">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#D35400] font-bold">₹</span>
                          <input type="number" min="1" placeholder="Or custom amount" value={amount}
                            onChange={(e) => { setAmount(e.target.value); setQty(""); }}
                            className="w-full pl-10 pr-4 py-3.5 border border-[#E8DCCF] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#D35400] placeholder-[#BDC3C7] text-lg font-semibold text-[#17202A] transition-all" />
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(campaign.presets?.length ? campaign.presets : (() => {
                        const t = campaign.targetAmount;
                        if (t <= 10000) return [101, 501, 1001, 2501];
                        if (t <= 50000) return [1001, 2501, 5001, 11001];
                        if (t <= 200000) return [5001, 11001, 21001, 51001];
                        if (t <= 400000) return [11001, 21001, 51001, 100001];
                        return [25001, 51001, 100001, 251001];
                      })()).map((val) => (
                        <button key={val} onClick={() => setAmount(String(val))}
                          className={`py-2.5 text-xs sm:text-sm font-semibold rounded-xl border-2 transition-all duration-200 ${
                            amount === String(val)
                              ? "border-[#D35400] bg-[#D35400] text-white shadow-md scale-105"
                              : "border-[#E8DCCF] text-[#D35400] hover:border-[#D35400] hover:bg-[#FDF2E9]"
                          }`}>
                          ₹{val.toLocaleString("en-IN")}
                        </button>
                      ))}
                    </div>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#D35400] font-bold">₹</span>
                      <input type="number" min="1" placeholder="Custom amount" value={amount} onChange={(e) => setAmount(e.target.value)}
                        className="w-full pl-10 pr-4 py-3.5 border border-[#E8DCCF] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#D35400] placeholder-[#BDC3C7] text-lg font-semibold text-[#17202A] transition-all" />
                    </div>
                  </>
                )}

                {/* Optional donor photo */}
                <div className="space-y-2">
                  <label className="block text-sm text-[#5D6D7E]">Add your photo <span className="text-[#BDC3C7]">(optional, shown after approval)</span></label>
                  {photoUrl ? (
                    <div className="flex items-center gap-3">
                      <img src={photoUrl} alt="Your photo" className="w-14 h-14 rounded-full object-cover border border-[#E8DCCF]" />
                      <button onClick={removePhoto} className="text-xs text-red-500 hover:underline">Remove</button>
                    </div>
                  ) : (
                    <label className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium cursor-pointer transition-all ${uploadingPhoto ? "bg-[#FDF2E9] text-[#BDC3C7] border-[#E8DCCF]" : "border-[#E8DCCF] text-[#D35400] hover:bg-[#FDF2E9]"}`}>
                      {uploadingPhoto ? "Uploading..." : "📷 Upload photo"}
                      <input type="file" accept="image/*" className="hidden" disabled={uploadingPhoto} onChange={handlePhotoUpload} />
                    </label>
                  )}
                </div>

                <button onClick={handleDonate} disabled={loading || uploadingPhoto}
                  className="w-full px-7 py-3.5 text-white font-bold rounded-xl disabled:opacity-50 transition-all glow-btn text-lg"
                  style={{ background: "linear-gradient(135deg, #D35400, #E67E22)" }}>
                  {loading ? <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto" /> : "Donate Now"}
                </button>

                <p className="text-center text-xs text-[#BDC3C7] flex items-center justify-center gap-2">🔒 100% Safe &amp; Secure Donation</p>
              </div>
            )}

            {message && (
              <div className={`text-center py-3 px-4 rounded-xl ${message.includes("Hare") || message.includes("receipt") ? "bg-green-50 border border-green-200 text-green-700" : "bg-red-50 border border-red-200 text-red-600"}`}>
                <p className="font-medium text-sm">{message}</p>
              </div>
            )}

            {/* Share */}
            <div className="pt-2 border-t border-[#E8DCCF]">
              <p className="text-xs text-[#5D6D7E] text-center mb-2 font-medium">Share this campaign</p>
              <div className="flex justify-center gap-3">
                <button onClick={() => {
                  const raised = campaign.collectedAmount.toLocaleString("en-IN");
                  const goal = campaign.targetAmount.toLocaleString("en-IN");
                  const pct = Math.min((campaign.collectedAmount / campaign.targetAmount) * 100, 100).toFixed(0);
                  const link = window.location.href;

                  let text;
                  if (campaign.shareMessage) {
                    text = campaign.shareMessage
                      .replace(/\{title\}/g, campaign.title)
                      .replace(/\{link\}/g, link)
                      .replace(/\{raised\}/g, `₹${raised}`)
                      .replace(/\{goal\}/g, `₹${goal}`)
                      .replace(/\{percent\}/g, `${pct}%`);
                  } else {
                    text = `🙏 *Hare Krishna!*\n\n` +
                      `I'd like to share a wonderful seva opportunity with you.\n\n` +
                      `*${campaign.title}*\n` +
                      `${campaign.description.slice(0, 150)}${campaign.description.length > 150 ? "..." : ""}\n\n` +
                      `📊 *₹${raised}* raised of ₹${goal} goal (${pct}%)\n\n` +
                      `Every contribution counts. Please support this cause:\n` +
                      `👉 ${link}\n\n` +
                      `_"If you simply give some contribution to spreading this Krishna consciousness movement, you get a permanent credit."_ — Srila Prabhupada`;
                  }
                  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
                }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-green-500 text-white text-sm font-medium rounded-full hover:bg-green-600 transition-all shadow-sm">💬 WhatsApp</button>
                <button onClick={() => { navigator.clipboard.writeText(window.location.href); toast.success("Link copied!"); }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#FDF2E9] text-[#D35400] text-sm font-medium rounded-full hover:bg-[#FADBD8] transition-all border border-[#E8DCCF]">🔗 Copy Link</button>
              </div>
            </div>
          </div>
        </div>

        {/* Distribution / Seva-in-action slideshow (crossfade, with captions) */}
        {campaign.distributionImages?.length > 0 && (() => {
          const items = campaign.distributionImages.map((d) => (typeof d === "string" ? { url: d, caption: "" } : d));
          const cur = distSlide % items.length;
          return (
            <div className="bg-white rounded-3xl shadow-xl p-5 sm:p-6 border border-[#E8DCCF]">
              <h2 className="font-serif font-bold text-[#17202A] mb-3 flex items-center gap-2 text-lg tracking-wide">📸 Seva in Action</h2>
              <div className="relative h-56 sm:h-72 rounded-2xl overflow-hidden bg-black">
                {items.map((it, idx) => (
                  <img key={idx} src={it.url} alt={it.caption || "Distribution"}
                    className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-700 ease-in-out ${idx === cur ? "opacity-100" : "opacity-0"}`}
                    onError={(e) => { e.target.src = "https://placehold.co/800x400/FDF2E9/D35400?text=🙏"; }} />
                ))}
                {items[cur].caption && (
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-4 pt-10 pb-7 z-10 pointer-events-none">
                    <p className="text-white text-sm font-medium flex items-center gap-1.5">📍 {items[cur].caption}</p>
                  </div>
                )}
                {items.length > 1 && (
                  <>
                    <button onClick={() => setDistSlide((i) => (i - 1 + items.length) % items.length)} aria-label="Previous"
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 z-20">‹</button>
                    <button onClick={() => setDistSlide((i) => (i + 1) % items.length)} aria-label="Next"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 z-20">›</button>
                    <span className="absolute top-3 right-3 bg-black/40 backdrop-blur-sm text-white text-xs font-medium px-2.5 py-1 rounded-full z-20">{cur + 1} / {items.length}</span>
                    <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5 z-20">
                      {items.map((_, idx) => (
                        <button key={idx} onClick={() => setDistSlide(idx)} aria-label={`Slide ${idx + 1}`}
                          className={`h-2 rounded-full transition-all ${idx === cur ? "bg-white w-4" : "bg-white/50 w-2"}`} />
                      ))}
                    </div>
                  </>
                )}
              </div>
              <p className="text-xs text-[#5D6D7E] mt-3 text-center">Glimpses of the seva made possible by generous donors like you. 🙏</p>
            </div>
          );
        })()}

        {/* Top Donors */}
        {donors.length > 0 && (
          <div className="bg-white rounded-3xl shadow-xl p-6 border border-[#E8DCCF]">
            <h2 className="font-serif font-bold text-[#17202A] mb-4 flex items-center gap-2 text-lg tracking-wide">🏆 Top Donors</h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-4">
              {donors.map((d, i) => {
                const rank = donorAmounts.indexOf(d.amount);
                const medal = rank === 0 ? "🥇" : rank === 1 ? "🥈" : rank === 2 ? "🥉" : null;
                return (
                  <div key={d.donorName} className="flex flex-col items-center text-center gap-1.5">
                    <div className="relative">
                      {d.photoUrl ? (
                        <img src={d.photoUrl} alt={d.donorName} className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-[#E8DCCF] shadow-sm" />
                      ) : (
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#FDF2E9] border-2 border-[#E8DCCF] flex items-center justify-center text-2xl font-serif font-bold text-[#D35400]">
                          {d.donorName?.charAt(0)?.toUpperCase() || "🙏"}
                        </div>
                      )}
                      {medal && <span className="absolute -top-1 -right-1 text-lg drop-shadow">{medal}</span>}
                    </div>
                    <span className="text-xs font-medium text-[#17202A] leading-tight line-clamp-2">{d.donorName}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* UPI/QR Modal */}
      {showQr && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start sm:items-center justify-center p-4 overflow-y-auto" onClick={() => setShowQr(false)}>
          <div className="bg-white rounded-2xl max-w-sm w-full p-4 sm:p-6 space-y-3 animate-fade-up my-4 sm:my-8" onClick={(e) => e.stopPropagation()}>
            <div className="text-center">
              <h3 className="text-base sm:text-lg font-serif font-bold text-[#7B241C]">Donate via UPI</h3>
              <p className="text-[#5D6D7E] text-xs sm:text-sm mt-1">Donate <span className="font-bold text-[#D35400]">₹{Number(amount).toLocaleString("en-IN")}</span>{isQty && unitsToRecord ? <span> for {Math.round(unitsToRecord).toLocaleString("en-IN")} {unit}</span> : null}</p>
            </div>

            {resolvedUpi.upiId && (
              <a href={`upi://pay?pa=${encodeURIComponent(resolvedUpi.upiId)}&pn=${encodeURIComponent(brand.name || "Donation")}&am=${Number(amount)}&cu=INR`}
                className="w-full py-4 text-white font-bold rounded-2xl flex items-center justify-center gap-2 text-lg ring-2 ring-[#D35400]/40 animate-pay-pulse"
                style={{ background: "linear-gradient(135deg, #D35400, #E67E22)" }}>
                📲 Donate using UPI app
              </a>
            )}

            {resolvedUpi.qrImage && (
              <div className="text-center pt-1">
                <p className="text-xs text-[#5D6D7E] mb-2">On a desktop? Scan this QR from your phone</p>
                <img src={resolvedUpi.qrImage} alt="UPI QR Code" className="w-40 h-40 sm:w-44 sm:h-44 mx-auto rounded-xl border border-[#E8DCCF]" />
              </div>
            )}

            {resolvedUpi.upiId && (
              <div className="text-center">
                <p className="text-xs text-[#5D6D7E] mb-1">or pay to UPI ID</p>
                <div className="flex items-center justify-center gap-2">
                  <code className="bg-[#FDF2E9] px-3 py-1.5 rounded-lg text-[#D35400] font-semibold text-sm">{resolvedUpi.upiId}</code>
                  <button onClick={() => { navigator.clipboard.writeText(resolvedUpi.upiId); toast.success("UPI ID copied!"); }}
                    className="text-xs text-[#D35400] hover:underline">Copy</button>
                </div>
              </div>
            )}

            <label className="flex items-start gap-2 cursor-pointer bg-[#FDF2E9] rounded-xl p-3">
              <input type="checkbox" checked={paidAck} onChange={(e) => setPaidAck(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-[#E8DCCF] text-[#D35400] focus:ring-[#D35400]" />
              <span className="text-sm text-[#5D6D7E]">I have completed the payment.</span>
            </label>

            <button disabled={!paidAck || recording} onClick={async () => {
              setRecording(true);
              try {
                const finalName = isAnonymous ? "Anonymous" : donorName.trim();
                await api.post("/record-upi-donation", {
                  campaignId: id, donorName: finalName, donorEmail: donorEmail.trim(), donorPhone,
                  amount: Number(amount), units: unitsToRecord, photoUrl,
                });
                setShowQr(false);
                navigate(`/thank-you?campaign_id=${id}&amt=${Number(amount)}&nm=${encodeURIComponent(finalName)}`);
              } catch { toast.error("Failed to record donation."); setRecording(false); }
            }}
              className="w-full py-3 text-white font-bold rounded-xl transition-all text-base disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              style={{ background: "#7B241C" }}>
              {recording ? <><span className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Confirming...</> : "Confirm"}
            </button>

            <button onClick={() => setShowQr(false)}
              className="w-full py-2 text-[#5D6D7E] text-sm hover:underline transition-all">
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  );
}
