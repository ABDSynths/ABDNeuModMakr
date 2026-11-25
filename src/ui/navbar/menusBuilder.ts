import { tApp, type AppLocale } from '../../core/i18n';
import { TIME_CAPSULE_CANONICAL_LABEL } from '../../app/exportDestinations';
import { ICONS } from '../icons';

export function buildNavbarMenus(locale: AppLocale) {
  const es = locale === 'es';
  return [
    {
      name: tApp('navbar.menuFile'),
      items: [
        { id: 101, label: es ? 'Nueva Sesión (Reiniciar)' : 'New Session (Reset)', action: 'newSession' },
        { id: 102, label: es ? 'Abrir Sesión (.nmsession.json)...' : 'Open Session (.nmsession.json)...', action: 'openSession', shortcut: 'Ctrl+O' },
        {
          id: 103,
          label: es ? 'Guardar...' : 'Save...',
          submenu: [
            { id: 1031, label: es ? 'Guardar Sesión' : 'Save Session', action: 'saveSession', shortcut: 'Ctrl+S' },
            { id: 1032, label: es ? 'Guardar Sesión Como...' : 'Save Session As...', action: 'saveSessionAs', shortcut: 'Ctrl+Shift+S' },
            { separator: true },
            { id: 1033, label: es ? 'Guardar Modelo en AxionikDB...' : 'Save Model to AxionikDB...', action: 'saveToAxionikDb' },
            { id: 1034, label: es ? 'Guardar Modelo en AxionikDB Como (Duplicar)...' : 'Save Model to AxionikDB As (Duplicate)...', action: 'saveToAxionikDbAs' },
            { separator: true },
            { id: 1035, label: `${es ? 'Exportar' : 'Export'} ${TIME_CAPSULE_CANONICAL_LABEL}...`, action: 'exportModel', shortcut: 'Ctrl+T' },
            { id: 1036, label: es ? 'Exportar Cápsula del Tiempo Como (.zip)...' : 'Export Time Capsule As (.zip)...', action: 'exportModelAs', shortcut: 'Ctrl+Shift+T' },
          ],
        },
        { separator: true },
        { id: 104, label: es ? 'Importación Inteligente Universal...' : 'Universal Smart Import...', action: 'universalSmartImport', shortcut: 'Ctrl+I' },
        {
          id: 1040,
          label: es ? 'Importar Formatos Específicos' : 'Import Specific Formats',
          submenu: [
            { id: 1041, label: es ? 'Importar Archivos de Audio (.wav / .aif / .flac)...' : 'Import Audio Files (.wav / .aif / .flac)...', action: 'importSamples' },
            { id: 1045, label: es ? 'Importar Audio por Nombre (Convención Hartmann)...' : 'Import Audio by Name (Hartmann convention)...', action: 'importByName', shortcut: 'Ctrl+N' },
            { id: 105, label: es ? 'Importar Carpeta de Audio...' : 'Import Audio Folder...', action: 'importFolder' },
            { separator: true },
            { id: 1055, label: es ? 'Importar Sampler / Imagen de Disco (.sf2, .sfz, .iso, .akp, .exb)...' : 'Import Sampler / Disk Image (.sf2, .sfz, .iso, .akp, .exb)...', action: 'importSampler' },
            { separator: true },
            { id: 106, label: es ? 'Importar Carpeta de Modelo (<NNN>.model)...' : 'Import Model Folder (<NNN>.model)...', action: 'importModelFolder' },
            { id: 107, label: es ? 'Importar Archivos de Modelo / .zip...' : 'Import Model Files / .zip...', action: 'importModel' },
          ],
        },
        { id: 1065, label: es ? 'Configurar Carpeta de Librería NeuronDB...' : 'Configure NeuronDB Library Folder...', action: 'configureNeuronDbFolder' },
        { separator: true },
        { id: 1085, label: es ? 'Exportar Instrumento (Elegir Destino)...' : 'Export Instrument (Choose Destination)...', action: 'openExportDestination', shortcut: 'Ctrl+Shift+X' },
        { id: 109, label: es ? 'Exportar Zona Activa como AIFF Clásico (44.1k/16b)...' : 'Export Active Zone as Legacy AIFF (44.1k/16b)...', action: 'exportZoneAiff' },
      ],
    },
    {
      name: tApp('navbar.menuEdit'),
      items: [
        { id: 201, label: tApp('navbar.editUndo'), action: 'undo', shortcut: 'Ctrl+Z' },
        { id: 202, label: tApp('navbar.editRedo'), action: 'redo', shortcut: 'Ctrl+Y' },
        { separator: true },
        { id: 203, label: tApp('navbar.editAddZone'), action: 'addZone', shortcut: 'Insert' },
        { id: 204, label: tApp('navbar.editRemoveZone'), action: 'removeZone', shortcut: 'Delete' },
        { id: 206, label: tApp('navbar.editResetZones'), action: 'clearZones' },
        { separator: true },
        { id: 205, label: tApp('navbar.editAutoRepair'), action: 'autoRepairCoverage' },
        { id: 302, label: es ? 'Validar Cobertura MIDI (0..127)' : 'Validate MIDI Coverage (0..127)', action: 'validateCoverage' },
        { separator: true },
        { id: 207, label: tApp('navbar.viewSettings'), action: 'openSettingsModal', shortcut: 'Ctrl+,' },
      ],
    },
    {
      name: tApp('navbar.menuModel'),
      items: [
        { id: 3011, label: tApp('navbar.modelSettings'), action: 'openModelConfig', shortcut: 'Ctrl+M' },
        {
          id: 3000,
          label: es ? 'Herramientas' : 'Tools',
          submenu: [
            { id: 3016, label: tApp('navbar.fileRecordAudio'), action: 'openAudioRecorder' },
            { id: 3013, label: es ? 'Editor de Bucles (Forma de Onda y Cruce por Cero)...' : 'Loop Editor (Waveform & Zero-Crossing)...', action: 'openLoopEditor' },
            { id: 3017, label: tApp('zoneInspector.toolAutoLoopAll'), action: 'autoLoopAllZones' },
            { id: 3012, label: tApp('navbar.fileAutoSlicer'), action: 'openAudioChopper' },
            { separator: true },
            { id: 3014, label: tApp('navbar.modelArtwork'), action: 'openAiCoverGenerator' },
            { id: 3010, label: tApp('navbar.modelGuidedWizard'), action: 'openMusicianWizard', shortcut: 'Ctrl+Shift+W' },
          ],
        },
        { separator: true },
        { id: 301, label: tApp('navbar.modelGenerate'), action: 'startProcess', shortcut: 'Ctrl+P' },
        { id: 3015, label: tApp('navbar.fileBatchCreator'), action: 'openBatchModal', shortcut: 'Ctrl+Shift+B' },
        { separator: true },
        {
          id: 303,
          label: es ? 'Modo de Trabajo' : 'Working Mode',
          submenu: [
            { id: 304, label: es ? 'Modo Clásico (Hardware 1:1)' : 'Classic Mode (1:1 Hardware)', action: 'setWorkingMode', value: 'classic' },
            { id: 305, label: es ? 'Modo Extendido (HD Multi-Capa)' : 'Extended Mode (HD Multi-Layer)', action: 'setWorkingMode', value: 'extended' },
          ],
        },
        {
          id: 306,
          label: es ? 'Formato de Exportación / Guardado' : 'Export / Save Mode',
          submenu: [
            { id: 307, label: 'Dual (.model + .nmmodel)', action: 'setTargetFormat', value: 'dual' },
            { id: 308, label: es ? 'Clásico (.model / .sound)' : 'Classic (.model / .sound)', action: 'setTargetFormat', value: 'legacy-neuron' },
            { id: 309, label: es ? 'Extendido (.nmmodel)' : 'Extended (.nmmodel)', action: 'setTargetFormat', value: 'modern-neural' },
          ],
        },
        { separator: true },
        { id: 310, label: tApp('navbar.modelAiPipeline'), action: 'openAiEngineModal' },
        { id: 906, label: tApp('navbar.helpCompanion'), action: 'openBridgeModal' },
      ],
    },
    {
      name: tApp('navbar.menuView'),
      items: [
        { id: 401, label: es ? 'Cajón Editor de Metadatos de Zona' : 'Zone Metadata Editor Drawer', action: 'toggleZoneDrawer', shortcut: 'Ctrl+J' },
        { id: 402, label: tApp('navbar.viewSpectral'), action: 'toggleSpectral', shortcut: 'Ctrl+E' },
        { separator: true },
        { id: 403, label: tApp('navbar.viewBank'), action: 'toggleBank', shortcut: 'Ctrl+B' },
        { id: 404, label: tApp('navbar.viewTelemetry'), action: 'toggleLogs', shortcut: 'Ctrl+L' },
        { separator: true },
        {
          id: 405,
          label: tApp('navbar.viewThemeSkin'),
          submenu: [
            { id: 406, label: 'Hartmann Neuron (2002)', action: 'selectThemeFamily', value: 'neuron' },
            { id: 407, label: 'Access Virus Snow (2008)', action: 'selectThemeFamily', value: 'virus-snow' },
            { id: 408, label: 'AudioLab Precision', action: 'selectThemeFamily', value: 'audiolab' },
            { id: 409, label: 'Korg MS2000', action: 'selectThemeFamily', value: 'ms2000' },
            { id: 410, label: 'Hartmann Advanced', action: 'selectThemeFamily', value: 'advanced' },
            { id: 411, label: 'Casio CZ-101', action: 'selectThemeFamily', value: 'cz101' },
          ],
        },
        {
          id: 412,
          label: tApp('navbar.viewColorMode'),
          submenu: [
            { id: 413, label: tApp('navbar.viewModeLight'), action: 'setThemeMode', value: 'light' },
            { id: 414, label: tApp('navbar.viewModeDark'), action: 'setThemeMode', value: 'dark' },
            { separator: true },
            { id: 415, label: tApp('navbar.btnThemeModeTitle'), action: 'toggleThemeMode' },
          ],
        },
        {
          id: 416,
          label: tApp('navbar.viewLanguage'),
          submenu: [
            { id: 417, label: 'Español (ES)', action: 'setLocale', value: 'es', iconHtml: ICONS.flagEs },
            { id: 418, label: 'English (EN)', action: 'setLocale', value: 'en', iconHtml: ICONS.flagEn },
            { separator: true },
            { id: 419, label: es ? 'Alternar ES / EN' : 'Toggle ES / EN', action: 'toggleLocale' },
          ],
        },
      ],
    },
    {
      name: tApp('navbar.menuHelp'),
      items: [
        { id: 900, label: es ? 'Asistente Copiloto IA (F1)' : 'Copilot AI Assistant (F1)', action: 'toggleCopilot', shortcut: 'F1' },
        { id: 9001, label: es ? 'Comando Rápido IA (Ctrl+K)' : 'Quick AI Command (Ctrl+K)', action: 'toggleCopilot', shortcut: 'Ctrl+K' },
        { id: 901, label: tApp('navbar.helpGuide'), action: 'manual' },
        { id: 902, label: es ? 'Especificaciones NASAnalysis.dll y Dual-Target...' : 'NASAnalysis.dll & Dual-Target Specs...', action: 'specs' },
        { separator: true },
        { id: 9005, label: es ? 'Diagnóstico y Salud de Configuración del Sistema...' : 'System Configuration Health & Diagnostics...', action: 'openConfigHealth' },
        { id: 903, label: es ? 'Instalar Aplicación de Escritorio (PWA)...' : 'Install Desktop App (PWA)...', action: 'installPwa' },
        { separator: true },
        { id: 904, label: tApp('navbar.helpAbout'), action: 'about' },
      ],
    },
  ];
}
