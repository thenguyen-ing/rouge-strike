// Ten of the players for the demo page: the looks of the game (src/ui/look.js) with a name to show.
import { LOOKS } from '../../src/ui/look.js';
export const CAST = [
  ['df14', 'Konrad Eisler', 'Hậu vệ', '4'], ['fw13', 'Nahuel Carranzo', 'Tiền đạo', '10'], ['mf5', 'Hana Brooks', 'Tiền vệ', '8'], ['gk3', 'Ilya Voss', 'Thủ môn', '1'],
  ['df4', 'Nox Valen', 'Hậu vệ', '5'], ['df15', 'Tran Quoc Bao', 'Hậu vệ', '3'], ['mf16', 'Joao Ventania', 'Tiền vệ', '7'], ['fw5', 'Kai Storm', 'Tiền đạo', '9'],
  ['mf1', 'Passer', 'Tiền vệ (thường)', '6'], ['gk2', 'Big Frame', 'Thủ môn (hiếm)', '12'],
].map(([id, name, role, num]) => ({ ...LOOKS[id], id, name, role, num }));
