import { create } from "zustand";

interface UiState {
  detailEntryId: string | null;
  filterDrawerOpen: boolean;
  commandSearchOpen: boolean;
  openDetail: (entryId: string) => void;
  closeDetail: () => void;
  setFilterDrawerOpen: (open: boolean) => void;
  setCommandSearchOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  detailEntryId: null,
  filterDrawerOpen: false,
  commandSearchOpen: false,
  openDetail: (entryId) => set({ detailEntryId: entryId }),
  closeDetail: () => set({ detailEntryId: null }),
  setFilterDrawerOpen: (open) => set({ filterDrawerOpen: open }),
  setCommandSearchOpen: (open) => set({ commandSearchOpen: open }),
}));
