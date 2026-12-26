//The purpose of this file is to handle all the business logic related to Tasks and Subtasks.
import { Project } from "../models/project.models.js";
import { ProjectMember } from "../models/projectmember.models.js";
import { Task } from "../models/task.models.js";
import { Subtask } from "../models/subtask.models.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import { AvailableTaskStatus, UserRolesEnum } from "../utils/constants.js";
import mongoose from "mongoose";


//The purpose of the getTasks function is to fetch all tasks belonging to a particular project from MongoDB and return them to the frontend, including the details of the users assigned to those tasks.
const getTasks = asyncHandler(async (req, res) => {
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    const project = await Project.findById(projectId);

    if (!project) {
        throw new ApiError(404, "project not found");
    }

    const tasks = await Task.find({
        project: new mongoose.Types.ObjectId(projectId)
    }).populate("assignedTo", "avatar username fullName");

    return res.status(200).json(new ApiResponse(200, tasks, "Tasks fetched successfully"));

});

//The purpose of the createTask function is to create a new task inside a particular project, optionally assign that task to a user, attach uploaded files, and save everything in MongoDB.
const createTask = asyncHandler(async (req, res) => {
    const { title, description, assignedTo, status } = req.body;
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    const project = await Project.findById(projectId);

    if (!project) {
        throw new ApiError(404, "project not found");
    }

    const files = req.files || [];

    //Convert uploaded files into attachments
    const attachments = files.map((file) => {
        return {
            url: `${process.env.SERVER_URL}/images/${file.filename}`,
            mimetype: file.mimetype,
            size: file.size
        }
    });

    if (assignedTo) {
        if (!mongoose.isValidObjectId(assignedTo)) {
            throw new ApiError(400, "Invalid assigned user id");
        }

        const isProjectMember = await ProjectMember.findOne({
            project: projectId,
            user: assignedTo
        });

        if (!isProjectMember) {
            throw new ApiError(400, "User is not a member of this project");
        }
    }

    if (status && !AvailableTaskStatus.includes(status)) {
        throw new ApiError(400, "Invalid task status");
    }

    const task = await Task.create({
        title: title.trim(), //ensure that the title has no leading or trailing spaces.
        description,
        project: new mongoose.Types.ObjectId(projectId),
        assignedTo: assignedTo ? new mongoose.Types.ObjectId(assignedTo) : undefined,
        status,
        assignedBy: new mongoose.Types.ObjectId(req.user._id),
        attachments
    });

    return res.status(201).json(new ApiResponse(201, task, "Task created successfully"));

});

