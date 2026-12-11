// Reference data for Hyderabad, plus fictional sample listings for development.
// Sample listings are flagged isSample and never shown when NODE_ENV=production.
// Their phone numbers (+91 40 0000 xxxx) are not valid Indian numbers and their
// websites use the reserved .example domain, so nothing reaches a real person.

export const COUNTRY = { name: 'India', slug: 'india', isoCode: 'IN' };
export const STATE = { name: 'Telangana', slug: 'telangana' };
export const CITY = { name: 'Hyderabad', slug: 'hyderabad', lat: 17.385, lng: 78.4867 };

export interface AreaSeed {
  name: string;
  slug: string;
  lat: number;
  lng: number;
  pin: string;
  localities?: string[];
}

export const AREAS: AreaSeed[] = [
  { name: 'Kukatpally', slug: 'kukatpally', lat: 17.4948, lng: 78.3996, pin: '500072', localities: ['KPHB Colony', 'Vivekananda Nagar', 'Allwyn Colony'] },
  { name: 'Madhapur', slug: 'madhapur', lat: 17.4483, lng: 78.3915, pin: '500081', localities: ['Hitech City', 'Ayyappa Society'] },
  { name: 'Gachibowli', slug: 'gachibowli', lat: 17.4401, lng: 78.3489, pin: '500032', localities: ['Financial District', 'Nanakramguda'] },
  { name: 'Kondapur', slug: 'kondapur', lat: 17.4699, lng: 78.3578, pin: '500084' },
  { name: 'Miyapur', slug: 'miyapur', lat: 17.4968, lng: 78.3614, pin: '500049' },
  { name: 'Ameerpet', slug: 'ameerpet', lat: 17.4375, lng: 78.4482, pin: '500016', localities: ['SR Nagar'] },
  { name: 'Begumpet', slug: 'begumpet', lat: 17.4447, lng: 78.4664, pin: '500016' },
  { name: 'Banjara Hills', slug: 'banjara-hills', lat: 17.4156, lng: 78.4347, pin: '500034' },
  { name: 'Jubilee Hills', slug: 'jubilee-hills', lat: 17.4325, lng: 78.4073, pin: '500033' },
  { name: 'Secunderabad', slug: 'secunderabad', lat: 17.4399, lng: 78.4983, pin: '500003', localities: ['Marredpally'] },
  { name: 'Dilsukhnagar', slug: 'dilsukhnagar', lat: 17.3688, lng: 78.5247, pin: '500060', localities: ['Kothapet'] },
  { name: 'LB Nagar', slug: 'lb-nagar', lat: 17.3457, lng: 78.5522, pin: '500074' },
  { name: 'Uppal', slug: 'uppal', lat: 17.4058, lng: 78.5591, pin: '500039' },
  { name: 'Kompally', slug: 'kompally', lat: 17.5406, lng: 78.4867, pin: '500100' },
];

type SchemaTypeName = 'EDUCATIONAL_ORGANIZATION' | 'SCHOOL' | 'PRESCHOOL' | 'COLLEGE_OR_UNIVERSITY' | 'LOCAL_BUSINESS';

export interface CategorySeed {
  slug: string;
  name: string;
  singular: string;
  schemaType: SchemaTypeName;
  keywords: string;
  parent?: string;
}

