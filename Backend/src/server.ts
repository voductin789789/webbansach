import { mailSettings, requireDatabaseUrl } from './config/env';
import app from './app';
import prisma from './config/prisma';

requireDatabaseUrl();

const PORT = Number(process.env.PORT || 3000);
const host = mailSettings()?.provider === 'local' ? '127.0.0.1' : '0.0.0.0';

const server = app.listen(PORT, host, () => {
  console.log(`🚀 Server đang chạy tại: http://localhost:${PORT}`);
  console.log(`📡 Health check: http://localhost:${PORT}/api/health`);
  console.log(`📡 Readiness check: http://localhost:${PORT}/api/ready`);
});

// Xử lý đóng kết nối an toàn khi tắt server
const handleShutdown = async (signal: string) => {
  console.log(`\nNhận tín hiệu ${signal}. Đang đóng các kết nối...`);
  server.close(async () => {
    await prisma.$disconnect();
    console.log('✅ Đã ngắt kết nối Prisma Database và dừng server.');
    process.exit(0);
  });
};

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));

