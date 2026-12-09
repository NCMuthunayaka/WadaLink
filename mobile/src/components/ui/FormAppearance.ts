import { createContext, useContext } from 'react';

export const GlassFormContext = createContext(false);
export const useGlassForm = () => useContext(GlassFormContext);

export const glass = {
  text: '#FFFFFF',
  muted: '#E2E8F0',
  placeholder: '#CBD5E1',
  accent: '#99EFE5',
  error: '#FFE4E6',
  border: 'rgba(255,255,255,0.34)',
  field: 'rgba(255,255,255,0.06)',
  selected: 'rgba(0,74,198,0.28)',
};
