// Color palettes for the application
export interface ColorPalette {
  name: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    foreground: string;
  };
}

export const defaultPalette: ColorPalette = {
  name: 'Default',
  colors: {
    primary: '#000000',
    secondary: '#ffffff',
    accent: '#3b82f6',
    background: '#ffffff',
    foreground: '#000000',
  },
};

export const colorPalettes: ColorPalette[] = [
  defaultPalette,
  {
    name: 'Dark',
    colors: {
      primary: '#ffffff',
      secondary: '#000000',
      accent: '#3b82f6',
      background: '#000000',
      foreground: '#ffffff',
    },
  },
  {
    name: 'Blue',
    colors: {
      primary: '#1e40af',
      secondary: '#dbeafe',
      accent: '#3b82f6',
      background: '#f8fafc',
      foreground: '#1e293b',
    },
  },
];