#!/usr/bin/env python3
"""
Скрипт для автоматической замены user_id на user_guid в projects.py
"""
import re

def update_projects_file():
    """Обновляет projects.py для работы с GUID вместо ID"""
    file_path = 'app/projects.py'
    
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Замены для всех мест, где используется user_id
    replacements = [
        # Основные замены user_id на user_guid в фильтрах и присваиваниях
        (r'SessionModel\.user_id == user_id', 
         'SessionModel.user_guid == user_id'),
        
        (r'InterviewProject\.user_id == current_user\.id', 
         'InterviewProject.user_guid == current_user.guid'),
        
        (r'user_id=current_user\.id', 
         'user_guid=current_user.guid'),
        
        (r'for user {current_user\.id}', 
         'for user {current_user.guid}'),
        
        (r'by user {current_user\.id}', 
         'by user {current_user.guid}'),
         
        # Обновляем модель InterviewProject
        (r'new_project = InterviewProject\(\s*user_id=current_user\.id,', 
         'new_project = InterviewProject(\n            user_guid=current_user.guid,'),
    ]
    
    # Применяем замены
    for pattern, replacement in replacements:
        content = re.sub(pattern, replacement, content)
    
    # Записываем обновленный контент
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(content)
    
    print("projects.py успешно обновлен для работы с GUID!")

if __name__ == "__main__":
    update_projects_file()