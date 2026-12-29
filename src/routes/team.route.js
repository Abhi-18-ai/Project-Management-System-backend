import { Router } from "express";
import authenticate from "../middlewares/authenticate.js";
import { createTeam, getTeams, getMembers, addMember, removeMember, setPermissions } from "../controllers/team.controller.js";

const router = Router();
router.use(authenticate);
router.route("/").post(createTeam).get(getTeams);
router.route("/:teamId/members").get(getMembers).post(addMember);
router.delete("/:teamId/members/:userId", removeMember);
router.put("/:teamId/permissions/:userId", setPermissions);
export default router;