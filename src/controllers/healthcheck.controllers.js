//this file contains main logic for health check api
import {ApiResponse} from "../utils/api-response.js";
import {asyncHandler} from "../utils/async-handler.js";

// const healthCheck = async (req, res, next) => {
//   try {
//     const user = await getUserFromDB(); // Replace with your actual logic to fetch user data from the database
//     res.status(200).json(new ApiResponse(200, { message: "Health check successful" }));
//   } catch (error) {
//     next(error);
//   }
// };

const healthCheck = asyncHandler(async (req, res) => {
  res.status(200).json(new ApiResponse(200, { message: "Health check successful" }));
})

export { healthCheck };