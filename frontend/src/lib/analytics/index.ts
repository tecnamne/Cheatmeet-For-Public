// Типы событий для аналитики
export type AnalyticsEventType =
  // Marketing события
  | "mrk_page_viewed"
  | "mrk_cta_clicked"
  | "mrk_blog_clicked"
  | "mrk_blog_viewed"
  | "mrk_blog_article_clicked"
  | "mrk_blog_detail_viewed"
  | "mrk_blog_detail_cta_clicked"
  | "mrk_blog_related_clicked"
  | "mrk_blog_back_clicked"
  // Хедер
  | "auth_login_clicked"
  | "auth_register_clicked"
  // Login
  | "auth_login_viewed"
  | "auth_login_email_filled"
  | "auth_login_password_filled"
  | "auth_login_submitted"
  | "auth_login_failed"
  | "auth_login_completed"
  | "auth_login_back_clicked"
  | "auth_login_forgot_clicked"
  | "auth_login_register_clicked"
  // Register Step 1
  | "auth_register_step1_viewed"
  | "auth_register_step1_name_field_clicked"
  | "auth_register_step1_name_filled"
  | "auth_register_step1_next_clicked"
  | "auth_register_step1_login_clicked"
  | "auth_register_step1_home_clicked"
  | "auth_register_step1_failed"
  // Register Step 2
  | "auth_register_step2_viewed"
  | "auth_register_step2_email_field_clicked"
  | "auth_register_step2_email_filled"
  | "auth_register_step2_next_clicked"
  | "auth_register_step2_back_clicked"
  | "auth_register_step2_login_clicked"
  | "auth_register_step2_home_clicked"
  // Register Step 3
  | "auth_register_step3_viewed"
  | "auth_register_step3_password_field_clicked"
  | "auth_register_step3_password_repeat_field_clicked"
  | "auth_register_step3_consent_enabled"
  | "auth_register_step3_consent_disabled"
  | "auth_register_step3_register_clicked"
  | "auth_register_step3_failed"
  | "auth_register_step3_limit_returned"
  | "auth_register_completed"
  | "auth_register_step3_back_clicked"
  | "auth_register_step3_login_clicked"
  | "auth_register_step3_home_clicked"
  // Forgot Password
  | "auth_forgot_viewed"
  | "auth_forgot_email_field_clicked"
  | "auth_forgot_email_filled"
  | "auth_forgot_send_link_clicked"
  | "auth_forgot_back_clicked"
  | "auth_forgot_return_to_login_clicked"
  // Dashboard
  | "dash_dashboard_viewed"
  // Profile Kebab Menu
  | "dash_profile_kebab_opened"
  | "dash_profile_password_change_clicked"
  | "dash_profile_account_delete_clicked"
  // Change Password Modal
  | "dash_password_change_modal_opened"
  | "dash_password_change_modal_closed"
  | "dash_password_current_field_clicked"
  | "dash_password_current_filled"
  | "dash_password_new_field_clicked"
  | "dash_password_new_filled"
  | "dash_password_confirm_field_clicked"
  | "dash_password_confirm_filled"
  | "dash_password_change_submit_clicked"
  | "dash_password_change_cancel_clicked"
  | "dash_password_change_completed"
  | "dash_password_change_failed"
  // Delete Account Modal
  | "dash_account_delete_modal_opened"
  | "dash_account_delete_modal_closed"
  | "dash_account_delete_password_field_clicked"
  | "dash_account_delete_password_filled"
  | "dash_account_delete_reason_field_clicked"
  | "dash_account_delete_reason_filled"
  | "dash_account_delete_submit_clicked"
  | "dash_account_delete_cancel_clicked"
  | "dash_account_delete_completed"
  | "dash_account_delete_failed"
  // Profile Tab
  | "dash_profile_tab_clicked"
  // Profile Info Block
  | "dash_profile_name_field_clicked"
  | "dash_profile_experience_field_clicked"
  | "dash_profile_save_clicked"
  | "dash_profile_save_completed"
  | "dash_profile_save_failed"
  // Resume Block
  | "dash_resume_upload_clicked"
  | "dash_resume_uploaded"
  | "dash_resume_upload_failed"
  | "dash_resume_download_clicked"
  | "dash_resume_download_completed"
  | "dash_resume_download_failed"
  | "dash_resume_replace_clicked"
  | "dash_resume_replaced"
  | "dash_resume_replace_failed"
  | "dash_resume_delete_clicked"
  | "dash_resume_deleted"
  | "dash_resume_delete_failed"
  // Tab Navigation
  | "dash_new_interview_tab_clicked"
  | "dash_my_interviews_tab_clicked"
  | "dash_past_interviews_tab_clicked"
  | "dash_logout_tab_clicked"
  // New Interview Form
  | "dash_new_interview_viewed"
  | "dash_new_interview_link_field_clicked"
  | "dash_new_interview_link_filled"
  | "dash_new_interview_position_field_clicked"
  | "dash_new_interview_position_filled"
  | "dash_new_interview_note_add_clicked"
  | "dash_new_interview_note_field_clicked"
  | "dash_new_interview_note_filled"
  | "dash_new_interview_note_delete_clicked"
  | "dash_new_interview_submit_clicked"
  | "dash_new_interview_validation_completed"
  | "dash_new_interview_validation_failed"
  // My Interviews List
  | "dash_my_interviews_new_clicked"
  | "dash_my_interviews_create_modal_opened"
  | "dash_my_interviews_create_modal_closed"
  | "dash_my_interviews_create_submit_clicked"
  | "dash_my_interviews_create_completed"
  | "dash_my_interviews_create_failed"
  | "dash_my_interviews_item_clicked"
  // My Interview Detail
  | "dash_my_interview_detail_viewed"
  | "dash_my_interview_delete_clicked"
  | "dash_my_interview_delete_modal_opened"
  | "dash_my_interview_delete_confirm_clicked"
  | "dash_my_interview_delete_cancel_clicked"
  | "dash_my_interview_delete_completed"
  | "dash_my_interview_delete_failed"
  | "dash_my_interview_edit_clicked"
  | "dash_my_interview_edit_modal_opened"
  | "dash_my_interview_edit_save_clicked"
  | "dash_my_interview_edit_completed"
  | "dash_my_interview_edit_failed"
  | "dash_my_interview_linked_open_clicked"
  | "dash_my_interview_linked_modal_opened"
  | "dash_my_interview_linked_session_clicked"
  | "dash_my_interview_unlink_modal_opened"
  | "dash_my_interview_unlink_confirm_clicked"
  | "dash_my_interview_unlink_cancel_clicked"
  | "dash_my_interview_unlink_completed"
  | "dash_my_interview_unlink_failed"
  | "dash_my_interview_back_clicked"
  | "dash_my_interview_job_block_opened"
  | "dash_my_interview_job_block_closed"
  | "dash_my_interview_next_stage_clicked"
  | "dash_my_interview_next_stage_modal_opened"
  | "dash_my_interview_next_stage_selected"
  | "dash_my_interview_next_stage_cancel_clicked"
  | "dash_my_interview_next_stage_proceed_clicked"
  | "dash_my_interview_next_stage_completed"
  | "dash_my_interview_next_stage_failed"
  | "dash_my_interview_question_opened"
  | "dash_my_interview_question_closed"
  | "dash_my_interview_answer_opened"
  | "dash_my_interview_answer_closed"
  // Past Interviews
  | "dash_past_interviews_item_clicked"
  | "dash_past_interview_detail_viewed"
  | "dash_past_interview_detail_open_failed"
  | "dash_past_interview_detail_closed"
  | "dash_past_interview_stats_section_opened"
  | "dash_past_interview_stats_section_scrolled"
  | "dash_past_interview_improve_section_opened"
  | "dash_past_interview_improve_section_scrolled"
  | "dash_past_interview_history_section_opened"
  | "dash_past_interview_history_section_scrolled"
  | "dash_past_interview_ai_section_opened"
  | "dash_past_interview_ai_section_scrolled"
  | "dash_past_interview_ai_question_clicked"
  | "dash_past_interview_ai_dialog_scrolled"
  | "dash_past_interview_link_project_clicked"
  | "dash_past_interview_link_project_modal_opened"
  | "dash_past_interview_link_project_modal_closed"
  | "dash_past_interview_link_project_project_clicked"
  | "dash_past_interview_linked_project_clicked"
  // Logout
  | "dash_logout_clicked"
  | "dash_logout_modal_opened"
  | "dash_logout_cancel_clicked"
  | "dash_logout_confirm_clicked"
  // Live Interview - Экран и навигация
  | "live_intrw_session_viewed"
  | "live_intrw_back_clicked"
  // Live Interview - Запись/шаринг вкладки
  | "live_intrw_recording_start_clicked"
  | "live_intrw_recording_started"
  | "live_intrw_recording_failed"
  | "live_intrw_recording_stop_clicked"
  | "live_intrw_recording_stopped"
  // Live Interview - Общие действия
  | "live_intrw_notes_clicked"
  | "live_intrw_end_session_clicked"
  | "live_intrw_layout_sidebar_clicked"
  | "live_intrw_layout_split_clicked"
  // Live Interview - Блок "Видео"
  | "live_intrw_video_closed"
  | "live_intrw_video_add_clicked"
  | "live_intrw_video_added"
  | "live_intrw_video_add_failed"
  // Live Interview - Скриншоты
  | "live_intrw_screenshot_full_clicked"
  | "live_intrw_screenshot_full_completed"
  | "live_intrw_screenshot_full_failed"
  | "live_intrw_screenshot_area_clicked"
  | "live_intrw_screenshot_area_selection_made"
  | "live_intrw_screenshot_area_cancel_clicked"
  | "live_intrw_screenshot_area_completed"
  | "live_intrw_screenshot_area_failed"
  // Live Interview - AI-помощник вкладки
  | "live_intrw_ai_tab_recent_clicked"
  | "live_intrw_ai_tab_history_clicked"
  // Live Interview - AI-помощник сообщения
  | "live_intrw_ai_message_field_clicked"
  | "live_intrw_ai_add_media_clicked"
  | "live_intrw_ai_send_clicked"
  | "live_intrw_ai_history_item_clicked"
  // Live Interview - Транскрипции
  | "live_intrw_transcript_clicked"
  | "live_intrw_transcripts_multi_selected"
  | "live_intrw_transcript_send_to_ai_clicked"
  | "live_intrw_transcripts_send_to_ai_clicked"
  | "live_intrw_text_selection_send_to_ai_clicked";

