import nodemailer from "nodemailer";

const nodemailerTransporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT || 465),
    secure: process.env.EMAIL_SECURE === "true",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

const transporter = {
    async sendMail(mailOptions) {
        if (process.env.RESEND_API_KEY) {
            const res = await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${process.env.RESEND_API_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    from: process.env.RESEND_FROM || "Nova Wallet <onboarding@resend.dev>",
                    to: Array.isArray(mailOptions.to) ? mailOptions.to : [mailOptions.to],
                    subject: mailOptions.subject,
                    html: mailOptions.html,
                    text: mailOptions.text
                })
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.message || "Resend API error");
            }
            return data;
        }
        return nodemailerTransporter.sendMail(mailOptions);
    }
};

export default transporter;