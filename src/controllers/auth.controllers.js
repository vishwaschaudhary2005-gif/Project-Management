import {User} from "../models/user.models.js";
import {ApiResponse} from "../utils/api-response.js";
import {ApiError} from "../utils/api-error.js";
import {asyncHandler} from "../utils/async-handler.js";
import {emailVerificationMailgenContent, forgotPasswordMailgenContent, sendEmail} from "../utils/mail.js";
import jwt from "jsonwebtoken";
import { createHash } from "node:crypto"; 


// This function generates access and refresh tokens for a user based on their userId by call that method. It retrieves the user from the database, generates the tokens, saves the refresh token to the user's record, and returns both tokens. If any error occurs during this process, it throws an ApiError with a 500 status code.
const generateAccessAndRefreshTokens = async(userId) => { //async means the function can perform tasks that take time (like fetching data from a database) without blocking other operations, and it allows us to use await inside it.
    try{
        const user = await User.findById(userId);
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();

        user.refreshToken = refreshToken; //we store the generated refresh token in the user's MongoDB document.
        await user.save({validateBeforeSave: false});//we disable that validation because we are only updating the refresh token
        return {accessToken, refreshToken};
    } catch(err) {
        throw new ApiError(500, "Error generating tokens");
    }
};

// take some data from the request body. If the user already exists, throw an error. Otherwise create a new user in the database
const registerUser = asyncHandler(async (req, res) => {
  const {username, email, password, role} = req.body; //req.body contains the data sent by the client.
 
  const existedUser = await User.findOne({$or: [{username}, {email}]}); //$or - MongoDB query. means at least one condition must be true.
  if(existedUser) {
    throw new ApiError(409, "User with this username or email already exists");
  } 
  
  const user = await User.create({username, email, password, isEmailVerified: false}); //the user has registered but hasn't clicked the verification link yet.that why false

  //this is used to varifiy user by sending email 
  const {unHashedToken, hashedToken, tokenExpiry} = user.generateTemporaryToken();
  user.emailVerificationToken = hashedToken;
  user.emailVerificationTokenExpiry = tokenExpiry;
  await user.save({validateBeforeSave: false});

  await sendEmail({
    email: user?.email, //?. is optional chaining.It prevents an error if user is null or undefined.
    subject: "Email Verification",
    mailgenContent: emailVerificationMailgenContent(
        user.username,
        `${req.protocol}://${req.get("host")}/api/v1/auth/verify-email/${unHashedToken}`
        //`${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unHashedToken}`      
      ),
    });

  const createdUser = await User.findById(user._id).select("-password -refreshToken -emailVerificationToken -emailVerificationTokenExpiry");//Finds the newly created user using their MongoDB ID.

  if(!createdUser) {
    throw new ApiError(500, "Error creating user");
    }

    return res.status(201).json(new ApiResponse(201,  {user: createdUser},"User created successfully and verification email sent on your email"));
});
 
// take some data from the request body. for login verification
const login = asyncHandler(async (req, res)=>{
  const {email, password, username} = req.body;

  if(!email){
    throw new ApiError(400,"email is required");
  }

  const user = await User.findOne({email});

  if(!user){
    throw new ApiError(400,"User does not exists");
  }
  
  const isPasswordValid = user.isPasswordCorrect(password);

  if(!isPasswordValid){
    throw new ApiError(400,"Invalid credentials")
  }
  
  const {accessToken, refreshToken} = await generateAccessAndRefreshTokens(user._id);

  const loggedInUser = await User.findById(user._id).select("-password -refreshToken -emailVerificationToken -emailVerificationTokenExpiry");//Finds the login user using their MongoDB ID. -means excluded.

  const option = {
    httpOnly: true, //httpOnly is a cookie security option.true means JavaScript running in the browser cannot access this cookie through document.cookie.It helps protect tokens from being stolen through certain XSS attacks.
    secure: process.env.NODE_ENV === "production" //=>secure = true ,true means Browser sends the cookie only over HTTPS connections. NODE_ENV = "development"=> secure = false,false means Browser can send the cookie over HTTP too.
  };
  return res.status(200).cookie("accessToken", accessToken, option).cookie("refreshToken", refreshToken, option)
      .json(new ApiResponse(200,{user: loggedInUser,accessToken,refreshToken},"User logged in successfully"
      )
     );
});

// take some data from the request body. for logout and clear set refreshToken empty which stored on database
const logoutUser = asyncHandler(async (req, res)=>{
  await User.findByIdAndUpdate(req.user._id, {$set:{refreshToken:""}},{after:true});

  const options = {
    httpOnly: true,
    secure: true,
  };

  return res.status(200).clearCookie("accessToken", options).clearCookie("refreshToken", options)
  .json(new ApiResponse(200, {}, "User logged out"));
    
});

