import { create } from "zustand";
type S = {
  cycleName: string;
  setCycle: (c: string) => void;
  detailId: string | null;
  openDetail: (id: string) => void;
  closeDetail: () => void;
};
export const useUI = create<S>((set) => ({
  cycleName: "24-27 Strategy Cycle",
  setCycle: (c) => set({ cycleName: c }),
  detailId: null,
  openDetail: (id) => set({ detailId: id }),
  closeDetail: () => set({ detailId: null }),
}));
