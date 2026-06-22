module.exports = {
  apps: [{
    name: 'ai-interview-copilot-frontend',
    script: 'node_modules/.bin/next',
    args: 'start',
    cwd: '/root/ai-interview-copilot-frontend/ai-interview-copilot-frontend',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
  PORT: 3000,
  // BACKEND_URL: базовый адрес FastAPI (включая /api). Без завершающего слеша.
  // Для продакшена используем localhost для внутренних запросов (устраняет self-proxy warnings)
  BACKEND_URL: 'http://localhost:8000/api'
    },
    log_file: '/var/log/pm2/ai-interview-copilot-frontend.log',
    out_file: '/var/log/pm2/ai-interview-copilot-frontend-out.log',
    error_file: '/var/log/pm2/ai-interview-copilot-frontend-error.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
  }]
}