/** Parents come before children. Slugs never equal an area slug. */
export const CATEGORIES: CategorySeed[] = [
  { slug: 'schools', name: 'Schools', singular: 'School', schemaType: 'SCHOOL', keywords: 'high school,cbse school,icse school,state board school,day school' },
  { slug: 'preschools', name: 'Preschools', singular: 'Preschool', schemaType: 'PRESCHOOL', keywords: 'play school,playschool,kindergarten,nursery school,montessori,daycare,day care' },
  { slug: 'junior-colleges', name: 'Junior colleges', singular: 'Junior college', schemaType: 'EDUCATIONAL_ORGANIZATION', keywords: 'intermediate,intermediate college,mpc,bipc,cec,class 11,class 12,plus two' },
  { slug: 'degree-colleges', name: 'Degree colleges', singular: 'Degree college', schemaType: 'COLLEGE_OR_UNIVERSITY', keywords: 'degree,degree college,b.com,bcom,b.sc,bsc,bba,bca' },
  { slug: 'engineering-colleges', name: 'Engineering colleges', singular: 'Engineering college', schemaType: 'COLLEGE_OR_UNIVERSITY', keywords: 'engineering,engineering college,b.tech,b tech' },
  { slug: 'mba-colleges', name: 'MBA colleges', singular: 'MBA college', schemaType: 'COLLEGE_OR_UNIVERSITY', keywords: 'mba,pgdm,management college,business school,b school' },
  { slug: 'coaching-centres', name: 'Coaching centres', singular: 'Coaching centre', schemaType: 'EDUCATIONAL_ORGANIZATION', keywords: 'coaching,coaching centre,coaching center,coaching institute,entrance coaching' },
  { slug: 'jee-coaching', parent: 'coaching-centres', name: 'JEE coaching centres', singular: 'JEE coaching centre', schemaType: 'EDUCATIONAL_ORGANIZATION', keywords: 'jee,iit,iit jee,jee main,jee advanced,iit coaching,eamcet,eamcet coaching' },
  { slug: 'neet-coaching', parent: 'coaching-centres', name: 'NEET coaching centres', singular: 'NEET coaching centre', schemaType: 'EDUCATIONAL_ORGANIZATION', keywords: 'neet,neet ug,medical coaching,medical entrance' },
  { slug: 'civil-services-coaching', parent: 'coaching-centres', name: 'Civil services coaching', singular: 'Civil services coaching centre', schemaType: 'EDUCATIONAL_ORGANIZATION', keywords: 'upsc,ias,ips,civil services,group 1,group 2,tspsc,appsc' },
  { slug: 'tuition-centres', name: 'Tuition centres', singular: 'Tuition centre', schemaType: 'EDUCATIONAL_ORGANIZATION', keywords: 'tuition,home tuition,maths tuition,science tuition' },
  { slug: 'language-classes', name: 'Language classes', singular: 'Language class', schemaType: 'EDUCATIONAL_ORGANIZATION', keywords: 'spoken english,english speaking,ielts,toefl,pte,french,german,japanese' },
  { slug: 'computer-training', name: 'Computer training centres', singular: 'Computer training centre', schemaType: 'EDUCATIONAL_ORGANIZATION', keywords: 'computer course,computer classes,coding,programming,java,python,full stack,data science,tally' },
  { slug: 'student-hostels', name: 'Student hostels', singular: 'Student hostel', schemaType: 'LOCAL_BUSINESS', keywords: 'hostel,boys hostel,girls hostel,pg,paying guest' },
  { slug: 'bookstores', name: 'Bookstores', singular: 'Bookstore', schemaType: 'LOCAL_BUSINESS', keywords: 'books,book shop,book store,bookshop,stationery,textbooks' },
];

type AttributeTypeName = 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'SELECT' | 'MULTI_SELECT';

export interface AttributeSeed {
  category: string;
  key: string;
  label: string;
  type: AttributeTypeName;
  options?: { value: string; label: string }[];
  unit?: string;
  showOnCard?: boolean;
  isFilterable?: boolean;
}

export const ATTRIBUTES: AttributeSeed[] = [
  { category: 'schools', key: 'classes', label: 'Classes', type: 'TEXT', showOnCard: true },
  { category: 'schools', key: 'medium', label: 'Medium of instruction', type: 'SELECT', showOnCard: true, isFilterable: true, options: [{ value: 'english', label: 'English' }, { value: 'telugu', label: 'Telugu' }, { value: 'hindi', label: 'Hindi' }] },
  { category: 'schools', key: 'day_boarding', label: 'Day boarding', type: 'BOOLEAN' },
  { category: 'preschools', key: 'age_group', label: 'Age group', type: 'TEXT', showOnCard: true },
  { category: 'preschools', key: 'daycare', label: 'Daycare', type: 'BOOLEAN' },
  { category: 'junior-colleges', key: 'streams', label: 'Streams', type: 'MULTI_SELECT', showOnCard: true, isFilterable: true, options: [{ value: 'mpc', label: 'MPC' }, { value: 'bipc', label: 'BiPC' }, { value: 'cec', label: 'CEC' }, { value: 'mec', label: 'MEC' }] },
  { category: 'coaching-centres', key: 'mode', label: 'Mode', type: 'SELECT', showOnCard: true, isFilterable: true, options: [{ value: 'classroom', label: 'Classroom' }, { value: 'online', label: 'Online' }, { value: 'hybrid', label: 'Classroom and online' }] },
  { category: 'coaching-centres', key: 'batch_size', label: 'Batch size', type: 'NUMBER', unit: 'students' },
  { category: 'student-hostels', key: 'residents', label: 'For', type: 'SELECT', showOnCard: true, isFilterable: true, options: [{ value: 'boys', label: 'Boys' }, { value: 'girls', label: 'Girls' }, { value: 'all', label: 'Boys and girls' }] },
  { category: 'student-hostels', key: 'meals', label: 'Meals included', type: 'BOOLEAN' },
];

