import mongoose from "mongoose";
import {
  Team,
  TeamMember,
  AuditLog,
  PERMISSIONS,
} from "../models/team.models.js";
import User from "../models/user.model.js";
import { syncTeam } from "../services/team.service.js";
import { emitToUser } from "../socket.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import createNotification from "../services/notification.service.js";

const send = (res, data, status = 200) =>
  res.status(status).json(new ApiResponse(status, data, "OK"));

const load = async (req, adminOnly) => {
  const { teamId } = req.params;
  const team =
    mongoose.isValidObjectId(teamId) && (await Team.findById(teamId));
  if (!team) throw new ApiError(404, "Team not found");
  const admin = team.owner.equals(req.user._id);
  if (
    !admin &&
    (adminOnly ||
      !(await TeamMember.exists({ team: teamId, user: req.user._id })))
  )
    throw new ApiError(403, "Not allowed");
  return team;
};

export const createTeam = async (req, res) => {
  if (req.user.role !== "admin")
    throw new ApiError(403, "Only admins can create teams");
  const { name, description } = req.body;
  if (typeof name !== "string" || !name.trim())
    throw new ApiError(400, "Team name is required");
  send(
    res,
    await Team.create({
      name,
      description: String(description || ""),
      owner: req.user._id,
    }),
    201,
  );
};

export const getTeams = async (req, res) => {
  const ids = await TeamMember.find({ user: req.user._id }).distinct("team");
  send(
    res,
    await Team.find({ $or: [{ owner: req.user._id }, { _id: { $in: ids } }] }),
  );
};

export const getMembers = async (req, res) => {
  const team = await load(req);
  send(
    res,
    await TeamMember.find({ team: team._id }).populate(
      "user",
      "username email",
    ),
  );
};

const NOTICE = {
  member_added: [
    "Added to a team",
    (name) => `You were added to the team "${name}".`,
  ],
  member_removed: [
    "Removed from a team",
    (name) => `You were removed from the team "${name}".`,
  ],
  permissions_updated: [
    "Permissions updated",
    (name) => `Your permissions in "${name}" were changed.`,
  ],
};

const changed = async (req, team, userId, action, event, permissions = []) => {
  await syncTeam(team._id);
  await AuditLog.create({
    team: team._id,
    actor: req.user._id,
    target: userId,
    action,
    permissions,
  });
  const [title, message] = NOTICE[action];
  await createNotification({
    recipientId: userId,
    actorId: req.user._id,
    type: action === "permissions_updated" ? "permission_updated" : action,
    title,
    message: message(team.name),
    resourceType: "team",
    resourceId: team._id,
  });
  emitToUser(userId.toString(), event, { teamId: team._id });
};

export const addMember = async (req, res) => {
  const team = await load(req, true);
  const user = await User.findOne({
    email: String(req.body.email || "")
      .toLowerCase()
      .trim(),
  });
  if (!user) throw new ApiError(404, "No user with this email");
  if (
    team.owner.equals(user._id) ||
    (await TeamMember.exists({ team: team._id, user: user._id }))
  )
    throw new ApiError(409, "Already in this team");
  await TeamMember.create({ team: team._id, user: user._id });
  await changed(req, team, user._id, "member_added", "team:memberAdded");
  send(res, null, 201);
};

export const removeMember = async (req, res) => {
  const team = await load(req, true);
  const member = await TeamMember.findOneAndDelete({
    team: team._id,
    user: req.params.userId,
  });
  if (!member) throw new ApiError(404, "Member not found");
  await changed(req, team, member.user, "member_removed", "team:memberRemoved");
  send(res, null);
};

export const setPermissions = async (req, res) => {
  const team = await load(req, true);
  const { permissions } = req.body;
  if (
    !Array.isArray(permissions) ||
    permissions.some((p) => !PERMISSIONS.includes(p))
  )
    throw new ApiError(400, "Invalid permissions");
  const member = await TeamMember.findOneAndUpdate(
    { team: team._id, user: req.params.userId },
    { permissions },
  );
  if (!member) throw new ApiError(404, "Member not found");
  await changed(
    req,
    team,
    member.user,
    "permissions_updated",
    "permission:updated",
    permissions,
  );
  send(res, null);
};
