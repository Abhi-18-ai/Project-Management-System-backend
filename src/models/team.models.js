import mongoose from "mongoose";
const id = (ref) => ({ type: mongoose.Schema.Types.ObjectId, ref, required: true, index: true });

export const PERMISSIONS = ["project:create", "project:update", "task:create", "task:assign", "task:delete"];

const teamSchema = new mongoose.Schema(
  { name: { type: String, required: true, trim: true, maxlength: 100 }, description: { type: String, default: "" }, owner: id("User") },
  { timestamps: true },
);
const memberSchema = new mongoose.Schema(
  { team: id("Team"), user: id("User"), permissions: [{ type: String, enum: PERMISSIONS }] },
  { timestamps: true },
);
memberSchema.index({ team: 1, user: 1 }, { unique: true });
const auditSchema = new mongoose.Schema(
  { team: id("Team"), actor: id("User"), target: id("User"), action: String, permissions: [String] },
  { timestamps: true },
);

export const Team = mongoose.model("Team", teamSchema);
export const TeamMember = mongoose.model("TeamMember", memberSchema);
export const AuditLog = mongoose.model("AuditLog", auditSchema);