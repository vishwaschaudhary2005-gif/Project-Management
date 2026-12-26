import express from "express"; //It parses JSON request bodies so you can access their values through req.body.
import cors from "cors";

import cookieParser from "cookie-parser";//cookie-parser is Express middleware that reads cookies sent by the browser and makes them accessible to express through:req.cookies


const app = express();

//basic configuration
app.use(express.json({ limit: "16kb" })); //It defined the size of user data
app.use(express.urlencoded({ extended: true, limit: "16kb" })); //It converts this data into an object accessible through:req.body and extended -It allows the parser to handle richer URL-encoded data, including nested objects and arrays.
app.use(express.static("public"));//This makes files inside the public folder available as static resources.
//cookie used
app.use(cookieParser());

//cors configuration
//Its main purpose is to allow your frontend application to communicate with your backend when they run on different origins (domains or ports).
app.use(cors({
    origin: process.env.CORS_ORIGIN?.split(",") || "http://localhost:5173",
    credentials: true,           //Allows cross-origin requests to include credentials, such as cookies and HTTP authentication information.This is particularly useful when you use cookie-based authentication.
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
})); //Specifies which request headers the browser is allowed to send in cross-origin requests.

//routes configuration

import healthCheckRouter from "./routes/healthcheck.routes.js";
app.use("/api/v1/healthcheck", healthCheckRouter); //This is called mounting a router.It means every route defined inside healthCheckRouter will start with:/api/v1/healthcheck

import authRouter from "./routes/auth.routes.js";
app.use("/api/v1/auth", authRouter); //control transfer to auth router

import projectRouter from "./routes/project.routes.js";
app.use("/api/v1/projects", projectRouter); //control transfer to project router

import taskRoutes from "./routes/task.routes.js";
const { taskRouter, subtaskRouter, nestedTaskRouter } = taskRoutes;

app.use("/api/v1/task", taskRouter);
app.use("/api/v1/subtask", subtaskRouter);
app.use("/api/v1/tasks", nestedTaskRouter);

app.get("/", (req, res) => {
    res.send("hello world");
});

export default app; 