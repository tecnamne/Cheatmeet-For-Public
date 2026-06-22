-- Добавление поля company_name в таблицу interview_projects
ALTER TABLE interview_projects
ADD COLUMN company_name VARCHAR(255);

-- Комментарий для поля
COMMENT ON COLUMN interview_projects.company_name IS 'Название компании из вакансии';
