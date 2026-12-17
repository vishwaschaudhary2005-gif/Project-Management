//Defines how users are stored in MongoDB and provides methods for passwords and tokens.
import mongoose, {Schema} from "mongoose";

import bcrypt from "bcrypt"; //used to hash and compare passwords for secure storage and authentication. means is used for generally to access app first time and then compare the password with the hashed password stored in the database. 

import jwt from "jsonwebtoken"; //used to generate and verify JSON Web Tokens (JWTs) for user authentication and authorization.means is used for accessing the app after first time login and then compare the token with the token stored in the database. 

import crypto from "crypto"; //used to generate secure random tokens for password reset and email verification processes. means is  used for reset the password and verify the email address of the user.

// User model schema
const userSchema = new Schema(
    {
        avatar: {
            type:{
                url: String,
                localPath: String,
            },
            default: {
                url: `https://placehold.co/200x200/png?text=No+Image`,
                localPath: ""
            }
        },
        username: {
            type: String,
            required: [true, "Username is required"],
            unique: true,
            lowercase: true,
            trim: true,
            index: true,
        },
        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
        },
        fullName: {
            type: String,
            trim: true,
        },
        password: {
            type: String,
            required: [true, "Password is required"],
        },
        isEmailVerified: {
            type: Boolean,
            default: false,
        },
        refreshToken: {
            type: String,
        },
        forgotPasswordToken: {
            type: String,
        },
        forgotPasswordTokenExpiry: {
            type: Date,
        },
        emailVerificationToken: {
            type: String,
        },
        emailVerificationTokenExpiry: {
            type: Date,
        }, 
    },

    {
        timestamps: true,
    }
);

// this middleware will be executed before saving the user to the database
userSchema.pre("save", async function () {
    if (!this.isModified("password")) {
        return;
    }   
    this.password = await bcrypt.hash(this.password, 10);
});
 
// this method will be used to compare the password entered by the user with the hashed password stored in the database
userSchema.methods.isPasswordCorrect = async function (password) {
    return await bcrypt.compare(password, this.password);
};


// this method will be used to generate an access token for the user
userSchema.methods.generateAccessToken = function () {
    return jwt.sign(//jwt.sign(payload, secret, options);
        { _id: this._id,
           email: this.email, 
           username: this.username, 
        },
        process.env.ACCESS_TOKEN_SECRET,
        { expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN }
    );
};
// this method will be used to generate a refresh token for the user
userSchema.methods.generateRefreshToken = function () {
    return jwt.sign(
        { _id: this._id
        },
        process.env.REFRESH_TOKEN_SECRET,
        { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN }
    );
}

// this method will be used to generate a temporary token for the user
userSchema.methods.generateTemporaryToken = function () {
    const unHashedToken = crypto.randomBytes(32).toString("hex"); // Generate a random token
    const hashedToken = crypto.createHash("sha256").update(unHashedToken).digest("hex"); // Hash the token using SHA-256
    
    const tokenExpiry = Date.now() + 20 * 60 * 1000; // 20 minutes from now .Adding this to the current timestamp gives an expiry time 20 minutes in the future.
    return { unHashedToken, hashedToken, tokenExpiry };
}

export const User = mongoose.model("User", userSchema); 