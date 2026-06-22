#!/usr/bin/env python3
"""
Скрипт для удаления всех статей блога из базы данных
Удаляет: posts, post_tags, categories, tags, authors
"""

import sys
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.models import BlogPost, BlogPostTag, BlogCategory, BlogTag, BlogAuthor
from app.config import get_database_config

def delete_all_blog_content():
    """Удаляет все данные блога из базы данных"""
    
    # Получаем конфигурацию БД
    db_config = get_database_config()
    
    # Создаем подключение к БД
    engine = create_engine(db_config.url)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = SessionLocal()
    
    try:
        print("🗑️  Начинаем удаление всех данных блога...")
        print()
        
        # 1. Удаляем связи post-tag (BlogPostTag)
        post_tags_count = db.query(BlogPostTag).count()
        db.query(BlogPostTag).delete()
        print(f"✅ Удалено связей post-tag: {post_tags_count}")
        
        # 2. Удаляем посты (BlogPost)
        posts_count = db.query(BlogPost).count()
        db.query(BlogPost).delete()
        print(f"✅ Удалено статей: {posts_count}")
        
        # 3. Удаляем категории (BlogCategory)
        categories_count = db.query(BlogCategory).count()
        db.query(BlogCategory).delete()
        print(f"✅ Удалено категорий: {categories_count}")
        
        # 4. Удаляем теги (BlogTag)
        tags_count = db.query(BlogTag).count()
        db.query(BlogTag).delete()
        print(f"✅ Удалено тегов: {tags_count}")
        
        # 5. Удаляем авторов (BlogAuthor)
        authors_count = db.query(BlogAuthor).count()
        db.query(BlogAuthor).delete()
        print(f"✅ Удалено авторов: {authors_count}")
        
        # Коммитим все изменения
        db.commit()
        
        print()
        print("✨ Все данные блога успешно удалены!")
        print()
        print("📊 Итого удалено:")
        print(f"   - Статей: {posts_count}")
        print(f"   - Связей post-tag: {post_tags_count}")
        print(f"   - Категорий: {categories_count}")
        print(f"   - Тегов: {tags_count}")
        print(f"   - Авторов: {authors_count}")
        
        return True
        
    except Exception as e:
        print(f"❌ Ошибка при удалении данных блога: {e}")
        db.rollback()
        return False
        
    finally:
        db.close()


def main():
    """Главная функция"""
    print("=" * 60)
    print("🗑️  УДАЛЕНИЕ ВСЕХ СТАТЕЙ БЛОГА")
    print("=" * 60)
    print()
    
    # Запрашиваем подтверждение
    confirm = input("⚠️  Вы уверены, что хотите удалить ВСЕ статьи блога? (yes/no): ")
    
    if confirm.lower() != "yes":
        print("❌ Удаление отменено")
        return
    
    print()
    
    # Выполняем удаление
    success = delete_all_blog_content()
    
    if success:
        print()
        print("✅ Готово! Все статьи блога удалены из базы данных.")
        sys.exit(0)
    else:
        print()
        print("❌ Не удалось удалить статьи блога. Проверьте логи выше.")
        sys.exit(1)


if __name__ == "__main__":
    main()
