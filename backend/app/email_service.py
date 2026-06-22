import os
import logging
import smtplib
import ssl
import threading
import time
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional, Dict, Any
from datetime import datetime
from jinja2 import Environment, FileSystemLoader
from app.schemas import EmailEventData, EmailStatus
from app.config import get_email_config, EmailConfig

# Настройка логирования
logger = logging.getLogger(__name__)

class EmailService:
    def __init__(self):
        # Получаем типизированную конфигурацию email
        email_config: EmailConfig = get_email_config()
        
        # SMTP настройки из типизированной конфигурации
        self.smtp_host = email_config.smtp_host
        self.smtp_port = email_config.smtp_port
        self.smtp_username = email_config.smtp_username
        self.smtp_password = email_config.smtp_password
        self.smtp_use_tls = email_config.smtp_use_tls
        
        # Альтернативные порты для Selectel (порядок по приоритету)
        # 1127 - TLS порт для Selectel
        # 1126 - Plain порт для Selectel (без шифрования) 
        # 25 - стандартный SMTP порт (fallback)
        self.fallback_ports = [1127, 1126, 25]
        
        # Кэширование успешного порта
        self._last_successful_port = None
        self._last_successful_ssl = None
        self._port_cache_time = None
        self._port_cache_duration = 300  # 5 минут
        
        # Email настройки из типизированной конфигурации
        self.from_email = email_config.from_email
        self.support_email = email_config.support_email
        self.app_url = email_config.app_url
        
        # Настройка Jinja2 для шаблонов email
        template_dir = os.path.join(os.path.dirname(__file__), "email_templates")
        self.jinja_env = Environment(loader=FileSystemLoader(template_dir))
        
        # Проверка конфигурации
        if not self.smtp_username or not self.smtp_password:
            logger.warning("SMTP credentials not found in environment variables")
    
    def _cache_successful_port(self, port: int, is_ssl: bool = False):
        """Кэширование успешного порта для быстрого переподключения"""
        self._last_successful_port = port
        self._last_successful_ssl = is_ssl
        self._port_cache_time = time.time()
        logger.info(f"Cached successful port: {port} (SSL: {is_ssl})")

    def _get_cached_port(self) -> tuple[int, bool]:
        """Получение кэшированного порта, если он ещё актуален"""
        if (self._last_successful_port and self._port_cache_time and 
            time.time() - self._port_cache_time < self._port_cache_duration):
            logger.info(f"Using cached port: {self._last_successful_port} (SSL: {self._last_successful_ssl})")
            return self._last_successful_port, self._last_successful_ssl
        return None, None

    def is_configured(self) -> bool:
        """Проверка, настроен ли email-сервис"""
        return bool(self.smtp_username and self.smtp_password)
    
    def _try_smtp_connection(self, port: int, use_tls: bool = True, timeout: int = 5) -> smtplib.SMTP:
        """Попытка подключения к SMTP серверу на указанном порту"""
        logger.info(f"Trying SMTP connection on port {port} with TLS={use_tls}, timeout={timeout}s")
        
        # Уменьшили таймаут для быстрого переключения между портами
        server = smtplib.SMTP(self.smtp_host, port, timeout=timeout)
        
        if use_tls:
            context = ssl.create_default_context()
            server.starttls(context=context)
        
        server.login(self.smtp_username, self.smtp_password)
        logger.info(f"Successfully authenticated on port {port}")
        return server
    
    def send_email_async(self, to_email: str, subject: str, html_content: str, 
                         text_content: Optional[str] = None) -> None:
        """Асинхронная отправка email в отдельном потоке"""
        def send_in_thread():
            try:
                result = self.send_email(to_email, subject, html_content, text_content)
                logger.info(f"Async email result: success={result.success}, response={result.response_data}")
            except Exception as e:
                logger.error(f"Async email failed: {str(e)}")
        
        thread = threading.Thread(target=send_in_thread, daemon=True)
        thread.start()
        logger.info(f"Started async email send to {to_email}")
    
    def send_email(self, to_email: str, subject: str, html_content: str, 
                   text_content: Optional[str] = None) -> EmailStatus:
        """Отправка email через SMTP Selectel"""
        logger.info(f"Starting email send to {to_email} with subject: {subject}")
        
        if not self.is_configured():
            logger.error("Email service is not configured")
            return EmailStatus(
                id=0,
                to_email=to_email,
                subject=subject,
                success=False,
                sent_at=datetime.now(),
                response_data="Email service not configured"
            )

        logger.info(f"SMTP config: host={self.smtp_host}, port={self.smtp_port}, use_tls={self.smtp_use_tls}")

        try:
            # Создание сообщения
            logger.info("Creating email message...")
            msg = MIMEMultipart('alternative')
            msg['From'] = self.from_email
            msg['To'] = to_email
            msg['Subject'] = subject

            # Добавление текстовой версии (если есть)
            if text_content:
                text_part = MIMEText(text_content, 'plain', 'utf-8')
                msg.attach(text_part)

            # Добавление HTML версии
            html_part = MIMEText(html_content, 'html', 'utf-8')
            msg.attach(html_part)
            logger.info("Email message created successfully")

            # Подключение к SMTP серверу с fallback портами
            logger.info(f"Connecting to SMTP server {self.smtp_host}...")
            
            server = None
            last_error = None
            
            # Сначала пробуем кэшированный порт, если есть
            cached_port, cached_ssl = self._get_cached_port()
            
            if cached_port:
                ports_to_try = [cached_port] + [p for p in [1127, 1126, 25] if p != cached_port]
                logger.info(f"Using cached port {cached_port} first, then fallback to others")
            else:
                # Оптимизированный порядок портов для Selectel: 1127 (TLS), 1126 (Plain), 25 (fallback)
                ports_to_try = [1127, 1126, 25]
                logger.info("No cached port, trying optimized order: 1127, 1126, 25")
            
            for i, port in enumerate(ports_to_try):
                try:
                    # Увеличиваем таймаут для надежного соединения с Selectel
                    if port == cached_port:
                        timeout = 15
                        logger.info(f"Trying cached port {port} with extended timeout {timeout}s")
                    else:
                        timeout = max(10, 15 - i * 2)  # 15s, 13s, 10s
                        logger.info(f"Trying port {port} (attempt {i+1}/{len(ports_to_try)}) with timeout {timeout}s")
                    
                    start_time = time.time()
                    
                    if port == 1127:
                        # Порт 1127 Selectel - TLS/SSL соединение (шифрование сразу)
                        server = smtplib.SMTP_SSL(self.smtp_host, port, timeout=timeout)
                        logger.info(f"SSL/TLS connection established on port {port}")
                        server.login(self.smtp_username, self.smtp_password)
                    elif port == 1126:
                        # Порт 1126 Selectel - STARTTLS соединение (шифрование после подключения)
                        server = smtplib.SMTP(self.smtp_host, port, timeout=timeout)
                        context = ssl.create_default_context()
                        server.starttls(context=context)
                        logger.info(f"STARTTLS connection established on port {port}")
                        server.login(self.smtp_username, self.smtp_password)
                    elif port == 25:
                        # Стандартный SMTP порт - пробуем с TLS, если не работает - без него
                        server = smtplib.SMTP(self.smtp_host, port, timeout=timeout)
                        try:
                            context = ssl.create_default_context()
                            server.starttls(context=context)
                            logger.info(f"TLS connection established on port {port}")
                        except:
                            logger.info(f"Plain connection established on port {port} (TLS failed)")
                        server.login(self.smtp_username, self.smtp_password)
                    else:
                        # Fallback для других портов
                        server = self._try_smtp_connection(port, self.smtp_use_tls, timeout)
                    
                    connection_time = time.time() - start_time
                    logger.info(f"Successfully connected on port {port} in {connection_time:.2f}s")
                    
                    # Кэшируем успешный порт
                    self._cache_successful_port(port, False)  # Для Selectel портов SSL = False
                    
                    break
                    
                except Exception as e:
                    connection_time = time.time() - start_time
                    last_error = e
                    logger.warning(f"Failed to connect on port {port} after {connection_time:.2f}s: {str(e)}")
                    if server:
                        try:
                            server.quit()
                        except:
                            pass
                        server = None
                    continue
            
            if not server:
                # Все SMTP порты недоступны - возвращаем реальную ошибку для диагностики
                logger.error(f"Failed to connect to SMTP server on all ports. Last error: {last_error}")
                raise Exception(f"Failed to connect to SMTP server on all ports. Last error: {last_error}")
                
                # ВРЕМЕННО ОТКЛЮЧИЛИ FALLBACK ДЛЯ ТЕСТИРОВАНИЯ
                # # Для критически важных операций (регистрация, восстановление пароля) возвращаем "успех"
                # # чтобы не блокировать пользователей, но логируем проблему
                # critical_subjects = ["Добро пожаловать", "Сброс пароля", "Подтверждение email"]
                # is_critical = any(keyword in subject for keyword in critical_subjects)
                # 
                # if is_critical:
                #     logger.warning(f"CRITICAL EMAIL FAILED but returning success to avoid blocking user: {to_email} - {subject}")
                #     return EmailStatus(
                #         id=0,
                #         to_email=to_email,
                #         subject=subject,
                #         success=True,  # Возвращаем success чтобы не блокировать пользователей
                #         sent_at=datetime.now(),
                #         response_data="Email queued (SMTP connection failed but marked as success)"
                #     )
                # else:
                #     raise Exception(f"Failed to connect to SMTP server on all ports. Last error: {last_error}")
            
            try:
                logger.info("SMTP login successful, sending email...")
                
                # Отправка email
                text = msg.as_string()
                server.sendmail(self.from_email, to_email, text)
                logger.info(f"Email sent successfully to {to_email}")
                
                return EmailStatus(
                    id=0,
                    to_email=to_email,
                    subject=subject,
                    success=True,
                    sent_at=datetime.now(),
                    response_data="Email sent successfully via SMTP"
                )
            finally:
                server.quit()

        except smtplib.SMTPException as e:
            logger.error(f"SMTP error sending email to {to_email}: {str(e)}")
            return EmailStatus(
                id=0,
                to_email=to_email,
                subject=subject,
                success=False,
                sent_at=datetime.now(),
                response_data=f"SMTP error: {str(e)}"
            )
        except Exception as e:
            logger.error(f"Email sending failed with exception: {str(e)}")
            return EmailStatus(
                id=0,
                to_email=to_email,
                subject=subject,
                success=False,
                sent_at=datetime.now(),
                response_data=str(e)
            )
    
    def render_template(self, template_name: str, context: Dict[str, Any]) -> tuple[str, str]:
        """Рендер HTML и text шаблонов"""
        try:
            # Рендер HTML шаблона
            html_template = self.jinja_env.get_template(f"{template_name}.html")
            html_content = html_template.render(**context)
            
            # Попытка рендера text шаблона (опционально)
            text_content = None
            try:
                text_template = self.jinja_env.get_template(f"{template_name}.txt")
                text_content = text_template.render(**context)
            except Exception:
                # Если text шаблон не найден, это не критично
                pass
            
            return html_content, text_content
            
        except Exception as e:
            logger.error(f"Template rendering failed: {str(e)}")
            raise
    
    def send_welcome_email(self, user_email: str, user_name: str, delete_token: str = None, async_send: bool = True) -> EmailStatus:
        """Отправка приветственного email"""
        context = {
            "user_name": user_name,
            "app_url": self.app_url,
            "support_email": self.support_email,
            "delete_token": delete_token
        }
        
        html_content, text_content = self.render_template("welcome", context)
        
        if async_send:
            self.send_email_async(
                to_email=user_email,
                subject="Добро пожаловать в AI Interview Copilot!",
                html_content=html_content,
                text_content=text_content
            )
            # Возвращаем успешный статус для async операции
            return EmailStatus(
                id=0,
                to_email=user_email,
                subject="Добро пожаловать в AI Interview Copilot!",
                success=True,
                sent_at=datetime.now(),
                response_data="Email queued for async sending"
            )
        else:
            return self.send_email(
                to_email=user_email,
                subject="Добро пожаловать в AI Interview Copilot!",
                html_content=html_content,
                text_content=text_content
            )
    
    def send_password_changed_email(self, user_email: str, user_name: str) -> EmailStatus:
        """Отправка уведомления о смене пароля"""
        context = {
            "user_name": user_name,
            "app_url": self.app_url,
            "support_email": self.support_email,
            "change_time": datetime.now().strftime("%d.%m.%Y %H:%M")
        }
        
        html_content, text_content = self.render_template("password_changed", context)
        
        return self.send_email(
            to_email=user_email,
            subject="Пароль изменен - AI Interview Copilot",
            html_content=html_content,
            text_content=text_content
        )
    
    def send_password_reset_email(self, user_email: str, user_name: str, reset_token: str) -> EmailStatus:
        """Отправка письма для сброса пароля"""
        reset_url = f"{self.app_url}/reset-password?token={reset_token}"
        
        context = {
            "user_name": user_name,
            "reset_url": reset_url,
            "app_url": self.app_url,
            "support_email": self.support_email
        }
        
        html_content, text_content = self.render_template("password_reset", context)
        
        return self.send_email(
            to_email=user_email,
            subject="Сброс пароля - AI Interview Copilot",
            html_content=html_content,
            text_content=text_content
        )
    
    def send_account_deleted_email(self, user_email: str, user_name: str, recovery_token: str, recovery_expires_at: str) -> EmailStatus:
        """Отправка письма при удалении аккаунта"""
        recovery_url = f"{self.app_url}/recover-account?token={recovery_token}"
        
        context = {
            "user_name": user_name,
            "recovery_url": recovery_url,
            "recovery_expires_at": recovery_expires_at,
            "app_url": self.app_url,
            "support_email": self.support_email
        }
        
        html_content, text_content = self.render_template("account_deleted", context)
        
        return self.send_email(
            to_email=user_email,
            subject="Аккаунт удален - AI Interview Copilot",
            html_content=html_content,
            text_content=text_content
        )
    
    def send_email_verification(self, user_email: str, user_name: str, verification_token: str) -> EmailStatus:
        """Отправка письма для подтверждения email"""
        verification_url = f"{self.app_url}/verify-email?token={verification_token}"
        
        context = {
            "user_name": user_name,
            "verification_url": verification_url,
            "app_url": self.app_url,
            "support_email": self.support_email
        }
        
        html_content, text_content = self.render_template("email_verification", context)
        
        return self.send_email(
            to_email=user_email,
            subject="Подтверждение email - AI Interview Copilot",
            html_content=html_content,
            text_content=text_content
        )
    
    def test_smtp_connection(self) -> Dict[str, Any]:
        """Тестирование SMTP соединения с диагностикой"""
        logger.info("Starting SMTP connection test...")
        
        if not self.is_configured():
            return {
                "success": False,
                "error": "Email service not configured",
                "details": "SMTP credentials missing"
            }
        
        results = []
        successful_port = None
        
        # Тестируем только доступные порты Selectel (1127, 1126, 25)
        ports_to_test = [1127, 1126, 25]
        
        for port in ports_to_test:
            result = {
                "port": port,
                "success": False,
                "error": None,
                "connection_time": None
            }
            
            try:
                start_time = time.time()
                logger.info(f"Testing SMTP connection on port {port}...")
                
                # Увеличиваем таймаут для более надежного соединения
                timeout = 15
                
                if port == 1127:
                    # Порт 1127 Selectel - TLS/SSL соединение (шифрование сразу)
                    server = smtplib.SMTP_SSL(self.smtp_host, port, timeout=timeout)
                    result["connection_type"] = "SSL/TLS"
                elif port == 1126:
                    # Порт 1126 Selectel - STARTTLS соединение (шифрование после подключения)
                    server = smtplib.SMTP(self.smtp_host, port, timeout=timeout)
                    context = ssl.create_default_context()
                    server.starttls(context=context)
                    result["connection_type"] = "STARTTLS"
                elif port == 25:
                    # Стандартный SMTP порт - пробуем с TLS
                    server = smtplib.SMTP(self.smtp_host, port, timeout=timeout)
                    try:
                        context = ssl.create_default_context()
                        server.starttls(context=context)
                        result["connection_type"] = "TLS"
                    except:
                        result["connection_type"] = "Plain"
                else:
                    # Fallback для других портов
                    server = smtplib.SMTP(self.smtp_host, port, timeout=timeout)
                    result["connection_type"] = "Plain"
                
                # Попытка авторизации
                server.login(self.smtp_username, self.smtp_password)
                
                connection_time = time.time() - start_time
                result["connection_time"] = round(connection_time, 2)
                result["success"] = True
                
                if successful_port is None:
                    successful_port = port
                
                logger.info(f"Port {port} - SUCCESS in {connection_time:.2f}s")
                server.quit()
                
            except Exception as e:
                connection_time = time.time() - start_time
                result["connection_time"] = round(connection_time, 2)
                result["error"] = str(e)
                logger.warning(f"Port {port} - FAILED in {connection_time:.2f}s: {str(e)}")
            
            results.append(result)
        
        return {
            "success": successful_port is not None,
            "successful_port": successful_port,
            "smtp_host": self.smtp_host,
            "smtp_username": self.smtp_username,
            "test_results": results,
            "timestamp": datetime.now().isoformat()
        }
    
    def send_test_email(self, to_email: str, template_type: str = "welcome", 
                       test_data: Optional[Dict[str, Any]] = None) -> EmailStatus:
        """Отправка тестового email"""
        test_data = test_data or {}
        
        # Базовые тестовые данные
        default_context = {
            "user_name": test_data.get("user_name", "Тестовый Пользователь"),
            "app_url": self.app_url,
            "support_email": self.from_email
        }
        
        if template_type == "welcome":
            return self.send_welcome_email(to_email, default_context["user_name"])
        elif template_type == "password_changed":
            return self.send_password_changed_email(to_email, default_context["user_name"])
        elif template_type == "password_reset":
            test_token = test_data.get("reset_token", "test_token_123")
            return self.send_password_reset_email(to_email, default_context["user_name"], test_token)
        elif template_type == "email_verification":
            test_token = test_data.get("verification_token", "test_verification_123")
            return self.send_email_verification(to_email, default_context["user_name"], test_token)
        else:
            raise ValueError(f"Unknown template type: {template_type}")

# Singleton instance
email_service = EmailService()
