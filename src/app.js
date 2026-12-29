import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import env from "./config/env.js";
import ErrorHandler from "./middlewares/ErrorHandler.middleware.js";
import notFound from "./middlewares/notFound.middleware.js";
import { rateLimit } from "express-rate-limit";
import authRoutes from "./routes/auth.route.js";

const app = express();
app.set("trust proxy", 1);
const router = express.Router();

app.use(helmet()); // Set security-related HTTP headers
app.use(           // Enable CORS for requests from the client URL
  cors({
    origin: env.clientUrl,
    credentials: true,
  }),
);
app.use(cookieParser()); // Parse cookies from incoming requests
app.use(morgan("dev"));  // Log HTTP requests in development mode

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

//healthcheck routes
import healthcheck from "./routes/healthcheck.route.js";
app.use(env.basicRoute, healthcheck);

// Rate limiting middleware to limit the number of requests from a single IP address
const limiter = (limit) =>
  rateLimit({
    windowMs: 10 * 60 * 1000, // 10 minutes
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Too many attempts. Try again in 10 minutes." },
  });
// auth routes
app.use(env.basicRoute + "/auth/login", limiter(10));
app.use(env.basicRoute + "/auth/register", limiter(10));
app.use(env.basicRoute + "/auth/forgot-password", limiter(5));
app.use(env.basicRoute + "/auth/reset-password", limiter(5));
app.use(env.basicRoute + "/auth", authRoutes);       
app.use(env.basicRoute + "/teams", teamRoutes)


// permission routes
app.use(env.basicRoute + "/projects/:projectId", authenticate, teamGate);
//project routes
import projectRoutes from "./routes/project.route.js";
app.use(env.basicRoute + "/projects", projectRoutes);

//project member routes
import projectMemberRoutes from "./routes/projectMember.route.js";
app.use(env.basicRoute + "/projects", projectMemberRoutes);

//task routes
import taskRoutes from "./routes/task.route.js";
app.use(env.basicRoute + "/projects", taskRoutes);

//comment routes
import commentRoutes from "./routes/comment.route.js";
app.use(env.basicRoute + "/projects", commentRoutes);

//activity log routes
import activityLogRoutes from "./routes/activityLog.route.js";
app.use(env.basicRoute + "/projects", activityLogRoutes);

//notification routes
import notificationRoutes from "./routes/notification.route.js";
app.use(env.basicRoute + "/notifications", notificationRoutes);

//team routes
import authenticate from "./middlewares/authenticate.js";
import teamGate from "./middlewares/teamGate.middleware.js";
import teamRoutes from "./routes/team.route.js";
app.use(env.basicRoute + "/teams", teamRoutes);
app.use(env.basicRoute + "/projects/:projectId", authenticate, teamGate);

app.use(notFound); // Handle requests to routes that are not found
app.use(ErrorHandler); // Handle errors globally
export default app;
