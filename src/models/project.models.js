import mongoose, {Schema} from "mongoose";

const projectSchema = new Schema({
    name: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    description: {
        type: String,
    },
    createdBy: {
        type: Schema.Types.ObjectId, //Stores the user's ID.
        ref: "User", //Tells Mongoose that this ID refers to the User model.
        required: true
    },
},
{timestamps: true} //Mongoose automatically adds two fields to every document: createdAt: When the document was created. updatedAt: When the document was last updated.
);

export const Project = mongoose .model("Project", projectSchema);