/*
 * This middleware verifies whether a user is authenticated before accessing protected routes.
 *
 * It checks for the presence of an access token in the request cookies or Authorization header.
 *
 * If the token is valid, it decodes the token to retrieve the user's ID and fetches the corresponding user from the database.
 *
 * It then attaches the authenticated user's information to the request object (req.user) so that the next middleware or controller can access it.
 *
 * If the token is missing, invalid, expired, or the user does not exist, it throws an unauthorized error.
 *
 * This middleware centralizes authentication logic and avoids repeatedly verifying JWT tokens and fetching user information in every protected controller.
 */
import { User } from '../models/user.models.js';
import { ApiError } from '../utils/api-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import jwt from 'jsonwebtoken';
import { ProjectMember } from '../models/projectmember.models.js';
import { Task } from '../models/task.models.js';
import { Subtask } from '../models/subtask.models.js';
import mongoose from "mongoose";

export const verifyJWT = asyncHandler(async (req, res, next) => {
    const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ", "");
    if (!token) {
        throw new ApiError(401, "Unauthorized request");
    }

    try {
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);// Verify the token and decode it
        const user = await User.findById(decodedToken?._id).select("-password -refreshToken -emailVerificationToken -emailVerificationTokenExpiry");//decodedToken?._id "If decodedToken exists, give me its _id. Otherwise, return undefined instead of throwing an error."

        if (!user) {
            throw new ApiError(401, "Invalid access token");
        }

        req.user = user;// Here, we attach the authenticated user's information to the Express request object.Because the next controller might need the logged-in user's ID
        next(); // we can access the authenticated user's information using: req.user in the next middleware or controller. used for logout.

    }

    catch (error) {
        throw new ApiError(401, "Invalid access token");
    }
});


export const validateProjectPermission = (roles = []) => {
    return asyncHandler(async (req, res, next) => {
        const { projectId } = req.params;

        if (!projectId) {
            throw new ApiError(400, "project id is missing");
        }

        const projectMember = await ProjectMember.findOne({
            user: new mongoose.Types.ObjectId(req.user._id),
            project: new mongoose.Types.ObjectId(projectId)
        })

        if (!projectMember) {
            throw new ApiError(400, "You are not a member of this project");
        }

        const givenRole = projectMember?.role

        if (!roles.includes(givenRole)) { //It checks whether the user's project role is not present in the allowed roles array.
            throw new ApiError(403, "You do not have permission to perform this action");
        }

        req.user.role = givenRole; //Why assign it to req.user.role? A user's role can differ between projects. Therefore, this is a project-specific role, not necessarily their global account role.
        next(); //This is called when the user has the required permission. and It allows the request to proceed to the next middleware or controller.

    });
};

//additional permission middleware functions needed for non-nested routes of task.
export const validateTaskPermission = (roles = []) => {
    return asyncHandler(async (req, res, next) => {
        const { taskId } = req.params;

        if (taskId && !mongoose.isValidObjectId(taskId)) {
            throw new ApiError(400, "Invalid task id");
        }

        const task = await Task.findById(taskId);
        if (!task) {
            throw new ApiError(404, "Task not found");
        }

        const projectMember = await ProjectMember.findOne({
            user: new mongoose.Types.ObjectId(req.user._id),
            project: task.project,
        });

        if (!projectMember) {
            throw new ApiError(403, "You are not a member of this project");
        }

        if (!roles.includes(projectMember.role)) {
            throw new ApiError(403, "You do not have permission to perform this action");
        }

        req.user.role = projectMember.role;
        req.task = task;
        next();
    });
};

//additional permission middleware functions needed for non-nested routes of subtask.
export const validateSubTaskPermission = (roles = []) => {
    return asyncHandler(async (req, res, next) => {
        const { subTaskId } = req.params;

        if (subTaskId && !mongoose.isValidObjectId(subTaskId)) {
            throw new ApiError(400, "Invalid subtask id");
        }

        const subtask = await Subtask.findById(subTaskId);
        if (!subtask) {
            throw new ApiError(404, "Subtask not found");
        }

        const task = await Task.findById(subtask.task);
        if (!task) {
            throw new ApiError(404, "Parent task not found");
        }

        const projectMember = await ProjectMember.findOne({
            user: new mongoose.Types.ObjectId(req.user._id),
            project: task.project,
        });

        if (!projectMember) {
            throw new ApiError(403, "You are not a member of this project");
        }

        if (!roles.includes(projectMember.role)) {
            throw new ApiError(403, "You do not have permission to perform this action");
        }

        req.user.role = projectMember.role;
        req.subtask = subtask;
        req.task = task;
        next();
    });
};