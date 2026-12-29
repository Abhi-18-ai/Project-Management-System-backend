import {Router} from "express";
import { createProject , getProjects ,getProject , updateProject,deleteProject} from "../controllers/project.controller.js";
import authenticate from "../middlewares/authenticate.js";
import requireProjectRole from "../middlewares/projectAccess.middleware.js";



const router = Router();

router.post("/", authenticate, createProject); // Create a new project (requires authentication)
router.get("/", authenticate, getProjects); // Get all projects for the authenticated user
router.get("/:projectId", authenticate, requireProjectRole(), getProject);
router.patch("/:projectId", authenticate, requireProjectRole("manager"), updateProject);
router.delete("/:projectId", authenticate, requireProjectRole("owner"), deleteProject); // Delete a specific project by ID



export default router;



