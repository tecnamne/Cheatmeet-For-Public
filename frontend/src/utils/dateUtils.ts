/**
 * Утилита для безопасной работы с датами при десериализации из JSON
 */

/**
 * Безопасно получает timestamp из даты (Date объект или строка)
 */
export const getDateTimestamp = (date: Date | string): number => {
  if (date instanceof Date) {
    return date.getTime();
  }
  return new Date(date).getTime();
};

/**
 * Преобразует строковые даты в объекты Date после JSON.parse
 */
export const restoreDatesInSession = <T extends { createdAt: string | Date }>(
  session: T,
): T & { createdAt: Date } => {
  return {
    ...session,
    createdAt:
      session.createdAt instanceof Date
        ? session.createdAt
        : new Date(session.createdAt),
  };
};

/**
 * Безопасное сравнение дат для сортировки (новые первыми)
 */
export const compareDatesDesc = (
  a: Date | string,
  b: Date | string,
): number => {
  const timestampA = getDateTimestamp(a);
  const timestampB = getDateTimestamp(b);
  return timestampB - timestampA;
};
