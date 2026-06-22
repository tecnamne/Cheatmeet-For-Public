/**
 * Утилиты для работы с изображениями с безопасным управлением Object URL
 */

/**
 * Конвертирует изображение в PNG формат
 * @param file - файл изображения
 * @param quality - качество конвертации (0-1)
 * @returns Promise<string> - base64 строка PNG без префикса
 */
export const convertImageToPNG = async (
  file: File,
  quality = 0.95,
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();
    let fileUrl: string | null = null;

    if (!ctx) {
      reject(new Error("Не удалось создать canvas context"));
      return;
    }

    // Функция очистки ресурсов
    const cleanup = () => {
      if (fileUrl) {
        URL.revokeObjectURL(fileUrl);
        console.log("🧹 Object URL очищен в convertImageToPNG");
        fileUrl = null;
      }
    };

    img.onload = () => {
      try {
        console.log(`🖼️ Изображение загружено: ${img.width}x${img.height}`);

        // Устанавливаем размеры canvas
        canvas.width = img.width;
        canvas.height = img.height;

        // Рисуем изображение на canvas
        ctx.drawImage(img, 0, 0);

        // Конвертируем в PNG и получаем base64
        const pngDataUrl = canvas.toDataURL("image/png", quality);

        // Убираем префикс data:image/png;base64,
        const base64Data = pngDataUrl.split(",")[1];

        console.log(
          `✅ PNG конвертация завершена, размер base64: ${base64Data.length} символов`,
        );

        // Очищаем ресурсы перед resolve
        cleanup();
        resolve(base64Data);
      } catch (conversionError) {
        cleanup();
        reject(new Error(`Ошибка конвертации изображения: ${conversionError}`));
      }
    };

    img.onerror = () => {
      cleanup();
      reject(new Error("Ошибка загрузки изображения"));
    };

    try {
      // Создаем URL для файла
      fileUrl = URL.createObjectURL(file);
      img.src = fileUrl;

      console.log("📎 Object URL создан для конвертации изображения");
    } catch (urlError) {
      reject(new Error(`Ошибка создания Object URL: ${urlError}`));
    }
  });
};

/**
 * Конвертирует base64 изображение в PNG
 * @param base64Data - base64 строка изображения (с префиксом или без)
 * @param quality - качество конвертации (0-1)
 * @returns Promise<string> - base64 строка PNG без префикса
 */
export const convertBase64ToPNG = async (
  base64Data: string,
  quality = 0.95,
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();

    if (!ctx) {
      reject(new Error("Не удалось создать canvas context"));
      return;
    }

    img.onload = () => {
      // Устанавливаем размеры canvas
      canvas.width = img.width;
      canvas.height = img.height;

      // Рисуем изображение на canvas
      ctx.drawImage(img, 0, 0);

      // Конвертируем в PNG и получаем base64
      const pngDataUrl = canvas.toDataURL("image/png", quality);

      // Убираем префикс data:image/png;base64,
      const base64DataResult = pngDataUrl.split(",")[1];

      resolve(base64DataResult);
    };

    img.onerror = () => {
      reject(new Error("Ошибка загрузки изображения"));
    };

    // Если данные уже содержат префикс data:
    if (base64Data.startsWith("data:")) {
      img.src = base64Data;
    } else {
      // Добавляем префикс для base64 данных
      img.src = `data:image/png;base64,${base64Data}`;
    }
  });
};

/**
 * Обрабатывает файл изображения и конвертирует в PNG если нужно
 * @param file - файл изображения
 * @returns Promise<string> - base64 строка PNG без префикса
 */
export const processImageFile = async (file: File): Promise<string> => {
  // Проверяем, что это изображение
  if (!file.type.startsWith("image/")) {
    throw new Error("Файл не является изображением");
  }

  // Проверяем размер исходного файла
  if (!validateFileSize(file, 10)) {
    throw new Error("Размер файла не должен превышать 10MB");
  }

  console.log(
    `📁 Обрабатываем файл: ${file.name}, тип: ${file.type}, размер: ${(file.size / (1024 * 1024)).toFixed(2)} МБ`,
  );

  // Если уже PNG, просто читаем как base64
  if (file.type === "image/png") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const base64Data = result.split(",")[1];
        console.log("✅ PNG файл обработан без конвертации");
        resolve(base64Data);
      };
      reader.onerror = () => reject(new Error("Ошибка чтения файла"));
      reader.readAsDataURL(file);
    });
  }

  // Конвертируем другие форматы в PNG
  console.log("🔄 Конвертируем в PNG...");
  const result = await convertImageToPNG(file);
  console.log("✅ Конвертация в PNG завершена");
  return result;
};

/**
 * Получает изображение из буфера обмена
 * @returns Promise<string | null> - base64 строка PNG без префикса или null если нет изображения
 */
export const getImageFromClipboard = async (): Promise<string | null> => {
  try {
    // Проверяем поддержку Clipboard API
    if (!navigator.clipboard || !navigator.clipboard.read) {
      console.warn("Clipboard API не поддерживается в этом браузере");
      return null;
    }

    const clipboardItems = await navigator.clipboard.read();

    for (const clipboardItem of clipboardItems) {
      // Ищем изображения в буфере обмена
      for (const type of clipboardItem.types) {
        if (type.startsWith("image/")) {
          const blob = await clipboardItem.getType(type);
          const file = new File([blob], "clipboard-image", { type });

          // Обрабатываем изображение (конвертируем в PNG если нужно)
          return await processImageFile(file);
        }
      }
    }

    return null;
  } catch (error) {
    console.error("Ошибка при получении изображения из буфера обмена:", error);
    return null;
  }
};

/**
 * Проверяет размер файла
 * @param file - файл для проверки
 * @param maxSizeMB - максимальный размер в МБ
 * @returns boolean
 */
export const validateFileSize = (file: File, maxSizeMB = 10): boolean => {
  const sizeInMB = file.size / (1024 * 1024);
  return sizeInMB <= maxSizeMB;
};

/**
 * Проверяет размер base64 изображения (менее точный, но быстрый)
 * @param base64Data - base64 строка изображения
 * @param maxSizeMB - максимальный размер в МБ
 * @returns boolean
 */
export const validateImageSize = (
  base64Data: string,
  maxSizeMB = 10,
): boolean => {
  // Более точный расчет размера base64 данных
  // Base64 увеличивает размер примерно на 33%, но у нас уже сжатые данные PNG
  const sizeInBytes = (base64Data.length * 3) / 4;
  const sizeInMB = sizeInBytes / (1024 * 1024);

  console.log(`📊 Размер base64 изображения: ${sizeInMB.toFixed(2)} МБ`);
  return sizeInMB <= maxSizeMB;
};
