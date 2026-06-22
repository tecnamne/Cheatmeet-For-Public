#!/usr/bin/env python3
"""
Универсальный скрипт для замены user_id на user_guid во всех Python файлах
"""
import os
import re
import glob

def update_all_files():
    """Обновляет все Python файлы в папке app для работы с GUID вместо ID"""
    
    # Список файлов для обновления
    files_to_update = [
        'app/files.py',
        'app/main.py', 
        'app/minutes.py',
        'app/profile.py',
        'app/resume.py',
        'app/sessions.py'
    ]
    
    # Универсальные замены
    replacements = [
        # Основные замены current_user.id на current_user.guid
        (r'current_user\.id', 'current_user.guid'),
        
        # Замены в фильтрах базы данных
        (r'User\.id == current_user\.guid', 'User.guid == current_user.guid'),
        (r'UserFile\.user_id', 'UserFile.user_guid'),
        (r'SessionModel\.user_id', 'SessionModel.user_guid'),
        (r'ResumeProfile\.user_id', 'ResumeProfile.user_guid'),
        (r'InterviewProject\.user_id', 'InterviewProject.user_guid'),
        
        # Замены в создании объектов
        (r'user_id=current_user\.guid', 'user_guid=current_user.guid'),
        
        # Замены в логах
        (r'user \{current_user\.guid\}', 'user {current_user.guid}'),
        (r'for user \{current_user\.guid\}', 'for user {current_user.guid}'),
        (r'пользователем \{current_user\.guid\}', 'пользователем {current_user.guid}'),
        (r'пользователя \{current_user\.guid\}', 'пользователя {current_user.guid}'),
        
        # Специальные случаи для session.user_id
        (r'session\.user_id', 'session.user_guid'),
        
        # Замены для FileManager
        (r'FileManager\.get_resume_directory\(current_user\.guid\)', 'FileManager.get_resume_directory(current_user.guid)'),
        
        # Замены для issue_ws_token
        (r'issue_ws_token\(current_user\.guid,', 'issue_ws_token(current_user.guid,'),
    ]
    
    for file_path in files_to_update:
        if os.path.exists(file_path):
            print(f"Обновляем {file_path}...")
            
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            # Применяем замены
            for pattern, replacement in replacements:
                content = re.sub(pattern, replacement, content)
            
            # Записываем обновленный контент
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(content)
            
            print(f"✓ {file_path} успешно обновлен!")
        else:
            print(f"⚠ Файл {file_path} не найден, пропускаем")
    
    print("\nВсе файлы успешно обновлены для работы с GUID!")

if __name__ == "__main__":
    update_all_files()