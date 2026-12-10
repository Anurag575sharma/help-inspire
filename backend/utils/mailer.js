const nodemailer = require("nodemailer");

function buildHtml({ donorName, amount, campaignTitle, paymentId, brand }) {
  brand = brand || {};
  const brandName = brand.name || "Inspire HELP";
  const brandPhone = brand.phone || "+91 76929 32955";
  const brandEmail = brand.email || process.env.EMAIL_USER || "";
  const brandAddress = brand.address || "";
  const date = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  return `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; background: #fffbeb; border: 1px solid #f59e0b; border-radius: 12px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #D35400, #E67E22); padding: 20px; text-align: center;">
        <h1 style="color: #fff; margin: 0; font-size: 20px;">🙏 Hare Krishna, ${donorName}!</h1>
        <p style="color: #fff; opacity: 0.8; margin: 6px 0 0; font-size: 13px;">Thank you for your generous contribution</p>
      </div>
      <div style="padding: 20px;">
        <p style="color: #5D6D7E; font-size: 14px; line-height: 1.6; margin: 0 0 16px;">
          We are grateful for your kind contribution to <strong style="color: #7B241C;">${campaignTitle}</strong>.
          Your support helps us continue our mission of serving the community. Thank you for being a part of this journey.
        </p>
        <div style="background: #fff; border: 1px solid #E8DCCF; border-radius: 8px; padding: 14px; margin: 0 0 16px;">
          <p style="color: #7B241C; font-weight: bold; font-size: 14px; margin: 0 0 10px;">Donation Details</p>
          <p style="margin: 0; padding: 5px 0; font-size: 13px; color: #5D6D7E; border-bottom: 1px solid #f0e8dd;"><strong>Donor:</strong> ${donorName}</p>
          <p style="margin: 0; padding: 5px 0; font-size: 13px; color: #5D6D7E; border-bottom: 1px solid #f0e8dd;"><strong>Amount:</strong> <span style="color: #D35400; font-size: 16px; font-weight: bold;">₹${amount.toLocaleString("en-IN")}</span></p>
          <p style="margin: 0; padding: 5px 0; font-size: 13px; color: #5D6D7E; border-bottom: 1px solid #f0e8dd;"><strong>Campaign:</strong> ${campaignTitle}</p>
          <p style="margin: 0; padding: 5px 0; font-size: 11px; color: #5D6D7E; border-bottom: 1px solid #f0e8dd; word-break: break-all;"><strong>Payment ID:</strong> ${paymentId}</p>
          <p style="margin: 0; padding: 5px 0; font-size: 13px; color: #5D6D7E;"><strong>Date:</strong> ${date}</p>
        </div>
        <p style="color: #7B241C; font-style: italic; font-size: 12px; text-align: center; margin: 0; line-height: 1.5;">
          "If you simply give some contribution to spreading this Krishna consciousness movement, you get a permanent credit."
          <br/><strong>— Srila Prabhupada</strong>
        </p>
      </div>
      <div style="background: #7B241C; padding: 12px; text-align: center; color: #FADBD8; font-size: 11px;">
        <p style="margin: 0;">${brandName}${brandAddress ? " · " + brandAddress : ""}</p>
        <p style="margin: 3px 0 0;">📞 ${brandPhone} · ✉️ ${brandEmail}</p>
      </div>
    </div>
  `;
}

async function sendDonationReceipt({ donorName, donorEmail, amount, campaignTitle, paymentId, brand }) {
  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.log("No email provider configured, skipping receipt.");
      return;
    }

    const brandName = (brand && brand.name) || "Inspire HELP";

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });

    await transporter.sendMail({
      from: `"${brandName}" <${process.env.EMAIL_USER}>`,
      to: donorEmail,
      subject: `🙏 Hare Krishna! Donation Receipt – ₹${amount.toLocaleString("en-IN")}`,
      html: buildHtml({ donorName, amount, campaignTitle, paymentId, brand }),
    });

    console.log("Receipt sent via SMTP");
  } catch (err) {
    console.error("Email sending failed");
  }
}

module.exports = { sendDonationReceipt };
