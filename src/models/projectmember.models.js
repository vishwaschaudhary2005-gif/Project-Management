import mongoose, {Schema} from "mongoose";

import {UserRolesEnum, AvailableUserRoles} from "../utils/constants.js";

const projectMemberSchema = new Schema({
    user: {
        type: Schema.Types.ObjectId, 
        ref: "User",
        required: true
    },
    project: {
        type: Schema.Types.ObjectId, 
        ref: "Project",
        required: true,
    },
    role: {
        type: String,
        enum: AvailableUserRoles,
        default: UserRolesEnum.MEMBER //It helps avoid writing role names manually throughout your application.
    }

},
{timestamps: true}
);

export const ProjectMember = mongoose.model("ProjectMember", projectMemberSchema);