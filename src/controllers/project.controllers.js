import { User } from "../models/user.models.js";
import { Project } from "../models/project.models.js";
import { ProjectMember } from "../models/projectmember.models.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import mongoose from "mongoose";
import { AvailableUserRoles, UserRolesEnum } from "../utils/constants.js";
import { Task } from "../models/task.models.js";
import { Subtask } from "../models/subtask.models.js";
import { ProjectNote } from "../models/projectnote.models.js";

//this function fetches all projects in which the currently logged-in user is a member. It also tries to fetch the number of members in each project and the user's role (ADMIN, MANAGER, or MEMBER).
const getProjects = asyncHandler(async (req, res) => {
    const projects = await ProjectMember.aggregate([ //Aggregation allows us to perform multiple database operations, such as filtering, joining collections, calculating values, and selecting fields.
        {
            $match: { //Finds membership records of the logged-in user and $ tells MongoDB that it is a field reference.
                user: new mongoose.Types.ObjectId(req.user._id), //Because MongoDB stores these IDs as ObjectId values, so we convert the logged-in user's ID into the same type for comparison.
            }
        },
        {
            $lookup: { //Joins another collection
                from: "projects",
                localField: "project", // because currently i am in ProjectMember
                foreignField: "_id",
                as: "project-details",
                pipeline: [ //pipeline = Perform additional operations on those documents.
                    {
                        $lookup: {
                            from: "projectmembers",
                            localField: "_id",
                            foreignField: "project",
                            as: "projectmembers-details",
                        }
                    },
                    {
                        $addFields: { //Adds a calculated field
                            members: {
                                $size: "$projectmembers-details", //Counts the number of members and $projectmembers because it referenced to a field 
                            }
                        }
                    }
                ]
            }
        },
        {
            $unwind: "$project-details" //Converts an array into individual documents
        },
        {
            $project: {
                project: {
                    _id: "$project-details._id", //$fieldName means retrieve the value of that field
                    name: "$project-details.name",
                    description: "$project-details.description",
                    members: "$project-details.members",
                    createdAt: "$project-details.createdAt",
                    createdBy: "$project-details.createdBy"
                },
                role: 1,
                _id: 0
            }
        }
    ]);

    return res.status(200).json(new ApiResponse(200, projects, "Project fetch successfully"));

});

// this function is to fetch (retrieve) a specific project from the database using its unique Project ID.
const getProjectById = asyncHandler(async (req, res) => {
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    const project = await Project.findById(projectId);

    if (!project) {
        throw new ApiError(404, "Project not found");
    }

    return res.status(200).json(new ApiResponse(200, project, "Project fetched successfully"));

});

//this function is used to create a new project and automatically make the user who created it the ADMIN of that project.
const createProject = asyncHandler(async (req, res) => {
    const { name, description } = req.body;

    const session = await mongoose.startSession();
    try {
        session.startTransaction();
        const project = await Project.create({
            name,
            description,
            createdBy: new mongoose.Types.ObjectId(req.user._id),
        }, { session });

        await ProjectMember.create({
            user: new mongoose.Types.ObjectId(req.user._id),
            project: new mongoose.Types.ObjectId(project._id),
            role: UserRolesEnum.ADMIN
        }, { session });

        await session.commitTransaction();

        return res.status(201).json(new ApiResponse(201, project, "Project created successfully"));
    }
    catch (error) {
        await session.abortTransaction();

        if (error.code === 11000) {//unique: true is not a Mongoose validator. It creates a MongoDB unique index. If someone creates a project with an existing name, MongoDB returns a duplicate key error (E11000).
            throw new ApiError(409, "Project name already exists");
        }

        throw error;

    } finally {
        await session.endSession();
    }
});

