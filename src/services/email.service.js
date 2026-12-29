import nodemailer from "nodemailer";
import env from "../config/env.js";

export const sendResetEmail = async (to, token) => {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });
  const link = `${env.clientUrl}/reset-password/${token}`;

  await transporter.sendMail({
    from: `"Project Manager" <${process.env.EMAIL_USER}>`,
    to,
    subject: "Reset your password",
    html: `<p>Click to reset your password. This link expires in 15 minutes.</p>
           <p><a href="${link}">Reset password</a></p>`,
  });
};