// Типы для конструктора резюме

export interface WorkExperience {
  id: string;
  companyName: string;
  location: string;
  specialization: string;
  qualification: string;
  position: string;
  startDate: string;
  endDate: string;
  isCurrentJob: boolean;
  responsibilities: string;
}

export interface Education {
  id: string;
  institution: string;
  degree: string;
  field: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  description?: string;
}

export interface ResumeData {
  resumeUrl: string;
  workExperiences: WorkExperience[];
  education: Education[];
  additionalEducation: Education[];
}

export interface ResumeUrlInputProps {
  resumeUrl: string;
  onUrlChange: (url: string) => void;
  onParseResume: () => void;
  isLoading?: boolean;
}

export interface WorkExperienceFormProps {
  experience: WorkExperience;
  onUpdate: (
    id: string,
    field: keyof WorkExperience,
    value: string | boolean,
  ) => void;
  onRemove?: (id: string) => void;
  onMoveUp?: (id: string) => void;
  onMoveDown?: (id: string) => void;
  onInsertAbove?: (id: string) => void;
  onInsertBelow?: (id: string) => void;
  showRemoveButton?: boolean;
  showMoveButtons?: boolean;
  showInsertButtons?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
}

export interface EducationFormProps {
  education: Education;
  onUpdate: (
    id: string,
    field: keyof Education,
    value: string | boolean,
  ) => void;
  onRemove?: (id: string) => void;
  onMoveUp?: (id: string) => void;
  onMoveDown?: (id: string) => void;
  showRemoveButton?: boolean;
  showMoveButtons?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  title?: string;
}

export interface ResumeBuilderProps {
  resumeData: ResumeData;
  onResumeDataChange: (data: ResumeData) => void;
  onGenerate: () => void;
  isGenerating?: boolean;
}
