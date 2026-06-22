/**
 * Страница согласия на обработку персональных данных
 */
"use client";

import { Box, Container, Divider, Stack, Typography } from "@mui/material";
import { HeaderMUI as Header, FooterMUI as Footer } from "@/components/home";

const sectionTitleSx = {
  fontSize: { xs: "1.5rem", md: "1.75rem" },
  fontWeight: 700,
  color: "var(--color-brand-secondary)",
};

const bodyTextSx = {
  color: "var(--color-text-muted)",
  lineHeight: 1.7,
  fontSize: { xs: "0.95rem", md: "1rem" },
};

const dividerSx = { borderColor: "var(--color-border-muted)" };

type LegalSection = {
  title: string | null;
  paragraphs: string[];
};

const consentSections: LegalSection[] = [
  {
    title: null,
    paragraphs: [
      "Я, (далее — Субъект ПДн), даю свое добровольное, конкретное, информированное и сознательное согласие Demo Operator LLC (Demo Operator LLC, registration number DEMO-000000, юридический адрес: Example address; контактный email: privacy@example.com; далее — Оператор) на обработку моих персональных данных на следующих условиях:",
    ],
  },
  {
    title: "Цели обработки ПДн:",
    paragraphs: [
      "Регистрация, авторизация и управление аккаунтом в сервисе AI Interview Copilot.",
      "Предоставление функционала интервью в реальном времени с ИИ-подсказками.",
      "Подготовка к собеседованиям: создание проектов, стадий, анализ вакансий (по ссылке/тексту), генерация вопросов и ответов.",
      "Хранение истории интервью, аналитики и рекомендаций.",
      "Обработка резюме как контекста для персонализации.",
      "Отправка сервисных уведомлений (восстановление пароля, изменения в аккаунте).",
      "Поддержка пользователей.",
      "Обеспечение безопасности и предотвращение злоупотреблений.",
      "Аналитика и улучшение качества сервиса.",
      "Управление тарифами и лимитами минут.",
      "Обработка осуществляется исключительно для указанных целей и не включает маркетинг или передачу третьим лицам без моего дополнительного согласия.",
    ],
  },
  {
    title: "Перечень обрабатываемых ПДн:",
    paragraphs: [
      "Идентификационные/контактные: имя, email, пароль (в хэшированном виде), GUID пользователя, даты регистрации/обновления.",
      "Профильные: тариф/план, остаток минут.",
      "Данные интервью и подготовки: должность/позиция, цель интервью, ссылка/текст вакансии, заметки, язык/режим ИИ, данные проектов (название, стадия, даты), сгенерированные вопросы/ответы, история подготовки.",
      "Контент коммуникаций: сообщения с ИИ, транскрипции речи (интервьюера и кандидата), результаты анализа.",
      "Файлы: загруженное резюме (файл и текст), имя файла, размер, MIME-тип, дата загрузки.",
      "Изображения: скриншоты экрана, метаданные (размер, формат).",
      "Аудио: временные аудиопотоки для транскрипции (не хранятся).",
      "Технические: IP-адрес, user-agent, сведения об устройстве, cookies, токены (хэшированные), время использования.",
      "Служебные: причина удаления аккаунта, токены восстановления, метки времени.",
      "Все ПДн относятся к категории общих (не специальные или биометрические).",
    ],
  },
  {
    title: "Перечень действий с ПДн и способы обработки:",
    paragraphs: [
      "Действия: сбор, запись, систематизация, накопление, хранение, уточнение (обновление, изменение), извлечение, использование, передача (предоставление, доступ), блокирование, удаление, уничтожение.",
      "Способы: автоматизированная обработка с использованием вычислительной техники (включая ИИ); сбор через формы, микрофон и экран; хранение в БД и файловом хранилище.",
      "Передача внешним процессорам (поручителям): для распознавания речи, генерации ИИ-ответов, аналитики событий, отправки email (SMTP-провайдер Selectel), мониторинга ошибок (Sentry, без PII). Передача на основании договоров поручения с обеспечением конфиденциальности.",
      "Трансграничная передача: не осуществляется; все данные хранятся в РФ.",
    ],
  },
  {
    title: "Срок действия согласия и хранения ПДн:",
    paragraphs: [
      "Согласие действует до отзыва мной или достижения целей обработки.",
      "Сроки хранения: данные аккаунта и контента — до удаления аккаунта (мягкое удаление с восстановлением до 180 дней); аудио — временно (до закрытия сессии); токены — от 120 секунд до 90 дней; логи — до 3 лет. По истечении — уничтожение или анонимизация.",
      "Меры безопасности: Оператор обеспечивает безопасность ПДн в соответствии со ст. 19 Закона № 152-ФЗ: HTTPS/WSS, хэширование, CSRF-защита, валидация файлов, мониторинг, отзыв токенов. В случае утечки — уведомление Роскомнадзора и меня в течение 24 часов.",
      "Права Субъекта ПДн: Я имею право на доступ, уточнение, блокирование, уничтожение ПДн, отзыв согласия (ст. 14–17 Закона № 152-ФЗ). Запросы направляются по email: privacy@example.com или через аккаунт. Срок ответа — 10 рабочих дней.",
      "Отзыв согласия: Я могу отозвать согласие в любой момент, направив заявление по email privacy@example.com или через форму в аккаунте. Отзыв не затрагивает обработку, выполненную до отзыва, и может привести к блокировке доступа к Сервису.",
      "Я подтверждаю, что ознакомлен(а) с Политикой обработки персональных данных Оператора (доступна по ссылке:), понимаю последствия обработки и даю согласие свободно, своей волей и в своем интересе.",
    ],
  },
];


