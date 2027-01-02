/* ULTIMA PLANNER: the one file to review each year.
   Change the values between the quotes or after the colons, save, and put this file next to the page.
   Departures that have passed disappear by themselves. When all are past, the page asks for a preferred date instead. */
window.SEASON = {
  name: '2027/28',                       // shown above the departures
  checked: '27 December 2026',           // when somebody last checked this file
  email: '',                             // enquiries go here, for example 'sales@company.com'. Empty = the button opens the website
  whatsapp: '',                          // international number, digits only. Empty = no WhatsApp button
  freeDates: ['2027-11-01', '2028-02-28'],   // first and last day for the trips without fixed departures
  expeditions: {
    southpole: { price: 99800, departures: [       // US dollars per guest, then [day out, day back]
      ['2027-11-14', '2027-11-21'], ['2027-11-20', '2027-11-27'], ['2027-11-26', '2027-12-03'], ['2027-12-02', '2027-12-09'], ['2027-12-08', '2027-12-15']] },
    emperors:  { price: 66500, departures: [
      ['2027-10-22', '2027-10-29'], ['2027-10-28', '2027-11-04'], ['2027-11-03', '2027-11-11']] },
    daynight:  { price: 18000 },
    day:       { price: 15000 },
  },
};
