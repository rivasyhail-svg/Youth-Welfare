import { toast } from 'sonner';

export const leaderToast = {
  success: (message: string) => toast.success(message, { duration: 2200, className: 'leader-toast leader-toast-success' }),
  error: (message: string) => toast.error(message, { duration: 3200, className: 'leader-toast leader-toast-error' }),
};
