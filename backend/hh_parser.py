import asyncio
import aiohttp
from bs4 import BeautifulSoup
import re

async def debug_hh_page(url: str):
    """Отладочная функция для анализа структуры страницы HH"""
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
    }
    
    async with aiohttp.ClientSession() as session:
        async with session.get(url, headers=headers) as response:
            html = await response.text()
            
    soup = BeautifulSoup(html, 'html.parser')
    
    print("=" * 80)
    print("АНАЛИЗ СТРУКТУРЫ СТРАНИЦЫ HH.RU")
    print("=" * 80)
    
    # 1. Все H1 на странице
    print("\n1. ВСЕ H1 ЭЛЕМЕНТЫ:")
    h1_elements = soup.find_all('h1')
    for i, h1 in enumerate(h1_elements, 1):
        print(f"   H1 #{i}: {h1.get_text(strip=True)[:100]}")
        print(f"   Классы: {h1.get('class')}")
        print(f"   data-qa: {h1.get('data-qa')}")
        print()
    
    # 2. Элементы с vacancy в классах
    print("\n2. ЭЛЕМЕНТЫ С 'vacancy' В КЛАССАХ (первые 10):")
    vacancy_elements = soup.find_all(class_=re.compile('vacancy', re.I))[:10]
    for i, elem in enumerate(vacancy_elements, 1):
        classes = ' '.join(elem.get('class', []))
        text_preview = elem.get_text(strip=True)[:80]
        print(f"   #{i} <{elem.name}> class=\"{classes}\"")
        print(f"       Text: {text_preview}")
        print()
    
    # 3. Элементы с data-qa атрибутами
    print("\n3. ЭЛЕМЕНТЫ С data-qa АТРИБУТАМИ (первые 15):")
    qa_elements = soup.find_all(attrs={'data-qa': True})[:15]
    for i, elem in enumerate(qa_elements, 1):
        qa_value = elem.get('data-qa')
        text_preview = elem.get_text(strip=True)[:60]
        print(f"   #{i} <{elem.name}> data-qa=\"{qa_value}\"")
        if text_preview:
            print(f"       Text: {text_preview}")
        print()
    
    # 4. Ищем description блоки
    print("\n4. ПОИСК DESCRIPTION БЛОКОВ:")
    desc_candidates = [
        soup.find('div', attrs={'data-qa': 'vacancy-description'}),
        soup.find('div', class_=re.compile('vacancy-description', re.I)),
        soup.find('div', class_=re.compile('description', re.I)),
        soup.find(attrs={'data-qa': re.compile('description', re.I)}),
    ]
    
    for i, elem in enumerate(desc_candidates, 1):
        if elem:
            text = elem.get_text(strip=True)[:200]
            print(f"   Кандидат #{i}: найден!")
            print(f"   Классы: {elem.get('class')}")
            print(f"   data-qa: {elem.get('data-qa')}")
            print(f"   Текст (200 символов): {text}")
            print()
        else:
            print(f"   Кандидат #{i}: не найден")
    
    # 5. Сохраняем HTML в файл для ручного анализа
    with open('hh_page_debug.html', 'w', encoding='utf-8') as f:
        f.write(soup.prettify())
    print("\n5. HTML сохранен в файл 'hh_page_debug.html' для детального анализа")
    
    print("\n" + "=" * 80)


if __name__ == "__main__":
    # Замените на реальный URL вакансии с HH
    url = input("Введите URL вакансии с hh.ru: ").strip()
    if not url:
        url = "https://spb.hh.ru/vacancy/116217740"  # Пример
    
    asyncio.run(debug_hh_page(url))
