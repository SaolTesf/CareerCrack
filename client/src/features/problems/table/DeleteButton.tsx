import { useEffect, useState } from "react";
import { FaTrashAlt } from "react-icons/fa";

// Two-step delete: first click arms it, second click confirms. Disarms after 3 seconds.
export const DeleteButton = ({ onConfirm }: { onConfirm: () => void }) => {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      aria-label="Delete problem"
      className={`pr-icon danger ${armed ? "armed" : ""}`}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
    >
      {armed ? "Delete?" : <FaTrashAlt />}
    </button>
  );
};
