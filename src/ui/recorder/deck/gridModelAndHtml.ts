import type { MidiCapturedNoteEvent } from '@abdsynths/shared/contracts/recordingSession';
import type { CoreTakeDspBoundary } from '../../../core/CoreService.ts';
import { escHtml } from '../../escape.ts';

interface NoteRowGroup {
  noteKey: string;
  midiNote: number;
  octave: number;
  noteName: string;
  customName?: string;
  muteGroup?: number;
  lowKey: number;
  highKey: number;
  cellsByVelocity: Map<number, { ev: MidiCapturedNoteEvent; idx: number }>;
}

export function buildAutoSamplerGridTableHtml(
  events: readonly MidiCapturedNoteEvent[],
  isDrum: boolean,
  es: boolean,
  dsp: CoreTakeDspBoundary
): { html: string; velColCount: number } {
  const velMap = new Map<number, { velocity: number; lowVel: number; highVel: number }>();
  for (const ev of events) {
    if (!velMap.has(ev.velocity)) {
      velMap.set(ev.velocity, { velocity: ev.velocity, lowVel: ev.lowVel, highVel: ev.highVel });
    }
  }
  const velCols = Array.from(velMap.values()).sort((a, b) => a.velocity - b.velocity);

  const noteRowMap = new Map<string, NoteRowGroup>();
  events.forEach((ev, idx) => {
    const noteKey = `${ev.midiNote}_${ev.customName ?? ''}`;
    let row = noteRowMap.get(noteKey);
    if (!row) {
      row = {
        noteKey,
        midiNote: ev.midiNote,
        octave: Math.floor(ev.midiNote / 12) - 1,
        noteName: ev.noteName,
        customName: ev.customName,
        muteGroup: ev.muteGroup,
        lowKey: ev.lowKey,
        highKey: ev.highKey,
        cellsByVelocity: new Map(),
      };
      noteRowMap.set(noteKey, row);
    }
    row.cellsByVelocity.set(ev.velocity, { ev, idx });
  });

  const noteRows = Array.from(noteRowMap.values());
  const octaveSpanCounts = new Map<number, number>();
  let blockStartIdx = 0;
  for (let i = 0; i < noteRows.length; i++) {
    if (i === 0 || noteRows[i].octave !== noteRows[i - 1].octave) {
      blockStartIdx = i;
      octaveSpanCounts.set(blockStartIdx, 1);
    } else {
      octaveSpanCounts.set(blockStartIdx, (octaveSpanCounts.get(blockStartIdx) ?? 1) + 1);
    }
  }

  const theadHtml = `
    <thead>
      <tr>
        <th>${isDrum ? (es ? 'NOTA MIDI' : 'MIDI NOTE') : es ? 'OCTAVA' : 'OCTAVE'}</th>
        <th class="nmm-as-th-note">${isDrum ? (es ? 'PIEZA / ARTICULACIÓN DE BATERÍA' : 'DRUM PIECE / ARTICULATION') : es ? 'NOTA / RANGO TECLAS' : 'NOTE / KEY RANGE'}</th>
        ${velCols
          .map(
            (vc, vIdx) => `
            <th>
              L${vIdx + 1} · v${vc.velocity}
              <span class="nmm-as-vel-th-sub">[vel ${vc.lowVel}..${vc.highVel}]</span>
            </th>
          `
          )
          .join('')}
      </tr>
    </thead>
  `;

  const tbodyHtml = noteRows
    .map((row, rIdx) => {
      const isOctaveStart = !isDrum && (rIdx === 0 || row.octave !== noteRows[rIdx - 1].octave);
      const octRowSpan = octaveSpanCounts.get(rIdx) ?? 1;
      const octMinMidi = Math.max(0, (row.octave + 1) * 12);
      const octMaxMidi = Math.min(127, octMinMidi + 11);
      const firstColHtml = isDrum
        ? `<td class="nmm-as-oct-cell" title="${es ? 'Nota MIDI' : 'MIDI Note'} ${row.midiNote} (${escHtml(row.noteName)})">
            MIDI ${row.midiNote}
            <span class="nmm-as-oct-sub">${escHtml(row.noteName)}</span>
          </td>`
        : isOctaveStart
          ? `<td class="nmm-as-oct-cell" rowspan="${octRowSpan}" title="${es ? 'Octava' : 'Octave'} C${row.octave} (MIDI ${octMinMidi}..${octMaxMidi})">
              OCT C${row.octave}
              <span class="nmm-as-oct-sub">${octMinMidi}..${octMaxMidi}</span>
            </td>`
          : '';

      const titleLabel = isDrum
        ? row.customName || row.noteName
        : row.customName
          ? `${row.customName} (${row.noteName})`
          : row.noteName;
      const keyRangeLabel = isDrum
        ? row.muteGroup !== undefined
          ? `Mute Grp ${row.muteGroup}`
          : `${es ? 'Tecla' : 'Key'} ${row.noteName}`
        : row.lowKey === row.highKey
          ? `MIDI ${row.midiNote}`
          : `[${dsp.midiNoteToStandardName(row.lowKey)}..${dsp.midiNoteToStandardName(row.highKey)}]`;

      const velCellsHtml = velCols
        .map((vc, cIdx) => {
          const cell = row.cellsByVelocity.get(vc.velocity);
          if (!cell) return '<td class="nmm-as-td-cell" role="gridcell">—</td>';
          const { ev, idx } = cell;
          const statusClass =
            ev.status === 'recording'
              ? ' is-recording'
              : ev.status === 'recorded'
                ? ' is-recorded'
                : ev.status === 'failed'
                  ? ' is-failed'
                  : '';
          const cellTitle = es
            ? `Click / Enter / Espacio: audicionar muestra · Shift+Click / Shift+Enter: re-grabar celda · Flechas ←/→/↑/↓: navegar matriz (${escHtml(titleLabel)} · Capa v${ev.velocity} [${ev.lowVel}..${ev.highVel}])`
            : `Click / Enter / Space: audition sample · Shift+Click / Shift+Enter: re-record cell · Arrows ←/→/↑/↓: navigate matrix (${escHtml(titleLabel)} · Layer v${ev.velocity} [${ev.lowVel}..${ev.highVel}])`;
          return `
            <td class="nmm-as-td-cell" role="gridcell">
              <button
                type="button"
                class="nmm-as-cell${statusClass}"
                data-cell-idx="${idx}"
                data-row-idx="${rIdx}"
                data-col-idx="${cIdx}"
                aria-label="${escHtml(titleLabel)} v${ev.velocity} (${ev.status})"
                title="${cellTitle}"
              >
                <span class="nmm-as-cell-dot"></span>
                <span>${escHtml(isDrum ? row.customName || row.noteName : row.noteName)}</span>
                <span class="val-pill font-mono">v${ev.velocity}</span>
              </button>
            </td>
          `;
        })
        .join('');

      return `
        <tr class="${isOctaveStart && rIdx > 0 ? 'is-octave-start' : ''}" role="row">
          ${firstColHtml}
          <td class="nmm-as-note-cell" title="${es ? `Nota muestreada ${escHtml(titleLabel)} (MIDI ${row.midiNote}) · cubre teclas MIDI ${row.lowKey}..${row.highKey}` : `Sampled note ${escHtml(titleLabel)} (MIDI ${row.midiNote}) · covers MIDI keys ${row.lowKey}..${row.highKey}`}">
            <span class="nmm-as-note-main">${escHtml(titleLabel)}</span>
            <span class="nmm-as-note-range">${escHtml(keyRangeLabel)}</span>
          </td>
          ${velCellsHtml}
        </tr>
      `;
    })
    .join('');

  return {
    velColCount: velCols.length,
    html: `
      <table class="nmm-as-matrix-table" role="grid" aria-label="${es ? 'Matriz de Notas por Velocidades' : 'Notes by Velocities Matrix'}">
        ${theadHtml}
        <tbody>${tbodyHtml}</tbody>
      </table>
    `,
  };
}