const renderSection = (section: LegalSection, index: number) => {
  const titleId = section.title ? `section-${index + 1}` : undefined;

  return (
    <Box
      key={`section-${index}`}
      component="section"
      aria-labelledby={titleId}
      aria-label={section.title ? undefined : "Вступление"}
    >
      {section.title && (
        <Typography id={titleId} component="h2" sx={sectionTitleSx}>
          {section.title}
        </Typography>
      )}
      <Stack spacing={1.5} sx={{ mt: section.title ? 2 : 0 }}>
        {section.paragraphs.map((paragraph, paragraphIndex) => (
          <Typography
            key={`paragraph-${index}-${paragraphIndex}`}
            component="p"
            sx={bodyTextSx}
          >
            {paragraph}
          </Typography>
        ))}
      </Stack>
    </Box>
  );
};

export default function PersonalDataConsentPage() {
  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "var(--color-brand-bg)" }}>
      <Header />

      <Box
        component="main"
        sx={{
          pt: { xs: 14, md: 18 },
          pb: { xs: 8, md: 12 },
          position: "relative",
          overflow: "hidden",
        }}
      >
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background:
              "radial-gradient(circle at 20% 25%, var(--color-primary-08) 0%, transparent 55%), radial-gradient(circle at 85% 30%, var(--color-glow-light) 0%, transparent 60%)",
            opacity: 1,
          }}
        />

        <Container maxWidth="lg" sx={{ position: "relative", zIndex: 1 }}>
          <Stack spacing={{ xs: 4, md: 6 }}>
            <Stack spacing={2} sx={{ textAlign: "center", alignItems: "center" }}>
              <Typography
                component="h1"
                sx={{
                  fontSize: { xs: "2.2rem", md: "3rem" },
                  fontWeight: 900,
                  letterSpacing: "-0.03em",
                  color: "var(--color-brand-secondary)",
                }}
              >
                Согласие на обработку персональных данных
              </Typography>
              <Typography
                sx={{
                  fontSize: { xs: "1rem", md: "1.2rem" },
                  color: "var(--color-text-muted)",
                  maxWidth: 760,
                }}
              >
                Документ о добровольном согласии на обработку персональных данных в сервисе AI Interview Copilot
              </Typography>
            </Stack>

            <Box
              sx={{
                backgroundColor: "var(--color-surface-glass)",
                border: "1px solid var(--color-border-muted)",
                borderRadius: { xs: 3, md: 4 },
                px: { xs: 3, md: 6 },
                py: { xs: 4, md: 6 },
                boxShadow: "0 30px 70px rgba(var(--color-brand-bg-rgb), 0.6)",
                backdropFilter: "blur(16px)",
              }}
            >
              <Stack
                spacing={{ xs: 4, md: 5 }}
                divider={<Divider sx={dividerSx} />}
              >
                {consentSections.map((section, index) =>
                  renderSection(section, index)
                )}
              </Stack>
            </Box>
          </Stack>
        </Container>
      </Box>

      <Footer />
    </Box>
  );
}