type AnalyticsRuntimeApi = {
  track: (eventName: string, properties?: Record<string, unknown>) => void;
  setUserId: (userId: string | null) => void;
  setUserProperties: (properties: Record<string, unknown>) => void;
};

let analyticsApi: AnalyticsRuntimeApi | null = null;
const eventQueue: Array<{
  eventName: AnalyticsEventType;
  properties?: AnalyticsEventProperties;
}> = [];
const MAX_QUEUE_SIZE = 200;
let pendingUserId: string | null | undefined;
const pendingUserProperties: Record<string, unknown>[] = [];

const pushEventToQueue = (eventName: AnalyticsEventType, properties?: AnalyticsEventProperties): void => {
  eventQueue.push({ eventName, properties });

  if (eventQueue.length <= MAX_QUEUE_SIZE) {
    return;
  }

  // Ограничиваем размер очереди, чтобы не раздувать память, пока аналитический клиент не подключен.
  eventQueue.splice(0, eventQueue.length - MAX_QUEUE_SIZE);
};

const flushQueuedOperations = (): void => {
  if (!analyticsApi) {
    return;
  }

  while (eventQueue.length > 0) {
    const { eventName, properties } = eventQueue.shift()!;
    analyticsApi.track(
      eventName,
      properties as unknown as Record<string, unknown>,
    );
  }

  if (pendingUserId !== undefined) {
    analyticsApi.setUserId(pendingUserId ?? null);
    pendingUserId = undefined;
  }

  while (pendingUserProperties.length > 0) {
    const properties = pendingUserProperties.shift()!;
    analyticsApi.setUserProperties(properties);
  }
};