export const BOARDS = [
  { slug: 'cbse', shortName: 'CBSE', name: 'Central Board of Secondary Education' },
  { slug: 'icse', shortName: 'ICSE', name: 'Indian Certificate of Secondary Education' },
  { slug: 'state-board', shortName: 'State board', name: 'Telangana State Board' },
  { slug: 'igcse', shortName: 'IGCSE', name: 'Cambridge IGCSE' },
  { slug: 'ib', shortName: 'IB', name: 'International Baccalaureate' },
];

export const FACILITIES = [
  'Library', 'Science labs', 'Computer lab', 'School transport', 'Playground', 'Sports',
  'Smart classrooms', 'CCTV', 'Cafeteria', 'Wi-Fi', 'AC classrooms', 'Auditorium',
  'Medical room', 'Swimming pool', 'Laundry', 'Power backup', 'Study hall',
];

type CourseKindName = 'SCHOOL_LEVEL' | 'INTERMEDIATE' | 'DIPLOMA' | 'UNDERGRADUATE' | 'POSTGRADUATE' | 'CERTIFICATE' | 'EXAM_PREP' | 'LANGUAGE' | 'SKILL';

export const COURSES: { slug: string; name: string; kind: CourseKindName }[] = [
  { slug: 'mpc', name: 'MPC', kind: 'INTERMEDIATE' },
  { slug: 'bipc', name: 'BiPC', kind: 'INTERMEDIATE' },
  { slug: 'cec', name: 'CEC', kind: 'INTERMEDIATE' },
  { slug: 'btech-cse', name: 'B.Tech Computer Science', kind: 'UNDERGRADUATE' },
  { slug: 'btech-ece', name: 'B.Tech Electronics', kind: 'UNDERGRADUATE' },
  { slug: 'btech-mech', name: 'B.Tech Mechanical', kind: 'UNDERGRADUATE' },
  { slug: 'bcom', name: 'B.Com', kind: 'UNDERGRADUATE' },
  { slug: 'bsc-computers', name: 'B.Sc Computer Science', kind: 'UNDERGRADUATE' },
  { slug: 'bba', name: 'BBA', kind: 'UNDERGRADUATE' },
  { slug: 'mba', name: 'MBA', kind: 'POSTGRADUATE' },
  { slug: 'jee-main', name: 'JEE Main', kind: 'EXAM_PREP' },
  { slug: 'jee-advanced', name: 'JEE Advanced', kind: 'EXAM_PREP' },
  { slug: 'eamcet', name: 'EAMCET', kind: 'EXAM_PREP' },
  { slug: 'neet-ug', name: 'NEET UG', kind: 'EXAM_PREP' },
  { slug: 'upsc-cse', name: 'UPSC Civil Services', kind: 'EXAM_PREP' },
  { slug: 'group-1', name: 'Group 1', kind: 'EXAM_PREP' },
  { slug: 'spoken-english', name: 'Spoken English', kind: 'LANGUAGE' },
  { slug: 'ielts', name: 'IELTS', kind: 'LANGUAGE' },
  { slug: 'german', name: 'German', kind: 'LANGUAGE' },
  { slug: 'python', name: 'Python', kind: 'SKILL' },
  { slug: 'full-stack', name: 'Full-stack development', kind: 'SKILL' },
  { slug: 'data-science', name: 'Data science', kind: 'SKILL' },
  { slug: 'tally', name: 'Tally and GST', kind: 'SKILL' },
  { slug: 'maths-tuition', name: 'Maths, Classes 6 to 10', kind: 'SCHOOL_LEVEL' },
  { slug: 'science-tuition', name: 'Science, Classes 6 to 10', kind: 'SCHOOL_LEVEL' },
];

// ───────────────────────── sample listings ─────────────────────────

