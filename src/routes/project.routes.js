//This is  Project Routes file in Express.js. Its purpose is to define all API endpoints related to projects and project members.
import { Router } from 'express';
import { getProjects, getProjectById, createProject, updateProject, deleteProject, addMembersToProject, getProjectMembers, updateMemberRole, deleteMember } from '../controllers/project.controllers.js';

import { validate } from '../middlewares/validator.middleware.js';
import { createProjectValidator, addMemberToProjectValidator } from '../validators/index.js';

import { verifyJWT, validateProjectPermission } from '../middlewares/auth.middleware.js';
import { AvailableUserRoles, UserRolesEnum } from '../utils/constants.js';

const router = Router();
router.use(verifyJWT) //router.use() applies middleware to every route defined in this router.

router.route("/")
      .get(getProjects) //Fetch all projects belonging to the logged-in user.
      .post(createProjectValidator(), validate, createProject); //Creates a new project.

router.route("/:projectId")
      .get(validateProjectPermission(AvailableUserRoles), getProjectById) //This means any user with a valid project membership role can access the project details.
      .put(validateProjectPermission([UserRolesEnum.ADMIN]), createProjectValidator(), validate, updateProject) //Only ADMIN can update the project.
      .delete(validateProjectPermission([UserRolesEnum.ADMIN]), deleteProject); //Only ADMIN can delete the project.

router.route("/:projectId/members")
      .get(validateProjectPermission(AvailableUserRoles), getProjectMembers) //Fetches all members of a particular project.
      .post(validateProjectPermission([UserRolesEnum.ADMIN]), addMemberToProjectValidator(), validate, addMembersToProject) //Only ADMIN can add new members.

router.route("/:projectId/members/:userId") //:projectId → ID of the project. and :userId → ID of the member. /api/v1/projects/101/members/501. projectId and userId together identify a particular membership record in your ProjectMember collection.This is why both are useful when updating or deleting a member.
      .put(validateProjectPermission([UserRolesEnum.ADMIN]), updateMemberRole)
      .delete(validateProjectPermission([UserRolesEnum.ADMIN]), deleteMember);

export default router;