export const registerAnalytics = (api: AnalyticsRuntimeApi): void => {
  analyticsApi = api;
  flushQueuedOperations();
};

// Типы свойств для различных событий
export interface PageViewedProperties {
  page_path: string;
  page_title: string;
}

export interface CTAClickedProperties {
  cta_id: string;
  cta_label: string;
  section: string;
  destination_path: string;
}

export interface BlogClickedProperties {
  element: string;
  from_path: string;
  to_path: string;
}

export interface BlogViewedProperties {
  page_path: string;
  page_title: string;
}

export interface BlogArticleClickedProperties {
  article_title: string;
}

export interface BlogDetailViewedProperties {
  article_title: string;
  page_path: string;
  page_title: string;
}

export interface BlogDetailCTAClickedProperties {
  cta_label: string;
  section: string;
  article_title: string;
  destination_path: string;
}

export interface BlogRelatedClickedProperties {
  source_article_title: string;
  target_article_title: string;
}

export interface BlogBackClickedProperties {
  from_path: string;
  to_path: string;
  article_title: string;
}

// Auth - Header
export interface AuthLoginClickedProperties {
  element: "header_login";
  from_path: string;
  to_path: "/login";
}

export interface AuthRegisterClickedProperties {
  element: "header_register";
  from_path: string;
  to_path: "/register";
}

// Auth - Login
export interface AuthLoginViewedProperties {
  page_path: "/login";
  page_title: "Вход";
}

export interface AuthLoginEmailFilledProperties {
  field_name: "email";
  input_value: string;
}

export interface AuthLoginPasswordFilledProperties {
  field_name: "password";
  input_length: number;
}

export interface AuthLoginSubmittedProperties {
  button_id: "login_submit";
}

export interface AuthLoginFailedProperties {
  error: string;
  error_type: string;
}

export interface AuthLoginCompletedProperties {
  method: "password";
}

export interface AuthLoginBackClickedProperties {
  from_path: "/login";
  to_path: "/";
}

export interface AuthLoginForgotClickedProperties {
  from_path: "/login";
  to_path: "/forgot-password";
}

export interface AuthLoginRegisterClickedProperties {
  from_path: "/login";
  to_path: "/register";
}

// Auth - Register Step 1
export interface AuthRegisterStep1ViewedProperties {
  page_path: "/register";
  page_title: "Давайте знакомиться";
}

export interface AuthRegisterStep1NameFieldClickedProperties {
  field_name: "name";
}

export interface AuthRegisterStep1NameFilledProperties {
  field_name: "name";
  input_value: string;
}

export interface AuthRegisterStep1NextClickedProperties {
  from_step: 1;
  to_step: 2;
}

export interface AuthRegisterStep1LoginClickedProperties {
  from_step: 1;
  to_path: "/login";
}

export interface AuthRegisterStep1HomeClickedProperties {
  from_step: 1;
  to_path: "/";
}

export interface AuthRegisterStep1FailedProperties {
  error: string;
  error_type: string;
}

// Auth - Register Step 2
export interface AuthRegisterStep2ViewedProperties {
  page_path: "/register";
  page_title: "Ваш email";
}

export interface AuthRegisterStep2EmailFieldClickedProperties {
  field_name: "email";
}

export interface AuthRegisterStep2EmailFilledProperties {
  field_name: "email";
  input_value: string;
}

export interface AuthRegisterStep2NextClickedProperties {
  from_step: 2;
  to_step: 3;
}

export interface AuthRegisterStep2BackClickedProperties {
  from_step: 2;
  to_step: 1;
}

export interface AuthRegisterStep2LoginClickedProperties {
  from_step: 2;
  to_path: "/login";
}

export interface AuthRegisterStep2HomeClickedProperties {
  from_step: 2;
  to_path: "/";
}

// Auth - Register Step 3
export interface AuthRegisterStep3ViewedProperties {
  page_path: "/register";
  page_title: "Пароль и согласие";
}

export interface AuthRegisterStep3PasswordFieldClickedProperties {
  field_name: "password";
}

export interface AuthRegisterStep3PasswordRepeatFieldClickedProperties {
  field_name: "password_repeat";
}

export interface AuthRegisterStep3ConsentEnabledProperties {
  checkbox_id: "personal_data_consent";
  value: true;
}

export interface AuthRegisterStep3ConsentDisabledProperties {
  checkbox_id: "personal_data_consent";
  value: false;
}

export interface AuthRegisterStep3RegisterClickedProperties {
  button_id: "register_submit";
}

export interface AuthRegisterStep3FailedProperties {
  error: string;
  error_type: string;
}

export interface AuthRegisterStep3LimitReturnedProperties {
  limit_type: "registration_cap";
  message?: string;
}

export interface AuthRegisterCompletedProperties {
  flow: "multistep";
}

export interface AuthRegisterStep3BackClickedProperties {
  from_step: 3;
  to_step: 2;
}

export interface AuthRegisterStep3LoginClickedProperties {
  from_step: 3;
  to_path: "/login";
}

export interface AuthRegisterStep3HomeClickedProperties {
  from_step: 3;
  to_path: "/";
}

// Auth - Forgot Password
export interface AuthForgotViewedProperties {
  page_path: "/forgot-password";
  page_title: "Забыли пароль";
}

export interface AuthForgotEmailFieldClickedProperties {
  field_name: "email";
}

export interface AuthForgotEmailFilledProperties {
  field_name: "email";
  input_value: string;
}

export interface AuthForgotSendLinkClickedProperties {
  button_id: "forgot_send_link";
}

export interface AuthForgotBackClickedProperties {
  from_path: "/forgot-password";
  to_path: "/";
}

export interface AuthForgotReturnToLoginClickedProperties {
  from_path: "/forgot-password";
  to_path: "/login";
}

// Dashboard
export interface DashDashboardViewedProperties {
  page_path: "/dashboard";
  page_title: "Дашборд";
}

