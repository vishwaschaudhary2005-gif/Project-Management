//This is your asyncHandler function. Its main purpose is to handle errors in asynchronous Express controllers without writing try-catch in every controller.
const asyncHandler = (requestHandler) => {//A function that accepts another function as an argument is called a Higher-Order Function.
  return (req, res, next) => {
    Promise.resolve(requestHandler(req, res, next)).catch((err) => next(err));
  };
};

export {asyncHandler}; 