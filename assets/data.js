/* SPDX-License-Identifier: MIT | Copyright (c) 2026 Christian Lange | https://github.com/youri80/icom-m330-simulator */
/* ============================================================
   IC-M330GE Simulator – Datenmodell
   Kanaltabelle: Icom IC-M330E/GE Bedienungsanleitung, S. 59/60
   (Internationale Kanäle, INT)
   ============================================================ */

const CHANNELS = [
  { n: '01', tx: 156.050, rx: 160.650, dup: 1, name: 'PORT OPS' },
  { n: '02', tx: 156.100, rx: 160.700, dup: 1 },
  { n: '03', tx: 156.150, rx: 160.750, dup: 1 },
  { n: '04', tx: 156.200, rx: 160.800, dup: 1 },
  { n: '05', tx: 156.250, rx: 160.850, dup: 1 },
  { n: '06', tx: 156.300, rx: 156.300, name: 'SAFETY' },
  { n: '07', tx: 156.350, rx: 160.950, dup: 1 },
  { n: '08', tx: 156.400, rx: 156.400 },
  { n: '09', tx: 156.450, rx: 156.450, name: 'CALLING' },
  { n: '10', tx: 156.500, rx: 156.500, name: 'COMMERCIAL' },
  { n: '11', tx: 156.550, rx: 156.550 },
  { n: '12', tx: 156.600, rx: 156.600 },
  { n: '13', tx: 156.650, rx: 156.650, low: 1, name: 'BRIDGE' },
  { n: '14', tx: 156.700, rx: 156.700 },
  { n: '15', tx: 156.750, rx: 156.750, low: 1, name: 'INTRASHIP' },
  { n: '16', tx: 156.800, rx: 156.800, name: 'DISTRESS' },
  { n: '17', tx: 156.850, rx: 156.850, low: 1, name: 'INTRASHIP' },
  { n: '18', tx: 156.900, rx: 161.500, dup: 1 },
  { n: '19', tx: 156.950, rx: 161.550, dup: 1 },
  { n: '19A', tx: 156.950, rx: 156.950, code: '1019' },
  { n: '19B', tx: 161.550, rx: 161.550, rxOnly: 1, code: '2019' },
  { n: '20', tx: 157.000, rx: 161.600, dup: 1 },
  { n: '20A', tx: 157.000, rx: 157.000, code: '1020' },
  { n: '20B', tx: 161.600, rx: 161.600, rxOnly: 1, code: '2020' },
  { n: '21', tx: 157.050, rx: 161.650, dup: 1 },
  { n: '22', tx: 157.100, rx: 161.700, dup: 1 },
  { n: '23', tx: 157.150, rx: 161.750, dup: 1 },
  { n: '24', tx: 157.200, rx: 161.800, dup: 1 },
  { n: '25', tx: 157.250, rx: 161.850, dup: 1 },
  { n: '26', tx: 157.300, rx: 161.900, dup: 1 },
  { n: '27', tx: 157.350, rx: 161.950, dup: 1 },
  { n: '28', tx: 157.400, rx: 162.000, dup: 1 },
  { n: '31', tx: 157.550, rx: 157.550, low: 1 },
  { n: '60', tx: 156.025, rx: 160.625, dup: 1 },
  { n: '61', tx: 156.075, rx: 160.675, dup: 1 },
  { n: '62', tx: 156.125, rx: 160.725, dup: 1 },
  { n: '63', tx: 156.175, rx: 160.775, dup: 1 },
  { n: '64', tx: 156.225, rx: 160.825, dup: 1 },
  { n: '65', tx: 156.275, rx: 160.875, dup: 1 },
  { n: '66', tx: 156.325, rx: 160.925, dup: 1 },
  { n: '67', tx: 156.375, rx: 156.375 },
  { n: '68', tx: 156.425, rx: 156.425 },
  { n: '69', tx: 156.475, rx: 156.475 },
  { n: '70', tx: 156.525, rx: 156.525, dscOnly: 1, name: 'DSC' },
  { n: '71', tx: 156.575, rx: 156.575 },
  { n: '72', tx: 156.625, rx: 156.625, name: 'SHIP-SHIP' },
  { n: '73', tx: 156.675, rx: 156.675 },
  { n: '74', tx: 156.725, rx: 156.725 },
  { n: '75', tx: 156.775, rx: 156.775, low: 1 },
  { n: '76', tx: 156.825, rx: 156.825, low: 1 },
  { n: '77', tx: 156.875, rx: 156.875, name: 'SHIP-SHIP' },
  { n: '78', tx: 156.925, rx: 161.525, dup: 1 },
  { n: '78A', tx: 156.925, rx: 156.925, code: '1078' },
  { n: '78B', tx: 161.525, rx: 161.525, rxOnly: 1, code: '2078' },
  { n: '79', tx: 156.975, rx: 161.575, dup: 1 },
  { n: '79A', tx: 156.975, rx: 156.975, code: '1079' },
  { n: '79B', tx: 161.575, rx: 161.575, rxOnly: 1, code: '2079' },
  { n: '80', tx: 157.025, rx: 161.625, dup: 1 },
  { n: '81', tx: 157.075, rx: 161.675, dup: 1 },
  { n: '82', tx: 157.125, rx: 161.725, dup: 1 },
  { n: '83', tx: 157.175, rx: 161.775, dup: 1 },
  { n: '84', tx: 157.225, rx: 161.825, dup: 1 },
  { n: '85', tx: 157.275, rx: 161.875, dup: 1 },
  { n: '86', tx: 157.325, rx: 161.925, dup: 1 },
  { n: '87', tx: 157.375, rx: 157.375 },
  { n: '88', tx: 157.425, rx: 157.425 },
  { n: 'M1', tx: 157.850, rx: 157.850, low: 1, code: '1037' },
  { n: 'M2', tx: 161.425, rx: 161.425, low: 1, code: 'P4' }
];