//This function updates an existing project's name and description using its projectId.
const updateProject = asyncHandler(async (req, res) => {
    const { name, description } = req.body;
    const { projectId } = req.params; //Contains values from URL parameters

    if (!mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    const project = await Project.findByIdAndUpdate(
        projectId, {
        name,
        description
    },
        {
            new: true, //It returns the document AFTER the update.
            runValidators: true
        }
    );

    if (!project) {
        throw new ApiError(404, "Project not found")
    }

    return res.status(200).json(new ApiResponse(200, project, "Project updated sucessfully"));
});

//This function deletes an existing project from the MongoDB database using its projectId.
const deleteProject = asyncHandler(async (req, res) => {
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    // const project = await Project.findByIdAndDelete(projectId) //When you know document ID

    // if(!project){
    //     throw new ApiError(404,"Project not found")
    // }

    // await ProjectMember.deleteMany({project: projectId});

    //use transaction to delete all information related to project completely ,if we deleted project . it help in particular sitution if any one of related information is not delete due to database error then it rollback all other deleted info and give error.

    const session = await mongoose.startSession();
    try {
        session.startTransaction();

        const project = await Project.findById(projectId).session(session);

        if (!project) {
            throw new ApiError(404, "Project not found");
        }

        // Find all tasks belonging to this project
        const tasks = await Task.find({
            project: projectId
        }).select("_id").session(session);

        // Extract all task IDs
        const taskIds = tasks.map(task => task._id);

        // Delete all subtasks belonging to these tasks
        await Subtask.deleteMany(
            { task: { $in: taskIds } },
            { session }
        );

        // Delete all tasks belonging to this project
        await Task.deleteMany(
            { project: projectId },
            { session }
        );

        // Delete all project members
        await ProjectMember.deleteMany(
            { project: projectId },
            { session }
        );

        // Delete all project notes
        await ProjectNote.deleteMany(
            { project: projectId },
            { session }
        );

        // Finally delete the project
        await Project.findByIdAndDelete(projectId, { session });

        await session.commitTransaction();

        return res.status(200).json(new ApiResponse(200, project, "Project deleted sucessfully"));
    }
    catch (error) {
        await session.abortTransaction();
        throw new ApiError(500, error.message || "Internal server error");
    }
    finally {
        await session.endSession();
    }
});

//this function is to add a user to an existing project by using their email address and assign them a role.
const addMembersToProject = asyncHandler(async (req, res) => {
    const { email, role } = req.body;
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    const user = await User.findOne({ email });

    if (!user) {
        throw new ApiError(404, "User does not exist");
    }

    await ProjectMember.findOneAndUpdate(
        {
            user: new mongoose.Types.ObjectId(user._id),
            project: new mongoose.Types.ObjectId(projectId)
        },
        {
            user: new mongoose.Types.ObjectId(user._id),
            project: new mongoose.Types.ObjectId(projectId),
            role: role
        },
        {
            new: true,
            upsert: true //If no matching document exists, creates a new one.
        }
    )

    return res.status(200).json(new ApiResponse(201, {}, "Project member added sucessfully"))

});

// this function is to fetch all members of a particular project along with their user details and assigned roles.
const getProjectMembers = asyncHandler(async (req, res) => {
    const { projectId } = req.params;

    if (!mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    const project = await Project.findById(projectId);

    if (!project) {
        throw new ApiError(404, "Project not found");
    }

    const projectMembers = await ProjectMember.aggregate([
        {
            $match: {
                project: new mongoose.Types.ObjectId(projectId),
            }
        },
        {
            $lookup: {
                from: "users",
                localField: "user",
                foreignField: "_id",
                as: "user",
                pipeline: [
                    {
                        $project: {
                            _id: 1,
                            username: 1,
                            fullName: 1,
                            avatar: 1
                        }
                    }

                ]
            }
        },
        // {
        //     $addFields: {
        //         user: {
        //             $arrayElemAt: ["$user", 0]
        //         }
        //     }
        // },
        {
            $unwind: "$user" //unwind is especially useful when you want to work with every element of an array separately.like count how many member in particular project.
        },
        {
            $project: {
                project: 1,
                user: 1,
                role: 1,
                createdAt: 1,
                updatedAt: 1,
                _id: 0
            }
        }
    ]);

    return res.status(200).json(new ApiResponse(200, projectMembers, "Project members fetched"));

});

//this is used to change the role of a particular user within a particular project.
const updateMemberRole = asyncHandler(async (req, res) => {
    const { projectId, userId } = req.params
    const { newRole } = req.body

    if (!mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    if (!AvailableUserRoles.includes(newRole)) {
        throw new ApiError(400, "Invailed Role")
    }

    // const projectMember = await ProjectMember.findOne({
    //         user: new mongoose.Types.ObjectId(userId),
    //         project: new mongoose.Types.ObjectId(projectId) //Why both conditions? Because Rahul might belong to Project A and Project B with different roles.You only want to update his role in Project A.
    // })

    // if(!projectMember){
    //     throw new ApiError(400, "Project member not found") 
    // }

    // projectMember = await ProjectMember.findByIdAndUpdate(
    //     projectMember._id,
    //     {
    //         role: newRole
    //     },
    //     {
    //         new: true
    //     }
    // )
    const projectMember = await ProjectMember.findOneAndUpdate(
        {
            user: new mongoose.Types.ObjectId(userId),
            project: new mongoose.Types.ObjectId(projectId)
        },
        {
            role: newRole
        },
        {
            new: true
        }
    );

    if (!projectMember) {
        throw new ApiError(404, "Project member not found");
    }

    return res.status(200).json(new ApiResponse(200, projectMember, "Project member role updated successfully"));

});

//this is used to remove a particular user from a particular project without deleting their actual user account or deleting the project.
const deleteMember = asyncHandler(async (req, res) => {
    const { projectId, userId } = req.params

    if (!mongoose.isValidObjectId(projectId)) {
        throw new ApiError(400, "Invalid project id");
    }

    // const projectMember = await ProjectMember.findOne({ //findOne is used When you know other fields and Multiple conditions is allowed
    //         user: new mongoose.Types.ObjectId(userId),
    //         project: new mongoose.Types.ObjectId(projectId)
    // })

    // if(!projectMember){
    //     throw new ApiError(400, "Project member not found")
    // }

    // projectMember = await ProjectMember.findByIdAndDelete(projectMember._id) //findById is used When you know document ID and Multiple conditions not allowed

    const projectMember = await ProjectMember.findOneAndDelete({
        user: new mongoose.Types.ObjectId(userId),
        project: new mongoose.Types.ObjectId(projectId)
    });

    if (!projectMember) {
        throw new ApiError(400, "Project member not found")
    }

    return res.status(200).json(new ApiResponse(200, projectMember, "Project member deleted successfully"));

});

export { getProjects, getProjectById, createProject, updateProject, deleteProject, addMembersToProject, getProjectMembers, updateMemberRole, deleteMember }