// Profile Kebab Menu
export interface DashProfileKebabOpenedProperties {
  section: "profile_block";
}

export interface DashProfilePasswordChangeClickedProperties {
  section: "profile_block";
}

export interface DashProfileAccountDeleteClickedProperties {
  section: "profile_block";
}

// Change Password Modal
export interface DashPasswordChangeModalOpenedProperties {
  modal: "password_change";
}

export interface DashPasswordChangeModalClosedProperties {
  modal: "password_change";
  close_reason: "close_icon";
}

export interface DashPasswordCurrentFieldClickedProperties {
  field_name: "current_password";
}

export interface DashPasswordCurrentFilledProperties {
  field_name: "current_password";
  input_length: number;
}

export interface DashPasswordNewFieldClickedProperties {
  field_name: "new_password";
}

export interface DashPasswordNewFilledProperties {
  field_name: "new_password";
  input_length: number;
}

export interface DashPasswordConfirmFieldClickedProperties {
  field_name: "confirm_password";
}

export interface DashPasswordConfirmFilledProperties {
  field_name: "confirm_password";
  input_length: number;
}

export interface DashPasswordChangeSubmitClickedProperties {
  button_id: "password_change_submit";
}

export interface DashPasswordChangeCancelClickedProperties {
  button_id: "password_change_cancel";
}

export interface DashPasswordChangeCompletedProperties {
  result: "success";
}

export interface DashPasswordChangeFailedProperties {
  result: "error";
  error: string;
  error_type: string;
}

// Delete Account Modal
export interface DashAccountDeleteModalOpenedProperties {
  modal: "account_delete";
}

export interface DashAccountDeleteModalClosedProperties {
  modal: "account_delete";
  close_reason: "close_icon";
}

export interface DashAccountDeletePasswordFieldClickedProperties {
  field_name: "confirm_password";
}

export interface DashAccountDeletePasswordFilledProperties {
  field_name: "confirm_password";
  input_length: number;
}

export interface DashAccountDeleteReasonFieldClickedProperties {
  field_name: "delete_reason";
}

export interface DashAccountDeleteReasonFilledProperties {
  field_name: "delete_reason";
  input_value: string;
}

export interface DashAccountDeleteSubmitClickedProperties {
  button_id: "account_delete_submit";
}

export interface DashAccountDeleteCancelClickedProperties {
  button_id: "account_delete_cancel";
}

export interface DashAccountDeleteCompletedProperties {
  result: "success";
}

export interface DashAccountDeleteFailedProperties {
  result: "error";
  error: string;
  error_type: string;
}

// Profile Tab
export interface DashProfileTabClickedProperties {
  tab_name: "Резюме";
  from_tab: string;
  to_tab: "profile";
}

// Profile Info Block
export interface DashProfileNameFieldClickedProperties {
  field_name: "name";
}

export interface DashProfileExperienceFieldClickedProperties {
  field_name: "experience_description";
}

export interface DashProfileSaveClickedProperties {
  button_id: "save_profile";
}

export interface DashProfileSaveCompletedProperties {
  result: "success";
}

export interface DashProfileSaveFailedProperties {
  result: "error";
  error: string;
  error_type: string;
}

// Resume Block
export interface DashResumeUploadClickedProperties {
  button_id: "resume_upload";
}

export interface DashResumeUploadedProperties {
  result: "success";
}

export interface DashResumeUploadFailedProperties {
  result: "error";
  error: string;
  error_type: string;
}

export interface DashResumeDownloadClickedProperties {
  button_id: "resume_download";
}

export interface DashResumeDownloadCompletedProperties {
  result: "success";
}

export interface DashResumeDownloadFailedProperties {
  result: "error";
  error: string;
  error_type: string;
}

export interface DashResumeReplaceClickedProperties {
  button_id: "resume_replace";
}

export interface DashResumeReplacedProperties {
  result: "success";
}

export interface DashResumeReplaceFailedProperties {
  result: "error";
  error: string;
  error_type: string;
}

export interface DashResumeDeleteClickedProperties {
  button_id: "resume_delete";
}

export interface DashResumeDeletedProperties {
  result: "success";
}

export interface DashResumeDeleteFailedProperties {
  result: "error";
  error: string;
  error_type: string;
}

// Tab Navigation
export interface DashNewInterviewTabClickedProperties {
  tab_name: "Новое интервью";
  from_tab: string;
  to_tab: "new_interview";
}

export interface DashMyInterviewsTabClickedProperties {
  tab_name: "Мои интервью";
  from_tab: string;
  to_tab: "my_interviews";
}

export interface DashPastInterviewsTabClickedProperties {
  tab_name: "Прошедшие интервью";
  from_tab: string;
  to_tab: "past_interviews";
}

export interface DashLogoutTabClickedProperties {
  tab_name: "Выход";
  from_tab: string;
  to_tab: "logout";
}

// New Interview Form
export interface DashNewInterviewViewedProperties {
  page_path: "/dashboard?tab=new_interview";
  page_title: "Новое интервью";
}

export interface DashNewInterviewLinkFieldClickedProperties {
  field_name: "job_link";
}

export interface DashNewInterviewLinkFilledProperties {
  field_name: "job_link";
  is_filled: boolean;
}

export interface DashNewInterviewPositionFieldClickedProperties {
  field_name: "position";
}

export interface DashNewInterviewPositionFilledProperties {
  field_name: "position";
  is_filled: boolean;
}

export interface DashNewInterviewNoteAddClickedProperties {
  button_id: "add_note";
}

export interface DashNewInterviewNoteFieldClickedProperties {
  field_name: "note";
  note_index: number;
}

export interface DashNewInterviewNoteFilledProperties {
  field_name: "note";
  note_index: number;
  is_filled: boolean;
}

export interface DashNewInterviewNoteDeleteClickedProperties {
  button_id: "delete_note";
  note_index: number;
}

export interface DashNewInterviewSubmitClickedProperties {
  button_id: "submit_interview";
}

export interface DashNewInterviewValidationCompletedProperties {
  result: "success";
}

