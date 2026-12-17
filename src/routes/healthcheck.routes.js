//this file used to connect URLs and HTTP methods to controllers means Defines API endpoints
import {Router} from 'express'; 
import { healthCheck } from '../controllers/healthcheck.controllers.js'; 

const router = Router();

router.route("/").get(healthCheck); //It maps GET requests to the root path of this router to the healthCheck controller.

export default router;