import { Router } from 'express';
import {
    getTasks,
    createTask,
    getTaskById,
    updateTask,
    deleteTask,
    createSubTask,
    updateSubTask,
    deleteSubTask,
} from '../controllers/task.controllers.js';
import { validate } from '../middlewares/validator.middleware.js';
import {
    verifyJWT,
    validateProjectPermission,
    validateTaskPermission,
    validateSubTaskPermission,
} from '../middlewares/auth.middleware.js';
import { upload } from '../middlewares/multer.middleware.js';
import {
    projectIdParamValidator,
    taskIdParamValidator,
    subTaskIdParamValidator,
    createTaskValidator,
    updateTaskValidator,
    createSubTaskValidator,
    updateSubTaskValidator,
} from '../validators/index.js';
import { AvailableUserRoles, UserRolesEnum } from '../utils/constants.js';

const taskRouter = Router();
const subtaskRouter = Router();
const nestedTaskRouter = Router();

taskRouter.use(verifyJWT);
subtaskRouter.use(verifyJWT);
nestedTaskRouter.use(verifyJWT);

// ==========================================
// A. Non-nested routes (mounted at /api/v1)
// ==========================================

taskRouter.route('/:taskId')
    .get(
        taskIdParamValidator(),
        validate,
        validateTaskPermission(AvailableUserRoles),
        getTaskById
    )
    .put(
        taskIdParamValidator(),
        validate,
        validateTaskPermission([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN]),
        updateTaskValidator(),
        validate,
        updateTask
    )
    .delete(
        taskIdParamValidator(),
        validate,
        validateTaskPermission([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN]),
        deleteTask
    );

taskRouter.route('/:taskId/subtasks')
    .post(
        taskIdParamValidator(),
        validate,
        validateTaskPermission([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN]),
        createSubTaskValidator(),
        validate,
        createSubTask
    );

subtaskRouter.route('/:subTaskId')
    .put(
        subTaskIdParamValidator(),
        validate,
        validateSubTaskPermission(AvailableUserRoles),
        updateSubTaskValidator(),
        validate,
        updateSubTask
    )
    .delete(
        subTaskIdParamValidator(),
        validate,
        validateSubTaskPermission([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN]),
        deleteSubTask
    );

// ==========================================
// B. Nested routes (mounted at /api/v1 -> /api/v1/tasks/...)
// ==========================================

nestedTaskRouter.route('/:projectId/tasks')
    .get(
        projectIdParamValidator(),
        validate,
        validateProjectPermission(AvailableUserRoles),
        getTasks
    )
    .post(
        projectIdParamValidator(),
        validate,
        validateProjectPermission([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN]),
        upload.array('attachments'),
        createTaskValidator(),
        validate,
        createTask
    );

nestedTaskRouter.route('/:projectId/tasks/:taskId')
    .get(
        projectIdParamValidator(),
        taskIdParamValidator(),
        validate,
        validateProjectPermission(AvailableUserRoles),
        getTaskById
    )
    .put(
        projectIdParamValidator(),
        taskIdParamValidator(),
        validate,
        validateProjectPermission([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN]),
        updateTaskValidator(),
        validate,
        updateTask
    )
    .delete(
        projectIdParamValidator(),
        taskIdParamValidator(),
        validate,
        validateProjectPermission([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN]),
        deleteTask
    );

nestedTaskRouter.route('/:projectId/tasks/:taskId/subtasks')
    .post(
        projectIdParamValidator(),
        taskIdParamValidator(),
        validate,
        validateProjectPermission([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN]),
        createSubTaskValidator(),
        validate,
        createSubTask
    );

nestedTaskRouter.route('/:projectId/tasks/:taskId/subtasks/:subTaskId')
    .put(
        projectIdParamValidator(),
        taskIdParamValidator(),
        subTaskIdParamValidator(),
        validate,
        validateProjectPermission(AvailableUserRoles),
        updateSubTaskValidator(),
        validate,
        updateSubTask
    )
    .delete(
        projectIdParamValidator(),
        taskIdParamValidator(),
        subTaskIdParamValidator(),
        validate,
        validateProjectPermission([UserRolesEnum.ADMIN, UserRolesEnum.PROJECT_ADMIN]),
        deleteSubTask
    );

export default {
    taskRouter,
    subtaskRouter,
    nestedTaskRouter
};
