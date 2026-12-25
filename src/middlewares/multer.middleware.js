//The main purpose of your entire Multer code is to receive files uploaded by users and save them in a specific folder on your server with a unique filename, while limiting their size to 1 MB.
import multer from "multer";

const storage = multer.diskStorage({
    destination: function (req, file, cb){
        cb(null, `./public/images`); //null → There is no error.
    },
    filename: function (req, file, cb){
        cb(null, `${Date.now()}-${file.originalname}`);
    }
});

export const upload = multer({
    storage,
    limits: {
        fileSize: 1 * 1000 * 1000,
    }
});