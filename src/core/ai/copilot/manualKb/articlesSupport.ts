// ─────────────────────────────────────────────────────────
// Neuron Manual KB — temas/idioma, bridge local, atajos y límites del sistema
// Texto movido tal cual desde neuronManualKb.ts (oleada 2U).
// ─────────────────────────────────────────────────────────

import type { KbArticle } from '@abdsynths/shared/ai/kbSearch.ts';

export function supportArticles(isEs: boolean): KbArticle[] {
  return [
    // 25. APARIENCIA, TEMAS DE SINTETIZADOR, MODO CLARO/OSCURO E IDIOMA
    {
      id: 'kb-themes-and-language',
      title: isEs ? 'Cambiar Tema Visual (Skins de Sintetizador), Modo Claro/Oscuro e Idioma (ES/EN)' : 'Change Visual Skin, Light/Dark Mode & Language (ES/EN)',
      tags: ['tema', 'skin', 'aspecto', 'colores', 'oscuro', 'claro', 'dark', 'light', 'nocturno', 'idioma', 'lenguaje', 'espanol', 'ingles', 'english', 'spanish', 'virus', 'ms2000', 'cz101', 'audiolab', 'contraste'],
      whatItMeans: isEs
        ? 'La interfaz incluye 6 familias de temas inspiradas en sintetizadores legendarios (cada una con variante Clara y Oscura) y cambio instantáneo de idioma entre Español e Inglés.'
        : 'The UI features 6 synthesizer-inspired skin families (each with Light and Dark variants) and instant switching between Spanish and English.',
      howToFixSteps: [
        isEs ? 'Modo Claro / Oscuro: Pulsa el icono del Sol / Luna en la esquina superior derecha o ve a Vista > Modo de Color.' : 'Light / Dark Mode: Click the Sun / Moon icon in the top-right bar or go to View > Color Mode.',
        isEs ? 'Familia de Tema (Skin): Pulsa el icono de paleta en la barra superior o ve a Vista > Tema Visual para elegir entre Hartmann Neuron, Access Virus Snow, AudioLab Precision, Korg MS2000, Hartmann Advanced o Casio CZ-101.' : 'Skin Family: Click the palette icon in the top bar or go to View > Theme Skin to choose between Hartmann Neuron, Access Virus Snow, AudioLab, Korg MS2000, Hartmann Advanced, or Casio CZ-101.',
        isEs ? 'Idioma: Pulsa el icono de la bandera (ES/EN) en la barra superior o ve a Vista > Idioma.' : 'Language: Click the flag icon (ES/EN) in the top bar or go to View > Language.'
      ],
      uiTargets: [{ targetId: 'nav-theme-btn', label: isEs ? 'Cambiar Tema Visual' : 'Change Theme Skin' }],
    },

    // 26. CONFIGURACIÓN DE IA, OLLAMA LOCAL, CLOUD BYOK Y COMPANION BRIDGE
    {
      id: 'kb-local-bridge-ollama',
      title: isEs ? 'Configurar IA (Ollama Local, LM Studio, Cloud BYOK) y Servidor Companion Bridge' : 'Configure AI (Local Ollama, LM Studio, Cloud BYOK) & Companion Bridge',
      tags: ['ia', 'ai', 'ollama', 'lmstudio', 'lm studio', 'gemini', 'openai', 'claude', 'api key', 'clave', 'byok', 'bridge', 'puente', 'python', '7860', '11434', '401', 'unauthorized', 'conexion', 'offline', 'determinista', 'ctrl+,'],
      whatItMeans: isEs
        ? 'ABDNeuModMakr funciona por defecto en modo 100% Determinista (sin IA ni red). Opcionalmente puedes conectar modelos locales gratuitos (Ollama / LM Studio), claves Cloud BYOK o el puente Python local.'
        : 'ABDNeuModMakr runs 100% Deterministically by default (zero AI or network). Optionally connect free local LLMs (Ollama / LM Studio), Cloud BYOK keys, or the local Python bridge.',
      howToFixSteps: [
        isEs ? 'Configurar Copiloto IA: Haz clic en la píldora de estado IA de la barra superior o abre Ajustes (Ctrl+,) > pestaña IA > Asistente & LLM Local. Elige Ollama (http://127.0.0.1:11434) o introduce tu API Key de Gemini/OpenAI y pulsa Probar Conexión.' : 'Configure AI Copilot: Click the top AI status pill or open Settings (Ctrl+,) > AI tab > Assistant & Local LLM. Select Ollama (http://127.0.0.1:11434) or enter your Gemini/OpenAI API key and click Test Connection.',
        isEs ? 'Companion Bridge (:7860): El puente opcional en Python permite guardar directamente en carpetas nativas de AxionikDB y usar aceleración GPU local. Si ves avisos 401 o desconectado en consola, la aplicación sigue funcionando en modo Web 100% autónomo sin perder funciones de síntesis.' : 'Companion Bridge (:7860): The optional Python bridge enables direct native disk writes to AxionikDB and local GPU acceleration. If disconnected, the app runs 100% standalone in Web mode.'
      ],
      uiTargets: [
        { targetId: 'nav-ai-status-pill', label: isEs ? 'Abrir Ajustes de IA' : 'Open AI Settings' },
        { targetId: 'nav-settings-btn', label: isEs ? 'Ajustes Generales (Ctrl+,)' : 'General Settings (Ctrl+,)' }
      ],
    },

    // 27. ATAJOS DE TECLADO Y DIAGNÓSTICO DE SALUD
    {
      id: 'kb-app-navigation-shortcuts',
      title: isEs ? 'Lista Completa de Atajos de Teclado, Diagnóstico y Aplicación de Escritorio (PWA)' : 'Full Keyboard Shortcuts List, Diagnostics & Desktop App (PWA)',
      tags: ['atajos', 'shortcuts', 'teclas rapidas', 'f1', 'ctrl+k', 'ctrl+p', 'ctrl+z', 'ctrl+y', 'ctrl+i', 'ctrl+n', 'ctrl+b', 'ctrl+e', 'ctrl+j', 'ctrl+m', 'pwa', 'instalar', 'diagnostico', 'salud'],
      whatItMeans: isEs
        ? 'Referencia rápida de combinaciones de teclas para acelerar el flujo de edición y herramientas de diagnóstico del sistema.'
        : 'Quick reference for keyboard shortcuts to speed up editing and system diagnostic utilities.',
      howToFixSteps: [
        isEs ? 'Importar y Archivo: Ctrl+I (Importación Inteligente), Ctrl+N (Importar por Nombre), Ctrl+O (Abrir Sesión), Ctrl+S (Guardar Sesión), Ctrl+T (Exportar Cápsula), Ctrl+Shift+X (Elegir Destino).' : 'File & Import: Ctrl+I (Smart Import), Ctrl+N (Import by Name), Ctrl+O (Open Session), Ctrl+S (Save Session), Ctrl+T (Export Capsule), Ctrl+Shift+X (Export Destination).',
        isEs ? 'Edición y Modelo: Ctrl+Z / Ctrl+Y (Deshacer / Rehacer), Insert / Supr (Añadir / Eliminar Zona), Ctrl+M (Configurar Modelo), Ctrl+P (Generar Modelo), Ctrl+Shift+W (Asistente Músicos), Ctrl+Shift+B (Procesador por Lotes).' : 'Edit & Model: Ctrl+Z / Ctrl+Y (Undo / Redo), Insert / Delete (Add / Remove Zone), Ctrl+M (Model Settings), Ctrl+P (Generate Model), Ctrl+Shift+W (Musician Wizard), Ctrl+Shift+B (Batch Processor).',
        isEs ? 'Vistas y Asistente: F1 (Abrir/Cerrar Copiloto), Ctrl+K (Barra Rápida de Comandos IA), Ctrl+E (Visor Espectral), Ctrl+J (Cajón de Zona), Ctrl+B (Librería NeuronDB), Ctrl+, (Ajustes).' : 'Views & Copilot: F1 (Toggle Copilot), Ctrl+K (Quick Command Bar), Ctrl+E (Spectral View), Ctrl+J (Zone Drawer), Ctrl+B (NeuronDB Library), Ctrl+, (Settings).'
      ],
      uiTargets: [{ targetId: 'nav-copilot-toggle', label: isEs ? 'Asistente Copiloto (F1)' : 'Copilot Assistant (F1)' }],
    },

    // 28. ALCANCE Y LÍMITES DEL SISTEMA (HONESTIDAD TÉCNICA)
    {
      id: 'kb-honesty-limits',
      title: isEs ? '¿Qué hace y qué NO hace ABDNeuModMakr? (Alcance y Límites del Sistema)' : 'What ABDNeuModMakr Does and Does NOT Do (System Scope & Boundaries)',
      tags: ['limites', 'alcance', 'daw', 'vst', 'plugin', 'mezclador', 'multipista', 'piano roll', 'que es', 'que no hace', 'honestidad'],
      whatItMeans: isEs
        ? 'ABDNeuModMakr es un entorno especializado de ingeniería acústica y compilación de modelos neuronales para Hartmann Neuron y ABDAxionikVS; no es un DAW de producción multipista.'
        : 'ABDNeuModMakr is a specialized acoustic engineering and neural model compilation studio for Hartmann Neuron and ABDAxionikVS; it is not a multi-track DAW.',
      howToFixSteps: [
        isEs ? 'Lo que SÍ hace: Analizar muestras acústicas, extraer parciales resintetizados (.scape/.sphere), editar bucles sin clics, trocear audio y empaquetar modelos listos para tocar en el sintetizador.' : 'What it DOES: Analyze acoustic samples, extract resynthesized partials (.scape/.sphere), edit seamless loops, slice audio, and package playable synthesizer models.',
        isEs ? 'Lo que NO hace: No graba canciones multipista, no edita secuencias MIDI de canciones completas (Piano Roll) ni carga plugins de efectos VST/AU de terceros.' : 'What it DOES NOT do: It does not mix multi-track songs, arrange full MIDI compositions, or host third-party VST/AU plugins.'
      ],
    }
  ];
}
