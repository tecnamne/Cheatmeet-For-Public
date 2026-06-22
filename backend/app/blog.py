from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import and_, desc
from typing import Optional, List
from math import ceil

from app.db import get_db
from app.models import BlogPost, BlogCategory, BlogAuthor, BlogTag, BlogPostTag
from app.schemas import BlogPostsResponse, BlogPostCard, BlogPostDetail, BlogCategory as BlogCategorySchema, BlogTag as BlogTagSchema
from app.sentry_config import capture_blog_error

router = APIRouter()

@router.get("/posts", response_model=BlogPostsResponse)
async def get_blog_posts(
    page: int = Query(1, ge=1),
    category: Optional[str] = Query(None, description="Фильтр по slug категории"),
    tag: Optional[str] = Query(None, description="Фильтр по slug тега"),
    featured: Optional[bool] = Query(None, description="Только рекомендуемые статьи"),
    db: Session = Depends(get_db)
):
    """
    Получить список статей блога с пагинацией (6 статей на страницу)
    
    Поддерживаемые фильтры:
    - category: фильтр по slug категории
    - tag: фильтр по slug тега  
    - featured: только рекомендуемые статьи (true/false)
    """
    try:
        per_page = 6
        offset = (page - 1) * per_page
        
        # Базовый запрос с JOIN для связанных данных
        query = db.query(BlogPost).options(
            joinedload(BlogPost.category),
            joinedload(BlogPost.author),
            joinedload(BlogPost.post_tags).joinedload(BlogPostTag.tag)
        )
        
        # Применяем фильтры
        if category:
            query = query.join(BlogCategory).filter(BlogCategory.slug == category)
            
        if tag:
            query = query.join(BlogPostTag).join(BlogTag).filter(BlogTag.slug == tag)
            
        if featured is not None:
            query = query.filter(BlogPost.featured == featured)
        
        # Сортировка по дате публикации (новые сначала)
        query = query.order_by(desc(BlogPost.published_at))
        
        # Подсчет общего количества
        total = query.count()
        
        # Применяем пагинацию
        posts = query.offset(offset).limit(per_page).all()
        
        # Преобразуем посты в схему карточек
        post_cards = []
        for post in posts:
            tags = [tag_rel.tag for tag_rel in post.post_tags]
            post_card = BlogPostCard(
                id=post.id,
                title=post.title,
                excerpt=post.excerpt,
                slug=post.slug,
                published_at=post.published_at,
                read_time=post.read_time,
                cover_image=post.cover_image,
                featured=post.featured,
                category=post.category,
                author=post.author,
                tags=tags
            )
            post_cards.append(post_card)
        
        # Рассчитываем пагинацию
        pages = ceil(total / per_page)
        has_next = page < pages
        has_prev = page > 1
        
        return BlogPostsResponse(
            posts=post_cards,
            total=total,
            page=page,
            pages=pages,
            has_next=has_next,
            has_prev=has_prev
        )
        
    except Exception as e:
        capture_blog_error(e, {
            "endpoint": "get_blog_posts",
            "page": page,
            "category": category,
            "tag": tag,
            "featured": featured
        })
        raise HTTPException(status_code=500, detail="Ошибка при получении статей блога")


@router.get("/posts/{slug}", response_model=BlogPostDetail)
async def get_blog_post(
    slug: str,
    db: Session = Depends(get_db)
):
    """
    Получить полную статью блога по slug
    """
    try:
        post = db.query(BlogPost).options(
            joinedload(BlogPost.category),
            joinedload(BlogPost.author),
            joinedload(BlogPost.post_tags).joinedload(BlogPostTag.tag)
        ).filter(BlogPost.slug == slug).first()
        
        if not post:
            raise HTTPException(status_code=404, detail="Статья не найдена")
        
        # Собираем теги
        tags = [tag_rel.tag for tag_rel in post.post_tags]
        
        # Возвращаем полную статью
        return BlogPostDetail(
            id=post.id,
            title=post.title,
            excerpt=post.excerpt,
            content=post.content,
            slug=post.slug,
            published_at=post.published_at,
            read_time=post.read_time,
            cover_image=post.cover_image,
            featured=post.featured,
            category=post.category,
            author=post.author,
            tags=tags,
            created_at=post.created_at,
            updated_at=post.updated_at
        )
        
    except HTTPException:
        raise
    except Exception as e:
        capture_blog_error(e, {
            "endpoint": "get_blog_post",
            "slug": slug
        })
        raise HTTPException(status_code=500, detail="Ошибка при получении статьи")


@router.get("/categories", response_model=List[BlogCategorySchema])
async def get_blog_categories(db: Session = Depends(get_db)):
    """
    Получить все категории блога
    """
    try:
        categories = db.query(BlogCategory).order_by(BlogCategory.name).all()
        return categories
        
    except Exception as e:
        capture_blog_error(e, {"endpoint": "get_blog_categories"})
        raise HTTPException(status_code=500, detail="Ошибка при получении категорий")


@router.get("/tags", response_model=List[BlogTagSchema])
async def get_blog_tags(db: Session = Depends(get_db)):
    """
    Получить все теги блога
    """
    try:
        tags = db.query(BlogTag).order_by(BlogTag.name).all()
        return tags
        
    except Exception as e:
        capture_blog_error(e, {"endpoint": "get_blog_tags"})
        raise HTTPException(status_code=500, detail="Ошибка при получении тегов")
