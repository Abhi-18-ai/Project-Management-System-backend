import Project from "../models/project.model.js";
import { getCache, setCache, deleteCache } from "../utils/cache.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/AsyncHandler.js";
import ProjectMember from "../models/projectMember.model.js";
import { teamForCreate, syncTeam } from "../services/team.service.js";
import mongoose from "mongoose";

// Create a new project
const createProject = asyncHandler(async (req, res) => {
  // const { name, description } = req.body;
  const { name, description, teamId } = req.body;

  // Validate project name
  // if (!name || !name.trim()) {
  //   throw new ApiError(400, "Project name is required");
  // }

  if (typeof name !== "string" || !name.trim()) {
    throw new ApiError(400, "Project name must be a non-empty string");
  }

  if (description !== undefined && typeof description !== "string") {
    throw new ApiError(400, "Project description must be a string");
  }
  // Validate teamId if provided
  if (teamId && !mongoose.isValidObjectId(teamId)) {
    throw new ApiError(400, "Invalid team ID");
  }
  const team = teamId ? await teamForCreate(teamId, req.user._id) : null;
  // Create project
  const project = await Project.create({
    name: name.trim(),
    description: description?.trim() || "",
    owner: req.user._id,
    team: teamId || null,
  });
  if (team) await syncTeam(team._id);
  await deleteCache(`projects:owner:${req.user._id}`);
  res
    .status(201)
    .json(new ApiResponse(201, project, "Project created successfully"));
});

//get projects
// const getProjects = asyncHandler(async (req, res) => {
//   const cacheKey = `projects:owner:${req.user._id}`;

//   // Try to read projects from Redis.
//   const cachedProjects = await getCache(cacheKey);

//   if (cachedProjects !== null) {
//     return res
//       .status(200)
//       .json(
//         new ApiResponse(200, cachedProjects, "Projects fetched successfully"),
//       );
//   }
//   // Cache miss: fetch projects from MongoDB.
//   const projects = await Project.find({
//     owner: req.user._id,
//   }).sort({
//     createdAt: -1,
//   });
//   //  Store the result in Redis for 60 seconds.
//   await setCache(cacheKey, projects, 60);
//   //  Return the same API response format.
//   res
//     .status(200)
//     .json(new ApiResponse(200, projects, "Projects fetched successfully"));
// });

// //GET /api/v1/projects/:projectId
// const getProject = asyncHandler(async (req, res) => {
//   res
//     .status(200)
//     .json(new ApiResponse(200, req.project, "Project fetched successfully"));
// });
const getProjects = asyncHandler(async (req, res) => {
  const memberships = await ProjectMember.find({ user: req.user._id }).lean();
  const roles = new Map(memberships.map((m) => [m.project.toString(), m.role]));
  const projects = await Project.find({
    $or: [{ owner: req.user._id }, { _id: { $in: [...roles.keys()] } }],
  })
    .sort({ createdAt: -1 })
    .lean();
  const data = projects.map((p) => ({
    ...p,
    role: p.owner.equals(req.user._id) ? "owner" : roles.get(p._id.toString()),
  }));
  res
    .status(200)
    .json(new ApiResponse(200, data, "Projects fetched successfully"));
});

const getProject = asyncHandler(async (req, res) => {
  res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { ...req.project.toObject(), role: req.role },
        "Project fetched successfully",
      ),
    );
});

//update project
const updateProject = asyncHandler(async (req, res) => {
  const { name, description, status } = req.body;

  if (name === undefined && description === undefined && status === undefined) {
    throw new ApiError(400, "At least one field is required to update");
  }

  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim()) {
      throw new ApiError(400, "Project name must be a non-empty string");
    }
  }

  if (description !== undefined && typeof description !== "string") {
    throw new ApiError(400, "Project description must be a string");
  }

  if (
    status !== undefined &&
    !["active", "completed", "archived"].includes(status)
  ) {
    throw new ApiError(400, "Invalid project status");
  }
  if (name !== undefined) {
    req.project.name = name.trim();
  }

  if (description !== undefined) {
    req.project.description = description.trim();
  }

  if (status !== undefined) {
    req.project.status = status;
  }

  await req.project.save();

  // await deleteCache(`projects:owner:${req.user._id}`);
  await deleteCache(`projects:owner:${req.project.owner.toString()}`);

  res
    .status(200)
    .json(new ApiResponse(200, req.project, "Project updated successfully"));
});

//delete project
const deleteProject = asyncHandler(async (req, res) => {
  const ownerId = req.project.owner.toString();
  await req.project.deleteOne();
  // await deleteCache(`projects:owner:${req.user._id}`);

  await deleteCache(`projects:owner:${ownerId}`);
  res
    .status(200)
    .json(new ApiResponse(200, null, "Project deleted successfully"));
});
export { createProject, getProjects, getProject, updateProject, deleteProject };
