import winston from "winston";
import path from "path";
import { Env } from "./env";

const { combine, timestamp, printf, colorize, errors, json } = winston.format;

const consoleFormat = printf(({ level, message, timestamp, stack }) => {
  return `${timestamp} [${level}] ${stack || message}`;
});

const transports: winston.transport[] = [
  new winston.transports.Console({
    format:
      Env.NODE_ENV === "production"
        ? combine(json())
        : combine(colorize(), consoleFormat),
  }),
];

if (!process.env.VERCEL && Env.NODE_ENV !== "production") {
  transports.push(
    // 📁 Error logs
    new winston.transports.File({
      filename: path.join("logs", "error.log"),
      level: "error",
      format: combine(json()),
    }),
    // 📁 All logs
    new winston.transports.File({
      filename: path.join("logs", "combined.log"),
      format: combine(json()),
    })
  );
}

const logger = winston.createLogger({
  level: Env.NODE_ENV === "production" ? "info" : "debug",
  format: combine(
    errors({ stack: true }),
    timestamp({ format: "YYYY-MM-DD HH:mm:ss" })
  ),
  transports,
});

export default logger;