// Fetches the currently logged-in user's information using req.user.
// The user information is attached by the verifyJWT middleware.
const getCurrentUser = asyncHandler(async (req, res) => {
  return res
     .status(200)
     .json(new ApiResponse(200, req.user, "Current user fetched successfully"))
});

// Verifies the user's email address using the verification token received in the URL.
// Hashes the received token and checks whether it matches the token stored in the database.
// Also checks whether the token has expired.
// If valid, clears the verification token and expiry, and marks the user's email as verified.
// const verifyEmail = asyncHandler(async (req, res)=> {
//   const {verificationToken} = req.params; // req.params contains route parameters extracted from the URL means used for to fetch token from url //http://localhost:8000/api/v1/auth/verify-email/f0d3709b59037c0104bdca05cbe30b40b3c2315888d7d98fafbc909591d8c9d2 .just like we use req.body for mongoDB. // verification object that get value from params , that is why need to write in routes

//   if(!verificationToken){
//     throw new ApiError(400, "Email verification token is missing");
//   }

//   // here we again convert unhashedToken to hashedToken because unhashedToken is available on user email because at time of user registration we send it and hashedToken and tokenExpiry store on database that is not possible access.

//    let hashedToken = createHash("sha256")
//                     .update(verificationToken)
//                     .digest("hex");//digest() generates the final hash."hex" tells Node.js to represent the hash as a hexadecimal string.
  
//   const user = await User.findOne({
//     emailVerificationToken: hashedToken,//Find a user whose emailVerificationToken field matches the value stored in hashedToken.
//     emailVerificationTokenExpiry: {$gt: Date.now()} //Find a user whose email verification token expiry time is greater than the current time.
//   }) 
  
//   if(!user){
//     throw new ApiError(400, "Token is invalid or expired");
//   }
  
//   user.emailVerificationToken = undefined; //undefined because in user.models it contain some value;
//   user.emailVerificationTokenExpiry = undefined;

//   user.isEmailVerified = true;
//   await user.save({validateBeforeSave: false});

//   return res.status(200).json(new ApiResponse(200, {isEmailVerified: true}, "Email is verified"))
// });

const verifyEmail = asyncHandler(async (req, res) => {

    const { verificationToken } = req.params;

    // Step 1: Check whether token exists in URL
    if (!verificationToken) {
        throw new ApiError(400, "Email verification token is missing");
    }

    // Step 2: Hash the token received from URL
    const hashedToken = createHash("sha256")
        .update(verificationToken)
        .digest("hex");

    // Step 3: Find user using hashed token (without expiry condition)
    const userByToken = await User.findOne({
        emailVerificationToken: hashedToken
    });

    // Step 4: Debugging statements
    console.log("User found:", !!userByToken);

    if (userByToken) {

        console.log(
            "Token expiry:",
            userByToken.emailVerificationTokenExpiry
        );

        console.log("Current time:", new Date());

        console.log(
            "Is expired:",
            userByToken.emailVerificationTokenExpiry <= new Date()
        );
    }

    // Step 5: Check whether user exists
    if (!userByToken) {
        throw new ApiError(400, "Token is invalid or expired");
    }

    // Step 6: Check whether token has expired
    if (userByToken.emailVerificationTokenExpiry <= new Date()) {
        throw new ApiError(400, "Token is invalid or expired");
    }

    // Step 7: Remove verification token and expiry
    userByToken.emailVerificationToken = undefined;
    userByToken.emailVerificationTokenExpiry = undefined;

    // Step 8: Mark email as verified
    userByToken.isEmailVerified = true;

    await userByToken.save({
        validateBeforeSave: false
    });

    // Step 9: Send response
    return res.status(200).json(
        new ApiResponse(
            200,
            { isEmailVerified: true },
            "Email is verified"
        )
    );
});


// Resends the email verification link if the user's email is not verified.
// Generates a new verification token, stores its hashed version and expiry in the database,
// and sends the new verification link to the user's registered email address.
const resendEmailVerification = asyncHandler(async (req, res)=> {
  const user = await User.findById(req.user?._id);

  if(!user){
    throw new ApiError(404, "User does not exist");
  }

  if(user.isEmailVerified){
    throw new ApiError(409, "Email is already verified")
  }

  //this is used to varifiy user by sending email 
  const {unHashedToken, hashedToken, tokenExpiry} = user.generateTemporaryToken();
  user.emailVerificationToken = hashedToken;
  user.emailVerificationTokenExpiry = tokenExpiry;
  await user.save({validateBeforeSave: false});

  await sendEmail({
    email: user?.email, //?. is optional chaining.It prevents an error if user is null or undefined.
    subject: "Email Verification",
    mailgenContent: emailVerificationMailgenContent(
        user.username,
        `${req.protocol}://${req.get("host")}/api/v1/auth/verify-email/${unHashedToken}`
        //`${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unHashedToken}`      
      ),
    });

    return res.status(200).json(new ApiResponse(200,{},"Mail has been sent to your email ID"));
});

