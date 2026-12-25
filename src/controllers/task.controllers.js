//The purpose of this file is to handle all the business logic related to Tasks and Subtasks.
import { Project } from "../models/project.models.js";
import { ProjectMember } from "../models/projectmember.models.js";
import { Task } from "../models/task.models.js";
import { Subtask } from "../models/subtask.models.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import { AvailableTaskStatus } from "../utils/constants.js";
import mongoose from "mongoose";


//The purpose of the getTasks function is to fetch all tasks belonging to a particular project from MongoDB and return them to the frontend, including the details of the users assigned to those tasks.
const getTasks = asyncHandler(async (req, res) => {
    const { projectId } = req.params;

    const project = await Project.findById(projectId);

    if (!project) {
        throw new ApiError(404, "project not found");
    }

    const tasks = await Task.find({
        project: new mongoose.Types.ObjectId(projectId)
    }).populate("assignedTo", "avatar username fullName");

    return res.status(201).json(new ApiResponse(201, tasks, "Tasks fetched successfully"));

});

//The purpose of the createTask function is to create a new task inside a particular project, optionally assign that task to a user, attach uploaded files, and save everything in MongoDB.
const createTask = asyncHandler(async (req, res) => {
    const { title, description, assignedTo, status } = req.body;
    const { projectId } = req.params;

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

    const task = await Task.create({
        title,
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
    const { taskId } = req.params;

    const task = await Task.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(taskId) //Find one task using its _id.
            }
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
                                    $project: { ////Select only _id, avatar, username, and fullName of that user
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


const updateTask = asyncHandler(async (req, res) => {
    const { title, description, status, assignedTo } = req.body;
    const { taskId } = req.params;

    if (!mongoose.isValidObjectId(taskId)) {
        throw new ApiError(400, "invalid task id");
    }

    const task = await Task.findById(taskId);

    if (!task) {
        throw new ApiError(404, "task not found");
    }

    const updateFields = {};

    if (title !== undefined) {
        updateFields.title = title;
    }

    if (description !== undefined) {
        updateFields.description = description;
    }

    if (status !== undefined) {
        if (!AvailableTaskStatus.includes(status)) {
            throw new ApiError(400, "invalid task status");
        }
        updateFields.status = status;
    }

    if (assignedTo !== undefined) {
        if (assignedTo === null || assignedTo === "") {
            updateFields.assignedTo = null;
        }
        else {
            if (!mongoose.isValidObjectId(assignedTo)) {
                throw new ApiError(400, "invalid assigned user Id");
            }

            const isProjectMember = await ProjectMember.findOne({
                project: task.project,
                user: assignedTo
            })

            if (!isProjectMember) {
                throw new ApiError(400, "user is not the member of this project");
            }

            updateFields.assignedTo = assignedTo;
        }
    }

    if (Object.keys(updateFields).length === 0) {
        throw new ApiError(400, "no field is provide for update")
    }

    const updatedTask = await Task.findByIdAndUpdate(
        taskId,
        {
            $set: updateFields
        },
        {
            new: true,
            runValidators: true
        }
    )
    return res.status(200).json(new ApiResponse(200, updatedTask, "task updated successfully"));

});


const deleteTask = asyncHandler(async (req, res) => {

});


const createSubTask = asyncHandler(async (req, res) => {

});


const updateSubTask = asyncHandler(async (req, res) => {

});


const deleteSubTask = asyncHandler(async (req, res) => {

});

export { getTasks, createTask, getTaskById, updateTask, deleteTask, createSubTask, updateSubTask, deleteSubTask };