export interface DashNewInterviewValidationFailedProperties {
  result: "error";
  error: string;
  error_field?: string;
}

// My Interviews List
export interface DashMyInterviewsNewClickedProperties {
  button_id: "new_interview";
}

export interface DashMyInterviewsCreateModalOpenedProperties {
  modal: "create_interview";
}

export interface DashMyInterviewsCreateModalClosedProperties {
  modal: "create_interview";
  close_reason: "close_icon" | "escape" | "cancel_button";
}

export interface DashMyInterviewsCreateSubmitClickedProperties {
  button_id: "create_submit";
}

export interface DashMyInterviewsCreateCompletedProperties {
  result: "success";
  filled_fields: {
    job_url: boolean;
    stage: boolean;
    job_text: boolean;
    position_optional: boolean;
    company_optional: boolean;
  };
}

export interface DashMyInterviewsCreateFailedProperties {
  result: "error";
  filled_fields: {
    job_url: boolean;
    stage: boolean;
    job_text: boolean;
    position_optional: boolean;
    company_optional: boolean;
  };
  error: string;
  error_type: string;
}

export interface DashMyInterviewsItemClickedProperties {
  project_id: string;
}

// My Interview Detail
export interface DashMyInterviewDetailViewedProperties {
  project_id: string;
  page_path: string;
  page_title: "Собеседование";
}

export interface DashMyInterviewDeleteClickedProperties {
  project_id: string;
}

export interface DashMyInterviewDeleteModalOpenedProperties {
  modal: "delete_interview";
  project_id: string;
}

export interface DashMyInterviewDeleteConfirmClickedProperties {
  project_id: string;
}

export interface DashMyInterviewDeleteCancelClickedProperties {
  project_id: string;
}

export interface DashMyInterviewDeleteCompletedProperties {
  project_id: string;
  result: "success";
}

export interface DashMyInterviewDeleteFailedProperties {
  project_id: string;
  result: "error";
  error: string;
  error_type: string;
}

export interface DashMyInterviewEditClickedProperties {
  project_id: string;
}

export interface DashMyInterviewEditModalOpenedProperties {
  modal: "edit_interview";
  project_id: string;
}

export interface DashMyInterviewEditSaveClickedProperties {
  project_id: string;
}

export interface DashMyInterviewEditCompletedProperties {
  project_id: string;
  result: "success";
  changed_fields: string[];
}

export interface DashMyInterviewEditFailedProperties {
  project_id: string;
  result: "error";
  changed_fields: string[];
  error: string;
  error_type: string;
}

export interface DashMyInterviewLinkedOpenClickedProperties {
  project_id: string;
}

export interface DashMyInterviewLinkedModalOpenedProperties {
  modal: "linked_sessions";
  project_id: string;
}

export interface DashMyInterviewLinkedSessionClickedProperties {
  project_id: string;
  session_id: string;
}

export interface DashMyInterviewUnlinkModalOpenedProperties {
  modal: "unlink_session";
  project_id: string;
  session_id: string;
}

export interface DashMyInterviewUnlinkConfirmClickedProperties {
  project_id: string;
  session_id: string;
}

export interface DashMyInterviewUnlinkCancelClickedProperties {
  project_id: string;
  session_id: string;
}

export interface DashMyInterviewUnlinkCompletedProperties {
  project_id: string;
  session_id: string;
  result: "success";
}

export interface DashMyInterviewUnlinkFailedProperties {
  project_id: string;
  session_id: string;
  result: "error";
  error: string;
  error_type: string;
}

export interface DashMyInterviewBackClickedProperties {
  from_path: string;
  to_path: "/dashboard/my-interviews";
  project_id: string;
}

export interface DashMyInterviewJobBlockOpenedProperties {
  project_id: string;
  block: "job_info";
}

export interface DashMyInterviewJobBlockClosedProperties {
  project_id: string;
  block: "job_info";
}

export interface DashMyInterviewNextStageClickedProperties {
  project_id: string;
}

export interface DashMyInterviewNextStageModalOpenedProperties {
  modal: "next_stage";
  project_id: string;
}

export interface DashMyInterviewNextStageSelectedProperties {
  project_id: string;
  stage: string;
}

export interface DashMyInterviewNextStageCancelClickedProperties {
  project_id: string;
}

export interface DashMyInterviewNextStageProceedClickedProperties {
  project_id: string;
}

export interface DashMyInterviewNextStageCompletedProperties {
  project_id: string;
  stage: string;
  result: "success";
}

export interface DashMyInterviewNextStageFailedProperties {
  project_id: string;
  stage: string;
  result: "error";
  error: string;
  error_type: string;
}

export interface DashMyInterviewQuestionOpenedProperties {
  project_id: string;
  question_id: string;
}

export interface DashMyInterviewQuestionClosedProperties {
  project_id: string;
  question_id: string;
}

export interface DashMyInterviewAnswerOpenedProperties {
  project_id: string;
  answer_id: string;
}

export interface DashMyInterviewAnswerClosedProperties {
  project_id: string;
  answer_id: string;
}

// Past Interviews
export interface DashPastInterviewsItemClickedProperties {
  session_id: string;
}

export interface DashPastInterviewDetailViewedProperties {
  session_id: string;
  page_path: string;
  page_title: "Прошедшее интервью";
}

export interface DashPastInterviewDetailOpenFailedProperties {
  session_id: string;
  error: string;
  error_type: string;
}

export interface DashPastInterviewDetailClosedProperties {
  session_id: string;
  close_reason: "close_button";
}

export interface DashPastInterviewStatsSectionOpenedProperties {
  session_id: string;
  section: "stats";
}

export interface DashPastInterviewStatsSectionScrolledProperties {
  session_id: string;
  section: "stats";
  scroll_percent: number;
  max_scroll_percent: number;
}

export interface DashPastInterviewImproveSectionOpenedProperties {
  session_id: string;
  section: "improvements";
}

export interface DashPastInterviewImproveSectionScrolledProperties {
  session_id: string;
  section: "improvements";
  scroll_percent: number;
  max_scroll_percent: number;
}