const CH_ORDER = CHANNELS.map(c => c.n);
const DEFAULT_TAGS = ['06', '09', '13', '16', '69'];
const DEFAULT_CALL_CH = '09';

/* Notalarm-Ursachen (Reihenfolge wie im Gerät) */
const DISTRESS_NATURES = [
  'Undesignated', 'Fire', 'Explosion', 'Flooding', 'Collision', 'Grounding',
  'Capsizing', 'Sinking', 'Adrift', 'Abandoning ship', 'Piracy',
  'Man Overboard', 'EPIRB'
];

const CALL_TYPES = ['Individual Call', 'Group Call', 'All Ships', 'Test Call'];
const CATEGORIES = ['Routine', 'Safety', 'Urgency'];
const AUTOACK_MODES = ['Auto (Able)', 'Auto (Unable)', 'Manual'];

/* Vorprogrammierte DSC-Adressen (Simulation) */
const ADDRESS_BOOK = [
  { mmsi: '211000120', name: 'BREMERHAFEN' },
  { mmsi: '211000250', name: 'CUXHAVEN' },
  { mmsi: '211000311', name: 'WILHELMSHAVEN' },
  { mmsi: '244660011', name: 'ANJA' },
  { mmsi: '244660127', name: 'NORDSTERN' },
  { mmsi: '244660204', name: 'LOTSE 3' }
];
const GROUP_BOOK = [
  { mmsi: '023200000', name: 'FLOTTE NORD' }
];

/* Zeichensatz für die Namenseingabe */
const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -.';

/* Funkverkehr-Simulation: Kanal -> Gesprächspartner */
const TRAFFIC_SOURCES = [
  { ch: '16', who: 'Küstenfunkstelle', p: 0.5, dur: [5, 9] },
  { ch: '06', who: 'Yacht SEEKATZE', p: 0.4, dur: [4, 8] },
  { ch: '09', who: 'Segelyacht CORSICA', p: 0.4, dur: [4, 7] },
  { ch: '10', who: 'Binnenschiff RHEIN', p: 0.5, dur: [5, 10] },
  { ch: '13', who: 'Brücke Km 42', p: 0.3, dur: [3, 6] },
  { ch: '72', who: 'Motoryacht MÖWE', p: 0.6, dur: [5, 12] },
  { ch: '77', who: 'Segelboot WINDROSE', p: 0.4, dur: [4, 8] },
  { ch: '67', who: 'Hafenmeister', p: 0.3, dur: [4, 7] }
];
