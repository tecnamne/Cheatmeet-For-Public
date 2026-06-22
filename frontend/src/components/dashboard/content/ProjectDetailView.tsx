import React, { useState, useEffect } from "react";
import { Box, Stack } from "@mui/material";
import { useProjectDetail } from "../../../hooks/useProjectDetail";
import { useProjectDelete } from "../../../hooks/useProjectDelete";
import { useProjectAdvanceStage } from "../../../hooks/useProjectAdvanceStage";
import { trackEvent } from "@/lib/analytics";
import EditProjectModal from "./EditProjectModal";
import { ConfirmDialog } from "@/components/modals";
import StageSelectionModal from "./StageSelectionModal";
import LinkedSessionsModal from "../modals/LinkedSessionsModal";
import {
  VacancyInfoSection,
  InterviewerQuestionsSection,
  CandidateAnswersSection,
  ProjectStatusSection,
  ProjectHeader,
  LoadingState,
  ErrorState,
  NotFoundState,
} from "./sections";

interface ProjectDetailViewProps {
  projectId: string;
  onBack: () => void;
}

const ProjectDetailView: React.FC<ProjectDetailViewProps> = ({
  projectId,
  onBack,
}) => {
  const { project, isLoading, error, fetchProject } = useProjectDetail();
  const { deleteProject, isDeleting } = useProjectDelete();
  const { advanceStage, isAdvancing } = useProjectAdvanceStage();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [isLinkedSessionsModalOpen, setIsLinkedSessionsModalOpen] =
    useState(false);

  // Загружаем проект при монтировании
  useEffect(() => {
    fetchProject(projectId);
  }, [projectId, fetchProject]);

  // Трекинг: просмотр детальной страницы проекта
  useEffect(() => {
    if (project) {
      trackEvent("dash_my_interview_detail_viewed", {
        project_id: projectId,
      });
    }
  }, [project, projectId]);

  const handleEditSuccess = () => {
    setIsEditModalOpen(false);
    // Перезагружаем данные проекта после успешного редактирования
    fetchProject(projectId);
  };

  const handleDeleteConfirm = async () => {
    const success = await deleteProject(projectId);
    if (success) {
      // Трекинг: успешное удаление
      trackEvent("dash_my_interview_delete_completed", {
        project_id: projectId,
      });
      // Возвращаемся к списку проектов после успешного удаления
      onBack();
    } else {
      // Трекинг: ошибка удаления
      trackEvent("dash_my_interview_delete_failed", {
        project_id: projectId,
      });
    }
    // Модал закроется автоматически, даже если удаление не удалось
    setIsDeleteModalOpen(false);
  };

  const handleAdvanceStage = async (stageId: string) => {
    const updatedProject = await advanceStage(projectId, stageId);
    if (updatedProject) {
      // Трекинг: успешный переход на следующий этап
      trackEvent("dash_my_interview_next_stage_completed", {
        project_id: projectId,
      });
      // Обновляем данные проекта после успешного перехода
      fetchProject(projectId);
    } else {
      // Трекинг: ошибка перехода на следующий этап
      trackEvent("dash_my_interview_next_stage_failed", {
        project_id: projectId,
      });
    }
    setIsStageModalOpen(false);
  };

  if (isLoading) {
    return <LoadingState onBack={onBack} />;
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        onBack={onBack}
        onRetry={() => fetchProject(projectId)}
      />
    );
  }

  if (!project) {
    return <NotFoundState onBack={onBack} />;
  }

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <ProjectHeader
        title={project.title}
        stageName={project.stage_name}
        createdAt={project.created_at}
        linkedSessionsCount={project.linked_sessions?.length || 0}
        onBack={() => {
          trackEvent("dash_my_interview_back_clicked", {
            project_id: projectId,
          });
          onBack();
        }}
        onEdit={() => {
          trackEvent("dash_my_interview_edit_clicked", {
            project_id: projectId,
          });
          setIsEditModalOpen(true);
        }}
        onDelete={() => {
          trackEvent("dash_my_interview_delete_clicked", {
            project_id: projectId,
          });
          setIsDeleteModalOpen(true);
        }}
        onShowLinkedSessions={() => {
          trackEvent("dash_my_interview_linked_open_clicked", {
            project_id: projectId,
          });
          setIsLinkedSessionsModalOpen(true);
        }}
      />

      <Box sx={{ flex: 1, overflowY: "auto", maxHeight: "85vh" }}>
        <Stack spacing={3} sx={{ mt: 1 }}>
          <VacancyInfoSection
            vacancyUrl={project.vacancy_url}
            vacancyDescription={project.vacancy_description}
            onAdvanceStage={() => setIsStageModalOpen(true)}
          />

          <InterviewerQuestionsSection
            questions={project.interviewer_questions || []}
          />

          <CandidateAnswersSection
            questions={project.candidate_questions || []}
          />

          <ProjectStatusSection
            generationStatus={
              (project.generation_status ?? null) as
                | "pending"
                | "in_progress"
                | "failed"
                | "completed"
                | null
            }
            onRetry={() => fetchProject(projectId)}
          />
        </Stack>
      </Box>

      <EditProjectModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onUpdated={handleEditSuccess}
        project={project}
      />

      <ConfirmDialog
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Удаление проекта"
        message={
          <div className="space-y-2">
            <p className="text-sm text-[color:var(--color-text-secondary)]">
              Вы уверены, что хотите удалить этот проект?
            </p>
            <p className="text-sm font-medium text-[color:var(--color-text-info)]">
              «{project.title}»
            </p>
            <p className="text-sm text-[color:var(--color-text-muted)]">
              Это действие нельзя отменить.
            </p>
          </div>
        }
        confirmText={isDeleting ? "Удаление..." : "Удалить"}
        cancelText="Отмена"
        tone="error"
        confirmDisabled={isDeleting}
        isLoading={isDeleting}
      />

      <StageSelectionModal
        isOpen={isStageModalOpen}
        onClose={() => setIsStageModalOpen(false)}
        onConfirm={handleAdvanceStage}
        isAdvancing={isAdvancing}
        currentStageName={project.stage_name}
      />

      <LinkedSessionsModal
        isOpen={isLinkedSessionsModalOpen}
        onClose={() => setIsLinkedSessionsModalOpen(false)}
        linkedSessions={project.linked_sessions || []}
        projectTitle={project.title}
        projectStageName={project.stage_name}
        onUnlinkSuccess={() => {
          // Обновляем данные проекта после отвязки сессии
          fetchProject(projectId);
        }}
      />
    </Box>
  );
};

export default ProjectDetailView;