export interface DashPastInterviewHistorySectionOpenedProperties {
  session_id: string;
  section: "history";
}

export interface DashPastInterviewHistorySectionScrolledProperties {
  session_id: string;
  section: "history";
  scroll_percent: number;
  max_scroll_percent: number;
}

export interface DashPastInterviewAiSectionOpenedProperties {
  session_id: string;
  section: "ai_assistant";
}

export interface DashPastInterviewAiSectionScrolledProperties {
  session_id: string;
  section: "ai_assistant";
  scroll_percent: number;
  max_scroll_percent: number;
}

export interface DashPastInterviewAiQuestionClickedProperties {
  session_id: string;
  question_id: string | number;
}

export interface DashPastInterviewAiDialogScrolledProperties {
  session_id: string;
  section: "ai_dialog";
  scroll_percent: number;
  max_scroll_percent: number;
}

export interface DashPastInterviewLinkProjectClickedProperties {
  session_id: string;
}

export interface DashPastInterviewLinkProjectModalOpenedProperties {
  modal: "link_project";
  session_id: string;
}

export interface DashPastInterviewLinkProjectModalClosedProperties {
  modal: "link_project";
  session_id: string;
  close_reason: "close_icon";
}

export interface DashPastInterviewLinkProjectProjectClickedProperties {
  session_id: string;
  project_id: string;
}

export interface DashPastInterviewLinkedProjectClickedProperties {
  session_id: string;
  project_id: string;
  to_path: string;
}

// Logout
export interface DashLogoutClickedProperties {
  from_tab: string;
}

export interface DashLogoutModalOpenedProperties {
  from_tab: string;
  modal: "logout_confirm";
}

export interface DashLogoutCancelClickedProperties {
  from_tab: string;
  modal: "logout_confirm";
  button_id: "cancel";
}

export interface DashLogoutConfirmClickedProperties {
  from_tab: string;
  modal: "logout_confirm";
  button_id: "confirm";
}

// Live Interview - Экран и навигация
export interface LiveIntrwSessionViewedProperties {
  page_path: "/interview";
  page_title: "Интервью";
  session_id: string;
}

export interface LiveIntrwBackClickedProperties {
  from_path: "/interview";
  to_path: "/dashboard";
  session_id: string;
}

// Live Interview - Запись/шаринг вкладки
export interface LiveIntrwRecordingStartClickedProperties {
  session_id: string;
}

export interface LiveIntrwRecordingStartedProperties {
  session_id: string;
  result: "success";
}

export interface LiveIntrwRecordingFailedProperties {
  session_id: string;
  result: "error";
  error: string;
  error_type: string;
}

export interface LiveIntrwRecordingStopClickedProperties {
  session_id: string;
}

export interface LiveIntrwRecordingStoppedProperties {
  session_id: string;
  result: "success";
}

// Live Interview - Общие действия
export interface LiveIntrwNotesClickedProperties {
  session_id: string;
}

export interface LiveIntrwEndSessionClickedProperties {
  session_id: string;
}

export interface LiveIntrwLayoutSidebarClickedProperties {
  session_id: string;
}

export interface LiveIntrwLayoutSplitClickedProperties {
  session_id: string;
}

// Live Interview - Блок "Видео"
export interface LiveIntrwVideoClosedProperties {
  session_id: string;
  close_reason: "close_icon";
}

export interface LiveIntrwVideoAddClickedProperties {
  session_id: string;
}

export interface LiveIntrwVideoAddedProperties {
  session_id: string;
  result: "success";
}

export interface LiveIntrwVideoAddFailedProperties {
  session_id: string;
  result: "error";
  error: string;
  error_type: string;
}

// Live Interview - Скриншоты
export interface LiveIntrwScreenshotFullClickedProperties {
  session_id: string;
}

export interface LiveIntrwScreenshotFullCompletedProperties {
  session_id: string;
  result: "success";
}

export interface LiveIntrwScreenshotFullFailedProperties {
  session_id: string;
  result: "error";
  error: string;
  error_type: string;
}

export interface LiveIntrwScreenshotAreaClickedProperties {
  session_id: string;
}

export interface LiveIntrwScreenshotAreaSelectionMadeProperties {
  session_id: string;
  selection_defined: true;
}

export interface LiveIntrwScreenshotAreaCancelClickedProperties {
  session_id: string;
}

export interface LiveIntrwScreenshotAreaCompletedProperties {
  session_id: string;
  result: "success";
}

export interface LiveIntrwScreenshotAreaFailedProperties {
  session_id: string;
  result: "error";
  error: string;
  error_type: string;
}

// Live Interview - AI-помощник вкладки
export interface LiveIntrwAiTabRecentClickedProperties {
  session_id: string;
  tab: "recent";
}

export interface LiveIntrwAiTabHistoryClickedProperties {
  session_id: string;
  tab: "history";
}

// Live Interview - AI-помощник сообщения
export interface LiveIntrwAiMessageFieldClickedProperties {
  session_id: string;
  field_name: "ai_message";
}

export interface LiveIntrwAiAddMediaClickedProperties {
  session_id: string;
}

export interface LiveIntrwAiSendClickedProperties {
  session_id: string;
  has_text: boolean;
  has_media: boolean;
}

export interface LiveIntrwAiHistoryItemClickedProperties {
  session_id: string;
  item_id: string;
}

// Live Interview - Транскрипции
export interface LiveIntrwTranscriptClickedProperties {
  session_id: string;
  transcript_id: string;
}

export interface LiveIntrwTranscriptsMultiSelectedProperties {
  session_id: string;
  count: number;
}

export interface LiveIntrwTranscriptSendToAiClickedProperties {
  session_id: string;
  transcript_id: string;
}

export interface LiveIntrwTranscriptsSendToAiClickedProperties {
  session_id: string;
  count: number;
}

export interface LiveIntrwTextSelectionSendToAiClickedProperties {
  session_id: string;
  has_text: true;
}

