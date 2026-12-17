/*
 * This middleware verifies whether a user is authenticated before accessing protected routes.
 *
 * It checks for the presence of an access token in the request cookies or Authorization header.
 *
 * If the token is valid, it decodes the token to retrieve the user's ID and fetches the corresponding user from the database.
 *
 * It then attaches the authenticated user's information to the request object (req.user) so that the next middleware or controller can access it.
 *
 * If the token is missing, invalid, expired, or the user does not exist, it throws an unauthorized error.
 *
 * This middleware centralizes authentication logic and avoids repeatedly verifying JWT tokens and fetching user information in every protected controller.
 */
import {User} from '../models/user.models.js';
import {ApiError} from '../utils/api-error.js';
import {asyncHandler} from '../utils/async-handler.js';
import jwt from 'jsonwebtoken';

export const verifyJWT = asyncHandler(async (req, res, next) => {
    const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ","");
    if(!token){
        throw new ApiError(401, "Unauthorized request");
    }

    try{
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);// Verify the token and decode it
        const user = await User.findById(decodedToken?._id).select("-password -refreshToken -emailVerificationToken -emailVerificationTokenExpiry");//decodedToken?._id "If decodedToken exists, give me its _id. Otherwise, return undefined instead of throwing an error."
        
        if(!user){
        throw new ApiError(401, "Invalid access token");
        }

        req.user = user;// Here, we attach the authenticated user's information to the Express request object.Because the next controller might need the logged-in user's ID
        next(); // we can access the authenticated user's information using: req.user in the next middleware or controller. used for logout.
     
    }

    catch (error) {
        throw new ApiError(401, "Invalid access token");
    }
});