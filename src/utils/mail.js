//Sends verification and password-reset emails using Nodemailer and Mailgen.
import Mailgen from "mailgen"; //creates beautiful e-mails using a clean, responsive, and customizable template.

import nodemailer from "nodemailer";//sends emails using Node.js and Nodemailer library. 


//Function to send email using nodemailer
const sendEmail = async (options) => {
    const mailGenerator =new Mailgen({
        theme: "default",
        product: {      
            name: "Project Management App", 
            link: "http://taskmanager.com",
        }
    });

    const emailTextual = mailGenerator.generatePlaintext(options.mailgenContent);
    const emailHTML = mailGenerator.generate(options.mailgenContent);

    // create a transporter object using the default SMTP transport
    const transporter = nodemailer.createTransport({
        host: process.env.MAILTRAP_SMTP_HOST,
        port: process.env.MAILTRAP_SMTP_PORT,
        auth: {
            user: process.env.MAILTRAP_SMTP_USER,
            pass: process.env.MAILTRAP_SMTP_PASS,
        },
    });

    // send mail with defined transport object
    const mail = {
        from: "Mail.taskmanager@example.com ",
        to: options.email,
        subject: options.subject,
        text: emailTextual,
        html: emailHTML,
    };

try{
    await transporter.sendMail(mail);
} catch (error) {
    console.error("Email service failed siliently. make sure that you have porvided your mailtrap credentials in the .env file, Error", error);
}

}

// Mailgen configuration used to generate email content
const emailVerificationMailgenContent = (username, verificationUrl) => {
    return {
        body: {
            name: username, 
            intro: "Welcome to our project management app! We're excited to have you on board.",
            action: {
                instructions: "To get started, please verify your email address by clicking the button below:", 
                button: {
                    color: "#22BC66", 
                    text: "Verify Email",
                    link: verificationUrl,
                },
            },
            outro: "Need help, or have questions? Just reply to this email, we'd love to help.",
        },
    };
};

const forgotPasswordMailgenContent = (username, resetUrl) => {
    return {
        body: {
            name: username,
            intro: "You have requested to reset your password.",
            action: {   
                instructions: "To reset your password, please click the button below:",
                button: {
                    color: "#FF0000", 
                    text: "Reset Password",
                    link: resetUrl,
                },
            },
            outro: "Need help, or have questions? Just reply to this email, we'd love to help.",
        },
    };
};

export { emailVerificationMailgenContent, forgotPasswordMailgenContent, sendEmail };
