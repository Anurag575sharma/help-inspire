import { useNavigate, useSearchParams } from "react-router-dom";
import { useState, useEffect } from "react";
import api from "../api";
import { useBrand, resolveBrand } from "../brand";

export default function ThankYou() {
  const navigate = useNavigate();
  const { brand, defaultBrand, setActiveBrand } = useBrand();
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("order_id");
  const campaignId = searchParams.get("campaign_id");
  const amt = searchParams.get("amt");
  const nm = searchParams.get("nm");
  const [status, setStatus] = useState("verifying");
  const [emailSent, setEmailSent] = useState(false);
  const [form80gUrl, setForm80gUrl] = useState("");
  const [campaignTitle, setCampaignTitle] = useState("");
  const [campaignWa, setCampaignWa] = useState("");
  const [globalWa, setGlobalWa] = useState("");

  // Render the thank-you page with the campaign's brand
  useEffect(() => {
    if (!campaignId) return;
    api.get(`/campaign/${campaignId}`).then(({ data }) => { setActiveBrand(resolveBrand(defaultBrand, data.branding)); setCampaignTitle(data.title || ""); setCampaignWa(data.upi?.whatsappNo || ""); }).catch(() => {});
    return () => setActiveBrand(null);
  }, [campaignId, defaultBrand, setActiveBrand]);

  useEffect(() => {
    api.get("/settings/payment-mode").then(({ data }) => { setForm80gUrl(data.form80gUrl || ""); setGlobalWa(data.whatsappNo || ""); }).catch(() => {});

    // UPI flow — no order_id, already recorded
    if (!orderId) {
      if (campaignId) { setStatus("success"); return; }
      setStatus("error");
      return;
    }

    // Cashfree flow — verify with backend
    api.post("/verify-payment", { orderId })
      .then(({ data }) => {
        setStatus("success");
        setEmailSent(data.emailSent);
      })
      .catch(() => setStatus("failed"));
  }, [orderId]);

  if (status === "verifying") {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-5 animate-fade-up">
        <div className="w-16 h-16 border-4 border-[#FDF2E9] border-t-[#D35400] rounded-full animate-spin" />
        <p className="text-[#5D6D7E] font-medium">Verifying your payment...</p>
      </div>
    );
  }

  if (status === "failed" || status === "error") {
    return (
      <div className="max-w-md mx-auto text-center py-20 animate-fade-up">
        <div className="text-6xl mb-4">😔</div>
        <h1 className="text-2xl font-serif font-bold text-[#7B241C] mb-2">Payment Issue</h1>
        <p className="text-[#5D6D7E] mb-6">
          {status === "error" ? "Invalid payment link." : "We couldn't verify your payment. If money was deducted, it will be refunded automatically."}
        </p>
        <button onClick={() => navigate("/")}
          className="px-6 py-3 text-white font-semibold rounded-xl transition-all glow-btn"
          style={{ background: "linear-gradient(135deg, #D35400, #E67E22)" }}>
          Back to Home
        </button>
      </div>
    );
  }

  const waNumber = campaignWa || globalWa || "917692932955";
  const waMsg = `🙏 Hare Krishna!\n\nI just donated ₹${Number(amt || 0).toLocaleString("en-IN")} for "${campaignTitle}" at ${brand.name}.\n\nName: ${nm || "Donor"}\n\nAttaching the transaction screenshot.`;

  return (
    <div className="max-w-md mx-auto text-center py-16 animate-fade-up">
      <div className="text-7xl mb-4 animate-float">🙏</div>
      <h1 className="text-3xl font-serif font-bold text-[#7B241C] mb-3">Hare Krishna!</h1>
      <p className="text-xl text-[#D35400] font-semibold mb-2">Thank you for your generous contribution to {brand.name}</p>
      <p className="text-[#5D6D7E] mb-2">
        Your contribution makes a real difference. May Lord Krishna bless you abundantly.
      </p>
      {!orderId && (
        <p className="text-[#D35400] text-sm bg-[#FDF2E9] rounded-xl px-4 py-2 mb-2 border border-[#E8DCCF]">
          ⏳ Your donation will be visible on the website after verification.
        </p>
      )}
      {!orderId && campaignId && (
        <div className="mt-4 mb-6 bg-green-50 rounded-2xl p-4 border border-green-200">
          <p className="text-sm text-[#5D6D7E] mb-3">Please send your payment screenshot on WhatsApp so we can verify your donation faster.</p>
          <a href={`https://wa.me/${waNumber}?text=${encodeURIComponent(waMsg)}`} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 w-full px-5 py-3 bg-green-500 hover:bg-green-600 text-white font-semibold rounded-xl transition-all shadow-sm">
            💬 Send transaction screenshot on WhatsApp
          </a>
        </div>
      )}
      {emailSent && (
        <p className="text-[#5D6D7E] text-sm mb-6">📧 A receipt has been sent to your email.</p>
      )}

      <div className="bg-[#FDF2E9] rounded-2xl p-5 border border-[#E8DCCF] mb-8 text-left">
        <p className="text-[#7B241C] font-serif italic text-sm leading-relaxed text-center">
          "If you simply give some contribution to spreading this Krishna consciousness movement,
          you get a permanent credit. It will never be lost."
        </p>
        <p className="text-[#D35400]/60 text-xs text-center mt-2 font-semibold">— Srila Prabhupada</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        {campaignId && (
          <button onClick={() => navigate(`/campaign/${campaignId}`)}
            className="px-6 py-3 text-white font-semibold rounded-xl transition-all glow-btn"
            style={{ background: "linear-gradient(135deg, #D35400, #E67E22)" }}>
            Donate Again
          </button>
        )}
        <button onClick={() => navigate("/")}
          className="px-6 py-3 text-[#D35400] font-semibold rounded-xl border-2 border-[#E8DCCF] hover:bg-[#FDF2E9] transition-all">
          Explore Campaigns
        </button>
      </div>

      {/* 80G Tax Receipt */}
      {form80gUrl && (
        <div className="mt-6 bg-white rounded-2xl p-4 border border-[#E8DCCF]">
          <p className="text-sm text-[#5D6D7E] mb-2">Want a tax exemption receipt under 80G?</p>
          <a href={form80gUrl}
            target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#7B241C] bg-[#FDF2E9] hover:bg-[#FADBD8] rounded-full border border-[#E8DCCF] transition-all">
            🏛️ Get 80G Tax Receipt
          </a>
        </div>
      )}

      {/* Share Campaign */}
      {campaignId && (
        <div className="mt-4 bg-white rounded-2xl p-4 border border-[#E8DCCF]">
          <p className="text-sm text-[#5D6D7E] mb-3">Spread the word — help us reach more people</p>
          <div className="flex justify-center gap-3">
            <button onClick={() => {
              const link = `${window.location.origin}/campaign/${campaignId}`;
              const text = `🙏 I just contributed to a wonderful cause! You can help too:\n\n👉 ${link}`;
              window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
            }}
              className="flex items-center gap-1.5 px-4 py-2 bg-green-500 text-white text-sm font-medium rounded-full hover:bg-green-600 transition-all shadow-sm">
              💬 WhatsApp
            </button>
            <button onClick={() => {
              navigator.clipboard.writeText(`${window.location.origin}/campaign/${campaignId}`);
              // toast not available here, use inline feedback
              const btn = document.activeElement;
              const orig = btn.textContent;
              btn.textContent = "✅ Copied!";
              setTimeout(() => { btn.textContent = orig; }, 2000);
            }}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#FDF2E9] text-[#D35400] text-sm font-medium rounded-full hover:bg-[#FADBD8] transition-all border border-[#E8DCCF]">
              🔗 Copy Link
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
