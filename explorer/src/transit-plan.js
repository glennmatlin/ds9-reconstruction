import {primary} from './primary-plan.js';

// Manual pp. 52 and 55 specify the cargo cylinder and passenger doors.
// The hall now branches off the passenger lock ahead of its first gate.
const hall={
  left:654.25,right:662.60,entrance:[654.55,657.35],near:2.40,far:26.20,
  pit:[656.75,660.85,9.0,19.0],bridge:[13.10,15.90],wheelPocket:[658.23,659.37,3.79],
};
export const transit={
  ...primary,start:primary.bridge,hall,walk:2.4,
  low:-6.04,high:9.94,axis:1.36,inner:13.71/2,outer:15.24/2,
  expansion:[666.57,668.84],bearings:[665.60,667.72,670.21,672.72],
};
export const inspectionPaths=[
  [[651,0],[655.91,0],[655.91,3.38],[655.46,7.55],[655.46,12.1],[655.46,14.50],
    [661.68,14.50],[661.68,19.92],[659.87,20.71],[657.87,20.71]],
  [[655.91,3.38],[655.47,7.51],[655.47,19.78],[655.47,22.98],
    [658.31,22.98],[658.31,23.82],[658.31,22.98],[661.62,22.98],[661.62,20.70],[657.87,20.71]],
  [[651,0],[655.91,0],[659.83,0],[662.09,0],[666.65,0],[669.10,0],[672.44,0]],
];
export const transitViews=[
  ['Transit hall',[655.91,3.32],[656.89,14.52],.068],
  ['Inspection desk',[656.30,8.15],[659.04,5.01],.021],
  ['Loading gallery',[661.68,18.62],[657.72,15.28],.018],
  ['Transfer bore',[669.10,0],[673.28,0],.059],
  ['Passenger bridge',[657.06,13.61],[661.21,15.59],-.224],
  ['Transit cradles',[655.39,19.82],[658.26,24.75],-.094],
];