// Union type для всех свойств событий
export type AnalyticsEventProperties =
  | PageViewedProperties
  | CTAClickedProperties
  | BlogClickedProperties
  | BlogViewedProperties
  | BlogArticleClickedProperties
  | BlogDetailViewedProperties
  | BlogDetailCTAClickedProperties
  | BlogRelatedClickedProperties
  | BlogBackClickedProperties
  | AuthLoginClickedProperties
  | AuthRegisterClickedProperties
  | AuthLoginViewedProperties
  | AuthLoginEmailFilledProperties
  | AuthLoginPasswordFilledProperties
  | AuthLoginSubmittedProperties
  | AuthLoginFailedProperties
  | AuthLoginCompletedProperties
  | AuthLoginBackClickedProperties
  | AuthLoginForgotClickedProperties
  | AuthLoginRegisterClickedProperties
  | AuthRegisterStep1ViewedProperties
  | AuthRegisterStep1NameFieldClickedProperties
  | AuthRegisterStep1NameFilledProperties
  | AuthRegisterStep1NextClickedProperties
  | AuthRegisterStep1LoginClickedProperties
  | AuthRegisterStep1HomeClickedProperties
  | AuthRegisterStep1FailedProperties
  | AuthRegisterStep2ViewedProperties
  | AuthRegisterStep2EmailFieldClickedProperties
  | AuthRegisterStep2EmailFilledProperties
  | AuthRegisterStep2NextClickedProperties
  | AuthRegisterStep2BackClickedProperties
  | AuthRegisterStep2LoginClickedProperties
  | AuthRegisterStep2HomeClickedProperties
  | AuthRegisterStep3ViewedProperties
  | AuthRegisterStep3PasswordFieldClickedProperties
  | AuthRegisterStep3PasswordRepeatFieldClickedProperties
  | AuthRegisterStep3ConsentEnabledProperties
  | AuthRegisterStep3ConsentDisabledProperties
  | AuthRegisterStep3RegisterClickedProperties
  | AuthRegisterStep3FailedProperties
  | AuthRegisterStep3LimitReturnedProperties
  | AuthRegisterCompletedProperties
  | AuthRegisterStep3BackClickedProperties
  | AuthRegisterStep3LoginClickedProperties
  | AuthRegisterStep3HomeClickedProperties
  | AuthForgotViewedProperties
  | AuthForgotEmailFieldClickedProperties
  | AuthForgotEmailFilledProperties
  | AuthForgotSendLinkClickedProperties
  | AuthForgotBackClickedProperties
  | AuthForgotReturnToLoginClickedProperties
  // Dashboard
  | DashDashboardViewedProperties
  // Profile Kebab Menu
  | DashProfileKebabOpenedProperties
  | DashProfilePasswordChangeClickedProperties
  | DashProfileAccountDeleteClickedProperties
  // Change Password Modal
  | DashPasswordChangeModalOpenedProperties
  | DashPasswordChangeModalClosedProperties
  | DashPasswordCurrentFieldClickedProperties
  | DashPasswordCurrentFilledProperties
  | DashPasswordNewFieldClickedProperties
  | DashPasswordNewFilledProperties
  | DashPasswordConfirmFieldClickedProperties
  | DashPasswordConfirmFilledProperties
  | DashPasswordChangeSubmitClickedProperties
  | DashPasswordChangeCancelClickedProperties
  | DashPasswordChangeCompletedProperties
  | DashPasswordChangeFailedProperties
  // Delete Account Modal
  | DashAccountDeleteModalOpenedProperties
  | DashAccountDeleteModalClosedProperties
  | DashAccountDeletePasswordFieldClickedProperties
  | DashAccountDeletePasswordFilledProperties
  | DashAccountDeleteReasonFieldClickedProperties
  | DashAccountDeleteReasonFilledProperties
  | DashAccountDeleteSubmitClickedProperties
  | DashAccountDeleteCancelClickedProperties
  | DashAccountDeleteCompletedProperties
  | DashAccountDeleteFailedProperties
  // Profile Tab
  | DashProfileTabClickedProperties
  // Profile Info Block
  | DashProfileNameFieldClickedProperties
  | DashProfileExperienceFieldClickedProperties
  | DashProfileSaveClickedProperties
  | DashProfileSaveCompletedProperties
  | DashProfileSaveFailedProperties
  // Resume Block
  | DashResumeUploadClickedProperties
  | DashResumeUploadedProperties
  | DashResumeUploadFailedProperties
  | DashResumeDownloadClickedProperties
  | DashResumeDownloadCompletedProperties
  | DashResumeDownloadFailedProperties
  | DashResumeReplaceClickedProperties
  | DashResumeReplacedProperties
  | DashResumeReplaceFailedProperties
  | DashResumeDeleteClickedProperties
  | DashResumeDeletedProperties
  | DashResumeDeleteFailedProperties
  // Tab Navigation
  | DashNewInterviewTabClickedProperties
  | DashMyInterviewsTabClickedProperties
  | DashPastInterviewsTabClickedProperties
  | DashLogoutTabClickedProperties
  // New Interview Form
  | DashNewInterviewViewedProperties
  | DashNewInterviewLinkFieldClickedProperties
  | DashNewInterviewLinkFilledProperties
  | DashNewInterviewPositionFieldClickedProperties
  | DashNewInterviewPositionFilledProperties
  | DashNewInterviewNoteAddClickedProperties
  | DashNewInterviewNoteFieldClickedProperties
  | DashNewInterviewNoteFilledProperties
  | DashNewInterviewNoteDeleteClickedProperties
  | DashNewInterviewSubmitClickedProperties
  | DashNewInterviewValidationCompletedProperties
  | DashNewInterviewValidationFailedProperties
  // My Interviews List
  | DashMyInterviewsNewClickedProperties
  | DashMyInterviewsCreateModalOpenedProperties
  | DashMyInterviewsCreateModalClosedProperties
  | DashMyInterviewsCreateSubmitClickedProperties
  | DashMyInterviewsCreateCompletedProperties
  | DashMyInterviewsCreateFailedProperties
  | DashMyInterviewsItemClickedProperties
  // My Interview Detail
  | DashMyInterviewDetailViewedProperties
  | DashMyInterviewDeleteClickedProperties
  | DashMyInterviewDeleteModalOpenedProperties
  | DashMyInterviewDeleteConfirmClickedProperties
  | DashMyInterviewDeleteCancelClickedProperties
  | DashMyInterviewDeleteCompletedProperties
  | DashMyInterviewDeleteFailedProperties
  | DashMyInterviewEditClickedProperties
  | DashMyInterviewEditModalOpenedProperties
  | DashMyInterviewEditSaveClickedProperties
  | DashMyInterviewEditCompletedProperties
  | DashMyInterviewEditFailedProperties
  | DashMyInterviewLinkedOpenClickedProperties
  | DashMyInterviewLinkedModalOpenedProperties
  | DashMyInterviewLinkedSessionClickedProperties
  | DashMyInterviewUnlinkModalOpenedProperties
  | DashMyInterviewUnlinkConfirmClickedProperties
  | DashMyInterviewUnlinkCancelClickedProperties
  | DashMyInterviewUnlinkCompletedProperties
  | DashMyInterviewUnlinkFailedProperties
  | DashMyInterviewBackClickedProperties
  | DashMyInterviewJobBlockOpenedProperties
  | DashMyInterviewJobBlockClosedProperties
  | DashMyInterviewNextStageClickedProperties
  | DashMyInterviewNextStageModalOpenedProperties
  | DashMyInterviewNextStageSelectedProperties
  | DashMyInterviewNextStageCancelClickedProperties
  | DashMyInterviewNextStageProceedClickedProperties
  | DashMyInterviewNextStageCompletedProperties
  | DashMyInterviewNextStageFailedProperties
  | DashMyInterviewQuestionOpenedProperties
  | DashMyInterviewQuestionClosedProperties
  | DashMyInterviewAnswerOpenedProperties
  | DashMyInterviewAnswerClosedProperties
  | DashPastInterviewsItemClickedProperties
  | DashPastInterviewDetailViewedProperties
  | DashPastInterviewDetailOpenFailedProperties
  | DashPastInterviewDetailClosedProperties
  | DashPastInterviewStatsSectionOpenedProperties
  | DashPastInterviewStatsSectionScrolledProperties
  | DashPastInterviewImproveSectionOpenedProperties
  | DashPastInterviewImproveSectionScrolledProperties
  | DashPastInterviewHistorySectionOpenedProperties
  | DashPastInterviewHistorySectionScrolledProperties
  | DashPastInterviewAiSectionOpenedProperties
  | DashPastInterviewAiSectionScrolledProperties
  | DashPastInterviewAiQuestionClickedProperties
  | DashPastInterviewAiDialogScrolledProperties
  | DashPastInterviewLinkProjectClickedProperties
  | DashPastInterviewLinkProjectModalOpenedProperties
  | DashPastInterviewLinkProjectModalClosedProperties
  | DashPastInterviewLinkProjectProjectClickedProperties
  | DashPastInterviewLinkedProjectClickedProperties
  | DashLogoutClickedProperties
  | DashLogoutModalOpenedProperties
  | DashLogoutCancelClickedProperties
  | DashLogoutConfirmClickedProperties
  | LiveIntrwSessionViewedProperties
  | LiveIntrwBackClickedProperties
  | LiveIntrwRecordingStartClickedProperties
  | LiveIntrwRecordingStartedProperties
  | LiveIntrwRecordingFailedProperties
  | LiveIntrwRecordingStopClickedProperties
  | LiveIntrwRecordingStoppedProperties
  | LiveIntrwNotesClickedProperties
  | LiveIntrwEndSessionClickedProperties
  | LiveIntrwLayoutSidebarClickedProperties
  | LiveIntrwLayoutSplitClickedProperties
  | LiveIntrwVideoClosedProperties
  | LiveIntrwVideoAddClickedProperties
  | LiveIntrwVideoAddedProperties
  | LiveIntrwVideoAddFailedProperties
  | LiveIntrwScreenshotFullClickedProperties
  | LiveIntrwScreenshotFullCompletedProperties
  | LiveIntrwScreenshotFullFailedProperties
  | LiveIntrwScreenshotAreaClickedProperties
  | LiveIntrwScreenshotAreaSelectionMadeProperties
  | LiveIntrwScreenshotAreaCancelClickedProperties
  | LiveIntrwScreenshotAreaCompletedProperties
  | LiveIntrwScreenshotAreaFailedProperties
  | LiveIntrwAiTabRecentClickedProperties
  | LiveIntrwAiTabHistoryClickedProperties
  | LiveIntrwAiMessageFieldClickedProperties
  | LiveIntrwAiAddMediaClickedProperties
  | LiveIntrwAiSendClickedProperties
  | LiveIntrwAiHistoryItemClickedProperties
  | LiveIntrwTranscriptClickedProperties
  | LiveIntrwTranscriptsMultiSelectedProperties
  | LiveIntrwTranscriptSendToAiClickedProperties
  | LiveIntrwTranscriptsSendToAiClickedProperties
  | LiveIntrwTextSelectionSendToAiClickedProperties;

/**
 * Отправка события аналитики
 * @param eventName - название события (mrk_*)
 * @param properties - свойства события
 */
export const trackEvent = (
  eventName: AnalyticsEventType,
  properties?: AnalyticsEventProperties,
): void => {
  if (!analyticsApi) {
    pushEventToQueue(eventName, properties);
    return;
  }

  analyticsApi.track(
    eventName,
    properties as unknown as Record<string, unknown>,
  );
};

/**
 * Установка userId для идентификации пользователя
 * @param userId - уникальный идентификатор пользователя
 */
export const setUserId = (userId: string | null): void => {
  if (!analyticsApi) {
    pendingUserId = userId;
    return;
  }

  analyticsApi.setUserId(userId);
};

/**
 * Установка свойств пользователя
 * @param properties - свойства пользователя
 */
export const setUserProperties = (
  properties: Record<string, unknown>,
): void => {
  if (!analyticsApi) {
    pendingUserProperties.push(properties);
    return;
  }

  analyticsApi.setUserProperties(properties);
};
