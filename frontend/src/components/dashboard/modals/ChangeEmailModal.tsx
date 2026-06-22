import React, { useState } from "react";
import { AppDialog } from "@/components/modals";
import LinkEmailForm from "../tools/LinkEmailForm";

interface ChangeEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile?: {
    name: string;
    email: string;
  } | null;
}

const ChangeEmailModal: React.FC<ChangeEmailModalProps> = ({
  isOpen,
  onClose,
  userProfile,
}) => {
  const [isSuccess, setIsSuccess] = useState(false);

  const handleLinkEmail = async (email: string, password: string) => {
    // TODO: Implement email change API call
    console.log("Changing email...", {
      email,
      password: password.length > 0 ? "***" : "",
    });

    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Show success state
    setIsSuccess(true);

    // Auto close after 5 seconds
    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 5000);
  };

  const handleCancel = () => {
    setIsSuccess(false);
    onClose();
  };

  const handleClose = () => {
    if (!isSuccess) {
      setIsSuccess(false);
      onClose();
    }
  };

  if (isSuccess) {
    return (
      <AppDialog
        isOpen={isOpen}
        onClose={handleClose}
        title="Email изменен"
        subtitle="Проверьте почту для подтверждения"
        tone="success"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-[color:var(--color-border-success)] bg-[color:var(--color-surface-success)] p-4">
            <p className="text-sm text-[color:var(--color-signal-success)]">
              Email успешно изменен в вашем аккаунте!
            </p>
            <p className="mt-2 text-sm text-[color:var(--color-text-warning)]">
              Мы отправили письмо с подтверждением на указанный адрес.
              Пожалуйста, перейдите по ссылке в письме для активации.
            </p>
          </div>
        </div>
      </AppDialog>
    );
  }

  return (
    <AppDialog
      isOpen={isOpen}
      onClose={handleClose}
      title="Смена email"
      subtitle="Измените текущий email адрес на новый"
      tone="info"
      maxWidth="sm"
    >
      <LinkEmailForm
        currentEmail={userProfile?.email || undefined}
        onSubmit={handleLinkEmail}
        onCancel={handleCancel}
      />
    </AppDialog>
  );
};

export default ChangeEmailModal;
