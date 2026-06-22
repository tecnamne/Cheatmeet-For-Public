#!/usr/bin/env python3
"""
Скрипт для автоматической замены user.id на user.guid в auth.py
"""
import re

def update_auth_file():
    """Обновляет auth.py для работы с GUID вместо ID"""
    file_path = 'app/auth.py'
    
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Замены для всех мест, где используется user.id
    replacements = [
        # Основные замены user.id на user.guid
        (r'send_welcome_email\(user\.email, user\.name, user\.id\)', 
         'send_welcome_email(user.email, user.name, user.guid)'),
        
        (r'OAuthAccount\(user_id=user\.id,', 
         'OAuthAccount(user_guid=user.guid,'),
        
        (r'user {user\.email} \(ID: {user\.id}\)', 
         'user {user.email} (GUID: {user.guid})'),
        
        (r'user {user\.id}', 
         'user {user.guid}'),
         
        (r'user_id=str\(user\.id\)', 
         'user_id=str(user.guid)'),
        
        (r'create_access_token\(data=\{"sub": str\(user\.id\)\}', 
         'create_access_token(data={"sub": str(user.guid)}'),
        
        (r'create_refresh_token\(user\.id,', 
         'create_refresh_token(user.guid,'),
        
        (r'create_remember_token\(user\.id,', 
         'create_remember_token(user.guid,'),
        
        (r'"id": user\.id,', 
         '"guid": user.guid,'),
        
        (r'User\.id == current_user\.id', 
         'User.guid == current_user.guid'),
        
        (r'revoke_user_tokens\(user\.id,', 
         'revoke_user_tokens(user.guid,'),
        
        (r'create_email_delete_token\(new_user\.id,', 
         'create_email_delete_token(new_user.guid,'),
        
        (r'create_password_reset_token\(user\.id,', 
         'create_password_reset_token(user.guid,'),
        
        (r'RefreshToken\.user_id == user\.id', 
         'RefreshToken.user_guid == user.guid'),
        
        (r'RememberToken\.user_id == user\.id', 
         'RememberToken.user_guid == user.guid'),
        
        (r'user_id=user\.id,', 
         'user_id=user.guid,'),
        
        (r'\{"sub": str\(user\.id\)\}', 
         '{"sub": str(user.guid)}'),
    ]
    
    # Применяем замены
    for pattern, replacement in replacements:
        content = re.sub(pattern, replacement, content)
    
    # Записываем обновленный контент
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(content)
    
    print("auth.py успешно обновлен для работы с GUID!")

if __name__ == "__main__":
    update_auth_file()