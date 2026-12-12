// Edit this list to match the programs offered by your school.
export const COURSE_GROUPS = [
  { group: 'Computing & Technology', items: [
    'BS Information Technology',
    'BS Computer Science',
    'BS Information Systems',
    'BS Computer Engineering',
    'BS Electronics Engineering',
    'BS Civil Engineering',
    'BS Mechanical Engineering',
    'BS Electrical Engineering'
  ] },
  { group: 'Business & Accountancy', items: [
    'BS Accountancy',
    'BS Business Administration',
    'BS Management Accounting',
    'BS Entrepreneurship',
    'BS Hospitality Management',
    'BS Tourism Management'
  ] },
  { group: 'Education', items: [
    'Bachelor of Elementary Education',
    'Bachelor of Secondary Education',
    'Bachelor of Physical Education'
  ] },
  { group: 'Health & Sciences', items: [
    'BS Nursing',
    'BS Psychology',
    'BS Biology',
    'BS Criminology'
  ] },
  { group: 'Arts & Communication', items: [
    'AB Communication',
    'AB Political Science',
    'BS Social Work'
  ] }
];

export const COURSES = COURSE_GROUPS.flatMap((g) => g.items);