//his file defines the validation rules for user mean what type of data should be sent by user to the server.
import { body, param } from 'express-validator';
import { AvailableTaskStatus, AvailableUserRoles } from '../utils/constants.js';


const userRegisterValidator = () => {
    return [
        body('email')
            .trim()
            .notEmpty()
            .withMessage('Email is required')
            .isEmail()
            .withMessage('Invalid email format'),
        body('username')
            .trim()
            .notEmpty()
            .withMessage('Username is required')
            .isLowercase()
            .withMessage('Username must be in lowercase')
            .isLength({ min: 3, max: 20 })
            .withMessage('Username must be between 3 and 20 characters'),
        body('password')
            .trim()
            .notEmpty()
            .withMessage('Password is required')
            .isLength({ min: 6 })
            .withMessage('Password must be at least 6 characters long'),
        body('fullName')
            .optional()
            .trim()
    ];
};

const userLoginValidator = () => {
    return [
        body("email")
            .optional()
            .isEmail()
            .withMessage("Invalid email format"),
        body("password")
            .notEmpty()
            .withMessage("Password is required")
    ];

};

const userForgotPasswordValidator = () => {
    return [
        body("email")
            .notEmpty()
            .withMessage("Email is required")
            .isEmail()
            .withMessage("Email is invalid")
    ];
};

const userResetForgotPasswordValidator = () => {
    return [
        body("newPassword")
            .notEmpty()
            .withMessage("Password is required")

    ];
};

const userChangeCurrentPasswordValidator = () => {
    return [
        body("oldPassword")
            .notEmpty()
            .withMessage("Old password is required"),

        body("newPassword")
            .notEmpty()
            .withMessage("New password is required"),
    ];
};

const createProjectValidator = () => {
    return [
        body("name")
            .notEmpty()
            .withMessage("Name is required"),

        body("description")
            .optional(),
    ];
};

const addMemberToProjectValidator = () => {
    return [
        body("email")
            .trim()
            .notEmpty()
            .withMessage("Email is required")
            .isEmail()
            .withMessage("Email is Invalid"),

        body("role")
            .notEmpty()
            .withMessage("Role is required")
            .isIn(AvailableUserRoles)
            .withMessage("Role is invalid")
    ]
}

const projectIdParamValidator = () => {
    return [
        param("projectId")
            .isMongoId()
            .withMessage("Invalid project id")
    ];
};

const taskIdParamValidator = () => {
    return [
        param("taskId")
            .isMongoId()
            .withMessage("Invalid task id")
    ];
};

const subTaskIdParamValidator = () => {
    return [
        param("subTaskId")
            .isMongoId()
            .withMessage("Invalid subtask id")
    ];
};

const createTaskValidator = () => {
    return [
        body("title")
            .trim()
            .notEmpty()
            .withMessage("Title is required"),
        body("description")
            .optional()
            .isString()
            .withMessage("Description must be a string")
            .trim(),
        body("assignedTo")
            .optional({ values: "falsy" })
            .isMongoId()
            .withMessage("Invalid assigned user id"),
        body("status")
            .optional()
            .isIn(AvailableTaskStatus)
            .withMessage("Invalid task status")
    ];
};

const updateTaskValidator = () => {
    return [
        body("title")
            .optional()
            .trim()
            .notEmpty()
            .withMessage("Title cannot be empty"),
        body("description")
            .optional()
            .isString()
            .withMessage("Description must be a string")
            .trim(),
        body("assignedTo")
            .optional({ nullable: true, values: "falsy" })
            .isMongoId()
            .withMessage("Invalid assigned user id"),
        body("status")
            .optional()
            .isIn(AvailableTaskStatus)
            .withMessage("Invalid task status")
    ];
};

const createSubTaskValidator = () => {
    return [
        body("title")
            .trim()
            .notEmpty()
            .withMessage("Title is required")
    ];
};

const updateSubTaskValidator = () => {
    return [
        body("title")
            .optional()
            .trim()
            .notEmpty()
            .withMessage("Title cannot be empty"),
        body("isCompleted")
            .optional()
            .isBoolean({ strict: true })
            .withMessage("isCompleted must be a boolean")
    ];
};

export {
    userRegisterValidator,
    userLoginValidator,
    userForgotPasswordValidator,
    userResetForgotPasswordValidator,
    userChangeCurrentPasswordValidator,
    createProjectValidator,
    addMemberToProjectValidator,
    projectIdParamValidator,
    taskIdParamValidator,
    subTaskIdParamValidator,
    createTaskValidator,
    updateTaskValidator,
    createSubTaskValidator,
    updateSubTaskValidator,
};