type FeePeriodName = 'YEAR' | 'TERM' | 'MONTH' | 'COURSE';

export interface SampleListing {
  slug: string;
  name: string;
  category: string;
  area: string;
  locality: string | null;
  shortDescription: string;
  description: string;
  establishedYear: number;
  ownershipType: 'PRIVATE' | 'TRUST';
  addressLine: string;
  pinCode: string;
  lat: number;
  lng: number;
  phone: string;
  whatsapp: string | null;
  email: string;
  website: string | null;
  feeMin: number | null;
  feeMax: number | null;
  feePeriod: FeePeriodName | null;
  admissionsOpen: boolean;
  verified: boolean;
  lastCheckedDaysAgo: number;
  boards: string[];
  facilities: string[];
  courses: { slug: string; feeMin?: number; feeMax?: number; feePeriod?: FeePeriodName; durationMonths?: number }[];
  attributes: Record<string, unknown>;
  openingHours: Record<string, string>;
}

interface Plan {
  category: string;
  areas: string[];
  names: string[];
}

const PLANS: Plan[] = [
  {
    category: 'schools',
    areas: ['kukatpally', 'kukatpally', 'kukatpally', 'kukatpally', 'kukatpally', 'kukatpally', 'madhapur', 'madhapur', 'madhapur', 'gachibowli', 'gachibowli', 'gachibowli', 'kondapur', 'kondapur', 'miyapur', 'miyapur', 'ameerpet', 'dilsukhnagar', 'dilsukhnagar', 'secunderabad', 'banjara-hills', 'uppal'],
    names: ['Lakeview Public School', 'Sunrise High School', 'Banyan Tree School', 'Riverside Model School', 'Greenfield International School', 'Silver Oak High School', 'Maple Leaf Public School', 'Pinnacle International School', 'Horizon Grammar School', 'Bodhi Tree Vidyalaya', 'Orchid Valley School', 'Morning Star High School', 'Cedar Ridge School', 'Kingfisher Public School', 'Evergreen Vidyalaya', 'Sapphire International School', 'Lotus Grove School', 'Neem Tree High School', 'Starlight Convent School', 'Harmony Public School', 'Aranya International School', 'Saraswathi Vidya Mandir'],
  },
  {
    category: 'preschools',
    areas: ['kukatpally', 'madhapur', 'kondapur', 'gachibowli', 'ameerpet', 'uppal'],
    names: ['Little Sprouts Preschool', 'Tiny Tots Play School', 'Bright Beginnings Montessori', 'Rainbow Steps Preschool', 'Butterfly Garden Play School', 'Wonder Years Montessori'],
  },
  {
    category: 'junior-colleges',
    areas: ['kukatpally', 'kukatpally', 'ameerpet', 'dilsukhnagar', 'secunderabad', 'miyapur'],
    names: ['Pragathi Junior College', 'Medha Junior College', 'Akshara Junior College', 'Vijetha Junior College', 'Prerana Junior College', 'Sankalp Junior College'],
  },
  {
    category: 'degree-colleges',
    areas: ['ameerpet', 'dilsukhnagar', 'secunderabad'],
    names: ['Keystone Degree College', 'Sumedha Degree College', 'Bhavana Degree College'],
  },
  {
    category: 'engineering-colleges',
    areas: ['gachibowli', 'kompally', 'uppal', 'lb-nagar'],
    names: ['Krishna Valley Institute of Technology', 'Golconda Institute of Engineering', 'Nallamala College of Engineering', 'Tungabhadra Institute of Technology'],
  },
  {
    category: 'mba-colleges',
    areas: ['gachibowli', 'begumpet'],
    names: ['Banyan School of Business', 'Hussain Sagar Business School'],
  },
  {
    category: 'jee-coaching',
    areas: ['kukatpally', 'ameerpet', 'dilsukhnagar', 'madhapur'],
    names: ['Vector JEE Academy', 'Momentum IIT Classes', 'Prism JEE Coaching', 'Axis IIT Academy'],
  },
  {
    category: 'neet-coaching',
    areas: ['ameerpet', 'kukatpally', 'secunderabad'],
    names: ['Helix NEET Academy', 'Neuron Medical Coaching', 'Vital NEET Classes'],
  },
  {
    category: 'civil-services-coaching',
    areas: ['ameerpet', 'ameerpet'],
    names: ['Polity First IAS Academy', 'Ashoka Civil Services Academy'],
  },
  {
    category: 'tuition-centres',
    areas: ['kukatpally', 'miyapur', 'kondapur', 'uppal'],
    names: ['Bright Minds Tuition Centre', 'Concept Classes', 'Step Up Tuitions', 'Ace Maths and Science Tuitions'],
  },
  {
    category: 'language-classes',
    areas: ['ameerpet', 'madhapur', 'dilsukhnagar'],
    names: ['Fluent English Academy', 'Wordsmith Spoken English', 'Lingua Hub Language School'],
  },
  {
    category: 'computer-training',
    areas: ['ameerpet', 'ameerpet', 'madhapur', 'kukatpally'],
    names: ['CodeCraft Training Institute', 'ByteWise Computer Academy', 'Stack Academy', 'Ledger Tally Classes'],
  },
  {
    category: 'student-hostels',
    areas: ['ameerpet', 'ameerpet', 'madhapur', 'kukatpally'],
    names: ['Comfort Stay Boys Hostel', 'Sri Lakshmi Girls Hostel', 'Campus Nest Student Hostel', 'Green Leaf Boys Hostel'],
  },
  {
    category: 'bookstores',
    areas: ['kukatpally', 'ameerpet', 'secunderabad'],
    names: ['Pages and Pens Bookstore', 'Inkwell Books and Stationery', 'Scholars Corner Books'],
  },
];