// Generates a new access token when the existing access token expires.
// Gets the refresh token from cookies or the request body.
// Verifies the refresh token and checks whether it matches the token stored in the database.
// If valid, generates new access and refresh tokens, updates the refresh token in the database,
// and sends the new tokens to the client through cookies and JSON response.
const refreshAccessToken = asyncHandler(async (req, res)=> {
  const incomingRefreshToken = req.cookies?.refreshToken || req.body.generateRefreshToken;

  if(!incomingRefreshToken){
    throw new ApiError(401, "Unauthorized access");
  }

  try{
    const decodedToken = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET);

    const user = await User.findById(decodedToken?._id);
    if(!user){
      throw new ApiError(401, "Invalid refresh token");
    }

    if(incomingRefreshToken !== user?.refreshToken){
      throw new ApiError(401, "Refresh token is expired");
    }

    const options = {
      httpOnly: true,
      secure: true
    }

    const {accessToken, refreshToken:newRefreshToken} = await generateAccessAndRefreshTokens(user._id);

    user.refreshToken = newRefreshToken;
    await user.save();

    return res.status(200).cookie("accessToken", accessToken, options).cookie("refreshToken", newRefreshToken, options).json(new ApiResponse(200, {accessToken, refreshToken:newRefreshToken}, "Access token refreshed"));
  }
  catch(error){
    throw new ApiError(401, "Invalid refresh token")
  }
});

// Handles the forgot password request.
// Checks whether the user exists using their email address.
// Generates a temporary password reset token and its expiry time.
// Stores the hashed token and expiry time in the database.
// Sends a password reset link containing the unhashed token to the user's registered email address.
const forgotPasswordRequest = asyncHandler(async (req, res)=> {
  const {email} = req.body;

  const user = await User.findOne({email});

  if(!user){
    throw new ApiError(404, "User does not exist");
  }

  const {unHashedToken, hashedToken, tokenExpiry} = user.generateTemporaryToken();

  user.forgotPasswordToken = hashedToken;
  user.forgotPasswordTokenExpiry = tokenExpiry;
  await user.save({validateBeforeSave: false});

  await sendEmail({
    email: user?.email, //?. is optional chaining.It prevents an error if user is null or undefined.
    subject: "Password reset request",
    mailgenContent: forgotPasswordMailgenContent(
        user.username,
        `${process.env.FORGOT_PASSWORD_REDIRECT_URL}/${unHashedToken}`
    ) 
    });

    return res.status(200).json(new ApiResponse(200,{},"Password reset mail has been sent on your mail id"));
}); 

// Resets the user's password using the reset token received in the URL.
// Extracts the reset token from the URL and the new password from the request body.
// Hashes the received token and checks whether it matches the token stored in the database.
// Also checks whether the reset token has expired.
// If valid, clears the reset token and its expiry time.
// Updates the user's password with the new password and saves it in the database.
const resetForgotPassword = asyncHandler(async (req, res)=> {
  const {resetToken} = req.params;
  const {newPassword} = req.body;

  let hashedToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

  const user = await User.findOne({ // it allow to find user based on multiple condition where findById only allow by id
    forgotPasswordToken: hashedToken,
    forgotPasswordTokenExpiry: {$gt: Date.now()}
  });

  if(!user){
    throw new ApiError(400, "Token is invalid or expired")
  }

  user.forgotPasswordToken = undefined;
  user.forgotPasswordTokenExpiry = undefined;

  user.password = newPassword;
  await user.save({validateBeforeSave: false});

  return res.status(200).json(new ApiResponse(200, {}, "Password reset successfully"))

});

// Allows the currently logged-in user to change their password.
// Gets the old password and new password from the request body.
// Finds the currently logged-in user using their ID from req.user.
// Checks whether the entered old password matches the stored password.
// If the old password is incorrect, throws an error.
// If correct, updates the password with the new password and saves it in the database.
const changeCurrentPassword = asyncHandler(async (req, res)=> {
  const {oldPassword, newPassword} = req.body;

  const user = await User.findById(req.user?._id);

  if (!user) {
    throw new ApiError(404, "User does not exist");
  }

  const isPasswordValid = await user.isPasswordCorrect(oldPassword);

  if(!isPasswordValid){
    throw new ApiError(400, "Invalid old Password");
  }

  user.password = newPassword;
  await user.save({validateBeforeSave: false});

  return res.status(200).json(new ApiResponse(200, {}, "Password changed successfully"))


});

export {registerUser, login, logoutUser, getCurrentUser, verifyEmail, resendEmailVerification, refreshAccessToken, forgotPasswordRequest, resetForgotPassword, changeCurrentPassword};