// Принудительно делаем все /interview маршруты динамическими
// Это обеспечивает выполнение proxy для аутентификации
export const dynamic = "force-dynamic";
export const revalidate = 0;