const STREETS = ['Road No. 2', 'Main Road', '2nd Cross Road', 'Temple Street', 'Park Lane', 'Lake View Road', 'Station Road', 'Colony Road'];

/** Deterministic random numbers, so every seed run produces the same data. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function slugOf(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

export function sampleListings(): SampleListing[] {
  const rand = random(20261210);
  const pick = <T>(items: T[]) => items[Math.floor(rand() * items.length)];
  const some = <T>(items: T[], min: number, max: number) =>
    [...items].sort(() => rand() - 0.5).slice(0, min + Math.floor(rand() * (max - min + 1)));
  const listings: SampleListing[] = [];
  let number = 100;

  for (const plan of PLANS) {
    plan.names.forEach((name, i) => {
      const area = AREAS.find((a) => a.slug === plan.areas[i % plan.areas.length]);
      if (!area) throw new Error(`Unknown area ${plan.areas[i]}`);
      const locality = area.localities && rand() < 0.6 ? pick(area.localities) : null;
      const place = locality ? `${locality}, ${area.name}` : area.name;
      const domain = `${slugOf(name)}.example`;
      const phone = `+914000${String(number++).padStart(6, '0')}`;
      const year = 1985 + Math.floor(rand() * 38);
      const detail = describe(plan.category, name, i, place, year, rand, pick, some);
      listings.push({
        slug: slugOf(`${name} ${area.name}`),
        name,
        category: plan.category,
        area: area.slug,
        locality,
        establishedYear: year,
        ownershipType: rand() < 0.2 ? 'TRUST' : 'PRIVATE',
        addressLine: `${10 + Math.floor(rand() * 190)}, ${pick(STREETS)}, ${place}`,
        pinCode: area.pin,
        lat: Number((area.lat + (rand() - 0.5) * 0.016).toFixed(6)),
        lng: Number((area.lng + (rand() - 0.5) * 0.016).toFixed(6)),
        phone,
        whatsapp: rand() < 0.75 ? phone : null,
        email: `info@${domain}`,
        website: rand() < 0.7 ? `https://${domain}` : null,
        verified: rand() < 0.45,
        lastCheckedDaysAgo: Math.floor(rand() * 60),
        ...detail,
      });
    });
  }
  return listings;
}

type Detail = Pick<
  SampleListing,
  'shortDescription' | 'description' | 'feeMin' | 'feeMax' | 'feePeriod' | 'admissionsOpen' | 'boards' | 'facilities' | 'courses' | 'attributes' | 'openingHours'
>;

function describe(
  category: string,
  name: string,
  index: number,
  place: string,
  year: number,
  rand: () => number,
  pick: <T>(items: T[]) => T,
  some: <T>(items: T[], min: number, max: number) => T[],
): Detail {
  const open = rand() < 0.6;
  const intake = open ? 'Admissions for 2027–28 are open; call the office to book a campus visit.' : 'Admissions for 2027–28 open in the new year; call the office to join the waiting list.';
  switch (category) {
    case 'schools': {
      const international = name.includes('International');
      const stateBoard = /Vidyalaya|Vidya Mandir|Model/.test(name) || index % 5 === 4;
      const boards = international
        ? index % 2 ? ['cbse', 'igcse'] : ['ib', 'igcse']
        : /Convent|Grammar/.test(name) ? ['icse'] : stateBoard ? ['state-board'] : ['cbse'];
      const classes = pick(['Nursery to Class 10', 'Nursery to Class 12', 'LKG to Class 10', 'Class 1 to Class 10']);
      const feeMin = international ? roundTo(150000 + rand() * 120000, 5000) : stateBoard ? roundTo(25000 + rand() * 25000, 5000) : roundTo(45000 + rand() * 70000, 5000);
      const facilities = some(['Library', 'Science labs', 'Computer lab', 'School transport', 'Playground', 'Sports', 'Smart classrooms', 'CCTV', 'Medical room', 'Auditorium', ...(international ? ['Swimming pool', 'AC classrooms'] : [])], 4, 8);
      const boardText = boards.map((b) => BOARDS.find((x) => x.slug === b)?.shortName).join(' and ');
      return {
        shortDescription: `${boardText} school in ${place} for ${classes}, with ${facilities[0].toLowerCase()} and ${facilities[1].toLowerCase()}.`,
        description: `${name} is a co-educational ${boardText} school in ${place}, founded in ${year}. It teaches ${classes} in English medium, in small sections with a focus on reading, science and sport. Facilities include ${facilities.slice(0, 4).join(', ').toLowerCase()}. ${intake}`,
        feeMin,
        feeMax: feeMin + roundTo(10000 + rand() * 40000, 5000),
        feePeriod: 'YEAR',
        admissionsOpen: open,
        boards,
        facilities,
        courses: [],
        attributes: { classes, medium: 'english', day_boarding: rand() < 0.3 },
        openingHours: { 'Monday to Friday': '8:00 am to 3:30 pm', Saturday: '8:00 am to 12:30 pm' },
      };
    }
    case 'preschools':
      return {
        shortDescription: `Play-based preschool in ${place} for children aged 2 to 6, with daycare until evening.`,
        description: `${name} runs playgroup, nursery and kindergarten classes in ${place}. Classes are small, with two teachers in every room, a safe outdoor play area and CCTV that parents can ask about at the front desk. ${intake}`,
        feeMin: roundTo(30000 + rand() * 30000, 5000),
        feeMax: roundTo(70000 + rand() * 30000, 5000),
        feePeriod: 'YEAR',
        admissionsOpen: open,
        boards: [],
        facilities: some(['CCTV', 'Playground', 'AC classrooms', 'School transport', 'Medical room'], 3, 5),
        courses: [],
        attributes: { age_group: '2 to 6 years', daycare: rand() < 0.6 },
        openingHours: { 'Monday to Friday': '9:00 am to 6:30 pm', Saturday: '9:00 am to 1:00 pm' },
      };
    case 'junior-colleges': {
      const streams = rand() < 0.5 ? ['mpc', 'bipc'] : ['mpc', 'bipc', 'cec'];
      return {
        shortDescription: `Intermediate college in ${place} offering ${streams.map((s) => s.toUpperCase().replace('BIPC', 'BiPC')).join(', ')}, with integrated entrance coaching.`,
        description: `${name} prepares Class 11 and 12 students for the Telangana intermediate examinations, with optional integrated coaching for engineering and medical entrance tests. It is in ${place}, close to bus routes. ${intake}`,
        feeMin: roundTo(45000 + rand() * 40000, 5000),
        feeMax: roundTo(95000 + rand() * 60000, 5000),
        feePeriod: 'YEAR',
        admissionsOpen: open,
        boards: ['state-board'],
        facilities: some(['Library', 'Science labs', 'Computer lab', 'Study hall', 'Cafeteria', 'School transport'], 3, 5),
        courses: streams.map((slug) => ({ slug, durationMonths: 24 })),
        attributes: { streams },
        openingHours: { 'Monday to Saturday': '8:30 am to 5:00 pm' },
      };
    }
    case 'degree-colleges':
      return {
        shortDescription: `Degree college in ${place} offering B.Com, B.Sc Computer Science and BBA.`,
        description: `${name} offers three-year undergraduate programmes in commerce, computer science and business administration from its campus in ${place}, with placement support in the final year. ${intake}`,
        feeMin: roundTo(30000 + rand() * 20000, 5000),
        feeMax: roundTo(55000 + rand() * 30000, 5000),
        feePeriod: 'YEAR',
        admissionsOpen: open,
        boards: [],
        facilities: some(['Library', 'Computer lab', 'Wi-Fi', 'Cafeteria', 'Sports', 'Auditorium'], 3, 5),
        courses: [{ slug: 'bcom', durationMonths: 36 }, { slug: 'bsc-computers', durationMonths: 36 }, { slug: 'bba', durationMonths: 36 }],
        attributes: {},
        openingHours: { 'Monday to Saturday': '9:00 am to 4:30 pm' },
      };
    case 'engineering-colleges':
      return {
        shortDescription: `Engineering college near ${place} with B.Tech in computer science, electronics and mechanical.`,
        description: `${name} runs four-year B.Tech programmes on a campus near ${place}, with laboratories, a central library and a placement cell that works with companies across Hyderabad. ${intake}`,
        feeMin: roundTo(90000 + rand() * 40000, 5000),
        feeMax: roundTo(140000 + rand() * 50000, 5000),
        feePeriod: 'YEAR',
        admissionsOpen: open,
        boards: [],
        facilities: some(['Library', 'Computer lab', 'Wi-Fi', 'Cafeteria', 'Sports', 'Auditorium', 'School transport'], 4, 6),
        courses: [{ slug: 'btech-cse', durationMonths: 48 }, { slug: 'btech-ece', durationMonths: 48 }, { slug: 'btech-mech', durationMonths: 48 }],
        attributes: {},
        openingHours: { 'Monday to Saturday': '9:00 am to 5:00 pm' },
      };
    case 'mba-colleges':
      return {
        shortDescription: `Two-year MBA in ${place} with specialisations in finance, marketing and HR.`,
        description: `${name} offers a full-time two-year MBA with case-based teaching, live projects with local companies and a summer internship. The campus is in ${place}. ${intake}`,
        feeMin: roundTo(350000 + rand() * 100000, 10000),
        feeMax: roundTo(500000 + rand() * 150000, 10000),
        feePeriod: 'COURSE',
        admissionsOpen: open,
        boards: [],
        facilities: some(['Library', 'Wi-Fi', 'Cafeteria', 'Auditorium', 'AC classrooms'], 3, 5),
        courses: [{ slug: 'mba', durationMonths: 24 }],
        attributes: {},
        openingHours: { 'Monday to Saturday': '9:00 am to 6:00 pm' },
      };
    case 'jee-coaching':
    case 'neet-coaching':
    case 'civil-services-coaching': {
      const courses =
        category === 'jee-coaching' ? ['jee-main', 'jee-advanced', 'eamcet'] : category === 'neet-coaching' ? ['neet-ug'] : ['upsc-cse', 'group-1'];
      const exam = category === 'jee-coaching' ? 'JEE and EAMCET' : category === 'neet-coaching' ? 'NEET' : 'UPSC and Group 1';
      return {
        shortDescription: `${exam} coaching in ${place}: one- and two-year classroom programmes with weekly tests.`,
        description: `${name} coaches students for ${exam} in ${place}. Batches meet six days a week, with weekly tests, doubt-clearing sessions and printed study material. ${open ? 'New batches start soon; call to book a free demo class.' : 'The next batch starts in a few months; call to reserve a seat.'}`,
        feeMin: roundTo(50000 + rand() * 40000, 5000),
        feeMax: roundTo(110000 + rand() * 60000, 5000),
        feePeriod: 'COURSE',
        admissionsOpen: open,
        boards: [],
        facilities: some(['AC classrooms', 'Library', 'Study hall', 'Wi-Fi', 'CCTV'], 2, 4),
        courses: courses.map((slug) => ({ slug, durationMonths: 12 })),
        attributes: { mode: rand() < 0.6 ? 'classroom' : 'hybrid', batch_size: 30 + Math.floor(rand() * 4) * 10 },
        openingHours: { 'Monday to Saturday': '7:00 am to 8:30 pm' },
      };
    }
    case 'tuition-centres':
      return {
        shortDescription: `Maths and science tuition for Classes 6 to 10 in ${place}, CBSE and State board.`,
        description: `${name} runs small after-school batches in maths and science for Classes 6 to 10 in ${place}, following both CBSE and State board syllabi, with monthly progress reports for parents.`,
        feeMin: roundTo(1500 + rand() * 1000, 100),
        feeMax: roundTo(3000 + rand() * 1500, 100),
        feePeriod: 'MONTH',
        admissionsOpen: true,
        boards: ['cbse', 'state-board'],
        facilities: some(['AC classrooms', 'CCTV', 'Study hall'], 1, 3),
        courses: [{ slug: 'maths-tuition' }, { slug: 'science-tuition' }],
        attributes: {},
        openingHours: { 'Monday to Saturday': '4:00 pm to 8:30 pm' },
      };
    case 'language-classes':
      return {
        shortDescription: `Spoken English, IELTS and German classes in ${place}, weekday and weekend batches.`,
        description: `${name} teaches spoken English, IELTS preparation and German in ${place}, with weekday evening and weekend batches for students and working professionals.`,
        feeMin: roundTo(5000 + rand() * 3000, 500),
        feeMax: roundTo(12000 + rand() * 6000, 500),
        feePeriod: 'COURSE',
        admissionsOpen: true,
        boards: [],
        facilities: some(['AC classrooms', 'Wi-Fi', 'Library'], 1, 3),
        courses: [{ slug: 'spoken-english', durationMonths: 3 }, { slug: 'ielts', durationMonths: 2 }, { slug: 'german', durationMonths: 4 }],
        attributes: {},
        openingHours: { 'Monday to Sunday': '7:00 am to 9:00 pm' },
      };
    case 'computer-training': {
      const tally = name.includes('Tally');
      return {
        shortDescription: tally ? `Tally and GST accounting courses in ${place}.` : `Python, full-stack development and data science courses in ${place}, with project work.`,
        description: tally
          ? `${name} teaches Tally with GST and practical accounting in ${place}, for students, job seekers and small-business owners.`
          : `${name} offers job-oriented courses in Python, full-stack web development and data science in ${place}, with hands-on projects and interview preparation.`,
        feeMin: roundTo(8000 + rand() * 7000, 500),
        feeMax: roundTo(25000 + rand() * 20000, 500),
        feePeriod: 'COURSE',
        admissionsOpen: true,
        boards: [],
        facilities: some(['Computer lab', 'Wi-Fi', 'AC classrooms', 'Power backup'], 2, 4),
        courses: tally ? [{ slug: 'tally', durationMonths: 3 }] : [{ slug: 'python', durationMonths: 3 }, { slug: 'full-stack', durationMonths: 6 }, { slug: 'data-science', durationMonths: 6 }],
        attributes: {},
        openingHours: { 'Monday to Saturday': '8:00 am to 8:00 pm' },
      };
    }
    case 'student-hostels': {
      const residents = name.includes('Girls') ? 'girls' : name.includes('Boys') ? 'boys' : 'all';
      return {
        shortDescription: `Student hostel in ${place} with meals, Wi-Fi and 24-hour security, near coaching centres.`,
        description: `${name} offers shared and private rooms in ${place}, a short walk from coaching centres and bus stops. Rent includes three meals a day, Wi-Fi, laundry and power backup.`,
        feeMin: roundTo(6000 + rand() * 2000, 500),
        feeMax: roundTo(9000 + rand() * 3000, 500),
        feePeriod: 'MONTH',
        admissionsOpen: false,
        boards: [],
        facilities: some(['Wi-Fi', 'CCTV', 'Laundry', 'Power backup', 'Study hall'], 3, 5),
        courses: [],
        attributes: { residents, meals: true },
        openingHours: { Office: '9:00 am to 8:00 pm' },
      };
    }
    default:
      return {
        shortDescription: `Bookstore in ${place} for school and college textbooks, competitive exam guides and stationery.`,
        description: `${name} stocks textbooks for CBSE, ICSE and State board schools, intermediate and degree course books, competitive exam guides and stationery, in ${place}.`,
        feeMin: null,
        feeMax: null,
        feePeriod: null,
        admissionsOpen: false,
        boards: [],
        facilities: [],
        courses: [],
        attributes: {},
        openingHours: { 'Monday to Sunday': '10:00 am to 9:30 pm' },
      };
  }
}
