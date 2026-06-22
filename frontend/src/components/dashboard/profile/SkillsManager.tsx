import React from "react";

interface SkillsManagerProps {
  skills: string[];
  onSkillAdd: (skill: string) => void;
  onSkillRemove: (skill: string) => void;
}

const SkillsManager: React.FC<SkillsManagerProps> = ({
  skills,
  onSkillAdd,
  onSkillRemove,
}) => {
  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      const input = e.target as HTMLInputElement;
      onSkillAdd(input.value);
      input.value = "";
    }
  };

  return (
    <div className="mt-6">
      <label className="block text-gray-300 text-sm mb-2">Навыки</label>
      <div className="flex flex-wrap gap-2 mb-3">
        {skills.map((skill, index) => (
          <span
            key={index}
            className="bg-cyan-600 text-white px-3 py-1 rounded-full text-sm flex items-center gap-2"
          >
            {skill}
            <button
              onClick={() => onSkillRemove(skill)}
              className="text-cyan-200 hover:text-white"
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <input
        type="text"
        placeholder="Добавить навык (нажмите Enter)"
        className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
        onKeyPress={handleKeyPress}
      />
    </div>
  );
};

export default SkillsManager;
