import mongoose from "mongoose";
import Project from "../models/project.model.js";
import ProjectMember from "../models/projectMember.model.js";
import { Team, TeamMember } from "../models/team.models.js";
import { emitToUser } from "../socket.js";
import ApiError from "../utils/ApiError.js";

// Permission needed by a delegated user for this request.
const needed = (method, path, body = {}) => {
  if (method === "GET" || path.endsWith("/comments")) return [];
  if (path === "/") return [method === "DELETE" ? "admin" : "project:update"];
  if (path.startsWith("/members")) return ["admin"];
  if (path.endsWith("/assignee")) return ["task:assign"];
  if (method === "DELETE") return ["task:delete"];
  const list = method === "POST" ? ["task:create"] : [];
  if (body.assignedTo) list.push("task:assign");
  return list;
};

const eventName = (method, path) =>
  path.endsWith("/comments") ? "comment:created" : method === "POST" && path === "/tasks" ? "task:created" : "task:updated";

export default async function teamGate(req, res, next) {
  const { projectId } = req.params;
  if (!mongoose.isValidObjectId(projectId)) return next();
  const project = await Project.findById(projectId).lean();
  if (!project) return next();
  const { method, path, user } = req;

  if (project.team) {
    const team = await Team.findById(project.team);
    if (!team?.owner.equals(user._id)) {
      const member = await TeamMember.findOne({ team: project.team, user: user._id });
      if (!member) throw new ApiError(403, "You are not in this team");
      if (needed(method, path, req.body).some((p) => !member.permissions.includes(p)))
        throw new ApiError(403, "You don't have permission for this action");
    }
  }

  if (method !== "GET") {
    res.on("finish", async () => {
      if (res.statusCode >= 300) return;
      const members = await ProjectMember.find({ project: projectId }).distinct("user").catch(() => []);
      [project.owner, ...members].forEach((id) => emitToUser(id.toString(), eventName(method, path), { projectId }));
    });
  }
  next();
}