//this file used to connect URLs and HTTP methods to controllers means Defines API endpoints
import { Router } from 'express';
import { login, registerUser, logoutUser, verifyEmail, refreshAccessToken, forgotPasswordRequest, resetForgotPassword, getCurrentUser, changeCurrentPassword, resendEmailVerification } from '../controllers/auth.controllers.js';

import { validate } from '../middlewares/validator.middleware.js';
import { userChangeCurrentPasswordValidator, userForgotPasswordValidator, userLoginValidator, userRegisterValidator, userResetForgotPasswordValidator } from '../validators/index.js';

import { verifyJWT } from '../middlewares/auth.middleware.js';

const router = Router();

//unsecured routes
router.route('/register').post(userRegisterValidator(), validate, registerUser); //router.route('/logout')=>This defines the URL endpoint. .post(...)=>This means the logout endpoint accepts an HTTP POST request. all writen inside the parenthesis are the execute in writen sequence

router.route('/login').post(userLoginValidator(), validate, login);

router.route('/verify-email/:verificationToken').get(verifyEmail);

router.route('/refresh-token').post(refreshAccessToken);

router.route('/forgot-password').post(userForgotPasswordValidator(), validate, forgotPasswordRequest);

router.route('/reset-password/:resetToken').post(userResetForgotPasswordValidator(), validate, resetForgotPassword);

//secured routes
router.route('/logout').post(verifyJWT, logoutUser);

router.route('/current-user').get(verifyJWT, getCurrentUser); //replace post by get.

router.route('/resend-email-verification').post(verifyJWT, resendEmailVerification);

router.route('/change-password').post(verifyJWT, userChangeCurrentPasswordValidator(), validate, changeCurrentPassword);


export default router;