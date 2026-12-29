import { Team, TeamMember } from "../models/team.models.js";
import Project from "../models/project.model.js";
import ProjectMember from "../models/projectMember.model.js";
import ApiError from "../utils/ApiError.js";

export const teamForCreate = async (teamId, userId) => {
  const team = await Team.findById(teamId);
  if (!team) throw new ApiError(404, "Team not found");
  if (!team.owner.equals(userId) && !(await TeamMember.exists({ team: teamId, user: userId, permissions: "project:create" })))
    throw new ApiError(403, "You cannot create projects in this team");
  return team;
};

// Mirrors team members into each team project, so existing project checks keep working.
export const syncTeam = async (teamId) => {
  const projects = await Project.find({ team: teamId }).distinct("_id");
  const members = await TeamMember.find({ team: teamId });
  await ProjectMember.deleteMany({ project: { $in: projects } });
  await ProjectMember.insertMany(projects.flatMap((project) =>
    members.map((m) => ({ project, user: m.user, role: m.permissions.length ? "manager" : "member" }))));
};