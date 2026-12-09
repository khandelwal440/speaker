// Product data transcribed from the Vortech / Turbosonic catalog posters.
export const CONTACT = {
  phones: ['7020118158', '9762257476'],
  whatsapp: '917020118158',
  instagram: 'https://www.instagram.com/sr_company_india/',
};

export const CATS = [
  { id: 'woofers', label: 'Woofers' },
  { id: 'compression', label: 'Compression Drivers' },
  { id: 'amps', label: 'Amplifiers' },
  { id: 'mics', label: 'Microphones' },
  { id: 'dsp', label: 'Processor' },
];

const drv = (id, name, brand, series, cat, freq, sens, ohm, watt, vc, inch) =>
  ({ id, name, brand, series, cat, watt, inch, specs: [freq && ['Frequency', freq], ['Sensitivity', sens], ['Impedance', ohm], ['Power', watt + ' W'], ['Voice coil', vc]].filter(Boolean) });

export const PRODUCTS = [
  // Vortech Lexus — woofers
  drv('10-lx500', '10 LX 500', 'Vortech', 'Lexus', 'woofers', '45–3300 Hz', '100 dB', '8 Ω', 500, '3"', 10),
  drv('12-lx500', '12 LX 500', 'Vortech', 'Lexus', 'woofers', '49–3300 Hz', '100 dB', '8 Ω', 500, '3"', 12),
  drv('15-lx500', '15 LX 500', 'Vortech', 'Lexus', 'woofers', '40–3300 Hz', '100 dB', '8 Ω', 500, '3"', 15),
  drv('18-lx2500', '18 LX 2500', 'Vortech', 'Lexus', 'woofers', '32–800 Hz', '99 dB', '8 Ω', 2500, '5.5"', 18),
  drv('21-lx3600', '21 LX 3600', 'Vortech', 'Lexus', 'woofers', '32–800 Hz', '99 dB', '8 Ω', 3600, '6"', 21),
  drv('21-lx3200', '21 LX 3200', 'Vortech', 'Lexus', 'woofers', '32–800 Hz', '99 dB', '8 Ω', 3200, '5.5"', 21),
  // Turbosonic Magnor — woofers
  drv('nd-9608m', 'ND 9608m', 'Turbosonic', 'Magnor', 'woofers', '70–5000 Hz', '94.5 dB', '16 Ω', 300, '2.5"'),
  drv('nd-9510m', 'ND 9510m', 'Turbosonic', 'Magnor', 'woofers', '60–4300 Hz', '99 dB', '8 Ω', 350, '3"'),
  drv('nd-9512-2m', 'ND 9512/2m', 'Turbosonic', 'Magnor', 'woofers', '40–3500 Hz', '101.5 dB', '8 Ω', 500, '3"'),
  drv('j6010-2', 'J6010/2', 'Turbosonic', 'Magnor', 'woofers', '80–3500 Hz', '99 dB', '8 Ω', 350, '3"'),
  drv('mb1276-2', 'MB1276/2', 'Turbosonic', 'Magnor', 'woofers', '55–3800 Hz', '100 dB', '8 Ω', 400, '3"'),
  drv('u8015', 'U8015', 'Turbosonic', 'Magnor', 'woofers', '38–3000 Hz', '99 dB', '8 Ω', 400, '3"'),
  drv('c15-500', 'C15-500', 'Turbosonic', 'Magnor', 'woofers', '43–3000 Hz', '99 dB', '8 Ω', 500, '3"', 15),
  drv('e-2318', 'E 2318', 'Turbosonic', 'Magnor', 'woofers', '36–1000 Hz', '98 dB', '8 Ω', 1800, '4.5"', 18),
  drv('e-2218', 'E 2218', 'Turbosonic', 'Magnor', 'woofers', '36–1000 Hz', '98 dB', '4 Ω', 1500, '4"', 18),
  drv('sp21-3600', 'SP 21 3600', 'Turbosonic', 'Magnor', 'woofers', '32–800 Hz', '99.5 dB', '8 Ω', 3600, '5.5"', 21),
  drv('sp21-4000', 'SP 21 4000', 'Turbosonic', 'Magnor', 'woofers', '30–800 Hz', '99.5 dB', '8 Ω', 4000, '6"', 21),
  // Vortech Marcos — compression drivers
  drv('m-800tn', 'M 800TN', 'Vortech', 'Marcos', 'compression', null, '109.5 dB', '8 Ω', 120, '3"'),
  drv('m-1430', 'M 14.30', 'Vortech', 'Marcos', 'compression', null, '110.5 dB', '8 Ω', 240, '3"'),
  drv('m-850', 'M 850', 'Vortech', 'Marcos', 'compression', null, '109.5 dB', '8 / 16 Ω', 120, '3"'),
  drv('m-750', 'M 750', 'Vortech', 'Marcos', 'compression', null, '109.5 dB', '8 / 16 Ω', 120, '3"'),
  drv('m-172k', 'M 172 K', 'Vortech', 'Marcos', 'compression', null, '109.5 dB', '8 / 16 Ω', 120, '1.7"'),
  drv('m-500', 'M 500', 'Vortech', 'Marcos', 'compression', null, '128 dB', '8 Ω', 500, '3.5"'),
  drv('m-480', 'M 480', 'Vortech', 'Marcos', 'compression', null, '128 dB', '8 Ω', 480, '3.5"'),
  drv('m-450', 'M 450', 'Vortech', 'Marcos', 'compression', null, '128 dB', '8 Ω', 450, '3.5"'),
  drv('cdi7402', 'Cdi7402', 'Turbosonic', 'Magnor', 'compression', '500–17000 Hz', '109.5 dB', '8 / 16 Ω', '90/120', '3"'),
  // Amplifiers
  { id: 'pa-16000', name: 'PA 16000', brand: 'Turbosonic', series: 'PA', cat: 'amps', ch: 2, max: 9700, specs: [['8 Ω', '2 × 4300 W'], ['4 Ω', '2 × 6500 W'], ['2 Ω', '2 × 9700 W'], ['Circuit', 'Class TD']] },
  { id: 'vt-12002', name: 'VT 12002', brand: 'Vortech', series: 'VT', cat: 'amps', ch: 2, max: 8250, specs: [['8 Ω', '2 × 3700 W'], ['4 Ω', '2 × 5500 W'], ['2 Ω', '2 × 8250 W'], ['Circuit', 'Class TD']] },
  { id: 'vt-12002', key: 'vt-10002', name: 'VT 10002', brand: 'Vortech', series: 'VT', cat: 'amps', ch: 2, max: 6750, specs: [['8 Ω', '2 × 3000 W'], ['4 Ω', '2 × 4500 W'], ['2 Ω', '2 × 6750 W'], ['Circuit', 'Class TD']] },
  { id: 'g-series', name: 'G3', brand: 'Turbosonic', series: 'G Series', cat: 'amps', ch: 4, max: 2650, specs: [['8 Ω', '4 × 1200 W'], ['4 Ω', '4 × 1750 W'], ['2 Ω', '4 × 2650 W'], ['Circuit', 'Class D']] },
  { id: 'g-series', key: 'g1', name: 'G1', brand: 'Turbosonic', series: 'G Series', cat: 'amps', ch: 4, max: 1800, specs: [['8 Ω', '4 × 800 W'], ['4 Ω', '4 × 1200 W'], ['2 Ω', '4 × 1800 W'], ['Circuit', 'Class D']] },
  { id: 'aarow-1', name: 'Aarow 1', brand: 'Turbosonic', series: 'Dynor', cat: 'amps', ch: 4, max: 1500, specs: [['8 Ω', '4 × 1000 W'], ['4 Ω', '4 × 1500 W'], ['Circuit', 'Class D']] },
  { id: 'vt-412', name: 'VT 4.15', brand: 'Vortech', series: 'VT 4', cat: 'amps', ch: 4, max: 2250, specs: [['8 Ω', '4 × 1000 W'], ['4 Ω', '4 × 1500 W'], ['2 Ω', '4 × 2250 W'], ['Circuit', 'Class H']] },
  { id: 'vt-412', key: 'vt-412b', name: 'VT 4.12', brand: 'Vortech', series: 'VT 4', cat: 'amps', ch: 4, max: 1800, specs: [['8 Ω', '4 × 800 W'], ['4 Ω', '4 × 1200 W'], ['2 Ω', '4 × 1800 W'], ['Circuit', 'Class H']] },
  // Processor
  { id: 'vt-260', name: 'VT 260', brand: 'Vortech', series: 'Processor', cat: 'dsp', specs: [['Max output', '+22 dBu'], ['Max input', '+30 dBu'], ['Frequency', '20 Hz – 20 kHz ±0.5 dB'], ['Range', '>110 dB A-wtd'], ['Impedance', '>40 kΩ']] },
  // Microphones
  { id: 'vt-630', name: 'VT-630', brand: 'Vortech', series: 'Mic', cat: 'mics', tall: 1, specs: [['Made for', 'Dhol, dholak, drum'], ['Voicing', 'Bass special']] },
  { id: 'vt-660', name: 'VT-660', brand: 'Vortech', series: 'Mic', cat: 'mics', tall: 1, specs: [['Made for', 'Live singing']] },
  { id: 'vt-650', name: 'VT-650', brand: 'Vortech', series: 'Mic', cat: 'mics', tall: 1, specs: [['Made for', 'Singing'], ['Voices', 'Male & female']] },
  { id: 'vt-640', name: 'VT-640', brand: 'Vortech', series: 'Mic', cat: 'mics', tall: 1, specs: [['Made for', 'Singing'], ['Voices', 'Male & female']] },
  { id: 'vt-635s', name: 'VT-635 S', brand: 'Vortech', series: 'Mic', cat: 'mics', tall: 1, specs: [['Made for', 'Tabla, dhol, dholak, drum']] },
];
