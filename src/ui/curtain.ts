import { create } from 'zustand';

/** Black curtain used for cinematic cuts between scenes. */
export const useCurtain = create<{ on: boolean; cut: (mid: () => void, ms?: number) => void }>((set) => ({
  on: false,
  cut: (mid, ms = 700) => {
    set({ on: true });
    setTimeout(() => {
      mid();
      setTimeout(() => set({ on: false }), 250);
    }, ms);
  },
}));
