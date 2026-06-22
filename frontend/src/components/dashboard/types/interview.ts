export interface InterviewForm {
  scenario: string;
  company: string;
  position: string;
  objective: string;
}

export interface InterviewHandlers {
  handleSubmit: (data: InterviewForm) => void;
  handleReset: () => void;
}

export interface InterviewProps {
  form: InterviewForm;
  handlers: InterviewHandlers;
}