//The purpose of the getTaskById function is to fetch a particular task using its Task ID and retrieve additional information about the assigned user and its subtasks, including the users who created those subtasks.
const getTaskById = asyncHandler(async (req, res) => {
    const { taskId, projectId } = req.params;

    if (!mongoose.isValidObjectId(taskId)) {
        throw new ApiError(400, "Invalid task id");
    }

    if (projectId && !mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    const taskFilter = projectId ? {
        _id: new mongoose.Types.ObjectId(taskId), //MongoDB treats a string and an ObjectId as different data types, even if they contain identical characters.Therefore, $match doesn't find the document.
        project: new mongoose.Types.ObjectId(projectId),
    }
        : { _id: new mongoose.Types.ObjectId(taskId) };

    const task = await Task.aggregate([
        {
            $match: taskFilter
        },
        {
            $lookup: { //Find the assigned user from this task.
                from: "users",
                localField: "assignedTo",
                foreignField: "_id",
                as: "assignedTo",
                pipeline: [
                    {
                        $project: { //Select only _id, avatar, username, and fullName of that user to assigned that task
                            _id: 1,
                            avatar: 1,
                            username: 1,
                            fullName: 1,
                        }
                    }
                ]
            }
        },
        {
            $lookup: { //Find all subtasks belonging to this task.
                from: "subtasks",
                localField: "_id",
                foreignField: "task",
                as: "subtasks",
                pipeline: [
                    {
                        $lookup: { //Find the user who created each subtask.
                            from: "users",
                            localField: "createdBy",
                            foreignField: "_id",
                            as: "createdBy",
                            pipeline: [
                                {
                                    $project: { //Select only _id, avatar, username, and fullName of that user
                                        _id: 1,
                                        avatar: 1,
                                        username: 1,
                                        fullName: 1,
                                    }
                                }
                            ]
                        },
                    },
                    {
                        $addFields: {
                            createdBy: {
                                $arrayElemAt: ["$createdBy", 0]
                            }
                        }
                    }
                ]
            }
        },
        {
            $addFields: {
                assignedTo: {
                    $arrayElemAt: ["$assignedTo", 0]
                }
            }
        }
    ]);

    if (!task || task.length === 0) {
        throw new ApiError(404, "Task not found");
    }
    return res.status(200).json(new ApiResponse(200, task[0], "Task fetched successfully"));
});

//The main purpose of your updateTask function is to modify the details of an existing task in your Project
const updateTask = asyncHandler(async (req, res) => {
    const { title, description, status, assignedTo } = req.body;
    const { taskId, projectId } = req.params;

    if (!mongoose.isValidObjectId(taskId)) {
        throw new ApiError(400, "Invalid task id");
    }

    if (projectId && !mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    const filter = projectId ? { _id: taskId, project: projectId } : { _id: taskId };

    const task = await Task.findOne(filter);

    if (!task) {
        throw new ApiError(404, "Task not found");
    }

    const updateFields = {};

    if (title !== undefined) { //Add title if provided
        updateFields.title = title; //updateFields: { title = updated title for task }
    }

    if (description !== undefined) {
        updateFields.description = description;
    }

    if (status !== undefined) {
        updateFields.status = status;
    }

    if (assignedTo !== undefined) {
        if (assignedTo === null || assignedTo === "") {
            updateFields.assignedTo = null;
        }
        else {
            if (!mongoose.isValidObjectId(assignedTo)) {
                throw new ApiError(400, "Invalid assigned user Id");
            }

            const isProjectMember = await ProjectMember.findOne({
                project: task.project,
                user: assignedTo
            })

            if (!isProjectMember) {
                throw new ApiError(400, "User is not the member of this project");
            }

            updateFields.assignedTo = assignedTo;
        }
    }

    if (Object.keys(updateFields).length === 0) {
        throw new ApiError(400, "No field is provide for update")
    }

    const updatedTask = await Task.findByIdAndUpdate(
        task._id,
        {
            $set: updateFields
        },
        {
            new: true,
            runValidators: true
        }
    )
    return res.status(200).json(new ApiResponse(200, updatedTask, "Task updated successfully"));

});

//The main purpose of the deleteTask function is to permanently delete a task from a particular project, along with all its associated subtasks, from the MongoDB database.
const deleteTask = asyncHandler(async (req, res) => {
    const { taskId, projectId } = req.params;

    if (!mongoose.isValidObjectId(taskId)) {
        throw new ApiError(400, "Invalid task id");
    }

    if (projectId && !mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    const filter = projectId ? { _id: taskId, project: projectId } : { _id: taskId };

    const session = await mongoose.startSession();
    try {
        session.startTransaction();
        const task = await Task.findOne(filter).session(session);

        if (!task) {
            throw new ApiError(404, "Task not found");
        }

        await Subtask.deleteMany({ task: task._id }, { session });

        await Task.findOneAndDelete(filter, { session });

        await session.commitTransaction();

        return res.status(200).json(new ApiResponse(200, task, "Task deleted successfully"));
    }
    catch (error) {
        await session.abortTransaction();
        throw error;
    }
    finally {
        await session.endSession();
    }
});

// The purpose of your createSubTask controller function is to create a new subtask inside an existing task and associate it with the logged-in user who created it.
const createSubTask = asyncHandler(async (req, res) => {
    const { title } = req.body;
    const { taskId, projectId } = req.params;

    if (!mongoose.isValidObjectId(taskId)) {
        throw new ApiError(400, "Invalid task id");
    }

    if (projectId && !mongoose.isValidObjectId(projectId)) {//this condition only right if projectId is provided by user and is valid.
        throw new ApiError(400, "Invalid project id");
    }

    if (!title || typeof title !== "string" || !title.trim()) { //It gives the user a clear error before Mongoose validation runs. it is optional
        throw new ApiError(400, "Subtask title is required");
    }

    const taskFilter = projectId ? { _id: taskId, project: projectId } : { _id: taskId };
    const task = await Task.findOne(taskFilter);

    if (!task) {
        throw new ApiError(404, "Task not found");
    }

    const subtask = await Subtask.create({
        title,
        task: task._id,
        createdBy: req.user._id,
    });

    return res.status(201).json(new ApiResponse(201, subtask, "Subtask created successfully"));
});

//Update an existing subtask's title or completion status while ensuring that the subtask belongs to the specified task and project.
const updateSubTask = asyncHandler(async (req, res) => {
    const { title, isCompleted } = req.body;
    const { subTaskId, taskId, projectId } = req.params;

    if (!mongoose.isValidObjectId(subTaskId)) {
        throw new ApiError(400, "Invalid subtask id");
    }

    if (taskId && !mongoose.isValidObjectId(taskId)) {
        throw new ApiError(400, "Invalid task id");
    }

    if (projectId && !mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    const filter = taskId ? { _id: subTaskId, task: taskId } : { _id: subTaskId };
    const subtask = await Subtask.findOne(filter);

    if (!subtask) {
        throw new ApiError(404, "Subtask not found");
    }

    if (projectId) {
        const parentTask = await Task.findOne({ _id: subtask.task, project: projectId });
        if (!parentTask) {
            throw new ApiError(404, "Subtask not found in this project");
        }
    }

    const updateFields = {};

    if (title !== undefined) {
        if (req.user?.role === UserRolesEnum.MEMBER) {
            throw new ApiError(403, "Members can only update subtask completion status");
        }
        if (typeof title !== "string" || !title.trim()) {
            throw new ApiError(400, "Subtask title must be a non-empty string");
        }
        updateFields.title = title.trim();
    }

    if (isCompleted !== undefined) {
        if (typeof isCompleted !== "boolean") {
            throw new ApiError(400, "isCompleted must be a boolean");
        }
        updateFields.isCompleted = isCompleted;
    }

    if (Object.keys(updateFields).length === 0) {
        throw new ApiError(400, "No valid fields provided for update");
    }

    const updatedSubtask = await Subtask.findByIdAndUpdate(
        subtask._id,
        {
            $set: updateFields,
        },
        {
            new: true,
            runValidators: true,
        }
    );

    return res.status(200).json(new ApiResponse(200, updatedSubtask, "Subtask updated successfully"));
});

//Delete an existing subtask after verifying that it belongs to the specified task and project.
const deleteSubTask = asyncHandler(async (req, res) => {
    const { subTaskId, taskId, projectId } = req.params;

    if (!mongoose.isValidObjectId(subTaskId)) {
        throw new ApiError(400, "Invalid subtask id");
    }

    if (taskId && !mongoose.isValidObjectId(taskId)) {
        throw new ApiError(400, "Invalid task id");
    }

    if (projectId && !mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    const filter = taskId ? { _id: subTaskId, task: taskId } : { _id: subTaskId };
    const subtask = await Subtask.findOne(filter);

    if (!subtask) {
        throw new ApiError(404, "Subtask not found");
    }

    if (projectId) {
        const parentTask = await Task.findOne({ _id: subtask.task, project: projectId });
        if (!parentTask) {
            throw new ApiError(404, "Subtask not found in this project");
        }
    }

    const deletedSubtask = await Subtask.findByIdAndDelete(subtask._id);

    return res.status(200).json(new ApiResponse(200, deletedSubtask, "Subtask deleted successfully"));
});

export { getTasks, createTask, getTaskById, updateTask, deleteTask, createSubTask, updateSubTask, deleteSubTask };