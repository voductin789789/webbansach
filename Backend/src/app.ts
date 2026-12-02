import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import path from 'path';
import routes from './routes';
import { errorMiddleware } from './middlewares/error.middleware';
import { uploadDir } from './middlewares/upload.middleware';
import { clientOrigins, trustedProxies } from './config/env';
import { sendError } from './utils/response';

const app: Application = express();
const proxies = trustedProxies();
app.set('trust proxy', proxies.length ? proxies : false);
app.disable('x-powered-by');
app.use((_req, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); next(); });

// Middlewares
app.use(
  cors({
    origin: clientOrigins(),
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static uploaded files
const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
app.use('/uploads', (req, res, next) => {
  let requested: string;
  try { requested = decodeURIComponent(req.path); }
  catch { sendError(res, 'Đường dẫn ảnh không hợp lệ', 400); return; }
  const extension = path.posix.extname(requested).toLowerCase();
  const legacyCover = /^\/covers\/[a-zA-Z0-9_-]+\.svg$/i.test(requested);
  if (!legacyCover && !imageExtensions.has(extension)) {
    sendError(res, 'Không tìm thấy ảnh', 404);
    return;
  }
  res.set('Content-Security-Policy', "default-src 'none'; sandbox");
  next();
}, express.static(uploadDir, {
  dotfiles: 'deny', index: false, redirect: false,
  setHeaders(response, file) {
    if (path.relative(uploadDir, file).split(path.sep).join('/').match(/^images\/[0-9a-f-]{36}(?:-thumb)?\.webp$/)) {
      response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
  },
}));

// API routes
app.use('/api', routes);

// 404 Not Found handler
app.use((_req: Request, res: Response) => {
  sendError(res, 'Endpoint không tồn tại trên hệ thống', 404);
});

// Centralized error handler
app.use(errorMiddleware);

export default app;

