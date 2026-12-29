import {Router} from "express";
import authenticate from "../middlewares/authenticate.js";
import requireProjectRole from "../middlewares/projectAccess.middleware.js";
import { addProjectMember , getProjectMembers ,updateProjectMemberRole ,removeProjectMember } from "../controllers/projectMember.controller.js";

const router = Router();

router.post("/:projectId/members", authenticate, requireProjectRole("owner"), addProjectMember); // Add a member to a project (requires authentication and project ownership)
router.get("/:projectId/members", authenticate, requireProjectRole(), getProjectMembers); // Get project members
router.patch("/:projectId/members/:userId", authenticate, requireProjectRole("owner"), updateProjectMemberRole); // Update project member role
router.delete("/:projectId/members/:userId", authenticate, requireProjectRole("owner"), removeProjectMember); // Remove project member


export default router;


