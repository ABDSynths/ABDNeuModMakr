// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — i18n: cajón del banco NeuronDB/AxionikDB
// Cabecera, pestañas y tarjetas del banco de modelos.
// ─────────────────────────────────────────────────────────

import type { LocaleDict } from '../types.ts';

export const BANK_DRAWER_EN: LocaleDict = {
  headerTitle: 'NEURONDB & AXIONIKDB BANK',
  btnTimeCapsuleTitle: 'Export / Restore Full Time Capsule Project Bundle (.nrnproj.zip)',
  btnExportNdb: 'Export NDB',
  btnExportNdbTitle: 'Export complete NeuronDB directory structure as .ZIP',
  btnImport: 'Import Folder/SYS',
  btnImportTitle: 'Import a NeuronDB folder, .NRN/.AXK model, or .SYX file into the bank',
  btnClearTitle: 'Clear custom user models from browser storage',
  btnCloseTitle: 'Close Bank Drawer',
  searchPlaceholder: 'Search models or presets by name, slot (#000), set...',
  tabGenerated: 'GENERATED MODELS',
  tabClassic: 'NEURONDB (CLASSIC)',
  tabAdvanced: 'AXIONIKDB (ADVANCED)',
  filterAll: 'All',
  badgeZoneSingular: 'Zone',
  badgeZonePlural: 'Zones',
  badgeSounds: 'Sounds',
  btnLoad: 'Load',
  btnLoadTitle: 'Load this model into the active workspace',
  btnCapsule: 'Time Capsule',
  btnCapsuleCardTitle: 'Download Time Capsule (.nrnproj.zip) with source samples & configuration',
  btnExportCardTitle: 'Export compiled model (.ZIP)',
  btnDeleteCardTitle: 'Delete model from bank',
  emptyBank: 'No models match the current filter or search query.',
};

export const BANK_DRAWER_ES: LocaleDict = {
  headerTitle: 'BANCO NEURONDB Y AXIONIKDB',
  btnTimeCapsuleTitle: 'Exportar / Restaurar Cápsula del Tiempo Completa (.nrnproj.zip)',
  btnExportNdb: 'Exportar NDB',
  btnExportNdbTitle: 'Exportar estructura completa de directorio NeuronDB como .ZIP',
  btnImport: 'Importar Carpeta/SYS',
  btnImportTitle: 'Importar una carpeta NeuronDB, modelo .NRN/.AXK o archivo .SYX al banco',
  btnClearTitle: 'Borrar modelos de usuario personalizados del almacenamiento del navegador',
  btnCloseTitle: 'Cerrar Cajón del Banco',
  searchPlaceholder: 'Buscar modelos o presets por nombre, slot (#000), set...',
  tabGenerated: 'MODELOS GENERADOS',
  tabClassic: 'NEURONDB (CLÁSICO)',
  tabAdvanced: 'AXIONIKDB (AVANZADO)',
  filterAll: 'Todos',
  badgeZoneSingular: 'Zona',
  badgeZonePlural: 'Zonas',
  badgeSounds: 'Sonidos',
  btnLoad: 'Cargar',
  btnLoadTitle: 'Cargar este modelo en el espacio de trabajo activo',
  btnCapsule: 'Cápsula del Tiempo',
  btnCapsuleCardTitle: 'Descargar Cápsula del Tiempo (.nrnproj.zip) con muestras originales y configuración',
  btnExportCardTitle: 'Exportar modelo compilado (.ZIP)',
  btnDeleteCardTitle: 'Eliminar modelo del banco',
  emptyBank: 'Ningún modelo coincide con el filtro o búsqueda actual.',
};
