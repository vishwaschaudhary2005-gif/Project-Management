//The main use of this code is to manage user roles and task statuses in your Project Management application.
export const UserRolesEnum = {
  ADMIN: "admin",
  PROJECT_ADMIN: "project_admin",
  MANAGER: "manager"
}
export const AvailableUserRoles = Object.values(UserRolesEnum);

export const TaskStatusEnum = {
    TODO: "todo",
    IN_PROGRESS: "in_progress",
    DONE:"done"
}
export const AvailableTaskStatus = Object.values(TaskStatusEnum);